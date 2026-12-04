/*
 * build-world-anchors.js — makes js/data/world-anchors.js: one point inside
 * every country on the world map, where the Immigration page's flow lines
 * start and end. The points use exactly the same map projection as
 * js/data/world-shapes.js (made by tools/build-fertility-map.js), so they sit
 * on the drawn countries.
 *
 * How to run it (needs Node.js):
 *   1. In a spare folder:
 *        npm i world-atlas@2.0.2 d3-geo@3.1.1 topojson-client@3.1.0 topojson-simplify@3.0.3 i18n-iso-countries@7.11.3
 *   2. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-world-anchors.js
 */
const fs = require("fs");
const path = require("path");
const d3 = require("d3-geo");
const topojson = require("topojson-client");
const simplify = require("topojson-simplify");
const iso = require("i18n-iso-countries");

const root = path.join(__dirname, "..");

// The same countries and projection as tools/build-fertility-map.js.
const topology = simplify.presimplify(require("world-atlas/countries-50m.json"));
const simple = simplify.simplify(topology, simplify.quantile(topology, 0.12));
const JOIN = { Somaliland: "SOM", "N. Cyprus": "CYP", "Åland": "FIN", "Siachen Glacier": "IND", Kosovo: "XKX" };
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
const projection = d3.geoNaturalEarth1().rotate([-10, 0]);
projection.fitWidth(WIDTH, land);
const [[, y0]] = d3.geoPath(projection).bounds(land);
projection.translate([projection.translate()[0], projection.translate()[1] - y0 + 2]);

/*
 * Where the point goes when the middle of a country's biggest piece of land
 * would be a poor spot for it (far from where most people live).
 * [longitude, latitude].
 */
const OVERRIDE = {
  RUS: [40, 56], // Moscow region, not the middle of Siberia
  CAN: [-82, 46.5], // southern Ontario, where most Canadians live
  USA: [-95, 38],
  NOR: [10, 60.5],
  SWE: [15.5, 59.5],
  FIN: [25.5, 61.5],
  CHL: [-70.8, -33.5],
  GRL: [-51.7, 64.2],
  ISL: [-21, 64.3],
  DNK: [10, 55.8],
  GBR: [-1.5, 52.6],
  ITA: [12.5, 42.5],
  GRC: [22.5, 39.6],
  HRV: [16, 45.6],
  IDN: [107, -6.8], // Java
  PHL: [121, 15],
  MYS: [102, 3.5],
  JPN: [139.5, 35.8],
  NZL: [175, -39.5],
  AUS: [145, -34],
  BRA: [-46.5, -21],
  ARG: [-60, -34],
  CHN: [113, 32],
  IND: [79, 23],
  MEX: [-100, 21],
  COL: [-74.5, 5],
  PER: [-76.5, -11],
  VNM: [106, 18],
  EGY: [31.2, 29.5],
  DZA: [3, 35.5],
  LBY: [14, 31],
  SAU: [45, 24.5],
  KAZ: [70, 48],
  MNG: [106, 47.5],
  ESP: [-3.7, 40.2],
  FRA: [2.5, 46.8],
  NLD: [5.4, 52.2],
  PRT: [-8.2, 39.8],
};

function biggestPart(geom) {
  if (geom.type !== "MultiPolygon") return geom;
  let best = null;
  let bestArea = -1;
  geom.coordinates.forEach((poly) => {
    const g = { type: "Polygon", coordinates: poly };
    const a = d3.geoArea(g);
    if (a > bestArea) {
      bestArea = a;
      best = g;
    }
  });
  return best;
}

const anchors = {};
Object.entries(merged).forEach(([code, geom]) => {
  const ll = OVERRIDE[code] || d3.geoCentroid(biggestPart(geom));
  const p = projection(ll);
  if (!p || !isFinite(p[0])) return;
  anchors[code] = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
});

fs.writeFileSync(
  path.join(root, "js/data/world-anchors.js"),
  "/* Made by tools/build-world-anchors.js. One point inside each country on the world map\n" +
    " * (same projection as js/data/world-shapes.js), where the Immigration page's flow lines\n" +
    " * start and end. Keyed by three-letter country code: [x, y]. */\n" +
    "window.Dash = window.Dash || {};\nDash.WORLD_ANCHORS = " +
    JSON.stringify(anchors) +
    ";\n",
);
console.log("anchors:", Object.keys(anchors).length);
// A check that this matches the drawn map: the projected outline of Denmark.
const d = d3.geoPath(projection).digits(1)(merged.DNK);
console.log("DNK path starts:", d.slice(0, 40));
