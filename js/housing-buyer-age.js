/*
 * housing-buyer-age.js — "How old is a home buyer?", under the big-city chart on
 * the Housing appreciation page (Erik, January 2027).
 *
 * The median age of everyone who buys a home is only published for two years
 * (2000 and 2024). Between them the line is an estimate: it moves as many years
 * as the average age of house buyers did. It is dashed, and the page says so.
 *
 * Numbers: js/data/housing-buyer-age.js. Used by js/housing-afford.js.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_BUYER_AGE_DATA;
  const color = (name) => Dash.cssColor(name) || "#888";
  const COUNTED = [2000, 2024];

  const points = (s) => s.values.map((y, i) => ({ x: s.first + i, y }));

  // The median: counted in 2000 and 2024, in between it follows the house buyers' average.
  function median() {
    const d = D();
    const mean = points(d.houseMean);
    const base = mean.find((p) => p.x === COUNTED[0]).y;
    return mean
      .map((p) => ({ x: p.x, y: d.median[COUNTED[0]] + (p.y - base), estimate: p.x !== COUNTED[0] }))
      .concat({ x: COUNTED[1], y: d.median[COUNTED[1]], estimate: false });
  }

  // Dots with a number on the years Erik asked about, and the years without numbers.
  const labels = {
    id: "haBuyerAgeLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.dots) return;
      const { ctx, chartArea: a, scales } = chart;
      const number = Dash.cssColor("--font-number") || "serif";
      const body = Dash.chartFont().family;
      const px = (p) => [scales.x.getPixelForValue(p.x), scales.y.getPixelForValue(p.y)];
      const write = (text, x, y) => {
        ctx.strokeStyle = o.paper;
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.strokeText(text, x, y);
        ctx.fillText(text, x, y);
      };
      ctx.save();
      // The years nobody has counted.
      const gapEnd = scales.x.getPixelForValue(o.gapEnd);
      ctx.fillStyle = o.gapColor;
      ctx.fillRect(a.left, a.top, gapEnd - a.left, a.bottom - a.top);
      ctx.fillStyle = o.soft;
      ctx.font = "500 12px " + body;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ["No Danish count", "of all buyers found", "before 1996"].forEach((t, i) => ctx.fillText(t, (a.left + gapEnd) / 2, a.top + 24 + i * 16));
      ctx.textBaseline = "alphabetic";
      o.dots.forEach((p) => {
        const [x, y] = px(p);
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = p.estimate ? o.paper : p.color;
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.font = "600 " + (p.estimate ? 16 : 24) + "px " + number;
        write((p.estimate ? "about " : "") + Math.round(p.y), x, y + (p.estimate ? 26 : 32));
      });
      ctx.restore();
    },
  };

  // Each line's name at its end. The full screen graph swaps this one for its own (js/graph-view.js).
  const ends = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, scales } = chart;
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      o.items.forEach((e) => {
        const x = scales.x.getPixelForValue(e.x) + 14;
        const y = scales.y.getPixelForValue(e.y);
        ctx.fillStyle = e.color;
        ctx.font = "600 15px " + (Dash.cssColor("--font-number") || "serif");
        ctx.fillText(e.number, x, y);
        ctx.fillStyle = o.text;
        ctx.font = "600 12px " + Dash.chartFont().family;
        ctx.fillText(e.name, x, y + (e.number ? 17 : 0));
      });
      ctx.restore();
    },
  };

  function chartConfig(animate) {
    const t = Dash.chartTheme();
    const main = color("--c3");
    const first = color("--c2");
    const d = D();
    const med = median();
    const mean = points(d.houseMean);
    const fm = points(d.firstMedian).map((p) => ({ ...p, estimate: true }));
    const line = (label, col, data, extra) => ({
      label, data, borderColor: col, backgroundColor: col, borderWidth: 2.5, borderJoinStyle: "round",
      pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: t.surface, tension: 0, ...(extra || {}),
    });
    const last = (a) => a[a.length - 1];
    return {
      type: "line",
      data: {
        datasets: [
          line("All buyers, median", main, med, { borderWidth: 3, borderDash: [7, 5] }),
          line("House buyers, average", t.textSecondary, mean, { borderWidth: 2 }),
          line("First-time buyers, median", first, fm, { segment: { borderDash: (c) => (c.p0.parsed.x < d.firstMedian.fewerUntil ? [3, 4] : undefined) } }),
        ],
      },
      plugins: [labels, ends],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
        layout: { padding: { top: 12, right: 84 } },
        interaction: { mode: "x", intersect: false },
        scales: {
          x: {
            type: "linear", min: 1987, max: 2026, grid: { display: false }, border: { color: t.border },
            ticks: { color: t.textSecondary, font: Dash.chartNumberFont(), stepSize: 2, maxRotation: 0, includeBounds: false, callback: (v) => String(v) },
          },
          y: {
            min: 26, max: 44, grid: { color: t.grid, drawTicks: false }, border: { display: false },
            title: { display: true, text: "Age when buying (from 26)", color: t.textSecondary, font: Dash.chartFont() },
            ticks: { color: t.textSecondary, font: Dash.chartNumberFont(), padding: 8, stepSize: 2 },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(t),
            callbacks: {
              title: (list) => (list.length ? String(list[0].raw.x) : ""),
              label: (item) => " " + item.dataset.label + ": " + (item.raw.estimate ? "about " + Math.round(item.raw.y) : item.raw.estimate === false ? item.raw.y : item.raw.y.toFixed(1)),
            },
          },
          haBuyerAgeLabels: {
            dots: med
              .filter((p) => [2000, 2006, 2016, 2024].includes(p.x))
              .map((p) => ({ ...p, color: main }))
              .concat([1990, 2006, 2016].map((y) => ({ ...fm.find((p) => p.x === y), color: first }))),
            gapEnd: 1996, gapColor: Dash.withAlpha(t.textSecondary, 0.08),
            paper: t.surface, soft: t.textSecondary,
          },
          endLabels: {
            text: t.text,
            items: [
              { ...last(med), number: "", name: "All buyers, median", color: main },
              { ...last(mean), number: last(mean).y.toFixed(1), name: "House buyers, average", color: t.textSecondary },
              { ...last(fm), number: "about " + Math.round(last(fm).y), name: "First-time buyers, median", color: first },
            ],
          },
        },
      },
    };
  }

  const SOURCES = [
    ["Danmarks Nationalbank, Analysis 27/2025 (median, 2000 and 2024)", "https://www.nationalbanken.dk/media/rfvljjj1/et-boligmarked-i-to-tempi.pdf"],
    ["DST Analyse 2020:15 (house buyers, 1996–2018)", "https://www.dst.dk/analysepdf/42797"],
    ["RealMæglerne with DST numbers (first-time buyers, 1987–2020)", "https://www.realmaeglerne.dk/realmaeglerne/presse/alder-paa-foerstegangskoebere-er-historisk-hoej"],
    ["DST, first-time buyers by age (2007–2018)", "https://www.dst.dk/da/Statistik/udgivelser/bagtal/2019-12-17-rekordmange-foestegangskoebere"],
  ];

  function html() {
    const link = ([s, url]) => '<a href="' + url + '" target="_blank" rel="noopener">' + s + "</a>";
    return `
      <div class="card sg-card ha-afford ha-buyer-age" id="ha-card-buyer-age">
        <div class="card-head"><div class="card-title">
          <h2 id="ha-buyer-age-title">The median home buyer was 39 in 2024, up from 35 in 2000</h2>
          <p class="card-sub">Age when buying a home in Denmark. Filled dots are counted; everything marked "about" is our estimate.</p>
        </div></div>
        <div class="sg-chart ha-buyer-age-chart"><canvas id="ha-buyer-age-canvas" role="img" aria-labelledby="ha-buyer-age-title"></canvas></div>
        <details class="sg-source ha-source"><summary><span class="sg-badge is-read" title="Experimental: the graph joins sources that count different buyers">Experimental</span> <span class="ha-source-word">Sources</span></summary><span><b>Source:</b> ${SOURCES.map(link).join(" · ")}. <b>Period:</b> 1987–2024.</span></details>
      </div>
      <details class="ha-method ha-fold">
        <summary>What the ages count</summary>
        <ol>
          <li><b>All buyers, median.</b> Half of the buyers of houses and apartments are younger, half are older. Nationalbanken gives
            two years: 35 in 2000 and 39 in 2024. For the newest years it only counts homes bought with a loan, and people who pay cash
            are often older, so the real number for 2024 may be higher.</li>
          <li><b>The years between.</b> Estimated: the median moves as many years as the average age of house buyers did. That gives about
            36 in 2006 and about 38 in 2016, and the same 39 in 2018 as Nationalbanken counted in 2024.</li>
          <li><b>House buyers, average.</b> Buyers of one-family houses, read from Statistics Denmark's graph. An average is
            higher than a median, because a few buyers are very old.</li>
          <li><b>First-time buyers, median.</b> People who had not owned property for three years. We worked it out from
            the number of buyers in each age group, so it can be off by about a year: Statistics Denmark's own study says about 32
            in every year from 2012 to 2022.</li>
          <li><b>1987 to 1993 (dotted).</b> These years hold only about a third as many buyers as the years after, so records are
            probably missing. That makes them less certain, 1991 most of all.</li>
          <li><b>All buyers before 1996.</b> We found no Danish count of them.</li>
        </ol>
        <p><b>Next to the US:</b> the National Association of Realtors' yearly survey has the median American buyer at 31 in 1981 and
          ${link(["58 in 2026", "https://tcsr.realtor/wp-content/uploads/2026/11/2026-NAR-Profile-of-Buyers-and-Sellers.pdf"])}.</p>
      </details>`;
  }

  let chart = null;
  function create(root, animate) {
    destroy();
    chart = new window.Chart(root.querySelector("#ha-buyer-age-canvas"), chartConfig(animate));
  }
  function destroy() {
    if (chart) chart.destroy();
    chart = null;
  }

  Dash.housingBuyerAge = { html, create, destroy, median };
})();
