/*
 * bls.js — the "BLS" pages: the 8 charts of the BLS Monthly Labor Review
 * article "50 years of the Employment Cost Index" (Kerry Farrell, December
 * 2026), rebuilt from the article's own numbers.
 *
 * Erik asked for this in December 2026. Each chart of the article is one tab
 * of the "BLS" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Wage growth            chart 1, private wages, 3-month change, 1975–2025
 *   Wages vs inflation     chart 2, before and after inflation, 1975–1985
 *   Wages and benefits     chart 3, total pay, wages and benefits, 1975–1985
 *   Private vs government  chart 4, private and state/local, 12-month, 1982–2000
 *   Seasonal swings        chart 5, benefits with and without seasonal adjustment
 *   Health insurance       chart 6, wages, benefits, health insurance, 1995–2015
 *   By industry            chart 7, five industries, 12-month, 1995–2015
 *   Union vs nonunion      chart 8, total compensation, 12-month, 2001–2025
 *
 * The numbers are in js/data/bls.js (made by tools/build-bls.js).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.BLS_DATA;
  const ARTICLE = "https://www.bls.gov/opub/mlr/2026/article/50-years-of-the-employment-cost-index.htm";
  const ECI = "https://www.bls.gov/eci/";

  // US recessions as dated by the NBER, as the quarters the article shades.
  const RECESSIONS = [
    [1980.0, 1980.25],
    [1981.5, 1982.5],
    [1990.5, 1991.0],
    [2001.0, 2001.5],
    [2007.75, 2009.25],
    [2020.0, 2020.0],
  ];

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  // 2.5% / −1.9% with a real minus sign.
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + num(Math.abs(v), d) + "%";
  const signed = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "±") + num(Math.abs(v), d) + "%";
  const upDown = (v) => (v == null ? "" : v > 0.05 ? "is-up" : v < -0.05 ? "is-down" : "");
  const MONTHS = ["Mar", "Jun", "Sep", "Dec"];
  const quarter = (x) => MONTHS[Math.round((x - Math.floor(x)) * 4)] + " " + Math.floor(x);
  const chartOf = (n) => D().charts.find((c) => c.chart === n);

  // The highest (or lowest) value of a series, with every quarter it happened.
  function extreme(chart, k, low) {
    const s = chart.series[k].values;
    let best = null;
    s.forEach((v) => {
      if (v != null && (best == null || (low ? v < best : v > best))) best = v;
    });
    const when = chart.x.filter((x, i) => s[i] === best).map(quarter);
    return { v: best, when };
  }
  const whenText = (when) => (when.length > 2 ? when[0] + " and " + (when.length - 1) + " more" : when.join(" and "));
  const average = (xs) => {
    const s = xs.filter((v) => v != null);
    return s.reduce((a, b) => a + b, 0) / s.length;
  };
  const last = (chart, k) => {
    const s = chart.series[k].values;
    let i = s.length - 1;
    while (i >= 0 && s[i] == null) i--;
    return { v: s[i], when: quarter(chart.x[i]) };
  };

  function palette() {
    const t = Dash.chartTheme();
    const series = [];
    for (let i = 1; i <= 8; i++) series.push(color("--series-" + i));
    return { ...t, series, up: color("--up"), down: color("--down") };
  }

  /* ---------- The tabs ---------- */

  // series: which of the chart's series to draw, their names here and colour
  // (number of the palette's --series-N); dash: a dashed line.
  const TABS = {
    bls: {
      chart: 1,
      title: "Private industry wages and salaries, 50 years",
      sub: "Change in what private employers pay per hour in wages and salaries, from one quarter to the next (3-month change), December 1975 to September 2025. Not seasonally adjusted.",
      axis: "3-month change, %",
      series: [{ k: 0, name: "Wages and salaries", c: 1 }],
      average: true,
      intro: `The Employment Cost Index (ECI) measures what employers pay for the same fixed "basket" of jobs, so it isn't moved by
        the mix of jobs changing (unlike average hourly earnings). The BLS published the first ECI on June 18, 1976, and in December 2026
        it marked 50 years with <a href="${ARTICLE}" target="_blank" rel="noopener">an article with 8 charts</a>. Each tab here is one of
        them, rebuilt from the article's own numbers. Private wages grew more than 563% from 1975 to 2025, about 1% a quarter: fastest
        around 1980 and slowest after the 2008 crisis, until the jump of 2021–22.`,
      kpis: (c) => {
        const hi = extreme(c, 0);
        const lo = extreme(c, 0, true);
        const l = last(c, 0);
        return [
          { label: "Since 1975", value: "+563%", tone: "is-up", meta: "wages and salaries, September 1975 to September 2025 (BLS)" },
          { label: "Typical quarter", value: signed(average(c.series[0].values), 1), tone: "is-up", meta: "average 3-month change over 200 quarters" },
          { label: "Fastest quarter", value: signed(hi.v), tone: "is-up", meta: whenText(hi.when) + " (high inflation)" },
          { label: "Newest quarter", value: signed(l.v), tone: upDown(l.v), meta: l.when + "; slowest ever: " + signed(lo.v) + " in " + whenText(lo.when) },
        ];
      },
    },
    "bls-inflation": {
      chart: 2,
      title: "Wages before and after inflation, 1975 to 1985",
      sub: "3-month change in private industry wages and salaries in current dollars (line) and in constant dollars, after inflation (bars: green rose, red fell). Not seasonally adjusted.",
      axis: "3-month change, %",
      mixed: true,
      series: [
        { k: 0, name: "Before inflation (current dollars)", c: 1 },
        { k: 1, name: "After inflation (constant dollars)", bars: true },
      ],
      intro: `Pay rose fast in the late 1970s, but prices rose faster. With two oil crises and the 1973–75 recession behind it,
        inflation ate the raises: after inflation, wages fell in about half of the quarters from 1975 to 1985, worst by 1.9% in March 1980.
        Only when the Federal Reserve brought inflation down in the early 1980s did real pay grow again.`,
      kpis: (c) => {
        const real = c.series[1].values;
        const fell = real.filter((v) => v < 0).length;
        const lo = extreme(c, 1, true);
        const hi = extreme(c, 1);
        return [
          { label: "Pay before inflation", value: signed(average(c.series[0].values), 1), tone: "is-up", meta: "average 3-month rise, 1975 to 1985" },
          { label: "Pay after inflation", value: signed(average(real), 2), tone: upDown(average(real)), meta: "average 3-month change: inflation took nearly all of it" },
          { label: "Quarters real pay fell", value: fell + " of " + real.length, tone: "is-down", meta: "after inflation, December 1975 to December 1985" },
          { label: "Worst quarter", value: signed(lo.v), tone: "is-down", meta: whenText(lo.when) + "; best: " + signed(hi.v) + " in " + whenText(hi.when) },
        ];
      },
    },
    "bls-benefits": {
      chart: 3,
      title: "Total compensation, wages and benefits, 1975 to 1985",
      sub: "3-month change in private industry employer costs. Total compensation and benefits start in March 1980 (the BLS added them later, with history back to 1979). Not seasonally adjusted.",
      axis: "3-month change, %",
      series: [
        { k: 0, name: "Total compensation", c: 1 },
        { k: 1, name: "Wages and salaries", c: 3 },
        { k: 2, name: "Benefits", c: 2 },
      ],
      intro: `Laws of the 1970s (OSHA, ERISA, Social Security changes) made benefits a bigger part of what a worker costs.
        In March 1981 benefits jumped 5.9% in one quarter, the biggest rise in the ECI's history: the Social Security tax rate
        and its pay ceiling went up, health insurance followed medical prices, and pensions tried to keep up with inflation.`,
      kpis: (c) => {
        const b = extreme(c, 2);
        const t = extreme(c, 0);
        const from = c.x.indexOf(1980);
        const avg = (k) => average(c.series[k].values.slice(from));
        return [
          { label: "Biggest benefits jump", value: signed(b.v), tone: "is-up", meta: whenText(b.when) + ", the record in 50 years" },
          { label: "Total compensation", value: signed(t.v), tone: "is-up", meta: "its fastest quarter, " + whenText(t.when) },
          { label: "Benefits, typical quarter", value: signed(avg(2)), tone: "is-up", meta: "average 3-month change, 1980 to 1985" },
          { label: "Wages, typical quarter", value: signed(avg(1)), tone: "is-up", meta: "average 3-month change, 1980 to 1985" },
        ];
      },
    },
    "bls-government": {
      chart: 4,
      title: "Private industry vs state and local government, 1982 to 2000",
      sub: "12-month change in wages and salaries and in benefits, private industry and state and local government. Government benefits start in June 1990. Not seasonally adjusted.",
      axis: "12-month change, %",
      series: [
        { k: 0, name: "Private wages", c: 1 },
        { k: 1, name: "Government wages", c: 3 },
        { k: 2, name: "Private benefits", c: 2, dash: [6, 4] },
        { k: 3, name: "Government benefits", c: 4, dash: [6, 4] },
      ],
      intro: `As inflation and wage growth slowed through the 1980s and 1990s, state and local government wages grew faster than
        private wages from 1982 to 1991; then the two grew alike, and by 1996 private wages were growing faster. Government benefits,
        first published in 1990, rose 8.3% in the year to June 1990, their biggest 12-month rise.`,
      kpis: (c) => {
        const ahead = c.series[1].values.filter((v, i) => v != null && v > c.series[0].values[i]).length;
        const known = c.series[1].values.filter((v) => v != null).length;
        const gb = extreme(c, 3);
        const pb = extreme(c, 2);
        const l0 = last(c, 0);
        const l1 = last(c, 1);
        return [
          { label: "Government wages ahead", value: ahead + " of " + known, tone: "", meta: "quarters government wages rose faster than private ones" },
          { label: "Private benefits peak", value: signed(pb.v), tone: "is-up", meta: "12-month change, " + whenText(pb.when) },
          { label: "Government benefits peak", value: signed(gb.v), tone: "is-up", meta: "12-month change, " + whenText(gb.when) },
          { label: "Wages, " + l0.when, value: signed(l0.v), tone: "is-up", meta: "private, vs " + signed(l1.v) + " in government" },
        ];
      },
    },
    "bls-seasonal": {
      chart: 5,
      title: "Benefit costs with and without seasonal adjustment, 1990 to 1995",
      sub: "3-month change in benefit costs, private industry and state and local government. Solid lines are seasonally adjusted; dashed lines are not.",
      axis: "3-month change, %",
      series: [
        { k: 0, name: "Private, adjusted", c: 1 },
        { k: 1, name: "Government, adjusted", c: 3 },
        { k: 2, name: "Private, not adjusted", c: 2, dash: [5, 4] },
        { k: 3, name: "Government, not adjusted", c: 4, dash: [5, 4] },
      ],
      intro: `Benefit costs jump at the same time every year: private employers' benefits rise in March, when new plans and tax
        ceilings start, and state and local governments' in September, when their fiscal year starts. In December 1990 the BLS began
        publishing seasonally adjusted numbers, which take those yearly jumps out (the solid lines).`,
      kpis: (c) => {
        const byQuarter = (k, q) => average(c.series[k].values.filter((v, i) => Math.round((c.x[i] % 1) * 4) === q));
        const others = (k, q) => average(c.series[k].values.filter((v, i) => Math.round((c.x[i] % 1) * 4) !== q));
        return [
          { label: "Private, March", value: signed(byQuarter(2, 0)), tone: "is-up", meta: "average March rise, not adjusted, vs " + signed(others(2, 0)) + " in other quarters" },
          { label: "Government, September", value: signed(byQuarter(3, 2)), tone: "is-up", meta: "average September rise, not adjusted, vs " + signed(others(3, 2)) + " in other quarters" },
          { label: "Private, adjusted", value: signed(average(c.series[0].values)), tone: "is-up", meta: "average 3-month rise, 1990 to 1995" },
          { label: "Government, adjusted", value: signed(average(c.series[1].values)), tone: "is-up", meta: "average 3-month rise, 1990 to 1995" },
        ];
      },
    },
    "bls-health": {
      chart: 6,
      title: "Wages, benefits and health insurance, 1995 to 2015",
      sub: "12-month change in private industry wages and salaries, benefits, and health insurance costs. Not seasonally adjusted.",
      axis: "12-month change, %",
      series: [
        { k: 0, name: "Wages and salaries", c: 3 },
        { k: 1, name: "Benefits", c: 2 },
        { k: 2, name: "Health insurance", c: 1 },
      ],
      intro: `From 1999 to 2010 health insurance costs rose faster than benefits as a whole, peaking at 11.4% in the year to June 2002.
        After the 2002 stock market fall, employers also had to pay more into defined benefit pensions. By March 2004 benefits were about
        a third of compensation but two thirds of its growth. After the 2008 crisis wages grew only 1.3% in a year, among the slowest in the ECI's history.`,
      kpis: (c) => {
        const h = extreme(c, 2);
        const b = extreme(c, 1);
        const w = extreme(c, 0, true);
        const above = c.series[2].values.filter((v, i) => v > c.series[1].values[i]).length;
        return [
          { label: "Health insurance peak", value: signed(h.v), tone: "is-up", meta: "12-month change, " + whenText(h.when) },
          { label: "Benefits peak", value: signed(b.v), tone: "is-up", meta: "12-month change, " + whenText(b.when) },
          { label: "Slowest wages", value: signed(w.v), tone: "is-up", meta: "12-month change, " + whenText(w.when) + ", after the financial crisis" },
          { label: "Health above benefits", value: above + " of " + c.x.length, tone: "", meta: "quarters health insurance rose faster than all benefits" },
        ];
      },
    },
    "bls-industry": {
      chart: 7,
      title: "Wages by industry, 1995 to 2015",
      sub: "12-month change in private industry wages and salaries in selected industries. Healthcare and leisure and hospitality start in 2001 (new industry codes in 2006). Not seasonally adjusted.",
      axis: "12-month change, %",
      series: [
        { k: 0, name: "All industries", c: 8, width: 3 },
        { k: 1, name: "Construction", c: 2 },
        { k: 2, name: "Financial activities", c: 1 },
        { k: 3, name: "Healthcare and social assistance", c: 3 },
        { k: 4, name: "Leisure and hospitality", c: 4 },
      ],
      intro: `Pay in finance moves with commissions and bonuses, so it swings with the markets: big jumps in the late 1990s and
        early 2000s, then a 0.4% fall in the year to March 2009, the only fall here. Construction pay slowed sharply after the
        housing bust. The 2006 switch to new industry codes (NAICS) is why some industries only start in 2001.`,
      kpis: (c) => {
        const stats = c.series.map((s, k) => {
          const vals = s.values.filter((v) => v != null);
          const m = average(vals);
          const sd = Math.sqrt(average(vals.map((v) => (v - m) ** 2)));
          return { k, name: s.name, sd };
        });
        const swing = stats.slice(1).sort((a, b) => b.sd - a.sd);
        const hi = extreme(c, 2);
        const lo = extreme(c, 2, true);
        const con = extreme(c, 1, true);
        return [
          { label: "Finance peak", value: signed(hi.v), tone: "is-up", meta: "12-month change, " + whenText(hi.when) },
          { label: "Finance low", value: signed(lo.v), tone: upDown(lo.v), meta: whenText(lo.when) + ", the only fall in these industries" },
          { label: "Construction low", value: signed(con.v), tone: "is-up", meta: whenText(con.when) + ", after the housing bust" },
          { label: "Swingiest", value: swing[0].name.replace("Financial activities", "Finance"), tone: "", meta: "most up and down, then " + swing[1].name.toLowerCase() },
        ];
      },
    },
    "bls-union": {
      chart: 8,
      title: "Union vs nonunion compensation, 2001 to 2025",
      sub: "12-month change in private industry total compensation costs, by bargaining status. Not seasonally adjusted.",
      axis: "12-month change, %",
      series: [
        { k: 0, name: "Union", c: 1 },
        { k: 1, name: "Nonunion", c: 2 },
      ],
      intro: `When labour got scarce and prices rose in 2021, employers of nonunion workers could raise pay at once: nonunion
        compensation growth peaked at 5.8% in the year to June 2022. Union pay is set by contracts, so it caught up later, peaking at
        6.0% in June 2024. By 2025 both were close to their pre-pandemic pace again.`,
      kpis: (c) => {
        const u = extreme(c, 0);
        const n = extreme(c, 1);
        const lu = last(c, 0);
        const ln = last(c, 1);
        return [
          { label: "Nonunion peak", value: signed(n.v), tone: "is-up", meta: "12-month change, " + whenText(n.when) },
          { label: "Union peak", value: signed(u.v), tone: "is-up", meta: "12-month change, " + whenText(u.when) + ", two years later" },
          { label: "Union, " + lu.when, value: signed(lu.v), tone: "is-up", meta: "12-month change, newest" },
          { label: "Nonunion, " + ln.when, value: signed(ln.v), tone: "is-up", meta: "12-month change, newest" },
        ];
      },
    },
  };

  /* ---------- Chart.js add-on: the recession bands ---------- */

  const recessionBands = {
    id: "blsBands",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.color) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      ctx.fillStyle = o.color;
      RECESSIONS.forEach(([from, to]) => {
        const x1 = Math.max(a.left, scales.x.getPixelForValue(from - 0.125));
        const x2 = Math.min(a.right, scales.x.getPixelForValue(to + 0.125));
        if (x2 > x1) ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
      });
      ctx.restore();
    },
  };

  // Every chart here also gets the Baumol pages' add-ons (end-of-line values, reference lines).
  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([recessionBands], Dash.baumol.plugins);
    return new window.Chart(canvas, cfg);
  }

  /* ---------- Shared bits ---------- */

  function sourceHtml(c, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span><span><b>Source:</b> ' +
      '<a href="' + ECI + '" target="_blank" rel="noopener">U.S. Bureau of Labor Statistics, Employment Cost Index</a>, chart ' + c.chart +
      ' of <a href="' + ARTICLE + '" target="_blank" rel="noopener">"50 years of the Employment Cost Index", Monthly Labor Review, December 2026</a>' +
      ". <b>Period:</b> " + esc(quarter(c.x[0]) + " to " + quarter(c.x[c.x.length - 1])) + "." + (note ? " " + note : "") + "</span></p>"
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
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";

  /* ---------- The page ---------- */

  let root = null;
  let lastKey = "";
  let currentTopic = "bls";
  let chart = null;
  // The lines switched off on each tab, by tab id.
  const hidden = {};
  // The average line: 0 = off (only the quarters), else the years it averages
  // over (Erik's ask: 1, 3 or 5). The same choice on every tab.
  const AVERAGES = [0, 1, 3, 5];
  let avgYears = 3;
  const $ = (id) => root.querySelector("#bls-" + id);

  function pageHtml(tabId) {
    const tab = TABS[tabId];
    const c = chartOf(tab.chart);
    const picks = tab.series.length > 1 && !tab.mixed;
    return `
      <div class="sg-page wt-page bls-page">
        <p class="metric-description sg-intro">${tab.intro}</p>
        <div class="kpis wt-kpis" id="bls-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="bls-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bls-title">${esc(tab.title)}</h2>
            <p class="card-sub">${esc(tab.sub)}<span id="bls-avg-note"></span>${picks ? " Click a name to show or hide its line." : ""}</p>
          </div></div>
          <div class="bm-toolbar bls-toolbar">
            <div class="wt-control"><span class="wt-control-label" id="bls-avg-label">Average line</span>
              <div class="segmented" role="group" aria-labelledby="bls-avg-label" id="bls-avg"></div></div>
          </div>
          ${picks ? '<div class="wt-picks" id="bls-picks" role="group" aria-label="Lines on the chart"></div>' : ""}
          <p class="chart-legend wt-legend" id="bls-legend"></p>
          <div class="sg-chart" style="--sg-h:460px"><canvas id="bls-canvas" role="img" aria-label="${esc(tab.title)}"></canvas></div>
          ${sourceHtml(c, "Grey bands are US recessions (NBER), as shaded in the article.")}
        </section>
      </div>`;
  }

  // The longest average a chart can show: at most half its years, so the
  // line covers at least half the chart (the 5-year chart only gets 1 year).
  const allowed = (tabId, n) => {
    const c = chartOf(TABS[tabId].chart);
    return n === 0 || n * 2 <= c.x[c.x.length - 1] - c.x[0] + 0.25;
  };
  // The average this tab shows: the choice, or the longest it allows.
  const avgFor = (tabId) => (allowed(tabId, avgYears) ? avgYears : Math.max(...AVERAGES.filter((n) => allowed(tabId, n))));
  const avgName = (n) => (n === 1 ? "1-year" : n + "-year") + " average";

  // The average of the past n years (4n quarters) at each quarter; none until
  // there are 4n numbers in a row.
  function rolling(values, n) {
    const w = n * 4;
    return values.map((v, i) => {
      if (i < w - 1) return null;
      const win = values.slice(i - w + 1, i + 1);
      return win.some((x) => x == null) ? null : win.reduce((a, b) => a + b, 0) / w;
    });
  }

  function drawAvgButtons(tabId) {
    const cur = avgFor(tabId);
    $("avg").innerHTML = AVERAGES.map((n) => {
      const ok = allowed(tabId, n);
      return (
        '<button type="button" data-value="' + n + '" aria-pressed="' + (n === cur) + '"' +
        (ok ? "" : ' disabled title="This chart covers too few years for a ' + n + '-year average"') + ">" +
        (n === 0 ? "Off" : n === 1 ? "1 year" : n + " years") + "</button>"
      );
    }).join("");
    $("avg-note").textContent = cur ? " Thick lines: average of the past " + (cur === 1 ? "year" : cur + " years") + " (" + cur * 4 + " quarters); thin lines: each quarter." : "";
  }

  function drawPicks(tabId) {
    const box = $("picks");
    if (!box) return;
    const p = palette();
    const off = hidden[tabId] || new Set();
    box.innerHTML = TABS[tabId].series
      .map((s) => {
        const on = !off.has(s.k);
        return '<button type="button" class="wt-pick" data-k="' + s.k + '" aria-pressed="' + on + '" style="--pick:' + p.series[s.c - 1] + '">' + esc(s.name) + "</button>";
      })
      .join("");
  }

  function drawLegend(tabId) {
    const tab = TABS[tabId];
    const p = palette();
    const band = Dash.withAlpha(p.textSecondary, 0.18);
    const keys = [];
    if (tab.mixed) {
      keys.push(lineKey(tab.series[0].name, p.series[tab.series[0].c - 1]));
      keys.push(boxKey("After inflation: rose", p.up), boxKey("After inflation: fell", p.down));
    }
    const n = avgFor(tabId);
    if (n && tab.mixed) keys.push(lineKey("After inflation, " + avgName(n), p.text));
    if (n && !tab.mixed) {
      const col = tab.series.length === 1 ? p.series[tab.series[0].c - 1] : p.text;
      keys.push(lineKey("Thick: " + avgName(n), col), '<span class="bls-thin-key">' + lineKey("Thin: each quarter", Dash.withAlpha(col, 0.4)).slice(6));
    }
    if (tab.average) keys.push(lineKey("50-year average", p.textSecondary, "2 4"));
    keys.push(boxKey("Recession", band));
    $("legend").innerHTML = keys.join("");
  }

  function datasets(tabId) {
    const tab = TABS[tabId];
    const c = chartOf(tab.chart);
    const p = palette();
    const off = hidden[tabId] || new Set();
    const n = avgFor(tabId);
    const fade = (col) => (n ? Dash.withAlpha(col, tab.mixed ? 0.3 : 0.35) : col);
    const raw = tab.series.map((s, i) => {
      const values = c.series[s.k].values;
      const data = c.x.map((x, j) => ({ x, y: values[j] }));
      if (s.bars) {
        return {
          type: "bar",
          label: s.name,
          blsK: s.k,
          data,
          backgroundColor: values.map((v) => fade(v < 0 ? p.down : p.up)),
          borderWidth: 0,
          barPercentage: 0.8,
          categoryPercentage: 1,
          bmNoEnd: true,
          order: 2,
        };
      }
      const col = p.series[s.c - 1];
      return {
        type: "line",
        label: s.name,
        blsK: s.k,
        data,
        hidden: off.has(s.k),
        borderColor: fade(col),
        backgroundColor: fade(col),
        borderWidth: n ? 1.25 : s.width || (s.dash ? 2 : 2.25),
        borderDash: n ? undefined : s.dash,
        pointRadius: 0,
        pointHoverRadius: n ? 0 : 4,
        pointHitRadius: 6,
        tension: 0,
        spanGaps: false,
        bmNoEnd: !!n || s.bars,
        blsRaw: !!n,
        order: 1.5 + i / 10,
      };
    });
    if (!n) return raw;
    // The average lines, drawn on top of the faded quarters.
    const avg = tab.series.map((s, i) => {
      const values = rolling(c.series[s.k].values, n);
      const col = s.bars ? p.text : p.series[s.c - 1];
      return {
        type: "line",
        label: (s.bars ? "After inflation" : s.name) + ", " + avgName(n),
        blsK: s.k,
        data: c.x.map((x, j) => ({ x, y: values[j] })),
        hidden: off.has(s.k),
        borderColor: col,
        backgroundColor: col,
        borderWidth: s.width ? s.width + 0.5 : 2.75,
        borderDash: s.dash,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 6,
        tension: 0.3,
        cubicInterpolationMode: "monotone",
        spanGaps: false,
        order: i / 10,
      };
    });
    return avg.concat(raw);
  }

  function options(tabId, animate) {
    const tab = TABS[tabId];
    const c = chartOf(tab.chart);
    const p = palette();
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    const all = c.series.filter((s, k) => tab.series.some((t) => t.k === k)).flatMap((s) => s.values).filter((v) => v != null);
    const lo = Math.min(0, ...all);
    const hi = Math.max(...all);
    const step = hi - lo > 8 ? 2 : hi - lo > 3 ? 1 : 0.5;
    const xMin = c.x[0];
    const xLast = c.x[c.x.length - 1];
    const refs = [{ y: 0, color: p.textSecondary, dash: [2, 0], label: "" }];
    if (tab.average) refs.push({ y: average(c.series[0].values), color: p.textSecondary, dash: [2, 4], label: "" });
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: tab.mixed && !avgFor(tabId) ? 8 : 44, top: 6 } },
      interaction: { mode: "index", intersect: false, axis: "x" },
      scales: {
        x: {
          type: "linear",
          min: xMin - (tab.mixed ? 0.25 : 0),
          max: xLast + (tab.mixed ? 0.25 : 0),
          offset: false,
          grid: { display: false },
          border: { display: false },
          afterBuildTicks: (scale) => {
            // Whole years, as many as fit (at least 56 px apart).
            const years = scale.max - scale.min;
            const step = [1, 2, 5, 10].find((s) => scale.width / (years / s) >= 56) || 10;
            const t = [];
            for (let v = Math.ceil(scale.min / step) * step; v <= scale.max; v += step) t.push({ value: v });
            scale.ticks = t;
          },
          ticks: { ...ticks, maxRotation: 0, autoSkip: false, callback: (v) => String(v) },
        },
        y: {
          min: Math.floor(lo / step) * step,
          max: Math.ceil((hi + step * 0.3) / step) * step,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          title: { display: true, text: tab.axis, color: p.textSecondary, font: Dash.chartFont() },
          ticks: { ...ticks, stepSize: step, callback: (v) => pct(v, step < 1 ? 1 : 0) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          filter: (item) => item.raw && item.raw.y != null && !item.dataset.blsRaw,
          itemSort: (a, b) => b.raw.y - a.raw.y,
          callbacks: {
            title: (items) => (items.length ? quarter(items[0].raw.x) + (RECESSIONS.some(([f, t]) => items[0].raw.x >= f && items[0].raw.x <= t) ? " (recession)" : "") : ""),
            label: (item) => " " + item.dataset.label + ": " + signed(item.raw.y),
          },
        },
        blsBands: { color: Dash.withAlpha(p.textSecondary, 0.12) },
        bmEnd: tab.mixed && !avgFor(tabId) ? null : { format: (pt) => pct(pt.y) },
        bmRefs: { items: refs },
      },
    };
  }

  function draw(tabId, animate) {
    if (chart) chart.destroy();
    chart = newChart($("canvas"), { type: "line", data: { datasets: datasets(tabId) }, options: options(tabId, animate) });
  }

  function wire(tabId) {
    $("avg").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || b.disabled) return;
      avgYears = Number(b.dataset.value);
      drawAvgButtons(tabId);
      drawLegend(tabId);
      draw(tabId, false);
    });
    const box = $("picks");
    if (!box) return;
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-k]");
      if (!b) return;
      const k = Number(b.dataset.k);
      const off = (hidden[tabId] = hidden[tabId] || new Set());
      if (off.has(k)) off.delete(k);
      else {
        if (off.size >= TABS[tabId].series.length - 1) return; // keep at least one line
        off.add(k);
      }
      drawPicks(tabId);
      chart.data.datasets.forEach((ds) => (ds.hidden = off.has(ds.blsK)));
      chart.update();
    });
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

  function render(container, topicId) {
    root = container;
    const tabId = TABS[topicId] ? topicId : "bls";
    currentTopic = tabId;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = tabId + "|" + mode;
    if (key === lastKey && chart) return; // nothing changed

    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && key.split("|")[0] !== lastKey.split("|")[0];
    lastKey = key;
    if (chart) chart.destroy();
    chart = null;

    root.innerHTML = pageHtml(tabId);
    $("kpis").innerHTML = TABS[tabId].kpis(chartOf(TABS[tabId].chart)).map(kpiHtml).join("");
    drawAvgButtons(tabId);
    drawPicks(tabId);
    drawLegend(tabId);
    wire(tabId);
    draw(tabId, animate);
    wireTabLinks();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  Dash.bls = {
    // Draws the page for `topicId` (one of the BLS tabs) into `container`.
    render,
    // The tabs, for tests: id -> which chart of the article it shows.
    tabs: () => Object.fromEntries(Object.entries(TABS).map(([id, t]) => [id, t.chart])),
  };
})();
