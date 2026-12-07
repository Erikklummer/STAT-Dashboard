/*
 * data.js — asks the right source for a metric and remembers the answer,
 * so switching back and forth between metrics doesn't download again.
 */
window.Dash = window.Dash || {};

(function () {
  const cache = {};

  // Loads one metric for every country in config.js. Returns normalized rows.
  Dash.loadMetric = function (metric) {
    if (!cache[metric.id]) {
      const source = Dash.sources[metric.source];
      if (!source) return Promise.reject(new Error("Unknown data source: " + metric.source));
      const codes = Dash.COUNTRIES.filter((c) => !c.region).map((c) => c.code);
      cache[metric.id] = source.fetch(metric, codes, Dash.FIRST_YEAR).then((rows) => withLatest(metric, rows)).catch((err) => {
        delete cache[metric.id]; // allow a retry next time
        throw err;
      });
    }
    return cache[metric.id];
  };

  /*
   * metric.latest names a table of newer numbers from the countries' own
   * statistics (e.g. Dash.FERTILITY_LATEST in js/data/fertility-latest.js).
   * Its years replace the source's; every earlier year stays the source's.
   */
  function withLatest(metric, rows) {
    const table = metric.latest && Dash[metric.latest];
    if (!table) return rows;
    const fromTable = {};
    Object.entries(table.values).forEach(([country, values]) =>
      values.forEach((value, i) => {
        if (value != null) fromTable[country + " " + table.years[i]] = value;
      })
    );
    const kept = rows.filter((row) => !(row.country + " " + row.year in fromTable));
    Object.entries(fromTable).forEach(([key, value]) => {
      const [country, year] = key.split(" ");
      kept.push({ country, metric: metric.id, year: Number(year), value, unit: metric.unit });
    });
    return kept;
  }

  /*
   * Regions (see Dash.REGIONS in config.js): the metric for every country in
   * every region, plus population to weigh them by, worked out into one
   * number per region and year. Countries are asked for in batches of 60, and
   * a batch that fails only leaves those countries out (the 80% rule below
   * then decides whether a year still gets a number).
   */
  const memberCache = {};
  const regionCache = {};
  const COVERAGE = 0.8;

  function loadMembers(metric) {
    if (!memberCache[metric.id]) {
      const source = Dash.sources[metric.source];
      if (!source) return Promise.reject(new Error("Unknown data source: " + metric.source));
      const codes = Array.from(new Set(Dash.REGIONS.flatMap((r) => r.members)));
      const batches = [];
      for (let i = 0; i < codes.length; i += 60) batches.push(codes.slice(i, i + 60));
      memberCache[metric.id] = Promise.allSettled(batches.map((b) => source.fetch(metric, b, Dash.FIRST_YEAR))).then((results) => {
        const ok = results.filter((r) => r.status === "fulfilled");
        if (!ok.length) {
          delete memberCache[metric.id];
          throw results[0].reason;
        }
        return ok.flatMap((r) => r.value);
      });
    }
    return memberCache[metric.id];
  }

  Dash.loadRegions = function (metric) {
    const own = Dash.sources[metric.source];
    if (own && own.regions && !regionCache[metric.id]) {
      // This source has its own numbers for every region (see js/sources/unwpp.js).
      regionCache[metric.id] = own.fetch(metric, Dash.REGIONS.map((r) => r.code));
    }
    if (!regionCache[metric.id]) {
      const population = Dash.METRICS.find((m) => m.id === "population");
      regionCache[metric.id] = Promise.all([loadMembers(metric), loadMembers(population)])
        .then(([rows, people]) => regionRows(metric, rows, people))
        .catch((err) => {
          delete regionCache[metric.id];
          throw err;
        });
    }
    return regionCache[metric.id];
  };

  function regionRows(metric, rows, people) {
    const value = new Map(rows.map((r) => [r.country + r.year, r.value]));
    const pop = new Map(people.map((r) => [r.country + r.year, r.value]));
    const years = Array.from(new Set(rows.map((r) => r.year)));
    const out = [];
    Dash.REGIONS.forEach((region) => {
      years.forEach((year) => {
        let everyone = 0;
        let covered = 0;
        let sum = 0;
        region.members.forEach((code) => {
          const p = pop.get(code + year);
          if (!(p > 0)) return;
          everyone += p;
          const v = value.get(code + year);
          if (v == null) return;
          covered += p;
          sum += metric.regionTotal ? v : v * p;
        });
        if (!everyone || covered / everyone < COVERAGE) return;
        out.push({
          country: region.code,
          metric: metric.id,
          year,
          value: metric.regionTotal ? sum : sum / covered,
          unit: metric.unit,
        });
      });
    });
    return out;
  }

  // Rows -> CSV text, for the "Download CSV" button.
  Dash.toCSV = function (rows) {
    const header = "country,country_name,metric,year,value,unit";
    const names = Object.fromEntries(Dash.COUNTRIES.map((c) => [c.code, c.name]));
    const quote = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const lines = rows.map((r) =>
      [r.country, quote(names[r.country] || r.country), r.metric, r.year, r.value, quote(r.unit)].join(",")
    );
    return [header].concat(lines).join("\n");
  };
})();
