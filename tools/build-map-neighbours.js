/*
 * build-map-neighbours.js — makes js/data/map-neighbours.js: the land next to
 * Denmark and next to the US, so their maps can have a blue sea without
 * looking like islands. The page itself never runs it.
 *
 * How to run it (needs Node.js):
 *   1. In a spare folder: npm i world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1 proj4@2
 *   2. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-map-neighbours.js
 */
const fs = require("fs");
const path = require("path");
const topojson = require("topojson-client");
const { geoAlbers } = require("d3-geo");
const proj4 = require("proj4").default || require("proj4");

const topo = JSON.parse(fs.readFileSync(require.resolve("world-atlas/countries-10m.json"), "utf8"));
const rings = (names) =>
  topojson
    .feature(topo, topo.objects.countries)
    .features.filter((f) => names.includes(f.properties.name))
    .flatMap((f) => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]))
    .map((polygon) => polygon[0]);

// Cuts a ring to a rectangle (Sutherland-Hodgman).
function cut(ring, [x0, y0, x1, y1]) {
  const sides = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ];
  return sides.reduce((pts, [inside, cross]) => {
    const out = [];
    pts.forEach((p, i) => {
      const q = pts[(i + pts.length - 1) % pts.length];
      if (inside(p) !== inside(q)) out.push(cross(q, p));
      if (inside(p)) out.push(p);
    });
    return out;
  }, ring);
}

function draw(names, project, box, step) {
  return rings(names)
    .map((ring) => cut(ring.map(project).filter((p) => p && p.every(isFinite)), box))
    .map((ring) => {
      const out = [];
      ring.forEach((p) => {
        const q = p.map(Math.round);
        const last = out[out.length - 1];
        if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= step) out.push(q);
      });
      return out;
    })
    .filter((ring) => ring.length > 2)
    .map((ring) => "M" + ring.map((p) => p.join(" ")).join("L") + "Z")
    .join("");
}

// Denmark maps: UTM zone 32, whole numbers 0-65535 in a 360 × 360 km square (tools/denmark-maps/base.py).
const utm = proj4("EPSG:4326", "+proj=utm +zone=32 +ellps=GRS80 +units=m");
const denmark = draw(
  ["Germany", "Sweden", "Norway"],
  (p) => {
    const [x, y] = utm.forward(p.slice());
    return [((x - 402000) / 360000) * 65535, ((6404000 - y) / 360000) * 65535];
  },
  [-1500, -1500, 67035, 67035],
  60,
);

// US states: the same Albers projection as us-atlas (js/data/us-states.js).
const albers = geoAlbers().scale(1300).translate([487.5, 305]);
const us = draw(["Canada", "Mexico", "Bahamas", "Cuba"], (p) => albers(p), [-12, -12, 987, 622], 2);

fs.writeFileSync(
  path.join(__dirname, "..", "js", "data", "map-neighbours.js"),
  "/* Made by tools/build-map-neighbours.js from Natural Earth (public domain) via world-atlas:\n" +
    " * the land next to Denmark (js/denmark-maps.js) and next to the US (js/singularity.js). */\n" +
    "window.Dash = window.Dash || {};\nDash.MAP_NEIGHBOURS = " + JSON.stringify({ denmark, us }) + ";\n",
);
console.log("denmark " + denmark.length + ", us " + us.length + " characters");
