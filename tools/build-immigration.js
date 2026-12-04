/*
 * build-immigration.js — makes js/data/immigration.js, the numbers behind the
 * "Immigration" page (js/immigration.js). The page itself never runs this.
 *
 * It reads the extracts in tools/data/immigration/, which were taken from the
 * official sources in a browser on 4 December 2026 (the dashboard's build
 * computer can't reach those websites). Each extract is a summary of one
 * source; how it was made is written above each reader below, and the
 * SHA-256 of every extract was checked against the same text made in the
 * browser, so nothing was typed in by hand.
 *
 * How to run it (needs Node.js):
 *   1. In a spare folder:  npm i i18n-iso-countries@7.11.3
 *   2. From the dashboard folder:
 *        NODE_PATH=<spare folder>/node_modules node tools/build-immigration.js
 */
const fs = require("fs");
const path = require("path");
const iso = require("i18n-iso-countries");

const root = path.join(__dirname, "..");
const dir = path.join(__dirname, "data/immigration");
const read = (name) => fs.readFileSync(path.join(dir, name), "utf8").trim().split("\n");

// Eurostat writes Greece as EL, the United Kingdom as UK and Kosovo as XK; the OECD writes Kosovo as XKV.
const SPECIAL = { EL: "GRC", UK: "GBR", XK: "XKX", XKV: "XKX" };
const to3 = (code) => SPECIAL[code] || (code.length === 3 ? code : iso.alpha2ToAlpha3(code)) || null;
// Codes that are not a country: unknown, stateless.
const NOT_A_COUNTRY = new Set(["UNK", "XXA", "STLS", "W_X"]);

const pairs = (text) =>
  text
    ? text.split(",").map((p) => {
        const [k, v] = p.split(":");
        return [k, Number(v)];
      })
    : [];
const sum = (obj) => Object.values(obj).reduce((s, v) => s + v, 0);

const SOURCES = {
  eurostatImm: {
    source: "Eurostat, immigration by citizenship (migr_imm1ctz)",
    sourceUrl: "https://ec.europa.eu/eurostat/databrowser/view/migr_imm1ctz/default/table",
  },
  eurostatNet: {
    source: "Eurostat, immigration and emigration by citizenship (migr_imm1ctz, migr_emi1ctz)",
    sourceUrl: "https://ec.europa.eu/eurostat/databrowser/view/migr_emi1ctz/default/table",
  },
  oecdImm: {
    source: "OECD International Migration Database, inflows of foreign population by nationality",
    sourceUrl: "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_MIG%40DF_MIG&df[ag]=OECD.ELS.IMD",
  },
  unhcr: {
    source: "UNHCR Refugee Data Finder, asylum applications",
    sourceUrl: "https://www.unhcr.org/refugee-statistics/download",
  },
  eurostatPermits: {
    source: "Eurostat, first residence permits by reason (migr_resfirst, migr_resoth)",
    sourceUrl: "https://ec.europa.eu/eurostat/databrowser/view/migr_resfirst/default/table",
  },
  oecdPermanent: {
    source: "OECD, standardised inflows of permanent-type migrants by category",
    sourceUrl: "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_MIG_INT%40DF_MIG_INT_PER&df[ag]=OECD.ELS.IMD",
  },
  population: {
    source: "World Bank, population (SP.POP.TOTL)",
    sourceUrl: "https://data.worldbank.org/indicator/SP.POP.TOTL",
  },
};

const countries = {};
const rec = (code) => (countries[code] = countries[code] || {});

/*
 * Turns "top countries + the rest" into the page's shape. `origins` keeps
 * real countries only; `others` is the smaller countries not listed one by
 * one; `unknown` is everything with no country (not stated, stateless, or
 * not broken down by the source).
 */
function flows(dest, yearsText, topText, rest, base) {
  const years = Object.fromEntries(pairs(yearsText));
  const ys = Object.keys(years).map(Number).sort((a, b) => a - b);
  const origins = {};
  let unknown = 0;
  pairs(topText).forEach(([code, n]) => {
    const c3 = NOT_A_COUNTRY.has(code) ? null : to3(code);
    if (!c3) unknown += n;
    else if (c3 !== dest) origins[c3] = (origins[c3] || 0) + Math.round(n);
  });
  const total = Math.round(sum(years));
  const others = Math.round(Number(rest) || 0);
  unknown = Math.max(0, total - Math.round(sum(origins)) - others);
  const missingYears = [];
  for (let y = ys[0]; y <= ys[ys.length - 1]; y++) if (!(y in years)) missingYears.push(y);
  return Object.assign({ first: ys[0], last: ys[ys.length - 1], total, years, origins, others, unknown, missingYears }, base);
}

const share = (part) => (part.total ? (part.total - part.unknown) / part.total : 0);

// ---------- Immigrants: Eurostat (EU and EFTA countries, some candidates) ----------
/*
 * eurostat-immigration.txt: from the Eurostat API, migr_imm1ctz, age TOTAL,
 * sex T, agedef COMPLET, unit NR, 2020 on. One line per reporting country:
 *   geo | years with a total for foreign citizens (FOR_STLS) | the 45 biggest
 *   single citizenships summed over those years (own citizens left out) |
 *   the other citizenships summed | unknown (UNK) | stateless (STLS) |
 *   own citizens per year (NAT) | how many citizenships there were
 */
read("eurostat-immigration.txt").forEach((line) => {
  const [geo, years, top, rest] = line.split("|");
  const dest = to3(geo);
  if (!years) return;
  const part = flows(dest, years, top, rest, Object.assign({ by: "citizenship" }, SOURCES.eurostatImm));
  const notes = ["People with a foreign citizenship who moved to the country for at least a year; its own citizens moving home are left out."];
  if (!top) {
    part.noBreakdown = "Eurostat gives no breakdown of " + "these immigrants by citizenship, so no lines can be drawn.";
  } else if (share(part) < 0.8) {
    notes.push("Eurostat gives the citizenship of only " + Math.round(share(part) * 100) + "% of them.");
  }
  if (part.missingYears.length) notes.push("No figure for " + part.missingYears.join(" and ") + ".");
  part.note = notes.join(" ");
  rec(dest).immigrants = part;
});

// ---------- Net immigrants: Eurostat (immigrants minus emigrants) ----------
/*
 * eurostat-net.txt: from the Eurostat API, migr_imm1ctz and migr_emi1ctz,
 * age TOTAL, sex T, agedef COMPLET, unit NR, 2020 on, worked out in the
 * browser. Only years where both immigration and emigration of foreigners
 * are split by citizenship are used. One line per reporting country:
 *   geo | foreign immigrants (FOR_STLS) per year | foreign emigrants per year |
 *   the 45 citizenships with the biggest net gain (immigrants minus emigrants,
 *   own citizens left out) | the 25 with the biggest net loss | the net of all
 *   other citizenships | share of immigrants with a single citizenship |
 *   the same for emigrants | how many citizenships | years left out (why)
 */
read("eurostat-net.txt").forEach((line) => {
  const [geo, immText, emiText, posText, negText, rest, immShare, emiShare] = line.split("|");
  if (!immText) return;
  const dest = to3(geo);
  const imm = Object.fromEntries(pairs(immText));
  const emi = Object.fromEntries(pairs(emiText));
  const years = {};
  Object.keys(imm).forEach((y) => (years[y] = imm[y] - emi[y]));
  const ys = Object.keys(years).map(Number).sort((a, b) => a - b);
  const origins = {};
  const losses = {};
  pairs(posText).forEach(([code, n]) => {
    const c3 = to3(code);
    if (c3 && c3 !== dest) origins[c3] = n;
  });
  pairs(negText).forEach(([code, n]) => {
    const c3 = to3(code);
    if (c3 && c3 !== dest) losses[c3] = -n;
  });
  const total = Math.round(sum(years));
  const others = Math.round(Number(rest) || 0);
  const unknown = total - sum(origins) + sum(losses) - others;
  const missingYears = [];
  for (let y = 2020; y <= 2024; y++) if (!(y in years)) missingYears.push(y);
  const notes = [
    "Foreigners who moved to the country for at least a year, minus foreigners who moved away, by citizenship. Its own citizens are left out.",
  ];
  const known = Math.min(Number(immShare), Number(emiShare));
  if (known < 0.95) notes.push("Eurostat gives the citizenship of about " + Math.round(known * 100) + "% of them.");
  if (missingYears.length) {
    notes.push(
      "No net figures by citizenship for " + missingYears.join(", ").replace(/, (\d+)$/, " and $1") +
        ", because Eurostat does not have both arrivals and departures by citizenship for those years.",
    );
  }
  if (sum(emi) < sum(imm) * 0.02) {
    notes.push("Eurostat records almost no foreigners moving away from this country, so the net figure is close to the number who arrived.");
  }
  rec(dest).net = Object.assign(
    { first: ys[0], last: ys[ys.length - 1], total, years, arrived: Math.round(sum(imm)), left: Math.round(sum(emi)), origins, losses, others, unknown, missingYears, by: "citizenship", note: notes.join(" ") },
    SOURCES.eurostatNet,
  );
});

// ---------- Immigrants: OECD (USA, Canada, UK, Mexico; France, Switzerland, Portugal) ----------
/*
 * oecd-inflows.txt and oecd-inflows-europe.txt: from the OECD API,
 * DSD_MIG@DF_MIG, measure B11 (inflows of foreign population by
 * nationality), sex _T, 2020 on, years that have a breakdown by nationality:
 *   country | total (W) per year | the 45 biggest nationalities summed |
 *   the other nationalities summed | not a country (unknown, stateless,
 *   former countries) | how many nationalities | sum of all nationalities
 * France, Switzerland and Portugal use the OECD because Eurostat splits
 * their immigrants by citizenship only partly (or not at all).
 */
const OECD_NOTES = {
  USA: "New lawful permanent residents (green cards), as counted by the OECD.",
  CAN: "New permanent residents, as counted by the OECD.",
  GBR: "Long-term immigrants with a foreign nationality, as counted by the OECD.",
  MEX: "New permanent and temporary residence permits for foreigners, as counted by the OECD.",
  FRA: "Foreigners who received a first long-term residence permit or moved from another EU country, as counted by the OECD.",
  CHE: "Foreigners who received a permanent or annual residence permit, as counted by the OECD.",
  PRT: "Foreigners who received a residence permit, as counted by the OECD.",
};
read("oecd-inflows.txt")
  .concat(read("oecd-inflows-europe.txt"))
  .forEach((line) => {
    const [dest, years, top, rest] = line.split("|");
    const part = flows(dest, years, top, rest, Object.assign({ by: "nationality" }, SOURCES.oecdImm));
    part.note = OECD_NOTES[dest] || "";
    if (part.missingYears.length) part.note += " No figure for " + part.missingYears.join(" and ") + ".";
    rec(dest).immigrants = part;
  });

// ---------- Asylum seekers: UNHCR (every country) ----------
/*
 * unhcr-asylum.txt: from the UNHCR API (population/v1/asylum-applications,
 * cf_type=ISO), 2020 to 2025, new applications only (app_type N, or NR where
 * a country reports new and repeat applications together):
 *   country of asylum | applications per year | the 45 biggest countries of
 *   origin summed | the other countries summed | years counted in cases
 *   (one case can be a whole family) | years counted as new + repeat |
 *   how many countries of origin
 * UNHCR rounds small numbers to the nearest 5.
 */
read("unhcr-asylum.txt").forEach((line) => {
  const [dest, years, top, rest, cases, nr] = line.split("|");
  const part = flows(dest, years, top, rest, Object.assign({ by: "country of origin" }, SOURCES.unhcr));
  const notes = ["New asylum applications (first time, not appeals)."];
  if (cases) notes.push("In " + pairs(cases).map(([y]) => y).join(" and ") + " some applications are counted as cases (one case can be a whole family), so the true number of people is higher.");
  if (nr) notes.push("This country reports new and repeat applications together.");
  if (part.missingYears.length) notes.push("No figure for " + part.missingYears.join(" and ") + ".");
  part.note = notes.join(" ");
  rec(dest).asylum = part;
});

// ---------- Why immigrants came: Eurostat first permits ----------
/*
 * eurostat-permits.txt: from the Eurostat API, migr_resfirst and
 * migr_resoth, citizen TOTAL, duration TOTAL, 2020 on:
 *   geo | years | all first permits | family (FAM) | education (EDUC) |
 *   employment (EMP) | other (OTH) | of which international protection and
 *   humanitarian (migr_resoth RFG_SPROT + HUM) | years without that split
 */
read("eurostat-permits.txt").forEach((line) => {
  const [geo, years, total, fam, educ, emp, oth, prot] = line.split("|").map((v, i) => (i > 1 ? Number(v) : v));
  if (!years) return;
  const ys = years.split(",").map(Number);
  rec(to3(geo)).reasons = Object.assign(
    {
      first: ys[0],
      last: ys[ys.length - 1],
      label: "First residence permits",
      parts: { work: emp, family: fam, study: educ, protection: prot, other: Math.max(0, oth - prot) },
      total,
      note: "Covers only people from outside the EU" + (["NOR", "ISL", "LIE", "CHE"].includes(to3(geo)) ? " and EFTA" : "") + ", because EU citizens need no permit. Ukrainians under temporary protection are not included.",
    },
    SOURCES.eurostatPermits,
  );
});

// ---------- Why immigrants came: OECD permanent migration ----------
/*
 * oecd-permanent.txt: from the OECD API, DSD_MIG_INT@DF_MIG_INT_PER,
 * rounded to whole people:
 *   country | year | work (WO) | family of workers (AC) | family (FA) |
 *   humanitarian (HU) | free movement (FR) | other (OT)
 */
const perm = {};
read("oecd-permanent.txt").forEach((line) => {
  const [dest, year, wo, ac, fa, hu, fr, ot] = line.split("|");
  const p = (perm[dest] = perm[dest] || { years: [], work: 0, family: 0, protection: 0, free: 0, other: 0 });
  p.years.push(Number(year));
  p.work += Number(wo) || 0;
  p.family += (Number(fa) || 0) + (Number(ac) || 0);
  p.protection += Number(hu) || 0;
  p.free += Number(fr) || 0;
  p.other += Number(ot) || 0;
});
Object.entries(perm).forEach(([dest, p]) => {
  const parts = { work: p.work, family: p.family, protection: p.protection, free: p.free, other: p.other };
  rec(dest).reasons = Object.assign(
    {
      first: Math.min(...p.years),
      last: Math.max(...p.years),
      label: "Permanent immigrants by category",
      parts,
      total: sum(parts),
      note: "Permanent immigrants only, so students and other temporary migrants are not counted. Family includes family members who came with workers.",
    },
    SOURCES.oecdPermanent,
  );
});

// ---------- Population ----------
// worldbank-population.txt: World Bank API, SP.POP.TOTL, newest year 2022-2025: country | year | people.
read("worldbank-population.txt").forEach((line) => {
  const [code, year, value] = line.split("|");
  rec(code).population = Object.assign({ year: Number(year), value: Number(value) }, SOURCES.population);
});

// Countries with figures for neither view are left out (the page says so when you click them).
Object.keys(countries).forEach((code) => {
  if (!countries[code].immigrants && !countries[code].asylum) delete countries[code];
});

const out = {
  built: "2026-12-04",
  names: { XKX: "Kosovo", PSE: "Palestine", GUF: "French Guiana", HKG: "Hong Kong", MAC: "Macao", TWN: "Taiwan" },
  countries,
};
fs.writeFileSync(
  path.join(root, "js/data/immigration.js"),
  "/* Made by tools/build-immigration.js from tools/data/immigration/. Immigrants and asylum seekers\n" +
    " * arriving in each country since 2020, by country of origin, with where every number comes from. */\n" +
    "window.Dash = window.Dash || {};\nDash.IMMIGRATION = " +
    JSON.stringify(out) +
    ";\n",
);
console.log("countries:", Object.keys(countries).length);
Object.entries(countries).forEach(([c, r]) =>
  console.log(
    c.padEnd(4),
    "imm",
    r.immigrants ? (r.immigrants.first + "-" + r.immigrants.last + " " + r.immigrants.total + " known " + Math.round(share(r.immigrants) * 100) + "%").padEnd(28) : "—".padEnd(28),
    "asy",
    r.asylum ? r.asylum.total : "—",
    "reasons",
    r.reasons ? r.reasons.label : "—",
    "pop",
    r.population ? r.population.year : "—",
  ),
);
