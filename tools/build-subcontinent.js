/* node tools/build-subcontinent.js [cacheDir]
 *
 * Builds js/data/subcontinent.js for the "Subcontinent immigration" page
 * (js/subcontinent.js): immigration to Denmark from India, Pakistan, Nepal,
 * Bangladesh and Sri Lanka since 2019, why they came, the jobs they hold and
 * what those jobs pay.
 *
 * Everything comes from Statistics Denmark's StatBank API (api.statbank.dk),
 * fetched with curl (it follows the HTTPS_PROXY setting, Node's fetch does not).
 * Pass a folder to keep the raw extracts there and rebuild from them offline.
 *
 *   FOLK1C   population on the 1st of each quarter by country of origin
 *            (immigrants = born abroad; descendants = born here to immigrants)
 *   VAN8A    immigrations per year by citizenship and residence permit
 *   VAN8K    the same per quarter (provisional), for 2016 Q1 onward
 *   RAS508   employed immigrants by country of origin, job level and industry (end of November)
 *   RAS206   immigrants aged 16-64 by country of origin and labour market status
 *   LONS20   standardised monthly earnings by occupation (DISCO major groups)
 *   LONS7020 standardised monthly earnings by industry
 *
 * Two numbers are typed in from other sources (see PAY below): the 2026 pay
 * limits (SIRI, via Dansk Industri) and the income of men of Indian origin
 * ("Indvandrere i Danmark 2025", Statistics Denmark).
 */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");

const cache = process.argv[2];
const API = "https://api.statbank.dk/v1/data/";

function extract(name, table, query) {
  const file = cache && path.join(cache, name + ".csv");
  let text;
  if (file && fs.existsSync(file)) text = fs.readFileSync(file, "utf8");
  else {
    const url = API + table + "/BULK?lang=en&valuePresentation=Code&" + query;
    text = execFileSync("curl", ["-sS", "--fail", "-m", "120", url], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (file) fs.writeFileSync(file, text);
  }
  const rows = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((r) => r.split(";"));
  const head = rows.shift();
  assert(rows.length > 0, "Empty extract: " + name);
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const num = (v) => (v == null || v === ".." || v === "" ? 0 : Number(v));
const enc = encodeURIComponent;

// The countries of the subcontinent, with their StatBank codes. Bhutan and the
// Maldives are counted in the subcontinent total but have no line of their own
// (about 800 and 14 people).
const COUNTRIES = [
  { id: "IND", name: "India", folk: "5432", ras: "IND" },
  { id: "PAK", name: "Pakistan", folk: "5472", ras: "PAK" },
  { id: "NEP", name: "Nepal", folk: "5464", ras: "NEP" },
  { id: "BGD", name: "Bangladesh", folk: "5410", ras: "BGD" },
  { id: "SRI", name: "Sri Lanka", folk: "5418", ras: "SRI" },
];
const EXTRA = ["5408", "5457"]; // Bhutan, Maldives
const SUB_CODES = COUNTRIES.map((c) => c.folk).concat(EXTRA);
const UKRAINE = "5704";
const byFolk = Object.fromEntries(COUNTRIES.map((c) => [c.folk, c.id]));

/* ---------- 1. Population by country of origin (FOLK1C) ---------- */

const FIRST_Q = "2015K1";
const BASE_Q = "2019K1"; // "since 2019": 1 January 2019
const pop = extract(
  "folk1c-series",
  "FOLK1C",
  "OMR%C3%85DE=000&K%C3%98N=TOT&ALDER=IALT&HERKOMST=4,3&IELAND=" + ["0000", ...SUB_CODES, UKRAINE].join(",") + "&Tid=" + enc(">=" + FIRST_Q),
);
const quarters = [...new Set(pop.map((r) => r.TID))].sort();
const LAST_Q = quarters[quarters.length - 1];
const series = { born: {}, all: {} }; // born: immigrants only; all: immigrants + descendants
const put = (kind, key, q, v) => {
  const s = (series[kind][key] = series[kind][key] || quarters.map(() => 0));
  s[quarters.indexOf(q)] += v;
};
pop.forEach((r) => {
  const v = num(r.INDHOLD);
  const born = r.HERKOMST === "4";
  const keys = [];
  if (r.IELAND === "0000") keys.push("TOTAL");
  else if (r.IELAND === UKRAINE) keys.push("UKR");
  else {
    keys.push("SUB");
    if (byFolk[r.IELAND]) keys.push(byFolk[r.IELAND]);
  }
  keys.forEach((k) => {
    put("all", k, r.TID, v);
    if (born) put("born", k, r.TID, v);
  });
});
["born", "all"].forEach((kind) => {
  const s = series[kind];
  s.REST = s.TOTAL.map((v, i) => v - s.SUB[i]); // every other origin (not Danish)
  s.RESTX = s.REST.map((v, i) => v - s.UKR[i]); // ... without Ukraine
  delete s.TOTAL;
  delete s.UKR;
});

// The fastest-growing origins: every origin with 5,000 people or more at the end.
const rank = extract("folk1c-ranking", "FOLK1C", "OMR%C3%85DE=000&K%C3%98N=TOT&ALDER=IALT&HERKOMST=4,3&IELAND=*&Tid=" + BASE_Q + "," + LAST_Q);
const names = {};
const totals = {};
rank.forEach((r) => {
  if (r.IELAND === "0000") return;
  const t = (totals[r.IELAND] = totals[r.IELAND] || { all: [0, 0], born: [0, 0] });
  const i = r.TID === BASE_Q ? 0 : 1;
  t.all[i] += num(r.INDHOLD);
  if (r.HERKOMST === "4") t.born[i] += num(r.INDHOLD);
});
// The countries' English names.
const named = execFileSync(
  "curl",
  ["-sS", "--fail", "-m", "120", "https://api.statbank.dk/v1/tableinfo/FOLK1C?lang=en&format=JSON"],
  { encoding: "utf8", maxBuffer: 1 << 26 },
);
JSON.parse(named)
  .variables.find((v) => v.id === "IELAND")
  .values.forEach((v) => (names[v.id] = v.text));
assert(Object.keys(names).length > 200);
const ranking = Object.entries(totals)
  .filter(([code, t]) => t.all[1] >= 5000 && code !== "5100" && code !== "5999")
  .map(([code, t]) => ({ name: names[code], sub: SUB_CODES.includes(code), all: t.all, born: t.born }))
  .sort((a, b) => b.all[1] / b.all[0] - a.all[1] / a.all[0]);

/* ---------- 2. Why they came: immigrations by residence permit ---------- */

// The 17 permit codes in 9 groups.
const REASON = {
  106: "work", 105: "workFamily",
  10: "study", 101: "study", 102: "study", 103: "study", 104: "studyFamily",
  14: "family", 15: "family", 16: "family",
  13: "asylum",
  7: "eu", 8: "eu", "8B": "eu", "8A": "eu",
  52: "ukraine",
  12: "other",
};
const REASONS = ["work", "workFamily", "study", "studyFamily", "family", "asylum", "eu", "ukraine", "other"];
const GROUPS = [...COUNTRIES.map((c) => c.id), "SUB", "REST"];

function byReason(rows, periods, periodOf) {
  const out = {};
  GROUPS.forEach((g) => (out[g] = Object.fromEntries(REASONS.map((k) => [k, periods.map(() => 0)]))));
  rows.forEach((r) => {
    const reason = REASON[r.OPHOLD];
    assert(reason, "Unknown permit code " + r.OPHOLD);
    const i = periods.indexOf(periodOf(r.TID));
    if (i < 0) return;
    const v = num(r.INDHOLD);
    const sub = SUB_CODES.includes(r.STATSB);
    const keys = sub ? ["SUB"] : ["REST"];
    if (byFolk[r.STATSB]) keys.push(byFolk[r.STATSB]);
    keys.forEach((k) => (out[k][reason][i] += v));
  });
  return out;
}

const years = Array.from({ length: 11 }, (_, i) => 2015 + i);
const van8a = extract("van8a", "VAN8A", "STATSB=*&KOEN=*&OPHOLD=*&Tid=" + enc(">=2015"));
const arrivalsYear = byReason(van8a, years, (t) => +t);
assert(Math.max(...van8a.map((r) => +r.TID)) === 2025, "VAN8A has a newer year: extend `years`");

const van8k = extract("van8k", "VAN8K", "STATSB=*&KOEN=*&OPHOLD=*&Tid=" + enc(">=2016K1"));
const qs = [...new Set(van8k.map((r) => r.TID))].sort();
const arrivalsQuarter = byReason(van8k, qs, (t) => t);

/* ---------- 3. Jobs: level and industry (RAS508), employment rate (RAS206) ---------- */

const JOB_GROUPS = { IND: "IND", PAK: "PAK", NEP: "NEP", BGD: "BGD", SRI: "SRI", 30: "DK", 34: "NW", 32: "W" };
const LEVEL = { "05": "self", 10: "self", 15: "manager", 20: "high", 25: "middle", 30: "basic", 35: "elementary", 40: "unknown" };
const LEVELS = ["manager", "high", "middle", "basic", "elementary", "unknown", "self"];
const ras = extract(
  "ras508",
  "RAS508",
  "OPRINDLAND=" + Object.keys(JOB_GROUPS).join(",") + "&BRANCHEDB2536=*&SOCIO=*&ALDER=*&K%C3%98N=00&Tid=2019,2025",
);
const levels = {};
const industries = {};
ras.forEach((r) => {
  const g = JOB_GROUPS[r.OPRINDLAND];
  const v = num(r.INDHOLD);
  const y = r.TID;
  if (r.BRANCHEDB2536 === "A-V") {
    const l = ((levels[y] = levels[y] || {})[g] = levels[y][g] || Object.fromEntries(LEVELS.map((k) => [k, 0])));
    l[LEVEL[r.SOCIO]] += v;
  } else if (y === "2025") {
    const d = (industries[g] = industries[g] || {});
    d[r.BRANCHEDB2536] = (d[r.BRANCHEDB2536] || 0) + v;
  }
});

const status = extract("ras206", "RAS206", "OPRINDLAND=TOT,IND,PAK,NEP,BGD,SRI&OPHTID=*&SOCIO=*&KON=*&ALDER=1664&Tid=2019,2025");
const employment = {};
status.forEach((r) => {
  const g = r.OPRINDLAND === "TOT" ? "ALL" : r.OPRINDLAND;
  const e = ((employment[r.TID] = employment[r.TID] || {})[g] = employment[r.TID][g] || [0, 0]);
  if (r.SOCIO === "00") e[0] += num(r.INDHOLD);
  e[1] += num(r.INDHOLD);
});
const employmentRate = {};
Object.entries(employment).forEach(([y, gs]) => {
  employmentRate[y] = Object.fromEntries(Object.entries(gs).map(([g, [e, all]]) => [g, Math.round((1000 * e) / all) / 10]));
});

/* ---------- 4. Pay: what each job level and industry pays in Denmark ---------- */

const lons = extract("lons20", "LONS20", "ARBF=1,2,3,4,5,6,7,8,9&SEKTOR=1000&AFLOEN=TIFA&LONGRP=LTOT&L%C3%98NM%C3%85L=MDRSNIT,ANTAL&K%C3%98N=MOK&Tid=2025");
const isco = {};
lons.forEach((r) => ((isco[r.ARBF] = isco[r.ARBF] || {})[r["LØNMÅL"]] = num(r.INDHOLD)));
// DST's job levels are the DISCO major groups: management = 1, highest level = 2,
// middle level = 3, basic level = 4-8, other employees = 9.
const weighted = (groups) => groups.reduce((s, g) => s + isco[g].MDRSNIT * isco[g].ANTAL, 0) / groups.reduce((s, g) => s + isco[g].ANTAL, 0);
const levelPay = {
  manager: Math.round(isco[1].MDRSNIT),
  high: Math.round(isco[2].MDRSNIT),
  middle: Math.round(isco[3].MDRSNIT),
  basic: Math.round(weighted(["4", "5", "6", "7", "8"])),
  elementary: Math.round(isco[9].MDRSNIT),
};
const ind = extract("lons7020", "LONS7020", "BRANCHEDB2520=*&SEKTOR=1000&AFLOEN=TIFA&LONGRP=LTOT&L%C3%98NM%C3%85L=MDRSNIT&K%C3%98N=MOK&Tid=2025");
const industryPay20 = Object.fromEntries(ind.map((r) => [r.BRANCHEDB2520, Math.round(num(r.INDHOLD))]));

/* ---------- Industries: 36 groups -> the readable groups shown ---------- */

const INDUSTRY = [
  // [id, name, RAS508 codes, LONS7020 code for the pay]
  ["support", "Cleaning, temp agencies and other support services", ["O"], "O"],
  ["hotels", "Hotels and restaurants", ["I"], "I"],
  ["transport", "Transport and delivery", ["H"], "H"],
  ["trade", "Shops and wholesale", ["G"], "G"],
  ["social", "Social care (elderly care, childcare)", ["R87-R88"], "R"],
  ["health", "Hospitals and health care", ["R86"], "R"],
  ["it", "IT and telecom", ["K61", "K62-K63"], "K"],
  ["consulting", "Consulting, engineering and research", ["N69-N71", "N72", "N73-N75"], "N"],
  ["pharma", "Pharmaceuticals", ["C21"], "C"],
  ["food", "Food industry", ["C10-C12"], "C"],
  ["industry", "Other manufacturing", ["C13-C15", "C16-C18", "C19", "C20", "C22-C23", "C24-C25", "C26", "C27", "C28", "C29-C30", "C31-C33"], "C"],
  ["education", "Education", ["Q"], "Q"],
  ["public", "Public administration", ["P"], "P"],
  ["finance", "Finance and insurance", ["L"], "L"],
  ["building", "Construction", ["F"], "F"],
  ["farming", "Farming, forestry and fishing", ["A"], "A"],
  ["other", "Other industries", ["B", "D", "E", "J", "M", "S", "TUV", "0000"], null],
];
const industryShare = {};
Object.entries(industries).forEach(([g, d]) => {
  const total = Object.values(d).reduce((a, b) => a + b, 0);
  const seen = new Set();
  industryShare[g] = Object.fromEntries(
    INDUSTRY.map(([id, , codes]) => {
      codes.forEach((c) => {
        assert(c in d || num(d[c]) === 0, "Missing industry " + c);
        seen.add(c);
      });
      return [id, Math.round((1000 * codes.reduce((s, c) => s + (d[c] || 0), 0)) / total) / 10];
    }),
  );
  Object.keys(d).forEach((c) => assert(seen.has(c), "Industry not grouped: " + c));
});

/* ---------- Typed-in numbers ---------- */

const PAY = {
  // SIRI's pay limits from 1 January 2026, in kr a year (pay, pension and holiday pay).
  // Source: Dansk Industri, "Positivlister, beløbsgrænser og gebyrsatser pr. 1. januar 2026" (5 Jan 2026).
  payLimit: 552000,
  supplementary: 446000,
  // Average income before tax in 2023, men aged 20-59 (Statistics Denmark,
  // "Indvandrere i Danmark 2025", summary): Indian origin is the highest of any origin.
  indiaMen: 638700,
  danishMen: 528700,
};

/* ---------- Write ---------- */

const qLabel = (q) => q.replace("K", " Q");
const data = {
  built: new Date().toISOString().slice(0, 10),
  countries: COUNTRIES.map(({ id, name }) => ({ id, name })),
  population: { quarters: quarters.map(qLabel), base: qLabel(BASE_Q), ...series },
  ranking: { from: qLabel(BASE_Q), to: qLabel(LAST_Q), rows: ranking },
  arrivals: { reasons: REASONS, years, perYear: arrivalsYear, quarters: qs.map(qLabel), perQuarter: arrivalsQuarter },
  jobs: { years: ["2019", "2025"], levels, levelOrder: LEVELS, industries: INDUSTRY.map(([id, name, , pay]) => ({ id, name, pay: pay ? industryPay20[pay] : null })), share: industryShare },
  employment: employmentRate,
  pay: { year: 2025, levels: levelPay, all: industryPay20["A-V"], ...PAY },
};

const out = path.join(__dirname, "../js/data/subcontinent.js");
const json = JSON.stringify(data);
fs.writeFileSync(
  out,
  "/* Subcontinent immigration (js/subcontinent.js). Made by tools/build-subcontinent.js\n" +
    " * from Statistics Denmark's StatBank (FOLK1C, VAN8A, VAN8K, RAS508, RAS206, LONS20, LONS7020). Do not edit by hand. */\n" +
    "window.Dash = window.Dash || {};\nDash.SUBCONTINENT_DATA = " + json + ";\n",
);
console.log("Wrote", out, (json.length / 1024).toFixed(1) + " KB", "quarters", quarters[0], "-", LAST_Q, "arrival quarters", qs[0], "-", qs[qs.length - 1]);
