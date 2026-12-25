/*
 * us-health.js — the "US Healthcare" pages: how the US health system
 * compares with Europe and other rich countries, and who earns what in it.
 *
 * Erik asked for this in December 2026. The pages are tabs of the
 * "US Healthcare" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Health spending   health spending of 36 countries as a share of GDP or
 *                     in dollars per person, as one bar or split into what
 *                     the state pays and what is paid privately
 *   Doctor pay        what general practitioners and specialists earn, in
 *                     dollars or as times the country's average wage
 *   Company profits   profit margins of the big US healthcare companies,
 *                     step by step along the supply chain, next to
 *                     supermarkets; and the arms of the three groups that
 *                     own the big drug middlemen (PBMs)
 *
 * All numbers are stored in js/data/us-health.js (OECD, BLS, SEC filings).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.US_HEALTH_DATA;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + num(Math.abs(v), d) + "%";
  const usd = (v) => "$" + num(Math.round(v));
  const usdK = (v) => "$" + num(Math.round(v / 1000)) + "k";
  const billions = (m) =>
    (m < 0 ? "−" : "") + "$" + (Math.abs(m) < 1000 ? num(Math.abs(m)) + "m" : num(Math.abs(m) / 1000, Math.abs(m) >= 10000 ? 0 : 1) + "bn");
  const median = (xs) => {
    const s = xs.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b);
    if (!s.length) return null;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const nameOf = (code) => (D().countries.find((c) => c[0] === code) || [code, code])[1];
  const US = "USA";
  const FLAG = { E: "estimate", P: "provisional", B: "break in the series", D: "definition differs" };

  function palette() {
    const t = Dash.chartTheme();
    return {
      ...t,
      bar: color("--series-12"),
      us: color("--c2"),
      pub: color("--c3"),
      mand: color("--series-6"),
      vol: color("--c2"),
      sal: color("--c3"),
      self: color("--series-6"),
      steps: {
        insurers: color("--c3"),
        wholesalers: color("--series-12"),
        pharmacies: color("--series-6"),
        hospitals: color("--c5"),
        services: color("--series-10"),
        devices: color("--c2"),
        drugs: color("--series-7"),
        grocery: color("--series-8"),
      },
      kinds: { insurance: color("--c3"), pbm: color("--series-7"), pharmacy: color("--series-6"), care: color("--c5"), tech: color("--series-8") },
      years: [color("--series-8"), color("--series-12"), color("--c3")],
    };
  }

  /* ---------- Shared bits of the cards ---------- */

  const SRC_SHA = { text: "OECD Health Statistics 2025, Health expenditure and financing (SHA)", url: "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_SHA%40DF_SHA&df[ag]=OECD.ELS.HD" };
  const SRC_REMUN = { text: "OECD Health Statistics 2025, Remuneration of health professionals", url: "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_HEALTH_REAC_EMP%40DF_REMUN&df[ag]=OECD.ELS.HD" };
  const SRC_BLS = { text: "US Bureau of Labor Statistics, Occupational Employment and Wage Statistics, May 2025 (US doctors)", url: "https://www.bls.gov/oes/current/oes291215.htm" };
  const SRC_SEC = { text: "the companies' yearly 10-K filings, SEC EDGAR", url: "https://www.sec.gov/search-filings" };
  const SRC_DAMO = { text: "Aswath Damodaran, NYU Stern, Margins by Sector (US), Jan 2026 (all US companies)", url: "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/margin.html" };

  function sourceHtml(parts, period, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span><span><b>Source:</b> ' +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="uh-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="uh-' + id + '-label" id="uh-' + id + '">' +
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

  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const introHtml = (text) => '<p class="metric-description sg-intro">' + text + "</p>";

  function wireTabLinks() {
    root.querySelectorAll("a[data-tab]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !Dash.goToTopic) return;
        e.preventDefault();
        Dash.goToTopic(a.dataset.tab);
      })
    );
  }

  function wireSegmented(id, key, redraw) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || state[key] === b.dataset.value) return;
      state[key] = b.dataset.value;
      $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      redraw();
    });
  }

  /* ---------- Chart.js add-ons used only here ---------- */

  // The total at the end of each row of a (stacked) sideways bar chart.
  const rowTotals = {
    id: "uhTotals",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.totals) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      ctx.textBaseline = "middle";
      ctx.fillStyle = o.color;
      o.totals.forEach((v, i) => {
        if (v == null) return;
        let end = null;
        let y = null;
        chart.data.datasets.forEach((ds, k) => {
          if (!chart.isDatasetVisible(k)) return;
          const bar = chart.getDatasetMeta(k).data[i];
          if (!bar) return;
          y = bar.y;
          const x = ds.data[i] < 0 ? Math.min(bar.x, bar.base) : Math.max(bar.x, bar.base);
          end = end == null ? x : v < 0 ? Math.min(end, x) : Math.max(end, x);
        });
        if (end == null) return;
        ctx.textAlign = v < 0 ? "right" : "left";
        ctx.fillText(o.format(v, i), end + (v < 0 ? -6 : 6), y);
      });
      ctx.restore();
    },
  };

  // The step names above each group of bars, from the chart's left edge.
  const groupHeaders = {
    id: "uhHeaders",
    afterDraw(chart, args, o) {
      if (!o || !o.rows) return;
      const { ctx, scales } = chart;
      ctx.save();
      ctx.font = "700 11px " + Dash.chartFont().family;
      ctx.fillStyle = o.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      o.rows.forEach((r, i) => r.header && ctx.fillText(Dash.deslop ? r.name : r.name.toUpperCase(), 2, scales.y.getPixelForValue(i)));
      ctx.restore();
    },
  };

  // A chart is made once and then updated, so bars grow and shrink into
  // their new size instead of jumping.
  function upsert(key, canvas, cfg, animate) {
    const old = charts.get(key);
    if (old && old.canvas === canvas && old.data.datasets.length === cfg.data.datasets.length) {
      old.data.labels = cfg.data.labels;
      cfg.data.datasets.forEach((ds, i) => Object.assign(old.data.datasets[i], ds));
      old.options = cfg.options;
      old.update(Dash.motion.reduced() ? "none" : undefined);
      return old;
    }
    if (old) old.destroy();
    if (!animate) cfg.options.animation = false;
    cfg.plugins = (cfg.plugins || []).concat(Dash.baumol.plugins, [rowTotals, groupHeaders]);
    const chart = new window.Chart(canvas, cfg);
    charts.set(key, chart);
    return chart;
  }

  // Sideways bars, one row per item. rows: [{ name, bold?, header? }].
  function barOptions(p, rows, o) {
    const ticks = { color: p.textSecondary, font: Dash.chartFont(), padding: 6 };
    return {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 650, easing: "easeOutQuart" },
      layout: { padding: { right: o.padRight || 64, left: 4, top: o.padTop || 4 } },
      scales: {
        x: {
          stacked: Boolean(o.stacked),
          min: o.xMin,
          max: o.xMax,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          ticks: { ...ticks, font: Dash.chartNumberFont(), maxTicksLimit: 10, stepSize: o.stepSize, callback: o.axisFormat },
        },
        y: {
          stacked: Boolean(o.stacked),
          grid: { display: false },
          border: { display: false },
          ticks: {
            ...ticks,
            autoSkip: false,
            color: (c) => (rows[c.index] && rows[c.index].bold ? p.text : p.textSecondary),
            font: (c) => ({ ...Dash.chartFont(), weight: rows[c.index] && rows[c.index].bold ? "700" : "400" }),
            callback: (v, i) => (rows[i] && !rows[i].header ? rows[i].name : ""),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          footerColor: p.textSecondary,
          filter: (item) => item.raw != null && !(rows[item.dataIndex] && rows[item.dataIndex].header) && (!o.stacked || item.raw !== 0),
          callbacks: o.tooltip,
        },
        uhTotals: o.totals ? { totals: o.totals, format: o.valueFormat, color: p.text } : null,
        uhHeaders: o.headers ? { rows, color: p.text } : null,
        bmRefs: o.refs ? { items: o.refs } : null,
      },
    };
  }

  const rowsHeight = (box, n, per = 23) => $(box).style.setProperty("--sg-h", Math.max(360, n * per + 70) + "px");

  /* ---------- Page 1: health spending ---------- */

  // One country's spending: total and the three parts, in % of GDP or $ per person.
  function spendingOf(code, unit) {
    const s = D().spending[code];
    const all = unit === "ppp" ? s.ppp : s.gdp;
    const total = all[0];
    let parts = all.length > 1 ? all : null;
    let splitYear = D().spendingYear;
    if (!parts && s.splitYear) {
      // Only a total this year: split it with the shares of the newest year that has a split.
      const old = unit === "ppp" ? s.splitPpp : s.splitGdp;
      parts = old.map((v) => (v / old[0]) * total);
      splitYear = s.splitYear;
    }
    const pub = parts ? parts[1] + parts[2] : null;
    const mand = parts ? parts[3] : null;
    const vol = parts ? parts[4] + parts[5] : null;
    return { code, name: nameOf(code), total, pub, mand, vol, splitYear, status: s.status || "" };
  }

  const spendRows = () => D().countries.map((c) => spendingOf(c[0], state.unit)).sort((a, b) => b.total - a.total);
  const spendFmt = (v) => (state.unit === "ppp" ? usd(v) : pct(v));

  function spendingKpis() {
    const rows = spendRows();
    const us = rows.find((r) => r.code === US);
    const others = rows.filter((r) => r.code !== US);
    const mid = median(others.map((r) => r.total));
    const next = others[0];
    const below = others.filter((r) => r.total < us.pub).length;
    const ppp = state.unit === "ppp";
    return [
      { label: "United States", value: spendFmt(us.total), meta: ppp ? "spent on health per person in " + D().spendingYear + ", the most of " + rows.length + " countries" : "of GDP spent on health in " + D().spendingYear + ", the most of " + rows.length + " countries" },
      { label: "Next highest", value: spendFmt(next.total), meta: next.name },
      { label: "Typical other country", value: spendFmt(mid), meta: "median of the other " + others.length + " countries; the US spends " + num(us.total / mid, 1) + "× as much" },
      { label: "US public spending alone", value: spendFmt(us.pub), meta: "government programmes like Medicare and Medicaid: more than " + below + " of the " + others.length + " other countries spend in total" },
    ];
  }

  function spendingPageHtml() {
    return `
      <div class="sg-page wt-page bm-page uh-page">
        ${introHtml(`The United States spends far more on healthcare than any other rich country, both as a share of its
        economy and in dollars per person (adjusted for price levels). Press <b>Public vs private</b> to see who pays: even the
        US government's own spending, on programmes like Medicare (people over 65) and Medicaid (people with low incomes),
        is larger than many European countries' whole health budget. See <a href="#topic=us-health-doctors" data-tab="us-health-doctors">Doctor pay</a>
        for what doctors earn, and <a href="#topic=us-health-profits" data-tab="us-health-profits">Company profits</a> for who makes money along the way.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("split", "Show", [
            { value: "total", label: "Total" },
            { value: "split", label: "Public vs private" },
          ], state.split)}
          ${segmentedHtml("unit", "As", [
            { value: "gdp", label: "Share of GDP" },
            { value: "ppp", label: "Dollars per person" },
          ], state.unit)}
        </div>
        <div class="kpis wt-kpis" id="uh-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="uh-spend-title">
          <div class="card-head"><div class="card-title">
            <h2 id="uh-spend-title"></h2>
            <p class="card-sub" id="uh-spend-sub"></p>
          </div></div>
          <p class="chart-legend wt-legend" id="uh-spend-legend"></p>
          <div class="sg-chart bm-tall" id="uh-spend-box"><canvas id="uh-spend-canvas" role="img" aria-label="Health spending by country"></canvas></div>
          <span id="uh-spend-source"></span>
        </section>
      </div>`;
  }

  function drawSpending(animate) {
    const p = palette();
    const split = state.split === "split";
    const ppp = state.unit === "ppp";
    const rows = spendRows();
    const view = rows.map((r) => ({ name: r.name, bold: r.code === US }));
    $("kpis").innerHTML = spendingKpis().map(kpiHtml).join("");
    $("spend-title").textContent = ppp ? "Health spending per person" : "Health spending as a share of GDP";
    $("spend-sub").textContent =
      (ppp ? "US dollars per person, adjusted for price levels (PPP), " : "Current health spending, % of GDP, ") +
      D().spendingYear + (split ? ", split by who pays." : ", 36 EU and other rich countries.");
    $("spend-legend").innerHTML = split
      ? boxKey("Public: government and social insurance", p.pub) + boxKey("Required private insurance", p.mand) + boxKey("Voluntary insurance and out of pocket", p.vol)
      : boxKey("Other countries", p.bar) + boxKey("United States", p.us);
    rowsHeight("spend-box", rows.length, 22);
    const max = Math.max(...rows.map((r) => r.total));
    const step = ppp ? 2500 : 2.5;
    const colorsTotal = rows.map((r) => (r.code === US ? p.us : p.bar));
    const share = (v, r) => (r.total ? " (" + num((v / r.total) * 100) + "%)" : "");
    const ds = (label, key, c) => ({
      label,
      data: rows.map((r) => (split ? r[key] || 0 : key === "pub" ? r.total : 0)),
      backgroundColor: split ? rows.map(() => c) : colorsTotal,
      borderWidth: 0,
      barPercentage: 0.78,
      categoryPercentage: 0.9,
    });
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [ds("Public", "pub", p.pub), ds("Required private insurance", "mand", p.mand), ds("Voluntary and out of pocket", "vol", p.vol)],
      },
      options: barOptions(p, view, {
        stacked: true,
        stepSize: step,
        xMin: 0,
        xMax: Math.ceil((max * 1.04) / step) * step,
        axisFormat: (v) => (ppp ? "$" + num(v / 1000) + "k" : num(v) + "%"),
        valueFormat: (v) => spendFmt(v),
        totals: rows.map((r) => r.total),
        tooltip: {
          title: (items) => (items.length ? rows[items[0].dataIndex].name : ""),
          label: (item) => {
            const r = rows[item.dataIndex];
            if (!split) return " Total: " + spendFmt(r.total);
            return " " + item.dataset.label + ": " + spendFmt(item.raw) + share(item.raw, r);
          },
          footer: (items) => {
            if (!items.length) return "";
            const r = rows[items[0].dataIndex];
            const lines = [];
            if (split) lines.push("Total: " + spendFmt(r.total));
            if (r.status) lines.push(D().spendingYear + " total is an OECD " + FLAG[r.status]);
            if (split && r.splitYear !== D().spendingYear) lines.push("Split uses the shares of " + r.splitYear);
            return lines;
          },
        },
      }),
    };
    upsert("spend", $("spend-canvas"), cfg, animate);
    $("spend-source").innerHTML = sourceHtml(
      [SRC_SHA],
      String(D().spendingYear),
      (split
        ? "Public = government schemes and compulsory social health insurance. Required private insurance = insurance people or employers must buy from private insurers: in the US mostly insurance through work (counted as required because of the Affordable Care Act), in the Netherlands and Switzerland everyone's basic insurance. Norway and Australia only have a 2024 total; it is split with their " +
          "2022 and 2023 shares. "
        : "") + "Some 2024 numbers are provisional or OECD estimates (marked when you point at a bar)."
    );
  }

  function wireSpendingPage() {
    wireSegmented("split", "split", () => drawSpending(true));
    wireSegmented("unit", "unit", () => drawSpending(true));
  }

  /* ---------- Page 2: doctor pay ---------- */

  const PAY_UNITS = {
    ppp: { label: "Dollars (price-adjusted)", index: 4, fmt: usd, axis: usdK, step: 50000 },
    exc: { label: "Dollars (exchange rate)", index: 5, fmt: usd, axis: usdK, step: 50000 },
    ratio: { label: "× average wage", index: 6, fmt: (v) => num(v, 1) + "×", axis: (v) => num(v) + "×", step: 1 },
  };

  function doctorRows() {
    const u = PAY_UNITS[state.payUnit];
    const list = D().doctors.filter((d) => d[1] === state.prof && d[u.index] != null);
    const twice = new Set(list.filter((d, i) => list.findIndex((e) => e[0] === d[0]) !== i).map((d) => d[0]));
    return list
      .map((d) => ({
        code: d[0],
        name: nameOf(d[0]) + (twice.has(d[0]) ? (d[2] === "sal" ? " (salaried)" : " (self-employed)") : ""),
        country: nameOf(d[0]),
        status: d[2],
        year: d[3],
        v: d[u.index],
        ratio: d[6],
        flag: d[7],
        bold: d[0] === US,
      }))
      .sort((a, b) => b.v - a.v);
  }

  function doctorKpis() {
    const u = PAY_UNITS[state.payUnit];
    const rows = doctorRows();
    const us = rows.find((r) => r.code === US);
    const others = rows.filter((r) => r.code !== US);
    const mid = median(others.map((r) => r.v));
    const rank = rows.indexOf(us) + 1;
    const who = state.prof === "sp" ? "specialists" : "general practitioners";
    const midRatio = median(others.map((r) => r.ratio));
    return [
      { label: "US " + who, value: u.fmt(us.v), meta: "average for salaried doctors, " + us.year + "; number " + rank + " of " + rows.length },
      { label: "Typical other country", value: u.fmt(mid), meta: "median of the other countries' " + others.length + " numbers; the US is " + num(us.v / mid, 1) + "× that" },
      state.payUnit === "ratio"
        ? { label: "US " + who + " in dollars", value: usd(D().doctors.find((d) => d[0] === US && d[1] === state.prof)[4]), meta: "a year before tax, 2025; the average US wage is $86,977" }
        : { label: "US vs the average US worker", value: num(us.ratio, 1) + "×", meta: "the US average wage ($86,977 in 2025)" },
      { label: "Elsewhere vs their average worker", value: num(midRatio, 1) + "×", meta: "median of the other countries" },
    ];
  }

  function doctorsPageHtml() {
    return `
      <div class="sg-page wt-page bm-page uh-page">
        ${introHtml(`What doctors earn before tax, in the same countries. US doctors are among the best paid in dollars, but the gap is
        smaller next to what other people in each country earn: press <b>× average wage</b>. Some countries report doctors who are
        employees (salaried, often in hospitals), some report doctors who run their own practice (self-employed), and some both;
        the colours show which. The OECD collects no doctor pay for the US, so the US numbers come from the US Bureau of Labor
        Statistics' survey of employers (employed doctors only). See <a href="#topic=us-health" data-tab="us-health">Health spending</a> for the total bill.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("prof", "Doctors", [
            { value: "sp", label: "Specialists" },
            { value: "gp", label: "General practitioners" },
          ], state.prof)}
          ${segmentedHtml("payunit", "As", Object.entries(PAY_UNITS).map(([value, u]) => ({ value, label: u.label })), state.payUnit)}
        </div>
        <div class="kpis wt-kpis" id="uh-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="uh-pay-title">
          <div class="card-head"><div class="card-title">
            <h2 id="uh-pay-title"></h2>
            <p class="card-sub" id="uh-pay-sub"></p>
          </div></div>
          <p class="chart-legend wt-legend" id="uh-pay-legend"></p>
          <div class="sg-chart bm-tall" id="uh-pay-box"><canvas id="uh-pay-canvas" role="img" aria-label="Doctor pay by country"></canvas></div>
          <span id="uh-pay-source"></span>
        </section>
      </div>`;
  }

  function drawDoctors(animate) {
    const p = palette();
    const u = PAY_UNITS[state.payUnit];
    const rows = doctorRows();
    const sp = state.prof === "sp";
    $("kpis").innerHTML = doctorKpis().map(kpiHtml).join("");
    $("pay-title").textContent = (sp ? "What specialists earn" : "What general practitioners earn") + (state.payUnit === "ratio" ? ", compared with the average wage" : "");
    $("pay-sub").textContent =
      (state.payUnit === "ppp"
        ? "Gross yearly income, US dollars adjusted for price levels (PPP)"
        : state.payUnit === "exc"
          ? "Gross yearly income, US dollars at market exchange rates"
          : "Gross yearly income as times the average full-time wage in the same country") + ", newest year each country has (2020 to 2025).";
    $("pay-legend").innerHTML = boxKey("Salaried (employees)", p.sal) + boxKey("Self-employed (own practice)", p.self);
    rowsHeight("pay-box", rows.length, 24);
    const max = Math.max(...rows.map((r) => r.v));
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [
          {
            label: "Pay",
            data: rows.map((r) => r.v),
            backgroundColor: rows.map((r) => (r.status === "sal" ? p.sal : p.self)),
            borderWidth: 0,
            barPercentage: 0.78,
            categoryPercentage: 0.9,
          },
        ],
      },
      options: barOptions(p, rows, {
        stepSize: u.step,
        xMin: 0,
        xMax: Math.ceil((max * 1.03) / u.step) * u.step,
        axisFormat: u.axis,
        valueFormat: (v) => (state.payUnit === "ratio" ? u.fmt(v) : usdK(v)),
        totals: rows.map((r) => r.v),
        tooltip: {
          title: (items) => (items.length ? rows[items[0].dataIndex].country : ""),
          label: (item) => {
            const r = rows[item.dataIndex];
            return " " + (r.status === "sal" ? "Salaried" : "Self-employed") + ", " + r.year + ": " + u.fmt(r.v);
          },
          footer: (items) => {
            if (!items.length) return "";
            const r = rows[items[0].dataIndex];
            const lines = [];
            if (state.payUnit !== "ratio") lines.push(num(r.ratio, 1) + "× the average wage");
            if (r.flag) lines.push("OECD note: " + FLAG[r.flag]);
            if (r.code === US) lines.push(sp ? "Mean of 15 specialties, employed doctors (BLS)" : "Family medicine doctors, employed (BLS)");
            return lines;
          },
        },
      }),
    };
    upsert("pay", $("pay-canvas"), cfg, animate);
    $("pay-source").innerHTML = sourceHtml(
      [SRC_REMUN, SRC_BLS],
      "newest year per country, 2020 to 2025",
      "Price-adjusted dollars (PPP) show what the pay buys at home; exchange-rate dollars show it as money on the currency market. " +
        "US specialists = the mean of 15 named specialties weighted by jobs; US general practitioners = family medicine doctors. " +
        "Countries report different things (some include practice costs or only some doctors): point at a bar to see the OECD's notes."
    );
  }

  function wireDoctorsPage() {
    wireSegmented("prof", "prof", () => drawDoctors(true));
    wireSegmented("payunit", "payUnit", () => drawDoctors(true));
  }

  /* ---------- Page 3: company profits ---------- */

  const LATEST = 2025;
  const AVG_FROM = 2021;

  // Margin and profit of one company: its newest year, or the 5 years added up.
  function companyFigures(tk) {
    const [name, step, years] = D().companies[tk];
    const ys = Object.keys(years).map(Number).sort((a, b) => a - b);
    const last = ys[ys.length - 1];
    let use;
    if (state.period === "avg") use = ys.filter((y) => y > last - 5);
    else use = [Math.min(LATEST, last)];
    const rev = use.reduce((s, y) => s + years[y][1], 0);
    const ni = use.reduce((s, y) => s + years[y][2], 0);
    const end = years[use[use.length - 1]][0];
    return {
      tk, name, step,
      margin: (ni / rev) * 100,
      profit: state.period === "avg" ? ni / use.length : ni,
      revenue: state.period === "avg" ? rev / use.length : rev,
      from: use[0], to: use[use.length - 1], end, n: use.length,
    };
  }

  function profitRows() {
    const rows = [];
    D().steps.forEach((s) => {
      const items = Object.keys(D().companies)
        .filter((tk) => D().companies[tk][1] === s.id)
        .map(companyFigures)
        .sort((a, b) => (state.measure === "profit" ? b.profit - a.profit : b.margin - a.margin));
      if (!items.length) return;
      rows.push({ header: true, name: s.name, step: s.id });
      items.forEach((it) => rows.push({ ...it, bold: it.tk === "UNH" }));
    });
    return rows;
  }

  const monthYear = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

  function profitKpis() {
    const all = Object.keys(D().companies).map(companyFigures);
    const groupMedian = (id) => median(all.filter((c) => c.step === id).map((c) => c.margin));
    const unh = all.find((c) => c.tk === "UNH");
    const period = state.period === "avg" ? "average " + AVG_FROM + "–" + LATEST : String(LATEST);
    return [
      { label: "UnitedHealth Group", value: pct(unh.margin), meta: "profit per $100 of revenue, " + period + ": " + billions(unh.profit) + " a year on " + billions(unh.revenue) + " of revenue" },
      { label: "Health insurers", value: pct(groupMedian("insurers")), meta: "median of 7, " + period },
      { label: "Supermarkets", value: pct(groupMedian("grocery")), meta: "median of 5, " + period },
      { label: "Drug makers", value: pct(groupMedian("drugs")), meta: "median of 8, " + period + ". All " + num(D().market.firms) + " listed US companies: " + pct(D().market.netMargin) },
    ];
  }

  function profitsPageHtml() {
    return `
      <div class="sg-page wt-page bm-page uh-page">
        ${introHtml(`Is the money going to fat profits? Look at each step the money passes. The insurers, drug wholesalers and pharmacies
        keep about as little of each dollar as supermarkets do: UnitedHealth kept <b>2.7 cents of every dollar</b> in 2025. Part of the
        reason is a rule from the Affordable Care Act: insurers must spend at least 80 to 85% of premiums on care. But a thin margin on a
        huge amount of money is still a lot of money, so press <b>Profit in dollars</b>. Drug and device makers keep far more of each
        dollar. The second chart splits the three groups that also own the big drug middlemen (pharmacy benefit managers) into their arms.`)}
        <div class="bm-toolbar">
          ${segmentedHtml("measure", "Show", [
            { value: "margin", label: "Profit margin" },
            { value: "profit", label: "Profit in dollars" },
          ], state.measure)}
          ${segmentedHtml("period", "Years", [
            { value: "latest", label: String(LATEST) },
            { value: "avg", label: "Average " + AVG_FROM + "–" + LATEST },
          ], state.period)}
        </div>
        <div class="kpis wt-kpis" id="uh-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="uh-profit-title">
          <div class="card-head"><div class="card-title">
            <h2 id="uh-profit-title"></h2>
            <p class="card-sub" id="uh-profit-sub"></p>
          </div></div>
          <p class="chart-legend wt-legend" id="uh-profit-legend"></p>
          <div class="sg-chart bm-tall" id="uh-profit-box"><canvas id="uh-profit-canvas" role="img" aria-label="Profit of US healthcare companies, by step of the supply chain"></canvas></div>
          <span id="uh-profit-source"></span>
        </section>
        <section class="card sg-card" aria-labelledby="uh-arms-title">
          <div class="card-head"><div class="card-title">
            <h2 id="uh-arms-title">Inside UnitedHealth, Cigna and CVS</h2>
            <p class="card-sub" id="uh-arms-sub"></p>
          </div></div>
          <p class="chart-legend wt-legend" id="uh-arms-legend"></p>
          <div class="sg-chart bm-tall" id="uh-arms-box"><canvas id="uh-arms-canvas" role="img" aria-label="Operating margin of each arm of UnitedHealth, Cigna and CVS, 2023 to 2025"></canvas></div>
          <span id="uh-arms-source"></span>
        </section>
      </div>`;
  }

  function drawProfits(animate) {
    const p = palette();
    const margin = state.measure === "margin";
    const rows = profitRows();
    const period = state.period === "avg" ? "yearly average " + AVG_FROM + " to " + LATEST : "fiscal year " + LATEST;
    $("kpis").innerHTML = profitKpis().map(kpiHtml).join("");
    $("profit-title").textContent = margin ? "How much of each dollar the companies keep" : "How much the companies earn";
    $("profit-sub").textContent = margin
      ? "Net profit as a % of revenue, " + period + ", by step of the supply chain. Supermarkets at the bottom to compare."
      : "Net profit in billions of US dollars, " + period + ", by step of the supply chain.";
    $("profit-legend").innerHTML = D()
      .steps.map((s) => boxKey(s.name.replace(" (to compare)", ""), p.steps[s.id]))
      .join("");
    rowsHeight("profit-box", rows.length, 22);
    const vals = rows.filter((r) => !r.header).map((r) => (margin ? r.margin : r.profit / 1000));
    const step = 5;
    const min = Math.min(0, ...vals);
    const max = Math.max(...vals);
    const ref = D().market.netMargin;
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [
          {
            label: margin ? "Profit margin" : "Profit",
            data: rows.map((r) => (r.header ? null : margin ? r.margin : r.profit / 1000)),
            backgroundColor: rows.map((r) => (r.header ? "transparent" : p.steps[r.step])),
            borderWidth: 0,
            barPercentage: 0.78,
            categoryPercentage: 0.9,
          },
        ],
      },
      options: barOptions(p, rows, {
        headers: true,
        padTop: 22,
        stepSize: step,
        xMin: Math.floor((min - (min < 0 ? 4 : 0)) / step) * step,
        xMax: Math.ceil((max * 1.05) / step) * step,
        axisFormat: (v) => (margin ? pct(v, 0) : (v < 0 ? "−$" : "$") + num(Math.abs(v)) + "bn"),
        valueFormat: (v) => (margin ? pct(v) : billions(v * 1000)),
        totals: rows.map((r) => (r.header ? null : margin ? r.margin : r.profit / 1000)),
        refs: margin ? [{ x: ref, color: p.textSecondary, label: "All US companies: " + pct(ref) }] : null,
        tooltip: {
          title: (items) => (items.length ? rows[items[0].dataIndex].name : ""),
          label: (item) => {
            const r = rows[item.dataIndex];
            return [
              " Profit margin: " + pct(r.margin),
              " Profit: " + billions(r.profit) + (r.n > 1 ? " a year" : ""),
              " Revenue: " + billions(r.revenue) + (r.n > 1 ? " a year" : ""),
            ];
          },
          footer: (items) => {
            if (!items.length) return "";
            const r = rows[items[0].dataIndex];
            const s = D().steps.find((x) => x.id === r.step);
            const lines = [r.n > 1 ? "Fiscal years " + r.from + " to " + r.to + " added up" : "Fiscal year ending " + monthYear(r.end)];
            if (r.tk === "WBA") lines.push("Taken private in Aug 2025: newest report is for the year to Aug 2024");
            lines.push(s.name.replace(" (to compare)", "") + ": " + s.note);
            return lines;
          },
        },
      }),
    };
    upsert("profit", $("profit-canvas"), cfg, animate);
    $("profit-source").innerHTML = sourceHtml(
      [SRC_SEC, SRC_DAMO],
      state.period === "avg" ? "fiscal years " + AVG_FROM + " to " + LATEST : "fiscal year " + LATEST + " (Walgreens 2024)",
      "Net profit = net income for the company's shareholders, after interest, tax and one-off charges, so a big write-off can push a year below zero " +
        "(Centene 2025, Bristol Myers Squibb 2024, Walgreens 2023–24): the 5-year average smooths that out. The average adds up 5 years of profit and divides by 5 years of revenue."
    );
  }

  function drawArms(animate) {
    const p = palette();
    const years = [2023, 2024, 2025];
    const rows = D().arms.map(([company, arm, what, kind, ys]) => ({
      name: company + ": " + arm.replace(/ \(.*\)$/, ""),
      full: arm,
      company,
      what,
      kind,
      ys,
      margins: years.map((y) => (ys[y][1] / ys[y][0]) * 100),
    }));
    $("arms-sub").textContent = "Operating profit as a % of each arm's revenue, before interest and tax, 2023 to 2025, as each company reports it.";
    $("arms-legend").innerHTML = years.map((y, i) => boxKey(String(y), p.years[i])).join("");
    rowsHeight("arms-box", rows.length, 54);
    const all = rows.flatMap((r) => r.margins);
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: years.map((y, i) => ({
          label: String(y),
          data: rows.map((r) => r.margins[i]),
          backgroundColor: p.years[i],
          borderWidth: 0,
          barPercentage: 0.86,
          categoryPercentage: 0.8,
        })),
      },
      options: barOptions(p, rows, {
        xMin: Math.floor(Math.min(0, ...all) - 1),
        xMax: Math.ceil((Math.max(...all) + 2) / 5) * 5,
        axisFormat: (v) => num(v) + "%",
        tooltip: {
          title: (items) => (items.length ? rows[items[0].dataIndex].company + ": " + rows[items[0].dataIndex].full : ""),
          label: (item) => {
            const r = rows[item.dataIndex];
            const y = years[item.datasetIndex];
            return " " + y + ": " + pct(item.raw) + " (" + billions(r.ys[y][1]) + " on " + billions(r.ys[y][0]) + ")";
          },
          footer: (items) => (items.length ? "What it does: " + rows[items[0].dataIndex].what : ""),
        },
      }),
    };
    // Each bar's value at its end.
    cfg.options.plugins.bmBarValues = { format: (v) => pct(v), color: p.textSecondary };
    upsert("arms", $("arms-canvas"), cfg, animate);
    $("arms-source").innerHTML = sourceHtml(
      [{ text: "UnitedHealth Group, Cigna Group and CVS Health 2025 10-K filings, segment results", url: "https://www.sec.gov/search-filings" }],
      "2023 to 2025",
      "Operating margins are higher than net margins: they come before interest and tax. UnitedHealth's is GAAP earnings from operations; Cigna's and CVS's leave out amortization and one-off charges (CVS's 2025 GAAP result for Health Services is far lower after a $5.7bn write-off of its clinics). " +
        "Much of what Optum Health, Optum Rx and the insurers sell, they sell to each other inside the group."
    );
  }

  function wireProfitsPage() {
    wireSegmented("measure", "measure", () => drawProfits(true));
    wireSegmented("period", "period", () => drawProfits(true));
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = new Map();
  const state = { split: "total", unit: "gdp", prof: "sp", payUnit: "ppp", measure: "margin", period: "latest" };
  const $ = (id) => root.querySelector("#uh-" + id);

  function destroyAll() {
    charts.forEach((c) => c && c.destroy());
    charts.clear();
  }

  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = topicId + "|" + mode;
    if (key === lastKey && charts.size) return; // nothing changed
    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && key.split("|")[0] !== lastKey.split("|")[0];
    lastKey = key;
    destroyAll();
    if (topicId === "us-health-doctors") {
      root.innerHTML = doctorsPageHtml();
      wireDoctorsPage();
      drawDoctors(animate);
    } else if (topicId === "us-health-profits") {
      root.innerHTML = profitsPageHtml();
      wireProfitsPage();
      drawProfits(animate);
      drawArms(animate);
    } else {
      root.innerHTML = spendingPageHtml();
      wireSpendingPage();
      drawSpending(animate);
    }
    wireTabLinks();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // The small chart on the Economy start page: health spending, % of GDP.
  function mini() {
    return ["USA", "DEU", "CHE", "FRA", "GBR", "SWE", "DNK", "ESP"].map((c) => ({ name: nameOf(c), value: D().spending[c].gdp[0] })).sort((a, b) => b.value - a.value);
  }

  Dash.usHealth = {
    // Draws the page for `topicId` (one of the US Healthcare tabs) into `container`.
    render,
    mini,
  };
})();
