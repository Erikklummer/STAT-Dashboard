/*
 * new-economy.js: "The new economy" page.
 *
 * Erik asked for this in January 2027: the US economy looks great on paper
 * (jobs, GDP per person, unemployment), while consumers, new graduates and
 * people looking for a job have it about as bad as in the 2008 crisis. The
 * page is split in two by a hard line: the good numbers above it, the bad
 * ones below it, all over the same years.
 *
 * The numbers are in js/data/new-economy.js (made by
 * tools/build-new-economy.py; sources in tools/data/new-economy/SOURCES.md).
 * The texts are written from them, so they follow along when it is refreshed.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.NEW_ECONOMY;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v) => num(v, 1) + "%";
  const color = (name) => Dash.cssColor(name) || "#888";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // "2008-11" -> 2008.83, "November 2008", and for GDP "2008 Q4".
  const toX = (m) => +m.slice(0, 4) + (+m.slice(5) - 1) / 12;
  const monthName = (m) => MONTHS[+m.slice(5) - 1] + " " + m.slice(0, 4);
  const quarterName = (m) => m.slice(0, 4) + " Q" + Math.ceil(+m.slice(5) / 3);

  const rows = (id) => D().series[id];
  const last = (id) => rows(id)[rows(id).length - 1];
  const within = (id, a, b) => rows(id).filter((r) => r[0] >= a && r[0] <= b);
  const highest = (list) => list.reduce((a, b) => (b[1] > a[1] ? b : a));
  const lowest = (list) => list.reduce((a, b) => (b[1] < a[1] ? b : a));
  const average = (list) => list.reduce((a, b) => a + b[1], 0) / list.length;
  const at = (id, m) => rows(id).find((r) => r[0] === m)[1];

  /* ---------- The six cards ---------- */

  const FRED = (id) => "https://fred.stlouisfed.org/series/" + id;
  const SRC = {
    jobs: { text: "US Bureau of Labor Statistics, via FRED", url: FRED("PAYEMS") },
    gdp: { text: "US Bureau of Economic Analysis, via FRED", url: FRED("A939RX0Q048SBEA") },
    unemployment: { text: "US Bureau of Labor Statistics, via FRED", url: FRED("UNRATE") },
    sentiment: { text: "University of Michigan, via FRED", url: FRED("UMCSENT") },
    graduates: { text: "Federal Reserve Bank of New York, The Labor Market for Recent College Graduates", url: "https://www.newyorkfed.org/research/college-labor-market" },
    hires: { text: "US Bureau of Labor Statistics (JOLTS), via FRED", url: FRED("JTSHIR") },
  };

  // Each card: title, sub, the big number, one sentence about it, the lines
  // and the scale. `good` cards stand above the line, the others below it.
  const CARDS = {
    jobs: () => {
      const [m, v] = last("jobs");
      const top = highest(rows("jobs"));
      const before = highest(within("jobs", "2007-01", "2008-12"));
      return {
        good: true,
        title: "Jobs at a record level",
        sub: "People on US payrolls, millions",
        value: num(v / 1000, 1) + " million",
        text:
          "jobs in " + monthName(m) + (top[0] === m ? ", the most ever. " : ", just " + num((top[1] - v) * 1000) + " short of the record set in " + monthName(top[0]) + ". ") +
          "That is " + num((v - before[1]) / 1000) + " million more than at the top before the 2008 crisis.",
        lines: [{ id: "jobs", name: "Jobs", scale: 1 / 1000 }],
        y: { min: 120, max: 165, step: 10 },
        format: (x) => num(x, 1) + " million",
        tick: (x) => num(x),
        note: "The scale starts at 120 million. The newest two months can still be revised.",
      };
    },
    gdp: () => {
      const list = rows("gdp");
      const [m, v] = last("gdp");
      const grew = (v / list[list.length - 5][1] - 1) * 100;
      return {
        good: true,
        title: "GDP per person keeps climbing",
        sub: "After inflation, in 2017 dollars",
        value: "$" + num(v),
        text:
          "per person in " + quarterName(m) + (highest(list)[0] === m ? ", a record. " : ". ") + "Up " + pct(grew) +
          " in a year, against " + pct(D().gdpGrowth.from2007to2019) + " a year from 2007 to 2019. The average since " + D().gdpGrowth.startYear + " is " + pct(D().gdpGrowth.sinceStart) + ".",
        lines: [{ id: "gdp", name: "GDP per person" }],
        y: { min: 45000, max: 75000, step: 10000 },
        format: (x) => "$" + num(x),
        tick: (x) => "$" + num(x / 1000) + "k",
        when: quarterName,
        note: "The scale starts at $45,000.",
      };
    },
    unemployment: () => {
      const [m, v] = last("unemployment");
      const peak = highest(within("unemployment", "2008-01", "2012-12"));
      return {
        good: true,
        title: "Unemployment is low",
        sub: "People looking for work, % of the workforce",
        value: pct(v),
        text: "unemployed in " + monthName(m) + ". After the 2008 crisis it reached " + pct(peak[1]) + " (" + monthName(peak[0]) + ").",
        lines: [{ id: "unemployment", name: "Unemployment" }],
        y: { min: 0, max: 15, step: 5 },
        format: pct,
        tick: (x) => x + "%",
        note: "October 2025 is missing (government shutdown).",
      };
    },
    sentiment: () => {
      const [m, v] = last("sentiment");
      const worst = lowest(within("sentiment", "2008-01", "2008-12"));
      const low = D().sentimentLow;
      return {
        title: "Consumers feel as bad as in 2008",
        sub: "Consumer sentiment index, 1966 = 100",
        value: num(v, 1),
        text:
          "in " + monthName(m) + ". The worst month of 2008 was " + num(worst[1], 1) + ". In " + monthName(low[0]) + " it fell to " + num(low[1], 1) +
          ", the lowest since the survey began in " + D().sentimentStart + ".",
        lines: [{ id: "sentiment", name: "Consumer sentiment" }],
        y: { min: 40, max: 120, step: 20 },
        refs: [{ y: worst[1], label: "Worst month of 2008" }],
        format: (x) => num(x, 1),
        tick: (x) => num(x),
        note: "The scale starts at 40.",
      };
    },
    graduates: () => {
      const [m, v] = last("graduates");
      const in2008 = average(within("graduates", "2008-01", "2008-12"));
      const peak = highest(within("graduates", "2008-01", "2014-12"));
      const gap = v - at("everyone", m);
      const slump = (id) => average(within(id, ...D().recessions[1]));
      const before = slump("everyone") - slump("graduates");
      return {
        title: "New graduates: worse than in 2008",
        sub: "Unemployment of graduates aged 22 to 27",
        value: pct(v),
        text:
          "in " + monthName(m) + ", against " + pct(in2008) + " in 2008. It peaked at " + pct(peak[1]) + " in " + peak[0].slice(0, 4) +
          ". In the 2008 recession graduates did " + num(before, 1) + " points better than everyone else. Now they do " + num(gap, 1) + " points worse.",
        lines: [
          { id: "graduates", name: "New graduates" },
          { id: "everyone", name: "Everyone", quiet: true },
        ],
        y: { min: 0, max: 15, step: 5 },
        format: pct,
        tick: (x) => x + "%",
        note: "Bachelor's degree or higher. Three-month averages. Everyone is aged 16 to 65. Students are left out.",
      };
    },
    hires: () => {
      const [m, v] = last("hires");
      const in2008 = average(within("hires", "2008-01", "2008-12"));
      const low = lowest(within("hires", "2008-01", "2012-12"));
      return {
        title: "Hiring is as slow as in 2008",
        sub: "People hired in a month, % of all jobs",
        value: pct(v),
        text: "in " + monthName(m) + ". The average of 2008 was " + pct(in2008) + ". The low of the crisis was " + pct(low[1]) + " (" + monthName(low[0]) + ").",
        lines: [{ id: "hires", name: "Hires" }],
        y: { min: 2, max: 6.5, step: 1 },
        refs: [{ y: in2008, label: "Average of 2008" }],
        format: pct,
        tick: (x) => x + "%",
        note: "The scale starts at 2%.",
      };
    },
  };

  /* ---------- Page ---------- */

  function cardHtml(id) {
    const c = CARDS[id]();
    const main = c.good ? "var(--up)" : "var(--down)";
    const list = rows(id);
    const when = c.when && id === "gdp" ? c.when : monthName;
    // The key: a short piece of each line, dashed for the 2008 level.
    const key = (label, stroke, dash) =>
      '<span><svg class="ne-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="0" y1="5" x2="22" y2="5" style="stroke:' + stroke + (dash ? ";stroke-dasharray:5 4" : "") + '"/></svg>' + esc(label) + "</span>";
    const keys = c.lines.map((l) => key(l.name, l.quiet ? "var(--series-8)" : main)).concat((c.refs || []).map((r) => key(r.label, "var(--text-secondary)", true)));
    return `
      <section class="card sg-card ne-card" aria-labelledby="ne-${id}-title">
        <div class="card-head"><div class="card-title">
          <h2 id="ne-${id}-title">${esc(c.title)}</h2>
          <p class="card-sub">${esc(c.sub)}</p>
        </div></div>
        <div class="ne-number"><span class="kpi-value">${esc(c.value)}</span><p class="kpi-meta">${esc(c.text)}</p></div>
        ${keys.length > 1 ? '<p class="chart-legend wt-legend">' + keys.join("") + "</p>" : ""}
        <div class="sg-chart"><canvas id="ne-${id}-canvas" role="img" aria-label="${esc(c.title + ". " + c.value + " " + c.text)}"></canvas></div>
        <p class="sg-source"><span><b>Source:</b> <a href="${esc(SRC[id].url)}" target="_blank" rel="noopener">${esc(SRC[id].text)}</a>.
          <b>Period:</b> ${when(list[0][0])} to ${when(last(id)[0])}. ${esc(c.note)}</span></p>
      </section>`;
  }

  const halfHtml = (side, title, text, ids) => `
    <section class="ne-half ne-${side}" aria-labelledby="ne-${side}-title">
      <header class="ne-head"><h2 class="ne-title" id="ne-${side}-title">${title}</h2><p>${text}</p></header>
      <div class="ne-cards">${ids.map(cardHtml).join("")}</div>
    </section>`;

  const GOOD = ["jobs", "gdp", "unemployment"];
  const BAD = ["sentiment", "graduates", "hires"];

  const pageHtml = () =>
    '<div class="sg-page ne-page">' +
    halfHtml("good", "On paper, the economy looks great", "The United States in the official numbers. Grey bands are recessions.", GOOD) +
    '<hr class="ne-line" />' +
    halfHtml("bad", "In real life, it feels like a recession", "The same country and the same years. Officially, the last recession ended in April 2020.", BAD) +
    "</div>";

  /* ---------- Charts ---------- */

  // The recessions as pale bands behind the lines.
  const recessions = {
    id: "neRecessions",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.color) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      ctx.beginPath();
      ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top);
      ctx.clip();
      ctx.fillStyle = o.color;
      D().recessions.forEach(([from, to]) => {
        const x1 = scales.x.getPixelForValue(toX(from));
        const x2 = scales.x.getPixelForValue(toX(to));
        ctx.fillRect(x1, a.top, Math.max(3, x2 - x1), a.bottom - a.top);
      });
      ctx.restore();
    },
  };

  function draw(id, animate) {
    const c = CARDS[id]();
    const p = Dash.chartTheme();
    const main = color(c.good ? "--up" : "--down");
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    const when = c.when || monthName;
    const cfg = {
      type: "line",
      data: {
        datasets: c.lines.map((l) => {
          const stroke = l.quiet ? color("--series-8") : main;
          return {
            label: l.name,
            data: rows(l.id).map(([m, v]) => ({ x: toX(m), y: v * (l.scale || 1), m })),
            borderColor: stroke,
            backgroundColor: stroke,
            borderWidth: l.quiet ? 1.5 : 2.25,
            order: l.quiet ? 1 : 0,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointHitRadius: 10,
            tension: 0,
          };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
        layout: { padding: { right: 8, top: 8 } },
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: 2000,
            max: Math.max(...GOOD.concat(BAD).map((k) => toX(last(k)[0]))) + 0.1,
            grid: { display: false },
            border: { display: false },
            afterBuildTicks: (scale) => {
              const t = [];
              for (let v = Math.ceil(scale.min / 5) * 5; v <= scale.max; v += 5) t.push({ value: v });
              if (t.length > 1) scale.ticks = t;
            },
            ticks: { ...ticks, maxRotation: 0, callback: (v) => String(Math.round(v * 100) / 100) },
          },
          y: {
            min: c.y.min,
            max: c.y.max,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            ticks: { ...ticks, stepSize: c.y.step, includeBounds: false, callback: c.tick },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            itemSort: (a, b) => b.raw.y - a.raw.y,
            callbacks: {
              title: (items) => (items.length ? when(items[0].raw.m) : ""),
              label: (item) => " " + item.dataset.label + ": " + c.format(item.raw.y),
            },
          },
          bmRefs: { items: (c.refs || []).map((r) => ({ y: r.y, color: p.textSecondary })) },
          neRecessions: { color: Dash.withAlpha(p.textSecondary, 0.16) },
        },
      },
      plugins: Dash.baumol.plugins.concat([recessions]),
    };
    charts.push(new window.Chart(root.querySelector("#ne-" + id + "-canvas"), cfg));
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastMode = null;
  let charts = [];

  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    if (mode === lastMode && charts.length) return; // nothing changed
    // Animate the first time the page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && lastMode === null;
    lastMode = mode;
    charts.forEach((c) => c.destroy());
    charts = [];
    root.innerHTML = pageHtml();
    GOOD.concat(BAD).forEach((id) => draw(id, animate));
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // Draws the page into `container`.
  Dash.newEconomy = { render };
})();
