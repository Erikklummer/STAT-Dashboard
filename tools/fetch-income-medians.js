/*
 * fetch-income-medians.js — makes tools/data/housing-appreciation/dst-indkp105-medians.txt
 * (without its comment lines): median income before tax by area, sex and age from the income
 * bands of Statistics Denmark's INDKP105.
 *
 *   node tools/fetch-income-medians.js > medians.txt
 *
 * If api.statbank.dk doesn't answer from where you are, open it in a browser and run this there.
 */
const AREAS = ["157", "163", "175", "253", "02", "01", "000"]; // Gentofte, Herlev, Rødovre, Greve, suburbs, City of Copenhagen, Denmark
const AGES = ["25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74"];
// The band's code and where it starts, 1,000 kr.
const BANDS = [["010", 0], ["020", 25], ["030", 50], ["040", 75], ["105", 100], ["115", 125], ["125", 150], ["130", 175], ["135", 200], ["255", 225], ["300", 250], ["350", 300], ["400", 350], ["450", 400], ["500", 450], ["905", 500]];
const OPEN = "905";

async function table(unit, bands) {
  const res = await fetch("https://api.statbank.dk/v1/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      table: "INDKP105", format: "BULK", lang: "en", valuePresentation: "Code",
      variables: [
        { code: "OMRÅDE", values: AREAS }, { code: "ENHED", values: [unit] }, { code: "KOEN", values: ["M", "K"] },
        { code: "ALDER1", values: AGES }, { code: "INDKINTB", values: bands }, { code: "Tid", values: ["*"] },
      ],
    }),
  });
  const lines = (await res.text()).replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => l.split(";"));
  const head = lines.shift();
  const col = (name) => head.indexOf(name);
  const out = {};
  lines.forEach((r) => {
    const key = [r[col("OMRÅDE")], r[col("KOEN")], r[col("ALDER1")], r[col("TID")]].join("|");
    (out[key] = out[key] || {})[r[col("INDKINTB")]] = Number(r[r.length - 1]) || 0;
  });
  return out;
}

(async () => {
  const people = await table("103", BANDS.map((b) => b[0]));
  const amount = await table("110", [OPEN]); // 1,000 kr
  const value = (key) => {
    const n = BANDS.map(([code]) => people[key][code] || 0);
    const all = n.reduce((a, b) => a + b, 0);
    let below = 0;
    for (let i = 0; i < BANDS.length - 1; i++) {
      if (below + n[i] >= all / 2) return Math.round((BANDS[i][1] + ((all / 2 - below) / n[i]) * (BANDS[i + 1][1] - BANDS[i][1])) * 1000);
      below += n[i];
    }
    const top = n[n.length - 1];
    return "~" + Math.round((top / all) * 10000) + ":" + Math.round(amount[key][OPEN] / top);
  };
  const years = [...new Set(Object.keys(people).map((k) => k.split("|")[3]))].sort();
  for (const a of AREAS) for (const s of ["M", "K"]) for (const g of AGES) console.log(a + s + g + " " + years.map((y) => value([a, s, g, y].join("|"))).join(","));
})();
