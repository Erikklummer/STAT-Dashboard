/*
 * housing-streets-worker.js — the land close up on Housing > Map: streets,
 * buildings, water, forest and fields in squares of a few metres. Runs beside
 * the page (a Web Worker), so the map keeps moving while it works.
 *
 * js/housing-blocks.js asks for one piece of the map at a time; this file
 * fetches the vector tiles under it (OpenStreetMap, from OpenFreeMap, the same
 * as the site's street maps), reads them and paints them on squares.
 *
 *   in   { id, z, rect: [left, bottom, right, top], w, h, size, meters, ax, ay, lon0, cell, base, area, outline }
 *        places in blocks of `cell` metres, as on the page, from a flat map
 *        around the line lon0; base = land where nothing else is known; outline = the area's
 *        rings, sent the first time only; w × h squares of `size` blocks
 *        or { warm: true, … }: only fetch the tiles, they are needed soon
 *        or { hills: address, w, h }: read the heights of the ground
 *   out  { id, land, own, rise, names, numbers } or { id, error }
 *        land: 0 sea, 1 field, 2 park, 3 town, 4 forest, 5 lake, 6 main road,
 *        7 street, 8 building, 9 ice; own: 1 = inside the area (null without an area); rise: a building's
 *        height in metres; names: [name, x0, y0, x1, y1, rank] along a street
 */
const PLANET = "https://tiles.openfreemap.org/planet";
const [PARK, TOWN, WOOD, LAKE, ROAD, STREET, HOUSE, ICE] = [2, 3, 4, 5, 6, 7, 8, 9];
const GREEN = new Set(["grass", "park"]);
const BUILT = new Set(["residential", "suburb", "quarter", "neighbourhood", "commercial", "industrial", "retail", "school", "university", "kindergarten", "college", "hospital", "railway", "bus_station", "stadium", "library"]);
// How wide a road is in metres, and from which square size (metres) on it is drawn.
const ROADS = {
  motorway: [24, 1e9, ROAD], trunk: [18, 1e9, ROAD], primary: [13, 1e9, ROAD], secondary: [11, 150, ROAD],
  tertiary: [9, 75, STREET], minor: [7, 30, STREET], service: [4, 8, STREET],
};
const ORDER = ["service", "minor", "tertiary", "secondary", "primary", "trunk", "motorway"];

/* ---------- Reading a tile (Mapbox vector tile format) ---------- */

const text = new TextDecoder();
function reader(b, at = 0, end = b.length) {
  const r = {
    at, end,
    int() { let v = 0, m = 1, x; do { x = b[r.at++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; },
    skip(t) { if (t === 0) r.int(); else if (t === 1) r.at += 8; else if (t === 5) r.at += 4; else r.at += r.int(); },
    part() { const n = r.int(), from = r.at; r.at += n; return reader(b, from, from + n); },
    str() { const n = r.int(), from = r.at; r.at += n; return text.decode(b.subarray(from, from + n)); },
    each(f) { while (r.at < r.end) { const k = r.int(), was = r.at; f(k >> 3, k & 7); if (r.at === was) r.skip(k & 7); } },
  };
  return r;
}
function value(r) {
  let v = null;
  r.each((f, t) => {
    if (f === 1) v = r.str();
    else if (f === 2) (v = new DataView(r.view.buffer, r.view.byteOffset + r.at, 4).getFloat32(0, true)), (r.at += 4);
    else if (f === 3) (v = new DataView(r.view.buffer, r.view.byteOffset + r.at, 8).getFloat64(0, true)), (r.at += 8);
    else if (f === 4 || f === 5 || f === 7) v = r.int();
    else if (f === 6) { const n = r.int(); v = n % 2 ? -(n + 1) / 2 : n / 2; }
    else r.skip(t);
  });
  return v;
}
const WANT = new Set(["landcover", "landuse", "water", "transportation", "transportation_name", "building", "housenumber"]);
// One tile as shapes in places of the page: { layer: [{ type, p: properties, g: [[x, y, x, y, …], …] }] }.
function read(bytes, place) {
  const out = {};
  const tile = reader(bytes);
  tile.each((f) => {
    if (f !== 3) return;
    const l = tile.part(), keys = [], values = [], parts = [];
    let name = "", extent = 4096;
    l.each((g) => {
      if (g === 1) name = l.str();
      else if (g === 2) parts.push(l.part());
      else if (g === 3) keys.push(l.str());
      else if (g === 4) { const v = l.part(); v.view = bytes; values.push(value(v)); }
      else if (g === 5) extent = l.int();
    });
    if (!WANT.has(name)) return;
    out[name] = parts.map((q) => {
      const p = {}, g = [];
      let type = 0;
      q.each((k) => {
        if (k === 2) { const t = q.part(); while (t.at < t.end) { const a = t.int(); p[keys[a]] = values[t.int()]; } }
        else if (k === 3) type = q.int();
        else if (k === 4) {
          const t = q.part();
          let x = 0, y = 0, line = null;
          while (t.at < t.end) {
            const c = t.int(), id = c & 7;
            if (id === 7) continue;
            for (let n = c >> 3; n > 0; n--) {
              const a = t.int(), b = t.int();
              x += a % 2 ? -(a + 1) / 2 : a / 2;
              y += b % 2 ? -(b + 1) / 2 : b / 2;
              if (id === 1) g.push((line = []));
              place(x / extent, y / extent, line);
            }
          }
        }
      });
      return { type, p, g };
    });
  });
  return out;
}

/* ---------- Tiles ---------- */

const R = 6371000, RAD = Math.PI / 180;
// The flat map of the page, there and back (tools/housing-grid.js), in blocks.
function xy(lon, lat, { ax, ay, lon0, cell }) {
  const l = (lon - lon0) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l);
  return [((R / 2) * Math.log((1 + b) / (1 - b))) / cell + ax, (R * Math.atan2(Math.tan(p), Math.cos(l))) / cell + ay];
}
function lonlat(x, y, { ax, ay, lon0, cell }) {
  const d = ((y - ay) * cell) / R, a = ((x - ax) * cell) / R;
  return [lon0 + Math.atan2(Math.sinh(a), Math.cos(d)) / RAD, Math.asin(Math.sin(d) / Math.cosh(a)) / RAD];
}
const col = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const row = (lat, z) => ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * 2 ** z;

let address = null;
const kept = new Map(); // the last tiles, read
function tile(z, X, Y, map) {
  const key = [z, X, Y, map.lon0, map.ax].join();
  if (kept.has(key)) {
    const t = kept.get(key);
    kept.delete(key);
    kept.set(key, t);
    return t;
  }
  address = address || fetch(PLANET).then((r) => { if (!r.ok) throw new Error("tiles " + r.status); return r.json(); }).then((j) => j.tiles[0]);
  const t = address
    .then((url) => fetch(url.replace("{z}", z).replace("{x}", X).replace("{y}", Y)))
    .then((r) => { if (!r.ok && r.status !== 404 && r.status !== 204) throw new Error("tile " + r.status); return r.ok && r.status !== 204 ? r.arrayBuffer() : new ArrayBuffer(0); })
    .then((b) => {
      // A tile is small enough to bend its corners only.
      const n = 2 ** z, at = (u, v) => xy(((X + u) / n) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * (Y + v)) / n))) / RAD, map);
      // Except far out, where one is as big as a country.
      if (z < 10) return read(new Uint8Array(b), (u, v, to) => to.push(...at(u, v)));
      const [a, b1, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
      return read(new Uint8Array(b), (u, v, to) => to.push((a[0] * (1 - u) + b1[0] * u) * (1 - v) + (c[0] * (1 - u) + d[0] * u) * v, (a[1] * (1 - u) + b1[1] * u) * (1 - v) + (c[1] * (1 - u) + d[1] * u) * v));
    });
  t.catch(() => { kept.delete(key); address = null; });
  kept.set(key, t);
  while (kept.size > 160) kept.delete(kept.keys().next().value);
  return t;
}

/* ---------- Painting ---------- */

const outlines = {};
function under(q) { // the tiles under a piece of the map
  const { rect, z } = q;
  const ps = [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => lonlat(rect[0] + u * (rect[2] - rect[0]), rect[1] + v * (rect[3] - rect[1]), q)));
  const cs = ps.map((p) => col(p[0], z)), rs = ps.map((p) => row(p[1], z)), want = [];
  for (let X = Math.floor(Math.min(...cs)); X <= Math.max(...cs); X++) for (let Y = Math.floor(Math.min(...rs)); Y <= Math.max(...rs); Y++) want.push(tile(z, X, Y, q));
  return Promise.all(want);
}
async function paint(q) {
  const { w, h, rect, size, meters } = q, [x0, , , y1] = rect;
  if (q.outline) outlines[q.area] = q.outline;
  const tiles = await under(q);

  const land = new Uint8Array(w * h).fill(q.base), rise = new Uint8Array(w * h), own = outlines[q.area] ? new Uint8Array(w * h) : null;
  // Fills rings, even-odd, row by row.
  const fill = (rings, put) => {
    let lo = Infinity, hi = -Infinity;
    for (const g of rings) for (let i = 1; i < g.length; i += 2) { const r = (y1 - g[i]) / size; if (r < lo) lo = r; if (r > hi) hi = r; }
    for (let r = Math.max(0, Math.floor(lo)); r < Math.min(h, Math.ceil(hi)); r++) {
      const y = y1 - (r + 0.5) * size, xs = [];
      for (const g of rings) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y) xs.push(((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]);
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const to = Math.min(w, (xs[i + 1] - x0) / size);
        for (let c = Math.max(0, Math.ceil((xs[i] - x0) / size - 0.5)); c + 0.5 < to; c++) put(r * w + c);
      }
    }
  };
  // Draws a line this many squares wide.
  const line = (g, wide, put) => {
    const reach = Math.max(0, wide / 2 - 0.5), n = Math.ceil(reach);
    for (let i = 2; i < g.length; i += 2) {
      const ax = (g[i - 2] - x0) / size, ay = (y1 - g[i - 1]) / size, bx = (g[i] - x0) / size, by = (y1 - g[i + 1]) / size;
      if (Math.max(ax, bx) < -n || Math.min(ax, bx) > w + n || Math.max(ay, by) < -n || Math.min(ay, by) > h + n) continue;
      const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
      for (let s = 0; s <= steps; s++) {
        const x = Math.floor(ax + ((bx - ax) * s) / steps), y = Math.floor(ay + ((by - ay) * s) / steps);
        for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
          if (n && a * a + b * b > (reach + 0.3) ** 2) continue;
          if (x + a >= 0 && y + b >= 0 && x + a < w && y + b < h) put((y + b) * w + x + a);
        }
      }
    }
  };
  const all = (name, f) => tiles.forEach((t) => (t[name] || []).forEach(f)), set = (v) => (i) => (land[i] = v);
  if (own) fill(outlines[q.area], (i) => (own[i] = 1));
  all("landcover", (s) => s.type === 3 && GREEN.has(s.p.class) && fill(s.g, set(PARK)));
  all("landuse", (s) => s.type === 3 && BUILT.has(s.p.class) && fill(s.g, set(TOWN)));
  all("landcover", (s) => s.type === 3 && s.p.class === "wood" && fill(s.g, set(WOOD)));
  all("landcover", (s) => s.type === 3 && s.p.class === "ice" && fill(s.g, set(ICE)));
  all("water", (s) => s.type === 3 && s.p.brunnel !== "tunnel" && fill(s.g, set(s.p.class === "ocean" ? 0 : LAKE)));
  if (meters < 16) all("building", (s) => s.type === 3 && fill(s.g, (i) => { if (land[i] && land[i] !== LAKE) (land[i] = HOUSE), (rise[i] = Math.max(1, Math.min(255, s.p.render_height || 5))); }));
  ORDER.forEach((c) => {
    const [wide, from, kind] = ROADS[c];
    if (meters <= from) all("transportation", (s) => { if (s.type === 2 && s.p.class === c && s.p.brunnel !== "tunnel" && !(s.p.ramp && meters > 60)) s.g.forEach((g) => line(g, wide / meters, (i) => { land[i] = kind; })); });
  });

  // Names: every street in straight pieces long enough to write along.
  const names = [], numbers = [];
  if (meters < 30) {
    const long = 24 * size;
    all("transportation_name", (s) => {
      const name = s.p["name:latin"] || s.p.name;
      if (!name || s.type !== 2 || names.length > 1500 || !(s.p.class in ROADS)) return;
      const rank = ORDER.length - ORDER.indexOf(s.p.class);
      s.g.forEach((g) => {
        let from = 0, len = 0;
        for (let i = 2; i < g.length; i += 2) {
          len += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]);
          if (len < long && i < g.length - 2) continue;
          const chord = Math.hypot(g[i] - g[from], g[i + 1] - g[from + 1]), mx = (g[i] + g[from]) / 2, my = (g[i + 1] + g[from + 1]) / 2;
          if (chord > 0.9 * len && chord > 6 * size && mx > rect[0] && mx < rect[2] && my > rect[1] && my < rect[3]) names.push([name, g[from], g[from + 1], g[i], g[i + 1], rank]);
          from = i;
          len = 0;
        }
      });
    });
  }
  if (meters < 6) all("housenumber", (s) => { if (s.type === 1 && s.p.housenumber && s.g[0]) { const [x, y] = s.g[0]; if (x > rect[0] && x < rect[2] && y > rect[1] && y < rect[3]) numbers.push([String(s.p.housenumber), x, y]); } });
  names.sort((a, b) => a[5] - b[5] || Math.hypot(b[3] - b[1], b[4] - b[2]) - Math.hypot(a[3] - a[1], a[4] - a[2]));
  return { land, own, rise, names, numbers };
}

// One at a time, and only the newest: what was asked for in between is old.
let next = null, busy = false;
async function work() {
  if (busy) return;
  busy = true;
  while (next) {
    const q = next;
    next = null;
    try {
      const out = await paint(q);
      postMessage({ id: q.id, ...out }, [out.land.buffer, out.rise.buffer, ...(out.own ? [out.own.buffer] : [])]);
    } catch (e) {
      postMessage({ id: q.id, error: String(e && e.message) });
    }
  }
  busy = false;
}
// The heights of the ground, one byte per square (tools/build-housing-hills.py
// says how they are packed): { hills: address, w, h } -> { hills: bytes or null }.
async function hills({ hills: url, w, h }) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("hills " + r.status);
  let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  if (b.length !== w * h) throw new Error("hills: " + b.length);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const l = x ? b[i - 1] : 0, a = y ? b[i - w] : 0, c = x && y ? b[i - w - 1] : 0, lo = l < a ? l : a, hi = l < a ? a : l;
    b[i] += c >= hi ? lo : c <= lo ? hi : l + a - c;
  }
  return b;
}
onmessage = (e) => {
  if (e.data.hills) return void hills(e.data).then((b) => postMessage({ hills: b }, [b.buffer]), () => postMessage({ hills: null }));
  if (e.data.warm) return void under(e.data).catch(() => {}); // only fetch: it is needed soon
  if (e.data.outline) outlines[e.data.area] = e.data.outline;
  next = e.data;
  work();
};
