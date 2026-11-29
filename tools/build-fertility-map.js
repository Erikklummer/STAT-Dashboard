/*
 * build-fertility-map.js — makes the two data files behind the
 * "Fertility decline map" page. You only need this to refresh the data
 * (for example when the UN publishes new numbers); the page itself
 * never runs it.
 *
 * What it makes:
 *   js/data/world-shapes.js   the outline of every country, ready to draw
 *   js/data/fertility-un.js   births per woman, every country, every year from 1950
 *
 * How to run it (needs Node.js):
 *   1. Download the fertility numbers as a CSV ("Full data") from
 *      https://ourworldindata.org/grapher/children-per-woman-un
 *      (UN World Population Prospects, via Our World in Data).
 *   2. In a spare folder:
 *        npm i world-atlas@2.0.2 d3-geo@3.1.1 topojson-client@3.1.0 topojson-simplify@3.0.3 i18n-iso-countries@7.11.3
 *   3. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-fertility-map.js <the CSV>
 */
const fs = require("fs");
const path = require("path");
const d3 = require("d3-geo");
const topojson = require("topojson-client");
const simplify = require("topojson-simplify");
const iso = require("i18n-iso-countries");

const csvPath = process.argv[2];
if (!csvPath) {
  console.error("Usage: node tools/build-fertility-map.js <children-per-woman-un.csv>");
  process.exit(1);
}
const root = path.join(__dirname, "..");

// ---------- Fertility numbers ----------
const FIRST = 1950;
const byCode = {};
let last = FIRST;
fs.readFileSync(csvPath, "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .forEach((line) => {
    const m = line.match(/^("(?:[^"]|"")*"|[^,]*),([^,]*),(\d+),([^,]*)/);
    if (!m) return;
    const [, rawName, code, year, value] = m;
    // Only real countries (three capital letters); Our World in Data's own groups start with OWID_.
    if (!/^[A-Z]{3}$/.test(code) || value === "") return;
    const name = rawName.replace(/^"|"$/g, "").replace(/""/g, '"');
    (byCode[code] = byCode[code] || { name, values: {} }).values[+year] = +value;
    last = Math.max(last, +year);
  });
const countries = {};
Object.keys(byCode)
  .sort()
  .forEach((code) => {
    const c = byCode[code];
    const values = [];
    for (let y = FIRST; y <= last; y++) values.push(c.values[y] === undefined ? null : c.values[y]);
    countries[code] = [c.name, values];
  });
const fertility = {
  source: "UN World Population Prospects 2024, via Our World in Data",
  sourceUrl: "https://ourworldindata.org/grapher/children-per-woman-un",
  unit: "Births per woman",
  first: FIRST,
  last,
  countries,
};
fs.writeFileSync(
  path.join(root, "js/data/fertility-un.js"),
  "/* Made by tools/build-fertility-map.js. Births per woman for every country, one number per year\n" +
    " * from `first` to `last`. Source: " + fertility.source + ". */\n" +
    "window.Dash = window.Dash || {};\nDash.FERTILITY_UN = " + JSON.stringify(fertility) + ";\n",
);

// ---------- Country shapes ----------
// Natural Earth 1:50m country outlines (world-atlas), lightly simplified.
const topology = simplify.presimplify(require("world-atlas/countries-50m.json"));
const simple = simplify.simplify(topology, simplify.quantile(topology, 0.12));
// Pieces without their own UN numbers join the country they're counted with.
const JOIN = { Somaliland: "SOM", "N. Cyprus": "CYP", "Åland": "FIN", "Siachen Glacier": "IND", Kosovo: "XKX" };
// Left off the map: Antarctica and islands where nobody lives for good.
const SKIP = new Set(["ATA", "ATF", "HMD", "SGS", "IOT", "Indian Ocean Ter."]);
const groups = {};
simple.objects.countries.geometries.forEach((g) => {
  const name = g.properties.name;
  const code = JOIN[name] || (g.id && iso.numericToAlpha3(g.id));
  if (!code || SKIP.has(code) || SKIP.has(name)) return;
  (groups[code] = groups[code] || { name, geoms: [] }).geoms.push(g);
});

const WIDTH = 1000;
const land = { type: "FeatureCollection", features: [] };
const merged = {};
Object.entries(groups).forEach(([code, g]) => {
  merged[code] = topojson.merge(simple, g.geoms);
  land.features.push({ type: "Feature", geometry: merged[code] });
});
// The Natural Earth projection: the whole world on a flat page, with gentle curves.
const projection = d3.geoNaturalEarth1().rotate([-10, 0]);
projection.fitWidth(WIDTH, land);
const [[, y0], [, y1]] = d3.geoPath(projection).bounds(land);
projection.translate([projection.translate()[0], projection.translate()[1] - y0 + 2]);
const HEIGHT = Math.ceil(y1 - y0 + 4);
const pathOf = d3.geoPath(projection).digits(1);
const shapes = {};
const names = {};
Object.entries(merged).forEach(([code, geom]) => {
  const d = pathOf(geom);
  if (!d) return;
  shapes[code] = d;
  names[code] = groups[code].name;
});
fs.writeFileSync(
  path.join(root, "js/data/world-shapes.js"),
  "/* Made by tools/build-fertility-map.js. Country outlines from Natural Earth (public domain),\n" +
    " * via world-atlas, drawn with the Natural Earth projection. Keyed by three-letter country code. */\n" +
    "window.Dash = window.Dash || {};\nDash.WORLD_SHAPES = " +
    JSON.stringify({ width: WIDTH, height: HEIGHT, names, shapes }) +
    ";\n",
);
console.log("countries with numbers:", Object.keys(countries).length, "years", FIRST + "–" + last);
console.log("shapes:", Object.keys(shapes).length, "map size", WIDTH + "×" + HEIGHT);
