/*
 * intl-housing.js — the "International Housing (midlertidig)" page: real
 * house prices in nine countries, how many homes six Western countries built
 * each year, how the financial crisis crashed house building, and how net
 * migration compares.
 *
 * Erik asked for this in December 2026, starting from a chart of Spain's
 * completed homes (Iñaki Fuentes). "Midlertidig" (temporary): a first
 * version to build on. One page to scroll, like Subcontinent immigration:
 *
 *   Real house prices     nine countries, quarterly, first quarter shown =
 *                         100; starts in 2015 or 2000 (Erik, 21 Dec 2026)
 *   Homes and migration   one country: homes completed (bars) with net
 *                         migration (line) on the same scale
 *   The crash             homes completed in every country, 2007 = 100
 *   People per new home   net migration per home completed, by period
 *
 * The numbers are in js/data/intl-housing.js (made by
 * tools/build-intl-housing.py; sources in tools/data/intl-housing/SOURCES.md).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.INTL_HOUSING_DATA;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const signed = (n) => (n < 0 ? "−" : "") + num(Math.abs(n));
  // 1,234,567 -> "1.23 million"; 641,419 -> "641,000".
  const big = (n) => (Math.abs(n) >= 1e6 ? num(n / 1e6, 2) + " million" : signed(Math.round(n / 1000) * 1000));

  const COLOURS = { ESP: "--series-7", CAN: "--c4", GBR: "--series-8", DNK: "--c5", USA: "--series-12", SWE: "--c2", NOR: "--series-9", FIN: "--series-11", ISL: "--c1" };
  const LAST_FULL = 2025;

  const years = () => D().years;
  const country = (code) => D().countries.find((c) => c.code === code);
  const at = (c, key, y) => c[key][years().indexOf(y)];
  const hasHomes = (c) => c.homes.some((v) => v != null);

  function palette() {
    const t = Dash.chartTheme();
    const col = {};
    Object.keys(COLOURS).forEach((k) => (col[k] = color(COLOURS[k])));
    return { ...t, col, muted: t.textSecondary };
  }

  /* ---------- The page's state (kept while the page is open) ---------- */

  const state = {
    country: "ESP",
    per: "number", // "number" or "per1000" (per 1,000 residents)
    from: "1990",
    pricesFrom: "2015", // the house price chart's first year, "2015" or "2000"
  };

  /* ---------- Chart.js add-ons ---------- */

  // A shaded band between two categories with a label: { from, to, text, color }.
  const band = {
    id: "ihBand",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      o.items.forEach((b) => {
        // The x axis is a category axis of years: find each year's place.
        const labels = chart.data.labels;
        const i0 = labels.indexOf(b.from);
        const i1 = labels.indexOf(b.to);
        if (i0 < 0 || i1 < 0) return;
        const x0 = scales.x.getPixelForValue(i0);
        const x1 = scales.x.getPixelForValue(i1);
        const half = (scales.x.getPixelForValue(i0 + 1) - x0) / 2 || 0;
        ctx.fillStyle = b.fill;
        ctx.fillRect(x0 - half, a.top, x1 - x0 + 2 * half, a.bottom - a.top);
        ctx.fillStyle = b.color;
        ctx.font = "500 12px " + Dash.chartFont().family;
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        ctx.fillText(b.text, x0 - half + 6, a.top + 4);
      });
      ctx.restore();
    },
  };

  // Each line's name and newest value to the right of its end, like the chart
  // Erik shared. Labels that would overlap are spread out evenly.
  const endLabels = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.enabled) return;
      const { ctx, chartArea: a } = chart;
      const GAP = 19;
      const labels = chart.data.datasets
        .map((ds, i) => {
          let k = ds.data.length - 1;
          while (k >= 0 && ds.data[k] == null) k--;
          const pt = k < 0 ? null : chart.getDatasetMeta(i).data[k];
          return pt && chart.isDatasetVisible(i) ? { name: ds.label, value: num(ds.data[k], 1), color: ds.borderColor, y: pt.y } : null;
        })
        .filter(Boolean)
        .sort((l1, l2) => l1.y - l2.y);
      // Push down where too close, then back up from the bottom edge.
      labels.forEach((l, i) => i && (l.y = Math.max(l.y, labels[i - 1].y + GAP)));
      for (let i = labels.length - 1, low = a.bottom - 4; i >= 0; i--, low -= GAP) labels[i].y = Math.min(labels[i].y, i === labels.length - 1 ? low : labels[i + 1].y - GAP);
      ctx.save();
      ctx.textBaseline = "middle";
      labels.forEach((l) => {
        ctx.fillStyle = l.color;
        ctx.textAlign = "left";
        ctx.font = "600 13px " + Dash.chartFont().family;
        ctx.fillText(l.name, a.right + 12, l.y);
        ctx.textAlign = "right";
        ctx.font = "600 13px " + Dash.chartNumberFont().family;
        ctx.fillText(l.value, chart.width - 6, l.y);
      });
      ctx.restore();
    },
  };

  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([band, endLabels]);
    return new window.Chart(canvas, cfg);
  }

  function base(p, animate) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 600, easing: "easeOutQuart" } : false,
      layout: { padding: { right: 24, top: 8 } },
      plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p) } },
    };
  }
  const ticks = (p, extra) => ({ color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8, ...(extra || {}) });
  const axisTitle = (p, text) => ({ display: true, text, color: p.textSecondary, font: Dash.chartFont() });
  const crisisBand = (p) => ({ from: 2008, to: 2012, text: "Financial crisis and after", fill: Dash.withAlpha(p.textSecondary, 0.08), color: p.textSecondary });

  /* ---------- 1. Real house prices, nine countries ---------- */

  const prices = () => D().prices; // { quarters: ["2000 Q1", ...], countries: [{ code, name, values }] }
  const lastOf = (xs) => xs.reduce((k, v, i) => (v == null ? k : i), -1);

  // Every country from the chosen year on, its first quarter = 100.
  function priceLines() {
    const start = prices().quarters.indexOf(state.pricesFrom + " Q1");
    return {
      quarters: prices().quarters.slice(start),
      countries: prices().countries.map((c) => {
        const vals = c.values.slice(start).map((v) => (v == null ? null : (v / c.values[start]) * 100));
        const k = lastOf(vals);
        return { ...c, vals, last: vals[k], lastQuarter: prices().quarters[start + k] };
      }),
    };
  }
  const newestQuarter = () => prices().quarters[Math.max(...prices().countries.map((c) => lastOf(c.values)))];
  const qText = (q) => q.slice(5) + " " + q.slice(0, 4); // "2015 Q1" -> "Q1 2015"

  function pricesChart(p, animate) {
    const { quarters, countries } = priceLines();
    const dots = quarters.length < 60;
    const o = base(p, animate);
    o.layout.padding = { right: 166, top: 8 };
    o.interaction = { mode: "index", intersect: false };
    o.plugins.endLabels = { enabled: true };
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      itemSort: (a, b) => b.parsed.y - a.parsed.y,
      callbacks: { title: (items) => (items.length ? qText(items[0].label) : ""), label: (x) => (x.parsed.y == null ? null : " " + x.dataset.label + ": " + num(x.parsed.y, 1)) },
    };
    o.scales = {
      x: {
        grid: { display: false },
        border: { color: p.grid },
        // One label a year, under its first quarter.
        ticks: ticks(p, { maxRotation: 0, autoSkip: false, callback: (v, i) => (quarters[i].endsWith("Q1") && (dots || Number(quarters[i].slice(0, 4)) % 2 === 0) ? quarters[i].slice(0, 4) : null) }),
      },
      y: {
        grid: { color: (c) => (c.tick && c.tick.value === 100 ? p.textSecondary : p.grid), drawTicks: false },
        border: { display: false },
        ticks: ticks(p, { stepSize: dots ? 10 : 25 }),
        title: axisTitle(p, "Real house prices, Q1 " + state.pricesFrom + " = 100"),
      },
    };
    return {
      type: "line",
      data: {
        labels: quarters,
        datasets: countries.map((c) => ({
          label: c.name,
          data: c.vals,
          borderColor: p.col[c.code],
          backgroundColor: p.col[c.code],
          borderWidth: 2.5,
          pointRadius: dots ? 2.5 : 0,
          pointHoverRadius: 4,
          tension: 0,
        })),
      },
      options: o,
    };
  }

  function pricesKpis() {
    const list = priceLines().countries.slice().sort((a, b) => b.last - a.last);
    const pct = (c) => (c.last < 100 ? "−" : "+") + num(Math.abs(c.last - 100)) + "%";
    const when = (c) => "Q1 " + state.pricesFrom + " to " + qText(c.lastQuarter) + ", after inflation";
    const pick = [["Biggest rise", list[0]], ["Denmark", list.find((c) => c.code === "DNK")], ["Lowest", list[list.length - 1]]];
    return pick.map(([label, c]) => ({ label: label === "Denmark" ? label : label + ": " + c.name, value: pct(c), meta: when(c) }));
  }

  /* ---------- 2. Homes and migration, one country ---------- */

  const shownYears = () => years().filter((y) => y >= Number(state.from));
  const scale = (c, y, v) => (v == null ? null : state.per === "per1000" ? Math.round((v / at(c, "population", y)) * 10000) / 10 : v);
  const fmt = (v) => (state.per === "per1000" ? num(v, 1) : signed(v));

  const FLAG_TEXT = {
    read: "read from the chart Erik shared (about ±1,000)",
    est: "estimate: 2026 so far plus the rest of the year as in 2025",
    proj: "Census Bureau projection, July 2025 to June 2026",
    june: "year to June 2026 (the newest figure)",
    un: "UN estimate (the national series starts later)",
  };

  function homesChart(p, animate) {
    const c = country(state.country);
    const ys = shownYears();
    const homes = ys.map((y) => scale(c, y, at(c, "homes", y)));
    const mig = ys.map((y) => scale(c, y, at(c, "migration", y)));
    const hf = ys.map((y) => at(c, "homesFlag", y));
    const mf = ys.map((y) => at(c, "migFlag", y));
    const barCol = p.col[c.code];
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      callbacks: {
        label: (x) => {
          if (x.parsed.y == null) return null;
          const flag = x.datasetIndex === 0 ? hf[x.dataIndex] : mf[x.dataIndex];
          return " " + x.dataset.label + ": " + fmt(x.parsed.y) + (flag ? " (" + FLAG_TEXT[flag] + ")" : "");
        },
        footer: (items) => {
          const i = items.length ? items[0].dataIndex : -1;
          if (i < 0 || !homes[i] || mig[i] == null) return "";
          return "Net migrants per home completed: " + num(mig[i] / homes[i], 1);
        },
      },
    };
    o.plugins.ihBand = { items: [crisisBand(p)] };
    o.scales = {
      x: { grid: { display: false }, border: { color: p.grid }, ticks: ticks(p, { maxRotation: 0, autoSkip: true, autoSkipPadding: 14 }) },
      y: {
        grid: { color: p.grid, drawTicks: false },
        border: { display: false },
        ticks: ticks(p, { callback: (v) => (state.per === "per1000" ? num(v, 0) : Math.abs(v) >= 1e6 ? num(v / 1e6, 1) + "M" : Math.abs(v) >= 1000 ? num(v / 1000) + "k" : num(v)) }),
        title: axisTitle(p, state.per === "per1000" ? "Per 1,000 residents, per year" : "Homes or people, per year"),
      },
    };
    const solid = (i) => mf[i] !== "un";
    return {
      type: "bar",
      data: {
        labels: ys,
        datasets: [
          {
            type: "bar",
            label: "Homes completed",
            data: homes,
            backgroundColor: hf.map((f) => (f === "est" ? Dash.withAlpha(barCol, 0.35) : barCol)),
            borderColor: hf.map((f) => (f === "est" ? barCol : "transparent")),
            borderWidth: hf.map((f) => (f === "est" ? 1.5 : 0)),
            borderDash: [4, 3],
            barPercentage: 0.85,
            categoryPercentage: 0.9,
            order: 2,
          },
          {
            type: "line",
            label: "Net migration",
            data: mig,
            borderColor: p.text,
            backgroundColor: p.text,
            borderWidth: 2.5,
            pointRadius: mf.map((f) => (f === "est" || f === "proj" || f === "june" ? 4 : 0)),
            pointBackgroundColor: mf.map((f) => (f === "est" || f === "proj" || f === "june" ? p.bg || "#fff" : p.text)),
            pointHoverRadius: 4,
            cubicInterpolationMode: "monotone",
            segment: {
              borderDash: (s) => (!solid(s.p0DataIndex) || ["est", "proj", "june"].includes(mf[s.p1DataIndex]) ? [5, 4] : undefined),
              borderColor: (s) => (!solid(s.p0DataIndex) ? Dash.withAlpha(p.text, 0.55) : undefined),
            },
            order: 1,
          },
        ],
      },
      options: o,
    };
  }

  // The year with the most homes in 2000-2009 and the fewest after it.
  function peakAndLow(c) {
    const ys = years().filter((y) => y <= LAST_FULL);
    const val = (y) => at(c, "homes", y);
    const peak = ys.filter((y) => y >= 2000 && y <= 2009 && val(y) != null).sort((a, b) => val(b) - val(a))[0];
    const low = ys.filter((y) => y > peak && val(y) != null).sort((a, b) => val(a) - val(b))[0];
    return { peak, low };
  }

  function homesKpis() {
    const c = country(state.country);
    const migSum = (a, b) => sum(years().filter((y) => y >= a && y <= b).map((y) => at(c, "migration", y) || 0));
    const homeSum = (a, b) => sum(years().filter((y) => y >= a && y <= b).map((y) => at(c, "homes", y) || 0));
    const k = [];
    if (hasHomes(c)) {
      const { peak, low } = peakAndLow(c);
      const drop = (1 - at(c, "homes", low) / at(c, "homes", peak)) * 100;
      k.push({ label: "Most homes, 2000s", value: num(at(c, "homes", peak)), meta: "completed in " + peak + (at(c, "homesFlag", peak) === "read" ? " (read from the chart)" : "") });
      k.push({ label: "The low after the crash", value: "−" + num(drop) + "%", meta: num(at(c, "homes", low)) + " homes in " + low + ", against the " + peak + " peak" });
      k.push({ label: "Homes completed, 2016–2025", value: big(homeSum(2016, 2025)), meta: "against " + big(homeSum(2006, 2015)) + " in 2006–2015" });
    } else {
      k.push({ label: "Homes completed", value: "Not added yet", meta: "the UK's figures are only published as a spreadsheet that couldn't be read for this version" });
    }
    k.push({ label: "Net migration, 2016–2025", value: big(migSum(2016, 2025)), meta: "people, against " + big(migSum(2006, 2015)) + " in 2006–2015" });
    return k;
  }

  /* ---------- 3. The crash: every country, 2007 = 100 ---------- */

  const WITH_HOMES = () => D().countries.filter(hasHomes);

  function crashChart(p, animate) {
    const ys = years().filter((y) => y >= 1995);
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      itemSort: (a, b) => b.parsed.y - a.parsed.y,
      callbacks: { label: (x) => " " + x.dataset.label + ": " + num(x.parsed.y) + (x.label === "2026" ? " (estimate)" : "") },
    };
    o.plugins.ihBand = { items: [crisisBand(p)] };
    o.scales = {
      x: { grid: { display: false }, border: { color: p.grid }, ticks: ticks(p, { maxRotation: 0, autoSkip: true, autoSkipPadding: 14 }) },
      y: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p), title: axisTitle(p, "Homes completed, 2007 = 100") },
    };
    return {
      type: "line",
      data: {
        labels: ys,
        datasets: WITH_HOMES().map((c) => {
          const b = at(c, "homes", 2007);
          return {
            label: c.name,
            data: ys.map((y) => (at(c, "homes", y) == null ? null : Math.round((at(c, "homes", y) / b) * 100))),
            borderColor: p.col[c.code],
            backgroundColor: p.col[c.code],
            borderWidth: c.code === state.country ? 3.5 : 2.25,
            pointRadius: 0,
            pointHoverRadius: 4,
            cubicInterpolationMode: "monotone",
            segment: { borderDash: (s) => (ys[s.p1DataIndex] === 2026 ? [5, 4] : undefined) },
          };
        }),
      },
      options: o,
    };
  }

  function crashKpis() {
    return WITH_HOMES().map((c) => {
      const { peak, low } = peakAndLow(c);
      const drop = (1 - at(c, "homes", low) / at(c, "homes", peak)) * 100;
      const back = (at(c, "homes", LAST_FULL) / at(c, "homes", peak)) * 100;
      return { label: c.name, value: "−" + num(drop) + "%", meta: peak + " to " + low + "; in " + LAST_FULL + " at " + num(back) + "% of the " + peak + " level" };
    });
  }

  /* ---------- 4. People per new home ---------- */

  const PERIODS = [
    { id: "boom", from: 2000, to: 2007, name: "2000–2007" },
    { id: "bust", from: 2008, to: 2015, name: "2008–2015" },
    { id: "now", from: 2016, to: 2025, name: "2016–2025" },
  ];
  const PERIOD_ALPHA = { boom: 0.35, bust: 0.6, now: 1 };

  function ratio(c, per) {
    const ys = years().filter((y) => y >= per.from && y <= per.to);
    return sum(ys.map((y) => at(c, "migration", y))) / sum(ys.map((y) => at(c, "homes", y)));
  }

  function ratioChart(p, animate) {
    const list = WITH_HOMES();
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (x) => " " + x.dataset.label + ": " + num(x.parsed.y, 2) + " net migrants per home" } };
    o.scales = {
      x: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
      y: { grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => num(v, 1) }), title: axisTitle(p, "Net migrants per home completed") },
    };
    return {
      type: "bar",
      data: {
        labels: list.map((c) => c.name),
        datasets: PERIODS.map((per) => ({
          label: per.name,
          data: list.map((c) => Math.round(ratio(c, per) * 100) / 100),
          backgroundColor: list.map((c) => Dash.withAlpha(p.col[c.code], PERIOD_ALPHA[per.id])),
          borderWidth: 0,
          borderRadius: 2,
          barPercentage: 0.85,
          categoryPercentage: 0.75,
        })),
      },
      options: o,
    };
  }

  /* ---------- Cards and parts ---------- */

  const read = '<span class="sg-badge is-read" title="Some years are read from a chart or estimated; see the note">Partly read off and estimated</span>';
  const exact = '<span class="sg-badge is-exact" title="Copied from the sources\' own numbers">Exact numbers</span>';
  const joinedBadge = '<span class="sg-badge is-read" title="Before 2005, six countries follow the OECD index, joined to Eurostat\'s">Joined from two sources</span>';
  const src = (badge, text) => '<p class="sg-source">' + badge + "<span>" + text + "</span></p>";

  const HOMES_SRC = {
    ESP: "Spain's Ministry of Transport, homes in final-works certificates (the statistic in Erik's chart by Iñaki Fuentes; years not labelled there read from its bars; 2023 to 2026 from Banco de España table 23.8)",
    CAN: "CMHC Starts and Completions Survey, centres of 10,000 people and over (about 9 in 10 new homes; the all-areas count stops in 2022)",
    GBR: "not added yet",
    DNK: "Statistics Denmark, BYGV05A and BYGV90",
    USA: "US Census Bureau, New Residential Construction (via FRED)",
    SWE: "Statistics Sweden, completed dwellings in new buildings",
  };
  const MIG_SRC = {
    ESP: "INE (2016–2025), UN estimates before 2016",
    CAN: "Statistics Canada table 17-10-0040 (immigrants − emigrants + change in temporary residents)",
    GBR: "ONS long-term international migration, years to December (2012–2025), UN estimates before 2012",
    DNK: "Statistics Denmark, INDVAN − UDVAN",
    USA: "US Census Bureau, years from July to June (2011–2026; 2026 a projection), UN estimates before 2011",
    SWE: "Statistics Sweden, immigrations − emigrations",
  };

  const PRICES_SRC = () =>
    "<b>Source:</b> Iceland, Denmark, Norway, Sweden, Finland and Spain: Eurostat (tipsho30; Norway and Iceland calculated from Eurostat house prices and private consumption prices)" +
    (state.pricesFrom < "2006" ? ", and before 2005 (Spain: before late 2005) the OECD's real house price index joined on" : "") +
    "; UK, US and Canada: OECD real house price index, seasonally adjusted. All are house prices divided by the price of what households buy. <b>Period:</b> Q1 " + state.pricesFrom + " to " + qText(newestQuarter()) + ".";

  const CARDS = {
    prices: {
      title: () => "Real house prices in nine countries",
      sub: () => "Quarterly, Q1 " + state.pricesFrom + " to " + qText(newestQuarter()) + ". Q1 " + state.pricesFrom + " = 100. Real means after inflation: above 100, homes have become dearer than other things.",
      height: 600,
      chart: pricesChart,
      controls: () => segmented("pricesFrom", "Start in", [["2000", "2000"], ["2015", "2015"]], state.pricesFrom),
      legend: (p) => prices().countries.map((c) => lineKey(c.name, p.col[c.code])),
      source: () => src(state.pricesFrom < "2006" ? joinedBadge : exact, PRICES_SRC()),
    },
    homes: {
      title: () => country(state.country).name + ": homes built and net migration",
      sub: () =>
        "Bars: homes completed each year. Line: net migration (people moving in minus people moving out). " +
        (state.per === "per1000" ? "Both per 1,000 residents." : "Both on the same scale, so you can see how many newcomers there were for each new home.") +
        " 2026 is an estimate (hollow).",
      height: 460,
      chart: homesChart,
      controls: () =>
        segmented("country", "Country", D().countries.map((c) => [c.code, c.name]), state.country) +
        segmented("per", "Show", [["number", "Number"], ["per1000", "Per 1,000 residents"]], state.per) +
        segmented("from", "From", [["1990", "1990"], ["2000", "2000"], ["2010", "2010"]], state.from),
      legend: (p) => {
        const c = country(state.country);
        const keys = [];
        if (hasHomes(c)) keys.push(boxKey("Homes completed", p.col[c.code]));
        keys.push(lineKey("Net migration", p.text));
        if (c.migFlag.includes("un")) keys.push(lineKey("Net migration, UN estimate", Dash.withAlpha(p.text, 0.55), true));
        return keys;
      },
      source: () => {
        const c = country(state.country);
        return src(
          c.code === "ESP" || c.code === "GBR" || c.code === "USA" ? read : exact,
          "<b>Source:</b> homes: " + esc(HOMES_SRC[c.code]) + "; net migration: " + esc(MIG_SRC[c.code]) + ". <b>Period:</b> 1990 to 2026. " +
            (c.migFlag.includes("un") ? "UN estimates: World Population Prospects 2024 (via the World Bank). " : "") + "2026: the months published so far plus the rest of the year as in 2025" +
            (c.code === "USA" ? " (migration: the Census Bureau's own projection)" : c.code === "GBR" ? " (migration: the year to June 2026)" : c.code === "ESP" ? " (migration: 2025 scaled by population growth in the first half of 2026)" : "") +
            ". Per 1,000 residents uses the World Bank's population.",
        );
      },
    },
    crash: {
      title: () => "How the financial crisis crashed house building",
      sub: () => "Homes completed each year, 2007 = 100. The country picked above is drawn thicker. 2026 is an estimate (dashed). The UK is not in yet.",
      height: 420,
      chart: crashChart,
      legend: (p) => WITH_HOMES().map((c) => lineKey(c.name, p.col[c.code])),
      source: () => src(read, "<b>Source:</b> as above, for each country. <b>Period:</b> 1995 to 2026. Spain's years before 2016 are partly read from the chart Erik shared."),
    },
    ratio: {
      title: () => "Newcomers for each new home",
      sub: () => "Net migration divided by homes completed, added up over each period. Above about 2 (the size of an average household) means migration alone needed more homes than were built.",
      height: 380,
      chart: ratioChart,
      legend: (p) => PERIODS.map((per) => boxKey(per.name, Dash.withAlpha(p.text, PERIOD_ALPHA[per.id]))),
      source: () => src(read, "<b>Source:</b> as above. <b>Period:</b> 2000 to 2025. Not everyone needs a new home (some move in with others, some homes stand empty), and the people already living in the country need homes too, so this is a rough yardstick."),
    },
  };

  const PARTS = [
    {
      id: "prices",
      name: "Real house prices",
      intro: () => {
        const list = priceLines().countries.slice().sort((a, b) => b.last - a.last);
        const say = (c) => c.name.replace("United", "the United") + " (" + num(c.last) + ")";
        const below = list.filter((c) => c.last < 100);
        return `Since the start of ${state.pricesFrom}, house prices after inflation have risen most in <b>${esc(say(list[0]))}</b>, <b>${esc(say(list[1]))}</b> and <b>${esc(say(list[2]))}</b>, where ${state.pricesFrom} is 100.
        ${below.length ? "Homes are cheaper than back then in <b>" + esc(below.map(say).join(" and ")) + "</b>." : "In no country are homes cheaper than back then; the smallest rise is in <b>" + esc(say(list[list.length - 1])) + "</b>."}`;
      },
      kpis: pricesKpis,
      cards: ["prices"],
    },
    {
      id: "homes",
      name: "Homes and migration",
      intro: () => {
        const es = country("ESP");
        return `Spain completed <b>${num(at(es, "homes", 2007))}</b> homes in 2007 and only <b>${num(at(es, "homes", 2016))}</b> in 2016. Ten years after the crash it still builds a fraction of what it did,
        while net migration is back at more than <b>600,000</b> people a year. Pick a country to compare.`;
      },
      kpis: homesKpis,
      cards: ["homes"],
    },
    {
      id: "crash",
      name: "The crash",
      intro: () => {
        const falls = WITH_HOMES()
          .map((c) => {
            const { peak, low } = peakAndLow(c);
            return { name: c.name, drop: (1 - at(c, "homes", low) / at(c, "homes", peak)) * 100 };
          })
          .sort((a, b) => b.drop - a.drop);
        const list = falls.map((f) => f.name.replace("United States", "the US") + " " + num(f.drop) + "%").join(", ");
        return `From each country's top year in the 2000s to its lowest year after it, house building fell by: <b>${esc(list)}</b>.
        Spain's crash was by far the deepest. Canada barely dipped. Sweden had its own crash in the early 1990s, so its 2007 level was already low.`;
      },
      kpis: crashKpis,
      cards: ["crash"],
    },
    {
      id: "ratio",
      name: "Newcomers per new home",
      intro: () => {
        const es = country("ESP");
        const r = (c, i) => num(ratio(c, PERIODS[i]), 1);
        return `Before the crash, Spain had about <b>${r(es, 0)}</b> net migrants for every home it completed. Since 2016 it has had <b>${r(es, 2)}</b>.
        Canada had ${r(country("CAN"), 2)} over the same years, with more than 6 in 2023. In Denmark, Sweden and the US it stayed around one.`;
      },
      kpis: null,
      cards: ["ratio"],
    },
  ];

  /* ---------- HTML ---------- */

  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const lineKey = (label, c, dash) =>
    '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c +
    '" stroke-width="2.5" stroke-linecap="round"' + (dash ? ' stroke-dasharray="4 3"' : "") + "/></svg>" + esc(label) + "</span>";

  function segmented(key, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="ih-' + key + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="ih-' + key + '-label" data-key="' + key + '">' +
      options.map(([v, t]) => '<button type="button" data-value="' + esc(v) + '" aria-pressed="' + (v === current) + '">' + esc(t) + "</button>").join("") +
      "</div></div>"
    );
  }

  function kpiHtml(k) {
    return '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) + '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>";
  }

  function cardHtml(id) {
    const c = CARDS[id];
    return `
      <div class="card sg-card" id="ih-card-${id}">
        <div class="card-head"><div class="card-title">
          <h2 id="ih-${id}-title">${esc(c.title())}</h2>
          <p class="card-sub" id="ih-${id}-sub">${esc(c.sub())}</p>
        </div></div>
        ${c.controls ? '<div class="wt-controls sc-controls" id="ih-' + id + '-controls">' + c.controls() + "</div>" : ""}
        <p class="chart-legend wt-legend" id="ih-${id}-legend"></p>
        <div class="sg-chart" style="--sg-h:${c.height}px"><canvas id="ih-${id}-canvas" role="img" aria-label="${esc(c.title())}"></canvas></div>
        <div id="ih-${id}-source">${c.source()}</div>
      </div>`;
  }

  function partHtml(part, i) {
    return `
      <section class="td-section sc-section" id="ih-sec-${part.id}" aria-labelledby="ih-sec-${part.id}-name">
        <p class="td-step wt-control-label" id="ih-sec-${part.id}-name">${i + 1} · ${esc(part.name)}</p>
        <p class="metric-description sg-intro" id="ih-${part.id}-intro">${part.intro()}</p>
        ${part.kpis ? '<div class="kpis wt-kpis" id="ih-' + part.id + '-kpis"></div>' : ""}
        ${part.cards.map(cardHtml).join("")}
      </section>`;
  }

  const pageIntro = () => `How have house prices moved after inflation in the Nordic countries, Canada, the US, Spain and the UK? How many homes did Spain, Canada, the UK, Denmark, the US and Sweden build each year, how hard did the 2008 financial crisis hit
    house building, and how does that compare with the number of people moving to each country? A first version (midlertidig): the number of homes built in the UK is still missing.`;

  function pageHtml() {
    return `
      <div class="sg-page wt-page td-page sc-page ih-page">
        <p class="metric-description sg-intro">${pageIntro()}</p>
        <nav class="td-toc" aria-label="On this page">
          <span class="wt-control-label">On this page</span>
          ${PARTS.map((part, i) => '<a href="#" data-jump="' + part.id + '">' + (i + 1) + " · " + esc(part.name) + "</a>").join("")}
        </nav>
        ${PARTS.map(partHtml).join("")}
      </div>`;
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = {};
  const $ = (id) => root.querySelector("#ih-" + id);

  function drawCard(id, animate) {
    const c = CARDS[id];
    const p = palette();
    $(id + "-title").textContent = c.title();
    $(id + "-sub").textContent = c.sub();
    if (c.controls) $(id + "-controls").innerHTML = c.controls();
    $(id + "-source").innerHTML = c.source();
    const keys = c.legend ? c.legend(p) : [];
    const box = $(id + "-legend");
    box.innerHTML = keys.join("");
    box.hidden = !keys.length;
    if (charts[id]) charts[id].destroy();
    charts[id] = newChart($(id + "-canvas"), c.chart(p, animate));
  }

  function drawPart(part, animate) {
    $(part.id + "-intro").innerHTML = part.intro();
    if (part.kpis) $(part.id + "-kpis").innerHTML = part.kpis().map(kpiHtml).join("");
    part.cards.forEach((id) => drawCard(id, animate));
  }

  function wire() {
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn && root.contains(btn)) {
        const seg = btn.closest(".segmented[data-key]");
        if (seg) {
          const key = seg.dataset.key;
          if (state[key] === btn.dataset.value) return;
          state[key] = btn.dataset.value;
          drawPart(PARTS.find((part) => part.id === (key === "pricesFrom" ? "prices" : "homes")), false);
          if (key === "country") drawCard("crash", false);
          if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === "intl-housing"));
          return;
        }
      }
      const a = e.target.closest("a[data-jump]");
      if (a && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) {
        e.preventDefault();
        const target = $("sec-" + a.dataset.jump);
        if (target) target.scrollIntoView({ behavior: Dash.motion.reduced() ? "auto" : "smooth", block: "start" });
      }
    });
  }

  function render(container) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const shown = root.querySelector(".ih-page");
    if (mode === lastKey && shown) return; // nothing changed
    const animate = !Dash.motion.reduced() && !lastKey;
    lastKey = mode;
    if (!shown) {
      Object.keys(charts).forEach((id) => {
        charts[id].destroy();
        delete charts[id];
      });
      root.innerHTML = pageHtml();
    }
    if (!root.dataset.ihWired) {
      root.dataset.ihWired = "1";
      wire();
    }
    PARTS.forEach((part) => drawPart(part, animate));
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === "intl-housing"));
  }

  // For the Economy start page: homes completed in 2007 and 2025, 2007 = 100.
  function mini() {
    return WITH_HOMES().map((c) => ({ name: c.name, value: Math.round((at(c, "homes", LAST_FULL) / at(c, "homes", 2007)) * 100) }));
  }

  Dash.intlHousing = { render, mini };
})();
