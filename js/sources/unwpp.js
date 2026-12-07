/*
 * sources/unwpp.js — numbers from the UN World Population Prospects 2024
 * that come with the dashboard (js/data/dependency.js), so nothing is
 * downloaded. Used by the Dependency ratio page.
 *
 * Gives the same rows as every source ({ country, metric, year, value, unit }).
 * metric.sourceId says which number:
 *   "young": people under 18 per 100 people aged 18 to 64
 *   "old":   people 65 and over per 100 people aged 18 to 64
 *   "total": the two added up
 * Region codes (RNAM, RNEU ...) are in the data file too, worked out from the
 * people in their countries, so the Regions view needs no averaging here.
 */
window.Dash = window.Dash || {};
Dash.sources = Dash.sources || {};

Dash.sources.unwpp = {
  name: "UN World Population Prospects",
  url: "https://population.un.org/wpp/",
  // Every country and region is in the file, so regions are asked for directly (js/data.js).
  regions: true,

  async fetch(metric, countryCodes) {
    const data = Dash.DEPENDENCY;
    if (!data) throw new Error("The UN population numbers didn't load (js/data/dependency.js)");
    const rows = [];
    countryCodes.forEach((code) => {
      const young = data.young[code];
      const old = data.old[code];
      if (!young || !old) return;
      young.forEach((y, i) => {
        const o = old[i];
        const perThousand = metric.sourceId === "young" ? y : metric.sourceId === "old" ? o : y + o;
        rows.push({ country: code, metric: metric.id, year: data.first + i, value: perThousand / 10, unit: metric.unit });
      });
    });
    return rows;
  },
};
