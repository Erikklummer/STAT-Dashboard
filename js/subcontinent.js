/*
 * subcontinent.js — the "Subcontinent immigration" page: people from India,
 * Pakistan, Nepal, Bangladesh and Sri Lanka moving to Denmark.
 *
 * Erik asked for this in December 2026: how much faster immigration from the
 * subcontinent has grown since 2019 than immigration from the rest of the
 * world, what kind of work the newcomers do, and what they earn. One page to
 * scroll (like Dating app inequality), in four parts:
 *
 *   Growth since 2019   people of each origin living in Denmark, and the fastest-growing origins
 *   Why they come       arrivals by residence permit (work, study, family …)
 *   What work they do   job level and industry of those in work
 *   What they earn      what those jobs pay, against the pay limit for work permits
 *
 * The numbers are in js/data/subcontinent.js (Statistics Denmark, made by
 * tools/build-subcontinent.js).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.SUBCONTINENT_DATA;
  const DST = "https://www.statistikbanken.dk/";
  const table = (id) => '<a href="' + DST + id + '" target="_blank" rel="noopener">' + id + "</a>";

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const kr = (n) => num(Math.round(n / 100) * 100) + " kr";
  const pct = (n, d = 0) => num(n, d) + "%";
  const growth = (a, b) => (b / a - 1) * 100;
  const plus = (v) => (v >= 0 ? "+" : "−") + num(Math.abs(v)) + "%";
  const color = (name) => Dash.cssColor(name) || "#888";
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  // Each country keeps its colour on every chart.
  const GROUP = {
    IND: { name: "India", c: "--c2" },
    PAK: { name: "Pakistan", c: "--c1" },
    NEP: { name: "Nepal", c: "--c4" },
    BGD: { name: "Bangladesh", c: "--series-6" },
    SRI: { name: "Sri Lanka", c: "--c5" },
    SUB: { name: "Subcontinent, all", c: "--text" },
    REST: { name: "All other origins", c: "--series-8" },
    RESTX: { name: "All other origins, without Ukraine", c: "--series-8", dash: [5, 4] },
    DK: { name: "Danish origin", c: "--series-8" },
    NW: { name: "All non-Western immigrants", c: "--series-9" },
    W: { name: "All Western immigrants", c: "--series-12" },
  };
  const COUNTRY_IDS = ["IND", "PAK", "NEP", "BGD", "SRI"];

  function palette() {
    const t = Dash.chartTheme();
    const col = {};
    Object.keys(GROUP).forEach((k) => (col[k] = color(GROUP[k].c)));
    return { ...t, col, muted: t.textSecondary };
  }

  /* ---------- Chart.js add-ons ---------- */

  // A dashed vertical line at a category with a label: { at, text }.
  const marker = {
    id: "scMarker",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      o.items.forEach((m) => {
        const x = scales.x.getPixelForValue(m.at);
        if (!Number.isFinite(x) || x < a.left || x > a.right) return;
        ctx.strokeStyle = o.color;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, a.top + 14);
        ctx.lineTo(x, a.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = o.color;
        ctx.font = "500 12px " + Dash.chartFont().family;
        ctx.textBaseline = "top";
        ctx.textAlign = m.align || "left";
        ctx.fillText(m.text, x + (m.align === "right" ? -6 : 6), a.top);
      });
      ctx.restore();
    },
  };

  // Vertical lines across a horizontal bar chart at x values: { items: [{ x, text, color }] }.
  const xLines = {
    id: "scXLines",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      o.items.forEach((l, i) => {
        const x = scales.x.getPixelForValue(l.x);
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, a.top);
        ctx.lineTo(x, a.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = l.color;
        ctx.font = "600 11px " + Dash.chartFont().family;
        ctx.textBaseline = "bottom";
        ctx.textAlign = "center";
        ctx.fillText(l.text, x, a.top - 4 - (i % 2) * 14);
      });
      ctx.restore();
    },
  };

  // A number at the end of each horizontal bar: { format(value, index), color }.
  const barEnds = {
    id: "scBarEnds",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(chart.data.datasets.length - 1);
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      meta.data.forEach((bar, i) => {
        const text = o.format(i);
        if (!text) return;
        ctx.fillStyle = o.color;
        ctx.fillText(text, Math.max(bar.x, bar.base) + 6, bar.y);
      });
      ctx.restore();
    },
  };

  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([marker, xLines, barEnds]);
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
  // "2016 Q1" -> "2016" on the axis (other quarters unlabelled).
  const yearTick = (labels) => (v, i) => (labels[i] && labels[i].endsWith("Q1") ? labels[i].slice(0, 4) : "");

  /* ---------- The page's state (kept while the page is open) ---------- */

  const state = {
    measure: "index", // "index" (2019 Q1 = 100) or "people"
    who: "all", // "all": immigrants and their children born here; "born": immigrants only
    lines: new Set(["SUB", "IND", "PAK", "NEP", "BGD", "SRI", "REST", "RESTX"]),
    arrivalsOf: "SUB",
    arrivalsBy: "quarter",
    jobsYear: "2025",
    industryOf: "NEP",
  };

  /* ---------- 1. Growth since 2019 ---------- */

  const popSeries = () => D().population[state.who];
  const baseIndex = () => D().population.quarters.indexOf(D().population.base);
  const lastIndex = () => D().population.quarters.length - 1;
  const growthOf = (key) => growth(popSeries()[key][baseIndex()], popSeries()[key][lastIndex()]);
  const whoText = () => (state.who === "all" ? "immigrants and their children born in Denmark" : "immigrants (people born abroad)");

  function growthKpis() {
    const s = popSeries();
    const b = baseIndex();
    const l = lastIndex();
    const fastest = COUNTRY_IDS.slice().sort((x, y) => growthOf(y) - growthOf(x))[0];
    const q = D().population.quarters;
    return [
      { label: "Subcontinent origin", value: plus(growthOf("SUB")), meta: num(s.SUB[b]) + " → " + num(s.SUB[l]) + " people, " + q[b] + " to " + q[l] },
      { label: "All other origins", value: plus(growthOf("REST")), meta: num(s.REST[b]) + " → " + num(s.REST[l]) + " people (everyone not of Danish origin)" },
      {
        label: "Other origins without Ukraine",
        value: plus(growthOf("RESTX")),
        meta: "Ukrainians fleeing the war (from 2022) are " + pct((100 * (s.REST[l] - s.REST[b] - (s.RESTX[l] - s.RESTX[b]))) / (s.REST[l] - s.REST[b])) + " of the other origins' growth",
      },
      { label: GROUP[fastest].name, value: num(s[fastest][l] / s[fastest][b], 1) + "×", meta: "the fastest-growing: " + num(s[fastest][b]) + " → " + num(s[fastest][l]) + " people" },
    ];
  }

  function growthChart(p, animate) {
    const q = D().population.quarters;
    const s = popSeries();
    const b = baseIndex();
    const index = state.measure === "index";
    const order = ["REST", "RESTX", "SUB", ...COUNTRY_IDS];
    const datasets = order
      .filter((k) => state.lines.has(k))
      .map((k) => ({
        label: GROUP[k].name,
        data: s[k].map((v) => (index ? Math.round((v / s[k][b]) * 1000) / 10 : v)),
        borderColor: p.col[k],
        backgroundColor: p.col[k],
        borderWidth: k === "SUB" ? 3.5 : 2.25,
        borderDash: GROUP[k].dash || [],
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.3,
        cubicInterpolationMode: "monotone",
      }));
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.dataset.label + ": " + (index ? num(c.parsed.y, 1) : num(c.parsed.y)) } };
    o.plugins.scMarker = { color: p.textSecondary, items: [{ at: D().population.base, text: "1 January 2019" + (index ? " = 100" : "") }] };
    o.scales = {
      x: { type: "category", grid: { display: false }, border: { color: p.grid }, ticks: ticks(p, { autoSkip: false, maxRotation: 0, callback: yearTick(q) }) },
      y: {
        type: index ? "logarithmic" : "linear",
        min: index ? undefined : 0,
        grid: { color: p.grid, drawTicks: false },
        border: { display: false },
        title: axisTitle(p, index ? "Index, 1 January 2019 = 100 (log scale)" : "People living in Denmark"),
        ticks: ticks(p, index ? { callback: (v) => ([25, 50, 75, 100, 150, 200, 300, 400, 500].includes(v) ? v : "") } : { callback: (v) => num(v) }),
      },
    };
    return { type: "line", data: { labels: q, datasets }, options: o };
  }

  function rankingRows() {
    const k = state.who;
    return D()
      .ranking.rows.map((r) => ({ ...r, g: growth(r[k][0], r[k][1]) }))
      .filter((r) => r[k][1] >= 5000)
      .sort((a, b) => b.g - a.g)
      .slice(0, 20);
  }

  function rankingChart(p, animate) {
    const rows = rankingRows();
    const subColor = (name) => {
      const id = COUNTRY_IDS.find((c) => GROUP[c].name === name);
      return id ? p.col[id] : p.text;
    };
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding.right = 60;
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      callbacks: { label: (c) => " " + plus(rows[c.dataIndex].g) + ": " + num(rows[c.dataIndex][state.who][0]) + " → " + num(rows[c.dataIndex][state.who][1]) + " people" },
    };
    o.plugins.scBarEnds = { color: p.text, format: (i) => plus(rows[i].g) };
    o.scales = {
      x: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => "+" + v + "%" }), title: axisTitle(p, "Growth since 1 January 2019") },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, autoSkip: false, font: (c) => ({ ...Dash.chartFont(), weight: rows[c.index] && rows[c.index].sub ? "700" : "400" }) } },
    };
    return {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [{ data: rows.map((r) => Math.round(r.g)), backgroundColor: rows.map((r) => (r.sub ? subColor(r.name) : Dash.withAlpha(p.textSecondary, 0.35))), borderRadius: 2, barPercentage: 0.8 }],
      },
      options: o,
    };
  }

  /* ---------- 2. Why they come ---------- */

  // The permit groups shown, with the codes they add up (see the build script).
  const REASONS = [
    { id: "work", name: "Work (pay limit, fast-track …)", c: "--c1", keys: ["work"] },
    { id: "workFamily", name: "Family of workers", c: "--c1", a: 0.45, keys: ["workFamily"] },
    { id: "study", name: "Study", c: "--c3", keys: ["study"] },
    { id: "studyFamily", name: "Family of students", c: "--c3", a: 0.45, keys: ["studyFamily"] },
    { id: "family", name: "Family reunification", c: "--c2", keys: ["family"] },
    { id: "eu", name: "EU/EEA rules", c: "--series-8", keys: ["eu"] },
    { id: "ukraine", name: "Ukraine special act", c: "--c5", keys: ["ukraine"] },
    { id: "asylum", name: "Asylum and other", c: "--series-9", keys: ["asylum", "other"] },
  ];
  const reasonColor = (p, r) => (r.a ? Dash.withAlpha(color(r.c), r.a) : color(r.c));
  const ARRIVAL_GROUPS = ["SUB", ...COUNTRY_IDS, "REST"];
  const arrivalName = (g) => (g === "SUB" ? "Subcontinent" : g === "REST" ? "Rest of the world" : GROUP[g].name);

  // Arrivals of group g in period i (by year or quarter), by permit group.
  function arrivals(g, by) {
    const a = D().arrivals;
    const src = (by === "year" ? a.perYear : a.perQuarter)[g];
    const labels = by === "year" ? a.years.map(String) : a.quarters;
    return { labels, values: Object.fromEntries(REASONS.map((r) => [r.id, labels.map((_, i) => sum(r.keys.map((k) => src[k][i])))])) };
  }
  const totalAt = (vals, i) => sum(REASONS.map((r) => vals[r.id][i]));
  const yearTotal = (g, year) => {
    const { labels, values } = arrivals(g, "year");
    return totalAt(values, labels.indexOf(String(year)));
  };
  // Jan-Sep (first three quarters) of a year.
  const firstThree = (g, year) => {
    const { labels, values } = arrivals(g, "quarter");
    return sum([1, 2, 3].map((n) => labels.indexOf(year + " Q" + n)).filter((i) => i >= 0).map((i) => totalAt(values, i)));
  };

  function arrivalKpis() {
    const y0 = 2019;
    const y1 = D().arrivals.years[D().arrivals.years.length - 1];
    const sub1 = yearTotal("SUB", y1);
    const all = (y) => yearTotal("SUB", y) + yearTotal("REST", y);
    const v = arrivals("SUB", "year");
    const i1 = v.labels.indexOf(String(y1));
    const students = v.values.study[i1] + v.values.studyFamily[i1];
    const last = D().arrivals.quarters[D().arrivals.quarters.length - 1];
    const lastYear = +last.slice(0, 4);
    const ytd = firstThree("SUB", lastYear);
    const before = firstThree("SUB", lastYear - 1);
    return [
      { label: "Arrivals from the subcontinent, " + y1, value: num(sub1), meta: num(sub1 / yearTotal("SUB", y0), 1) + "× as many as in " + y0 + " (" + num(yearTotal("SUB", y0)) + "); rest of the world " + plus(growth(yearTotal("REST", y0), yearTotal("REST", y1))) },
      { label: "Share of all arrivals", value: pct((100 * sub1) / all(y1), 1), meta: "of foreigners moving to Denmark in " + y1 + ", up from " + pct((100 * yearTotal("SUB", y0)) / all(y0), 1) + " in " + y0 },
      { label: "Came to study, or with a student", value: pct((100 * students) / sub1), meta: "of the subcontinent's arrivals in " + y1 + " (" + num(students) + " people)" },
      { label: "Jan to Sep " + lastYear, value: plus(growth(before, ytd)), meta: num(ytd) + " arrivals, against " + num(before) + " in the same months of " + (lastYear - 1) + ", after tighter rules for students" },
    ];
  }

  function arrivalsChart(p, animate) {
    const by = state.arrivalsBy;
    const { labels, values } = arrivals(state.arrivalsOf, by);
    const shown = REASONS.filter((r) => values[r.id].some((v) => v > 0));
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      itemSort: (a, b) => b.datasetIndex - a.datasetIndex,
      filter: (c) => c.parsed.y > 0,
      callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.y), footer: (items) => (items.length ? "Total: " + num(totalAt(values, items[0].dataIndex)) : "") },
    };
    if (by === "quarter")
      o.plugins.scMarker = {
        color: p.textSecondary,
        items: [
          { at: "2025 Q2", text: "May 2025: tighter rules for students", align: "right" },
        ],
      };
    o.scales = {
      x: { stacked: true, grid: { display: false }, border: { color: p.grid }, ticks: ticks(p, by === "quarter" ? { autoSkip: false, maxRotation: 0, callback: yearTick(labels) } : { maxRotation: 0 }) },
      y: { stacked: true, beginAtZero: true, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => num(v) }), title: axisTitle(p, "People moving to Denmark, per " + by) },
    };
    return {
      type: "bar",
      data: { labels, datasets: shown.map((r) => ({ label: r.name, data: values[r.id], backgroundColor: reasonColor(p, r), borderWidth: 0, barPercentage: by === "quarter" ? 0.9 : 0.75, categoryPercentage: 0.9 })) },
      options: o,
    };
  }

  function mixChart(p, animate) {
    const year = D().arrivals.years[D().arrivals.years.length - 1];
    const groups = ARRIVAL_GROUPS.filter((g) => g !== "SUB").concat("SUB");
    const order = [...COUNTRY_IDS, "SUB", "REST"];
    const shares = (g) => {
      const { labels, values } = arrivals(g, "year");
      const i = labels.indexOf(String(year));
      const t = totalAt(values, i);
      return Object.fromEntries(REASONS.map((r) => [r.id, (100 * values[r.id][i]) / t]));
    };
    const s = Object.fromEntries(groups.map((g) => [g, shares(g)]));
    const o = base(p, animate);
    o.indexAxis = "y";
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.x, 1) + "%" } };
    o.scales = {
      x: { stacked: true, min: 0, max: 100, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { stepSize: 20, callback: (v) => v + "%" }) },
      y: { stacked: true, grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: (c) => ({ ...Dash.chartFont(), weight: order[c.index] === "SUB" ? "700" : "400" }) } },
    };
    return {
      type: "bar",
      data: {
        labels: order.map((g) => arrivalName(g) + " (" + num(yearTotal(g, year)) + ")"),
        datasets: REASONS.map((r) => ({ label: r.name, data: order.map((g) => Math.round(s[g][r.id] * 10) / 10), backgroundColor: reasonColor(p, r), borderWidth: 0, barPercentage: 0.75 })),
      },
      options: o,
    };
  }

  /* ---------- 3. What work they do ---------- */

  // DST's job levels (socio-economic status), from the most to the least skilled.
  const LEVELS = [
    { id: "manager", name: "Managers", c: "--c3" },
    { id: "high", name: "Highest level (engineers, doctors, IT, teachers)", c: "--c1" },
    { id: "middle", name: "Middle level (technicians, nurses)", c: "--series-6" },
    { id: "basic", name: "Basic level (shop, office, care, drivers)", c: "--c2" },
    { id: "elementary", name: "No special skills needed (cleaning, kitchen help)", c: "--c4" },
    { id: "self", name: "Self-employed", c: "--series-9" },
    { id: "unknown", name: "Level not stated", c: "--tick-off" },
  ];
  const JOB_GROUPS = [...COUNTRY_IDS, "NW", "W", "DK"];
  const levelShares = (g, year) => {
    const l = D().jobs.levels[year][g];
    const t = sum(Object.values(l));
    return { total: t, share: Object.fromEntries(LEVELS.map((x) => [x.id, (100 * l[x.id]) / t])) };
  };

  function jobKpis() {
    const y = "2025";
    const e = D().employment[y];
    const top = (g) => levelShares(g, y).share.high + levelShares(g, y).share.manager;
    const s = D().jobs.share;
    const biggest = (g) => Object.entries(s[g]).filter(([k]) => k !== "other").sort((a, b) => b[1] - a[1])[0];
    const industryName = (id) => D().jobs.industries.find((x) => x.id === id).name;
    const pak = biggest("PAK");
    return [
      { label: "In work, Nepal", value: pct(e.NEP), meta: "of immigrants from Nepal aged 16 to 64 (Nov " + y + "); all immigrants " + pct(e.ALL) },
      { label: "India: top-level jobs", value: pct(top("IND")), meta: "of employed Indian immigrants are managers or at the highest level; Danish origin " + pct(top("DK")) },
      { label: "Nepal: jobs with no special skills", value: pct(levelShares("NEP", y).share.elementary), meta: "of employed Nepali immigrants; Danish origin " + pct(levelShares("DK", y).share.elementary) },
      { label: "Pakistan: " + industryName(pak[0]).toLowerCase(), value: pct(pak[1]), meta: "of employed Pakistani immigrants work in " + industryName(pak[0]).toLowerCase() + "; Danish origin " + pct(s.DK[pak[0]], 1) },
    ];
  }

  function levelChart(p, animate) {
    const y = state.jobsYear;
    const sh = Object.fromEntries(JOB_GROUPS.map((g) => [g, levelShares(g, y)]));
    const o = base(p, animate);
    o.indexAxis = "y";
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.x, 1) + "%" } };
    o.scales = {
      x: { stacked: true, min: 0, max: 100, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { stepSize: 20, callback: (v) => v + "%" }), title: axisTitle(p, "Share of employed people, end of November " + y) },
      y: { stacked: true, grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    const label = (g) => GROUP[g].name.replace("All non-Western immigrants", "Non-Western immigrants").replace("All Western immigrants", "Western immigrants") + " (" + num(sh[g].total) + ")";
    return {
      type: "bar",
      data: {
        labels: JOB_GROUPS.map(label),
        datasets: LEVELS.map((l) => ({ label: l.name, data: JOB_GROUPS.map((g) => Math.round(sh[g].share[l.id] * 10) / 10), backgroundColor: color(l.c), borderWidth: 0, barPercentage: 0.75 })),
      },
      options: o,
    };
  }

  function industryChart(p, animate) {
    const g = state.industryOf;
    const s = D().jobs.share;
    const list = D()
      .jobs.industries.filter((x) => x.id !== "other")
      .sort((a, b) => s[g][b.id] - s[g][a.id])
      .slice(0, 10);
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding.right = 120;
    o.interaction = { mode: "index", intersect: false, axis: "y" };
    o.plugins.tooltip = {
      ...o.plugins.tooltip,
      callbacks: {
        label: (c) => " " + c.dataset.label + ": " + num(c.parsed.x, 1) + "%",
        footer: (items) => (items.length && list[items[0].dataIndex].pay ? "Average full-time pay in the industry: " + kr(list[items[0].dataIndex].pay) + " a month" : ""),
      },
    };
    o.plugins.scBarEnds = { color: p.textSecondary, format: (i) => (list[i].pay ? num(Math.round(list[i].pay / 1000)) + "k kr/month" : "") };
    o.scales = {
      x: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => v + "%" }), title: axisTitle(p, "Share of employed people, end of November 2025") },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    return {
      type: "bar",
      data: {
        labels: list.map((x) => x.name),
        datasets: [
          { label: GROUP.DK.name, data: list.map((x) => s.DK[x.id]), backgroundColor: Dash.withAlpha(p.textSecondary, 0.35), borderWidth: 0, barPercentage: 0.85, categoryPercentage: 0.8 },
          { label: GROUP[g].name, data: list.map((x) => s[g][x.id]), backgroundColor: p.col[g], borderWidth: 0, barPercentage: 0.85, categoryPercentage: 0.8 },
        ],
      },
      options: o,
    };
  }

  /* ---------- 4. What they earn ---------- */

  // Estimated full-time pay per month: each job level's Danish average pay,
  // weighted by how many hold a job at that level (self-employed and
  // "not stated" left out).
  const PAID = ["manager", "high", "middle", "basic", "elementary"];
  function estimatedPay(g) {
    const l = D().jobs.levels["2025"][g];
    const n = sum(PAID.map((k) => l[k]));
    return sum(PAID.map((k) => l[k] * D().pay.levels[k])) / n;
  }
  const PAY_GROUPS = [...COUNTRY_IDS, "NW", "W", "DK"];

  function payKpis() {
    const pay = D().pay;
    const nep = estimatedPay("NEP");
    const ind = estimatedPay("IND");
    return [
      { label: "Men of Indian origin, income", value: num(pay.indiaMen) + " kr", meta: "a year before tax, age 20 to 59, 2023: the highest of any origin; men of Danish origin " + num(pay.danishMen) + " kr" },
      { label: "Pay limit for a work permit", value: num(pay.payLimit) + " kr", meta: "a year from 1 Jan 2026 (" + num(Math.round(pay.payLimit / 12)) + " kr a month); the supplementary scheme needs " + num(pay.supplementary) + " kr" },
      { label: "Estimate: India", value: kr(ind), meta: "a month for full-time work in the jobs Indian immigrants hold (Danish average for each job level)" },
      { label: "Estimate: Nepal", value: kr(nep), meta: "a month full-time; many Nepali students work part-time, so they earn less in a year" },
    ];
  }

  function payChart(p, animate) {
    const pay = D().pay;
    const rows = PAY_GROUPS.map((g) => ({ g, v: estimatedPay(g) })).sort((a, b) => b.v - a.v);
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding = { right: 90, top: 40 };
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " About " + kr(c.parsed.x) + " a month (estimate)" } };
    o.plugins.scBarEnds = { color: p.text, format: (i) => num(Math.round(rows[i].v / 100) * 100) + " kr" };
    o.plugins.scXLines = {
      items: [
        { x: pay.payLimit / 12, text: "Pay limit " + num(Math.round(pay.payLimit / 12)), color: p.text },
        { x: pay.supplementary / 12, text: "Supplementary " + num(Math.round(pay.supplementary / 12)), color: p.textSecondary },
      ],
    };
    o.scales = {
      x: { min: 30000, max: 60000, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { stepSize: 5000, callback: (v) => num(v / 1000) + "k" }), title: axisTitle(p, "kr a month, full-time, before tax (incl. pension)") },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    return {
      type: "bar",
      data: { labels: rows.map((r) => GROUP[r.g].name), datasets: [{ data: rows.map((r) => Math.round(r.v)), backgroundColor: rows.map((r) => p.col[r.g]), borderWidth: 0, borderRadius: 2, barPercentage: 0.75 }] },
      options: o,
    };
  }

  function levelPayChart(p, animate) {
    const pay = D().pay.levels;
    const list = LEVELS.filter((l) => pay[l.id]);
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding.right = 90;
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + kr(c.parsed.x) + " a month" } };
    o.plugins.scBarEnds = { color: p.text, format: (i) => num(pay[list[i].id]) + " kr" };
    o.scales = {
      x: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => num(v / 1000) + "k" }), title: axisTitle(p, "kr a month, full-time, before tax (incl. pension), 2025") },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    return {
      type: "bar",
      data: { labels: list.map((l) => l.name), datasets: [{ data: list.map((l) => pay[l.id]), backgroundColor: list.map((l) => color(l.c)), borderWidth: 0, borderRadius: 2, barPercentage: 0.7 }] },
      options: o,
    };
  }

  /* ---------- The Wolt tab: food delivery couriers ---------- */

  const W = () => Dash.WOLT_DATA;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // "2019-10" + i months -> "Oct 2019".
  function monthLabels() {
    const pr = W().payroll;
    let [y, m] = pr.first.split("-").map(Number);
    return pr.people.map(() => {
      const label = MONTHS[m - 1] + " " + y;
      m += 1;
      if (m > 12) (m = 1), (y += 1);
      return label;
    });
  }
  const NAT = {
    dk: { name: "Danish", c: "--series-8" },
    eu: { name: "Other EU/EEA country", c: "--c3" },
    non: { name: "Outside the EU/EEA", c: "--c2" },
    other: { name: "Other countries (not split by the survey)", c: "--tick-off" },
    unknown: { name: "Don't know / missing", c: "--rule" },
  };
  const SUB_NAMES = { Pakistan: "PAK", Bangladesh: "BGD", India: "IND", Nepal: "NEP", "Sri Lanka": "SRI" };

  function woltKpis() {
    const pr = W().payroll;
    const labels = monthLabels();
    const l = pr.people.length - 1;
    const jan23 = labels.indexOf("Jan 2023");
    const hours = (37 * pr.fte[l]) / pr.people[l];
    const st = W().study;
    return [
      { label: "On Wolt's payroll, " + labels[l], value: num(pr.people[l]), meta: "people, mostly couriers (Wolt's office has about 400 staff); " + num(pr.people[jan23]) + " in Jan 2023, the first month couriers were counted (" + plus(growth(pr.people[jan23], pr.people[l])) + ")" },
      { label: "Full-time equivalents", value: num(pr.fte[l]), meta: "about " + num(hours) + " hours a week per person on average: for most it is a side job" },
      { label: "Regular couriers, 2022", value: "≈" + st.regulars2022.couriers + "%", meta: "of couriers worked close to full-time and did ≈" + st.regulars2022.hours + "% of all hours (≈" + st.regularsEarly.couriers + "% and " + st.regularsEarly.hours + "% in the first years)" },
      { label: "Regulars with a foreign nationality", value: pct(100 - st.regularsNationality.dk), meta: "of the couriers who work close to full-time (2017 to 2022); in 2021 " + W().survey2021.rows[0][1] + "% of all couriers said they were Danish" },
    ];
  }

  function payrollChart(p, animate) {
    const pr = W().payroll;
    const labels = monthLabels();
    const o = base(p, animate);
    o.interaction = { mode: "index", intersect: false };
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.y) } };
    o.plugins.scMarker = { color: p.textSecondary, items: [{ at: "Jan 2023", text: "Jan 2023: couriers counted as employees for tax", align: "right" }] };
    o.scales = {
      x: { type: "category", grid: { display: false }, border: { color: p.grid }, ticks: ticks(p, { autoSkip: false, maxRotation: 0, callback: (v, i) => (labels[i].startsWith("Jan") ? labels[i].slice(4) : "") }) },
      y: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => num(v) }), title: axisTitle(p, "People / full-time equivalents") },
    };
    const line = (label, data, col, width) => ({ label, data, borderColor: col, backgroundColor: col, borderWidth: width, pointRadius: 0, pointHoverRadius: 4, stepped: false, tension: 0 });
    return {
      type: "line",
      data: { labels, datasets: [line("People on the payroll", pr.people, p.col.SUB, 2.75), line("Full-time equivalents (årsværk)", pr.fte, p.col.NW, 2)] },
      options: o,
    };
  }

  function nationalityChart(p, animate) {
    const rows = W().survey2021.rows;
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding.right = 50;
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.parsed.x + "% of the couriers asked" } };
    o.plugins.scBarEnds = { color: p.text, format: (i) => rows[i][1] + "%" };
    o.scales = {
      x: { min: 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => v + "%" }), title: axisTitle(p, "Share of " + num(W().survey2021.respondents) + " couriers asked, 2021") },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, autoSkip: false, font: (c) => ({ ...Dash.chartFont(), weight: rows[c.index] && SUB_NAMES[rows[c.index][0]] ? "700" : "400" }) } },
    };
    const col = (r) => (SUB_NAMES[r[0]] ? p.col[SUB_NAMES[r[0]]] : Dash.withAlpha(color(NAT[r[2]].c), r[2] === "dk" ? 0.9 : 0.55));
    return {
      type: "bar",
      data: { labels: rows.map((r) => r[0]), datasets: [{ data: rows.map((r) => r[1]), backgroundColor: rows.map(col), borderWidth: 0, borderRadius: 2, barPercentage: 0.8 }] },
      options: o,
    };
  }

  function shiftChart(p, animate) {
    const s = W().survey2021.rows;
    const all = { dk: 0, eu: 0, non: 0, other: 0, unknown: 0 };
    s.forEach((r) => (all[r[2]] += r[1]));
    const reg = W().study.regularsNationality;
    const regular = { dk: reg.dk, eu: reg.eu, non: reg.non, other: 0, unknown: Math.round((100 - reg.dk - reg.eu - reg.non) * 10) / 10 };
    const groups = [
      ["All couriers, 2021 (survey)", all],
      ["Regular couriers, 2017–2022 (Wolt's data)", regular],
    ];
    const o = base(p, animate);
    o.indexAxis = "y";
    o.plugins.tooltip = { ...o.plugins.tooltip, filter: (c) => c.parsed.x > 0, callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.x, 1) + "%" } };
    o.scales = {
      x: { stacked: true, min: 0, max: 100, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { stepSize: 20, callback: (v) => v + "%" }) },
      y: { stacked: true, grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    return {
      type: "bar",
      data: {
        labels: groups.map((g) => g[0]),
        datasets: Object.keys(NAT).map((k) => ({ label: NAT[k].name, data: groups.map((g) => g[1][k]), backgroundColor: color(NAT[k].c), borderWidth: 0, barPercentage: 0.6 })),
      },
      options: o,
    };
  }

  function segmentChart(p, animate) {
    const seg = W().study.segments;
    const o = base(p, animate);
    o.indexAxis = "y";
    o.layout.padding.right = 50;
    o.plugins.tooltip = { ...o.plugins.tooltip, callbacks: { label: (c) => " " + c.dataset.label + ": " + num(c.parsed.x, 1) + "%", footer: (items) => (items.length ? num(seg[items[0].dataIndex].n) + " couriers, " + num(seg[items[0].dataIndex].weekly, 1) + " hours a week on average" : "") } };
    o.scales = {
      x: { min: 0, max: 60, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: ticks(p, { callback: (v) => v + "%" }) },
      y: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font: Dash.chartFont() } },
    };
    return {
      type: "bar",
      data: {
        labels: seg.map((s) => s.name),
        datasets: [
          { label: "Share of couriers", data: seg.map((s) => s.couriers), backgroundColor: Dash.withAlpha(p.textSecondary, 0.4), borderWidth: 0, barPercentage: 0.85, categoryPercentage: 0.75 },
          { label: "Share of all hours worked", data: seg.map((s) => s.hours), backgroundColor: p.col.IND, borderWidth: 0, barPercentage: 0.85, categoryPercentage: 0.75 },
        ],
      },
      options: o,
    };
  }

  /* ---------- The cards ---------- */

  const exact = '<span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span>';
  const estimate = '<span class="sg-badge is-read" title="Worked out here from Statistics Denmark\'s numbers; see the note">Estimate</span>';
  const src = (badge, text) => '<p class="sg-source">' + badge + "<span>" + text + "</span></p>";

  const CARDS = {
    growth: {
      title: () => (state.measure === "index" ? "Growth of each origin group since 2019" : "People of each origin living in Denmark"),
      sub: () =>
        "Counting " + whoText() + ", on the 1st of each quarter. " + (state.measure === "index" ? "1 January 2019 = 100, so 300 means three times as many. " : "") + "Click a name to show or hide its line.",
      height: 480,
      chart: growthChart,
      controls: () =>
        segmented("measure", "Show", [["index", "Growth since 2019"], ["people", "Number of people"]], state.measure) +
        segmented("who", "Who", [["all", "With children born here"], ["born", "Born abroad only"]], state.who),
      picks: () => ["SUB", ...COUNTRY_IDS, "REST", "RESTX"],
      source: () =>
        src(exact, "<b>Source:</b> Statistics Denmark, " + table("FOLK1C") + " (population on the 1st of each quarter by country of origin). <b>Period:</b> " + D().population.quarters[0] + " to " + D().population.quarters[lastIndex()] + ". Subcontinent = India, Pakistan, Nepal, Bangladesh, Sri Lanka, Bhutan and the Maldives. \"All other origins\" = everyone not of Danish origin."),
    },
    ranking: {
      title: () => "The fastest-growing origins since 2019",
      sub: () => "Growth from 1 January 2019 to " + D().ranking.to + ", " + whoText() + ". Origins with at least 5,000 people. The subcontinent's countries in colour.",
      height: 560,
      chart: rankingChart,
      source: () => src(exact, "<b>Source:</b> Statistics Denmark, " + table("FOLK1C") + ". <b>Period:</b> " + D().ranking.from + " and " + D().ranking.to + ". Ukraine's jump is people fleeing the war (from 2022)."),
    },
    arrivals: {
      title: () => (state.arrivalsOf === "REST" ? "Why people from the rest of the world moved to Denmark" : "Why people from " + (state.arrivalsOf === "SUB" ? "the subcontinent" : GROUP[state.arrivalsOf].name) + " moved to Denmark"),
      sub: () => "Foreign citizens moving to Denmark, by the residence permit they came on" + (state.arrivalsBy === "quarter" ? ", per quarter (the newest quarters are provisional)." : ", per year."),
      height: 460,
      chart: arrivalsChart,
      controls: () =>
        segmented("arrivalsOf", "Citizens of", ARRIVAL_GROUPS.map((g) => [g, arrivalName(g)]), state.arrivalsOf) +
        segmented("arrivalsBy", "Per", [["quarter", "Quarter"], ["year", "Year"]], state.arrivalsBy),
      legend: (p) => REASONS.map((r) => boxKey(r.name, reasonColor(p, r))),
      source: () =>
        src(exact, "<b>Source:</b> Statistics Denmark, " + table("VAN8A") + " (per year) and " + table("VAN8K") + " (per quarter, provisional). <b>Period:</b> " + D().arrivals.years[0] + " to " + D().arrivals.quarters[D().arrivals.quarters.length - 1] + '. On 2 May 2025 students at private (not state-approved) colleges lost the right to work, to bring family and to stay and look for a job after graduating (<a href="https://uim.dk/nyhedsarkiv/2026/juni/markant-fald-i-opholdstilladelser-til-studerende-fra-nepal-og-bangladesh/" target="_blank" rel="noopener">Ministry of Immigration, June 2026</a>).'),
    },
    mix: {
      title: () => "What permit they came on, " + D().arrivals.years[D().arrivals.years.length - 1],
      sub: () => "Share of each country's arrivals in the year, by residence permit. The number of arrivals in brackets.",
      height: 380,
      chart: mixChart,
      legend: (p) => REASONS.map((r) => boxKey(r.name, reasonColor(p, r))),
      source: () => src(exact, "<b>Source:</b> Statistics Denmark, " + table("VAN8A") + ". <b>Period:</b> " + D().arrivals.years[D().arrivals.years.length - 1] + ". Nordic citizens need no permit and are not counted."),
    },
    levels: {
      title: () => "The level of the jobs they hold",
      sub: () => "Employed immigrants by the skill level of their job (Statistics Denmark's job levels), end of November " + state.jobsYear + ". The number employed in brackets.",
      height: 440,
      chart: levelChart,
      controls: () => segmented("jobsYear", "Year", D().jobs.years.map((y) => [y, y]), state.jobsYear),
      legend: () => LEVELS.map((l) => boxKey(l.name, color(l.c))),
      source: () =>
        src(exact, "<b>Source:</b> Statistics Denmark, " + table("RAS508") + " (employed immigrants by country of origin, job level and industry). <b>Period:</b> end of November " + state.jobsYear + ". Immigrants only (born abroad); Danish origin for comparison. The levels follow the occupation codes (DISCO): highest level = major group 2, middle = 3, basic = 4 to 8, no special skills = 9."),
    },
    industries: {
      title: () => "Where immigrants from " + GROUP[state.industryOf].name + " work",
      sub: () => "The ten biggest industries for employed immigrants from " + GROUP[state.industryOf].name + ", next to people of Danish origin, end of November 2025. On the right: the industry's average full-time pay.",
      height: 440,
      chart: industryChart,
      controls: () => segmented("industryOf", "Born in", COUNTRY_IDS.map((g) => [g, GROUP[g].name]), state.industryOf),
      legend: (p) => [boxKey(GROUP[state.industryOf].name, p.col[state.industryOf]), boxKey(GROUP.DK.name, Dash.withAlpha(p.textSecondary, 0.35))],
      source: () => src(exact, "<b>Source:</b> Statistics Denmark, " + table("RAS508") + " (jobs) and " + table("LONS7020") + " (pay: standardised monthly earnings, all employees in the industry). <b>Period:</b> 2025. \"Cleaning, temp agencies and other support services\" is DB25 group O (administrative and support services)."),
    },
    pay: {
      title: () => "What their jobs pay: an estimate",
      sub: () => "Full-time pay a month if each person earned the Danish average for their job level, 2025. The dashed lines are the pay limits for a work permit in 2026, as a month.",
      height: 400,
      chart: payChart,
      source: () =>
        src(
          estimate,
          "<b>Source:</b> Statistics Denmark, " + table("RAS508") + " (job levels of employed immigrants, Nov 2025) and " + table("LONS20") + " (standardised monthly earnings by occupation, 2025); pay limits: SIRI via " +
            '<a href="https://www.danskindustri.dk/vi-radgiver-dig/personale/nyhedsarkiver---personaleforhold/nyheder-personalejura/2026/1/positivlister-belobsgranser-og-gebyrsatser-pr.-1.-januar-2026" target="_blank" rel="noopener">Dansk Industri</a>. ' +
            "<b>Period:</b> 2025. Statistics Denmark does not publish pay by country of origin, so this shows what the jobs pay, not what each person earns: it leaves out self-employed people and jobs with no level stated, part-time work, and pay differences within a level.",
        ),
    },
    levelPay: {
      title: () => "What each job level pays in Denmark",
      sub: () => "Average full-time pay a month for all employees, by the level of the job, 2025. This is what the estimate above is built from.",
      height: 280,
      chart: levelPayChart,
      source: () => src(exact, "<b>Source:</b> Statistics Denmark, " + table("LONS20") + " (standardised monthly earnings incl. pension, all sectors). <b>Period:</b> 2025. Basic level = occupation groups 4 to 8, weighted by how many work in each."),
    },
    payroll: {
      title: () => "People on Wolt's payroll in Denmark",
      sub: () => "Wolt Danmark ApS, each month: people paid and full-time equivalents (årsværk). Before 2023 the couriers were freelancers and are not counted; from January 2023 they are.",
      height: 420,
      chart: payrollChart,
      legend: (p) => [lineKey("People on the payroll", p.col.SUB), lineKey("Full-time equivalents (årsværk)", p.col.NW)],
      source: () =>
        src(exact, '<b>Source:</b> the Danish business register (CVR) for Wolt Danmark ApS, CVR 37540447, as shown by <a href="' + W().payroll.source + '" target="_blank" rel="noopener">ownr.dk</a>. <b>Period:</b> October 2019 to September 2026. The jump in January 2023 is when couriers were added, after the Tax Agency classed them as employees for tax; Wolt itself says close to ' + num(W().wolt.couriers2025) + " people made at least one delivery in 2025."),
    },
    segments: {
      title: () => "A small group of regular couriers does half the work",
      sub: () => "All " + num(W().study.couriers) + " couriers active on Wolt in Denmark 2017 to 2022, in three groups by how they worked: share of couriers and share of all hours online.",
      height: 300,
      chart: segmentChart,
      legend: (p) => [boxKey("Share of couriers", Dash.withAlpha(p.textSecondary, 0.4)), boxKey("Share of all hours worked", p.col.IND)],
      source: () =>
        src(exact, '<b>Source:</b> Haldrup, Ilsøe, Larsen, Kristiansen and Demant (University of Copenhagen and VIVE), <a href="' + W().study.source + '" target="_blank" rel="noopener">"Segmentation of Working Time in the Gig Economy"</a>, Nordic Journal of Working Life Studies, August 2025, table 4, from Wolt\'s own data. <b>Period:</b> 2017 to 2022. Online hours include waiting for orders.'),
    },
    shift: {
      title: () => "From half Danish to mostly foreign",
      sub: () => "Nationality of all couriers in a 2021 survey, next to the couriers who work close to full-time (2017 to 2022). Two different sources and groups: no newer figures by nationality are published.",
      height: 240,
      chart: shiftChart,
      legend: () => Object.keys(NAT).map((k) => boxKey(NAT[k].name, color(NAT[k].c))),
      source: () =>
        src(
          '<span class="sg-badge is-read" title="The 2021 survey figures were given by Erik; the PDF could not be opened from the build server to check them">2021 figures not checked</span>',
          '<b>Source:</b> <a href="' + W().survey2021.source + '" target="_blank" rel="noopener">Voxmeter for Wolt, survey of ' + num(W().survey2021.respondents) + " courier partners</a>, August 2021, page 9; regular couriers: Haldrup et al. (2025), table 5 (N = 1,449). <b>Period:</b> 2021 and 2017 to 2022. The study had too little nationality data for the other two groups. Nationality is not the same as country of birth or origin.",
        ),
    },
    nationality: {
      title: () => "Wolt couriers' nationality, 2021",
      sub: () => "What " + num(W().survey2021.respondents) + " courier partners in Denmark answered. The subcontinent's countries in colour.",
      height: 440,
      chart: nationalityChart,
      source: () =>
        src(
          '<span class="sg-badge is-read" title="The figures were given by Erik; the PDF could not be opened from the build server to check them">Not checked</span>',
          '<b>Source:</b> <a href="' + W().survey2021.source + '" target="_blank" rel="noopener">Voxmeter for Wolt, "Undersøgelse blandt kurerpartnere"</a>, August 2021, page 9. <b>Period:</b> 2021. The newest survey of couriers by country found; 19% named a country not listed.',
        ),
    },
  };

  const PARTS = [
    {
      id: "growth",
      name: "Growth since 2019",
      intro: () =>
        `On 1 January 2019, ${num(popSeries().SUB[baseIndex()])} ${whoText()} from the subcontinent lived in Denmark. By ${D().population.quarters[lastIndex()]} it was
        ${num(popSeries().SUB[lastIndex()])}: <b>${plus(growthOf("SUB"))}</b>, against <b>${plus(growthOf("REST"))}</b> for all other origins
        and only <b>${plus(growthOf("RESTX"))}</b> if Ukrainians fleeing the war are left out. Apart from Ukraine, Bangladesh and Nepal grew faster than any other origin with 5,000 people or more.`,
      kpis: growthKpis,
      cards: ["growth", "ranking"],
    },
    {
      id: "arrivals",
      name: "Why they come",
      intro: () =>
        `India's newcomers mostly come to <b>work</b>, often on the pay limit scheme for well-paid jobs. Nepal, Bangladesh, Pakistan and Sri Lanka's newcomers mostly came
        to <b>study</b>, many at private business colleges, and brought their <b>families</b>. That wave stopped in 2026 after the rules for students were tightened in May 2025.`,
      kpis: arrivalKpis,
      cards: ["arrivals", "mix"],
    },
    {
      id: "jobs",
      name: "What work they do",
      intro: () =>
        `Two very different groups: half of India's employed immigrants hold <b>highest-level jobs</b> (IT, engineering, pharma), more than people of Danish origin.
        Most of Nepal's and Bangladesh's work in <b>cleaning, hotels and restaurants</b>, many in jobs that need no special skills, often alongside their studies.`,
      kpis: jobKpis,
      cards: ["levels", "industries"],
    },
    {
      id: "pay",
      name: "What they earn",
      intro: () =>
        `Statistics Denmark does not publish pay by country of origin in its databank. But it does publish what each job level pays, and which jobs each group holds.
        Put together, India's jobs pay above the Danish average, while Nepal's and Bangladesh's pay below the pay limit a work permit would need.
        Statistics Denmark's own figure for men of Indian origin confirms the top: the highest income of any origin.`,
      kpis: payKpis,
      cards: ["pay", "levelPay"],
    },
  ];

  // The Wolt tab (topic "subcontinent-wolt").
  const WOLT_PARTS = [
    {
      id: "wolt-growth",
      name: "How many couriers",
      intro: () => {
        const pr = W().payroll;
        const labels = monthLabels();
        const l = pr.people.length - 1;
        return `Food delivery in Denmark has exploded. Wolt's Danish company has paid its couriers as employees since January 2023: then ${num(pr.people[labels.indexOf("Jan 2023")])} people,
        in ${labels[l]} <b>${num(pr.people[l])}</b>. Wolt says close to ${num(W().wolt.couriers2025)} people made at least one delivery in 2025. Most deliver a few hours a week
        (Wolt: ${W().wolt.hoursPerWeek} hours on average, ${W().wolt.students}% students), but a growing core lives off it.`;
      },
      kpis: woltKpis,
      cards: ["payroll", "segments"],
    },
    {
      id: "wolt-who",
      name: "Who the couriers are",
      intro: () => {
        const st = W().study;
        return `In a 2021 survey for Wolt, about half of all couriers said they were Danish. Among the couriers who work close to full-time, the ones doing most of the deliveries, <b>${pct(100 - st.regularsNationality.dk)} have a foreign
        nationality</b>: ${pct(st.regularsNationality.eu)} from another EU country and ${pct(st.regularsNationality.non)} from outside the EU. No newer survey by nationality has been published, so how foreign the couriers are in 2026 is not known.
        From the subcontinent, Pakistan, Bangladesh and India were each 1% of the couriers in 2021, before the wave of students from Nepal and Bangladesh. Since May 2025, students from outside the EU at private colleges may not work at all.`;
      },
      kpis: null,
      cards: ["shift", "nationality"],
    },
  ];

  /* ---------- HTML ---------- */

  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const lineKey = (label, c, dash) =>
    '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c +
    '" stroke-width="2.5" stroke-linecap="round"' + (dash ? ' stroke-dasharray="4 3"' : "") + "/></svg>" + esc(label) + "</span>";

  function segmented(key, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="sc-' + key + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="sc-' + key + '-label" data-key="' + key + '">' +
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
      <div class="card sg-card" id="sc-card-${id}">
        <div class="card-head"><div class="card-title">
          <h2 id="sc-${id}-title">${esc(c.title())}</h2>
          <p class="card-sub" id="sc-${id}-sub">${esc(c.sub())}</p>
        </div></div>
        ${c.controls ? '<div class="wt-controls sc-controls" id="sc-' + id + '-controls">' + c.controls() + "</div>" : ""}
        ${c.picks ? '<div class="wt-picks" id="sc-' + id + '-picks" role="group" aria-label="Lines on the chart"></div>' : ""}
        <p class="chart-legend wt-legend" id="sc-${id}-legend"></p>
        <div class="sg-chart" style="--sg-h:${c.height}px"><canvas id="sc-${id}-canvas" role="img" aria-label="${esc(c.title())}"></canvas></div>
        <div id="sc-${id}-source">${c.source()}</div>
      </div>`;
  }

  function partHtml(part, i) {
    return `
      <section class="td-section sc-section" id="sc-sec-${part.id}" aria-labelledby="sc-sec-${part.id}-name">
        <p class="td-step wt-control-label" id="sc-sec-${part.id}-name">${i + 1} · ${esc(part.name)}</p>
        <p class="metric-description sg-intro" id="sc-${part.id}-intro">${part.intro()}</p>
        ${part.kpis ? '<div class="kpis wt-kpis" id="sc-' + part.id + '-kpis">' + part.kpis().map(kpiHtml).join("") + "</div>" : ""}
        ${part.cards.map(cardHtml).join("")}
      </section>`;
  }

  const pageIntro = () => `Since 2019 the number of people from India, Pakistan, Nepal, Bangladesh and Sri Lanka living in Denmark has grown much faster than
    immigration from the rest of the world. Who are they, why did they come, what work do they do and what does it pay? All numbers are from Statistics Denmark.`;

  const woltIntro = () => `Wolt's couriers on bikes and mopeds have become a common sight in Danish cities. How many are there, who are they, and how many
    come from abroad? The numbers come from the business register, a research study of Wolt's own data and a survey of the couriers.`;

  function pageHtml(page) {
    const parts = page === "wolt" ? WOLT_PARTS : PARTS;
    return `
      <div class="sg-page wt-page td-page sc-page" data-page="${page}">
        <p class="metric-description sg-intro">${page === "wolt" ? woltIntro() : pageIntro()}</p>
        <nav class="td-toc" aria-label="On this page">
          <span class="wt-control-label">On this page</span>
          ${parts.map((part, i) => '<a href="#" data-jump="' + part.id + '">' + (i + 1) + " · " + esc(part.name) + "</a>").join("")}
        </nav>
        ${parts.map(partHtml).join("")}
      </div>`;
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = {};
  const $ = (id) => root.querySelector("#sc-" + id);

  function drawPicks() {
    const box = $("growth-picks");
    if (!box) return;
    const p = palette();
    box.innerHTML = CARDS.growth
      .picks()
      .map((k) => '<button type="button" class="wt-pick" data-k="' + k + '" aria-pressed="' + state.lines.has(k) + '" style="--pick:' + p.col[k] + '">' + esc(GROUP[k].name) + "</button>")
      .join("");
  }

  function drawLegend(id) {
    const c = CARDS[id];
    const box = $(id + "-legend");
    const p = palette();
    let keys = c.legend ? c.legend(p) : [];
    if (id === "growth") keys = CARDS.growth.picks().filter((k) => state.lines.has(k)).map((k) => lineKey(GROUP[k].name, p.col[k], GROUP[k].dash));
    box.innerHTML = keys.join("");
    box.hidden = !keys.length;
  }

  // Redraws one card: its words, controls, key and chart.
  function drawCard(id, animate) {
    const c = CARDS[id];
    $(id + "-title").textContent = c.title();
    $(id + "-sub").textContent = c.sub();
    if (c.controls) $(id + "-controls").innerHTML = c.controls();
    $(id + "-source").innerHTML = c.source();
    if (id === "growth") drawPicks();
    drawLegend(id);
    if (charts[id]) charts[id].destroy();
    charts[id] = newChart($(id + "-canvas"), c.chart(palette(), animate));
  }

  function drawPart(part, animate) {
    $(part.id + "-intro").innerHTML = part.intro();
    if (part.kpis) $(part.id + "-kpis").innerHTML = part.kpis().map(kpiHtml).join("");
    part.cards.forEach((id) => drawCard(id, animate));
  }

  // Which cards a setting changes.
  const AFFECTS = {
    measure: ["growth"],
    who: "growth-part",
    arrivalsOf: ["arrivals"],
    arrivalsBy: ["arrivals"],
    jobsYear: ["levels"],
    industryOf: ["industries"],
  };

  function wire() {
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn && root.contains(btn)) {
        const seg = btn.closest(".segmented[data-key]");
        if (seg) {
          const key = seg.dataset.key;
          if (state[key] === btn.dataset.value) return;
          state[key] = btn.dataset.value;
          const what = AFFECTS[key];
          if (what === "growth-part") drawPart(PARTS[0], false);
          else what.forEach((id) => drawCard(id, false));
          if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === "subcontinent"));
          return;
        }
        if (btn.classList.contains("wt-pick")) {
          const k = btn.dataset.k;
          if (state.lines.has(k)) {
            if (state.lines.size > 1) state.lines.delete(k);
          } else state.lines.add(k);
          drawCard("growth", false);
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

  // `topicId` is "subcontinent" (the immigration page) or "subcontinent-wolt" (Wolt couriers).
  function render(container, topicId) {
    root = container;
    const page = topicId === "subcontinent-wolt" ? "wolt" : "main";
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = page + "|" + mode;
    const shown = root.querySelector(".sc-page");
    if (key === lastKey && shown && shown.dataset.page === page) return; // nothing changed
    const animate = !Dash.motion.reduced() && !lastKey.startsWith(page + "|");
    lastKey = key;
    if (!shown || shown.dataset.page !== page) {
      Object.keys(charts).forEach((id) => {
        charts[id].destroy();
        delete charts[id];
      });
      root.innerHTML = pageHtml(page);
    }
    if (!root.dataset.scWired) {
      root.dataset.scWired = "1";
      wire();
    }
    (page === "wolt" ? WOLT_PARTS : PARTS).forEach((part) => drawPart(part, animate));
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  Dash.subcontinent = {
    // Draws the page into `container`.
    render,
    // For tests and the start page.
    estimatedPay,
    growthOf: (key, who) => {
      const s = D().population[who || "all"];
      return growth(s[key][baseIndex()], s[key][lastIndex()]);
    },
  };
})();
