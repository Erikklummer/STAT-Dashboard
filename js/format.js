/*
 * format.js — turns raw numbers into readable text, e.g. 4.1e11 -> "$410B".
 */
window.Dash = window.Dash || {};

(function () {
  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const compact2 = new Intl.NumberFormat("en-US", { notation: "compact", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Very big amounts (billions) read better as "$26.91T" than "$26,912,300,000,000".
  const dollars = (v) => "$" + (Math.abs(v) >= 1e7 ? compact2.format(v) : full.format(v));
  const fixed = (digits) => (v) => v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  // Each format has a short form (axes, tiles) and a long form (tooltips, tables).
  const FORMATS = {
    usd: { short: (v) => "$" + compact.format(v), long: dollars },
    intl: { short: (v) => "$" + compact.format(v), long: dollars },
    ratio: { short: fixed(2), long: fixed(2) },
    percent: { short: (v) => fixed(1)(v) + "%", long: (v) => fixed(1)(v) + "%" },
    decimal1: { short: fixed(1), long: fixed(1) },
    decimal2: { short: fixed(2), long: fixed(2) },
    // People per 100 people of working age: "34.3" (long: "34.3 per 100").
    per100: { short: fixed(1), long: (v) => fixed(1)(v) + " per 100" },
    count: { short: (v) => compact.format(v), long: (v) => full.format(v) },
    // A change in percent, with its sign: "+12%", "−30%" (long: "−30.4%").
    change: { short: (v) => (v > 0 ? "+" : "") + fixed(0)(v) + "%", long: (v) => (v > 0 ? "+" : "") + fixed(1)(v) + "%" },
  };

  Dash.formatValue = function (value, format, length) {
    if (value === null || value === undefined || Number.isNaN(value)) return "No data";
    const f = FORMATS[format] || FORMATS.ratio;
    const text = length === "long" ? f.long(value) : f.short(value);
    // A real minus sign (−) instead of a hyphen (-) for negative numbers.
    return text.replace(/^(\$?)-/, "−$1").replace(/^-/, "−");
  };

  /*
   * How much a number changed from `before` to `after`.
   * Percent metrics (like inflation) change in percentage points, because
   * "inflation rose 50%" from 2% to 3% would be confusing. People per 100
   * (dependency ratios) change in points too ("+8.1 per 100"). Everything
   * else changes in percent.
   * Returns { direction: "up" | "down" | "flat", text: "4.2%" } or null.
   */
  Dash.formatChange = function (before, after, format) {
    if (before == null || after == null) return null;
    let amount;
    let text;
    if (format === "percent" || format === "change") {
      amount = after - before;
      text = fixed(1)(Math.abs(amount)) + " pts";
    } else if (format === "per100") {
      amount = after - before;
      text = fixed(1)(Math.abs(amount)) + " per 100";
    } else {
      if (before === 0) return null;
      amount = ((after - before) / Math.abs(before)) * 100;
      text = fixed(1)(Math.abs(amount)) + "%";
    }
    const rounded = Number(fixed(1)(amount).replace(/,/g, ""));
    const direction = rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
    return { amount, direction, text };
  };
})();
