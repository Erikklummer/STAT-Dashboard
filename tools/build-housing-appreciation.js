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
 *   dst-indkp105-medians.txt              median incomes from INDKP105's income bands
 *                                         (tools/fetch-income-medians.js, 25 December 2026)
 *   interest-deduction.txt                value of the tax deduction on mortgage interest
 *   svmn-home-tax-rules.txt               Skatteministeriet's history of the tax on
 *                                         owner-occupied homes (lejeværdi, ejendomsværdiskat)
 *
 * What it writes, per year 1966-2025:
 *   cpi                consumer prices (PRIS8)
 *   rate               the interest rate on a new fixed-rate mortgage, % a year
 *   areas[a].price     the average price of a one-family house sold that year, kr
 *   areas[a].index     a price index of one-family houses (follows the same house)
 *   areas[a].income    a couple's income before tax, by 5-year age group, kr
 *   areas[a].incomeTax the share of that income paid in income tax, by age group
 *   areas[a].landTax   land tax a year, kr per 1,000 kr of the house's price
 *   homeTax            the imputed rent / property value tax rules of each year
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
 *   Income: DST INDKP105, the median income before tax of men and of women by
 *     age and area, 1987-2025, from the number of people in each income band.
 *     (Until 25 December 2026: the area's average x Denmark's median/average,
 *     which made Gentofte, with its many very high incomes, about 20% too rich.)
 *     All of Denmark uses the published medians (INDKP201) from 1996.
 *     The couple = a man + a woman of the same age. Before 1987 the 1987
 *     figures move with pay per employee in the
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
// code: the area in the median incomes; pull: see openMedian() below.
const AREAS = [
  { key: "gentofte", dst: "Gentofte", fd: "157", code: "157", pull: 0.84 },
  { key: "herlev", dst: "Herlev", fd: "163", code: "163", pull: 1.015 },
  { key: "rodovre", dst: "Rødovre", fd: "175", code: "175", pull: 1.04 },
  { key: "greve", dst: "Greve", fd: "253", code: "253", pull: 0.954 },
  { key: "omegn", dst: "Province Københavns omegn", code: "02", pull: 0.867 },
  { key: "kbh", dst: "Province Byen København", code: "01", pull: 1.043 },
  { key: "dk", dst: "All Denmark", code: "000", pull: 0.913 },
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
const p201 = csv("dst-indkp201.csv");
const medians = new Map(
  fs.readFileSync(path.join(DIR, "dst-indkp105-medians.txt"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#")).map((l) => {
    const [key, values] = l.split(" ");
    return [key, values.split(",")];
  })
);
// The normal distribution: the share below z, and the z with a share p below it.
const below = (z) => {
  // Abramowitz & Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
};
function solve(f, lo, hi) {
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
// The median when more than half earn over 500,000 kr, where the bands end. Incomes are taken
// as log-normal: the one spread that fits both the share above 500,000 kr and what those people
// earn on average gives the median. Tried on earlier years, by pretending the bands ended at
// 300,000-400,000 kr where the true median is known, it overshoots in the richest places, so its
// distance from 500,000 kr is scaled by each area's `pull`. Checked against INDKP222, whose bands
// go on to 750,000 kr (ten-year age groups, from 2000): 1-3% too high on average, Gentofte 2.5%.
function openMedian(share, average, pull) {
  const K = 500000;
  const z = solve((x) => below(x) - (1 - share), -4, 4);
  const spread = solve((s) => (K * Math.exp(-z * s + (s * s) / 2) * below(s - z)) / share - average, 0.02, 3);
  return K * Math.exp(-z * spread * pull);
}
// Pay per employee (national accounts), to move the 1987 incomes back in time.
const d1 = csv("dst-naho3.csv");
const emp = csv("dst-nabb10.csv");
const payPerEmployee = (y) => must(d1.find((r) => r.year === y).value, "D1 " + y) / must(emp.find((r) => r.year === y).value, "employees " + y);
function personIncome(dstName, sex, age, y) {
  if (dstName === "All Denmark" && y >= 1996)
    return must((p201.find((r) => r.KOEN === sex && r.ALDER === age + " years" && r.ENHED.startsWith("Median") && r.year === y) || {}).value, "INDKP201 " + sex + age + y);
  const area = AREAS.find((a) => a.dst === dstName);
  const v = (medians.get(area.code + (sex === "Men" ? "M" : "K") + age) || [])[y - 1987];
  if (!v) throw new Error("missing: median income " + dstName + sex + age + y);
  if (!v.startsWith("~")) return Number(v);
  const [share, average] = v.slice(1).split(":").map(Number);
  return openMedian(share / 10000, average * 1000, area.pull);
}
function areaIncome(dstName) {
  const out = {};
  AGES.forEach((age) => {
    const person = (sex, y) => personIncome(dstName, sex, age, y);
    out[age] = YEARS.map((y) => {
      const yy = Math.max(1987, y);
      const couple = person("Men", yy) + person("Women", yy);
      const f = y < 1987 ? payPerEmployee(y) / payPerEmployee(1987) : 1;
      return Math.round((couple * f) / 100) * 100;
    });
  });
  return out;
}

/* ---------- Income tax ---------- */
// The share of income paid in income tax (incl. labour market contribution),
// for the median man and woman of each age (INDKP201: median tax ÷ median
// income before tax, from 1996), moved to the area with the area's average
// tax rate next to Denmark's (INDKP101, from 1987). 1987-1995 follow
// Denmark's average tax rate; before 1987, personal income taxes ÷ pay in the
// national accounts (SKAT 1.1 ÷ NAHO3 D.1). From 2000 the property value tax
// is paid with income tax, so its share (SKAT 1.1.18 ÷ 1.1) is taken out:
// the page counts it as a property tax.
const t201 = csv("dst-indkp201-tax.csv");
const t101 = csv("dst-indkp101.csv");
const skat = csv("dst-skat.csv");
const skatOf = (type, y) => {
  const r = skat.find((x) => x.TYPE.startsWith(type + " ") && x.year === y);
  return r && r.value != null ? r.value : 0;
};
function medianTaxRate(sex, age, y) {
  const v = (type) =>
    must((t201.find((r) => r.INDKOMSTTYPE.startsWith(type) && r.KOEN === sex && r.ALDER === age + " years" && r.ENHED.startsWith("Median") && r.year === y) || {}).value, "tax " + type + sex + age + y);
  return v("32 Tax") / v("2 Pre-tax");
}
function meanTaxRate(dstName, y) {
  const v = (type) => must((t101.find((r) => r.OMRÅDE === dstName && r.INDKOMSTTYPE.startsWith(type) && r.year === y) || {}).value, "INDKP101 " + type + dstName + y);
  return v("32 Tax") / v("2 Pre-tax");
}
const taxToPay = (y) => skatOf("1.1.", y) / must(d1.find((r) => r.year === y).value, "D1 " + y);
function taxRate(dstName, sex, age, y) {
  const yy = Math.max(1987, y);
  let r = yy >= 1996 ? medianTaxRate(sex, age, yy) : (medianTaxRate(sex, age, 1996) * meanTaxRate("All Denmark", yy)) / meanTaxRate("All Denmark", 1996);
  r *= meanTaxRate(dstName, yy) / meanTaxRate("All Denmark", yy);
  if (y < 1987) r *= taxToPay(y) / taxToPay(1987);
  const ev = y >= 2000 ? skatOf("1.1.18.", y) / skatOf("1.1.", y) : 0;
  return r * (1 - ev);
}

/* ---------- Taxes on the home ---------- */
// Land tax (grundskyld): what home-owning couples in the area paid on average
// (INDKF111, from 2010), per 1,000 kr of the area's average house price.
// Before 2010 that rate moves with Denmark's land tax revenue per 1,000 kr of
// the average house price (SKAT 4.4.1-4.4.3), held at the 1972 level before 1972.
const f111 = csv("dst-indkf111.csv");
const landRevenue = (y) => skatOf("4.4.1.", y) + skatOf("4.4.2.", y) + skatOf("4.4.3.", y);
let landNational = null; // filled once the Denmark prices are known
function landTax(dstName, price) {
  const paid = (y) => (f111.find((r) => r.OMRÅDE === dstName && r.year === y) || {}).value;
  const own = (y) => (paid(y) / price[YEARS.indexOf(y)]) * 1000;
  return YEARS.map((y) => {
    if (y < 1970) return null;
    const v = y >= 2010 ? own(y) : (own(2010) * landNational(Math.max(1972, y))) / landNational(2010);
    return Math.round(must(v, "land tax " + dstName + y) * 100) / 100;
  });
}
// The imputed rent / property value tax rules, one row per year (see the file).
const rules = new Map(txt("svmn-home-tax-rules.txt").map((r) => [r[0], r]));
// The row of the year, or the last row before it (rows start 1970).
const rule = (y) => {
  for (let t = Math.max(1970, y); t >= 1970; t--) if (rules.has(t)) return rules.get(t);
};
const homeTax = { lower: [], top: [], limit: [], deduct: [], taxValue: [] };
YEARS.forEach((y) => {
  const [, lower, top, limit, deduct] = rule(y);
  const [, , , , , surplus, tax] = rule(y < 1982 ? 1982 : y);
  homeTax.lower.push(lower);
  homeTax.top.push(top);
  homeTax.limit.push(limit);
  homeTax.deduct.push(deduct);
  homeTax.taxValue.push(y <= 1999 ? Math.round((tax / surplus) * 1000) / 1000 : 1);
});

/* ---------- The tax deduction on mortgage interest ---------- */
// Share of the interest a couple got back in tax: `low` up to limit kr a year,
// `high` above it (limit 0 = one rate). 1982-1999 the same rate as the tax on
// imputed rent; the other years from interest-deduction.txt, straight lines between.
const interestTax = { low: [], high: [], limit: [] };
const deduction = new Map(txt("interest-deduction.txt").map((r) => [r[0], r]));
function deductionAt(y, col) {
  if (y >= 1982 && y <= 1999) return homeTax.taxValue[YEARS.indexOf(y)];
  const known = [...deduction.keys()].filter((t) => t < 1982 || t > 1999).concat(1982, 1999).sort((p, q) => p - q);
  const value = (t) => (t === 1982 || t === 1999 ? deductionAt(t, col) : deduction.get(t)[col] / 100);
  const from = known.filter((t) => t <= y).pop();
  const to = known.find((t) => t >= y);
  if (from == null) return value(to);
  if (to == null || to === from) return value(from);
  return value(from) + ((value(to) - value(from)) * (y - from)) / (to - from);
}
YEARS.forEach((y) => {
  interestTax.low.push(Math.round(must(deductionAt(y, 1), "interest deduction " + y) * 1000) / 1000);
  interestTax.high.push(Math.round(must(deductionAt(y, 2), "interest deduction " + y) * 1000) / 1000);
  interestTax.limit.push(y >= 2012 ? deduction.get(2012)[3] : 0);
});

const areas = {};
AREAS.forEach((a) => {
  areas[a.key] = { ...(a.fd ? municipalityPrices(a.fd) : areaPrices(a.dst)), income: areaIncome(a.dst) };
});
const dkPrice = areas.dk.price;
landNational = (y) => landRevenue(y) / dkPrice[YEARS.indexOf(y)];
AREAS.forEach((a) => {
  const d = areas[a.key];
  d.landTax = landTax(a.dst, d.price);
  // The couple's tax rate: the man's and the woman's, weighted by their income.
  d.incomeTax = {};
  AGES.forEach((age) => {
    d.incomeTax[age] = YEARS.map((y) => {
      const yy = Math.max(1987, y);
      const m = personIncome(a.dst, "Men", age, yy);
      const w = personIncome(a.dst, "Women", age, yy);
      const r = (m * taxRate(a.dst, "Men", age, y) + w * taxRate(a.dst, "Women", age, y)) / (m + w);
      return Math.round(r * 1000) / 1000;
    });
  });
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
  // Tax on the home's value (Skatteministeriet's history of the rules): until 1999 an
  // imputed rent of lower% of the valuation up to limit kr + top% above, minus a standard
  // deduction (1% of the valuation, at most deduct kr, at least 400 kr), taxed at taxValue
  // (the tax on that income ÷ the income, all owners, 1982-1999; 1982's before). From 2000
  // the property value tax: lower% up to limit + top% above, frozen from 2002 (skattestop);
  // from 2024 the new system (80% of the new valuation, a fixed rebate for existing owners).
  homeTax: {
    lower: ${arr(homeTax.lower)},
    top: ${arr(homeTax.top)},
    limit: ${arr(homeTax.limit)},
    deduct: ${arr(homeTax.deduct)},
    taxValue: ${arr(homeTax.taxValue)},
  },
  // The tax deduction on mortgage interest (rentefradrag): the share of the interest a
  // couple got back in tax, low up to limit kr of interest a year and high above it
  // (limit 0 = one rate). Sources: tools/data/housing-appreciation/interest-deduction.txt.
  interestTax: {
    low: ${arr(interestTax.low)},
    high: ${arr(interestTax.high)},
    limit: ${arr(interestTax.limit)},
  },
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
      // Share of that income paid in income tax (incl. labour market contribution), by age group.
      incomeTax: {
${AGES.map((age) => `        "${age}": ${arr(d.incomeTax[age])},`).join("\n")}
      },
      // Land tax (grundskyld) a year, kr per 1,000 kr of the house's price (null before 1970).
      landTax: ${arr(d.landTax)},
    },
`;
});
js += `  },
};
`;
fs.writeFileSync(OUT, js);
console.log("wrote", path.relative(process.cwd(), OUT), (js.length / 1024).toFixed(1) + " KB");
