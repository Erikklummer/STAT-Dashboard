/*
 * housing-blocks.js — the map of Housing > Map, in small 3D blocks: first all
 * of Denmark, one block per 2.5 × 2.5 km, coloured and raised by one number
 * at a time (the asking price per m² to start with); then, when you click or
 * scroll into a municipality, its towns, forests, fields and main roads in
 * small squares with every home for sale as a block on top.
 *
 * Erik asked for this look in December 2026, after a video of US maps by
 * @zxckjp on X, and on 28 December for one map instead of a street map and a
 * block map. js/housing.js is the page around it.
 *
 *   STATS      the numbers you can pick: classes, colours, heights
 *   closeUp()  one area's small squares (js/data/housing-land/<code>.js)
 *   fineBlock() Denmark in smaller blocks for when you zoom in
 *   scene()    the drawing and the camera: plain WebGL 2, no library. Every
 *              block is one box that the graphics card moves from where it is
 *              (A) to where it is going (B), so thousands stay smooth.
 *   closer()   in scene(): the streets, buildings and land in ever smaller
 *              squares as you zoom in (js/housing-streets-worker.js)
 *   mount()    the map on the page: pointer, wheel, buttons, key, names
 *
 * The camera glides towards a goal: dragging and zooming only move the goal,
 * and the ground under the pointer stays under it. Nothing is drawn while
 * nothing moves. With "reduce motion" on, everything changes at once.
 * Colours are --hb-* in css/themes.css. The data is made by
 * tools/build-housing-blocks.js and tools/build-housing-land.js.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_BLOCKS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RAD = Math.PI / 180;

  /* ---------- The numbers ---------- */

  const YEAR = 2026;
  const COL = { c: 0, r: 1, m: 2, n: 3, price: 4, built: 5 };
  // breaks: where each colour starts, after the first. tall: 0–1, how high a
  // block stands. block: the number in one square (missing = the
  // municipality's number everywhere in it). whole: only whole numbers.
  const STATS = [
    {
      id: "homes",
      whole: true,
      label: "Homes for sale",
      title: "Homes for sale",
      sub: "Homes for sale in each square of 2.5 × 2.5 km",
      key: "Homes for sale per 2.5 × 2.5 km",
      breaks: [1, 3, 6, 10, 20, 50],
      block: (b) => b[COL.n],
      muni: (m) => m.homes,
      tall: (v) => Math.sqrt(v / 323),
      text: (v) => num(v) + (v === 1 ? " home" : " homes"),
      tick: (v) => num(v),
      heads: ["Most homes for sale", "Fewest"],
      source: "homes",
    },
    {
      id: "price",
      label: "Asking price",
      title: "Asking price per m²",
      sub: "The middle asking price per m² of the 15 homes for sale nearest to each block",
      key: "Asking price, kr per m²",
      breaks: [6000, 9000, 13000, 20000, 30000, 50000],
      block: (b) => b[COL.price] * 100,
      muni: (m) => m.price,
      tall: (v) => v / 100000,
      text: (v) => num(Math.round(v / 100) * 100) + " kr/m²",
      tick: (v) => v / 1000 + "k",
      heads: ["Most expensive", "Cheapest"],
      source: "homes",
    },
    {
      id: "age",
      whole: true,
      label: "Age",
      title: "Age of the homes for sale",
      sub: "How old the middle one of the 15 homes for sale nearest to each block is",
      key: "Age in years",
      breaks: [45, 55, 65, 75, 95, 115],
      block: (b) => Math.max(0, YEAR - b[COL.built]),
      muni: (m) => YEAR - m.built,
      tall: (v) => (0.4 * v) / 180,
      text: (v) => num(v) + " years (built " + (YEAR - v) + ")",
      short: (v) => num(v) + " years",
      tick: (v) => num(v),
      heads: ["Oldest homes", "Newest homes"],
      source: "homes",
    },
    {
      id: "days",
      whole: true,
      label: "Days to sell",
      title: "Days it takes to sell a home",
      sub: "Average time on the market in each municipality, the four quarters up to Q2 2026",
      key: "Days to sell",
      breaks: [75, 100, 125, 150, 175, 200],
      muni: (m) => m.days,
      tall: (v) => (0.5 * v) / 302,
      text: (v) => num(v) + " days",
      tick: (v) => num(v),
      heads: ["Slowest to sell", "Quickest to sell"],
      source: "fd",
    },
    {
      id: "cut",
      label: "Discount",
      title: "Discount off the asking price",
      sub: "How far below the last asking price homes sell in each municipality, the four quarters up to Q2 2026",
      key: "Discount in %",
      breaks: [2, 3, 4, 5, 6, 7],
      muni: (m) => m.cut,
      tall: (v) => (0.5 * v) / 11.25,
      text: (v) => num(v, 1) + "%",
      tick: (v) => num(v),
      heads: ["Biggest discount", "Smallest discount"],
      source: "fd",
    },
    {
      id: "since",
      label: "Since 2000",
      title: "Sale prices since 2000",
      sub: "How many times higher the sale price per m² is than in 2000, not adjusted for inflation",
      key: "Price now ÷ price in 2000",
      breaks: [1.6, 1.9, 2.2, 2.6, 3, 3.6],
      muni: (m) => m.since,
      tall: (v) => (0.6 * v) / 5.66,
      text: (v) => num(v, 1) + " times",
      tick: (v) => num(v, 1),
      heads: ["Risen the most", "Risen the least"],
      source: "fd",
    },
  ];
  const statOf = (id) => STATS.find((s) => s.id === id);
  const valueOf = (s, b) => (s.block ? s.block(b) : s.muni(D().munis[b[COL.m]]));
  const classOf = (s, v) => s.breaks.filter((x) => v >= x).length;

  // "--hb-price: #a, #b, …" -> a list of CSS colours.
  const list = (name) => (Dash.cssColor(name) || "").split(",").map((c) => c.trim()).filter(Boolean);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  /* ---------- Denmark ---------- */

  // The flat map: the same sum as tools/housing-grid.js, in metres.
  function xy(lon, lat) {
    const l = (lon - 10.5) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l), R = 6371000;
    return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))];
  }

  // Places in blocks from the middle of the map: x east, y north. Bornholm
  // lies 150 km further east, so it moves into a box, as on Denmark maps.
  const BOX = { x0: 97, x1: 118, y0: 5, y1: 25 };
  let land = null;
  function layout() {
    if (land) return land;
    const { blocks, munis, origin, cell } = D();
    const isl = munis.findIndex((m) => m.code === "bornholm");
    const main = blocks.filter((b) => b[2] !== isl), other = blocks.filter((b) => b[2] === isl);
    const span = (l, i) => [Math.min(...l.map((b) => b[i])), Math.max(...l.map((b) => b[i]))];
    const [c0, c1] = span(main, 0), [r0, r1] = span(main, 1), [i0, i1] = span(other, 0), [j0, j1] = span(other, 1);
    const cx = (c0 + c1) / 2, cy = (r0 + r1) / 2;
    const dx = Math.round((BOX.x0 + BOX.x1 - i0 - i1) / 2), dy = Math.round((BOX.y0 + BOX.y1 - j0 - j1) / 2);
    const moved = (code) => (code === "bornholm" ? [dx, dy] : [0, 0]);
    // Column and row of the big map (whole numbers in a block's middle) -> place.
    const place = (c, r, code) => { const m = moved(code); return [c + m[0] - cx, cy - r - m[1]]; };
    const cells = blocks.map((b) => { const [x, y] = place(b[0], b[1], munis[b[2]].code); return { x, y, b }; });
    const key = (x, y) => Math.round(x * 2) + "," + Math.round(y * 2);
    const byPlace = new Map(cells.map((q, i) => [key(q.x, q.y), i]));
    const [hx, hy] = [cells[0].x, cells[0].y];
    return (land = {
      cells, place,
      radius: Math.max(...cells.map((q) => Math.hypot(q.x, q.y))),
      find: (x, y) => byPlace.get(key(Math.round(x - hx) + hx, Math.round(y - hy) + hy)) ?? -1, // the block on a place, or -1
      spot: (lon, lat, code) => { const [x, y] = xy(lon, lat); return place((x - origin[0]) / (cell * 1000) - 0.5, (origin[1] - y) / (cell * 1000) - 0.5, code); },
      frame: [[BOX.x0 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y0], [BOX.x0 - cx, cy - BOX.y0]],
      // Back from a place to the big map's column and row (whole numbers on a
      // block's edges), and if that is in Bornholm's box.
      square: (x, y) => { const isle = x > BOX.x0 - cx && x < BOX.x1 - cx && y > cy - BOX.y1 && y < cy - BOX.y0; return [x + cx + 0.5 - (isle ? dx : 0), cy - y + 0.5 - (isle ? dy : 0), isle]; },
      isle: isl,
      points: cells.map((q) => [q.x, q.y]).concat([[BOX.x0 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y1]]),
    });
  }

  /* ---------- Denmark in smaller blocks, for when you zoom in ---------- */

  // Level 1 = blocks half as wide, 2 = a quarter (js/data/housing-fine.js,
  // fetched at the first zoom), 3 = an eighth (housing-finest.js, fetched when
  // you come closer). Raise FINE_V when the files change.
  const FINE_V = 2, fine = [], fining = {};
  function script(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = () => { el.remove(); reject(new Error("couldn't load " + src)); };
      document.head.append(el);
    });
  }
  function fetchFine(name, key) {
    return (fining[name] =
      fining[name] ||
      script("js/data/" + name + ".js?v=" + FINE_V).then(() => {
        const value = new Int16Array(128).fill(-1);
        for (let c = 35, i = 0; i < 90; c++) if (c !== 92) value[c] = i++;
        const read = (t) => { const out = new Uint16Array(t.length / 2); for (let i = 0; i < out.length; i++) out[i] = value[t.charCodeAt(2 * i)] * 90 + value[t.charCodeAt(2 * i + 1)]; return out; };
        Dash[key].forEach((l) => {
          const W = D().cols * l.k, H = D().rows * l.k, own = new Uint8Array(W * H), at = new Int32Array(W * H);
          for (let j = 0, i = 0; j < l.own.length; j += 2) (own.fill(l.own[j], i, i + l.own[j + 1])), (i += l.own[j + 1]);
          for (let i = 0, n = 0; i < own.length; i++) if (own[i]) at[i] = n++;
          fine[Math.log2(l.k) - 1] = { k: l.k, W, H, own, at, homes: read(l.homes), price: read(l.price), built: read(l.built) };
        });
        delete Dash[key]; // unpacked: the text isn't needed any more
      }).catch(() => setTimeout(() => delete fining[name], 5000))); // try again a little later
  }
  // The small block on a place, like one in D().blocks; null in the sea.
  function fineBlock(level, x, y) {
    const [c, r, isle] = layout().square(x, y), l = fine[level - 1], a = Math.floor(c * l.k), b = Math.floor(r * l.k);
    if (a < 0 || b < 0 || a >= l.W || b >= l.H) return null;
    const i = b * l.W + a, own = l.own[i];
    if (!own || (own - 1 === layout().isle) !== isle) return null;
    const v = l.at[i];
    return [a, b, own - 1, l.homes[v], l.price[v], l.built[v]];
  }

  /* ---------- One area, close up ---------- */

  // How high the land stands, in squares: sea, field, park, town, forest, lake, main road;
  // and close by: street, building (on top of its own height).
  const LAND = ["", "field", "park", "town", "wood", "lake", "road", "street", "house"];
  const RISE = [0, 0.8, 0.85, 1, 1.5, 0.35, 0.7, 0.7, 1];
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  function unpack(s, n) { // "A12B3" -> 0 × 12, 1 × 3
    const out = new Uint8Array(n);
    let i = 0;
    for (const m of s.matchAll(/([A-Za-z])(\d*)/g)) {
      const k = m[2] ? +m[2] : 1;
      out.fill(LETTERS.indexOf(m[1]), i, i + k);
      i += k;
    }
    return out;
  }
  // One area's land (js/data/housing-land/<code>.js), fetched the first time
  // someone points at it or goes there. Raise LAND_V when the files change.
  const LAND_V = 1, STREETS_V = 1, coming = {};
  const has = (code) => !!(Dash.HOUSING_LAND || {})[code];
  function fetchLand(code) {
    if (has(code)) return Promise.resolve();
    return (coming[code] =
      coming[code] ||
      script("js/data/housing-land/" + code + ".js?v=" + LAND_V).catch((e) => {
        delete coming[code]; // try again next time
        throw e;
      }));
  }
  // It, ready to draw: its small squares
  // (cells), the way to find one, its names and the points the camera fits.
  function closeUp(code) {
    const d = (Dash.HOUSING_LAND || {})[code];
    if (!d) return null;
    const L = layout(), { k } = d, [c0, r0, w, h] = d.at, W = w * k, H = h * k, g = 1 / k;
    const top = code.split("-")[0];
    const own = unpack(d.own, W * H), land = unpack(d.land, W * H);
    const at = (c, r) => L.place(c0 - 0.5 + (c + 0.5) * g, r0 - 0.5 + (r + 0.5) * g, top);
    const [ox, oy] = at(-0.5, -0.5);
    const cells = [], points = [], index = new Int32Array(W * H).fill(-1);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const i = r * W + c, [x, y] = at(c, r), from = L.find(x, y);
      if (!own[i] && from < 0) continue;
      index[i] = cells.length;
      cells.push({ x, y, own: own[i], land: land[i], from });
      // The corners of the area itself, for the camera.
      if (own[i] === 1 && (c === 0 || r === 0 || c === W - 1 || r === H - 1 || own[i - 1] !== 1 || own[i + 1] !== 1 || own[i - W] !== 1 || own[i + W] !== 1)) points.push([x, y]);
    }
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return {
      code, g, cells, points, box,
      near: d.near,
      mid: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2],
      size: Math.hypot(w, h) / 2,
      rect: [ox, oy - h, ox + w, oy],
      covers: (x, y) => x > ox && y < oy && x < ox + w && y > oy - h,
      find: (x, y) => { const c = Math.floor((x - ox) * k), r = Math.floor((oy - y) * k); return c < 0 || r < 0 || c >= W || r >= H ? -1 : index[r * W + c]; },
      names: d.names.map(([name, c, r]) => ({ name, at: at(c, r) })),
    };
  }

  /* ---------- The drawing ---------- */

  const TALL = 20; // the highest block, in block widths
  const LIGHT = [-0.46, 0.5, 0.733]; // towards the light: up left, over your shoulder
  const F = 1 / Math.tan(13 * RAD); // a long lens: 26° from top to bottom
  const SUN = 150; // how far the shadows reach on the map of Denmark, in blocks

  // The ways the blocks can go from one number to the next (Erik, 28 December
  // 2026: different ones, at random). "id" is uMove in the shader below; one
  // way = its delays in own(), its road in at() and its size and turn in main().
  const MOVES = [
    { id: 1, name: "swirl", ms: 1700 }, // up, once around the map, and down again
    { id: 2, name: "ripple", ms: 2000, spot: true }, // rings around a spot, like a drop in water
    { id: 3, name: "rain", ms: 1900 }, // the old blocks melt away, the new ones rain down
    { id: 4, name: "flip", ms: 1800, sweep: true }, // row by row the blocks tumble over
    { id: 5, name: "spring", ms: 1900, sweep: true }, // pressed flat, then they spring up
    { id: 6, name: "burst", ms: 1700, spot: true }, // out from a spot in all directions, and back
  ];

  // Every kind of block is one box the graphics card moves from state A to
  // state B while uT goes from 0 to 1. Three layers: the big blocks, the
  // small squares of one area, and its homes.
  const VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 aA; layout(location=3) in vec2 aSA; layout(location=4) in vec3 aCA;
  layout(location=5) in vec3 aB; layout(location=6) in vec2 aSB; layout(location=7) in vec3 aCB;
  layout(location=8) in vec3 aR; layout(location=9) in float aM;
  uniform float uT, uDt, uRad, uHot, uHotT, uSelf, uSel; uniform bool uLightPass, uHomes;
  uniform vec4 uHole; // left, bottom, right, top: smaller blocks stand here
  uniform int uMove; uniform vec2 uDir; // which of MOVES (0: straight from A to B), and where to
  uniform vec2 uMid, uLow, uPale; // the middle; how flat, and how pale the surroundings, in A and B
  uniform vec4 uFog; // middle, where it starts, where it is thickest
  uniform mat3 uCam, uSun; uniform vec3 uAt; uniform vec4 uLens, uBox; uniform float uFar;
  out vec3 vN, vC, vL, vS, vW; flat out float vDim, vGlow, vRim;
  const float PI = 3.14159265;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  // Turned by g around the line a.
  mat3 turn(vec3 a, float g) { float c = cos(g), d = sin(g); return mat3(c) + (1. - c) * outerProduct(a, a) + d * mat3(0., a.z, -a.y, -a.z, 0., a.x, a.y, -a.x, 0.); }
  float ease(float q) { return q * q * (3. - 2. * q); }
  vec3 axis() { return vec3(-uDir.y, uDir.x, 0.); }
  // How far one block is, 0 to 1. Not all leave at once: d is its place in the
  // queue, k how long the queue is.
  float own(float t) {
    float across = dot(aB.xy, uDir) / uRad * .5 + .5, d = length(aB.xy - uMid) / uRad * .8 + aR.x * .2, k = .9;
    if (uMove == 2) { d = length(aB.xy - uMid) / uRad * .6; k = 1.1; }
    else if (uMove == 3) { d = aR.x * .75 + across * .25; k = 1.; }
    else if (uMove == 4) { d = across + aR.x * .05; k = 1.6; }
    else if (uMove == 5) { d = across + aR.x * .08; k = 1.; }
    else if (uMove == 6) k = .5;
    return clamp(t * (1. + k) - clamp(d, 0., 1.) * k, 0., 1.);
  }
  // Width and height on the way.
  vec2 sizeAt(float q) {
    float e = ease(q), w = sin(PI * e);
    vec2 s = mix(aSA * vec2(1., uLow.x), aSB * vec2(1., uLow.y), e);
    if (uHomes) return mix(aSA, aSB, e);
    if (uMove == 1 || uMove == 6) s *= 1. - .2 * w;
    else if (uMove == 3) s = q < .4 ? aSA * vec2(1., uLow.x) * (1. - ease(q / .4)) : aSB * vec2(1., uLow.y) * smoothstep(.4, .55, q);
    else if (uMove == 4) s.y = mix(s.y, min(s.y, s.x), smoothstep(0., .3, q) * (1. - smoothstep(.7, 1., q)));
    else if (uMove == 5) {
      float g = clamp((q - .4) / .6, 0., 1.);
      s.y = q < .4 ? mix(aSA.y * uLow.x, .12, ease(q / .4)) : mix(.12, aSB.y * uLow.y, 1. - (1. - g) * exp(-2.5 * g) * cos(11. * g));
    }
    return s;
  }
  vec3 at(float q) {
    float e = ease(q), w = sin(PI * e), up = 0.;
    vec2 v = mix(aA.xy, aB.xy, e);
    float z = mix(aA.z * uLow.x, aB.z * uLow.y, e);
    if (uHomes) return vec3(v, z + .5 * sizeAt(q).y); // a home stands on the ground, which gets flatter
    if (uMove == 1) {
      // Once around the middle of the map, pulled into a ring on the way.
      v = rot(-2. * PI * uDir.x * e) * v;
      v = mix(v, v / (length(v) + .01) * uRad * (.36 + .38 * aR.y), .8 * w);
      up = w * (8. + 22. * aR.z);
    } else if (uMove == 2) up = 26. * (1. - q) * (1. - q) * sin(5. * PI * q);
    else if (uMove == 3) {
      float g = clamp((q - .4) / .6, 0., 1.);
      z = sizeAt(q).y * .5;
      up = q < .4 ? 0. : g < .72 ? 75. * (1. - g * g / .5184) : 3. * sin(PI * (g - .72) / .28);
    } else if (uMove == 4) { z = sizeAt(q).y * .5; up = 14. * w; }
    else if (uMove == 5) z = sizeAt(q).y * .5;
    else if (uMove == 6) { vec2 o = v - uMid; v += normalize(o + (aR.xy - .5) * 6.) * uRad * (.15 + .75 * aR.y) * w; up = w * (4. + 34. * aR.z); }
    return vec3(v, z + up * uLow.y);
  }
  void main() {
    float r = own(uT), e = ease(r), w = sin(PI * e);
    vec2 s = sizeAt(r);
    vec3 size = vec3(s.x, s.x, s.y);
    vDim = 0.; vGlow = 0.;
    // After the point in aM: which sides are a border between municipalities.
    vRim = uMove == 0 ? floor(fract(aM) * 16. + .5) * step(.5, e) : 0.;
    if (uHomes) {
      bool hot = abs(float(gl_InstanceID) - uHot) < .5, sel = abs(float(gl_InstanceID) - uSel) < .5;
      if (hot) { vGlow = .3 * uHotT; size *= 1. + .16 * uHotT; }
      if (sel) { vGlow = .3; size *= 1.3; } else if (uSel >= 0.) vDim = .5;
    } else if (uSelf < 0.) vDim = uHot < 0. || abs(floor(aM) - uHot) < .5 ? 0. : uHotT;
    else {
      float pale = abs(floor(aM) - uSelf) < .5 ? 0. : 1. - (1. - mix(uPale.x, uPale.y, e)) * (abs(floor(aM) - uHot) < .5 ? 1. + 1.1 * uHotT : 1.);
      vDim = max(clamp(pale, 0., 1.), e * .9 * smoothstep(uFog.z, uFog.w, length(aB.xy - uFog.xy)));
    }
    vec3 p = aP * size;
    mat3 o = mat3(1.);
    if ((uMove == 1 || uMove == 6) && w > .001) o = turn(normalize(aR - .5 + vec3(.01, .02, .03)), w * 7. * (aR.y - .5));
    else if (uMove == 4) o = turn(axis(), 2. * PI * e);
    vec3 c = at(r), off = o * p, q = c + off;
    // A streak behind blocks that move fast.
    if (uMove == 1 || uMove == 3 || uMove == 6) { vec3 go = c - at(own(uT - uDt)); q -= go * .5 * min(1., 7. / (length(go) + .001)) * step(dot(off, go), 0.); }
    vN = o * aN; vL = p; vS = size; vC = mix(aCA, aCB, uMove > 1 ? smoothstep(.35, .65, e) : e); vW = q;
    // A block without a size isn't there.
    if (s.x < .0005 || (all(greaterThan(aB.xy, uHole.xy)) && all(lessThan(aB.xy, uHole.zw)))) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (uLightPass) { vec3 l = (q - uBox.xyz) * uSun / uBox.w; gl_Position = vec4(l.xy, clamp(-l.z / 1.75, -1., 1.), 1.); return; }
    vec3 v = (q - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth);
  }`;
  // uBox: the middle and the size of what the light sees.
  const SHADE = `
  uniform mediump sampler2DShadow uShadow; uniform mat3 uSun; uniform vec4 uBox;
  float lit(vec3 p) {
    vec3 l = (p - uBox.xyz) * uSun / uBox.w; vec3 s = vec3(l.xy, -l.z / 1.75) * .5 + .5;
    float t = 0., r = max(abs(l.x), abs(l.y));
    if (r > 1.) return 1.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) t += texture(uShadow, s + vec3(vec2(i, j) / 2048., -.0009));
    return mix(t / 9., 1., smoothstep(.85, 1., r));
  }`;
  const FRAGMENT = `#version 300 es
  precision highp float;
  in vec3 vN, vC, vL, vS, vW; flat in float vDim, vGlow, vRim; out vec4 o;
  uniform bool uLightPass; uniform vec3 uLight, uPaper; uniform mat3 uCam; uniform float uSelf;
  ${SHADE}
  void main() {
    if (uLightPass) { o = vec4(1.); return; }
    vec3 n = normalize(vN); float d = dot(n, uLight);
    // The top shows exactly the colour in the key; the sides are darker.
    float b = mix(.58, 1., clamp(max(d, dot(n, uCam[2]) * .7) / uLight.z, 0., 1.));
    // A thin edge around every block: light towards the light, dark away from it.
    vec3 h = vS * .5 - abs(vL), px = fwidth(vL) + 1e-6; vec3 side = step(abs(h), vS.x * vec3(1e-3)) * 9.;
    vec3 edge = (1. - smoothstep(vec3(0.), max(px * 1.1, vec3(.09 * vS.x)), h + side)) * clamp(.35 * vS.x / px, 0., 1.);
    b += .1 * max(edge.x * step(vL.x, 0.), edge.y * step(0., vL.y)) - .17 * max(edge.x * step(0., vL.x), edge.y * step(vL.y, 0.));
    // Close by, a square of land is itself drawn in smaller squares, so the map
    // stays as fine as it was from afar.
    if (uSelf >= 0.) {
      float big = max(length(px.xy), px.z), l = log2(vS.x / (big * 7.)), n = exp2(floor(l));
      if (l > 0.) for (int i = 0; i < 2; i++) {
        float q = vS.x / n, on = i == 0 ? 1. : fract(l);
        vec3 f = abs(fract((vL + vS * .5) / q + .5) - .5) * q + step(abs(h), vS.x * vec3(1e-3)) * 9.;
        if (n > 1.) b -= .07 * on * (1. - smoothstep(0., 1., min(f.x, min(f.y, f.z)) / (big * 1.1)));
        n *= 2.;
      }
    }
    // Tall blocks look stacked.
    if (vS.z > 1.7 * vS.x && abs(n.z) < .5) { float g = fract((vL.z + vS.z * .5) / vS.x); b -= .12 * (1. - smoothstep(0., .16, g)) * clamp(.35 * vS.x / px.z, 0., 1.); }
    float s = d > 0. ? lit(vW + n * .0009 * uBox.w) : 1.;
    vec3 c = mix(vC, vec3(1.), vGlow) * b * mix(vec3(.66, .68, .76), vec3(1.), s);
    if (vRim > .5 && n.z > .5) {
      int rim = int(vRim + .5); vec2 far = vS.xy, wide = max(px.xy * .9, vec2(.05 * vS.x));
      if ((rim & 1) != 0) far.x = min(far.x, vS.x * .5 + vL.x);
      if ((rim & 2) != 0) far.x = min(far.x, vS.x * .5 - vL.x);
      if ((rim & 4) != 0) far.y = min(far.y, vS.y * .5 + vL.y);
      if ((rim & 8) != 0) far.y = min(far.y, vS.y * .5 - vL.y);
      vec2 line = 1. - smoothstep(wide, wide + px.xy, far);
      c = mix(c, uPaper, .9 * max(line.x, line.y));
    }
    o = vec4(mix(c, uPaper, vDim), 1.);
  }`;
  const FLOOR_VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; uniform mat3 uCam; uniform vec3 uAt; uniform vec4 uLens; uniform float uFar, uDown; out vec3 vW;
  void main() { vW = vec3(aP.xy, -uDown); vec3 v = (vW - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth); }`;
  const FLOOR_FRAGMENT = `#version 300 es
  precision highp float; in vec3 vW; out vec4 o; uniform vec4 uInk; uniform bool uLine;
  ${SHADE}
  void main() { float a = uInk.a * (uLine ? 1. : 1. - lit(vW)); o = vec4(uInk.rgb * a, a); }`;

  // uCam and uSun hold right, up, back as columns; "p * matrix" gives p in them.
  function basis(yaw, tilt) {
    const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
    return [cy, sy, 0, -sy * ct, cy * ct, st, sy * st, -cy * st, ct];
  }
  const col = (m, i) => m.slice(i * 3, i * 3 + 3);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;

  function scene(canvas, hooks) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    const L = layout(), N = L.cells.length;

    const program = (vs, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      const at = {};
      return { use: () => gl.useProgram(p), u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
    };

    let blocks, floor, cubeBuf, floorVao, shadowMap, shadowFb;
    const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
    const attr = (i, n, stride, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, each); };
    function setup() {
      blocks = program(VERTEX, FRAGMENT);
      floor = program(FLOOR_VERTEX, FLOOR_FRAGMENT);
      // One box: six faces of two triangles.
      const cube = [];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const p = (u, v) => { const q = [0, 0, 0]; q[a] = s / 2; q[(a + 1) % 3] = u / 2; q[(a + 2) % 3] = v / 2; const n = [0, 0, 0]; n[a] = s; return [...q, ...n]; };
        const [k, l, m, n] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
        cube.push(...(s > 0 ? [k, l, m, k, m, n] : [k, m, l, k, n, m]).flat());
      }
      cubeBuf = buffer(new Float32Array(cube));
      floorVao = gl.createVertexArray();
      gl.bindVertexArray(floorVao);
      const E = 1.2 * SUN, f = L.frame, thin = 0.14;
      const strip = (a, b) => { // a line on the paper
        const along = a[1] === b[1];
        const [x0, x1, y0, y1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
        const [p, q, r, s] = along ? [x0 - thin, x1 + thin, y0 - thin, y0 + thin] : [x0 - thin, x0 + thin, y0, y1];
        return [p, r, 0, q, r, 0, q, s, 0, p, r, 0, q, s, 0, p, s, 0];
      };
      buffer(new Float32Array([-E, -E, 0, E, -E, 0, E, E, 0, -E, -E, 0, E, E, 0, -E, E, 0, ...f.flatMap((a, i) => strip(a, f[(i + 1) % 4]))]));
      attr(0, 3, 3, 0, 0);
      gl.bindVertexArray(null);
      shadowMap = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      shadowFb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
      gl.drawBuffers([gl.NONE]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    /* ----- Layers of blocks ----- */

    // The same "random" numbers every time, so a map always builds the same way.
    let r = 7;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    // A layer of n blocks. group(i): the number its block is picked out by.
    // In A and B, per block: place (3), size across and up (2), colour (3).
    function layer(n, group, more) {
      const l = { n, t: 1, dt: 0, a: new Float32Array(n * 8), b: new Float32Array(n * 8), move: 0, dir: [1, 0], mid: [0, 0], rad: 1, self: -1, low: [null, null], pale: [0, 0], fog: [0, 0, 1e6, 2e6], ...more };
      const each = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) each.set([rand(), rand(), rand(), group(i)], i * 4);
      l.make = () => {
        l.vao = gl.createVertexArray();
        gl.bindVertexArray(l.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
        attr(0, 3, 6, 0, 0);
        attr(1, 3, 6, 3, 0);
        l.bufs = [l.a, l.b].map((data, j) => {
          const b = buffer(data, gl.DYNAMIC_DRAW), i = [2, 5][j];
          attr(i, 3, 8, 0, 1);
          attr(i + 1, 2, 8, 3, 1);
          attr(i + 2, 3, 8, 5, 1);
          return b;
        });
        l.each = buffer(each);
        attr(8, 3, 4, 0, 1);
        attr(9, 1, 4, 3, 1);
        gl.bindVertexArray(null);
      };
      l.set = (which, data) => { l[which] = data; gl.bindBuffer(gl.ARRAY_BUFFER, l.bufs[which === "a" ? 0 : 1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); stale = true; };
      l.drop = () => { gl.deleteVertexArray(l.vao); [...l.bufs, l.each].forEach((b) => gl.deleteBuffer(b)); };
      l.make();
      return l;
    }

    const colour = (name) => rgb(list(name)[0]);
    const sun = basis(Math.atan2(LIGHT[0], -LIGHT[1]), Math.acos(LIGHT[2]));
    let stale = true; // the shadows have to be drawn again

    /* ----- What the blocks look like ----- */

    let stat = null; // the number on show on the map of Denmark
    let here = null; // the area close up: closeUp(), its layers, its homes
    let gone = []; // the area we just left for another one, on its way out
    const heights = new Float32Array(N);

    // One block of the big map: [height, colour].
    function look(q) {
      const v = valueOf(stat, q.b);
      return [v == null ? 1 : 1 + TALL * clamp(stat.tall(v), 0, 1), v == null ? colour("--hb-none") : ramp()[classOf(stat, v)]];
    }
    let ramps = {};
    const ramp = () => ramps[stat.id] || (ramps[stat.id] = list("--hb-" + stat.id).map(rgb));
    // The map of Denmark. hide(x, y): blocks an area's small squares stand in for.
    function denmark(hide) {
      const out = new Float32Array(N * 8);
      L.cells.forEach((q, i) => {
        const [h, c] = look(q);
        heights[i] = h;
        const s = hide && hide(q.x, q.y) ? 0 : 1;
        out.set([q.x, q.y, h / 2, s, h, ...c], i * 8);
      });
      return out;
    }
    // The piece of Denmark on show in smaller blocks: { level, rect, cells,
    // layer, high, find }, or null. The big blocks leave it free (uHole).
    let patch = null;
    const within = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
    // The blocks of a patch: each one's place, width and municipality.
    function cut(level, rect) {
      const cells = [], k = 2 ** level, wide = Math.round((rect[2] - rect[0]) * k), tall = Math.round((rect[3] - rect[1]) * k), index = new Int32Array(wide * tall).fill(-1);
      const add = (n, x, y) => {
        if (n < level) {
          const q = 0.25 / 2 ** n;
          return add(n + 1, x - q, y + q), add(n + 1, x + q, y + q), add(n + 1, x - q, y - q), add(n + 1, x + q, y - q);
        }
        const g = 1 / 2 ** n, b = fineBlock(level, x, y), from = b ? -1 : L.find(x, y);
        if (!b && from < 0 && !fineBlock(1, x, y) && !fineBlock(2, x, y)) return;
        const c = Math.floor((x - g / 2 - rect[0]) * k + 0.5), r = Math.floor((rect[3] - y - g / 2) * k + 0.5), s = Math.round(g * k);
        for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) index[(r + i) * wide + c + j] = cells.length;
        cells.push({ x, y, g, b, rim: 0, m: b ? b[COL.m] : from < 0 ? -9 : L.cells[from].b[COL.m] });
      };
      for (let x = rect[0] + 0.5; x < rect[2]; x++) for (let y = rect[1] + 0.5; y < rect[3]; y++) add(0, x, y);
      // The sides where the neighbour is another municipality's: left, right, below, above.
      const find = (x, y) => (within(rect, x, y) ? index[Math.floor((rect[3] - y) * k) * wide + Math.floor((x - rect[0]) * k)] : -1);
      cells.forEach((q) => {
        if (!q.b) return;
        const by = q.g / 2 + 0.25 / k;
        [[-by, 0], [by, 0], [0, -by], [0, by]].forEach(([x, y], i) => {
          const o = cells[find(q.x + x, q.y + y)];
          if (o && o.b && o.b[COL.m] !== q.m) q.rim |= 1 << i;
        });
      });
      return { level, rect, cells, find, high: new Float32Array(cells.length) };
    }
    // How a patch looks: as itself, or as pieces of another level's blocks.
    function finely(p, level = p.level) {
      const out = new Float32Array(p.cells.length * 8);
      p.cells.forEach((q, i) => {
        let b = q.b;
        if (level !== p.level) { const n = level ? -1 : L.find(q.x, q.y); b = level ? fineBlock(level, q.x, q.y) : n < 0 ? null : L.cells[n].b; }
        if (!b) return out.set([q.x, q.y, 0, 0, 0, 0.5, 0.5, 0.5], i * 8);
        const [h, c] = look({ b });
        if (level === p.level) p.high[i] = h;
        out.set([q.x, q.y, h / 2, q.g, h, ...c], i * 8);
      });
      return out;
    }
    function heal() { // big blocks everywhere again
      if (!patch) return;
      patch.layer.drop();
      patch = null;
      stale = true;
      redraw();
    }
    // The piece of the map in the picture, and some around it, on whole blocks.
    function region(more) {
      const ps = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => ground(...p)), reach = cam.d * 1.2, e = [L.cells[0].x - 0.5, L.cells[0].y - 0.5];
      const side = (i, sign, end) => {
        const at = clamp(Math[sign > 0 ? "max" : "min"](...ps.map((p) => p[i])), cam[i ? "y" : "x"] - reach, cam[i ? "y" : "x"] + reach);
        return clamp(Math[sign > 0 ? "ceil" : "floor"](at + sign * more * cam.d - e[i]) + e[i], ...(sign > 0 ? [-Infinity, Math.floor(end - e[i]) + e[i]] : [Math.ceil(end - e[i]) + e[i], Infinity]));
      };
      return [side(0, -1, EDGE[0] - 4), side(1, -1, EDGE[1] - 4), side(0, 1, EDGE[2] + 4), side(1, 1, EDGE[3] + 4)];
    }
    // Zoomed in on Denmark the blocks break up into smaller ones, so they stay
    // about as small on the screen as they are from afar.
    const FINER = [0.52, 0.25, 0.125]; // closer than this part of the whole distance: level 1, 2, 3
    function detail() {
      if (here || !stat || flying() || tweens.some((w) => w.id === "fly" || w.id === "fine")) return;
      const near = cam.d / whole, now = patch ? patch.level : 0;
      if (near < 0.93 && !fining["housing-fine"]) fetchFine("housing-fine", "HOUSING_FINE").then(redraw);
      if (near < 0.3 && !fining["housing-finest"]) fetchFine("housing-finest", "HOUSING_FINEST").then(redraw);
      let want = Math.min(FINER.filter((x) => near < x).length, fine[2] && fine[0] ? 3 : fine[0] ? 2 : 0);
      if (want < now && near < FINER[now - 1] * 1.12) want = now; // not back and forth
      if (want === now) {
        if (!patch) return;
        const v = region(0.02), r = patch.rect;
        if (v[0] >= r[0] && v[1] >= r[1] && v[2] <= r[2] && v[3] <= r[3]) return;
      }
      const quick = Dash.motion.reduced();
      if (want < now && !quick) {
        // The small blocks grow together again.
        const l = patch.layer;
        l.set("a", finely(patch, want));
        l.rad = 1e6;
        return run(l, "fine", 320, 0, () => (want ? sharpen(want) : heal()));
      }
      if (!want) return heal();
      sharpen(want, want > now && !quick ? now : null);
    }
    function sharpen(level, from = null) {
      const p = cut(level, region(0.14)), old = patch;
      p.layer = layer(p.cells.length, (i) => p.cells[i].m + (level > 1 ? p.cells[i].rim / 16 : 0), { rad: 1e6 });
      p.layer.set("b", finely(p));
      if (old) old.layer.drop();
      patch = p;
      stale = true;
      if (from == null) return redraw();
      p.layer.set("a", finely(p, from));
      p.layer.t = 0;
      run(p.layer, "fine", 420, 1);
    }

    // Around an area close up: Denmark as flat, pale land.
    function around(area) {
      const out = new Float32Array(N * 8), c = colour("--hb-land-field"), h = area.g * RISE[1];
      L.cells.forEach((q, i) => out.set([q.x, q.y, h / 2, area.covers(q.x, q.y) ? 0 : 1, h, ...c], i * 8));
      return out;
    }
    // The area's squares as pieces of the big blocks they come from.
    function pieces(area) {
      const out = new Float32Array(area.cells.length * 8);
      area.cells.forEach((q, i) => {
        const b = patch && within(patch.rect, q.x, q.y) ? fineBlock(patch.level, q.x, q.y) : q.from < 0 ? null : L.cells[q.from].b;
        if (!b) return out.set([q.x, q.y, 0, 0, 0, 0, 0, 0], i * 8);
        const [h, c] = look({ b });
        out.set([q.x, q.y, h / 2, area.g, h, ...c], i * 8);
      });
      return out;
    }
    function asPieces(from) {
      const out = from.slice();
      for (let i = 0; i < out.length; i += 8) {
        const n = L.find(out[i], out[i + 1]);
        if (n < 0) { out[i + 2] = out[i + 3] = out[i + 4] = 0; continue; }
        const [h, c] = look(L.cells[n]);
        out[i + 2] = h / 2;
        out[i + 4] = h;
        out.set(c, i + 5);
      }
      return out;
    }
    const nothing = (from) => { const out = from.slice(); for (let i = 0; i < out.length; i += 8) out[i + 2] = out[i + 3] = out[i + 4] = 0; return out; };
    // … and as land.
    function landscape(area) {
      const cs = LAND.map((n) => (n ? colour("--hb-land-" + n) : [0, 0, 0]));
      const out = new Float32Array(area.cells.length * 8);
      const high = (area.high = new Float32Array(area.cells.length)); // how high each square is
      let k = 11;
      area.cells.forEach((q, i) => {
        k = (k * 16807) % 2147483647;
        if (!q.own) return out.set([q.x, q.y, 0, 0, 0, ...cs[1]], i * 8);
        // Trees aren't all as tall.
        const h = area.g * (q.own === 1 ? 1 : 0.7) * (RISE[q.land] + (LAND[q.land] === "wood" ? 0.5 * (k / 2147483647 - 0.5) : 0));
        high[i] = h;
        out.set([q.x, q.y, h / 2, area.g, h, ...cs[q.land]], i * 8);
      });
      return out;
    }

    // The homes for sale: one block each, side by side on a grid. A home whose
    // spot is taken goes to the nearest free one on land. The closer the camera,
    // the finer the grid (level 0, 1, 2 …), so every home comes nearer to where
    // it really is.
    const LEVELS = 7, spotKey = (c, r) => (c + 50000) * 100000 + r + 50000;
    function grid(area, level) {
      if (area.grids[level]) return area.grids[level];
      const hs = area.hs0 / 2 ** level, taken = new Map(), top = area.code.split("-")[0];
      const free = (c, r) => { if (taken.has(spotKey(c, r))) return false; const q = area.cells[area.find((c + 0.5) * hs, (r + 0.5) * hs)]; return !!q && q.own === 1; };
      const late = [];
      area.homes.forEach((h, i) => {
        const [x, y] = L.spot(h.lon, h.lat, top), c = Math.floor(x / hs), r = Math.floor(y / hs);
        if (free(c, r)) taken.set(spotKey(c, r), i);
        else late.push([i, x, y, c, r]);
      });
      late.forEach(([i, x, y, c, r]) => {
        let best = null;
        const look = (a, b) => { const d = Math.hypot((a + 0.5) * hs - x, (b + 0.5) * hs - y); if ((!best || d < best[0]) && free(a, b)) best = [d, a, b]; };
        for (let n = 1; n < 80 && !(best && best[0] < (n - 1) * hs); n++) {
          for (let k = -n; k <= n; k++) look(c + k, r - n), look(c + k, r + n);
          for (let k = 1 - n; k < n; k++) look(c - n, r + k), look(c + n, r + k);
        }
        const [, a, b] = best || [0, c, r];
        taken.set(spotKey(a, b), i);
      });
      const at = new Array(area.homes.length);
      taken.forEach((i, k) => (at[i] = [(Math.floor(k / 100000) - 50000 + 0.5) * hs, ((k % 100000) - 50000 + 0.5) * hs]));
      // Nowhere to go (it can't happen with today's homes): on its own spot.
      area.homes.forEach((h, i) => at[i] || (at[i] = L.spot(h.lon, h.lat, top)));
      return (area.grids[level] = { hs, taken, at });
    }
    function lay(area) {
      const { hs, taken, at } = grid(area, area.level), out = new Float32Array(area.homes.length * 8), wide = 0.88 * hs, high = 0.95 * hs;
      // A home stands on the highest square under it.
      const ground = (x, y) => surface(area, x, y);
      let most = 0;
      area.homes.forEach((h, i) => {
        const [x, y] = at[i], w = 0.44 * hs, low = Math.max(ground(x - w, y - w), ground(x + w, y - w), ground(x - w, y + w), ground(x + w, y + w), ground(x, y)) + 0.02 * area.g;
        most = Math.max(most, low);
        h.at = [x, y, low];
        out.set([...h.at, wide, high, ...rgb(h.color)], i * 8);
      });
      Object.assign(area, { hs, taken, high1: high, top: most });
      return out;
    }
    // Which grid suits this distance: the blocks grow on the screen as you come
    // closer, but much slower than the map.
    const levelAt = (area, d) => clamp(Math.round(0.72 * Math.log2(area.far / d)), 0, LEVELS);
    const inTheAir = (b, up) => { const out = b.slice(); for (let i = 0; i < out.length; i += 8) { out[i + 2] += up; out[i + 3] = out[i + 4] = 0; } return out; };

    // The land close up gets flatter as you come closer, so it stays a thin slab
    // on the screen. Heights are written for the area as a whole, times this.
    const slab = (area, d = cam.d) => clamp(d / area.far, 0.001, 1);
    const middle = (h) => [h.at[0], h.at[1], h.at[2] * slab(here) + here.high1 / 2]; // of a home's block

    /* ----- The streets, as you come closer ----- */

    // The piece of the area on show in smaller squares: { level, rect, w, h,
    // size, land, own, rise, names, numbers, index, high, layer }, or null
    // (area.fine). The squares under it stay away (hole). A worker reads and
    // paints it; without a connection the area's own squares stay.
    const TOP = 9, ASK = { id: 0, wait: null, got: null, later: 0 };
    let helper = null;
    // How high the land is on a place, before slab().
    function surface(area, x, y) {
      const f = area.fine;
      if (f && within(f.rect, x, y)) { const i = f.index[at2(f, x, y)]; return i < 0 ? 0 : f.high[i]; }
      const i = area.find(x, y);
      return i < 0 ? 0 : area.high[i];
    }
    const at2 = (f, x, y) => Math.min(f.h - 1, Math.floor((f.rect[3] - y) / f.size)) * f.w + Math.min(f.w - 1, Math.floor((x - f.rect[0]) / f.size));
    // The picture around the goal, on whole squares of the area.
    function around2(area, more) {
      const c = goal, reach = c.d * 1.1, r = area.rect, g = area.g, ps = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => ground(...p, c));
      const side = (i, sign) => {
        const mid = i ? c.y : c.x, v = clamp(Math[sign > 0 ? "max" : "min"](...ps.map((p) => p[i])), mid - reach, mid + reach) + sign * more * c.d;
        return clamp(r[i] + Math[sign > 0 ? "ceil" : "floor"]((v - r[i]) / g - sign * 1e-6) * g, r[i], r[i + 2]);
      };
      return [side(0, -1), side(1, -1), side(0, 1), side(1, 1)];
    }
    const holds = (a, b) => a[0] <= b[0] + 1e-6 && a[1] <= b[1] + 1e-6 && a[2] >= b[2] - 1e-6 && a[3] >= b[3] - 1e-6;
    function closer() {
      const area = here;
      if (!area || flying() || tweens.some((w) => ["land", "homes", "ground"].includes(w.id) || w.id.startsWith("gone"))) return;
      if (ASK.got) {
        const got = ASK.got;
        ASK.got = null;
        if (got.area === area && got.level === ASK.level) return lift(got);
      }
      const now = area.fine ? area.fine.level : 0, span = Math.log2(area.far / goal.d) + 0.35;
      let want = clamp(Math.floor(span), 0, TOP);
      if (want < now && span > now - 0.2) want = now; // not back and forth
      if (!want) {
        ASK.level = 0;
        if (area.fine) sink();
        return;
      }
      const view = around2(area, 0.02);
      if (view[2] <= view[0] || view[3] <= view[1]) return;
      if (area.fine && now === want && holds(area.fine.rect, view)) return void (ASK.level = want);
      if (ASK.wait && ASK.wait.area === area && ASK.wait.level === want && holds(ASK.wait.rect, view)) return;
      if (performance.now() < ASK.later) return;
      let rect = around2(area, 0.16);
      const count = (r, n) => ((r[2] - r[0]) * (r[3] - r[1]) * 4 ** n) / area.g ** 2;
      if (count(rect, want) > 110000) rect = view;
      while (want > 1 && count(rect, want) > 140000) want--;
      if (area.fine && now === want && holds(area.fine.rect, rect)) return;
      ask(area, want, rect);
    }
    function ask(area, level, rect) {
      const size = area.g / 2 ** level, meters = size * D().cell * 1000;
      if (!helper) {
        try { helper = new Worker("js/housing-streets-worker.js?v=" + STREETS_V); } catch (e) { return void (ASK.later = Infinity); }
        helper.onmessage = (e) => {
          const q = ASK.wait;
          if (!q || e.data.id !== q.id) return;
          ASK.wait = null;
          if (e.data.error) (ASK.later = performance.now() + 5000), setTimeout(redraw, 5100);
          else ASK.got = Object.assign(q, e.data);
          redraw();
        };
        helper.onerror = () => { ASK.wait = null; ASK.later = Infinity; };
      }
      const top = area.code.split("-")[0], [x, y] = L.spot(10.5, 56, top), [u, v] = xy(10.5, 56), q = D().cell * 1000;
      const outline = area.told ? null : hooks.outline(area.code).map((ring) => Float64Array.from(ring.flatMap((p) => L.spot(p[0], p[1], top))));
      area.told = true;
      ASK.level = level;
      ASK.wait = { id: ++ASK.id, area, level, rect, size, w: Math.round((rect[2] - rect[0]) / size), h: Math.round((rect[3] - rect[1]) / size) };
      helper.postMessage({ id: ASK.id, z: meters < 16 ? 14 : meters < 45 ? 13 : meters < 90 ? 12 : 11, rect, w: ASK.wait.w, h: ASK.wait.h, size, meters, ax: x - u / q, ay: y - v / q, area: area.code, outline });
    }
    // The squares of a new piece: which are there, whose they are, how high.
    function piece(f) {
      const { area, w, h, size, rect, land, own } = f, big = new Map(), n0 = w * h;
      f.index = new Int32Array(n0).fill(-1);
      const cell = new Int32Array(n0), whose = new Uint8Array(n0);
      let n = 0;
      // Land the map of Denmark doesn't have (Sweden, Germany) stays away.
      const danish = (x, y) => {
        const k = Math.floor(x * 2) * 1000 + Math.floor(y * 2);
        if (!big.has(k)) big.set(k, [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([a, b]) => L.find(x + a, y + b) >= 0));
        return big.get(k);
      };
      for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
        if (!land[i]) continue;
        const x = rect[0] + (c + 0.5) * size, y = rect[3] - (r + 0.5) * size;
        let o = own[i];
        if (!o) {
          const q = area.cells[area.find(x, y)];
          o = q && q.own > 1 ? q.own : 0;
          if (!o && !danish(x, y)) continue;
        }
        whose[n] = o;
        cell[n] = i;
        f.index[i] = n++;
      }
      Object.assign(f, { n, cell, whose, high: new Float32Array(n) });
    }
    function groundwork(f) {
      const { area, n, cell, whose, land, rise, high, w, size, rect } = f, out = new Float32Array(n * 8), g = area.g;
      const cs = LAND.map((name) => (name ? colour("--hb-land-" + name) : [0, 0, 0])), tall = 1.3 / (D().cell * 1000) / (size / g);
      let k = 11;
      for (let j = 0; j < n; j++) {
        const i = cell[j], t = land[i], c = cs[t];
        k = (k * 16807) % 2147483647;
        const up = (whose[j] === 1 ? 1 : 0.7) * (g * (RISE[t] + (t === 4 ? 0.5 * (k / 2147483647 - 0.5) : 0)) + (t === 8 ? Math.max(0.5 * g, rise[i] * tall) : 0));
        high[j] = up;
        const o = j * 8;
        out[o] = rect[0] + ((i % w) + 0.5) * size;
        out[o + 1] = rect[3] - (Math.floor(i / w) + 0.5) * size;
        out[o + 2] = up / 2;
        out[o + 3] = size;
        out[o + 4] = up;
        out[o + 5] = c[0];
        out[o + 6] = c[1];
        out[o + 7] = c[2];
      }
      return out;
    }
    // The new squares looking like what they replace: same height, same colour.
    function asBefore(f, to, old) {
      const { area } = f, out = to.slice();
      for (let j = 0; j < out.length; j += 8) {
        const x = out[j], y = out[j + 1];
        let from = area.land.b, i = -1;
        if (old && within(old.rect, x, y)) (from = old.layer.b), (i = old.index[at2(old, x, y)]);
        else i = area.find(x, y);
        if (i < 0) { out[j + 2] = out[j + 4] = 0; continue; }
        out[j + 2] = from[i * 8 + 2];
        out[j + 4] = from[i * 8 + 4];
        for (let q = 5; q < 8; q++) out[j + q] = from[i * 8 + q];
      }
      return out;
    }
    function lift(f) {
      const { area } = f, old = area.fine;
      piece(f);
      const to = groundwork(f), from = asBefore(f, to, old);
      f.layer = layer(f.n, (j) => f.whose[j], { self: 1, rad: 1e6, mid: area.mid, low: area.land.low, pale: [PALE, PALE], fog: area.land.fog, hot: area.land.hot, t: 0 });
      f.layer.set("a", from);
      f.layer.set("b", to);
      area.fine = f;
      area.land.hole = f.rect;
      if (old) old.layer.drop();
      run(f.layer, "ground", 420, 1);
      if (area.homesLayer) settle(420);
    }
    // Back to the area's own squares.
    function sink() {
      const area = here, f = area.fine;
      f.layer.set("a", asBefore(f, f.layer.b, null));
      area.fine = null;
      if (area.homesLayer) settle(320);
      area.fine = f;
      run(f.layer, "ground", 320, 0, () => bury(area));
    }
    function bury(area) {
      if (!area.fine) return;
      area.fine.layer.drop();
      area.fine = area.land.hole = null;
      stale = true;
      redraw();
    }

    /* ----- The camera ----- */

    // Where it looks (x, y on the ground), how far away it is, and how it is
    // turned. "cam" is what you see; "goal" is where it glides to.
    const HOME = { yaw: 0, tilt: 30 * RAD }, CLOSE = { yaw: 0, tilt: 42 * RAD };
    let cam = { x: 0, y: 0, d: 300, ...HOME }, goal = { ...cam };
    let W = 0, H = 0, quality = 1;
    let whole = 300; // how far away all of Denmark fits

    // The camera at this angle that shows all these points.
    function fit(points, angle, w = W, h = H, pad = PAD) {
      const [rt, up, back] = [0, 1, 2].map((i) => col(basis(angle.yaw, angle.tilt), i));
      const fx = (F * h) / 2, mx = Math.max(40, (w - pad[0] - pad[2]) / 2), my = Math.max(40, (h - pad[1] - pad[3]) / 2);
      // Measured from the middle of the points; from there it closes in.
      const ox = points.reduce((t, p) => t + p[0], 0) / points.length, oy = points.reduce((t, p) => t + p[1], 0) / points.length;
      const ps = points.map((p) => { const q = [p[0] - ox, p[1] - oy, 0]; return [dot(q, rt), dot(q, up), dot(q, back)]; });
      let a = 0, b = 0, d;
      for (let n = 0; n < 10; n++) {
        d = 1e-3;
        for (const p of ps) d = Math.max(d, p[2] + (Math.abs(p[0] - a) * fx) / mx, p[2] + (Math.abs(p[1] - b) * fx) / my);
        const e = [Infinity, -Infinity, Infinity, -Infinity];
        for (const p of ps) { const k = 1 / (d - p[2]), x = (p[0] - a) * k, y = (p[1] - b) * k; e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.min(e[2], y); e[3] = Math.max(e[3], y); }
        a += ((e[0] + e[1]) / 2) * d;
        b += ((e[2] + e[3]) / 2) * d;
      }
      a += (((pad[2] - pad[0]) / 2) * d) / fx;
      b += (((pad[1] - pad[3]) / 2) * d) / fx;
      // From the plane through the middle of the map to the ground.
      const at = [0, 1, 2].map((i) => rt[i] * a + up[i] * b), s = at[2] / back[2];
      return { x: ox + at[0] - back[0] * s, y: oy + at[1] - back[1] * s, d: d + s, yaw: angle.yaw, tilt: angle.tilt };
    }
    const PAD = [18, 26, 18, 56]; // left, top, right, bottom (the key)
    const NEAR = [40, 72, 64, 44];
    const homeView = (w, h) => (here ? fit(here.points, CLOSE, w, h, NEAR) : fit(L.points, HOME, w, h));
// Closer than this to a municipality and you go in: about 30 km from top
    // to bottom anywhere, closer still at a small one.
    const LOW = 0.055, reachOf = {};
    function enterAt(code) {
      const id = code.split("-")[0], key = W + "x" + H;
      if (reachOf.key !== key) Object.keys(reachOf).forEach((k) => delete reachOf[k]), (reachOf.key = key);
      return (reachOf[id] = reachOf[id] || clamp(2 * fit(L.cells.filter((q) => D().munis[q.b[COL.m]].code === id).flatMap((q) => [[q.x - 0.5, q.y - 0.5], [q.x + 0.5, q.y + 0.5]]), CLOSE, W, H, NEAR).d, whole * LOW, whole * 0.08));
    }
    const EDGE = [-90, -76, Math.max(90, L.frame[1][0]), Math.max(76, L.frame[2][1])]; // Denmark with Bornholm's box
    function limits(c) {
      const b = here ? here.box : EDGE, m = here ? Math.min(Math.max(b[2] - b[0], b[3] - b[1]) * 0.25, c.d * 0.25) : 0;
      c.x = clamp(c.x, b[0] - m, b[2] + m);
      c.y = clamp(c.y, b[1] - m, b[3] + m);
      c.d = here ? clamp(c.d, Math.min(here.far * 0.05, 0.16), here.far * 1.7) : clamp(c.d, whole * LOW * 0.9, whole * 1.15);
      c.tilt = clamp(c.tilt, 0, 62 * RAD);
      return c;
    }

    const flat = () => clamp(Math.min(Math.pow(cam.d / whole, 0.6), (1.5 * cam.d) / whole), 0.02, 1); // Denmark's blocks stand lower when the camera is close
    const eye = (c) => { const m = basis(c.yaw, c.tilt), b = col(m, 2); return { m, from: [c.x + b[0] * c.d, c.y + b[1] * c.d, b[2] * c.d] }; };
    // The line of sight through a point of the picture.
    function ray(px, py, c = cam) {
      const { m, from } = eye(c), x = ((px / W) * 2 - 1) * (W / H / F), y = (1 - (py / H) * 2) / F;
      return { from, dir: [0, 1, 2].map((i) => m[i] * x + m[3 + i] * y - m[6 + i]) };
    }
    // The spot on the ground under a point of the picture.
    function ground(px, py, c = cam) {
      const { from, dir } = ray(px, py, c), t = -from[2] / Math.min(dir[2], -0.12);
      return [from[0] + dir[0] * t, from[1] + dir[1] * t];
    }
    // Where a place on the map is in the picture.
    function project(p, c = cam, w = W, h = H) {
      const m = basis(c.yaw, c.tilt), q = [p[0] - c.x, p[1] - c.y, p[2]];
      const k = F / (c.d - dot(q, col(m, 2)));
      return [((dot(q, col(m, 0)) * k * h) / w + 1) * (w / 2), (1 - dot(q, col(m, 1)) * k) * (h / 2)];
    }

    /* ----- One picture ----- */

    // What the light sees: all of Denmark, or the area close up.
    let box = { x: 0, y: 0, r: SUN };
    let hot = -1, hotT = 0, sel = -1;
    function draw(w, h, c = cam) {
      if (gl.isContextLost()) return;
      const m = basis(c.yaw, c.tilt), light = Float32Array.from(LIGHT), sunM = Float32Array.from(sun);
      const lens = [(F * h) / w, F, c.d, c.d * 0.06], far = c.d * 4 + 30, at = [c.x, c.y, 0];
      const paper = colour("--hb-paper"), dark = document.documentElement.dataset.mode === "dark", low = flat();
      // Close to the ground the light looks at a smaller piece, so the shadows
      // stay sharp: half, a quarter … of it, in steps, so they don't swim.
      const under = [box.x, box.y, 0, box.r];
      if ((here || patch) && !flying()) {
        const need = c.d * (0.3 + (0.3 * w) / h) * 1.3, r = box.r / 2 ** clamp(Math.floor(Math.log2(box.r / need)), 0, 8);
        if (r < box.r) (under[0] = Math.round(c.x / (r / 4)) * (r / 4)), (under[1] = Math.round(c.y / (r / 4)) * (r / 4)), (under[3] = r);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      blocks.use();
      const u = blocks.u;
      gl.uniformMatrix3fv(u("uCam"), false, m);
      gl.uniformMatrix3fv(u("uSun"), false, sunM);
      gl.uniform3fv(u("uAt"), at);
      gl.uniform4fv(u("uLens"), lens);
      gl.uniform4fv(u("uBox"), under);
      gl.uniform1f(u("uFar"), far);
      gl.uniform3fv(u("uLight"), light);
      gl.uniform3fv(u("uPaper"), paper);
      gl.uniform1i(u("uShadow"), 0);
      gl.uniform1f(u("uHotT"), hotT);
      const layers = [big, patch && patch.layer, ...gone, ...(here ? [here.land, here.fine && here.fine.layer, here.homesLayer] : [])].filter((l) => l && l.n);
      // The sides of a box, as in the buffer: left, right, front, back, bottom, top.
      const wide = Math.sin(Math.atan(Math.hypot(1, w / h) / F)), b = col(m, 2);
      const seen = (v, tol) => [-v[0], v[0], -v[1], v[1], -v[2], v[2]].flatMap((x, i) => (x > -tol && i !== 4 ? [i] : []));
      const paint = (faces) => layers.forEach((l) => {
        gl.uniform1i(u("uHomes"), l.homes ? 1 : 0);
        gl.uniform1f(u("uT"), l.t);
        gl.uniform1f(u("uDt"), l.t > 0 && l.t < 1 ? l.dt : 0);
        gl.uniform1f(u("uRad"), l.rad);
        gl.uniform2fv(u("uMid"), l.mid);
        gl.uniform1i(u("uMove"), l.t < 1 ? l.move : 0);
        gl.uniform2fv(u("uDir"), l.dir);
        gl.uniform4fv(u("uHole"), l === big && patch ? patch.rect : l.hole || [0, 0, 0, 0]);
        gl.uniform2fv(u("uLow"), l.low.map((x) => (typeof x === "function" ? x() : x ?? low)));
        gl.uniform2fv(u("uPale"), l.pale);
        gl.uniform4fv(u("uFog"), l.fog);
        gl.uniform1f(u("uSelf"), l.self);
        gl.uniform1f(u("uHot"), l.hot ? l.hot() : hot);
        gl.uniform1f(u("uSel"), l.homes ? sel : -1);
        gl.bindVertexArray(l.vao);
        // Blocks between two numbers can show any side; the others only those towards you.
        if (l.move && l.t < 1) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, l.n);
        else faces.forEach((f) => gl.drawArraysInstanced(gl.TRIANGLES, f * 6, 6, l.n));
      });
      // 1. What the light sees; only when something but the camera moved.
      const shade = (here ? slab(here) : low) + "|" + under.join();
      if (stale || shade !== draw.shade) {
        draw.shade = shade;
        gl.uniform1i(u("uLightPass"), 1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
        gl.viewport(0, 0, 2048, 2048);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        paint(seen(LIGHT, 0));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        stale = false;
      }
      // 2. The paper: only the shadows on it and Bornholm's box.
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      floor.use();
      gl.uniformMatrix3fv(floor.u("uCam"), false, m);
      gl.uniformMatrix3fv(floor.u("uSun"), false, sunM);
      gl.uniform3fv(floor.u("uAt"), at);
      gl.uniform4fv(floor.u("uLens"), lens);
      gl.uniform4fv(floor.u("uBox"), under);
      gl.uniform1f(floor.u("uFar"), far);
      gl.uniform1f(floor.u("uDown"), (1.4 * c.d) / whole); // the map floats a little over the paper
      gl.uniform1i(floor.u("uShadow"), 0);
      gl.uniform1i(floor.u("uLine"), 0);
      gl.uniform4f(floor.u("uInk"), 0.05, 0.05, 0.12, dark ? 0.5 : 0.2);
      gl.depthMask(false);
      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const ink = 0.6 * (big.move ? clamp(Math.max(1 - big.t * 5, (big.t - 0.75) / 0.25), 0, 1) : 1) * clamp((c.d / whole - 0.3) * 4, 0, 1);
      if (ink) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(floor.u("uLine"), 1);
        gl.uniform4f(floor.u("uInk"), ...rgb(Dash.cssColor("--muted")), ink);
        gl.drawArrays(gl.TRIANGLES, 6, 24);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true);
      // 3. The blocks.
      blocks.use();
      gl.uniform1i(u("uLightPass"), 0);
      paint(seen(b, wide));
      gl.bindVertexArray(null);
      return ink;
    }

    /* ----- What is under the pointer ----- */

    // The blocks of the homes are small, so a near miss counts too.
    function nearest(px, py) {
      if (!here || !here.taken) return null;
      const m = basis(cam.yaw, cam.tilt), k0 = (F * H) / 2;
      let best = null, bd = 7;
      here.homes.forEach((h, i) => {
        const a = middle(h), q = [a[0] - cam.x, a[1] - cam.y, a[2]], k = k0 / (cam.d - (q[0] * m[6] + q[1] * m[7] + q[2] * m[8]));
        const d = Math.hypot(W / 2 + (q[0] * m[0] + q[1] * m[1] + q[2] * m[2]) * k - px, H / 2 - (q[0] * m[3] + q[1] * m[4] + q[2] * m[5]) * k - py);
        if (d < bd) (bd = d), (best = i);
      });
      return best;
    }
    // { home } or { code } (an area), with { block } on the map of Denmark; or null.
    function pick(px, py) {
      if (!W) return null;
      const by = nearest(px, py);
      const { from, dir } = ray(px, py), low = flat(), thin = here ? slab(here) : 1;
      const top = here ? Math.max((here.top || 0) * thin + (here.high1 || 0), here.g * 2 * thin) : (TALL + 1) * low, unit = here ? Math.min(here.fine ? here.fine.size : here.g, here.hs || 1) : patch ? 1 / 2 ** patch.level : 1;
      const step = (0.2 * unit) / Math.hypot(...dir);
      for (let t = (top - from[2]) / dir[2], end = -from[2] / dir[2]; t <= end + step; t += step) {
        const x = from[0] + dir[0] * t, y = from[1] + dir[1] * t, z = Math.max(0, from[2] + dir[2] * t);
        if (here) {
          const q = here.taken ? here.taken.get(spotKey(Math.floor(x / here.hs), Math.floor(y / here.hs))) : null;
          if (q != null) {
            const a = here.homes[q].at, w = 0.46 * here.hs;
            if (Math.abs(x - a[0]) < w && Math.abs(y - a[1]) < w && Math.abs(z - a[2] * thin - here.high1 / 2) < 0.5 * here.hs) return { home: q };
          }
          const i = here.find(x, y), c = i >= 0 && here.cells[i];
          if (c && c.own && z <= surface(here, x, y) * thin) return by != null ? { home: by } : { code: here.near[c.own - 1], near: c.own };
        }
        if (!here && patch && within(patch.rect, x, y)) {
          const i = patch.find(x, y), q = i >= 0 && patch.cells[i];
          if (q && q.b && z <= patch.high[i] * low) return { code: D().munis[q.m].code, muni: q.m, block: q.b, fine: true };
          continue;
        }
        const i = z <= (here ? here.g * thin : 1e9) && !(here && here.covers(x, y)) ? L.find(x, y) : -1;
        if (i >= 0 && (here || z <= heights[i] * low)) { const m = L.cells[i].b[COL.m]; return { code: D().munis[m].code, muni: m, block: L.cells[i].b }; }
      }
      return null;
    }

    /* ----- Moving ----- */

    let raf = 0, tweens = [], dead = false, last = 0, moving = false;
    let anchor = null; // the spot that stays under the pointer while zooming
    let glide = 45; // how softly the camera follows, in ms
    const near = (a, b, e) => Math.abs(a - b) < e;
    const still = () => near(cam.x, goal.x, cam.d * 2e-5) && near(cam.y, goal.y, cam.d * 2e-5) && near(cam.d / goal.d, 1, 2e-4) && near(cam.yaw, goal.yaw, 2e-4) && near(cam.tilt, goal.tilt, 2e-4);
    function follow(dt) {
      const by = (ms) => 1 - Math.exp(-dt / ms);
      cam.d *= Math.pow(goal.d / cam.d, by(85));
      cam.yaw += (goal.yaw - cam.yaw) * by(70);
      cam.tilt += (goal.tilt - cam.tilt) * by(70);
      if (anchor) {
        const g = ground(anchor.x, anchor.y);
        cam.x += anchor.g[0] - g[0];
        cam.y += anchor.g[1] - g[1];
        limits(cam);
        if (near(cam.d / goal.d, 1, 2e-4)) (goal.x = cam.x), (goal.y = cam.y), (anchor = null);
      } else {
        cam.x += (goal.x - cam.x) * by(glide);
        cam.y += (goal.y - cam.y) * by(glide);
      }
      if (still() && !anchor) cam = { ...goal };
    }
    const settled = () => !tweens.length && !anchor && still();

    let slow = 0;
    const frame = (now) => {
      raf = 0;
      if (dead || !W) return;
      const dt = moving ? clamp(now - last, 1, 50) : 16;
      // A slow computer: fewer pixels while things move, all of them at rest.
      if (moving) {
        slow = slow * 0.9 + (now - last) * 0.1;
        if (slow > 26 && quality > 0.5) (quality = Math.max(0.5, quality * 0.8)), (slow = 16), pixels();
      }
      last = now;
      moving = true;
      const ended = [];
      const running = tweens;
      tweens = [];
      running.forEach((w) => {
        if (w.start == null) w.start = now;
        const t = clamp((now - w.start - w.wait) / w.ms, 0, 1);
        if (now - w.start >= w.wait) w.step(t);
        if (t < 1) tweens.push(w);
        else if (w.done) ended.push(w.done);
      });
      ended.forEach((done) => done());
      if (!flying()) follow(dt);
      if (here) refine(), closer();
      else detail();
      if (settled()) {
        moving = false;
        slow = 0;
        if (quality < 1 && document.visibilityState === "visible") (quality = 1), pixels();
      }
      hooks.frame(draw(W, H), settled());
      if (!settled()) redraw();
    };
    const redraw = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    function stop(id) { tweens = tweens.filter((w) => w.id !== id); }
    function tween(id, ms, step, done, wait = 0) {
      stop(id);
      if (Dash.motion.reduced() || !ms) {
        step(1);
        if (done) done();
      } else tweens.push({ id, ms, step, done, wait });
      redraw();
    }
    // Moves a layer's blocks from where they are to t = to.
    function run(l, id, ms, to, done, wait) {
      const from = l.t;
      l.dt = 24 / ms;
      tween(id, ms * Math.max(0.3, Math.abs(to - from)), (t) => { l.t = from + (to - from) * t; stale = true; }, done, wait);
    }
    const flying = () => tweens.some((w) => w.id === "cam");
    function pixels() {
      const dpr = Math.min(2, window.devicePixelRatio || 1) * quality;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    // A flight: out, across and in, along the smoothest way between two views
    // (van Wijk and Nuij 2003, the way street maps fly).
    function fly(to, { ms, done } = {}) {
      const a = { ...cam }, RHO = 1.35, u1 = Math.hypot(to.x - a.x, to.y - a.y) * F * 0.5, [w0, w1] = [a.d, to.d];
      const turn = ((((to.yaw - a.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      let S, at;
      if (u1 < 0.02 * Math.min(w0, w1)) {
        S = Math.abs(Math.log(w1 / w0)) / RHO;
        at = (s) => [S ? s / S : 1, w0 * Math.pow(w1 / w0, S ? s / S : 1)];
      } else {
        const b = (i) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * RHO ** 4 * u1 * u1) / (2 * (i ? w1 : w0) * RHO * RHO * u1);
        const r0 = Math.log(Math.sqrt(b(0) ** 2 + 1) - b(0)), r1 = Math.log(Math.sqrt(b(1) ** 2 + 1) - b(1));
        S = (r1 - r0) / RHO;
        at = (s) => [(w0 * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))) / (RHO * RHO * u1), (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0)];
      }
      anchor = null;
      goal = { ...to };
      const from = { ...box }, light = here ? { x: here.mid[0], y: here.mid[1], r: here.size * 1.25 } : { x: 0, y: 0, r: SUN };
      const time = ms ?? clamp(420 * S, 450, 1900);
      tween("cam", time, (t) => {
        const e = ease(t), [m, d] = t === 1 ? [1, to.d] : at(e * S);
        cam = { x: mix(a.x, to.x, m), y: mix(a.y, to.y, m), d, yaw: a.yaw + turn * e, tilt: mix(a.tilt, to.tilt, e) };
        box = { x: mix(from.x, light.x, e), y: mix(from.y, light.y, e), r: from.r * Math.pow(light.r / from.r, e) };
        if (t === 1) (cam = { ...to }), (goal = { ...to }), (box = light);
      }, done);
      return time;
    }
    // The pointer takes over: the camera stops where it is, the light doesn't.
    function grab() {
      if (flying()) {
        stop("cam");
        box = here ? { x: here.mid[0], y: here.mid[1], r: here.size * 1.25 } : { x: 0, y: 0, r: SUN };
        stale = true;
      }
      goal = { ...cam };
      anchor = null;
    }

    /* ----- The map of Denmark ----- */

    const RISE_MS = 1200;
    // The next way to go: every one once, in a new order each time around, and
    // never the same twice in a row.
    let bag = [], lastMove = null;
    function nextMove() {
      if (!bag.length) {
        bag = MOVES.map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        if (bag[0] === lastMove) bag.push(bag.shift());
      }
      return (lastMove = bag.shift());
    }
    // It never looks quite the same: from another side, or around another spot.
    function heading(move) {
      const a = Math.random() * 2 * Math.PI;
      const q = L.cells[Math.floor(Math.random() * N)];
      return { move: move.id, dir: move.sweep ? [Math.cos(a), Math.sin(a)] : [a < Math.PI ? 1 : -1, 0], mid: move.spot ? [q.x, q.y] : [0, 0] };
    }
    let big = null;
    const rest = () => { [big, patch && patch.layer].forEach((l) => l && ((l.move = 0), (l.mid = [0, 0]))); };
    // Shows another number. ready() is called on the way, when the blocks are
    // changing colour, so the title and key change with them.
    function show(next, { ready, landed, still } = {}) {
      const swap = () => {
        stat = next;
        if (ready) ready();
      };
      if (here) { // close up the map of Denmark isn't on show
        swap();
        return landed && landed();
      }
      const both = () => (patch ? [big, patch.layer] : [big]);
      const put = (t) => { both().forEach((l) => (l.t = t)); stale = true; };
      if (still || Dash.motion.reduced()) {
        stop("fly");
        stat = next;
        big.set("b", denmark());
        if (patch) patch.layer.set("b", finely(patch));
        put(1);
        if (ready) ready();
        redraw();
        return landed && landed();
      }
      // Still on its way to another map? Then land quickly first.
      if (tweens.some((w) => w.id === "fly")) {
        const from = big.t;
        return tween("fly", 260 * (1 - from), (t) => put(from + (1 - from) * t), () => show(next, { ready, landed }));
      }
      // The small blocks first finish breaking up.
      const half = tweens.filter((w) => w.id === "fine");
      stop("fine");
      half.forEach((w) => { w.step(1); if (w.done) w.done(); });
      const first = !stat, before = big.b, move = first ? null : nextMove();
      stat = next;
      const to = denmark(), from = first ? to.slice() : before;
      // The first map rises from flat, pale land; the others go one of MOVES.
      if (first) for (let i = 0; i < N; i++) from.set([0.5, 1, 1, ...colour("--hb-none")], i * 8 + 2);
      big.set("a", from);
      big.set("b", to);
      Object.assign(big, { move: 0, mid: [0, 0], t: 0, rad: L.radius, self: -1, low: [null, null], pale: [0, 0] }, move && heading(move));
      if (patch) {
        const l = patch.layer;
        l.set("a", l.b);
        l.set("b", finely(patch));
        Object.assign(l, { move: big.move, dir: big.dir, mid: big.mid, rad: big.rad, t: 0, dt: 24 / move.ms });
      }
      let told = !ready;
      const tell = () => { if (!told) (told = true), ready(); };
      if (first) tell();
      const ms = first ? RISE_MS : move.ms;
      big.dt = 24 / ms;
      tween("fly", ms, (t) => {
        put(t);
        if (t > 0.35) tell();
      }, () => { rest(); if (landed) landed(); });
    }

    /* ----- Into an area, and back ----- */

    // Everything that is on its way arrives at once.
    function finish() {
      const all = tweens.filter((w) => w.id !== "cam" && w.id !== "hot");
      tweens = tweens.filter((w) => !all.includes(w));
      all.forEach((w) => { w.step(1); if (w.done) w.done(); });
      rest();
    }
    // The big blocks around an area: pale, picked out by municipality.
    function outskirts(area) {
      const self = D().munis.findIndex((m) => m.code === area.code.split("-")[0]);
      Object.assign(big, { self, rad: L.radius * 0.6, mid: area.mid, low: [null, () => slab(area)], pale: [0, FAR], fog: [...area.mid, area.size * 0.5, area.size * 1.4] });
      big.hot = () => (area.hotCode ? D().munis.findIndex((m) => m.code === area.hotCode) : -1);
    }
    const PALE = 0.55, FAR = 0.88;

    // stay: you came by scrolling, so the camera stays over the same spot.
    function open(code, homes, { instant, stay } = {}) {
      finish();
      const area = closeUp(code);
      if (!area) return;
      const old = here, quick = instant || Dash.motion.reduced();
      hot = -1;
      sel = -1;
      here = area;
      let view = homeView();
      area.far = view.d;
      if (stay && cam.d * 0.8 < view.d) {
        // Over the spot under the pointer, with as much of the area in the picture as fits.
        const d = Math.min(cam.d, goal.d) * 0.85, on = anchor ? anchor.g : [cam.x, cam.y], half = [((d / F) * W) / H, d / F];
        const mid = [cam.x, cam.y].map((v, i) => { const a = area.box[i], b = area.box[i + 2], m = Math.min(half[i] * 0.75, (b - a) / 2); return clamp(v + (on[i] - v) * 0.3, a + m, b - m); });
        view = limits({ x: mid[0], y: mid[1], d, ...CLOSE });
      }
      // A home is a little bigger than a square of the land, smaller where
      // there are so many that they would hide the town.
      const unit = area.far / whole, room = area.cells.reduce((t, q) => t + (q.own === 1 ? area.g ** 2 : 0), 0);
      area.hs0 = clamp(Math.sqrt((0.3 * room) / (homes.length || 1)), 1.25 * unit, 1.9 * unit);
      area.grids = [];
      area.level = levelAt(area, view.d);
      const ground = landscape(area);
      area.homes = homes;
      area.land = layer(area.cells.length, (i) => area.cells[i].own, { self: 1, rad: area.size, mid: area.mid, low: [null, () => slab(area)], pale: [0, PALE], fog: [...area.mid, area.size * 0.7, area.size * 1.5], t: 0 });
      area.land.hot = () => (area.hotCode ? area.near.indexOf(area.hotCode) + 1 : -1);
      area.land.set("b", ground);
      area.land.set("a", old ? nothing(area.land.b) : pieces(area));
      area.homesLayer = homes.length ? layer(homes.length, () => 0, { homes: true, rad: Math.max(area.box[2] - area.box[0], area.box[3] - area.box[1]) / 2, mid: area.mid, low: [() => slab(area), () => slab(area)], t: 0, hot: () => hot }) : null;
      if (homes.length) {
        const b = lay(area);
        area.homesLayer.set("b", b);
        area.homesLayer.set("a", inTheAir(b, area.hs * 14));
      }
      // Denmark around it.
      const was = old ? big.b : denmark((x, y) => area.covers(x, y));
      if (old) for (let i = 0; i < N; i++) if (area.covers(L.cells[i].x, L.cells[i].y)) was[i * 8 + 3] = 0;
      big.set("a", was);
      big.set("b", around(area));
      outskirts(area);
      if (old) (big.low = [() => slab(area), () => slab(area)]), (big.pale = [FAR, FAR]);
      big.t = 0;
      if (patch) {
        const l = patch.layer, was = l.b.slice(), c = colour("--hb-land-field"), h = area.g * RISE[1], to = new Float32Array(was.length);
        patch.cells.forEach((q, i) => {
          if (area.covers(q.x, q.y)) was[i * 8 + 3] = 0;
          to.set([q.x, q.y, h / 2, was[i * 8 + 3], h, ...c], i * 8);
        });
        l.set("a", was);
        l.set("b", to);
        Object.assign(l, { self: big.self, rad: big.rad, mid: big.mid, low: big.low, pale: big.pale, fog: big.fog, hot: big.hot, t: 0 });
      }
      if (old) {
        // The area we come from sinks into the ground.
        gone = [old.land, old.fine && old.fine.layer, old.homesLayer].filter(Boolean);
        gone.forEach((l) => { l.set("a", nothing(l.b)); l.low = [() => slab(old), () => slab(old)]; l.pale = [l.pale[1], l.pale[1]]; });
      }
      const drop = () => { gone.forEach((l) => l.drop()); gone = []; stale = true; redraw(); };
      if (quick) {
        big.t = area.land.t = 1;
        if (area.homesLayer) area.homesLayer.t = 1;
        drop();
        heal();
        stop("cam");
        cam = { ...view };
        goal = { ...view };
        anchor = null;
        box = { x: area.mid[0], y: area.mid[1], r: area.size * 1.25 };
        stale = true;
        return redraw();
      }
      const ms = fly(view, { done: hooks.arrived });
      gone.forEach((l, i) => run(l, "gone" + i, 550, 0, i ? null : drop));
      run(big, "big", ms * 0.8, 1);
      if (patch) run(patch.layer, "patch", ms * 0.8, 1, heal);
      run(area.land, "land", Math.max(900, ms * 0.85), 1, null, old ? ms * 0.2 : 0);
      if (area.homesLayer) run(area.homesLayer, "homes", 1000, 1, null, ms * 0.6);
    }

    // Back to Denmark: all of it, or (near) only so far that you see what is around.
    function close({ instant, near } = {}) {
      if (!here) return;
      finish();
      const area = here, layers = [area.homesLayer, area.fine && area.fine.layer, area.land].filter(Boolean);
      hot = -1;
      sel = -1;
      area.hotCode = null;
      area.land.set("a", pieces(area));
      if (area.fine) {
        // The streets turn into pieces of Denmark's blocks together with the rest.
        const l = area.fine.layer;
        l.set("a", asPieces(l.b));
        Object.assign(l, { low: [null, () => slab(area)], pale: [0, PALE], rad: area.land.rad, t: 1 });
      }
      big.set("a", denmark((x, y) => area.covers(x, y)));
      big.low = [null, () => slab(area)];
      big.pale = [0, FAR];
      area.land.low = [null, () => slab(area)];
      area.land.pale = [0, PALE];
      here = null;
      gone = layers;
      const landed = () => {
        gone.forEach((l) => l.drop());
        gone = [];
        big.set("b", denmark());
        Object.assign(big, { t: 1, self: -1, low: [null, null], pale: [0, 0], fog: [0, 0, 1e6, 2e6], hot: null, rad: L.radius, mid: [0, 0] });
        redraw();
      };
      let view = homeView();
      const d = Math.max(enterAt(area.code) * 1.7, area.far * 1.4);
      if (near && d < whole * 0.7) view = limits({ x: cam.x, y: cam.y, d, ...HOME });
      if (instant || Dash.motion.reduced()) {
        stop("cam");
        cam = { ...view };
        goal = { ...view };
        anchor = null;
        box = { x: 0, y: 0, r: SUN };
        return landed();
      }
      const ms = fly(view, { done: hooks.arrived });
      if (area.homesLayer) run(area.homesLayer, "homes", 420, 0);
      run(big, "big", ms * 0.85, 0);
      if (area.fine) run(area.fine.layer, "streets", ms * 0.9, 0);
      run(area.land, "land", ms * 0.9, 0, landed);
    }

    // Other homes, or other colours for the same ones.
    function recolour(homes) {
      if (!here || !here.homesLayer || homes.length !== here.homes.length) return;
      const l = here.homesLayer;
      if (l.t < 1) return finish(), recolour(homes);
      here.homes = homes;
      settle(500);
    }
    // The homes glide to their new spots or colours.
    function settle(ms) {
      const l = here.homesLayer, old = l.b, b = lay(here);
      if (b.every((x, i) => x === old[i])) return;
      l.rad = 1e6; // all at once, not from the middle out
      l.set("a", old);
      l.set("b", b);
      l.t = 0;
      run(l, "homes", ms, 1);
    }
    // Close enough for a finer grid (or far enough for a coarser one)?
    function refine() {
      const l = here && here.homesLayer;
      if (!l || l.t < 1) return;
      const want = levelAt(here, cam.d);
      if (want === here.level) return;
      here.level = want;
      settle(380);
    }

    setup();
    big = layer(N, (i) => L.cells[i].b[COL.m], { rad: L.radius });
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      setup();
      [big, patch && patch.layer, ...gone, ...(here ? [here.land, here.fine && here.fine.layer, here.homesLayer] : [])].forEach((l) => l && l.make());
      stale = true;
      redraw();
    });

    const zoomBy = (k, px, py) => {
      if (flying()) grab();
      const g = anchor && near(anchor.x, px, 2) && near(anchor.y, py, 2) ? anchor.g : ground(px, py);
      const c = { ...cam, d: goal.d * k };
      const want = c.d;
      limits(c);
      anchor = { x: px, y: py, g };
      goal = { ...goal, d: c.d };
      redraw();
      return want;
    };

    return {
      show, open, close, recolour, pick, redraw, project, ground, zoomBy,
      cam: () => cam,
      whole: () => whole,
      patch: () => patch,
      moves: (names) => { if (names) bag = names.map((n) => MOVES.find((m) => m.name === n)); return MOVES.map((m) => m.name); }, // what comes next (for testing)
      area: () => here,
      slab: () => (here ? slab(here) : 1),
      middle,
      asking: () => !!(ASK.wait || ASK.got),
      stat: () => stat,
      enterAt,
      flying,
      busy: () => tweens.some((w) => w.id !== "hot" && w.id !== "cam"),
      moving: () => !settled(),
      size(w, h) {
        const first = !W, atHome = first || (!flying() && nearHome());
        W = w;
        H = h;
        if (!w) return;
        whole = fit(L.points, HOME).d;
        const v = homeView();
        if (here) here.far = v.d;
        if (atHome) {
          cam = { ...v };
          goal = { ...v };
        }
        pixels();
        // Right away: changing the size empties the canvas.
        if (raf) cancelAnimationFrame(raf);
        frame(performance.now());
      },
      // Fades the other municipalities: a little under the pointer, so the map
      // still reads, and more from the list.
      hot(m, much = 0.3) {
        if (m === hot || (m < 0 && hot < 0)) return;
        const from = hotT;
        if (m >= 0) {
          if (here) hotT = 0;
          hot = m;
          tween("hot", 140, (t) => (hotT = here ? t : from + (much - from) * t));
        } else tween("hot", 200, (t) => (hotT = from * (1 - t)), () => (hot = -1));
      },
      // Lights up a neighbour of the area close up.
      hotArea(code) {
        if (!here || here.hotCode === code) return;
        here.hotCode = code;
        hot = -1;
        hotT = 0;
        if (code) tween("hot", 160, (t) => (hotT = t));
        redraw();
      },
      choose(i) { sel = i; redraw(); },
      /* Dragging: the ground follows the pointer, and glides on when it lets go. */
      grab() { grab(); glide = 28; },
      pan(from, px, py) {
        const g = ground(px, py, goal);
        goal.x += from[0] - g[0];
        goal.y += from[1] - g[1];
        limits(goal);
        redraw();
      },
      release(vx, vy) {
        glide = 170;
        goal.x += vx * glide;
        goal.y += vy * glide;
        limits(goal);
        redraw();
      },
      goal: () => goal,
      turn(yaw, tilt) {
        if (flying()) grab();
        anchor = null;
        goal.yaw = yaw;
        goal.tilt = tilt;
        limits(goal);
        redraw();
      },
      shift(dx, dy) { // by a share of the picture (the arrow keys)
        if (flying()) grab();
        const s = (goal.d / F) * 2, [c, n] = [Math.cos(goal.yaw), Math.sin(goal.yaw)];
        glide = 90;
        goal.x += (dx * c - dy * n) * s;
        goal.y += (dx * n + dy * c) * s;
        limits(goal);
        redraw();
      },
      home() { fly(homeView()); },
      straight() { fly({ ...goal, ...(here ? CLOSE : HOME) }, { ms: 500 }); },
      nearHome,
      // Flies to one home, in the part of the picture a panel of this width
      // leaves free. Without closer: only when the panel would hide it.
      visit(i, cover, closer) {
        const h = here && here.homes[i];
        if (!h || !h.at) return;
        const [px] = project(middle(h));
        if (!closer && px > 30 && px < W - cover - 30) return;
        const d = closer ? Math.min(cam.d, here.far * 0.2) : cam.d, c = { x: h.at[0], y: h.at[1], d, yaw: cam.yaw, tilt: cam.tilt };
        const s = ((cover / 2) * d) / ((F * H) / 2);
        c.x += Math.cos(c.yaw) * s;
        c.y += Math.sin(c.yaw) * s;
        fly(c, { ms: Dash.motion.reduced() ? 0 : 800 });
      },
      // Light or dark: the same picture in the other colours.
      repaint(homes) {
        ramps = {};
        if (!stat) return;
        finish();
        if (!here) {
          big.set("b", denmark());
          if (patch) patch.layer.set("b", finely(patch));
        } else {
          here.homes = homes || here.homes;
          here.land.set("b", landscape(here));
          big.set("b", around(here));
          if (here.fine) here.fine.layer.set("b", groundwork(here.fine));
          if (here.homesLayer) here.homesLayer.set("b", lay(here));
        }
        redraw();
      },
      // The map as it stands, drawn again in another shape (the download).
      picture(b, scale, write) {
        const keep = [canvas.width, canvas.height, sel];
        const out = document.createElement("canvas");
        out.width = canvas.width = Math.max(1, Math.round(b.w * scale));
        out.height = canvas.height = Math.max(1, Math.round(b.h * scale));
        sel = -1;
        const c = nearHome() ? homeView(b.w, b.h) : { ...cam, d: cam.d * Math.max(1, W / H / (b.w / b.h)) };
        try {
          draw(b.w, b.h, c);
          const ctx = out.getContext("2d");
          ctx.drawImage(canvas, 0, 0);
          if (write) (ctx.scale(scale, scale), write(ctx, (p) => project(p, c, b.w, b.h), b));
        } finally {
          [canvas.width, canvas.height, sel] = keep;
          if (W) draw(W, H);
        }
        return { image: out, w: b.w, h: b.h };
      },
    };
    function nearHome() {
      const v = homeView();
      return near(goal.d / v.d, 1, 0.02) && Math.hypot(goal.x - v.x, goal.y - v.y) < v.d * 0.01 && near(goal.yaw, v.yaw, 0.01) && near(goal.tilt, v.tilt, 0.01);
    }
  }

  /* ---------- Words ---------- */

  function labels(s) {
    const t = s.breaks.map(s.tick);
    // Whole numbers: 3, 6 -> "3–5"; others: "2 to 3".
    const mid = (x, i) => (s.whole ? x + "–" + s.tick(s.breaks[i + 1] - 1) : x + " to " + t[i + 1]);
    return [s.id === "homes" ? "None" : "Under " + t[0], ...t.slice(0, -1).map(mid), t.at(-1) + " or more"];
  }

  function sourceHtml(s) {
    const d = D();
    const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const [src, period] =
      s.source === "homes"
        ? ['<a href="https://www.boligsiden.dk" target="_blank" rel="noopener">Boligsiden</a> and the estate agents\' own sites', day(d.dates[0]).replace(/ \D+$/, "") + " to " + day(d.dates[1]) + " " + d.dates[1].slice(0, 4)]
        : ['<a href="https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=' + ({ days: "BM030", cut: "BM010", since: "BM010" })[s.id] + '" target="_blank" rel="noopener">Finans Danmark ' + ({ days: "BM030", cut: "BM010 and BM020", since: "BM010" })[s.id] + "</a>", s.id === "since" ? "the four quarters up to Q2 2026 against the year 2000" : "Q3 2025 to Q2 2026"];
    return (
      "<span><b>Source:</b> " + src + ". <b>Period:</b> " + period + ". Villas and terraced houses, but apartments in Copenhagen, Frederiksberg, Aarhus, Aalborg and Odense." +
      (s.id === "since" ? " Ærø has no published price for 2000." : "") +
      "</span>"
    );
  }

  /* ---------- On the page ---------- */

  const SVG = (d) => '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '"/></svg>';

  // Puts the map into `stage`. js/housing.js tells it what to show and hears
  // what is picked through hooks:
  //   area(code)   a municipality or district was clicked or zoomed into
  //   out()        zoomed out far enough to go back to Denmark
  //   home(id)     a home was clicked
  //   homeTip(id), areaTip(code)   HTML for the box at the pointer
  function mount(stage, hooks) {
    stage.classList.add("hb-stage");
    stage.insertAdjacentHTML(
      "afterbegin",
      `<canvas tabindex="0" role="application"></canvas>
      <div class="hb-names hb-streets" aria-hidden="true"></div>
      <div class="hb-names" aria-hidden="true"></div>
      <span class="hb-island" hidden>Bornholm</span>
      <button type="button" class="hb-back" hidden>← All of Denmark</button>
      <p class="hb-help"></p>
      <div class="hb-key"><p></p><div class="hb-ramp"></div></div>
      <div class="hb-buttons" role="group" aria-label="Move the map">
        <button type="button" data-do="in" aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" data-do="out" aria-label="Zoom out" title="Zoom out">−</button>
        <button type="button" data-do="fit" aria-label="Show the whole map" title="Show the whole map">${SVG("M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4")}</button>
        <button type="button" data-do="north" class="hb-north" aria-label="Turn north up" title="Turn north up"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="n" d="M8 1.5 11 8H5z"/><path d="M8 14.5 5 8h6z"/></svg></button>
      </div>
      <div class="hb-tip" hidden></div>`
    );
    const $ = (q) => stage.querySelector(q);
    const canvas = $("canvas"), tip = $(".hb-tip"), island = $(".hb-island"), names = $(".hb-names:not(.hb-streets)"), signs = $(".hb-streets"), needle = $(".hb-north svg");
    let view = null, stat = "price", mouse = null, drag = null, going = false /* on the way in or out */, spans = [], cover = 0;

    const write = () => {
      const s = statOf(stat), area = view && view.area();
      $(".hb-key").hidden = !!area || !view;
      $(".hb-key p").textContent = s.key;
      $(".hb-ramp").innerHTML = list("--hb-" + s.id).map((c, i) => '<span><i style="background:' + c + '"></i>' + (i ? esc(s.tick(s.breaks[i - 1])) : "") + "</span>").join("");
      $(".hb-back").hidden = !area;
      $(".hb-help").textContent = area ? "Click a home for the full calculation. Drag to move, scroll to zoom, right-drag to turn." : "Click or scroll into a municipality to see its homes for sale. Drag to move, right-drag to turn.";
      stage.classList.toggle("is-area", !!area);
    };

    // The names of an area's towns: the biggest five, and more as you come
    // closer, so they don't hide the homes.
    function towns() {
      const area = view.area();
      if (names.at !== area) {
        names.at = area;
        names.innerHTML = area ? area.names.map((n) => "<span>" + esc(n.name) + "</span>").join("") : "";
        spans = area ? [...names.children].map((el, i) => ({ el, at: area.names[i].at, w: el.offsetWidth / 2 + 8 })) : [];
      }
      const W = stage.clientWidth - cover, H = stage.clientHeight, put = [];
      const most = area ? Math.round(5 * (area.far / view.cam().d) ** 1.5) : 0;
      spans.forEach((s) => {
        const [x, y] = view.project([...s.at, area.g * 1.5 * view.slab()]);
        const free = put.length < most && x > s.w && x < W - s.w && y > 30 && y < H - 12 && !put.some((p) => Math.abs(p.x - x) < p.w + s.w && Math.abs(p.y - y) < 24);
        if (free) put.push({ x, y, w: s.w });
        s.el.classList.toggle("is-on", free);
        s.el.style.transform = "translate(-50%,-50%) translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      });
      streets(area, W, H, put);
    }
    // Street names along the streets and house numbers, close up: which fit in
    // the picture, the main streets first. put = the places taken already.
    const widths = new Map(), ruler = document.createElement("canvas").getContext("2d");
    function wide(t) {
      if (!widths.has(t)) (ruler.font = "500 11px " + getComputedStyle(names).fontFamily), widths.set(t, ruler.measureText(t).width);
      return widths.get(t);
    }
    function plates(area, project, W, H, put) {
      const f = area && area.fine, out = [];
      if (!f || !f.names) return out;
      const z = area.g * view.slab(), taken = put.map((p) => [p.x, p.y, p.w, 12]), seen = {};
      // Never across a home.
      if (area.hs) area.homes.forEach((h) => { if (!f.names.length || !h.at) return; const [x, y] = project(view.middle(h)); if (x > 0 && x < W && y > 0 && y < H) { const r = Math.abs(project([h.at[0] + area.hs / 2, h.at[1], h.at[2]])[0] - project([h.at[0] - area.hs / 2, h.at[1], h.at[2]])[0]) / 2; taken.push([x, y, r, r]); } });
      const free = (x, y, a, b) => !taken.some((t) => Math.abs(t[0] - x) < t[2] + a && Math.abs(t[1] - y) < t[3] + b);
      for (const [name, x0, y0, x1, y1] of f.names) {
        if (out.length > 45) break;
        const [mx, my] = project([(x0 + x1) / 2, (y0 + y1) / 2, z]);
        if (!(mx > 20 && mx < W - 20 && my > 20 && my < H - 20)) continue;
        const [ax, ay] = project([x0, y0, z]), [bx, by] = project([x1, y1, z]), w = wide(name);
        if (Math.hypot(bx - ax, by - ay) < w * 0.8) continue;
        let turn = Math.atan2(by - ay, bx - ax);
        if (Math.cos(turn) < 0) turn += Math.PI;
        const a = (Math.abs(Math.cos(turn)) * w) / 2 + 6, b = (Math.abs(Math.sin(turn)) * w) / 2 + 8;
        if (mx < a || mx > W - a || my < b || my > H - b || (seen[name] || []).some((p) => Math.hypot(p[0] - mx, p[1] - my) < 260) || !free(mx, my, a, b)) continue;
        (seen[name] = seen[name] || []).push([mx, my]);
        taken.push([mx, my, a, b]);
        out.push({ t: name, x: mx, y: my, turn });
      }
      for (const [t, x, y] of f.numbers) {
        if (out.length > 150) break;
        const [px, py] = project([x, y, z * 1.8]), w = wide(t) / 2;
        if (px < w || px > W - w || py < 8 || py > H - 8 || !free(px, py, w + 3, 7)) continue;
        taken.push([px, py, w + 3, 7]);
        out.push({ t, x: px, y: py, turn: 0, number: true });
      }
      return out;
    }
    function streets(area, W, H, put) {
      const list = view.flying() ? [] : plates(area, view.project, W, H, put);
      while (signs.children.length < list.length) signs.append(document.createElement("span"));
      [...signs.children].forEach((el, i) => {
        const p = list[i];
        el.hidden = !p;
        if (!p) return;
        if (el.textContent !== p.t) el.textContent = p.t;
        el.classList.toggle("is-number", !!p.number);
        el.style.transform = "translate(-50%,-50%) translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + p.turn.toFixed(3) + "rad)";
      });
    }

    try {
      view = scene(canvas, {
        outline: hooks.outline,
        frame(ink, settled) {
          const cam = view.cam(), c = layout().frame[0];
          island.hidden = ink < 0.3 || !!view.area();
          if (!island.hidden) { const p = view.project([c[0], c[1], 0]); island.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)"; }
          needle.style.transform = "rotate(" + ((cam.yaw * 180) / Math.PI).toFixed(2) + "deg)";
          stage.classList.toggle("is-close", cam.d < view.whole() * 0.9);
          stage.classList.toggle("is-flying", view.flying());
          towns();
          if (settled && mouse && !drag) point();
        },
        arrived() {
          landedAt = performance.now();
          going = false;
        },
      });
    } catch (e) {
      console.error(e);
      view = null;
    }
    if (!view) {
      stage.querySelectorAll("canvas, .hb-buttons, .hb-help, .hb-back").forEach((el) => el.remove());
      stage.insertAdjacentHTML("afterbegin", '<p class="hb-none">This browser can\'t draw the 3D blocks. Everything else on the page still works.</p>');
    }

    /* ----- The pointer ----- */

    // Pointed at for a moment: fetch its land, so a click goes straight in.
    let pointed = 0;
    const soon = (code) => { clearTimeout(pointed); if (!has(code)) pointed = setTimeout(() => fetchLand(code).catch(() => {}), 90); };

    function hide() {
      tip.hidden = true;
      canvas.style.cursor = "";
      if (view) (view.hotArea(null), view.hot(-1));
    }
    function point() {
      const { x, y } = mouse, over = view.busy() || view.flying() ? null : view.pick(x, y), area = view.area();
      if (!over) return hide();
      const own = area && over.code === area.code;
      if (over.home != null) {
        view.hotArea(null);
        view.hot(over.home);
        tip.innerHTML = hooks.homeTip(area.homes[over.home].id);
      } else if (area) {
        view.hot(-1);
        view.hotArea(own ? null : over.code);
        if (own) return (tip.hidden = true), (canvas.style.cursor = "");
        soon(over.code);
        tip.innerHTML = hooks.areaTip(over.code);
      } else {
        const s = statOf(stat), m = D().munis[over.muni], v = valueOf(s, over.block), all = s.muni(m);
        view.hot(over.muni);
        soon(over.code);
        tip.innerHTML =
          "<b>" + esc(m.name) + "</b><dl>" +
          (s.block ? "<dt>" + (over.fine ? "Around here" : "This block") + "</dt><dd>" + esc(s.text(v)) + "</dd><dt>Whole municipality</dt><dd>" + esc((s.short || s.text)(all)) + "</dd>" : "<dt>" + esc(s.label) + "</dt><dd>" + (all == null ? "No number" : esc(s.text(all))) + "</dd>") +
          "</dl><span>" + num(m.homes) + (m.flat ? " apartments" : " houses") + " for sale. Click to go in.</span>";
      }
      canvas.style.cursor = "pointer";
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight, W = stage.clientWidth, H = stage.clientHeight;
      tip.style.transform = "translate(" + Math.round(x + 18 + w > W - cover ? Math.max(4, x - w - 14) : x + 18) + "px," + Math.round(clamp(y - h / 2, 4, H - h - 4)) + "px)";
    }

    let outNear = false, stay = false; // scrolled out of an area, or into one: stay close by
    let landedAt = 0, wheelAt = 0, tail = false;
    const spot = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // Zooms at a point; close enough to a municipality you go in, far enough away you go out.
    function zoom(k, x, y) {
      hide();
      const before = view.area(), want = view.zoomBy(k, x, y);
      if (before) {
        if (k > 1 && want > before.far * 1.45) (outNear = true), hooks.out(), (outNear = false);
      } else if (k < 1 && want < view.whole() * 0.1) {
        const over = view.pick(x, y);
        if (over && want < view.enterAt(over.code)) (stay = true), hooks.area(over.code), (stay = false);
      }
    }
    const act = {
      in: () => zoom(0.6, (stage.clientWidth - cover) / 2, stage.clientHeight / 2),
      out: () => zoom(1 / 0.6, (stage.clientWidth - cover) / 2, stage.clientHeight / 2),
      fit: () => view.home(),
      north: () => view.straight(),
    };

    if (view) {
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button > 2 || drag) return;
        const turn = e.button > 0 || e.shiftKey || e.ctrlKey || e.metaKey, p = spot(e);
        drag = { id: e.pointerId, turn, ...p, x0: p.x, y0: p.y, trail: [] };
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        const p = spot(e);
        mouse = p;
        if (!drag) return view.moving() && !view.area() && view.busy() ? hide() : point();
        if (e.pointerId !== drag.id) return;
        if (!drag.on) {
          if (Math.hypot(p.x - drag.x0, p.y - drag.y0) < 4) return;
          drag.on = true;
          going = false;
          hide();
          stage.classList.add("is-moving");
          view.grab();
          drag.ground = view.ground(drag.x0, drag.y0);
          const g = view.goal();
          drag.at = [g.yaw, g.tilt];
        }
        if (drag.turn) return view.turn(drag.at[0] - (p.x - drag.x0) * 0.006, drag.at[1] - (p.y - drag.y0) * 0.005);
        view.pan(drag.ground, p.x, p.y);
        const g = view.goal();
        drag.trail.push([e.timeStamp, g.x, g.y]);
        while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
      });
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        stage.classList.remove("is-moving");
        if (!d.on) {
          if (e.type !== "pointerup" || d.turn) return;
          // A click.
          if (going) return;
          mouse = spot(e);
          const over = view.pick(mouse.x, mouse.y), area = view.area();
          if (!over) return;
          if (over.home != null) hooks.home(area.homes[over.home].id);
          else if (!area || over.code !== area.code) (hide(), hooks.area(over.code));
          return;
        }
        // Let go while moving: the map glides on.
        const [a, b] = [d.trail[0], d.trail.at(-1)];
        if (!d.turn && a && b[0] > a[0] && e.timeStamp - b[0] < 60 && !Dash.motion.reduced()) view.release((b[1] - a[1]) / (b[0] - a[0]), (b[2] - a[2]) / (b[0] - a[0]));
      };
      canvas.addEventListener("pointerup", drop);
      canvas.addEventListener("pointercancel", drop);
      canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      canvas.addEventListener("pointerleave", () => {
        mouse = null;
        if (!drag) hide();
      });
      canvas.addEventListener("dblclick", (e) => {
        const p = spot(e), over = view.area() && view.pick(p.x, p.y);
        if (over && over.home == null) zoom(0.5, p.x, p.y);
      });
      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const now = performance.now(), gap = now - wheelAt;
        wheelAt = now;
        // The tail of the scroll that brought you in or out doesn't count.
        if (going || (tail && gap < 140 && now - landedAt < 900)) return (tail = true);
        tail = false;
        const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), p = spot(e);
        zoom(clamp(Math.exp(by * (e.ctrlKey ? 0.01 : 0.0017)), 0.6, 1.7), p.x, p.y);
      }, { passive: false });
      canvas.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "+" || e.key === "=") act.in();
        else if (e.key === "-") act.out();
        else {
          const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
          if (!by) return;
          const g = view.goal();
          if (e.shiftKey) view.turn(g.yaw + by[0] * 0.12, g.tilt + by[1] * 0.08);
          else view.shift(by[0] * 0.08, by[1] * 0.08);
        }
        e.preventDefault();
        hide();
      });
      stage.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (b && b.dataset.do) act[b.dataset.do]();
        else if (b && b.matches(".hb-back")) hooks.out();
      });
    }

    /* ----- Playing all the numbers ----- */

    let timer = 0, playing = false;
    function pick(id, opts = {}) {
      clearTimeout(timer);
      hide();
      stat = id;
      const ready = () => {
        write();
        hooks.stat(statOf(id));
      };
      const landed = () => {
        if (!playing) return;
        timer = setTimeout(() => (stage.offsetParent ? pick(after()) : play(false)), Dash.motion.reduced() ? 4000 : 2400);
      };
      if (view) view.show(statOf(id), { ready, landed, still: opts.still });
      else {
        ready();
        landed();
      }
    }
    const after = () => STATS[(STATS.findIndex((s) => s.id === stat) + 1) % STATS.length].id;
    function play(on) {
      if (playing === on) return;
      playing = on;
      clearTimeout(timer);
      hooks.playing(on);
      if (on) pick(after());
    }

    let asked = null; // the area on its way: [code, homes]
    let waiting = null; // asked for before the page had a size
    const api = {
      ok: !!view,
      stat: () => stat,
      playing: () => playing,
      pick: (id) => { play(false); if (id !== stat) pick(id); },
      play,
      // Into an area with its homes for sale: [{ id, lon, lat, color }].
      open(code, homes, opts) {
        play(false);
        if (!view) return;
        if (!stage.clientWidth || !view.stat()) return (waiting = [code, homes]);
        hide();
        going = true;
        const me = (asked = [code, homes]), how = { stay, ...opts };
        const go = () => {
          if (asked !== me) return;
          asked = null;
          view.open(code, me[1], how);
          going = view.flying();
          write();
        };
        if (has(code)) return go();
        fetchLand(code).then(go, () => {
          if (asked !== me) return;
          asked = null;
          going = false;
          $(".hb-help").textContent = "The close-up map couldn't load. Check your connection and try again.";
        });
      },
      close(opts) {
        waiting = asked = null;
        if (!view) return;
        hide();
        view.close({ near: outNear, ...opts });
        going = view.flying();
        write();
      },
      homes: (homes) => { if (waiting) waiting[1] = homes; if (asked) asked[1] = homes; else if (view) view.recolour(homes); },
      repaint(homes) { write(); if (view) view.repaint(homes); },
      // Marks a home and leaves room for its panel; null = none.
      choose(id, opts = {}) {
        const area = view && view.area(), i = area && id != null ? area.homes.findIndex((h) => h.id === id) : -1;
        if (!view) return;
        view.choose(i);
        cover = i < 0 ? 0 : opts.cover || 0;
        stage.style.setProperty("--hb-cover", cover + "px");
        if (i >= 0) view.visit(i, cover, opts.fly);
        if (area) towns();
      },
      // From the list next to the map: the municipality alone.
      light(code) {
        if (!view || view.area()) return;
        view.hot(code ? D().munis.findIndex((m) => m.code === code) : -1, 0.72);
      },
      focus: () => view && canvas.focus({ preventScroll: true }),
      label: (text) => view && canvas.setAttribute("aria-label", text),
      picture(b, scale) {
        if (!view) return null;
        const area = view.area();
        return view.picture(b, scale, area && ((ctx, project) => {
          const put = [];
          ctx.font = "500 12px " + getComputedStyle(names).fontFamily;
          ctx.textAlign = "center";
          ctx.lineJoin = "round";
          ctx.lineWidth = 4;
          ctx.strokeStyle = Dash.cssColor("--hb-paper");
          ctx.fillStyle = Dash.cssColor("--text");
          area.names.forEach((n) => {
            const [x, y] = project([...n.at, area.g * 1.5 * view.slab()]), w = ctx.measureText(n.name).width / 2 + 8;
            if (x < w || x > b.w - w || y < 16 || y > b.h - 8 || put.some((p) => Math.abs(p.x - x) < p.w + w && Math.abs(p.y - y) < 24)) return;
            put.push({ x, y, w });
            ctx.strokeText(n.name, x, y + 4);
            ctx.fillText(n.name, x, y + 4);
          });
          ctx.font = "500 11px " + getComputedStyle(names).fontFamily;
          ctx.lineWidth = 3;
          plates(area, project, b.w, b.h, put).forEach((p) => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.turn);
            ctx.strokeText(p.t, 0, 4);
            ctx.fillText(p.t, 0, 4);
            ctx.restore();
          });
        }));
      },
      view, // for tests
    };

    write();
    let begun = false;
    new ResizeObserver(() => {
      if (!view) return;
      view.size(stage.clientWidth, stage.clientHeight);
      if (!stage.clientWidth || begun) return;
      // Starts when the page first has a size (it can be drawn while hidden).
      begun = true;
      pick(stat, { still: !!waiting });
      if (waiting) {
        const [code, homes] = waiting;
        waiting = null;
        api.open(code, homes, { instant: true });
      }
    }).observe(stage);
    if (!view) pick(stat);
    return api;
  }

  Dash.housingBlocks = { mount, STATS, labels, source: sourceHtml, ramp: (id) => list("--hb-" + id), munis: () => D().munis };
})();
