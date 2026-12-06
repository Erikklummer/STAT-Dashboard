/*
 * build-worktime.js — makes js/data/worktime.js, the numbers behind the
 * "Work time" pages (js/worktime.js). The page itself never runs this.
 *
 * It reads the two extracts in tools/data/worktime/, taken in a browser on
 * 6 December 2026 (the dashboard's build computer can't reach these sites).
 * The SHA-256 of each extract was checked against the same text made in the
 * browser, so nothing was typed in by hand.
 *
 *   bls-annual.tsv  US Bureau of Labor Statistics (BLS), from the flat files
 *                   download.bls.gov/pub/time.series/ap/ap.data.3.Food
 *                   (average retail price of each item, US city average) and
 *                   download.bls.gov/pub/time.series/ce/ce.data.05c... (series
 *                   CEU0500000008, average hourly earnings of production and
 *                   nonsupervisory employees, before tax, not seasonally
 *                   adjusted). For each item and year: the average price over
 *                   the months that have both a price and a wage, the number
 *                   of those months, and minutes = price / wage x 60 (using the
 *                   wage averaged over the same months). Rows "wage" give the
 *                   yearly average wage.
 *   ers-food-share.tsv  USDA Economic Research Service, Food Expenditure Series:
 *                   food spending as a share of disposable (after-tax) personal
 *                   income, at home (groceries), away from home, total.
 *                   "old" = previously published estimates (1929-2014),
 *                   "current" = the current series (1997-2025, updated June 2026).
 *
 * How to run it (needs Node.js, nothing to install):
 *   node tools/build-worktime.js
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dir = path.join(__dirname, "data/worktime");
const lines = (name) =>
  fs.readFileSync(path.join(dir, name), "utf8").split("\n").slice(1).filter((l) => l && l !== "WAGE").map((l) => l.split("\t"));

// Each item: its BLS code (series APU0000 + code), the name shown, and the unit
// the BLS prices it in. Ground beef is BLS's "ground chuck, 100% beef": it is
// the only ground-beef series that goes back to 1980.
const ITEMS = {
  bananas: ["711211", "Bananas", "per lb"],
  sugar: ["715211", "Sugar", "per lb"],
  coffee: ["717311", "Coffee", "per lb, ground"],
  flour: ["701111", "Flour", "per lb"],
  rice: ["701312", "Rice", "per lb"],
  tomatoes: ["712311", "Tomatoes", "per lb"],
  chicken: ["706111", "Whole chicken", "per lb"],
  chickenLegs: ["706212", "Chicken legs", "per lb"],
  groundChuck: ["703111", "Ground beef", "per lb, chuck"],
  roundSteak: ["703511", "Round steak", "per lb"],
  sirloin: ["703613", "Sirloin steak", "per lb"],
  bread: ["702111", "White bread", "per lb"],
  bacon: ["704111", "Bacon", "per lb"],
  porkChops: ["704211", "Pork chops", "per lb"],
  ham: ["704312", "Ham", "per lb"],
  eggs: ["708111", "Eggs", "per dozen"],
  milk: ["709112", "Milk", "per gallon"],
  cheddar: ["710212", "Cheddar cheese", "per lb"],
  iceCream: ["710411", "Ice cream", "per ½ gallon"],
  oranges: ["711311", "Oranges", "per lb"],
  lemons: ["711412", "Lemons", "per lb"],
  strawberries: ["711415", "Strawberries", "per 12 oz"],
  potatoes: ["712112", "Potatoes", "per lb"],
  lettuce: ["712211", "Lettuce", "per lb"],
  oj: ["713111", "Orange juice", "per 16 oz, frozen"],
  beans: ["714233", "Dried beans", "per lb"],
  pasta: ["701322", "Spaghetti", "per lb"],
  cookies: ["702421", "Cookies", "per lb, chocolate chip"],
  chips: ["718311", "Potato chips", "per 16 oz"],
};
// A year counts only if at least this many months have a price (fruit like
// oranges and strawberries are only priced in season).
const MIN_MONTHS = 3;

const bls = lines("bls-annual.tsv");
const wage = {};
const byItem = {};
bls.forEach(([item, year, price, months, minutes]) => {
  if (item === "wage") return (wage[year] = [Number(price), Number(months)]);
  if (Number(months) < MIN_MONTHS) return;
  (byItem[item] = byItem[item] || []).push([Number(year), Number(minutes), Number(price), Number(months)]);
});

const items = Object.entries(ITEMS).map(([id, [code, name, unit]]) => {
  if (!byItem[id]) throw new Error("No data for " + id);
  return { id, name, unit, series: "APU0000" + code, rows: byItem[id] };
});

const share = { old: [], current: [] };
lines("ers-food-share.tsv").forEach(([series, year, home, away, total]) => {
  share[series].push([Number(year), Number(home), Number(away), Number(total)]);
});

const lastWageYear = Math.max(...Object.keys(wage).map(Number));
const out = `/*
 * worktime.js (data) — made by tools/build-worktime.js from the extracts in
 * tools/data/worktime/. Don't edit by hand: change the build script and run it.
 *
 * wage:  year -> [average hourly earnings in US dollars, months it covers]
 *        (BLS series CEU0500000008, production and nonsupervisory employees, before tax)
 * items: each grocery item with its BLS average-price series; rows are
 *        [year, minutes of work, average price in US dollars, months averaged]
 *        (years with fewer than ${MIN_MONTHS} priced months are left out)
 * share: USDA ERS food spending as a share of disposable personal income, %;
 *        rows are [year, groceries (food at home), eating out (away from home), all food].
 *        "old" = previously published estimates, "current" = current series.
 */
window.Dash = window.Dash || {};
Dash.WORKTIME_DATA = ${JSON.stringify(
  {
    checked: "6 December 2026",
    lastYear: lastWageYear,
    lastYearMonths: { prices: "Jan–Oct", wage: "Jan–Nov" },
    wage,
    items,
    share,
  },
  null,
  0
)
  .replace(/\],\[/g, "],\n[")
  .replace(/,"(items|share|wage|old|current)":/g, ',\n"$1":')
  .replace(/\},\{"id"/g, '},\n{"id"')};
`;
fs.writeFileSync(path.join(root, "js/data/worktime.js"), out);
console.log("Wrote js/data/worktime.js:", items.length, "items,", share.old.length + share.current.length, "share rows");
