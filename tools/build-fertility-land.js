/*
 * build-fertility-land.js — cuts the world into the blocks of the Fertility
 * decline map (js/fertility-blocks.js): which country each block belongs to,
 * how high the ground lies there, and what grows on it. Six sizes: 160 km wide
 * (level 0, the whole world), 80, 40, 20, 10 and 5 km (level 5, close up).
 * You only need this if the outlines or the map's size change; fertility
 * numbers live elsewhere (tools/build-fertility-map.js).
 *
 * What it makes, in js/data/fertility-land/ (raise LAND_V in js/fertility-blocks.js):
 *   index.js             the countries, their name's place, and which tiles there are
 *   world.bin            levels 0 to 2, the whole world
 *   <level>-<x>-<y>.bin  levels 3 to 5, in tiles of 512 × 512 blocks, fetched as you zoom in
 * Each .bin is gzipped: for every level or tile three layers of one byte per
 * block, row by row from the top left:
 *   the country (its place in the list + 1, 0 = sea);
 *   the height, 255 × √(metres / 6500), each written as the difference from a
 *     guess out of its three neighbours before it (as in lossless JPEG);
 *   the land: 0 open, 1 forest, 2 desert, 3 fields, 4 wetland, 5 ice, 6 lake, 7 river.
 *
 * How to run it (Node.js 18 or newer, about a minute):
 *   1. In a spare folder:
 *        npm i world-atlas@2.0.2 d3-geo@3.1.1 topojson-client@3.1.0 i18n-iso-countries@7.11.3 pngjs@7.0.0
 *   2. In the same folder, the downloads (all free to use with credit):
 *        dem/<x>_<y>.png    heights: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/<x>/<y>.png
 *                           (Terrain Tiles on AWS), x 0–63, y 1–44
 *        cover/<x>_<y>.png  land cover: https://cover.tiltshiftmaps.com/4/<x>/<y>.png
 *                           (ESA WorldCover 2021), x 0–15, y 0–11; some don't exist
 *        ne_10m_lakes.geojson, ne_10m_rivers_lake_centerlines.geojson, ne_10m_glaciated_areas.geojson
 *                           from https://github.com/nvkelso/natural-earth-vector (public domain)
 *   3. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-fertility-land.js <spare folder>
 */
const fs = require("fs"), path = require("path"), vm = require("vm"), zlib = require("zlib");
const d3 = require("d3-geo");
const topojson = require("topojson-client");
const iso = require("i18n-iso-countries");
const { PNG } = require("pngjs");

const SRC = process.argv[2];
if (!SRC) {
  console.error("Usage: node tools/build-fertility-land.js <folder with the downloads>");
  process.exit(1);
}
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "js/data/fertility-land");
const COLS = 250, ROWS = 111; // of level 0
const TOP = 5, K = 2 ** TOP, W = COLS * K, H = ROWS * K; // the finest
const TILE = 512, TALLEST = 6500;
const RIVERS = { 3: 3, 4: 4, 5: 6 }; // the smallest rivers (Natural Earth's rank) at each level

/* ---------- The page's own lists ---------- */

const page = { Dash: {} };
page.window = page;
vm.createContext(page);
["world-shapes.js", "population.js"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data", f), "utf8"), page));
const codes = Object.keys(page.Dash.WORLD_SHAPES.shapes).sort();
const isSmall = (code) => Boolean(page.Dash.isSmallCountry && page.Dash.isSmallCountry(code));

/* ---------- The flat map: the Natural Earth projection, as on the other world maps ---------- */

const JOIN = { Somaliland: "SOM", "N. Cyprus": "CYP", "Åland": "FIN", "Siachen Glacier": "IND", Kosovo: "XKX" };
const topology = require("world-atlas/countries-10m.json");
const groups = {};
topology.objects.countries.geometries.forEach((g) => {
  const code = JOIN[g.properties.name] || (g.id && iso.numericToAlpha3(g.id));
  if (codes.includes(code)) (groups[code] = groups[code] || []).push(g);
});
console.log("no outline:", codes.filter((c) => !groups[c]).join(" ") || "none");
const shape = {};
// d3 wants every outer ring one way round and every hole the other; the files don't all agree.
const turned = (g) => ({
  type: "MultiPolygon",
  coordinates: (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((p) => p.map((r, i) => (d3.geoArea({ type: "Polygon", coordinates: [r] }) > 2 * Math.PI) === (i === 0) ? r.slice().reverse() : r)),
});
codes.forEach((c) => groups[c] && (shape[c] = turned(topojson.merge(topology, groups[c]))));
const land = { type: "FeatureCollection", features: Object.values(shape).map((geometry) => ({ type: "Feature", geometry })) };
const projection = d3.geoNaturalEarth1().rotate([-10, 0]).precision(0.05).fitWidth(W, land);
const [[, top], [, bottom]] = d3.geoPath(projection).bounds(land);
projection.translate([projection.translate()[0], projection.translate()[1] - top + (H - (bottom - top)) / 2]);
console.log("land from", top.toFixed(0), "to", bottom.toFixed(0), "in", H, "rows");
const [tx, ty] = projection.translate(), scale = projection.scale();

// Fills (or, for a line, draws) a shape on a grid 1 / by as fine as the finest.
function trace(geometry, by = 1) {
  const rings = [];
  let ring;
  d3.geoPath(projection, {
    moveTo: (x, y) => rings.push((ring = [[x / by, y / by]])),
    lineTo: (x, y) => ring.push([x / by, y / by]),
    closePath: () => ring.push(ring[0]),
    arc() {}, beginPath() {},
  })(geometry);
  return rings;
}
function fill(geometry, paint) {
  const at = new Map(); // row -> where the outline crosses the middle of it
  trace(geometry).forEach((r) => {
    for (let i = 1; i < r.length; i++) {
      let [x0, y0] = r[i - 1], [x1, y1] = r[i];
      if (y0 === y1) continue;
      if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
      for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y + 0.5 < y1 && y < H; y++) {
        const x = x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0);
        if (at.has(y)) at.get(y).push(x);
        else at.set(y, [x]);
      }
    }
  });
  at.forEach((xs, y) => {
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x + 0.5 < xs[i + 1] && x < W; x++) paint(y * W + x);
  });
}

/* ---------- The finest blocks ---------- */

console.time("countries");
const own = new Uint8Array(W * H);
codes.forEach((c, i) => shape[c] && fill(shape[c], (j) => (own[j] = i + 1)));
console.timeEnd("countries");

const read = (f) => { const p = path.join(SRC, f); return fs.existsSync(p) ? PNG.sync.read(fs.readFileSync(p)) : null; };
const S = 16384; // the downloads: the world in 16384 × 16384 points, web map style
console.time("pictures");
const metres = new Int16Array(S * 45 * 256);
for (let x = 0; x < 64; x++) for (let y = 1; y < 45; y++) {
  const p = read(`dem/${x}_${y}.png`);
  if (!p) throw new Error("missing dem " + x + " " + y);
  for (let r = 0, i = 0; r < 256; r++) for (let c = 0, o = (y * 256 + r) * S + x * 256; c < 256; c++, i += 4) metres[o + c] = p.data[i] * 256 + p.data[i + 1] - 32768;
}
const KIND = { "89c180": 1, "7ebc96": 4, "9ac4a5": 4, e1cea9: 2, d3d998: 3, deedf4: 5 }; // the rest: open land
const cover = new Uint8Array(S * 12 * 1024);
for (let x = 0; x < 16; x++) for (let y = 0; y < 12; y++) {
  const p = read(`cover/${x}_${y}.png`), kinds = new Map();
  if (!p) continue;
  for (let r = 0, i = 0; r < 1024; r++) for (let c = 0, o = (y * 1024 + r) * S + x * 1024; c < 1024; c++, i += 4) {
    if (p.data[i + 3] < 128) continue;
    const k = (p.data[i] << 16) | (p.data[i + 1] << 8) | p.data[i + 2];
    if (!kinds.has(k)) kinds.set(k, KIND[k.toString(16).padStart(6, "0")] || 0);
    cover[o + c] = kinds.get(k);
  }
}
console.timeEnd("pictures");

// Where a place of the map lies in the downloads. In this projection the
// latitude depends on the row alone.
console.time("blocks");
const high = new Float32Array(W * H), kind = new Uint8Array(W * H);
const raw = d3.geoNaturalEarth1Raw, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const line = (y) => {
  const phi = raw.invert(0, (ty - y) / scale)[1], wide = raw(1, phi)[0];
  return { r: clamp(Math.floor((0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)) * S), 256, 45 * 256 - 1), wide };
};
for (let y = 0; y < H; y++) {
  const lines = [1 / 6, 0.5, 5 / 6].map((d) => line(y + d));
  for (let x = 0, j = y * W; x < W; x++, j++) {
    if (!own[j]) continue;
    let h = 0;
    const count = [0, 0, 0, 0, 0, 0];
    for (const { r, wide } of lines) for (const d of [1 / 6, 0.5, 5 / 6]) {
      const lon = (x + d - tx) / scale / wide + (10 * Math.PI) / 180, c = ((Math.floor((lon / (2 * Math.PI) + 0.5) * S) % S) + S) % S;
      h += Math.max(0, metres[r * S + c]);
      count[r < 12 * 1024 ? cover[r * S + c] : 0]++;
    }
    high[j] = h / 9;
    kind[j] = count.indexOf(Math.max(...count));
  }
}
const shapes = (f) => JSON.parse(fs.readFileSync(path.join(SRC, "ne_10m_" + f + ".geojson"), "utf8")).features;
shapes("glaciated_areas").forEach((f) => fill(turned(f.geometry), (j) => own[j] && (kind[j] = 5)));
shapes("lakes").forEach((f) => fill(turned(f.geometry), (j) => own[j] && (kind[j] = 6)));
console.timeEnd("blocks");

/* ---------- The bigger blocks ---------- */

const levels = [];
levels[TOP] = { w: W, h: H, own, high, kind };
for (let l = TOP - 1; l >= 0; l--) {
  const k = 2 ** (TOP - l), w = COLS * 2 ** l, h = ROWS * 2 ** l;
  const o = new Uint8Array(w * h), hi = new Float32Array(w * h), kd = new Uint8Array(w * h), best = {};
  for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
    const mine = {}, kinds = [0, 0, 0, 0, 0, 0, 0];
    let n = 0, sum = 0;
    for (let a = 0; a < k; a++) for (let b = 0, j = (r * k + a) * W + c * k; b < k; b++, j++) {
      if (!own[j]) continue;
      mine[own[j]] = (mine[own[j]] || 0) + 1;
      kinds[kind[j]]++;
      sum += high[j];
      n++;
    }
    if (!n) continue;
    hi[i] = sum / n;
    kd[i] = kinds.indexOf(Math.max(...kinds));
    const all = Object.entries(mine).sort((a, b) => b[1] - a[1]);
    all.forEach(([m, v]) => { if (!best[m] || v > best[m][0]) best[m] = [v, i]; });
    if (n >= 0.45 * k * k) o[i] = +all[0][0];
  }
  // Every country on the lists keeps at least one block, however small it is.
  const blocks = new Array(codes.length + 1).fill(0);
  o.forEach((m) => blocks[m]++);
  codes.forEach((code, i) => {
    const b = best[i + 1];
    if (blocks[i + 1] || !b || (isSmall(code) && (o[b[1]] || l < 2))) return;
    const near = [0, 1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w].map((d) => b[1] + d).find((j) => blocks[o[j]] > 1 || !o[j]);
    if (near == null) return console.log("no room for", code, "at level", l);
    blocks[o[near]]--;
    if (near !== b[1]) (hi[near] = hi[b[1]]), (kd[near] = kd[b[1]]);
    o[near] = i + 1;
    blocks[i + 1] = 1;
  });
  levels[l] = { w, h, own: o, high: hi, kind: kd };
}
// Rivers, as thin as a block at each level.
const rivers = shapes("rivers_lake_centerlines").filter((f) => f.geometry && f.properties.featurecla !== "Lake Centerline");
Object.entries(RIVERS).forEach(([l, most]) => {
  const v = levels[l], by = 2 ** (TOP - l);
  rivers.filter((f) => f.properties.scalerank <= most).forEach((f) => trace(f.geometry, by).forEach((r) => {
    for (let i = 1; i < r.length; i++) {
      const [[x0, y0], [x1, y1]] = [r[i - 1], r[i]], n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1;
      if (n > 200) continue; // over the edge of the map
      for (let s = 0; s <= n; s++) {
        const c = Math.floor(x0 + ((x1 - x0) * s) / n), y = Math.floor(y0 + ((y1 - y0) * s) / n), j = y * v.w + c;
        if (c >= 0 && y >= 0 && c < v.w && y < v.h && v.own[j] && v.kind[j] !== 6) v.kind[j] = 7;
      }
    }
  }));
});

/* ---------- Where each name goes: the middle of the widest part ---------- */

const names = {};
{
  const v = levels[4], far = new Float32Array(v.w * v.h);
  const same = (i, j) => v.own[i] === v.own[j];
  for (const dir of [1, -1]) for (let n = 0; n < far.length; n++) {
    const i = dir > 0 ? n : far.length - 1 - n;
    if (!v.own[i]) continue;
    if (dir > 0) far[i] = 1e6;
    [[-1, 1], [-v.w, 1], [-v.w - 1, 1.41], [-v.w + 1, 1.41]].forEach(([d, s]) => { const j = i + d * dir; far[i] = Math.min(far[i], j >= 0 && j < far.length && same(i, j) ? far[j] + s : 1); });
  }
  far.forEach((d, i) => { const m = v.own[i]; if (m && (!names[m] || d > names[m][2])) names[m] = [((i % v.w) + 0.5) / 16, (Math.floor(i / v.w) + 0.5) / 16, d]; });
  const area = new Array(codes.length + 1).fill(0);
  levels[TOP].own.forEach((m) => area[m]++);
  Object.keys(names).forEach((m) => (names[m] = [+names[m][0].toFixed(2), +names[m][1].toFixed(2), +(area[m] / K / K).toFixed(3)]));
}

/* ---------- The files ---------- */

function layers(v, c0, r0, w, h) {
  const out = Buffer.alloc(3 * w * h), n = w * h, q = new Uint8Array(n);
  let any = false;
  for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
    const j = (r0 + r) * v.w + c0 + c, inside = c0 + c < v.w && r0 + r < v.h, m = inside ? v.own[j] : 0;
    const left = c ? q[i - 1] : 0, above = r ? q[i - w] : 0, corner = c && r ? q[i - w - 1] : 0;
    const guess = corner >= Math.max(left, above) ? Math.min(left, above) : corner <= Math.min(left, above) ? Math.max(left, above) : left + above - corner;
    if (m) any = true;
    q[i] = m ? Math.round(255 * Math.sqrt(Math.min(1, v.high[j] / TALLEST))) : guess;
    out[i] = m;
    out[n + i] = (q[i] - guess) & 255;
    out[2 * n + i] = m ? v.kind[j] : 0;
  }
  return any ? out : null;
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let total = 0;
const save = (name, data) => { const z = zlib.gzipSync(data, { level: 9 }); total += z.length; fs.writeFileSync(path.join(OUT, name), z); return z.length; };
console.log("world.bin", save("world.bin", Buffer.concat([0, 1, 2].map((l) => layers(levels[l], 0, 0, levels[l].w, levels[l].h)))));
const tiles = [];
let biggest = 0;
for (let l = 3; l <= TOP; l++) for (let y = 0; y * TILE < levels[l].h; y++) for (let x = 0; x * TILE < levels[l].w; x++) {
  const data = layers(levels[l], x * TILE, y * TILE, TILE, TILE);
  if (!data) continue;
  tiles.push(`${l}-${x}-${y}`);
  biggest = Math.max(biggest, save(`${l}-${x}-${y}.bin`, data));
}
fs.writeFileSync(
  path.join(OUT, "index.js"),
  "/* Made by tools/build-fertility-land.js. The blocks of the Fertility decline map: each country's\n" +
    " * code, the place of its name (column, row) and its size in blocks of 160 km, and the tiles there are. */\n" +
    "window.Dash = window.Dash || {};\nDash.FERTILITY_LAND = " +
    JSON.stringify({ cols: COLS, rows: ROWS, tile: TILE, tallest: TALLEST, countries: codes.map((c, i) => [c, ...(names[i + 1] || [])]), tiles }) +
    ";\n",
);
console.log(tiles.length, "tiles,", (total / 1e6).toFixed(1), "MB, biggest", (biggest / 1e3).toFixed(0), "KB");
levels.forEach((v, l) => console.log("level", l, v.w + " × " + v.h, "land", v.own.reduce((n, m) => n + (m > 0), 0), "countries", new Set(v.own).size - 1, "highest", v.high.reduce((a, b) => Math.max(a, b), 0).toFixed(0)));
console.log("gone at level 0:", codes.filter((c, i) => !levels[0].own.includes(i + 1)).map((c) => c + (isSmall(c) ? "" : "!")).join(" "));
if (process.argv[3]) levels.forEach((v, l) => { // to look at
  if (l > 3) return;
  const p = new PNG({ width: v.w, height: v.h });
  v.own.forEach((m, i) => { const k = [[200, 210, 160], [90, 150, 90], [230, 205, 150], [215, 215, 130], [120, 170, 150], [240, 245, 250], [90, 150, 220], [60, 110, 200]][v.kind[i]], s = 0.6 + Math.sqrt(v.high[i] / 6500) * 0.5; p.data.set(m ? [...k.map((x) => Math.min(255, x * s * (0.85 + (m % 5) * 0.06))), 255] : [255, 255, 255, 255], i * 4); });
  fs.writeFileSync(path.join(process.argv[3], "level" + l + ".png"), PNG.sync.write(p));
});
