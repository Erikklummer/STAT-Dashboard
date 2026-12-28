/*
 * extract-in-browser.js: how the two un-wpp-2024-*.txt files here were made
 * (28 December 2026). Run it in the console of a tab open on
 * https://population.un.org/wpp/downloads (same site, so fetch is allowed).
 * About 700 MB of downloads. The files are many gzip pieces glued together, so
 * each piece is unpacked on its own. See SOURCES.md for the format.
 */
(async () => {
  const BASE = "https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_";
  const WANT = new Set(
    ("DNK SWE NOR FIN ISL DEU NLD BEL LUX AUT CHE FRA GBR IRL ESP ITA PRT GRC POL CZE SVK HUN ROU BGR SVN HRV SRB EST LVA LTU RUS TUR " +
      "USA CAN MEX BRA ARG CHL COL JPN KOR CHN TWN THA VNM IND ISR AUS NZL ZAF NGA").split(" "),
  );
  const D = { ind: {}, pop: {}, dth: {}, exp: {}, zero: {}, asfr: {} };

  const fields = (line, n) => {
    const f = line.split(",");
    if (f.length === n) return f;
    const out = []; // a name with a comma in it stands in quotes
    let c = "", quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) { out.push(c); c = ""; }
      else c += ch;
    }
    return out.concat(c);
  };
  async function read(file, eat) {
    const raw = new Uint8Array(await (await fetch(BASE + file + ".csv.gz")).arrayBuffer());
    const at = [];
    for (let i = 0; i < raw.length - 3; i++) if (raw[i] === 31 && raw[i + 1] === 139 && raw[i + 2] === 8 && raw[i + 3] === 0) at.push(i);
    at.push(raw.length);
    const dec = new TextDecoder();
    let rest = "", H;
    for (let k = 0; k < at.length - 1; k++) {
      const piece = new Blob([raw.subarray(at[k], at[k + 1])]).stream().pipeThrough(new DecompressionStream("gzip"));
      const lines = (rest + dec.decode(await new Response(piece).arrayBuffer(), { stream: true })).split("\n");
      rest = lines.pop();
      for (const l of lines) {
        if (l.startsWith("SortOrder")) H = l.trim().split(",");
        else if (WANT.has(l.split(",", 4)[3])) {
          const f = fields(l.trim(), H.length);
          eat((name) => f[H.indexOf(name)], f, H);
        }
      }
    }
  }
  const byAge = (into, from, to) => (get, f, H) => {
    const y = +get("Time");
    if (y < from || y > to) return;
    const c = (into[get("ISO3_code")] ||= {});
    const r = (c[y] ||= [[], []]);
    r[0][+get("AgeGrpStart")] = +f[H.findIndex((x) => /Male$/.test(x))];
    r[1][+get("AgeGrpStart")] = +f[H.findIndex((x) => /Female$/.test(x))];
  };

  await read("Demographic_Indicators_Medium", (get) => {
    const y = +get("Time");
    if (y >= 2010 && y <= 2051) (D.ind[get("ISO3_code")] ||= {})[y] = ["TPopulation1Jan", "Births", "Deaths", "NetMigrations", "TFR", "SRB"].map((n) => +get(n));
  });
  await read("Population1JanuaryBySingleAgeSex_Medium_1950-2023", byAge(D.pop, 2015, 2023));
  await read("DeathsBySingleAgeSex_Medium_1950-2023", byAge(D.dth, 2015, 2023));
  await read("PopulationExposureBySingleAgeSex_Medium_1950-2023", byAge(D.exp, 2015, 2023));
  await read("DeathsBySingleAgeSex_Medium_2024-2100", byAge(D.dth, 2024, 2050));
  await read("PopulationExposureBySingleAgeSex_Medium_2024-2100", byAge(D.exp, 2024, 2050));
  await read("Fertility_by_Age5", (get) => {
    const y = +get("Time");
    if (y < 2015 || y > 2050 || get("Variant") !== "Medium") return;
    ((D.asfr[get("ISO3_code")] ||= {})[y] ||= {})[get("AgeGrpStart")] = +get("ASFR");
  });
  await read("PopulationBySingleAgeSex_Zero%20migration_2024-2100", byAge(D.zero, 2024, 2050));

  const people = (p) => p.map((a) => a.map((v) => Math.round(v * 1000).toString(36)).join(",")).join("|");
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const one = [], two = [];
  for (const c of WANT) {
    one.push("P " + c + " " + range(2015, 2023).map((y) => people(D.pop[c][y])).join(";"));
    one.push("F " + c + " " + range(2015, 2050).map((y) => y + ":" + range(2, 10).map((i) => D.asfr[c][y][i * 5] || 0).join(",")).join(";"));
    one.push("I " + c + " " + range(2010, 2051).map((y) => y + ":" + D.ind[c][y].join(",")).join(";"));
    one.push("Z " + c + " " + [2030, 2040, 2050].map((y) => y + ":" + people(D.zero[c][y])).join(";"));
    for (const y of range(2015, 2050)) {
      two.push(c + y + " " + D.dth[c][y].map((a, s) => a.map((v, i) => (D.exp[c][y][s][i] > 0 ? Math.round((v / D.exp[c][y][s][i]) * 1e6).toString(36) : "")).join(",")).join("|"));
    }
  }
  return { "un-wpp-2024-people.txt": one.join("\n") + "\n", "un-wpp-2024-death-rates.txt": two.join("\n") + "\n" };
})();
