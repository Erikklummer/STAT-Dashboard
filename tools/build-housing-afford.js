/*
 * build-housing-afford.js — makes js/data/housing-afford.js, the numbers of part 2
 * of the Housing appreciation page (js/housing-afford.js): prices, mortgage
 * rates, land tax and household incomes for Denmark's largest cities, by quarter.
 *
 *   node tools/build-housing-afford.js
 *
 * It reads tools/data/housing-afford/ (each file says where it comes from) and, for
 * the mortgage rate and the national land tax, the files of part 1:
 * tools/data/housing-appreciation/ and js/data/housing-appreciation.js.
 *
 *   Price    the average price per m² of homes sold that quarter (Finans Danmark
 *            BM010), kept per m²; the page multiplies it by the size
 *   Size     the median size of the homes people live in there (DST BOL103, 2026)
 *   Income   the median household's income before tax, from the number of
 *            households in each band (DST INDKF122). A year's median stands in the
 *            middle of the year, with a straight line between years. After mid 2025
 *            it grows like average earnings (DST SBLON2).
 *   Rate     from October 2013 the rate on new loans fixed for over 10 years (DST
 *            DNRNURI, without the fee). Before, the average mortgage bond yield
 *            (DST MPK3, monthly) plus its distance to the 20-year bond a year at a
 *            time (DST DNRENTA, 1987-2011; 2012-2013 halfway to DNRNURI).
 *   Fee      the bank's yearly fee (bidrag): DNRNURI from 2013. Before, our
 *            estimate: 0.5% until 2008, rising to 2013's level.
 *   Land tax what home-owning couples paid (DST INDKF111, from 2010) per 1,000 kr
 *            of an average house there; before 2010 it moves like Denmark's in part 1.
 */
const fs = require("fs");
const path = require("path");

global.window = global;
require("../js/data/housing-appreciation.js");
const PART1 = Dash.HOUSING_APPRECIATION_DATA;

const DIR = path.join(__dirname, "data", "housing-afford");
const DIR1 = path.join(__dirname, "data", "housing-appreciation");
const OUT = path.join(__dirname, "..", "js", "data", "housing-afford.js");

const FIRST = 1992;
const CITIES = [
  { id: "kbh", name: "Copenhagen", code: "101" },
  { id: "aarhus", name: "Aarhus", code: "751" },
  { id: "odense", name: "Odense", code: "461" },
  { id: "aalborg", name: "Aalborg", code: "851" },
  { id: "esbjerg", name: "Esbjerg", code: "561" },
  { id: "randers", name: "Randers", code: "730" },
  { id: "dk", name: "All Denmark", code: "000" },
];

const lines = (file) => fs.readFileSync(path.join(DIR, file), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => l.split(" "));
const csv = (file) => fs.readFileSync(path.join(DIR1, file), "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/).slice(1).map((l) => l.split(";"));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const must = (v, what) => {
  if (v == null || !Number.isFinite(v)) throw new Error("missing: " + what);
  return v;
};
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/* ---------- Prices ---------- */
const bm = new Map(lines("finansdanmark-bm010.txt").map(([code, type, v]) => [code + type, v.split(",").map(Number)]));
const QUARTERS = bm.get("101flat").length;
const yearOf = (q) => FIRST + Math.floor(q / 4);
const LAST = yearOf(QUARTERS - 1);
const middle = (q) => FIRST + (q + 0.5) / 4; // the quarter's middle on the year axis
const quarters = [...Array(QUARTERS).keys()];

/* ---------- The mortgage rate and the fee ---------- */
const monthly = (rows, tid, value) => {
  const out = new Map(); // "2013-4" -> the quarter's average
  rows.filter((r) => r[value] !== "..").forEach((r) => {
    const key = (Number(r[tid].slice(0, 4)) - FIRST) * 4 + Math.floor((Number(r[tid].slice(5)) - 1) / 3);
    out.set(key, (out.get(key) || []).concat(Number(r[value])));
  });
  return new Map([...out].map(([k, v]) => [k, mean(v)]));
};
const mpk = monthly(csv("dst-mpk3.csv"), 1, 2);
const nuri = csv("dst-dnrnuri.csv");
const agreed = monthly(nuri.filter((r) => r[0].startsWith("Annualised")), 6, 7);
const admin = monthly(nuri.filter((r) => r[0].startsWith("Administration")), 6, 7);
const START = Math.min(...agreed.keys()); // 2013 Q4
const bond20 = new Map(csv("dst-dnrenta.csv").filter((r) => r[0].includes("20 years") && r[4] !== "..").map((r) => [Number(r[3]), Number(r[4])]));
// How far the 20-year bond is above MPK3, known in the middle of each year and at the switch to DNRNURI.
const gaps = [];
for (let y = FIRST - 1; y <= 2011; y++) gaps.push([y + 0.5, bond20.get(y) - mean([0, 1, 2, 3].map((k) => must(mpk.get((y - FIRST) * 4 + k), "MPK3 " + y)))]);
gaps.push([middle(START), agreed.get(START) - admin.get(START) - mpk.get(START)]);
const between = (points, x) => {
  const i = Math.max(1, points.findIndex((p) => p[0] >= x));
  const [a, b] = [points[i - 1], points[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
const rate = quarters.map((q) => round(q >= START ? must(agreed.get(q), "rate " + q) - admin.get(q) : mpk.get(q) + between(gaps, middle(q)), 2));
const fee = quarters.map((q) => round(q >= START ? admin.get(q) : middle(q) <= 2009 ? 0.5 : between([[2009, 0.5], [middle(START), admin.get(START)]], middle(q)), 2));

/* ---------- Incomes ---------- */
const EDGES = [0, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
function median(people) {
  const half = people.reduce((a, b) => a + b, 0) / 2;
  let below = 0;
  for (let i = 0; i < EDGES.length - 1; i++) {
    if (below + people[i] >= half) return 1000 * (EDGES[i] + ((half - below) / people[i]) * (EDGES[i + 1] - EDGES[i]));
    below += people[i];
  }
  throw new Error("the median is above 1 million kr");
}
const bands = new Map(lines("dst-indkf122-bands.txt").map(([code, y, v]) => [code + " " + y, median(v.split(",").map(Number))]));
const other = lines("dst-other.txt");
const wages = other.find((r) => r[0] === "wages")[2].split(",").map(Number); // from 2025 Q1
const WAGE0 = (2025 - FIRST) * 4;
function income(code, q) {
  const x = middle(q);
  if (x > 2025.5) return (must(bands.get(code + " 2025"), "income " + code) * wages[q - WAGE0]) / mean(wages.slice(0, 4));
  const y = Math.floor(x - 0.5); // the year whose middle is before x
  return between([[y + 0.5, bands.get(code + " " + y)], [y + 1.5, bands.get(code + " " + (y + 1))]], x);
}

/* ---------- The cities ---------- */
const nationalLand = (y) => PART1.areas.dk.landTax[y - PART1.first];
const cities = CITIES.map((c) => {
  const fd = c.code === "000" ? "00" : c.code;
  const [, , flat, house] = other.find((r) => r[0] === "size" && r[1] === c.code);
  const housePrice = bm.get(fd + "house");
  const paid = other.find((r) => r[0] === "land" && r[1] === c.code)[2].split(",").map(Number);
  const land = [];
  const own = (y) => (1000 * paid[y - 2010]) / (Math.round(house) * mean(housePrice.slice((y - FIRST) * 4, (y - FIRST) * 4 + 4)));
  for (let y = FIRST; y <= 2025; y++) land.push(round(must(y >= 2010 ? own(y) : (own(2010) * nationalLand(y)) / nationalLand(2010), "land tax"), 2));
  return {
    id: c.id,
    name: c.name,
    income: quarters.map((q) => Math.round(must(income(c.code, q), "income " + c.name + q))),
    land,
    flat: { sqm: Math.round(flat), price: bm.get(fd + "flat").map((v) => must(v, "price")) },
    house: { sqm: Math.round(house), price: housePrice.map((v) => must(v, "price")) },
  };
});

const data = { first: FIRST, last: LAST + " Q" + (((QUARTERS - 1) % 4) + 1), rate, fee };
fs.writeFileSync(
  OUT,
  `/*
 * housing-afford.js — the numbers of part 2 of the Housing appreciation page
 * (js/housing-afford.js), by quarter from ${FIRST} Q1. Made by
 * tools/build-housing-afford.js; don't edit by hand.
 *   rate, fee    interest on a new 30-year fixed-rate mortgage and the bank's yearly fee, %
 *   income       the median household's income before tax, kr a year
 *   land         land tax a year, kr per 1,000 kr of the home's price, one number per year
 *   flat, house  the median size, m², and the average sale price per m², kr
 */
window.Dash = window.Dash || {};

Dash.HOUSING_AFFORD_DATA = {
${Object.entries(data).map(([k, v]) => "  " + k + ": " + JSON.stringify(v) + ",\n").join("")}  cities: [
${cities.map((c) => "    " + JSON.stringify(c) + ",\n").join("")}  ],
};
`
);
console.log("wrote", path.relative(process.cwd(), OUT), rate.filter((_, i) => i % 8 === 0).join(" "), "| fee", fee[0], fee[60], fee[86], fee[138]);
