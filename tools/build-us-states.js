/*
 * build-us-states.js — makes js/data/us-states.js, the outline of every US
 * state, ready to draw (used by the data center map in js/singularity.js).
 * The page itself never runs it.
 *
 * How to run it (needs Node.js):
 *   1. In a spare folder:
 *        npm i us-atlas@3.0.1 topojson-client@3.1.0 topojson-simplify@3.0.3 d3-geo@3.1.1
 *   2. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-us-states.js
 */
const fs = require("fs");
const path = require("path");
const { geoPath } = require("d3-geo");
const topojson = require("topojson-client");
const simplify = require("topojson-simplify");

// Already projected (Albers, Alaska and Hawaii moved in under the others).
const raw = JSON.parse(fs.readFileSync(require.resolve("us-atlas/states-albers-10m.json"), "utf8"));
// Simplified together, so neighbours keep the same border.
const topo = simplify.simplify(simplify.presimplify(raw), 0.8);
const draw = geoPath(null).digits(1);
const states = {};
topojson.feature(topo, topo.objects.states).features.forEach((f) => {
  const polygons = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
  const area = (p) => Math.abs(draw.area({ type: "Polygon", coordinates: p }));
  const biggest = Math.max(...polygons.map(area));
  // Specks too small to see are left out; the name goes in the biggest part.
  const kept = polygons.filter((p) => area(p) > 0.6 || area(p) === biggest);
  const main = polygons.find((p) => area(p) === biggest);
  const at = draw.centroid({ type: "Polygon", coordinates: main }).map((v) => Math.round(v));
  states[f.properties.name] = [draw({ type: "MultiPolygon", coordinates: kept }), at];
});
fs.writeFileSync(
  path.join(__dirname, "..", "js", "data", "us-states.js"),
  "/* Made by tools/build-us-states.js. State outlines from the US Census Bureau (public domain),\n" +
    " * via us-atlas (ISC licence), Albers projection. name: [outline, [x, y] of its middle]. */\n" +
    "window.Dash = window.Dash || {};\nDash.US_STATES = " + JSON.stringify({ width: 975, height: 610, states }) + ";\n"
);
console.log(Object.keys(states).length + " states");
