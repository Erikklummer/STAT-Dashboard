/*
 * build-housing-land.js — makes js/data/housing-land/<code>.js: every municipality
 * (and every postcode district of Copenhagen and Gentofte) in small squares
 * of town, forest, field, park, lake and main road, for the close-up view of
 * Housing > Map (js/housing-blocks.js).
 *
 *   npm install --prefix <folder> pbf @mapbox/vector-tile
 *   NODE_PATH=<folder>/node_modules node tools/build-housing-land.js <cache folder>
 *
 * The land comes from OpenFreeMap's vector tiles (OpenStreetMap data), the
 * same as the site's street maps. Tiles are kept in the cache folder, so a
 * second run asks for nothing. The outlines are the Housing pages' own.
 */
const { fs, path, ROOT, CELL, Dash, codes, dataOf, xy, lonlat, shape, shapes, x0, y1 } = require("./housing-grid.js");
const { VectorTile } = require("@mapbox/vector-tile");
const { PbfReader } = require("pbf");
const CACHE = process.argv[2];
if (!CACHE) throw new Error("give a folder to keep the tiles in");
fs.mkdirSync(CACHE, { recursive: true });

// The blocks look as small close up as on the map of Denmark (Erik, 28 December
// 2026): SAME ÷ the size of the area = squares along one big block. Measured
// from the page's camera (home view of Denmark ÷ home view of the area).
const SAME = 199, WIDE = 1.1, HIGH = 1.34;
const MOST = 70000; // squares in one file; tiny districts get a little fewer
const AROUND = 0.2; // how much of the surroundings to show, against the longest side
// 0 sea, 1 field, 2 park or grass, 3 town, 4 forest, 5 lake, 6 main road
const FIELD = 1, PARK = 2, TOWN = 3, WOOD = 4, LAKE = 5, ROAD = 6;

/* ---------- The areas ---------- */

const districts = {
  kbh: Object.entries(Dash.HOUSING_KBH_POSTCODES).map(([k, g]) => ({ code: "kbh-" + k, ...shape(g) })),
  gentofte: Object.entries(dataOf("gentofte").postnumre).filter(([, p]) => p.shape).map(([k, p]) => ({ code: "gentofte-" + k, ...shape(p.shape) })),
};
const areas = [...shapes.map((s) => ({ ...s, around: shapes })), ...Object.entries(districts).flatMap(([p, l]) => l.map((s) => ({ ...s, around: [...l, ...shapes.filter((m) => m.code !== p), shapes.find((m) => m.code === p)] })))];
areas.forEach((a) => {
  const more = Math.max(a.bb[2] - a.bb[0], a.bb[3] - a.bb[1]) * AROUND;
  // Whole blocks of the big map, so the small squares can take their place.
  a.c0 = Math.floor((a.bb[0] - more - x0) / CELL);
  a.r0 = Math.floor((y1 - a.bb[3] - more) / CELL);
  a.w = Math.ceil((a.bb[2] + more - x0) / CELL) - a.c0;
  a.h = Math.ceil((y1 - a.bb[1] + more) / CELL) - a.r0;
  a.k = Math.floor(Math.min(SAME / Math.max((WIDE * (a.bb[2] - a.bb[0])) / CELL, (HIGH * (a.bb[3] - a.bb[1])) / CELL), Math.sqrt(MOST / (a.w * a.h))));
  a.zoom = a.k >= 32 ? 13 : a.k >= 14 ? 12 : 11;
});

/* ---------- Painting shapes on squares ---------- */

// Fills rings (in squares, even-odd) row by row.
function fill(rings, W, H, put) {
  let lo = Infinity, hi = -Infinity;
  rings.forEach((r) => r.forEach((p) => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }));
  for (let r = Math.max(0, Math.floor(lo)); r < Math.min(H, Math.ceil(hi)); r++) {
    const y = r + 0.5, xs = [];
    rings.forEach((ring) => {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y) xs.push(((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]);
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.ceil(xs[i] - 0.5)); c + 0.5 < Math.min(W, xs[i + 1]); c++) put(c, r);
  }
}
const line = (ps, put) => {
  for (let i = 1; i < ps.length; i++) {
    const [a, b] = [ps[i - 1], ps[i]], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 2) || 1;
    for (let j = 0; j <= n; j++) put(Math.floor(a[0] + ((b[0] - a[0]) * j) / n), Math.floor(a[1] + ((b[1] - a[1]) * j) / n));
  }
};

/* ---------- Tiles ---------- */

const tx = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const ty = (lat, z) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);
function tilesOf(a) {
  const L = [], B = [], out = [];
  [0, 0.5, 1].forEach((u) => [0, 0.5, 1].forEach((v) => { const [lon, lat] = lonlat(x0 + (a.c0 + u * a.w) * CELL, y1 - (a.r0 + v * a.h) * CELL); L.push(lon); B.push(lat); }));
  for (let x = tx(Math.min(...L), a.zoom); x <= tx(Math.max(...L), a.zoom); x++) for (let y = ty(Math.max(...B), a.zoom); y <= ty(Math.min(...B), a.zoom); y++) out.push([a.zoom, x, y]);
  return out;
}
const file = (t) => path.join(CACHE, t.join("-") + ".pbf");

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const GREEN = new Set(["grass", "park"]);
const BUILT = new Set(["residential", "suburb", "quarter", "neighbourhood", "commercial", "industrial", "retail", "school", "university", "kindergarten", "college", "hospital", "railway", "bus_station", "stadium", "library"]);
const MAIN = { 11: ["motorway", "trunk"], 12: ["motorway", "trunk", "primary"], 13: ["motorway", "trunk", "primary", "secondary"] };
const SMALL = [...MAIN[13], "tertiary"]; // where a square is under 60 metres

function paint(a) {
  const W = a.w * a.k, H = a.h * a.k, size = CELL / a.k;
  const own = new Uint8Array(W * H), land = new Uint8Array(W * H), names = new Map();
  const sq = ([x, y]) => [(x - x0) / size - a.c0 * a.k, (y1 - y) / size - a.r0 * a.k];
  // Whose square: the area itself first, then its neighbours.
  const near = [];
  const claim = (s) => {
    let id = 0;
    s.polys.forEach((p) => fill(p.map((r) => r.map(sq)), W, H, (c, r) => {
      const i = r * W + c;
      if (own[i]) return;
      if (!id) id = near.push(s.code);
      own[i] = id;
    }));
  };
  claim(a);
  a.around.filter((s) => s.code !== a.code).forEach(claim);
  const layers = [0, FIELD, PARK, TOWN, WOOD, LAKE, ROAD].map(() => []); // painted in this order
  tilesOf(a).forEach(([z, X, Y]) => {
    const tile = new VectorTile(new PbfReader(fs.readFileSync(file([z, X, Y]))));
    const n = 2 ** z;
    const at = (p, e) => sq(xy(((X + p.x / e) / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * (Y + p.y / e)) / n))) * 180) / Math.PI));
    const each = (name, f) => { const l = tile.layers[name]; if (l) for (let i = 0; i < l.length; i++) { const q = l.feature(i); f(q, () => q.loadGeometry().map((r) => r.map((p) => at(p, q.extent)))); } };
    each("landcover", (q, g) => { const c = q.properties.class; if (q.type === 3 && (c === "wood" || GREEN.has(c))) layers[c === "wood" ? WOOD : PARK].push(g()); });
    each("landuse", (q, g) => { if (q.type === 3 && BUILT.has(q.properties.class)) layers[TOWN].push(g()); });
    each("water", (q, g) => { if (q.type === 3 && q.properties.class !== "ocean") layers[LAKE].push(g()); });
    each("transportation", (q, g) => { if (q.type === 2 && (a.k > 42 ? SMALL : MAIN[z]).includes(q.properties.class) && !q.properties.ramp && q.properties.brunnel !== "tunnel") layers[ROAD].push(g()); });
    each("place", (q, g) => {
      if (q.type !== 1 || !/^(city|town|village|hamlet|suburb|quarter|neighbourhood)$/.test(q.properties.class)) return;
      const [c, r] = g()[0][0], i = Math.floor(r) * W + Math.floor(c);
      if (c < 0 || r < 0 || c >= W || r >= H || own[i] !== 1) return;
      const name = q.properties["name:latin"] || q.properties.name;
      const rank = { city: 0, town: 20, village: 40, suburb: 40, quarter: 60, neighbourhood: 70, hamlet: 80 }[q.properties.class] + (q.properties.rank || 15);
      if (name && !(names.get(name)?.[3] <= rank)) names.set(name, [name, Math.round(c), Math.round(r), rank]);
    });
  });
  for (let i = 0; i < land.length; i++) if (own[i]) land[i] = FIELD;
  layers.forEach((l, type) => {
    const set = (c, r) => { if (c >= 0 && r >= 0 && c < W && r < H && own[r * W + c]) land[r * W + c] = type; };
    l.forEach((g) => (type === ROAD ? g.forEach((ps) => line(ps, set)) : fill(g, W, H, set)));
  });
  // "A12B3": a run of 12 of the first kind, then 3 of the second.
  const runs = (xs) => { let s = "", i = 0; while (i < xs.length) { let j = i; while (j < xs.length && xs[j] === xs[i]) j++; s += LETTERS[xs[i]] + (j - i > 1 ? j - i : ""); i = j; } return s; };
  if (near.length > 51) throw new Error(a.code + ": too many neighbours");
  a.count = [0, 0, 0, 0, 0, 0, 0];
  own.forEach((o, i) => o === 1 && a.count[land[i]]++);
  a.squares = own.reduce((t, o) => t + (o ? 1 : 0), 0);
  return { k: a.k, at: [a.c0, a.r0, a.w, a.h], near, own: runs(own), land: runs(land), names: [...names.values()].sort((p, q) => p[3] - q[3]).slice(0, 14).map((n) => n.slice(0, 3)) };
}

(async () => {
  const want = [...new Map(areas.flatMap(tilesOf).map((t) => [t.join("-"), t])).values()].filter((t) => !fs.existsSync(file(t)));
  console.log(areas.length, "areas;", want.length, "tiles to fetch");
  const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
  let done = 0;
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
    for (let t; (t = want.pop()); ) {
      const r = await fetch(url.replace("{z}", t[0]).replace("{x}", t[1]).replace("{y}", t[2]));
      if (!r.ok && r.status !== 404) throw new Error(t.join("/") + ": " + r.status);
      fs.writeFileSync(file(t), r.ok ? Buffer.from(await r.arrayBuffer()) : "");
      if (++done % 200 === 0) console.log(done);
    }
  }));
  const out = Object.fromEntries(areas.map((a) => [a.code, paint(a)]));
  areas.forEach((a) => console.log(a.code.padEnd(18), "k" + a.k, a.squares, "squares; own", a.count.slice(1).join(" "), "|", out[a.code].names.slice(0, 6).map((n) => n[0]).join(", ")));
  const head = (a) => `/*
 * housing-land/${a.code}.js (data) — this area and its surroundings in small
 * squares, for the close-up view of Housing > Map (js/housing-blocks.js,
 * which fetches it when you go there). Made by tools/build-housing-land.js
 * from OpenStreetMap (OpenFreeMap's tiles); don't edit it by hand.
 *   k      squares along one 2.5 km block of the big map
 *   at     the piece of the big map: first column, first row, columns, rows
 *   near   whose land it is: the area itself first, then its neighbours
 *   own    per square, row by row, in runs ("B12" = 12 times B):
 *          A = sea, B = the area itself, C = the second in near, …
 *   land   the same for the land: A sea, B field, C park or grass, D town,
 *          E forest, F lake, G main road
 *   names  towns and districts, biggest first: name, column, row
 */
window.Dash = window.Dash || {};
(Dash.HOUSING_LAND = Dash.HOUSING_LAND || {})["${a.code}"] = `;
  const dir = path.join(ROOT, "js/data/housing-land");
  fs.mkdirSync(dir, { recursive: true });
  areas.forEach((a) => fs.writeFileSync(path.join(dir, a.code + ".js"), head(a) + JSON.stringify(out[a.code]) + ";\n"));
})();
