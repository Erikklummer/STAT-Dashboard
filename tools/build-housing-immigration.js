/*
 * build-housing-immigration.js — makes js/data/housing-immigration.js, the
 * numbers behind Housing > Immigration location (js/housing-immigration.js).
 *
 *   node tools/build-housing-immigration.js
 *
 * Reads tools/data/housing-immigration/municipalities.txt (what every row is,
 * and where it came from, stands at the top of it) and gives each municipality
 * the code it has on the block map (js/data/housing-blocks.js). To refresh:
 * fetch the same tables again, move the years along here and in the page.
 */
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
global.window = global;
require(path.join(ROOT, "js/data/housing-blocks.js"));

const rows = {};
fs.readFileSync(path.join(ROOT, "tools/data/housing-immigration/municipalities.txt"), "utf8").split("\n").filter((l) => l && l[0] !== "#").forEach((l) => {
  const [kind, code, name, list] = l.split(" ");
  const r = (rows[code] = rows[code] || { name: name.replace(/_/g, " ") });
  r[kind] = list.split(",").map((v) => (v === "" ? null : Number(v)));
});
const sum = (l) => l.reduce((a, b) => a + b, 0);
const mean = (l) => { const s = l.filter((v) => v != null); return s.length ? sum(s) / s.length : null; };

const one = (r) => {
  // First permit for work, EU + other citizens: 2016, 2021, 2022 … 2026.
  const work = r.eu.map((v, i) => v + r.other[i]);
  const then = mean(r.price.slice(0, 4)), now = mean(r.price.slice(4));
  return {
    work, eu: [r.eu[1], r.eu.at(-1)], all: r.all, pop: r.pop, danish: r.danish, homes: r.homes_in, built: sum(r.built),
    price: then && now ? Math.round((now / then - 1) * 1000) / 10 : null,
    ...(r.births ? { births: r.births, moves: r.moves, abroad: r.abroad } : {}),
  };
};
const out = { all: one(rows["000"]), munis: {} };
const byName = Object.fromEntries(Object.values(rows).map((r) => [r.name, r]));
Dash.HOUSING_BLOCKS.munis.forEach((m) => {
  const r = byName[m.name];
  if (!r) throw new Error("no numbers for " + m.name);
  const o = one(r);
  if (r.area[0]) o.capital = true;
  // Only the City of Copenhagen's yearly moves are shown.
  if (m.code !== "kbh") delete o.births, delete o.moves, delete o.abroad;
  out.munis[m.code] = o;
});
// The municipalities have to add up to Denmark.
const M = Object.values(out.munis);
// Net moves from abroad in the last year, all municipalities together.
out.all.abroad = sum(Object.values(rows).map((r) => (r.abroad ? r.abroad.at(-1) : 0)));
if (M.length !== 98) throw new Error(M.length + " municipalities");
[["work", 1], ["work", 6], ["all", 6]].forEach(([k, i]) => { const t = sum(M.map((m) => m[k][i])); if (Math.abs(t - out.all[k][i]) > 5) throw new Error(k + " adds up to " + t + ", not " + out.all[k][i]); });

fs.writeFileSync(path.join(ROOT, "js/data/housing-immigration.js"), `/*
 * housing-immigration.js (data) — where immigrants who came for work live
 * (js/housing-immigration.js). Made by tools/build-housing-immigration.js from
 * tools/data/housing-immigration/municipalities.txt; don't edit it by hand.
 *   all     Denmark; munis: each municipality, by its code on the block map
 *   work    immigrants whose first residence permit was for work, 1 January
 *           2016, 2021, 2022, 2023, 2024, 2025, 2026; eu: EU citizens of them, 2021 and 2026
 *   all     immigrants of every kind, the same years
 *   pop, danish, homes   inhabitants, of them of Danish origin, and
 *           households, 1 January 2016, 2021, 2025, 2026
 *   built   homes completed 2021-2025
 *   price   sale price per m², the four quarters up to Q3 2026 against 2020, %
 *   births, moves, abroad   born minus dead, net moves from the rest of
 *           Denmark and from abroad, each year 2016-2025
 *           (Copenhagen only; for Denmark: abroad in 2025)
 *   capital one of the 17 municipalities of Greater Copenhagen
 */
window.Dash = window.Dash || {};
Dash.HOUSING_IMMIGRATION = ${JSON.stringify(out)};
`);
// How the numbers spread, to pick the colours' steps.
const show = (n, f) => { const v = M.map(f).filter((x) => x != null).sort((a, b) => a - b); console.log(n, [0, .1, .25, .4, .55, .7, .85, .95, 1].map((p) => v[Math.floor(p * (v.length - 1))].toFixed(1)).join(" ")); };
show("new", (m) => m.work[6] - m.work[1]);
show("new per 1,000", (m) => (1000 * (m.work[6] - m.work[1])) / m.pop[1]);
show("now per 1,000", (m) => (1000 * m.work[6]) / m.pop[3]);
show("people per new home", (m) => (m.pop[3] - m.pop[1]) / m.built);
show("price %", (m) => m.price);
