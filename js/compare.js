/*
 * compare.js — the charts that show two statistics together.
 *   bubbles:  one bubble per country. Statistic 1 runs left to right,
 *             statistic 2 bottom to top, and the size can show population.
 *   trails:   the same, plus each country's path through the years.
 *   dumbbell: two dots per country joined by a bar: two statistics with the
 *             same unit, or one statistic in two different years.
 *   ranks:    each country's place in two rankings, joined by a line.
 *
 * Dash.drawCompareChart(canvas, input, options) draws one of them. While the
 * kind of chart stays the same, the chart is updated rather than redrawn, so
 * the bubbles, dots and lines glide when you change year, statistic or country.
 *
 * input = {
 *   kind:      "bubbles" | "trails" | "dumbbell" | "ranks"
 *   year:      the year to show (the focus year)
 *   since:     the first year (from "Years from"); trails start here
 *   lastYear:  the last year with numbers
 *   a, b:      { label, shortLabel, format, reference, values }
 *              values is a Map: country code -> Map: year -> number.
 *              For a dumbbell of one statistic in two years, b is the same
 *              statistic as a, with b.then = true.
 *   pop:       population in the same Map shape (bubble sizes), or null
 *   countries: [{ code, name, color }]; color null = a grey "other" country
 *   show:      { labels, ref, log, zero }
 *   onPick:    function(code), called when you click a grey country
 * }
 * options = { instant: true } to skip the animation, { duration, linear } to
 * set it (the Play button uses one even step per year).
 */
window.Dash = window.Dash || {};

(function () {
  let chart = null;
  let chartKind = null;

  // A number can be borrowed from up to this many years earlier, because the
  // newest year often isn't published yet for every statistic. Tooltips say so.
  const LOOK_BACK = 2;

  // The number for a country in a year, or the closest earlier one: { value, year } or null.
  function near(values, code, year) {
    const byYear = values && values.get(code);
    if (!byYear) return null;
    for (let y = year; y >= year - LOOK_BACK; y--) {
      if (byYear.has(y)) return { value: byYear.get(y), year: y };
    }
    return null;
  }

  // The same, looking forward: the first number at or after a year.
  function nearAfter(values, code, year) {
    const byYear = values && values.get(code);
    if (!byYear) return null;
    for (let y = year; y <= year + LOOK_BACK; y++) {
      if (byYear.has(y)) return { value: byYear.get(y), year: y };
    }
    return null;
  }

  Dash.compareNear = near;

  // "#257de0" -> "rgba(37, 125, 224, 0.5)"
  function alpha(color, a) {
    const hex = color.trim().replace("#", "");
    if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex)) return color;
    const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex;
    const n = parseInt(full, 16);
    return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + a + ")";
  }

  const fmt = (v, format) => Dash.formatValue(v, format, "long");
  const fmtShort = (v, format) => Dash.formatValue(v, format);
  // " (2021)" when the number is borrowed from another year.
  const yearNote = (found, year) => (found && found.year !== year ? " (" + found.year + ")" : "");

  // Grey for countries you haven't ticked.
  const contextColor = (t, a) => alpha(t.textSecondary, a);

  // ---------- Axes ----------

  // Log-scale ticks at 1, 2, 5, 10, 20, 50… (just 1, 10, 100… if that's too many).
  function logTicks(min, max) {
    const ticks = [];
    for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) {
      [1, 2, 5].forEach((m) => {
        const v = Number((m * Math.pow(10, e)).toPrecision(12));
        if (v >= min && v <= max) ticks.push({ value: v, major: m === 1 });
      });
    }
    return ticks.length > 7 ? ticks.filter((t) => t.major) : ticks;
  }

  // Every number a statistic has from "since" on, for the countries on the chart.
  // The axes cover all of those years, so they stay still while Play runs.
  function allValues(stat, countries, since) {
    const out = [];
    countries.forEach((c) => {
      const byYear = stat.values.get(c.code);
      if (byYear) byYear.forEach((v, y) => y >= since - LOOK_BACK && out.push(v));
    });
    return out;
  }

  // Uses a log scale when "Log scale" is on, or by itself when the numbers span more
  // than a hundredfold (like total GDP or population), where a normal scale
  // would squash most countries into a corner.
  function axis(stat, values, show, t, position) {
    const lo = values.length ? Math.min(...values) : 0;
    const hi = values.length ? Math.max(...values) : 1;
    const positive = values.length > 0 && lo > 0;
    const useLog = positive && (show.log || (show.autoLog && hi / lo > 100));
    const scale = {
      type: useLog ? "logarithmic" : "linear",
      position,
      grid: { color: t.grid },
      border: { display: false },
      title: { display: true, text: stat.label + (useLog ? " (log scale)" : ""), color: t.textSecondary, font: Dash.chartFont() },
      ticks: {
        color: t.textSecondary,
        font: Dash.chartFont(),
        maxTicksLimit: 7,
        maxRotation: 0,
        callback: (v) => fmtShort(v, stat.format),
      },
    };
    if (useLog) {
      scale.min = lo / 1.25;
      scale.max = hi * 1.25;
      scale.afterBuildTicks = (ax) => (ax.ticks = logTicks(ax.min, ax.max));
    } else {
      // Suggested (not fixed) ends, so Chart.js rounds them to tidy numbers. They cover
      // every year, so the axis stays still while Play runs.
      const pad = (hi - lo || Math.abs(hi) || 1) * 0.06;
      scale.suggestedMin = lo >= 0 && lo - pad < 0 ? 0 : lo - pad;
      scale.suggestedMax = hi + pad;
      // Make sure the reference line (if any) fits.
      if (show.ref && stat.reference) {
        scale.suggestedMin = Math.min(scale.suggestedMin, stat.reference.value - pad);
        scale.suggestedMax = Math.max(scale.suggestedMax, stat.reference.value + pad);
      }
    }
    return scale;
  }

  // ---------- Things drawn on top of the chart ----------

  // The year, large and faint, behind the bubbles.
  const bigYear = {
    id: "bigYear",
    beforeDatasetsDraw(c, args, opts) {
      if (!opts || !opts.text) return;
      const { left, bottom } = c.chartArea;
      const size = Math.max(40, Math.min(96, c.width / 7));
      const ctx = c.ctx;
      ctx.save();
      ctx.fillStyle = Dash.chartTheme().grid;
      ctx.font = "600 " + size + "px " + Dash.chartFont().family;
      ctx.textBaseline = "bottom";
      ctx.fillText(opts.text, left + 12, bottom - 6);
      ctx.restore();
    },
  };

  // Dashed lines for reference values, e.g. "Replacement level 2.1".
  const refLines = {
    id: "refLines",
    beforeDatasetsDraw(c, args, opts) {
      if (!opts) return;
      const t = Dash.chartTheme();
      const ctx = c.ctx;
      const { left, right, top, bottom } = c.chartArea;
      ctx.save();
      ctx.strokeStyle = t.textSecondary;
      ctx.fillStyle = t.textSecondary;
      ctx.lineWidth = 1;
      ctx.font = "12px " + Dash.chartFont().family;
      if (opts.y) {
        const y = c.scales.y.getPixelForValue(opts.y.value);
        if (y >= top && y <= bottom) {
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(left, y);
          ctx.lineTo(right, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.textAlign = "right";
          ctx.textBaseline = "bottom";
          ctx.fillText(opts.y.label || "", right - 4, y - 4);
        }
      }
      if (opts.x) {
        const x = c.scales.x.getPixelForValue(opts.x.value);
        if (x >= left && x <= right) {
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          // Write the label on whichever side of the line has room for it.
          const text = opts.x.label || "";
          const fitsRight = x + 4 + ctx.measureText(text).width <= right;
          ctx.textAlign = fitsRight ? "left" : "right";
          ctx.textBaseline = "top";
          ctx.fillText(text, fitsRight ? x + 4 : x - 4, top + 2);
        }
      }
      ctx.restore();
    },
  };

  // Country names next to the coloured bubbles / trail heads, nudged apart so they don't overlap.
  const nameLabels = {
    id: "nameLabels",
    afterDatasetsDraw(c, args, opts) {
      if (!opts || !opts.enabled) return;
      const t = Dash.chartTheme();
      const ctx = c.ctx;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartFont().family;
      ctx.textBaseline = "middle";
      const items = [];
      c.data.datasets.forEach((ds, i) => {
        if (!ds._label) return;
        const meta = c.getDatasetMeta(i);
        const el = meta.data[ds._labelIndex || 0];
        if (!el || !Number.isFinite(el.x) || !Number.isFinite(el.y)) return;
        const r = (el.options && el.options.radius) || 4;
        if (r < 1) return;
        const w = ctx.measureText(ds._label).width;
        const fitsRight = el.x + r + 6 + w <= c.chartArea.right + (opts.spill || 0);
        items.push({ text: ds._label, x: fitsRight ? el.x + r + 6 : el.x - r - 6 - w, y: el.y, w });
      });
      items.sort((p, q) => p.y - q.y);
      for (let i = 1; i < items.length; i++) {
        for (let j = 0; j < i; j++) {
          const p = items[j];
          const q = items[i];
          if (p.x < q.x + q.w && q.x < p.x + p.w && q.y - p.y < 15) q.y = p.y + 15;
        }
      }
      items.forEach((it) => {
        ctx.lineWidth = 3;
        ctx.strokeStyle = t.surface;
        ctx.strokeText(it.text, it.x, it.y);
        ctx.fillStyle = t.text;
        ctx.fillText(it.text, it.x, it.y);
      });
      ctx.restore();
    },
  };

  // Names and places down both sides of the ranks chart.
  const rankLabels = {
    id: "rankLabels",
    afterDatasetsDraw(c, args, opts) {
      if (!opts || !opts.enabled) return;
      const t = Dash.chartTheme();
      const ctx = c.ctx;
      const family = Dash.chartFont().family;
      const short = (name) => (opts.narrow && name.length > 11 ? name.slice(0, 10) + "…" : name);
      ctx.save();
      ctx.textBaseline = "middle";
      c.data.datasets.forEach((ds, i) => {
        const meta = c.getDatasetMeta(i);
        const [p, q] = meta.data;
        if (!p || !q) return;
        ctx.font = (ds._selected ? "600 " : "400 ") + "12px " + family;
        ctx.fillStyle = ds._selected ? t.text : t.textSecondary;
        ctx.textAlign = "right";
        ctx.fillText(ds.data[0] + ". " + short(ds._name), p.x - 10, p.y);
        ctx.textAlign = "left";
        ctx.fillText(ds.data[1] + ". " + short(ds._name), q.x + 10, q.y);
      });
      const first = c.getDatasetMeta(0).data;
      if (first && first.length === 2) {
        ctx.font = "600 12px " + family;
        ctx.fillStyle = t.textSecondary;
        ctx.textBaseline = "bottom";
        ctx.textAlign = "right";
        ctx.fillText(opts.left, first[0].x + 4, c.chartArea.top - 10);
        ctx.textAlign = "left";
        ctx.fillText(opts.right, first[1].x - 4, c.chartArea.top - 10);
      }
      ctx.restore();
    },
  };

  // ---------- The four kinds ----------

  function bubbleRadius(people, selected, width, sized) {
    if (!sized || people == null) return selected ? 6.5 : 4.5;
    const biggest = 1.45e9; // about India's population; the World is capped at this size
    const rMax = Math.max(14, Math.min(34, width / 24));
    return 3 + (rMax - 3) * Math.sqrt(Math.min(people, biggest) / biggest);
  }

  function buildBubbles(input, t, width) {
    const { a, b, year } = input;
    const sized = Boolean(input.pop);
    const datasets = input.countries.map((c) => {
      const x = near(a.values, c.code, year);
      const y = near(b.values, c.code, year);
      const p = sized ? near(input.pop, c.code, year) : null;
      const on = Boolean(c.color);
      const col = on ? c.color : t.textSecondary;
      const r = x && y ? bubbleRadius(p && p.value, on, width, sized) : 0;
      return {
        _key: c.code,
        _label: on && input.show.labels ? c.name : null,
        _info: { code: c.code, name: c.name, on, x, y, p },
        label: c.name,
        data: x && y ? [{ x: x.value, y: y.value, r }] : [],
        // Coloured on top, then grey, with the biggest grey bubbles at the very back.
        order: on ? 0 : r > 18 ? 2 : 1,
        backgroundColor: on ? alpha(col, 0.78) : alpha(col, 0.22),
        borderColor: on ? t.surface : alpha(col, 0.35),
        borderWidth: on ? 1.5 : 1,
        hoverBackgroundColor: alpha(col, on ? 0.95 : 0.45),
        hoverBorderColor: t.text,
        hoverBorderWidth: 1.5,
      };
    });
    const tooltipLines = (info) => {
      const lines = [
        a.label + ": " + fmt(info.x.value, a.format) + yearNote(info.x, year),
        b.label + ": " + fmt(info.y.value, b.format) + yearNote(info.y, year),
      ];
      if (info.p) lines.push("Population: " + fmt(info.p.value, "count") + yearNote(info.p, year));
      return lines;
    };
    return {
      type: "bubble",
      datasets,
      interaction: { mode: "nearest", intersect: true },
      tooltip: {
        callbacks: {
          title: (items) => (items.length ? items[0].dataset._info.name + " · " + year : ""),
          label: (item) => tooltipLines(item.dataset._info),
          footer: (items) => (items.length && !items[0].dataset._info.on ? "Click to add it to the chart" : ""),
        },
      },
      plugins: { bigYear: { text: String(year) }, nameLabels: { enabled: input.show.labels } },
    };
  }

  function buildTrails(input, t) {
    const { a, b, year, since } = input;
    const first = Math.min(since, year);
    const last = Math.max(input.lastYear, year);
    const years = [];
    for (let y = first; y <= last; y++) years.push(y);
    const head = year - first;
    const datasets = [];

    input.countries.forEach((c) => {
      if (c.color) {
        // One point per year from "since" to the last year. Years after the focus year sit on
        // top of the newest dot, so pressing Play makes the trail grow out of it.
        const found = years.map((y) => {
          const x = near(a.values, c.code, y);
          const v = near(b.values, c.code, y);
          return x && v ? { x: x.value, y: v.value, year: y, xFound: x, yFound: v } : null;
        });
        if (!found.slice(0, head + 1).some(Boolean)) {
          datasets.push({ _key: c.code, data: [], label: c.name });
          return;
        }
        // Fill gaps with the previous point (or the next one at the start).
        let prev = null;
        const points = found.map((p, i) => {
          if (i > head) return null;
          if (p) prev = p;
          return prev;
        });
        const firstKnown = points.find(Boolean);
        for (let i = 0; i <= head; i++) if (!points[i]) points[i] = firstKnown;
        const headPoint = points[head];
        for (let i = head + 1; i < years.length; i++) points[i] = headPoint;
        const data = points.map((p, i) => ({ x: p.x, y: p.y, year: i <= head ? p.year : headPoint.year, _p: p }));
        datasets.push({
          _key: c.code,
          _label: input.show.labels ? c.name : null,
          _labelIndex: head,
          _info: { name: c.name, on: true },
          label: c.name,
          showLine: true,
          data,
          order: 0,
          borderColor: c.color,
          borderWidth: 2,
          tension: 0.25,
          pointRadius: (ctx) => (ctx.dataIndex === head ? 5.5 : ctx.dataIndex === 0 && head > 0 ? 3.5 : 0),
          pointHoverRadius: (ctx) => (ctx.dataIndex <= head ? 5 : 0),
          pointHitRadius: (ctx) => (ctx.dataIndex <= head ? 6 : 0),
          pointBackgroundColor: (ctx) => (ctx.dataIndex === 0 && head > 0 ? t.surface : c.color),
          pointBorderColor: c.color,
          pointBorderWidth: 2,
          pointHoverBorderColor: t.surface,
        });
      } else {
        // Grey "other" countries: just a small dot for the focus year.
        const x = near(a.values, c.code, year);
        const v = near(b.values, c.code, year);
        datasets.push({
          _key: c.code,
          _info: { name: c.name, on: false, code: c.code },
          label: c.name,
          data: x && v ? [{ x: x.value, y: v.value, year, _p: { xFound: x, yFound: v } }] : [],
          order: 1,
          pointRadius: 4,
          pointHoverRadius: 5.5,
          pointBackgroundColor: contextColor(t, 0.3),
          pointBorderColor: contextColor(t, 0.45),
          pointBorderWidth: 1,
        });
      }
    });

    return {
      type: "scatter",
      datasets,
      interaction: { mode: "nearest", intersect: false },
      tooltip: {
        filter: (item) => !item.dataset._info || !item.dataset._info.on || item.dataIndex <= head,
        callbacks: {
          title: (items) => (items.length ? items[0].dataset._info.name + " · " + items[0].raw.year : ""),
          label: (item) => {
            const p = item.raw._p;
            return [
              a.label + ": " + fmt(p.xFound.value, a.format) + yearNote(p.xFound, item.raw.year),
              b.label + ": " + fmt(p.yFound.value, b.format) + yearNote(p.yFound, item.raw.year),
            ];
          },
          footer: (items) => (items.length && !items[0].dataset._info.on ? "Click to add it to the chart" : ""),
        },
      },
      plugins: { bigYear: { text: first + "–" + year }, nameLabels: { enabled: input.show.labels } },
    };
  }

  function buildDumbbell(input, t) {
    const { a, b, year, since } = input;
    const rows = [];
    input.countries.forEach((c) => {
      const one = b.then ? nearAfter(a.values, c.code, since) : near(a.values, c.code, year);
      const two = b.then ? near(a.values, c.code, year) : near(b.values, c.code, year);
      if (!one || !two || (b.then && one.year >= two.year)) return;
      rows.push({ c, one, two });
    });
    rows.sort((p, q) => q.two.value - p.two.value);

    const colorOf = (row, a1) => (row.c.color ? alpha(row.c.color, a1) : contextColor(t, a1 * 0.6));
    const oneLabel = b.then ? a.shortLabel + " in " : a.label;
    const twoLabel = b.then ? a.shortLabel + " in " : b.label;
    const datasets = [
      {
        _key: "gap",
        type: "bar",
        data: rows.map((r) => [r.one.value, r.two.value]),
        backgroundColor: rows.map((r) => colorOf(r, r.c.color ? 0.45 : 0.5)),
        barThickness: 3,
        borderRadius: 2,
        borderSkipped: false,
        order: 3,
      },
      {
        _key: "one",
        type: "line",
        showLine: false,
        label: oneLabel,
        data: rows.map((r) => r.one.value),
        pointRadius: 5,
        pointHoverRadius: 6,
        pointBorderWidth: 2,
        pointBackgroundColor: t.surface,
        pointBorderColor: rows.map((r) => colorOf(r, 1)),
        pointHoverBackgroundColor: t.surface,
        pointHoverBorderColor: rows.map((r) => colorOf(r, 1)),
        order: 2,
      },
      {
        _key: "two",
        type: "line",
        showLine: false,
        label: twoLabel,
        data: rows.map((r) => r.two.value),
        pointRadius: 5.5,
        pointHoverRadius: 6.5,
        pointBorderWidth: 1.5,
        pointBackgroundColor: rows.map((r) => colorOf(r, 1)),
        pointBorderColor: t.surface,
        pointHoverBackgroundColor: rows.map((r) => colorOf(r, 1)),
        pointHoverBorderColor: t.surface,
        order: 1,
      },
    ];

    return {
      type: "bar",
      rows,
      labels: rows.map((r) => r.c.name),
      datasets,
      indexAxis: "y",
      interaction: { mode: "index", axis: "y", intersect: false },
      tooltip: {
        filter: (item) => item.datasetIndex > 0,
        // A rise since the earlier year is written in green, a fall in red.
        footerColor: (ctx) => {
          const items = ctx.tooltip && ctx.tooltip.dataPoints;
          const r = b.then && items && items.length ? rows[items[0].dataIndex] : null;
          const change = r ? Dash.formatChange(r.one.value, r.two.value, a.format) : null;
          if (change && change.direction === "up") return Dash.cssColor("--up");
          if (change && change.direction === "down") return Dash.cssColor("--down");
          return t.textSecondary;
        },
        callbacks: {
          title: (items) => (items.length ? rows[items[0].dataIndex].c.name : ""),
          label: (item) => {
            const r = rows[item.dataIndex];
            if (b.then) {
              const f = item.datasetIndex === 1 ? r.one : r.two;
              return " " + a.shortLabel + " in " + f.year + ": " + fmt(f.value, a.format);
            }
            const f = item.datasetIndex === 1 ? r.one : r.two;
            const stat = item.datasetIndex === 1 ? a : b;
            return " " + stat.label + ": " + fmt(f.value, stat.format) + yearNote(f, year);
          },
          footer: (items) => {
            if (!items.length) return "";
            const r = rows[items[0].dataIndex];
            if (b.then) {
              const change = Dash.formatChange(r.one.value, r.two.value, a.format);
              if (!change) return "";
              const word = change.direction === "up" ? "Up " : change.direction === "down" ? "Down " : "Unchanged ";
              return word + (change.direction === "flat" ? "" : change.text) + " since " + r.one.year;
            }
            const diff = r.two.value - r.one.value;
            const ratio = r.one.value > 0 && r.two.value > 0 ? " (" + (r.two.value / r.one.value).toFixed(2) + "×)" : "";
            return "Difference: " + fmt(Math.abs(diff), b.format) + ratio;
          },
        },
      },
      onPickRow: (index) => rows[index] && !rows[index].c.color && rows[index].c.code,
    };
  }

  function buildRanks(input, t, width) {
    const { a, b, year } = input;
    const pool = [];
    input.countries.forEach((c) => {
      const x = near(a.values, c.code, year);
      const y = near(b.values, c.code, year);
      if (x && y) pool.push({ c, x, y });
    });
    const rankBy = (key) => {
      const sorted = pool.slice().sort((p, q) => q[key].value - p[key].value || p.c.name.localeCompare(q.c.name));
      const ranks = new Map();
      sorted.forEach((item, i) => ranks.set(item.c.code, i + 1));
      return ranks;
    };
    const left = rankBy("x");
    const right = rankBy("y");
    const datasets = pool.map((item) => {
      const on = Boolean(item.c.color);
      const col = on ? item.c.color : contextColor(t, 0.45);
      return {
        _key: item.c.code,
        _name: item.c.name,
        _selected: on,
        _info: item,
        label: item.c.name,
        data: [left.get(item.c.code), right.get(item.c.code)],
        borderColor: col,
        backgroundColor: col,
        borderWidth: on ? 2.5 : 1,
        pointRadius: on ? 4 : 2.5,
        pointHoverRadius: on ? 5.5 : 4,
        pointHitRadius: 8,
        pointBorderColor: col,
        pointBackgroundColor: col,
        order: on ? 0 : 1,
      };
    });
    const narrow = width < 480;
    const longest = pool.reduce((m, item) => Math.max(m, Math.min(narrow ? 11 : 99, item.c.name.length)), 4);
    const side = Math.min(narrow ? 110 : 170, 30 + longest * 6.8);
    return {
      type: "line",
      labels: [a.shortLabel, b.shortLabel],
      datasets,
      count: pool.length,
      padding: { left: side, right: side, top: 30, bottom: 6 },
      interaction: { mode: "nearest", intersect: true },
      tooltip: {
        callbacks: {
          title: (items) => (items.length ? items[0].dataset._name : ""),
          label: (item) => {
            const info = item.dataset._info;
            const stat = item.dataIndex === 0 ? a : b;
            const found = item.dataIndex === 0 ? info.x : info.y;
            return (
              " " + stat.shortLabel + ": " + item.raw + " of " + pool.length + " (" + fmt(found.value, stat.format) + yearNote(found, year) + ")"
            );
          },
          footer: (items) => (items.length && !items[0].dataset._selected ? "Click to add it to the chart" : ""),
        },
      },
      plugins: { rankLabels: { enabled: true, left: a.shortLabel, right: b.shortLabel, narrow } },
    };
  }

  // ---------- Drawing ----------

  /*
   * Draws (or updates) the chart. Returns { rows } — how many rows a dumbbell or
   * ranks chart has, so the page can make the chart taller when it needs to.
   */
  Dash.drawCompareChart = function (canvas, input, options) {
    const opts = options || {};
    const t = Dash.chartTheme();
    const width = canvas.parentElement ? canvas.parentElement.clientWidth : 800;
    const animate = !opts.instant && !Dash.motion.reduced();
    const kind = input.kind;

    let spec;
    if (kind === "bubbles") spec = buildBubbles(input, t, width);
    else if (kind === "trails") spec = buildTrails(input, t);
    else if (kind === "dumbbell") spec = buildDumbbell(input, t);
    else spec = buildRanks(input, t, width);

    let scales;
    if (kind === "bubbles" || kind === "trails") {
      const show = Object.assign({ autoLog: true }, input.show);
      scales = {
        x: axis(input.a, allValues(input.a, input.countries, input.since), show, t, "bottom"),
        y: axis(input.b, allValues(input.b, input.countries, input.since), show, t, "left"),
      };
    } else if (kind === "dumbbell") {
      const values = spec.rows.flatMap((r) => [r.one.value, r.two.value]);
      const stat = { label: input.a.unit, format: input.a.format };
      const x = axis(stat, values, input.show, t, "bottom");
      if (input.show.zero && x.type === "linear") x.suggestedMin = Math.min(0, x.suggestedMin);
      x.title.display = false;
      scales = {
        x,
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            autoSkip: false,
            color: (ctx) => (spec.rows[ctx.index] && spec.rows[ctx.index].c.color ? t.text : t.textSecondary),
            font: (ctx) => Object.assign({}, Dash.chartFont(), {
              weight: spec.rows[ctx.index] && spec.rows[ctx.index].c.color ? "600" : "400",
            }),
          },
        },
      };
    } else {
      scales = {
        x: { display: false, offset: false },
        y: { display: false, reverse: true, min: 0.5, max: Math.max(1, spec.count) + 0.5 },
      };
    }

    const refs = {};
    if (input.show.ref && (kind === "bubbles" || kind === "trails")) {
      if (input.b.reference) refs.y = input.b.reference;
      if (input.a.reference) refs.x = input.a.reference;
    }

    const pickFrom = (elements) => {
      if (!elements.length) return null;
      const el = elements[0];
      if (kind === "dumbbell") return spec.onPickRow(el.index);
      const ds = chart.data.datasets[el.datasetIndex];
      if (kind === "ranks") return ds._selected ? null : ds._key;
      return ds._info && !ds._info.on ? ds._key : null;
    };

    const chartOptions = {
      maintainAspectRatio: false,
      indexAxis: spec.indexAxis || "x",
      animation: animate
        ? { duration: opts.duration || Dash.motion.DURATION, easing: opts.linear ? "linear" : "easeOutQuart" }
        : false,
      layout: { padding: spec.padding || { right: 12, top: 8 } },
      interaction: spec.interaction,
      scales,
      onHover: (event, elements) => {
        if (event.native && event.native.target) event.native.target.style.cursor = pickFrom(elements) ? "pointer" : "default";
      },
      onClick: (event, elements) => {
        const code = pickFrom(elements);
        if (code && input.onPick) input.onPick(code);
      },
      plugins: Object.assign(
        {
          legend: { display: false },
          refLines: refs,
          bigYear: {},
          nameLabels: { enabled: false },
          rankLabels: { enabled: false },
          tooltip: Object.assign(Dash.chartTooltipStyle(t), { footerColor: t.textSecondary }, spec.tooltip, { footerFont: { weight: "400" } }),
        },
        spec.plugins || {}
      ),
    };

    if (!chart || chartKind !== kind) {
      if (chart) chart.destroy();
      chartKind = kind;
      chart = new Chart(canvas, {
        type: spec.type,
        data: { labels: spec.labels, datasets: spec.datasets },
        options: chartOptions,
        plugins: [refLines, bigYear, nameLabels, rankLabels],
      });
    } else {
      // Keep the same dataset object per country, so its bubble or line glides to the new place.
      const keep = new Map(chart.data.datasets.map((d) => [d._key, d]));
      chart.data.labels = spec.labels;
      chart.data.datasets = spec.datasets.map((fresh) => {
        const old = keep.get(fresh._key);
        if (!old) return fresh;
        Object.keys(old).forEach((k) => {
          if (!(k in fresh)) delete old[k];
        });
        return Object.assign(old, fresh);
      });
      chart.options = chartOptions;
      // Without animation, first stop any glide still running (e.g. from Play), or it
      // would carry on towards the old place after this update.
      if (!animate) chart.stop();
      chart.update(animate ? undefined : "none");
    }
    return { rows: spec.rows ? spec.rows.length : spec.count || 0 };
  };

  // Frees the chart when you go back to the line chart.
  Dash.clearCompareChart = function () {
    if (chart) chart.destroy();
    chart = null;
    chartKind = null;
  };
})();
