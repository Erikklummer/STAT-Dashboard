/*
 * build-housing-immigration.js — makes js/data/housing-immigration.js and
 * js/data/housing-immigration-moves.js, the numbers behind Housing >
 * Immigration location (js/housing-immigration.js).
 *
 *   node tools/build-housing-immigration.js
 *
 * Reads tools/data/housing-immigration/municipalities.txt and moves.txt (what
 * every row is, and where it came from, stands at the top of each) and gives each municipality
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

/* ---------- Each municipality's own graphs ---------- */

const raw = { bev: {}, permit: {}, fly: {}, came: {}, left: {}, fly19: {}, came19: {}, left19: {} };
let order = [], lands = {};
fs.readFileSync(path.join(ROOT, "tools/data/housing-immigration/moves.txt"), "utf8").split("\n").filter((l) => l && l[0] !== "#").forEach((l) => {
  const [kind, code, ...rest] = l.split(" "), list = (t) => t.split(",").map(Number);
  if (kind === "codes") order = code.split(",");
  else if (kind === "names") lands = Object.fromEntries(l.slice(6).split(";").map((t) => t.split("=")));
  else if (kind === "fly" || kind === "fly19") raw[kind][code] = list(rest[0]);
  else if (/^(came|left)/.test(kind)) raw[kind][code] = Object.fromEntries(rest[0].split(",").map((t) => t.split(":").map((v, i) => (i ? Number(v) : v))));
  else (raw[kind][code] = raw[kind][code] || {})[rest[0]] = list(rest[1]);
});
const add = (code, kinds) => kinds.map((k) => raw.permit[code][k]).reduce((a, b) => a.map((v, i) => v + b[i]));
const number = Object.fromEntries(Object.entries(rows).map(([code, r]) => [r.name, code]));
const short = Object.fromEntries(Dash.HOUSING_BLOCKS.munis.map((m) => [number[m.name], m.code]));
const moves = {};
Dash.HOUSING_BLOCKS.munis.forEach((m) => {
  const c = number[m.name], b = raw.bev[c], at = order.indexOf(c);
  const came = raw.came[c] || {}, left = raw.left[c] || {}, came19 = raw.came19[c] || {}, left19 = raw.left19[c] || {};
  // The last five years, and everything since 2019.
  const both = (a, b) => Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, (a[k] || 0) + (b[k] || 0)]));
  const nearest = (get) => {
    const l = order.map((o, i) => [short[o], get(c, i), get(o, at)]).filter((r) => r[0] && r[0] !== m.code && r[1] !== r[2]).sort((x, y) => y[1] - y[2] - (x[1] - x[2]));
    return [...l.filter((r) => r[1] > r[2]).slice(0, 5), ...l.filter((r) => r[1] < r[2]).slice(-5)];
  };
  const farthest = (a, b) => Object.keys({ ...a, ...b }).filter((k) => k !== "5100" && lands[k] !== "Not stated").map((k) => [lands[k], a[k] || 0, b[k] || 0]).sort((x, y) => y[1] - x[1]).slice(0, 8);
  const all = both(came, came19), gone = both(left, left19);
  const o = (moves[m.code] = {
    pop: b.B01A, births: b.B04, in: b.B05, out: b.B06, came: b.B08AA, left: b.B09BA,
    why: [add(c, ["501", "502"]), add(c, ["601", "602"]), add(c, ["15", "16"]), add(c, ["13", "14", "52"]), add(c, ["999"]), add(c, ["901", "701", "801"])],
    near: nearest((to, i) => raw.fly[to][i]), far: farthest(came, left), danes: [came["5100"] || 0, left["5100"] || 0],
    near19: nearest((to, i) => raw.fly[to][i] + raw.fly19[to][i]), far19: farthest(all, gone), danes19: [all["5100"] || 0, gone["5100"] || 0],
  });
  // The same numbers as in the other file, and the parts have to add up.
  const d = out.munis[m.code], off = (t) => { throw new Error(m.name + ": " + t); };
  if (o.why[0][18] !== d.work[6] || o.why[0][13] !== d.work[1]) off("work");
  if (Math.abs(sum(o.why.map((w) => w[18])) - raw.permit[c]["0000"][18]) > 5) off("permits don't add up");
  const r = rows[c];
  for (let i = 0; i < 10; i++) if (o.in[i + 10] - o.out[i + 10] !== r.moves[i] || o.came[i + 10] - o.left[i + 10] !== r.abroad[i] || o.births[i + 10] !== r.births[i]) off("moves in " + (2016 + i));
  if (sum(raw.fly[c]) !== sum(o.in.slice(-5))) off("moves between municipalities");
  if (sum(raw.fly19[c]) !== sum(o.in.slice(13, 15))) off("moves between municipalities, 2019 and 2020");
  if (sum(Object.values(came)) !== sum(o.came.slice(-5)) || sum(Object.values(all)) !== sum(o.came.slice(-7)) || sum(Object.values(gone)) !== sum(o.left.slice(-7))) off("citizenships");
});
fs.writeFileSync(path.join(ROOT, "js/data/housing-immigration-moves.js"), `/*
 * housing-immigration-moves.js (data) — the graphs of each municipality on
 * Housing > Immigration location (js/housing-immigration.js, which loads it).
 * Made by tools/build-housing-immigration.js from
 * tools/data/housing-immigration/moves.txt; don't edit it by hand.
 *   pop, births   inhabitants on 1 January and born minus dead, each year 2006-2025
 *   in, out       moved in from and out to the rest of Denmark, the same years
 *   came, left    moved in from and out to other countries, the same years
 *   why           immigrants living there on 1 January, each year 2008-2026, by
 *                 their first residence permit: work, study, family, refugees
 *                 and their families, Nordic citizens, other
 *   near          [municipality, moved in from it, moved out to it], 2021-2025:
 *                 the five it wins most people from and the five it loses most to
 *   far, danes    [citizenship, moved in from abroad, moved out], 2021-2025: the
 *                 eight with most moving in; the same for Danish citizens
 *   near19, far19, danes19   the same three for 2019-2025
 */
window.Dash = window.Dash || {};
Dash.HOUSING_IMMIGRATION_MOVES = ${JSON.stringify(moves)};
`);

// How the numbers spread, to pick the colours' steps.
const show = (n, f) => { const v = M.map(f).filter((x) => x != null).sort((a, b) => a - b); console.log(n, [0, .1, .25, .4, .55, .7, .85, .95, 1].map((p) => v[Math.floor(p * (v.length - 1))].toFixed(1)).join(" ")); };
show("new", (m) => m.work[6] - m.work[1]);
show("new per 1,000", (m) => (1000 * (m.work[6] - m.work[1])) / m.pop[1]);
show("now per 1,000", (m) => (1000 * m.work[6]) / m.pop[3]);
show("people per new home", (m) => (m.pop[3] - m.pop[1]) / m.built);
show("price %", (m) => m.price);
