/*
 * sources/worldbank.js — fetches numbers from the World Bank's free API.
 * No account or key is needed. Docs: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
 *
 * Every data source returns the same simple shape, one row per number:
 *   { country: "DNK", metric: "gdp", year: 2023, value: 404000000000, unit: "US dollars" }
 * That shared shape is what lets new sources (e.g. Eurostat) plug in later.
 */
window.Dash = window.Dash || {};
Dash.sources = Dash.sources || {};

Dash.sources.worldbank = {
  name: "World Bank",
  url: "https://data.worldbank.org/",

  async fetch(metric, countryCodes, firstYear) {
    const lastYear = new Date().getFullYear();
    const base =
      "https://api.worldbank.org/v2/country/" +
      countryCodes.join(";") +
      "/indicator/" +
      metric.sourceId +
      "?format=json&per_page=10000&date=" +
      firstYear +
      ":" +
      lastYear;

    // Big answers come in pages (every country since 1990 is more than one page), so ask for each.
    const rows = [];
    let page = 1;
    let pages = 1;
    do {
      const response = await fetch(base + (page > 1 ? "&page=" + page : ""));
      if (!response.ok) throw new Error("World Bank answered with status " + response.status);
      const body = await response.json();

      // The API answers [pageInfo, rows]. If something is wrong it answers [{ message: ... }].
      if (!Array.isArray(body) || !Array.isArray(body[1])) {
        const message = body && body[0] && body[0].message ? JSON.stringify(body[0].message) : "unexpected answer";
        throw new Error("World Bank: " + message);
      }
      pages = Number(body[0] && body[0].pages) || 1;
      rows.push(...body[1]);
      page++;
    } while (page <= pages);

    return rows
      .filter((row) => row.value !== null)
      .map((row) => ({
        country: row.countryiso3code,
        metric: metric.id,
        year: Number(row.date),
        value: Number(row.value),
        unit: metric.unit,
      }));
  },
};
