/*
 * build-dependency.js — makes js/data/dependency.js, the numbers behind the
 * "Dependency ratio" page. The page itself never runs this.
 *
 *   node tools/build-dependency.js
 *
 * It reads tools/data/dependency/un-wpp-2024-ratios.txt, taken in a browser
 * on 7 December 2026 from the UN World Population Prospects 2024 (population
 * by single year of age, 1 July, 1950-2023), because the dashboard's build
 * computer can't reach population.un.org. How it was made, and what the
 * letters mean, is in tools/data/dependency/extract-in-browser.js. The
 * SHA-256 of the decoded numbers matched the browser's own:
 *   cf035243c706d806e0c02814579f11ada24ad6a258cf5dee62ec96df92390173
 *
 * The numbers are per 1,000 people aged 18 to 64; the data file keeps them
 * like that (whole numbers), and js/sources/unwpp.js divides by 10.
 *
 * When the UN publishes its next World Population Prospects (2026), run
 * extract-in-browser.js again on the new file, save its text over
 * un-wpp-2024-ratios.txt, change FIRST/LAST below and the "2024" names in
 * js/config.js (the topic's foot) and js/sources/unwpp.js, and run this.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FIRST = 1950;
const LAST = 2023;
const ROOT = path.join(__dirname, "..");
const IN = path.join(__dirname, "data", "dependency", "un-wpp-2024-ratios.txt");
const OUT = path.join(ROOT, "js", "data", "dependency.js");
const SHA = "cf035243c706d806e0c02814579f11ada24ad6a258cf5dee62ec96df92390173";

let LETTERS = "";
for (let c = 40; c <= 126; c++) if (c !== 92) LETTERS += String.fromCharCode(c);

// "!502!WVU..." -> [502, -1, -2, -3, ...] (the first number, then the changes)
function changes(text) {
  const out = [];
  for (let i = 0; i < text.length; ) {
    if (text[i] === "!") {
      const end = text.indexOf("!", i + 1);
      out.push(Number(text.slice(i + 1, end)));
      i = end + 1;
    } else {
      out.push(LETTERS.indexOf(text[i]) - 42);
      i++;
    }
  }
  return out;
}

function decode(text) {
  return text
    .trim()
    .split("#")
    .filter(Boolean)
    .map((entry) => {
      const [code, young, old] = entry.split("$");
      return { code, young: changes(young), old: changes(old) };
    });
}

function checksum(places) {
  const plain = places.map((p) => p.code + ":" + p.young.join(",") + "|" + p.old.join(",")).join(";");
  return crypto.createHash("sha256").update(plain).digest("hex");
}

const addUp = (list) => {
  let total = 0;
  return list.map((d) => (total += d));
};

function write(places) {
  const years = LAST - FIRST + 1;
  places.forEach((p) => {
    if (p.young.length !== years || p.old.length !== years) throw new Error(p.code + " doesn't have " + years + " years");
  });
  const table = (key) =>
    places.map((p) => "    " + p.code + ": [" + addUp(p[key]).join(",") + "],").join("\n");
  const text =
    "/*\n" +
    " * dependency.js — made by tools/build-dependency.js; don't edit by hand.\n" +
    " * UN World Population Prospects 2024, population on 1 July by single year\n" +
    " * of age. For every place and year " + FIRST + "-" + LAST + ":\n" +
    " *   young: people aged 0-17 per 1,000 people aged 18-64\n" +
    " *   old:   people aged 65 and over per 1,000 people aged 18-64\n" +
    " * Regions (codes starting with R) add up their countries' people first.\n" +
    " * WLD, LIC/LMC/UMC/HIC and EUU are the UN's own World, income groups and EU27.\n" +
    " */\n" +
    "window.Dash = window.Dash || {};\n" +
    "Dash.DEPENDENCY = {\n" +
    "  first: " + FIRST + ",\n" +
    "  last: " + LAST + ",\n" +
    "  young: {\n" + table("young") + "\n  },\n" +
    "  old: {\n" + table("old") + "\n  },\n" +
    "};\n";
  fs.writeFileSync(OUT, text);
  return text.length;
}

if (require.main === module) {
  const places = decode(fs.readFileSync(IN, "utf8"));
  const sum = checksum(places);
  if (sum !== SHA) throw new Error("The extract changed: SHA-256 " + sum + " (expected " + SHA + ")");
  const size = write(places);
  console.log("Wrote " + path.relative(ROOT, OUT) + ": " + places.length + " places, " + size + " characters");
}

module.exports = { decode, checksum };
