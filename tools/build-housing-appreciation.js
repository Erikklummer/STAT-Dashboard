/*
 * build-housing-appreciation.js — makes js/data/housing-appreciation.js, the
 * numbers behind the experimental "Housing appreciation" page
 * (js/housing-appreciation.js). The page itself never runs this.
 *
 *   node tools/build-housing-appreciation.js
 *
 * It reads tools/data/housing-appreciation/:
 *   dst-*.csv      tables from Statistics Denmark's statbank (api.statbank.dk),
 *                  fetched 15 December 2026 (the file name is the table id)
 *   bis-denmark-house-prices.txt          BIS house price index for Denmark, 1970-1992
 *   finansdanmark-bm010.csv               house prices per m² by municipality, 1992-2026
 *   nationalbank-mortgage-bond-yield.txt  mortgage bond yields 1960-2003
 *
 * What it writes, per year 1966-2025:
 *   cpi                consumer prices (PRIS8)
 *   rate               the interest rate on a new fixed-rate mortgage, % a year
 *   areas[a].price     the average price of a one-family house sold that year, kr
 *   areas[a].index     a price index of one-family houses (follows the same house)
 *   areas[a].income    a couple's income before tax, by 5-year age group, kr
 *
 * How the long series are joined (also written on the page):
 *   House prices: DST from 1992 (EJEN88 average price, EJ67 index, by area);
 *     for Gentofte, Herlev, Rødovre and Greve Finans Danmark BM010 (kr per m²).
 *     Before 1992 DST has no area figures, so the area's 1992 level is moved
 *     back with the BIS index for all of Denmark (annual average of quarters).
 *   Mortgage rate: 1966-2003 Nationalbanken (Abildgren 2005), 2004-2011 DST
 *     DNRENTA 20-year annuity mortgage bonds (the same series: they match
 *     exactly 1987-2003), 2012 DST MPK3 ordinary mortgage bonds, 2013-2025
 *     DST DNRNURI new fixed-rate (over 10 years) loans to households, minus
 *     the administration rate (bidrag), so every year is the bond rate alone.
 *   Income: DST INDKP105, average income before tax of men and of women by
 *     age and area, 1987-2025, turned into a median with the median/mean
 *     ratio of the same sex and age for all of Denmark (INDKP201, from 1996;
 *     1987-1995 use 1996's ratio). The couple = a man + a woman of the same
 *     age. Before 1987 the 1987 figures move with pay per employee in the
 *     national accounts (NAHO3 D.1 compensation / NABB10 employees).
 */
const fs = require("fs");
const path = require("path");

const FIRST = 1966;
const LAST = 2025;
const DIR = path.join(__dirname, "data", "housing-appreciation");
const OUT = path.join(__dirname, "..", "js", "data", "housing-appreciation.js");
const YEARS = [];
for (let y = FIRST; y <= LAST; y++) YEARS.push(y);
const AGES = ["25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74"];
// fd: the Finans Danmark code, for areas DST has no house prices for (single
// municipalities). Their price per m² sets both the level (next to the
// Copenhagen suburbs' average house) and the index.
const AREAS = [
  { key: "gentofte", dst: "Gentofte", fd: "157" },
  { key: "herlev", dst: "Herlev", fd: "163" },
  { key: "rodovre", dst: "Rødovre", fd: "175" },
  { key: "greve", dst: "Greve", fd: "253" },
  { key: "omegn", dst: "Province Københavns omegn" },
  { key: "kbh", dst: "Province Byen København" },
  { key: "dk", dst: "All Denmark" },
];

// A statbank CSV as rows of objects (header names as keys).
function csv(name) {
  const lines = fs.readFileSync(path.join(DIR, name), "utf8").replace(/^﻿/, "").trim().split(/\r?\n/);
  const head = lines[0].split(";");
  return lines.slice(1).map((l) => {
    const c = l.split(";");
    const o = {};
    head.forEach((h, i) => (o[h] = c[i]));
    o.value = c[c.length - 1] === ".." ? null : Number(c[c.length - 1].replace(",", "."));
    o.year = Number(String(o.TID).slice(0, 4));
    return o;
  });
}
const txt = (name) =>
  fs.readFileSync(path.join(DIR, name), "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.trim().split(/\s+/).map(Number));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const must = (v, what) => {
  if (v == null || !Number.isFinite(v)) throw new Error("missing: " + what);
  return v;
};

/* ---------- Consumer prices ---------- */
const cpiRows = csv("dst-pris8.csv");
const cpi = YEARS.map((y) => must(cpiRows.find((r) => r.year === y).value, "cpi " + y));

/* ---------- Mortgage rate ---------- */
const abild = new Map(txt("nationalbank-mortgage-bond-yield.txt").map(([y, v]) => [y, v]));
const cro20 = new Map(csv("dst-dnrenta.csv").filter((r) => r.INSTRUMENT.includes("20 years") && r.value != null).map((r) => [r.year, r.value]));
const mpk = csv("dst-mpk3.csv").filter((r) => r.value != null);
const nuri = csv("dst-dnrnuri.csv").filter((r) => r.value != null);
function nuriYear(y) {
  const agreed = nuri.filter((r) => r.year === y && r.DATA.startsWith("Annualised"));
  const admin = nuri.filter((r) => r.year === y && r.DATA.startsWith("Administration"));
  if (!agreed.length || agreed.length !== admin.length) return null;
  return mean(agreed.map((r) => r.value)) - mean(admin.map((r) => r.value));
}
// Check the join: Nationalbanken's series and DST's 20-year bonds are the same numbers 1987-2003.
for (let y = 1987; y <= 2003; y++) {
  if (Math.abs(abild.get(y) - cro20.get(y)) > 0.01) throw new Error("rate series differ in " + y);
}
const rateSource = {};
const rate = YEARS.map((y) => {
  let v;
  if (y <= 2003) (v = abild.get(y)), (rateSource[y] = "nb");
  else if (y <= 2011) (v = cro20.get(y)), (rateSource[y] = "dnrenta");
  else if (y === 2012) (v = mean(mpk.filter((r) => r.year === y).map((r) => r.value))), (rateSource[y] = "mpk3");
  else (v = nuriYear(y)), (rateSource[y] = "dnrnuri");
  return Math.round(must(v, "rate " + y) * 100) / 100;
});

/* ---------- House prices ---------- */
const bis = new Map(txt("bis-denmark-house-prices.txt").map(([y, ...q]) => [y, mean(q)]));
const ej67 = csv("dst-ej67.csv");
const ejen88 = csv("dst-ejen88.csv").filter((r) => r.BNØGLE.startsWith("Average price"));
function areaPrices(dstName) {
  const idx = (y) => must(ej67.find((r) => r.OMRÅDE === dstName && r.year === y).value, "EJ67 " + dstName + " " + y);
  const avg = (y) => must(ejen88.find((r) => r.OMRÅDE === dstName && r.year === y).value, "EJEN88 " + dstName + " " + y) * 1000;
  const price = [];
  const index = [];
  YEARS.forEach((y) => {
    if (y < 1970) {
      price.push(null);
      index.push(null);
    } else if (y < 1992) {
      const f = bis.get(y) / bis.get(1992);
      price.push(Math.round((avg(1992) * f) / 1000) * 1000);
      index.push(Math.round(idx(1992) * f * 100) / 100);
    } else {
      price.push(avg(y));
      index.push(idx(y));
    }
  });
  return { price, index };
}

// Municipalities (Finans Danmark BM010, kr per m², annual mean of the quarters).
// A house in the municipality = the Copenhagen suburbs' average house (DST
// EJEN88) priced at the municipality's price per m² instead of the suburbs'.
const bm010 = fs
  .readFileSync(path.join(DIR, "finansdanmark-bm010.csv"), "utf8")
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith("#") && !l.startsWith("quarter"))
  .map((l) => l.split(";"))
  .filter((c) => c[3] !== "")
  .map(([q, code, , v]) => ({ year: Number(q.slice(0, 4)), q: q.slice(5), code, value: Number(v) }));
function perM2(code, y) {
  const qs = bm010.filter((r) => r.code === code && r.year === y);
  if (qs.length !== 4) throw new Error("BM010 " + code + " " + y + ": " + qs.length + " quarters");
  return mean(qs.map((r) => r.value));
}
function municipalityPrices(code) {
  const suburbs = areaPrices("Province Københavns omegn");
  const price = [];
  const index = [];
  YEARS.forEach((y, i) => {
    if (y < 1970) {
      price.push(null);
      index.push(null);
    } else if (y < 1992) {
      const f = bis.get(y) / bis.get(1992);
      price.push(Math.round((suburbs.price[YEARS.indexOf(1992)] * (perM2(code, 1992) / perM2("02", 1992)) * f) / 1000) * 1000);
      index.push(Math.round(perM2(code, 1992) * f));
    } else {
      price.push(Math.round((suburbs.price[i] * (perM2(code, y) / perM2("02", y))) / 1000) * 1000);
      index.push(Math.round(perM2(code, y)));
    }
  });
  return { price, index };
}

/* ---------- Income ---------- */
const p105 = csv("dst-indkp105.csv");
const p201 = csv("dst-indkp201.csv");
// Median / mean for all of Denmark, by sex, age and year (from 1996).
function medianRatio(sex, age, y) {
  const yy = Math.max(1996, y);
  const pick = (unit) => p201.find((r) => r.KOEN === sex && r.ALDER === age + " years" && r.ENHED.startsWith(unit) && r.year === yy);
  return must(pick("Median").value, "median " + sex + age + yy) / must(pick("Mean").value, "mean " + sex + age + yy);
}
// Pay per employee (national accounts), to move the 1987 incomes back in time.
const d1 = csv("dst-naho3.csv");
const emp = csv("dst-nabb10.csv");
const payPerEmployee = (y) => must(d1.find((r) => r.year === y).value, "D1 " + y) / must(emp.find((r) => r.year === y).value, "employees " + y);
function areaIncome(dstName) {
  const out = {};
  AGES.forEach((age) => {
    const person = (sex, y) => {
      const r = p105.find((x) => x.OMRÅDE === dstName && x.KOEN === sex && x.ALDER1 === age + " years" && x.year === y);
      return must(r && r.value, "INDKP105 " + dstName + sex + age + y) * medianRatio(sex, age, y);
    };
    out[age] = YEARS.map((y) => {
      const yy = Math.max(1987, y);
      const couple = person("Men", yy) + person("Women", yy);
      const f = y < 1987 ? payPerEmployee(y) / payPerEmployee(1987) : 1;
      return Math.round((couple * f) / 100) * 100;
    });
  });
  return out;
}

const areas = {};
AREAS.forEach((a) => {
  areas[a.key] = { ...(a.fd ? municipalityPrices(a.fd) : areaPrices(a.dst)), income: areaIncome(a.dst) };
});

/* ---------- Write ---------- */
const arr = (a) => "[" + a.map((v) => (v == null ? "null" : v)).join(",") + "]";
let js = `/*
 * housing-appreciation.js — the numbers of the experimental "Housing
 * appreciation" page (js/housing-appreciation.js). Made by
 * tools/build-housing-appreciation.js from tools/data/housing-appreciation/;
 * don't edit by hand. Every array has one number per year, ${FIRST} to ${LAST}.
 */
window.Dash = window.Dash || {};

Dash.HOUSING_APPRECIATION_DATA = {
  first: ${FIRST},
  last: ${LAST},
  // Consumer price index, annual average (DST PRIS8, 1900 = 100).
  cpi: ${arr(cpi)},
  // Interest on a new fixed-rate mortgage, % a year (bond rate, no administration fee).
  rate: ${arr(rate)},
  // Where each year's rate comes from: nb = Nationalbanken, dnrenta / mpk3 / dnrnuri = DST tables.
  rateSource: ${JSON.stringify(YEARS.map((y) => rateSource[y]))},
  ages: ${JSON.stringify(AGES)},
  areas: {
`;
AREAS.forEach((a) => {
  const d = areas[a.key];
  js += `    ${a.key}: {
      // Average price of a one-family house sold that year, kr (null before 1970).
      price: ${arr(d.price)},
      // House price index (follows the same house; DST EJ67 or, for a municipality,
      // Finans Danmark's kr per m²; BIS before 1992).
      index: ${arr(d.index)},
      // A couple's median income before tax, kr, by the age group of both partners.
      income: {
${AGES.map((age) => `        "${age}": ${arr(d.income[age])},`).join("\n")}
      },
    },
`;
});
js += `  },
};
`;
fs.writeFileSync(OUT, js);
console.log("wrote", path.relative(process.cwd(), OUT), (js.length / 1024).toFixed(1) + " KB");
