/*
 * build-housing-north.js — makes js/data/housing-north.js: Greenland and the
 * Faroe Islands in small squares with their homes for sale, the Easter egg in
 * the top left corner of Housing > Map (js/housing-blocks.js).
 *
 *   npm install --prefix <folder> pbf@4 @mapbox/vector-tile@2
 *   NODE_PATH=<folder>/node_modules node tools/build-housing-north.js <tiles folder> <homes.json>
 *
 * tiles folder: OpenFreeMap's vector tiles as z-x-y.pbf, zoom 7 for Greenland
 * and 11 for the Faroes (it must hold them already). homes.json: the homes
 * for sale, { gl: [row, …], fo: [row, …] }, rows as in the file it makes.
 * Coast, ice, towns and borders: OpenStreetMap.
 */
const fs = require("fs"), path = require("path");
const { VectorTile } = require("@mapbox/vector-tile");
const P = require("pbf"), Reader = P.PbfReader || P.default || P;
const [TILES, HOMES] = process.argv.slice(2);
const K = 8, R = 6371000, RAD = Math.PI / 180;
const [FIELD, PARK, TOWN, WOOD, LAKE, ICE] = [1, 2, 3, 4, 5, 9];
const GREEN = new Set(["grass", "park", "farmland"]), BUILT = new Set(["residential", "commercial", "industrial", "retail", "school"]);

// One world each: middle line of its flat map, metres along one big block,
// what the land is unless a map says otherwise, and its parts: name, code and
// spots inside them (the rest of a part is what hangs together with them).
const WORLDS = {
  gl: {
    name: "Greenland", lon0: -42, cell: 20000, z: 7, base: FIELD, box: [-73.6, 59.6, -10.8, 83.8],
    parts: [
      ["glavannaata", "Avannaata", "Avannaata Municipality", [[-51.1, 69.22], [-52.1, 70.68], [-56.1, 72.79], [-69.2, 77.47], [-50, 72]]],
      ["glqeqertalik", "Qeqertalik", "Qeqertalik Municipality", [[-52.85, 68.7], [-53.5, 69.3], [-51.19, 68.8], [-53.4, 68.3]]],
      ["glqeqqata", "Qeqqata", "Qeqqata Municipality", [[-53.6, 66.94], [-52.8, 65.42], [-50.6, 67]]],
      ["glsermersooq", "Sermersooq", "Sermersooq Municipality", [[-51.6, 64.18], [-49.6, 62], [-37.6, 65.6], [-22, 70.5], [-44, 65]]],
      ["glkujalleq", "Kujalleq", "Kujalleq Municipality", [[-46, 60.72], [-46.04, 60.95], [-45.2, 60.14]]],
      ["glpark", "Northeast Greenland National Park", "Northeast Greenland National Park", [[-30, 77], [-22, 75]]],
    ],
  },
  fo: {
    name: "the Faroe Islands", lon0: -6.9, cell: 625, z: 11, base: PARK, box: [-7.75, 61.36, -6.2, 62.42],
    parts: [
      ["fostreymoy", "Streymoy", "Streymoy", [[-7.0, 62.13], [-6.665, 62.005], [-6.88, 61.955], [-6.975, 61.99]]],
      ["foeysturoy", "Eysturoy", "Eysturoy", [[-6.88, 62.21]]],
      ["fonordoyar", "Norðoyar", "Norðoyar, the northern islands", [[-6.55, 62.25], [-6.65, 62.3], [-6.74, 62.3], [-6.52, 62.33], [-6.35, 62.27], [-6.3, 62.33]]],
      ["fovagar", "Vágar", "Vágar and Mykines", [[-7.25, 62.09], [-7.62, 62.1]]],
      ["fosandoy", "Sandoy", "Sandoy and Skúvoy", [[-6.8, 61.85], [-6.82, 61.77], [-6.755, 61.69]]],
      ["fosuduroy", "Suðuroy", "Suðuroy", [[-6.87, 61.54], [-6.7, 61.633]]],
    ],
  },
};

function fill(rings, W, H, put) { // even-odd, row by row
  let lo = Infinity, hi = -Infinity;
  rings.forEach((r) => r.forEach((p) => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }));
  for (let r = Math.max(0, Math.floor(lo)); r < Math.min(H, Math.ceil(hi)); r++) {
    const y = r + 0.5, xs = [];
    rings.forEach((g) => { for (let i = 0, j = g.length - 1; i < g.length; j = i++) if (g[i][1] > y !== g[j][1] > y) xs.push(((g[j][0] - g[i][0]) * (y - g[i][1])) / (g[j][1] - g[i][1]) + g[i][0]); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.ceil(xs[i] - 0.5)); c + 0.5 < Math.min(W, xs[i + 1]); c++) put(r * W + c);
  }
}
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const runs = (xs) => { let s = "", i = 0; while (i < xs.length) { let j = i; while (j < xs.length && xs[j] === xs[i]) j++; s += LETTERS[xs[i]] + (j - i > 1 ? j - i : ""); i = j; } return s; };

function build(id, w) {
  const xy = (lon, lat) => { const l = (lon - w.lon0) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l); return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))]; };
  const [lo0, la0, lo1, la1] = w.box, edge = [];
  for (let t = 0; t <= 1; t += 0.02) edge.push(xy(lo0 + t * (lo1 - lo0), la0), xy(lo0 + t * (lo1 - lo0), la1), xy(lo0, la0 + t * (la1 - la0)), xy(lo1, la0 + t * (la1 - la0)));
  const c = w.cell, x0 = Math.floor(Math.min(...edge.map((p) => p[0])) / c) * c, y1 = Math.ceil(Math.max(...edge.map((p) => p[1])) / c) * c;
  const cols = Math.ceil((Math.max(...edge.map((p) => p[0])) - x0) / c), rows = Math.ceil((y1 - Math.min(...edge.map((p) => p[1]))) / c);
  const W = cols * K, H = rows * K, s = c / K, land = new Uint8Array(W * H).fill(w.base), wall = new Uint8Array(W * H);
  const sq = ([x, y]) => [(x - x0) / s, (y1 - y) / s], layers = { [PARK]: [], [WOOD]: [], [TOWN]: [], [ICE]: [], [LAKE]: [], 0: [] }, names = new Map(), lines = [];
  const covered = new Uint8Array(W * H);
  fs.readdirSync(TILES).filter((f) => f.startsWith(w.z + "-")).forEach((f) => {
    const b = fs.readFileSync(path.join(TILES, f));
    if (!b.length) return;
    const [z, X, Y] = f.replace(".pbf", "").split("-").map(Number), n = 2 ** z, tile = new VectorTile(new Reader(b));
    const at = (u, v) => sq(xy(((X + u) / n) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * (Y + v)) / n))) / RAD));
    const square = []; // the tile itself: outside all tiles there is no land
    for (const [a, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) square.push(at(a, q));
    fill([square], W, H, (i) => (covered[i] = 1));
    const each = (name, g) => { const l = tile.layers[name]; if (l) for (let i = 0; i < l.length; i++) { const q = l.feature(i); g(q, q.properties, () => q.loadGeometry().map((r) => r.map((p) => at(p.x / q.extent, p.y / q.extent)))); } };
    each("landcover", (q, p, g) => { if (q.type !== 3) return; if (p.class === "ice") layers[ICE].push(g()); else if (p.class === "wood") layers[WOOD].push(g()); else if (GREEN.has(p.class)) layers[PARK].push(g()); });
    each("landuse", (q, p, g) => q.type === 3 && BUILT.has(p.class) && layers[TOWN].push(g()));
    each("water", (q, p, g) => q.type === 3 && layers[p.class === "ocean" ? 0 : LAKE].push(g()));
    if (id === "gl") each("boundary", (q, p, g) => q.type === 2 && p.admin_level === 4 && lines.push(...g()));
    each("place", (q, p, g) => { if (q.type === 1 && /^(city|town|village|hamlet)$/.test(p.class)) { const [a] = g()[0], name = p["name:latin"] || p.name, rank = { city: 0, town: 20, village: 40, hamlet: 80 }[p.class] + (p.rank || 15); if (name && !(names.get(name)?.[3] <= rank)) names.set(name, [name, a[0], a[1], rank]); } });
  });
  [PARK, WOOD, TOWN, ICE, LAKE, 0].forEach((t) => layers[t].forEach((g) => fill(g, W, H, (i) => (land[i] = t))));
  land.forEach((t, i) => { if (!covered[i]) land[i] = 0; });
  // Whose land: from the spots inside each part outwards, everybody one step
  // at a time; borders (Greenland) and water (the Faroes) stop them at first.
  lines.forEach((l) => { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 3) || 1; for (let j = 0; j <= n; j++) { const x = Math.floor(a[0] + ((b[0] - a[0]) * j) / n), y = Math.floor(a[1] + ((b[1] - a[1]) * j) / n); for (const [u, v] of [[0, 0], [1, 0], [0, 1]]) if (x + u >= 0 && y + v >= 0 && x + u < W && y + v < H) wall[(y + v) * W + x + u] = 1; } } });
  const own = new Uint8Array(W * H);
  let front = [];
  w.parts.forEach(([, , , spots], m) => spots.forEach((p) => { const [a, b] = sq(xy(...p)), i = Math.floor(b) * W + Math.floor(a); own[i] = m + 1; front.push(i); }));
  const grow = (ok) => { while (front.length) { const next = []; front.forEach((i) => { const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !own[j] && ok(j)) (own[j] = own[i]), next.push(j); }); front = next; } };
  grow(id === "gl" ? (j) => !wall[j] && land[j] : (j) => land[j]);
  own.forEach((o, i) => o && front.push(i));
  grow((j) => id !== "gl" || !wall[j]);
  own.forEach((o, i) => o && front.push(i));
  grow(() => true);
  // Only what belongs to it: in Greenland's tiles Canada and Iceland show too.
  if (id === "gl") {
    const canada = [[-95, 50], [-59, 50], [-59, 73.8], [-66, 75.5], [-73.3, 78.15], [-67, 80.35], [-60.5, 82.1], [-58, 84.5], [-95, 84.5]], iceland = [[-27, 62.5], [-2, 62.5], [-2, 68.2], [-22, 68.2], [-27, 67.2]], jan = [[-10.95, 70], [-2, 70], [-2, 72], [-10.95, 72]];
    [canada, iceland, jan].forEach((r) => { const g = []; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; for (let t = 0; t < 1; t += 0.02) g.push(sq(xy(p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))); }); fill([g], W, H, (i) => (land[i] = 0)); });
  }
  land.forEach((t, i) => { if (!t) own[i] = 0; });
  // Without the empty edges.
  let [a, b, d, e] = [W, H, 0, 0];
  own.forEach((o, i) => { if (!o) return; const x = i % W, y = (i - x) / W; a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); e = Math.max(e, y); });
  a = Math.floor(a / K); b = Math.floor(b / K); d = Math.ceil((d + 1) / K); e = Math.ceil((e + 1) / K);
  const cut = (g) => { const o = new Uint8Array((d - a) * (e - b) * K * K); for (let r = b * K, i = 0; r < e * K; r++) for (let q = a * K; q < d * K; q++) o[i++] = g[r * W + q]; return o; };
  const at = (n) => [n[0], Math.round((n[1] - a * K) * 10) / 10, Math.round((n[2] - b * K) * 10) / 10];
  const o2 = cut(own), l2 = cut(land), W2 = (d - a) * K, counts = w.parts.map((p, m) => o2.reduce((t, o) => t + (o === m + 1), 0));
  const inside = (n) => { const x = Math.floor(n[1]) - a * K, y = Math.floor(n[2]) - b * K; if (!(x > 1 && y > 1 && x < W2 - 2 && y < (e - b) * K - 2)) return false; for (let u = -2; u < 3; u++) for (let v = -2; v < 3; v++) if (o2[(y + v) * W2 + x + u]) return true; return false; };
  console.log(id, d - a, "x", e - b, "blocks;", w.parts.map((p, m) => p[0] + " " + counts[m]).join(", "), "ice", l2.reduce((t, x) => t + (x === ICE), 0));
  return {
    name: w.name, lon0: w.lon0, cell: c / 1000, origin: [x0 + a * c, y1 - b * c], cols: d - a, rows: e - b, base: w.base,
    parts: w.parts.map(([code, name, full]) => ({ code, name, full })), k: K, own: runs(o2), land: runs(l2),
    names: [...names.values()].filter(inside).sort((p, q) => p[3] - q[3]).map(at),
  };
}

const homes = JSON.parse(fs.readFileSync(HOMES)), out = {};
for (const id in WORLDS) out[id] = { ...build(id, WORLDS[id]), homes: homes[id] };
fs.writeFileSync(path.join(__dirname, "../js/data/housing-north.js"), `/*
 * housing-north.js (data) — Greenland and the Faroe Islands for the Easter
 * egg in the top left corner of Housing > Map. Made by
 * tools/build-housing-north.js; don't edit it by hand. Per place:
 *   lon0, cell, origin, cols, rows  its flat map: middle line, kilometres
 *           along one big block, top left corner (metres), size in blocks
 *   parts   its municipalities (Greenland) or islands (the Faroes)
 *   k, own, land  squares along one block; whose land and what land in runs:
 *           "A12B3", A = sea, then the first part … / A sea, B open land,
 *           C grass, D town, E forest, F lake, J ice
 *   names   towns, biggest first: name, column, row (in small squares)
 *   homes   for sale: [address, postcode, town, lat, lon, asking price in kr,
 *           m², plot m², built, rooms, monthly owner cost, type (v detached,
 *           t terraced, a apartment), the listing's page]. Greenland:
 *           Netbolig, the Faroes: Skyn, both read on 28 December 2026. Where
 *           a bid on the Faroes is higher than the asking price, the bid.
 *           Spots come from the street (and number where the map has it).
 */
window.Dash = window.Dash || {};
Dash.HOUSING_NORTH = ${JSON.stringify(out)};
`);
