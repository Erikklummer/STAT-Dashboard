/*
 * oil.js — the "Oil and Africa" pages: how much harder the oil price hits
 * the GDP of Africa's oil-exporting countries than other countries.
 *
 * Erik asked for this in December 2026. The pages are tabs of the
 * "Oil and Africa" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   GDP and oil price   real GDP per person of the picked countries next to
 *                       the price of a barrel of Brent oil, from 2000, 2010
 *                       or 2014, as a level or as growth per year
 *   Oil price crashes   how much GDP per person changed in each country
 *                       during an oil price crash, and how that matches how
 *                       much the country lived off oil before
 *   How much oil        oil rents as a share of GDP and fuel as a share of
 *                       exports, the reason the crashes hit so hard
 *
 * The oil price is stored in js/data/oil.js. The countries' numbers come
 * live from the World Bank's API when the page first opens (the same API as
 * the GDP pages), so they update by themselves when the World Bank does.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.OIL_DATA;
  const MAX_PICKS = 8;
  const FROM_YEARS = [2000, 2010, 2014];
  const FIRST_FETCH_YEAR = 1995;
  const CRASHES = [
    { id: "2008", from: 2008, to: 2009, label: "2008–09", note: "the financial crisis" },
    { id: "2014", from: 2014, to: 2016, label: "2014–16", note: "the 2014 oil glut" },
    { id: "2014l", from: 2014, to: 2020, label: "2014–20", note: "the whole slump after 2014, ending with Covid" },
    { id: "2020", from: 2019, to: 2020, label: "2020", note: "Covid, which also hit countries without oil" },
  ];

  // The World Bank series the pages use.
  const SERIES = {
    gdp: { id: "oil_gdp_pc", sourceId: "NY.GDP.PCAP.KD", unit: "constant 2015 US dollars" },
    rents: { id: "oil_rents", sourceId: "NY.GDP.PETR.RT.ZS", unit: "% of GDP" },
    fuel: { id: "oil_fuel_exports", sourceId: "TX.VAL.FUEL.ZS.UN", unit: "% of merchandise exports" },
  };

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  // −59% with a real minus sign; +5% with a plus.
  const change = (p, d = 0) => {
    const r = Number(p.toFixed(d));
    return (r > 0 ? "+" : r < 0 ? "−" : "±") + num(Math.abs(p), d) + "%";
  };
  const dollars = (n) => "$" + num(n, 2);
  const median = (xs) => {
    const s = xs.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b);
    if (!s.length) return null;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const mean = (xs) => {
    const s = xs.filter((x) => x != null && isFinite(x));
    return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
  };
  const upDown = (v) => (v == null ? "" : v > 0.05 ? "is-up" : v < -0.05 ? "is-down" : "");

  const GROUPS = () => D().groups;
  const COUNTRIES = () => GROUPS().flatMap((g) => g.countries.map(([code, name]) => ({ code, name, group: g.id })));
  const nameOf = (code) => {
    const c = COUNTRIES().find((x) => x.code === code);
    if (c) return c.name;
    const a = D().aggregates.find((x) => x[0] === code);
    if (a) return a[1];
    const g = GROUPS().find((x) => "g:" + x.id === code);
    return g ? g.short + " (median)" : code;
  };
  const brent = (y) => D().brent[y];
  const brentYears = () => Object.keys(D().brent).map(Number);
  const lastBrentYear = () => Math.max(...brentYears());

  function palette() {
    const t = Dash.chartTheme();
    const series = [];
    for (let i = 1; i <= 8; i++) series.push(color("--series-" + i));
    return {
      ...t,
      series,
      up: color("--up"),
      down: color("--down"),
      oil: t.textSecondary,
      groups: { oil: color("--series-2"), africa: color("--series-3"), elsewhere: color("--series-8") },
    };
  }

  /* ---------- Numbers from the World Bank ---------- */

  // nums.gdp[code][year], nums.rents[code][year], nums.fuel[code][year]
  let nums = null;
  let loading = null;
  let loadError = null;

  function load() {
    if (nums) return Promise.resolve(nums);
    if (!loading) {
      const codes = COUNTRIES().map((c) => c.code).concat(D().aggregates.map((a) => a[0]));
      const source = Dash.sources.worldbank;
      loading = Promise.all(Object.entries(SERIES).map(([key, s]) => source.fetch(s, codes, FIRST_FETCH_YEAR).then((rows) => [key, rows])))
        .then((parts) => {
          const out = {};
          parts.forEach(([key, rows]) => {
            out[key] = {};
            rows.forEach((r) => ((out[key][r.country] = out[key][r.country] || {})[r.year] = r.value));
          });
          nums = out;
          loadError = null;
          return nums;
        })
        .catch((err) => {
          loading = null; // try again next time
          loadError = err;
          throw err;
        });
    }
    return loading;
  }

  const gdpAt = (code, y) => (nums.gdp[code] || {})[y];
  // Change in real GDP per person from year a to year b, in %.
  const gdpChange = (code, a, b) => {
    const x = gdpAt(code, a);
    const z = gdpAt(code, b);
    return x != null && z != null ? (z / x - 1) * 100 : null;
  };
  // Growth of real GDP per person in year y, in %.
  const growth = (code, y) => gdpChange(code, y - 1, y);
  // The newest year most of the countries have a number for.
  function lastGdpYear() {
    const codes = COUNTRIES().map((c) => c.code);
    for (let y = new Date().getFullYear(); y > 2000; y--) {
      if (codes.filter((c) => gdpAt(c, y) != null).length >= codes.length * 0.6) return y;
    }
    return 2020;
  }
  const groupCodes = (id) => GROUPS().find((g) => g.id === id).countries.map((c) => c[0]);
  const groupMedianChange = (id, a, b) => median(groupCodes(id).map((c) => gdpChange(c, a, b)));

  // The average of a series over some years (only years with a number), or
  // the newest number and its year.
  function averageOf(key, code, from, to) {
    const rows = nums[key][code] || {};
    const vals = [];
    for (let y = from; y <= to; y++) if (rows[y] != null) vals.push(rows[y]);
    return vals.length ? mean(vals) : null;
  }
  function newestOf(key, code) {
    const rows = nums[key][code] || {};
    const years = Object.keys(rows).map(Number).filter((y) => rows[y] != null);
    if (!years.length) return null;
    const y = Math.max(...years);
    return { year: y, value: rows[y] };
  }

  /* ---------- Shared bits of the cards ---------- */

  const WB = (id, text) => ({ text: "World Bank, World Development Indicators: " + text, url: "https://data.worldbank.org/indicator/" + id });
  const SRC_GDP = WB("NY.GDP.PCAP.KD", "GDP per person, constant 2015 US$ (NY.GDP.PCAP.KD)");
  const SRC_RENTS = WB("NY.GDP.PETR.RT.ZS", "oil rents, % of GDP (NY.GDP.PETR.RT.ZS)");
  const SRC_FUEL = WB("TX.VAL.FUEL.ZS.UN", "fuel exports, % of merchandise exports (TX.VAL.FUEL.ZS.UN)");
  const SRC_BRENT = { text: "US Energy Information Administration, Brent spot price (via FRED, ACOILBRENTEU)", url: "https://fred.stlouisfed.org/series/ACOILBRENTEU" };

  function sourceHtml(parts, period, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span><span><b>Source:</b> ' +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="oil-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="oil-' + id + '-label" id="oil-' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (String(o.value) === String(current)) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  function kpiHtml(k) {
    return (
      '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value ' + (k.tone || "") + '">' + esc(k.value) +
      '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>"
    );
  }

  const lineKey = (label, c, dash) =>
    '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c +
    '" stroke-width="2.5" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/></svg>" + esc(label) + "</span>";
  const dotKey = (label, c) => '<span><svg class="sg-key bm-dot-key" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" style="fill:' + c + '"/></svg>' + esc(label) + "</span>";
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const areaKey = (label, c) => '<span><i class="wt-swatch oil-area-key" style="--area:' + c + '"></i>' + esc(label) + "</span>";

  function introHtml(text) {
    return '<p class="metric-description sg-intro">' + text + "</p>";
  }

  // Links to another tab open it with the usual slide.
  function wireTabLinks() {
    root.querySelectorAll("a[data-tab]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !Dash.goToTopic) return;
        e.preventDefault();
        Dash.goToTopic(a.dataset.tab);
      })
    );
  }

  function wireSegmented(id, key, cast, redraw) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b) return;
      state[key] = cast(b.dataset.value);
      $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      redraw();
    });
  }

  // Every chart here gets the add-ons of the Baumol pages (each does nothing
  // without its options): end-of-line values, dashed lines, bar values, dot names.
  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat(Dash.baumol.plugins);
    return new window.Chart(canvas, cfg);
  }

  /* ---------- Page 1: GDP per person and the oil price ---------- */

  function trendKpis() {
    const from = state.from;
    const to = lastGdpYear();
    const b = (brent(Math.min(to, lastBrentYear())) / brent(from) - 1) * 100;
    const kpi = (id) => {
      const v = groupMedianChange(id, from, to);
      const g = GROUPS().find((x) => x.id === id);
      return {
        label: g.short,
        value: v == null ? "–" : change(v),
        tone: upDown(v),
        meta: "typical change in real GDP per person, " + from + " to " + to + " (median of " + g.countries.length + " countries)",
      };
    };
    return [
      {
        label: "Oil price",
        value: change(b),
        tone: upDown(b),
        meta: dollars(brent(from)) + " a barrel in " + from + " → " + dollars(brent(Math.min(to, lastBrentYear()))) + " in " + Math.min(to, lastBrentYear()),
      },
      kpi("oil"),
      kpi("africa"),
      kpi("elsewhere"),
    ];
  }

  function trendPageHtml() {
    return `
      <div class="sg-page wt-page bm-page oil-page">
        ${introHtml(`Many African countries live off oil. When a barrel of oil fell from about $100 in 2014 to $44 in 2016,
        GDP per person in Africa's oil exporters fell, and in several it is still below where it was, while African countries
        with little oil kept growing. Big oil producers elsewhere, such as Norway or the US, have other industries and savings
        to fall back on. See <a href="#topic=oil-africa-crash" data-tab="oil-africa-crash">Oil price crashes</a> for each crash country by country,
        and <a href="#topic=oil-africa-share" data-tab="oil-africa-share">How much oil</a> for why it hits so hard.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("from", "From", FROM_YEARS.map((y) => ({ value: y, label: String(y) })), state.from)}
          ${segmentedHtml("measure", "Show", [
            { value: "level", label: "GDP per person" },
            { value: "growth", label: "Growth per year" },
          ], state.measure)}
        </div>
        <div class="kpis wt-kpis" id="oil-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="oil-trend-title">
          <div class="card-head"><div class="card-title">
            <h2 id="oil-trend-title"></h2>
            <p class="card-sub" id="oil-trend-sub"></p>
          </div></div>
          <div class="oil-pick-groups" id="oil-picks" role="group" aria-label="Countries on the chart"></div>
          <p class="chart-legend wt-legend" id="oil-trend-legend"></p>
          <div class="sg-chart" style="--sg-h:460px"><canvas id="oil-trend-canvas" role="img" aria-label="GDP per person of the picked countries and the oil price, by year"></canvas></div>
          ${sourceHtml(
            [SRC_GDP, SRC_BRENT],
            state.from + " to " + lastGdpYear() + " (oil price to " + lastBrentYear() + ")",
            "GDP per person is adjusted for price changes (real). A group's line is the median of its countries each year, so one war or coup can't swing it."
          )}
        </section>
      </div>`;
  }

  // The series of one picked line: a country, a World Bank aggregate or a group's median.
  function lineValues(id, years) {
    const from = state.from;
    const growthMode = state.measure === "growth";
    const one = (code, y) => {
      if (growthMode) return growth(code, y);
      const v = gdpAt(code, y);
      const base = gdpAt(code, from);
      return v != null && base != null ? (v / base) * 100 : null;
    };
    if (id.startsWith("g:")) {
      const codes = groupCodes(id.slice(2));
      return years.map((y) => median(codes.map((c) => one(c, y))));
    }
    return years.map((y) => one(id, y));
  }

  function drawPicks() {
    const p = palette();
    const button = (id, label) => {
      const k = state.picks.indexOf(id);
      const swatch = k >= 0 ? ' style="--pick:' + p.series[k % p.series.length] + '"' : "";
      return '<button type="button" class="wt-pick" data-id="' + id + '" aria-pressed="' + (k >= 0) + '"' + swatch + ">" + esc(label) + "</button>";
    };
    const row = (label, buttons) =>
      '<div class="oil-pick-group"><span class="wt-control-label">' + esc(label) + '</span><div class="wt-picks">' + buttons.join("") + "</div></div>";
    $("picks").innerHTML =
      row("Groups", GROUPS().map((g) => button("g:" + g.id, g.short)).concat(D().aggregates.map(([c, n]) => button(c, n)))) +
      GROUPS().map((g) => row(g.name, g.countries.map(([c, n]) => button(c, n)))).join("");
  }

  function trendOptions(animate, o) {
    const p = palette();
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    const growthMode = state.measure === "growth";
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: 8, top: 6 } },
      interaction: { mode: "index", intersect: false, axis: "x" },
      scales: {
        x: {
          type: "linear",
          min: o.xMin,
          max: o.xMax,
          grid: { display: false },
          border: { display: false },
          afterBuildTicks: (scale) => {
            const step = scale.max - scale.min > 14 ? 5 : scale.chart.width < 520 ? 2 : 1;
            const t = [];
            for (let v = Math.ceil(scale.min / step) * step; v <= o.lastTick; v += step) t.push({ value: v });
            scale.ticks = t;
          },
          ticks: { ...ticks, maxRotation: 0, autoSkip: false, callback: (v) => String(v) },
        },
        y: {
          position: "left",
          min: o.yMin,
          max: o.yMax,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          title: { display: true, text: growthMode ? "Growth of GDP per person, %" : "GDP per person, " + state.from + " = 100", color: p.textSecondary, font: Dash.chartFont() },
          ticks: { ...ticks, maxTicksLimit: 7, callback: (v) => (growthMode ? (v > 0 ? "+" : v < 0 ? "−" : "") + num(Math.abs(v)) + "%" : num(v)) },
        },
        oil: {
          position: "right",
          min: 0,
          max: o.oilMax,
          grid: { display: false },
          border: { display: false },
          title: { display: true, text: "Oil price, $ a barrel", color: p.textSecondary, font: Dash.chartFont() },
          ticks: { ...ticks, maxTicksLimit: 6, callback: (v) => "$" + num(v) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          filter: (item) => item.raw && item.raw.y != null,
          itemSort: (a, b) => (b.dataset.yAxisID === "oil" ? -1 : 0) - (a.dataset.yAxisID === "oil" ? -1 : 0) || b.raw.y - a.raw.y,
          callbacks: {
            title: (items) => (items.length ? String(items[0].raw.x) : ""),
            label: (item) => {
              if (item.dataset.yAxisID === "oil") return " Oil price: " + dollars(item.raw.y) + " a barrel";
              const v = item.raw.y;
              return " " + item.dataset.label + ": " + (growthMode ? change(v, 1) : num(v) + " (" + change(v - 100) + " since " + state.from + ")");
            },
          },
        },
        bmEnd: { format: (pt) => (growthMode ? change(pt.y, 1) : num(pt.y)) },
        bmRefs: { items: [{ y: growthMode ? 0 : 100, color: p.textSecondary, dash: [2, 4], label: "" }] },
      },
    };
  }

  function drawTrend(animate) {
    const p = palette();
    const growthMode = state.measure === "growth";
    const from = state.from;
    const to = Math.max(lastGdpYear(), lastBrentYear());
    $("trend-title").textContent = growthMode ? "Growth of GDP per person and the oil price" : "GDP per person and the oil price";
    $("trend-sub").textContent =
      (growthMode
        ? "Yearly change in real GDP per person (left) and the yearly average price of a barrel of Brent oil (right, grey area). "
        : "Real GDP per person, " + from + " = 100 (left), and the yearly average price of a barrel of Brent oil (right, grey area). ") +
      "Click up to " + MAX_PICKS + " countries or groups.";
    $("trend-legend").innerHTML = areaKey("Oil price (right axis)", p.oil);
    const years = [];
    for (let y = growthMode ? Math.max(from, FIRST_FETCH_YEAR + 1) : from; y <= to; y++) years.push(y);
    const datasets = state.picks.map((id, k) => {
      const values = lineValues(id, years);
      const c = p.series[k % p.series.length];
      return {
        label: nameOf(id),
        data: years.map((y, i) => ({ x: y, y: values[i] })),
        yAxisID: "y",
        borderColor: c,
        backgroundColor: c,
        borderWidth: id.startsWith("g:") ? 3 : 2.25,
        borderDash: id.length === 3 && !COUNTRIES().some((x) => x.code === id) ? [6, 4] : undefined,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 6,
        tension: 0,
        spanGaps: false,
        order: 1,
      };
    });
    const oilColor = p.oil;
    datasets.push({
      label: "Oil price",
      data: years.filter((y) => brent(y) != null).map((y) => ({ x: y, y: brent(y) })),
      yAxisID: "oil",
      borderColor: oilColor,
      backgroundColor: Dash.withAlpha(oilColor, 0.11),
      fill: "origin",
      borderWidth: 1.25,
      pointRadius: 0,
      pointHoverRadius: 3,
      tension: 0,
      order: 2,
      bmNoEnd: true,
    });
    const values = datasets.filter((d) => d.yAxisID === "y").flatMap((d) => d.data.map((pt) => pt.y)).filter((v) => v != null);
    let lo = values.length ? Math.min(...values) : growthMode ? -5 : 80;
    let hi = values.length ? Math.max(...values) : growthMode ? 5 : 120;
    if (growthMode) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    const pad = (hi - lo) * 0.08 || 5;
    const opts = trendOptions(animate, {
      xMin: years[0],
      // Room after the newest year for the values at the end of the lines.
      xMax: to + Math.max(0.9, (to - years[0]) * 0.07),
      lastTick: to,
      yMin: growthMode ? Math.floor(lo - pad) : Math.max(0, Math.floor((lo - pad) / 10) * 10),
      yMax: Math.ceil((hi + pad) / (growthMode ? 1 : 10)) * (growthMode ? 1 : 10),
      oilMax: 130,
    });
    const old = charts.get("trend");
    if (old) {
      old.data.datasets = datasets;
      old.options.scales = opts.scales;
      old.options.plugins.tooltip.callbacks = opts.plugins.tooltip.callbacks;
      old.options.plugins.bmEnd = opts.plugins.bmEnd;
      old.options.plugins.bmRefs = opts.plugins.bmRefs;
      old.update();
      return;
    }
    charts.set("trend", newChart($("trend-canvas"), { type: "line", data: { datasets }, options: opts }));
  }

  function wireTrendPage() {
    const redraw = () => {
      $("kpis").innerHTML = trendKpis().map(kpiHtml).join("");
      drawTrend(false);
    };
    wireSegmented("from", "from", Number, redraw);
    wireSegmented("measure", "measure", String, redraw);
    $("picks").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-id]");
      if (!b) return;
      const id = b.dataset.id;
      const k = state.picks.indexOf(id);
      if (k >= 0) {
        if (state.picks.length === 1) return; // keep at least one line
        state.picks.splice(k, 1);
      } else {
        state.picks.push(id);
        if (state.picks.length > MAX_PICKS) state.picks.shift();
      }
      drawPicks();
      drawTrend(false);
    });
  }

  /* ---------- Bars grouped by the three groups ---------- */

  // One row per country with a value, sorted within its group, with a
  // heading row (no bar) above each group.
  function groupedRows(valueOf) {
    const rows = [];
    const missing = [];
    GROUPS().forEach((g) => {
      const items = g.countries
        .map(([code, name]) => ({ code, name, group: g.id, v: valueOf(code) }))
        .filter((r) => {
          if (r.v == null) missing.push(r.name);
          return r.v != null;
        })
        .sort((a, b) => b.v - a.v);
      if (!items.length) return;
      rows.push({ header: true, name: Dash.deslop ? g.short : g.short.toUpperCase(), group: g.id, v: null });
      rows.push(...items);
    });
    return { rows, missing };
  }

  // The group names above each group of bars, written from the chart's left
  // edge (the axis only has room for country names).
  const groupHeaders = {
    id: "oilHeaders",
    afterDraw(chart, args, o) {
      if (!o || !o.rows) return;
      const { ctx, scales } = chart;
      ctx.save();
      ctx.font = "700 11px " + Dash.chartFont().family;
      ctx.fillStyle = o.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      o.rows.forEach((r, i) => r.header && ctx.fillText(r.name, 2, scales.y.getPixelForValue(i)));
      ctx.restore();
    },
  };

  function drawGroupedBars(key, canvasId, boxId, rows, o, animate) {
    const p = palette();
    const narrow = root.clientWidth < 560;
    $(boxId).style.setProperty("--sg-h", Math.max(360, rows.length * (narrow ? 30 : 25) + 60) + "px");
    const vals = rows.filter((r) => !r.header).map((r) => r.v);
    const min = Math.min(0, ...vals);
    const max = Math.max(0, ...vals);
    const step = o.step || 10;
    const ticks = { color: p.textSecondary, font: Dash.chartFont(), padding: 6 };
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [
          {
            label: o.label,
            data: rows.map((r) => r.v),
            backgroundColor: rows.map((r) => (r.header ? "transparent" : o.colorOf(r, p))),
            borderWidth: 0,
            barPercentage: 0.78,
            categoryPercentage: 0.9,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
        layout: { padding: { right: 56, left: 4, top: 4 } },
        scales: {
          x: {
            min: o.xMin != null ? o.xMin : Math.floor((min - (min < 0 ? (narrow ? 25 : 8) : 0)) / step) * step,
            max: o.xMax != null ? o.xMax : Math.ceil((max + (narrow ? 12 : 6)) / step) * step,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            ticks: { ...ticks, font: Dash.chartNumberFont(), maxTicksLimit: 7, callback: o.axisFormat },
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              ...ticks,
              autoSkip: false,
              callback: (v, i) => (rows[i] && rows[i].header ? "" : rows[i] ? rows[i].name : ""),
            },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            filter: (item) => item.raw != null,
            callbacks: {
              title: (items) => (items.length ? rows[items[0].dataIndex].name : ""),
              label: (item) => " " + o.tooltip(rows[item.dataIndex]),
              footer: (items) => (items.length && o.footer ? o.footer(rows[items[0].dataIndex]) : ""),
            },
          },
          bmBarValues: { format: (v) => o.valueFormat(v), color: p.text },
          oilHeaders: { rows, color: p.text },
        },
      },
      plugins: [groupHeaders],
    };
    const old = charts.get(key);
    if (old) old.destroy();
    charts.set(key, newChart($(canvasId), cfg));
  }

  /* ---------- Page 2: oil price crashes ---------- */

  const crash = () => CRASHES.find((c) => c.id === state.crash) || CRASHES[1];
  const brentChange = (c) => (brent(c.to) / brent(c.from) - 1) * 100;
  // Oil rents in the five years before a crash, % of GDP.
  const rentsBefore = (code, c) => averageOf("rents", code, c.from - 4, c.from);

  function crashKpis() {
    const c = crash();
    const kpi = (id) => {
      const v = groupMedianChange(id, c.from, c.to);
      const g = GROUPS().find((x) => x.id === id);
      return { label: g.short, value: v == null ? "–" : change(v, 1), tone: upDown(v), meta: "typical change in real GDP per person, " + c.from + " to " + c.to };
    };
    const b = brentChange(c);
    return [
      { label: "Oil price", value: change(b), tone: upDown(b), meta: dollars(brent(c.from)) + " a barrel in " + c.from + " → " + dollars(brent(c.to)) + " in " + c.to },
      kpi("oil"),
      kpi("africa"),
      kpi("elsewhere"),
    ];
  }

  function crashPageHtml() {
    return `
      <div class="sg-page wt-page bm-page oil-page">
        ${introHtml(`The oil price has crashed several times. Pick a crash to see how much GDP per person changed in each country
        while it lasted. The more a country lived off oil before the crash, the harder it fell, and most of the countries that
        live most off oil are in Africa. GDP per person is adjusted for price changes, so a fall means people produced and
        earned less, not just that prices moved.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("crash", "Crash", CRASHES.map((c) => ({ value: c.id, label: c.label })), state.crash)}
        </div>
        <div class="kpis wt-kpis" id="oil-kpis" aria-live="polite"></div>
        <div class="sg-charts">
          <section class="card sg-card" aria-labelledby="oil-crash-title">
            <div class="card-head"><div class="card-title">
              <h2 id="oil-crash-title"></h2>
              <p class="card-sub" id="oil-crash-sub"></p>
            </div></div>
            <p class="chart-legend wt-legend" id="oil-crash-legend"></p>
            <div class="sg-chart bm-tall" id="oil-crash-box"><canvas id="oil-crash-canvas" role="img" aria-label="Change in GDP per person in each country during the oil price crash"></canvas></div>
            <span id="oil-crash-source"></span>
          </section>
          <section class="card sg-card" aria-labelledby="oil-scatter-title">
            <div class="card-head"><div class="card-title">
              <h2 id="oil-scatter-title">The more oil, the harder the fall</h2>
              <p class="card-sub" id="oil-scatter-sub"></p>
            </div></div>
            <p class="chart-legend wt-legend" id="oil-scatter-legend"></p>
            <div class="sg-chart" style="--sg-h:520px"><canvas id="oil-scatter-canvas" role="img" aria-label="Oil rents before the crash against the change in GDP per person during it"></canvas></div>
            <span id="oil-scatter-source"></span>
          </section>
        </div>
      </div>`;
  }

  function drawCrash(animate) {
    const p = palette();
    const c = crash();
    const b = brentChange(c);
    $("crash-title").textContent = "GDP per person during the " + c.label + " oil price crash";
    $("crash-sub").textContent =
      "Change in real GDP per person from " + c.from + " to " + c.to + ", " + c.note + ". The oil price changed " + change(b) +
      " (" + dollars(brent(c.from)) + " → " + dollars(brent(c.to)) + " a barrel).";
    $("crash-legend").innerHTML = boxKey("Grew", p.up) + boxKey("Shrank", p.down);
    const { rows, missing } = groupedRows((code) => gdpChange(code, c.from, c.to));
    drawGroupedBars("crash", "crash-canvas", "crash-box", rows, {
      label: "Change in GDP per person",
      step: 10,
      colorOf: (r, pal) => (r.v >= 0 ? pal.up : pal.down),
      axisFormat: (v) => change(v),
      valueFormat: (v) => change(v, 1),
      tooltip: (r) => "GDP per person: " + change(r.v, 1) + ", " + c.from + " to " + c.to,
      footer: (r) => {
        const rent = rentsBefore(r.code, c);
        return (rent != null ? "Oil rents before: " + num(rent, 1) + "% of GDP · " : "") + GROUPS().find((g) => g.id === r.group).name;
      },
    }, animate);
    $("crash-source").outerHTML = sourceHtml(
      [SRC_GDP, SRC_BRENT],
      c.from + " to " + c.to,
      missing.length ? "No World Bank number for " + missing.join(", ") + " in these years." : ""
    ).replace("<p ", '<p id="oil-crash-source" ');
  }

  function drawScatter(animate) {
    const p = palette();
    const c = crash();
    $("scatter-sub").textContent =
      "Each dot is a country: oil rents as a share of GDP in the five years before the crash (" + (c.from - 4) + "–" + c.from +
      ", across) and the change in real GDP per person from " + c.from + " to " + c.to + " (up). The dashed line is the trend.";
    $("scatter-legend").innerHTML = GROUPS().map((g) => dotKey(g.short, p.groups[g.id])).join("") + lineKey("Trend", p.textSecondary, "4 3");
    const points = [];
    const datasets = GROUPS().map((g) => {
      const data = g.countries
        .map(([code, name]) => ({ code, name, x: rentsBefore(code, c), y: gdpChange(code, c.from, c.to) }))
        .filter((d) => d.x != null && d.y != null);
      points.push(...data);
      return {
        label: g.short,
        data,
        backgroundColor: p.groups[g.id],
        borderColor: p.groups[g.id],
        pointRadius: 5.5,
        pointHoverRadius: 7,
      };
    });
    // Least-squares trend line through every dot.
    if (points.length > 2) {
      const mx = mean(points.map((d) => d.x));
      const my = mean(points.map((d) => d.y));
      const sxx = points.reduce((s, d) => s + (d.x - mx) ** 2, 0);
      const slope = sxx ? points.reduce((s, d) => s + (d.x - mx) * (d.y - my), 0) / sxx : 0;
      const x0 = 0;
      const x1 = Math.max(...points.map((d) => d.x));
      datasets.push({
        type: "line",
        label: "Trend",
        data: [
          { x: x0, y: my + slope * (x0 - mx) },
          { x: x1, y: my + slope * (x1 - mx) },
        ],
        borderColor: p.textSecondary,
        borderDash: [5, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 0,
        pointHitRadius: 0,
        bmNoTip: true,
      });
    }
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 6 };
    const ys = points.map((d) => d.y);
    const yLo = Math.min(0, ...ys);
    const yHi = Math.max(0, ...ys);
    const oilCodes = new Set(groupCodes("oil"));
    const old = charts.get("scatter");
    if (old) old.destroy();
    charts.set(
      "scatter",
      newChart($("scatter-canvas"), {
        type: "scatter",
        data: { datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
          layout: { padding: { right: 12, top: 8 } },
          scales: {
            x: {
              min: 0,
              grid: { color: p.grid, drawTicks: false },
              border: { display: false },
              title: { display: true, text: "Oil rents before the crash, % of GDP", color: p.textSecondary, font: Dash.chartFont() },
              ticks: { ...ticks, callback: (v) => num(v) + "%" },
            },
            y: {
              min: Math.floor((yLo - 4) / 5) * 5,
              max: Math.ceil((yHi + 4) / 5) * 5,
              grid: { color: p.grid, drawTicks: false },
              border: { display: false },
              title: { display: true, text: "Change in GDP per person, %", color: p.textSecondary, font: Dash.chartFont() },
              ticks: { ...ticks, callback: (v) => change(v) },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...Dash.chartTooltipStyle(p),
              filter: (item) => !item.dataset.bmNoTip,
              callbacks: {
                title: (items) => (items.length ? items[0].raw.name : ""),
                label: (item) => [" Oil rents before: " + num(item.raw.x, 1) + "% of GDP", " GDP per person: " + change(item.raw.y, 1) + ", " + c.from + "–" + c.to],
              },
            },
            bmDotNames: { show: new Set(points.map((d) => d.code)), few: oilCodes, color: p.textSecondary },
            bmRefs: { items: [{ y: 0, color: p.textSecondary, dash: [2, 4], label: "" }] },
          },
        },
      })
    );
    $("scatter-source").outerHTML = sourceHtml(
      [SRC_RENTS, SRC_GDP],
      (c.from - 4) + " to " + c.to,
      "Oil rents are the value of the oil a country pumps minus what it costs to pump it, as a share of GDP; here the average of the years with a number."
    ).replace("<p ", '<p id="oil-scatter-source" ');
  }

  function wireCrashPage() {
    wireSegmented("crash", "crash", String, () => {
      $("kpis").innerHTML = crashKpis().map(kpiHtml).join("");
      drawCrash(false);
      drawScatter(false);
    });
  }

  /* ---------- Page 3: how much oil ---------- */

  const PERIODS = [
    { id: "boom", label: "2010–14 average", from: 2010, to: 2014 },
    { id: "newest", label: "Newest year" },
  ];
  const period = () => PERIODS.find((x) => x.id === state.period) || PERIODS[0];
  function shareOf(key, code) {
    const pr = period();
    if (pr.id === "newest") {
      const n = newestOf(key, code);
      return n ? n.value : null;
    }
    return averageOf(key, code, pr.from, pr.to);
  }
  const shareYearNote = (key, code) => {
    if (period().id !== "newest") return period().label;
    const n = newestOf(key, code);
    return n ? "in " + n.year : "";
  };

  function shareKpis() {
    const pr = period();
    const kpi = (key, id, label, what) => {
      const g = GROUPS().find((x) => x.id === id);
      const v = median(groupCodes(id).map((c) => shareOf(key, c)));
      return { label, value: v == null ? "–" : num(v, 0) + "%", meta: "typical " + what + ": " + g.name + " (" + (pr.id === "newest" ? "newest year" : pr.label) + ")" };
    };
    return [
      kpi("rents", "oil", "Oil rents: African exporters", "oil rents as a share of GDP"),
      kpi("rents", "elsewhere", "Oil rents: producers elsewhere", "oil rents as a share of GDP"),
      kpi("fuel", "oil", "Fuel exports: African exporters", "share of goods exports that are fuel"),
      kpi("fuel", "elsewhere", "Fuel exports: producers elsewhere", "share of goods exports that are fuel"),
    ];
  }

  function sharePageHtml() {
    return `
      <div class="sg-page wt-page bm-page oil-page">
        ${introHtml(`Why does the oil price hit Africa's oil exporters so hard? In most of them oil is a large part of the whole economy
        and nearly everything they sell abroad, and it pays for much of what the government spends. When the price falls, the dollars
        that pay for imports dry up, the currency falls, prices rise and the government has to cut spending, and there is little else
        to sell instead. Big producers elsewhere earn far less of their GDP from oil, sell other things too, and some (like Norway)
        saved their oil money for bad years. See <a href="#topic=oil-africa-crash" data-tab="oil-africa-crash">Oil price crashes</a> for what that did to GDP.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("period", "Years", PERIODS.map((x) => ({ value: x.id, label: x.label })), state.period)}
        </div>
        <div class="kpis wt-kpis" id="oil-kpis" aria-live="polite"></div>
        <div class="sg-charts">
          <section class="card sg-card" aria-labelledby="oil-rents-title">
            <div class="card-head"><div class="card-title">
              <h2 id="oil-rents-title">How much of the economy is oil</h2>
              <p class="card-sub" id="oil-rents-sub"></p>
            </div></div>
            <p class="chart-legend wt-legend" id="oil-rents-legend"></p>
            <div class="sg-chart bm-tall" id="oil-rents-box"><canvas id="oil-rents-canvas" role="img" aria-label="Oil rents as a share of GDP, by country"></canvas></div>
            <span id="oil-rents-source"></span>
          </section>
          <section class="card sg-card" aria-labelledby="oil-fuel-title">
            <div class="card-head"><div class="card-title">
              <h2 id="oil-fuel-title">How much of what they sell abroad is fuel</h2>
              <p class="card-sub" id="oil-fuel-sub"></p>
            </div></div>
            <p class="chart-legend wt-legend" id="oil-fuel-legend"></p>
            <div class="sg-chart bm-tall" id="oil-fuel-box"><canvas id="oil-fuel-canvas" role="img" aria-label="Fuel as a share of goods exports, by country"></canvas></div>
            <span id="oil-fuel-source"></span>
          </section>
        </div>
      </div>`;
  }

  function drawShare(key, animate) {
    const p = palette();
    const pr = period();
    const isRents = key === "rents";
    $(key + "-sub").textContent = isRents
      ? "Oil rents (the value of the oil pumped minus what it costs to pump) as a share of GDP, " + (pr.id === "newest" ? "newest year the World Bank has for each country." : pr.label + ".")
      : "Fuel (oil, gas, coal and products) as a share of the goods a country exports, " + (pr.id === "newest" ? "newest year the World Bank has for each country." : pr.label + ".");
    $(key + "-legend").innerHTML = GROUPS().map((g) => boxKey(g.short, p.groups[g.id])).join("");
    const { rows, missing } = groupedRows((code) => shareOf(key, code));
    drawGroupedBars(key, key + "-canvas", key + "-box", rows, {
      label: isRents ? "Oil rents" : "Fuel exports",
      step: 20,
      xMin: 0,
      xMax: Math.min(100, Math.ceil((Math.max(0, ...rows.filter((r) => !r.header).map((r) => r.v)) + 4) / 20) * 20),
      colorOf: (r, pal) => pal.groups[r.group],
      axisFormat: (v) => num(v) + "%",
      valueFormat: (v) => (v < 0.05 ? "0" : num(v, v < 10 ? 1 : 0)) + "%",
      tooltip: (r) => (isRents ? "Oil rents: " + num(r.v, 1) + "% of GDP" : "Fuel: " + num(r.v, 1) + "% of goods exports") + " (" + shareYearNote(key, r.code) + ")",
      footer: (r) => GROUPS().find((g) => g.id === r.group).name,
    }, animate);
    const yearsText = pr.id === "newest" ? "newest year per country" : pr.from + " to " + pr.to;
    $(key + "-source").outerHTML = sourceHtml(
      [isRents ? SRC_RENTS : SRC_FUEL],
      yearsText,
      (missing.length ? "No World Bank number for " + missing.join(", ") + ". " : "") +
        (isRents ? "The World Bank's oil rents stop in 2021." : "Fuel is SITC section 3 (mineral fuels, lubricants and related materials).")
    ).replace("<p ", '<p id="oil-' + key + '-source" ');
  }

  function wireSharePage() {
    wireSegmented("period", "period", String, () => {
      $("kpis").innerHTML = shareKpis().map(kpiHtml).join("");
      drawShare("rents", false);
      drawShare("fuel", false);
    });
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  let currentTopic = "oil-africa";
  const charts = new Map();
  const state = { from: 2014, measure: "level", picks: ["g:oil", "g:africa", "g:elsewhere", "NGA", "AGO"], crash: "2014", period: "boom" };
  const $ = (id) => root.querySelector("#oil-" + id);

  function destroyAll() {
    charts.forEach((c) => c && c.destroy());
    charts.clear();
  }

  function statusHtml(topicId, message, retry) {
    const intro = {
      "oil-africa": "GDP per person in Africa's oil exporters next to the oil price.",
      "oil-africa-crash": "How GDP per person changed in each country during the oil price crashes.",
      "oil-africa-share": "How much of each economy and of its exports is oil.",
    }[topicId];
    return (
      '<div class="sg-page wt-page oil-page">' + introHtml(esc(intro || "")) +
      '<p class="oil-status" role="status">' + esc(message) + (retry ? ' <button type="button" class="oil-retry" id="oil-retry">Try again</button>' : "") + "</p></div>"
    );
  }

  function render(container, topicId) {
    root = container;
    currentTopic = topicId;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = topicId + "|" + mode;
    if (key === lastKey && charts.size) return; // nothing changed

    if (!nums) {
      destroyAll();
      lastKey = "";
      root.innerHTML = statusHtml(topicId, loadError ? "Couldn't load the World Bank's numbers (" + loadError.message + ")." : "Loading the World Bank's numbers…", Boolean(loadError));
      const retry = root.querySelector("#oil-retry");
      if (retry) retry.addEventListener("click", () => ((loadError = null), render(container, topicId)));
      if (!loadError)
        load()
          .then(() => root === container && currentTopic === topicId && render(container, topicId))
          .catch(() => root === container && currentTopic === topicId && render(container, topicId));
      return;
    }

    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && key.split("|")[0] !== lastKey.split("|")[0];
    lastKey = key;
    destroyAll();

    if (topicId === "oil-africa-crash") {
      root.innerHTML = crashPageHtml();
      $("kpis").innerHTML = crashKpis().map(kpiHtml).join("");
      wireCrashPage();
      drawCrash(animate);
      drawScatter(animate);
    } else if (topicId === "oil-africa-share") {
      root.innerHTML = sharePageHtml();
      $("kpis").innerHTML = shareKpis().map(kpiHtml).join("");
      wireSharePage();
      drawShare("rents", animate);
      drawShare("fuel", animate);
    } else {
      root.innerHTML = trendPageHtml();
      $("kpis").innerHTML = trendKpis().map(kpiHtml).join("");
      wireTrendPage();
      drawPicks();
      drawTrend(animate);
    }
    wireTabLinks();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  Dash.oil = {
    // Draws the page for `topicId` (one of the Oil and Africa tabs) into `container`.
    render,
  };
})();
