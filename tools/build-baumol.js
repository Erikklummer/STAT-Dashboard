/*
 * build-baumol.js — makes js/data/baumol.js, the numbers behind the
 * "Baumol's cost disease" pages (js/baumol.js). The page itself never runs this.
 *
 * It reads the extracts in tools/data/baumol/, taken in a browser on
 * 7 December 2026 (the dashboard's build computer can't reach these sites).
 * The SHA-256 of each extract was checked against the same text made in the
 * browser, so nothing was typed in by hand.
 *
 *   cpi-annual.tsv     US Bureau of Labor Statistics (BLS), consumer price index
 *                      for all urban consumers, US city average, not seasonally
 *                      adjusted (series CUUR0000 + item code), from the flat files
 *                      download.bls.gov/pub/time.series/cu/cu.data.* . One row per
 *                      item and year: the BLS annual average (period M13); for
 *                      2026 the average of the months published so far (months
 *                      column). The five totals (SA0, SAS, SAC, SASLE, SACL1E)
 *                      from 1947 or their first year, the items from 2000.
 *   ip-industries.tsv  BLS productivity by detailed industry, flat file
 *                      download.bls.gov/pub/time.series/ip/ip.data.1.AllData
 *                      (US total, annual). Measures: L00 labor productivity
 *                      (output per hour), T05 sectoral output price deflator,
 *                      U12 hourly compensation; all indexes, 2017 = 100. Values
 *                      for 2000 and 2023 (the newest year every industry has),
 *                      and every year 2000-2023 of L00 for six industries.
 *   umich-table1.csv   University of Michigan Surveys of Consumers, Table 1, the
 *   umich-table7.csv   Index of Consumer Sentiment; Table 7, reasons for opinions
 *   umich-table36.csv  about the household's financial situation; Table 36,
 *                      reasons for opinions about buying large household goods.
 *                      Yearly, 1978-2025, CSV from data.sca.isr.umich.edu
 *                      (Data > Time Series, "Comma-Separated (CSV)").
 *
 * It also reads the hourly wage (BLS CEU0500000008) from the Work time
 * extract tools/data/worktime/bls-annual.tsv (rows "wage").
 *
 * How to run it (needs Node.js, nothing to install):
 *   node tools/build-baumol.js
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dir = path.join(__dirname, "data/baumol");
const tsv = (file) =>
  fs.readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));

// ---------- Consumer prices ----------
// code: [name shown, "service" | "good" | "total"]
const ITEMS = {
  SEMD01: ["Hospital services", "service"],
  SEEB01: ["College tuition", "service"],
  SEEB03: ["Day care and preschool", "service"],
  SEEB02: ["School fees (K–12)", "service"],
  SEMC02: ["Dentists", "service"],
  SEMC01: ["Doctors", "service"],
  SS62054: ["Vets", "service"],
  SETD03: ["Car repairs", "service"],
  SEGD02: ["Funerals", "service"],
  SEGC01: ["Haircuts", "service"],
  SS62031: ["Cinema, theatre and concerts", "service"],
  SAH1: ["Housing (rent)", "service"],
  SEED03: ["Mobile phone plans", "service"],
  SEEA: ["Textbooks and school supplies", "good"],
  SAF: ["Food and drinks", "good"],
  SETA01: ["New cars", "good"],
  SAA: ["Clothes", "good"],
  SEHJ: ["Furniture", "good"],
  SERA05: ["Audio equipment", "good"],
  SERE01: ["Toys", "good"],
  SEEE02: ["Software", "good"],
  SEEE01: ["Computers", "good"],
  SERA01: ["TVs", "good"],
  SA0: ["All prices", "total"],
  SAS: ["All services", "total"],
  SAC: ["All goods", "total"],
  SASLE: ["Services (not energy)", "total"],
  SACL1E: ["Goods (not food or energy)", "total"],
};

const cpi = {};
let lastMonths = 0;
tsv(path.join(dir, "cpi-annual.tsv")).forEach(([code, year, value, months]) => {
  if (!ITEMS[code]) return;
  const it = (cpi[code] = cpi[code] || { name: ITEMS[code][0], kind: ITEMS[code][1], series: "CUUR0000" + code, rows: {} });
  it.rows[year] = Number(value);
  if (year === "2026") {
    it.months2026 = Number(months);
    lastMonths = Math.max(lastMonths, Number(months));
  }
});
Object.keys(ITEMS).forEach((c) => {
  if (!cpi[c]) throw new Error("No prices for " + c);
});

// ---------- Hourly wage (from the Work time extract) ----------
const wage = {};
tsv(path.join(__dirname, "data/worktime/bls-annual.tsv")).forEach(([item, year, price]) => {
  if (item === "wage") wage[year] = Number(price);
});

// ---------- Productivity by industry ----------
// code: [short name, group]. group: "making" (factories), "selling" (shops,
// transport, phone and media), "serving" (services done by people, in person).
const INDUSTRIES = {
  N334___: ["Computers and electronics", "making"],
  N336___: ["Cars, planes and other vehicles", "making"],
  N325___: ["Chemicals and medicines", "making"],
  N311___: ["Food factories", "making"],
  N315___: ["Clothing factories", "making"],
  N337___: ["Furniture factories", "making"],
  N333___: ["Machinery", "making"],
  N322___: ["Paper", "making"],
  N331___: ["Steel and metals", "making"],
  N313___: ["Textile mills", "making"],
  N454___: ["Online and mail-order shops", "selling"],
  N452___: ["Department stores and supercentres", "selling"],
  N445___: ["Supermarkets", "selling"],
  N443___: ["Electronics shops", "selling"],
  N5112__: ["Software publishers", "selling"],
  N5173__: ["Phone and internet companies", "selling"],
  N5111__: ["Newspaper and book publishers", "selling"],
  N481___: ["Airlines", "selling"],
  N484___: ["Trucking", "selling"],
  N491___: ["Postal service", "selling"],
  N622A__: ["Hospitals", "serving"],
  N7225__: ["Restaurants", "serving"],
  N8121__: ["Hair, nail and beauty salons", "serving"],
  N8111__: ["Car repair shops", "serving"],
  N8123__: ["Dry cleaners and laundries", "serving"],
  N7211__: ["Hotels", "serving"],
  N54133_: ["Engineering firms", "serving"],
  N56172_: ["Cleaning companies", "serving"],
  N81221_: ["Funeral homes", "serving"],
  N6215__: ["Medical laboratories", "serving"],
  N51213_: ["Cinemas", "serving"],
  N541213: ["Tax preparers", "serving"],
  N54131_: ["Architects", "serving"],
};
const ipRaw = {};
tsv(path.join(dir, "ip-industries.tsv")).forEach(([ind, measure, year, value]) => {
  ((ipRaw[ind] = ipRaw[ind] || {})[measure] = ipRaw[ind][measure] || {})[year] = Number(value);
});
const ratio = (m, ind) => {
  const s = ipRaw[ind][m];
  if (!s || s[2000] == null || s[2023] == null) throw new Error("Missing " + m + " for " + ind);
  return Math.round((s[2023] / s[2000]) * 10000) / 10000;
};
const industries = Object.entries(INDUSTRIES).map(([code, [name, group]]) => ({
  code,
  naics: code.replace(/^N/, "").replace(/_+$/, ""),
  name,
  group,
  // 2023 divided by 2000: 1.5 = up 50%.
  productivity: ratio("L00", code),
  price: ratio("T05", code),
  pay: ratio("U12", code),
}));
// Output per hour every year, 2000 = 100, for the chart over time.
const productivityLines = {};
Object.keys(ipRaw).forEach((code) => {
  const s = ipRaw[code].L00;
  if (Object.keys(s).length < 10) return;
  productivityLines[code] = Object.keys(s)
    .sort()
    .map((y) => [Number(y), Math.round((s[y] / s[2000]) * 1000) / 10]);
});

// ---------- How people feel (University of Michigan) ----------
const csv = (name) =>
  fs.readFileSync(path.join(dir, name), "utf8").trim().split("\n").slice(2).map((l) => l.replace(/,$/, "").split(",").map(Number));
const sentiment = csv("umich-table1.csv").map(([y, v]) => [y, v]);
// Table 7 columns: year, better (income higher, assets higher, debts lower),
// worse (income lower, prices higher, assets lower, debts higher), relatives.
const worsePrices = csv("umich-table7.csv").map((r) => [r[0], r[5]]);
// Table 36: year, good time (prices low, prices will rise, rates low, rising
// rates, times good), bad time (prices high, rates high, can't afford, uncertain).
const badTimePrices = csv("umich-table36.csv").map((r) => [r[0], r[6]]);

const out = `/*
 * baumol.js (data) — made by tools/build-baumol.js from the extracts in
 * tools/data/baumol/. Don't edit by hand: change the build script and run it.
 *
 * cpi:        BLS consumer price index, US city average. code -> { name, kind
 *             ("service", "good" or "total"), series, rows: year -> yearly average
 *             (${lastMonths} months for 2026) }.
 * wage:       year -> average hourly earnings of production and nonsupervisory
 *             employees, US dollars, before tax (BLS CEU0500000008).
 * industries: BLS productivity by industry; productivity (output per hour),
 *             price (the industry's own output prices) and pay (hourly
 *             compensation) as 2023 divided by 2000.
 * productivityLines: code -> [year, output per hour, 2000 = 100].
 * mood:       University of Michigan Surveys of Consumers, yearly: sentiment
 *             index (1966 = 100), % saying they are worse off than a year ago
 *             because prices are higher, % saying it is a bad time to buy
 *             large household goods because prices are high.
 */
window.Dash = window.Dash || {};
Dash.BAUMOL_DATA = ${JSON.stringify(
  {
    checked: "7 December 2026",
    lastYear: 2026,
    lastYearMonths: { prices: "Jan–" + ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][lastMonths], wage: "Jan–Nov" },
    cpi,
    wage,
    industries,
    productivityLines,
    mood: { sentiment, worsePrices, badTimePrices },
  },
  null,
  0
)
  .replace(/\},"(S[A-Z0-9]+)":/g, '},\n"$1":')
  .replace(/,"(cpi|wage|industries|productivityLines|mood)":/g, ',\n"$1":')
  .replace(/\},\{"code"/g, '},\n{"code"')};
`;
fs.writeFileSync(path.join(root, "js/data/baumol.js"), out);
console.log("Wrote js/data/baumol.js:", Object.keys(cpi).length, "price series,", industries.length, "industries");
