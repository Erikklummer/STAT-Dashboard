/*
 * build-housing-blocks.js — makes js/data/housing-blocks.js, the numbers
 * behind Housing > Block map (js/housing-blocks.js).
 *
 *   node tools/build-housing-blocks.js
 *
 * Denmark is cut into squares of CELL metres. Everything comes from the files
 * the Housing pages already use (js/data/housing-<code>.js): the outlines, the
 * homes for sale and Finans Danmark's quarterly tables. Run it again whenever
 * those files change. Writes, per block, its municipality, how many homes for
 * sale stand in it, and the middle asking price per m² and building year of
 * the NEAR homes for sale nearest to it; per municipality, the same numbers
 * for the whole municipality and Finans Danmark's.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const CELL = 2500; // metres
const NEAR = 15; // homes

const box = { console };
box.window = box;
box.Dash = {};
vm.createContext(box);
const run = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), box, { filename: f });
run("js/data/housing.js");
run("js/housing-rows.js");
const load = fs.readFileSync(path.join(ROOT, "js/housing-load.js"), "utf8");
const codes = [...load.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((c) => !["outside", "kbh-postcodes"].includes(c));
codes.forEach((c) => run("js/data/housing-" + c + ".js"));
if (codes.length !== 98) throw new Error("expected 98 municipalities, got " + codes.length);

// Transverse Mercator on a sphere around 10.5° E: true to scale within 0.1% across Denmark.
const R = 6371000, RAD = Math.PI / 180;
function xy(lon, lat) {
  const l = (lon - 10.5) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l);
  return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))];
}
const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b), n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
};
const mean = (xs) => {
  const s = xs.filter((x) => x != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
};

/* ---------- Municipalities and homes ---------- */

const NAMES = { "København": "Copenhagen" };
const APARTMENTS = new Set(["kbh", "frederiksberg", "aarhus", "aalborg", "odense"]);
const homes = [];
const munis = codes.map((code, i) => {
  const d = box.Dash["HOUSING_DATA_" + code.toUpperCase()];
  const a = d.area;
  const polys = d.boundary.features.flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates)).map((p) => p.map((ring) => ring.map((c) => xy(c[0], c[1]))));
  const list = d.listings.listings.filter((h) => h.lat && h.lon);
  list.forEach((h) => {
    const [x, y] = xy(h.lon, h.lat);
    homes.push({ x, y, i, price: h.udbudspris && h.m2 ? h.udbudspris / h.m2 : null, year: h.byggeaar || null });
  });
  if (a.kvartaler.at(-1) !== "2026K2") throw new Error(code + ": last quarter is " + a.kvartaler.at(-1));
  const now = mean(a.pris_kr_m2.realiseret_handelspris.slice(-4));
  const then = mean(a.pris_2000_kr_m2.vaerdier);
  const all = d.listings.listings;
  return {
    code, polys,
    name: NAMES[d.navn] || d.navn,
    flat: APARTMENTS.has(code),
    homes: all.length,
    price: Math.round(median(all.filter((h) => h.udbudspris && h.m2).map((h) => h.udbudspris / h.m2))),
    built: Math.round(median(all.filter((h) => h.byggeaar).map((h) => h.byggeaar))),
    // The last four quarters together: one quarter is a handful of sales on a small island.
    days: Math.round(mean(a.salgstid_dage.vaerdier.slice(-4))),
    cut: d.afslag.median_pct,
    since: then && now ? Math.round((now / then) * 100) / 100 : null,
  };
});

/* ---------- The squares ---------- */

const inRing = (r, x, y) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
munis.forEach((m) => {
  const xs = m.polys.flatMap((p) => p[0].map((c) => c[0])), ys = m.polys.flatMap((p) => p[0].map((c) => c[1]));
  m.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
});
const inside = (m, x, y) => x >= m.bb[0] && x <= m.bb[2] && y >= m.bb[1] && y <= m.bb[3] && m.polys.some((p) => p.reduce((c, ring) => c !== inRing(ring, x, y), false));

const x0 = Math.min(...munis.map((m) => m.bb[0])), y1 = Math.max(...munis.map((m) => m.bb[3]));
const cols = Math.ceil((Math.max(...munis.map((m) => m.bb[2])) - x0) / CELL), rows = Math.ceil((y1 - Math.min(...munis.map((m) => m.bb[1]))) / CELL);
const S = 6; // S × S test points in each square
const share = new Map(); // "col,row" -> Map(muni -> points)
munis.forEach((m, i) => {
  const at = (v) => Math.floor(v / CELL);
  for (let r = at(y1 - m.bb[3]); r <= at(y1 - m.bb[1]); r++)
    for (let c = at(m.bb[0] - x0); c <= at(m.bb[2] - x0); c++) {
      let n = 0;
      for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) if (inside(m, x0 + (c + (a + 0.5) / S) * CELL, y1 - (r + (b + 0.5) / S) * CELL)) n++;
      if (n) {
        const k = c + "," + r;
        if (!share.has(k)) share.set(k, new Map());
        share.get(k).set(i, n);
      }
    }
});
const owner = new Map();
share.forEach((by, k) => {
  const land = [...by.values()].reduce((a, b) => a + b, 0);
  if (land >= (S * S) * 0.45) owner.set(k, [...by].sort((a, b) => b[1] - a[1])[0][0]);
});
// Every municipality gets at least one square: the one it fills the most.
munis.forEach((m, i) => {
  if ([...owner.values()].includes(i)) return;
  const best = [...share].filter(([, by]) => by.has(i)).sort((a, b) => b[1].get(i) - a[1].get(i))[0];
  console.log("own square for", m.name, best[0], "taken from", owner.has(best[0]) ? munis[owner.get(best[0])].name : "the sea");
  owner.set(best[0], i);
});

const cells = [...owner].map(([k, i]) => {
  const [c, r] = k.split(",").map(Number);
  return { c, r, i, n: 0, x: x0 + (c + 0.5) * CELL, y: y1 - (r + 0.5) * CELL };
});
// Homes: counted in the nearest square of their own municipality, so each block adds up.
const byMuni = munis.map((_, i) => cells.filter((q) => q.i === i));
homes.forEach((h) => {
  let best = null, bd = Infinity;
  byMuni[h.i].forEach((q) => {
    const d = Math.max(Math.abs(q.x - h.x), Math.abs(q.y - h.y));
    if (d < bd) (bd = d), (best = q);
  });
  best.n++;
});
// The middle value of the NEAR homes nearest to a square: one pass, keeping the best NEAR.
const nearest = (q, key) => {
  const ds = new Array(NEAR).fill(Infinity), vs = new Array(NEAR).fill(null);
  for (const h of homes) {
    if (h[key] == null) continue;
    const d = (h.x - q.x) ** 2 + (h.y - q.y) ** 2;
    if (d >= ds[NEAR - 1]) continue;
    let j = NEAR - 1;
    for (; j > 0 && ds[j - 1] > d; j--) (ds[j] = ds[j - 1]), (vs[j] = vs[j - 1]);
    ds[j] = d;
    vs[j] = h[key];
  }
  return median(vs);
};
cells.forEach((q) => {
  q.price = Math.round(nearest(q, "price") / 100);
  q.built = Math.round(nearest(q, "year"));
});
cells.sort((a, b) => a.r - b.r || a.c - b.c);
if (homes.length !== cells.reduce((s, q) => s + q.n, 0)) throw new Error("homes lost");

const dates = codes.map((c) => box.Dash["HOUSING_DATA_" + c.toUpperCase()].listings.meta?.hentet).filter(Boolean).sort();
const out = {
  cell: CELL / 1000, near: NEAR, cols, rows, dates: [dates[0], dates.at(-1)], homes: munis.reduce((s, m) => s + m.homes, 0),
  munis: munis.map(({ polys, bb, ...m }) => m),
  // [column, row, municipality, homes for sale, asking price per m² in 100 kr, building year]
  blocks: cells.map((q) => [q.c, q.r, q.i, q.n, q.price, q.built]),
};
const head = `/*
 * housing-blocks.js (data) — the numbers behind Housing > Block map
 * (js/housing-blocks.js). Made by tools/build-housing-blocks.js from the
 * homes for sale and Finans Danmark's tables in js/data/housing-<code>.js;
 * don't edit it by hand.
 *   munis   one per municipality: homes for sale, middle asking price per m²
 *           (kr) and building year of those homes; days to sell and the
 *           discount off the asking price (%), last four quarters; since =
 *           sale price per m² now ÷ in 2000. flat: the homes are apartments.
 *   blocks  one per ${CELL / 1000} × ${CELL / 1000} km: [column, row, municipality, homes for
 *           sale in it, middle asking price per m² (100 kr) and building
 *           year of the ${NEAR} nearest homes for sale]
 */
window.Dash = window.Dash || {};
Dash.HOUSING_BLOCKS = `;
fs.writeFileSync(path.join(ROOT, "js/data/housing-blocks.js"), head + JSON.stringify(out) + ";\n");
const range = (k, l = munis) => { const v = l.map((m) => m[k]).filter((x) => x != null).sort((a, b) => a - b); return [0, .1, .25, .5, .75, .9, .97, 1].map((p) => v[Math.floor(p * (v.length - 1))]); };
console.log(cells.length, "blocks", cols, "x", rows, homes.length, "homes with a place of", out.homes, out.dates);
["homes", "price", "built", "days", "cut", "since"].forEach((k) => console.log(k, range(k).join(" "), "missing:", munis.filter((m) => m[k] == null).map((m) => m.name).join()));
["n", "price", "built"].forEach((k) => console.log("block", k, range(k, cells).join(" ")));
