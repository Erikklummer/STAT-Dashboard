/*
 * format.js — turns raw numbers into readable text, e.g. 4.1e11 -> "$410B".
 */
window.Dash = window.Dash || {};

(function () {
  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

  const FORMATS = {
    usd: { short: (v) => "$" + compact.format(v), long: (v) => "$" + full.format(v) },
    intl: { short: (v) => "$" + compact.format(v), long: (v) => "$" + full.format(v) },
    ratio: { short: (v) => v.toFixed(2), long: (v) => v.toFixed(2) },
    percent: { short: (v) => v.toFixed(1) + "%", long: (v) => v.toFixed(1) + "%" },
  };

  // Short form for axes and labels, long form for tooltips and tables.
  Dash.formatValue = function (value, format, length) {
    if (value === null || value === undefined || Number.isNaN(value)) return "No data";
    const f = FORMATS[format] || FORMATS.ratio;
    return length === "long" ? f.long(value) : f.short(value);
  };
})();
