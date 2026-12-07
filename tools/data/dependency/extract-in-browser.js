/*
 * extract-in-browser.js — how tools/data/dependency/un-wpp-2024-ratios.txt
 * was made (7 December 2026). The dashboard's build computer can't reach
 * population.un.org, so this ran in a browser tab open on
 * https://population.un.org/wpp/downloads (same site, so fetch is allowed).
 * Paste it into that tab's console; the result is copied as text.
 *
 * Input: WPP2024_PopulationBySingleAgeSex_Medium_1950-2023.csv.gz, the UN
 * World Population Prospects 2024 estimates of the population on 1 July of
 * each year by single year of age (0, 1, 2 ... 99, 100+), in thousands.
 * The file is made of many gzip pieces glued together, so each piece is
 * unpacked on its own.
 *
 * For every country (and the UN's World, income groups and EU27) and year:
 *   young = people aged 0-17, work = 18-64, old = 65 and over,
 *   and the ratios young/work and old/work per 1,000 (rounded).
 * Regions (Dash.REGIONS in js/config.js) add up their countries' people
 * first, then take the ratios. Guernsey + Jersey = Channel Islands (CHI).
 *
 * Output: one text line, "#CODE$young$old" for each place, where each
 * series is 1950..2023: the first number, then the change from the year
 * before. A change between -42 and 43 is one character of
 * "()*+,-./0123456789:;<=>?@A...Z[]^_`a...z{|}~" (index = change + 42);
 * anything else (and the first number) is written as !number!.
 * tools/build-dependency.js turns it back into numbers.
 */
(async () => {
  const URL_GZ =
    "https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_PopulationBySingleAgeSex_Medium_1950-2023.csv.gz";
  // The countries the dashboard knows, plus region members (paste from js/config.js).
  const WANT = new Set(Dash.COUNTRIES.filter((c) => !c.aggregate).map((c) => c.code));
  Dash.REGIONS.forEach((r) => r.members.forEach((m) => WANT.add(m)));
  const AGG = { 900: "WLD", 1500: "LIC", 1501: "LMC", 1502: "UMC", 1503: "HIC", 1551: "EUU" }; // UN LocID -> code
  const ALIAS = { GGY: "CHI", JEY: "CHI" };

  const raw = new Uint8Array(await (await fetch(URL_GZ)).arrayBuffer());
  const starts = [];
  for (let i = 0; i < raw.length - 3; i++) if (raw[i] === 31 && raw[i + 1] === 139 && raw[i + 2] === 8 && raw[i + 3] === 0) starts.push(i);
  starts.push(raw.length);

  const sums = {}; // code -> year -> [young, work, old]
  let rest = "";
  const eat = (text) => {
    const lines = (rest + text).split("\n");
    rest = lines.pop();
    for (const line of lines) {
      if (line.startsWith("SortOrder")) continue;
      const f = line.split(","); // names can hold commas, so count the last columns from the end
      const L = f.length;
      const code = f[3] ? ALIAS[f[3]] || f[3] : AGG[f[1]];
      if (!code || (f[3] && !WANT.has(code))) continue;
      const year = +f[L - 8], age = +f[L - 5], people = +f[L - 1];
      const y = ((sums[code] = sums[code] || {})[year] = sums[code][year] || [0, 0, 0]);
      y[age < 18 ? 0 : age < 65 ? 1 : 2] += people;
    }
  };
  for (let k = 0; k < starts.length - 1; k++) {
    const piece = new Blob([raw.subarray(starts[k], starts[k + 1])]).stream().pipeThrough(new DecompressionStream("gzip"));
    eat(await new Response(piece).text());
  }
  eat("\n");

  Dash.REGIONS.forEach((r) => {
    sums[r.code] = {};
    for (let year = 1950; year <= 2023; year++) {
      const s = [0, 0, 0];
      r.members.forEach((m) => sums[m][year].forEach((v, i) => (s[i] += v)));
      sums[r.code][year] = s;
    }
  });

  let A = "";
  for (let c = 40; c <= 126; c++) if (c !== 92) A += String.fromCharCode(c);
  const enc = (list) => list.map((x, i) => (i ? x - list[i - 1] : x)).map((d, i) => (i > 0 && d >= -42 && d <= 43 ? A[d + 42] : "!" + d + "!")).join("");
  const out = Object.entries(sums)
    .filter(([code]) => code !== "CHI" && code !== "IMN") // only needed for regions
    .map(([code, years]) => {
      const young = [], old = [];
      for (let year = 1950; year <= 2023; year++) {
        const [y, w, o] = years[year];
        young.push(Math.round((y / w) * 1000));
        old.push(Math.round((o / w) * 1000));
      }
      return "#" + code + "$" + enc(young) + "$" + enc(old);
    })
    .join("");
  copy(out);
  return out.length;
})();
