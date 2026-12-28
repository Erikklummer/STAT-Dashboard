/*
 * housing-grid.js — what the two block map tools share
 * (build-housing-blocks.js and build-housing-land.js): the Housing pages'
 * data files, the flat map of Denmark and the squares it is cut into.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const CELL = 2500; // metres: one block on the map of Denmark

const box = { console };
box.window = box;
box.Dash = {};
vm.createContext(box);
const run = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), box, { filename: f });
run("js/data/housing.js");
run("js/housing-rows.js");
const load = fs.readFileSync(path.join(ROOT, "js/housing-load.js"), "utf8");
const codes = [...load.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((c) => !["land", "kbh-postcodes"].includes(c));
[...codes, "kbh-postcodes"].forEach((c) => run("js/data/housing-" + c + ".js"));
if (codes.length !== 98) throw new Error("expected 98 municipalities, got " + codes.length);
const dataOf = (code) => box.Dash["HOUSING_DATA_" + code.toUpperCase()];

// Transverse Mercator on a sphere around 10.5° E: true to scale within 0.1% across Denmark.
// The same sum is in js/housing-blocks.js (xy), to place the homes.
const R = 6371000, RAD = Math.PI / 180;
function xy(lon, lat) {
  const l = (lon - 10.5) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l);
  return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))];
}
function lonlat(x, y) {
  const d = y / R, a = x / R;
  return [10.5 + Math.atan2(Math.sinh(a), Math.cos(d)) / RAD, Math.asin(Math.sin(d) / Math.cosh(a)) / RAD];
}

// GeoJSON geometry -> polygons in metres, with their box.
function shape(geometry) {
  const polys = (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).map((p) => p.map((ring) => ring.map((c) => xy(c[0], c[1]))));
  const xs = polys.flatMap((p) => p[0].map((c) => c[0])), ys = polys.flatMap((p) => p[0].map((c) => c[1]));
  return { polys, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
const inRing = (r, x, y) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const inside = (m, x, y) => x >= m.bb[0] && x <= m.bb[2] && y >= m.bb[1] && y <= m.bb[3] && m.polys.some((p) => p.reduce((c, ring) => c !== inRing(ring, x, y), false));

const shapes = codes.map((code) => {
  const all = dataOf(code).boundary.features.map((f) => shape(f.geometry));
  return { code, polys: all.flatMap((s) => s.polys), bb: [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...all.map((s) => s.bb[i]))) };
});
// The top left corner of the squares, in metres.
const x0 = Math.min(...shapes.map((m) => m.bb[0])), y1 = Math.max(...shapes.map((m) => m.bb[3]));

module.exports = { fs, path, ROOT, CELL, Dash: box.Dash, codes, dataOf, xy, lonlat, shape, shapes, inside, x0, y1 };
