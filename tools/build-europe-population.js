#!/usr/bin/env node
/*
 * build-europe-population.js — makes js/data/europe-population.js, the numbers
 * of the "European Population Distribution" video (js/videos.js), from
 * tools/data/europe-population/ (see the README there for where they came from).
 *
 * The numbers are Our World in Data's population series in today's borders
 * (HYDE 3.3 before 1800, Gapminder v7 for 1800-1949, UN WPP 2024 from 1950).
 * One fix is made here: the United Kingdom is put in today's borders (Great
 * Britain + Northern Ireland) for 1800-1925, because Gapminder counts Great
 * Britain only up to 1810 and Great Britain plus all of Ireland from 1820.
 *
 *   node tools/build-europe-population.js
 */
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "data/europe-population");
const readTsv = (file) => {
  const [head, ...rows] = fs.readFileSync(path.join(dir, file), "utf8").trim().split("\n").map((l) => l.split("\t"));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, Number(r[i])])));
};

const rows = readTsv("owid-population.tsv");
const island = Object.fromEntries(readTsv("ireland-whole-island.tsv").map((r) => [r.year, r.IRL_WHOLE_ISLAND]));

// Census counts, thousands (CSO Ireland and NISRA, as listed on Wikipedia's
// "Demographics of the Republic of Ireland" and "Demographics of Northern Ireland").
const REPUBLIC = { 1841: 6528.799, 1851: 5111.557, 1861: 4402.111, 1871: 4053.187, 1881: 3870.02, 1891: 3468.694, 1901: 3221.823, 1911: 3139.688, 1926: 2971.992 };
const NORTH = { 1841: 1648.945, 1851: 1442.517, 1861: 1396.453, 1871: 1359.19, 1881: 1304.816, 1891: 1236.056, 1901: 1236.952, 1911: 1250.531, 1926: 1256.561 };
// Northern Ireland's share of the island's people in 1841, used for the years before.
const NI_SHARE_1841 = NORTH[1841] / (NORTH[1841] + REPUBLIC[1841]);

// The Republic's population in year y: census years joined by straight lines;
// before 1841, the island (Gapminder) times the Republic's 1841 share.
function republic(y) {
  if (y < 1841) return island[y] * (1 - NI_SHARE_1841);
  const years = Object.keys(REPUBLIC).map(Number);
  const hi = years.find((c) => c >= y);
  const lo = years.filter((c) => c <= y).pop();
  if (lo === hi) return REPUBLIC[lo];
  return REPUBLIC[lo] + ((REPUBLIC[hi] - REPUBLIC[lo]) * (y - lo)) / (hi - lo);
}

const byYear = Object.fromEntries(rows.map((r) => [r.year, r]));
const raw = (y) => byYear[y].GBR;
// Great Britain alone, 1810 and 1820 (Gapminder's UK minus the island in 1820).
const gb1810 = raw(1810);
const gb1820 = raw(1820) - island[1820];

function ukToday(y) {
  if (y < 1800 || y >= 1930) return raw(y);
  if (y <= 1810) return raw(y) + island[y] * NI_SHARE_1841; // + Northern Ireland
  if (y === 1815) return (gb1810 + gb1820) / 2 + island[y] * NI_SHARE_1841;
  if (y <= 1920) return raw(y) - republic(y);
  if (y === 1925) return (ukToday(1920) + raw(1930)) / 2;
  throw new Error("No UK rule for " + y);
}

const COUNTRIES = [
  ["FRA", "France"],
  ["GBR", "United Kingdom"],
  ["RUS", "Russia"],
  ["DEU", "Germany"],
  ["ITA", "Italy"],
  ["ESP", "Spain"],
  ["UKR", "Ukraine"],
  ["POL", "Poland"],
  ["ROU", "Romania"],
  ["NLD", "Netherlands"],
  ["CZE", "Czechia"],
  ["AUT", "Austria"],
  ["PRT", "Portugal"],
];

const years = rows.map((r) => r.year);
const uk = years.map((y) => Math.round(ukToday(y)));
const total = rows.map((r, i) => r.EUR + uk[i] - r.GBR);
const countries = COUNTRIES.map(([code, name]) => ({
  code,
  name,
  values: code === "GBR" ? uk : rows.map((r) => r[code]),
}));
const other = total.map((t, i) => t - countries.reduce((s, c) => s + c.values[i], 0));
if (other.some((v) => v <= 0)) throw new Error("Other went to zero or below");

const out =
  "/*\n" +
  " * europe-population.js — the numbers of the \"European Population Distribution\"\n" +
  " * video (js/videos.js): people in thousands, in today's borders, 1600 to 2023.\n" +
  " * Our World in Data (HYDE 3.3 before 1800, Gapminder v7 1800-1949, UN WPP 2024\n" +
  " * from 1950), with the UK put in today's borders for 1800-1925.\n" +
  " * Made by `node tools/build-europe-population.js`; don't edit by hand.\n" +
  " *\n" +
  " * total: Europe (OWID's Europe region: all of Russia, not Turkey);\n" +
  " * other: Europe minus the countries listed.\n" +
  " */\n" +
  "window.Dash = window.Dash || {};\n" +
  "Dash.EUROPE_POPULATION = " +
  JSON.stringify({ years, total, countries, other }) +
  ";\n";

fs.writeFileSync(path.join(__dirname, "../js/data/europe-population.js"), out);
const at = (y) => years.indexOf(y);
const show = (y) => {
  const i = at(y);
  const fr = countries[0].values[i];
  const gb = countries[1].values[i];
  return y + ": France " + (fr / 1000).toFixed(1) + "m (" + ((100 * fr) / total[i]).toFixed(1) + "%), UK " + (gb / 1000).toFixed(1) + "m (" + ((100 * gb) / total[i]).toFixed(1) + "%), Europe " + (total[i] / 1000).toFixed(0) + "m";
};
console.log("Wrote js/data/europe-population.js: " + years.length + " years, " + countries.length + " countries + Other");
[1600, 1700, 1790, 1800, 1815, 1820, 1850, 1900, 1910, 1920, 1925, 1930, 1950, 2023].forEach((y) => console.log("  " + show(y)));
