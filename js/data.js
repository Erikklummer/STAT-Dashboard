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
      const codes = Dash.COUNTRIES.map((c) => c.code);
      cache[metric.id] = source.fetch(metric, codes, Dash.FIRST_YEAR).catch((err) => {
        delete cache[metric.id]; // allow a retry next time
        throw err;
      });
    }
    return cache[metric.id];
  };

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
