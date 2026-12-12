/*
 * tinder.js — the "Tinder Inequality" pages: the four charts of the blog post
 * "Tinder Experiments II" (worst-online-dater, Medium, March 2015), which
 * treats Tinder as an economy where the money is "likes" (right swipes) and
 * measures how unequally they are shared, as economists do with income.
 *
 * Erik asked for this in December 2026. It is one page to scroll (at first it
 * was four tabs; Erik asked to combine them), one part per chart of the article:
 *
 *   Who likes whom     figure 1, how attractive a man must be for a woman to like him
 *   Lorenz curve       figure 2, share of likes vs share of men, next to US income
 *   Gini vs countries  figure 3, Tinder's Gini coefficient among 162 countries
 *   Likes by looks     figure 4, share of women who like a man, by his looks,
 *                      with a small calculator ("where would I be?")
 *
 * The numbers are in js/data/tinder.js (curves read off the article's pictures).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.TINDER_DATA;
  const F = () => Dash.TINDER_DATA.facts;
  const ARTICLE =
    "https://medium.com/@worstonlinedater/tinder-experiments-ii-guys-unless-you-are-really-hot-you-are-probably-better-off-not-wasting-your-2ddf370a6e9a";

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const ordinal = (n) => {
    const r = Math.round(n);
    const s = r % 100 >= 11 && r % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][r % 10] || "th";
    return r + s;
  };
  // A share of women in %, with as many decimals as it needs (0.087% / 0.87% / 8.7% / 21%).
  const share = (v) => num(v, v < 0.1 ? 3 : v < 1 ? 2 : v < 10 ? 1 : 0) + "%";
  const oneIn = (v) => "1 in " + num(Math.round(100 / v));

  // The article's formula: attractiveness% = 16.8 · ln(like%) + 52.3, both ways.
  const looksFromLikes = (like) => F().fit.a * Math.log(like) + F().fit.b;
  const likesFromLooks = (looks) => Math.exp((looks - F().fit.b) / F().fit.a);

  // A curve given at a few points, as a value at any x (straight lines between points).
  function at(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i];
      if (x <= x1) {
        const [x0, y0] = points[i - 1];
        return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
    }
    return points[points.length - 1][1];
  }
  const every = (step, fn) => {
    const out = [];
    for (let x = 0; x <= 100 + 1e-9; x += step) out.push(fn(Math.round(x * 10) / 10));
    return out;
  };
  const lorenzPoints = () => D().lorenz.tinder.map((y, i) => ({ x: i * 5, y }));
  const usPoints = () => {
    const q = D().lorenz.usQuintiles.map((y, i) => [i * 20, y]);
    return every(5, (x) => ({ x, y: Math.round(at(q, x) * 10) / 10 }));
  };

  function palette() {
    const t = Dash.chartTheme();
    return {
      ...t,
      tinder: color("--series-10"), // the article's pink
      blue: color("--series-3"),
      muted: t.textSecondary,
    };
  }

  /* ---------- Chart.js add-ons used here ---------- */

  // Text written inside the chart at a data point: { x, y, text, color, align, dx, dy, bold, size }.
  const labels = {
    id: "tdLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, scales } = chart;
      ctx.save();
      ctx.textBaseline = "middle";
      o.items.forEach((l) => {
        const x = scales.x.getPixelForValue(l.x) + (l.dx || 0);
        const y = scales.y.getPixelForValue(l.y) + (l.dy || 0);
        ctx.font = (l.bold ? "600 " : "500 ") + (l.size || 12) + "px " + (l.number ? Dash.chartNumberFont() : Dash.chartFont()).family;
        ctx.textAlign = l.align || "left";
        if (l.halo) {
          ctx.lineWidth = 4;
          ctx.lineJoin = "round";
          ctx.strokeStyle = l.halo;
          ctx.strokeText(l.text, x, y);
        }
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, x, y);
      });
      ctx.restore();
    },
  };

  // A marked point with dashed lines down to the x axis and across to the
  // y axis, so its two numbers can be read: { x, y, color }.
  const guides = {
    id: "tdGuides",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      o.items.forEach((g) => {
        const x = scales.x.getPixelForValue(g.x);
        const y = scales.y.getPixelForValue(g.y);
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        if (!g.noDown) {
          ctx.moveTo(x, a.bottom);
          ctx.lineTo(x, y);
        }
        ctx.moveTo(x, y);
        ctx.lineTo(a.left, y);
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([guides, labels]);
    return new window.Chart(canvas, cfg);
  }

  function baseOptions(p, animate) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: 24, top: 8 } },
      interaction: { mode: "nearest", intersect: false, axis: "x" },
      plugins: { legend: { display: false } },
    };
  }

  const axisTitle = (p, text) => ({ display: true, text, color: p.textSecondary, font: Dash.chartFont() });
  const pctAxis = (p, title, extra) => ({
    type: "linear",
    min: 0,
    max: 100,
    grid: { color: p.grid, drawTicks: false },
    border: { display: false },
    title: axisTitle(p, title),
    ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8, stepSize: 20, maxRotation: 0, callback: (v) => v + "%" },
    ...(extra || {}),
  });

  /* ---------- The parts of the page (one per chart) ---------- */

  const TABS = {
    tinder: {
      figure: 1,
      title: "How attractive a man must be for a woman to like him",
      sub:
        "By how attractive she is herself. Both axes are percentiles: 0 is the least attractive, 100 the most. " +
        "Read the line across: a woman at the 22nd percentile only likes men from the 80th percentile up (the top 20%).",
      intro: () => `On average the women liked ${F().likeRate}% of the men they saw. But not a random ${F().likeRate}%:
        they mostly like the same, best-looking men. So <b>the bottom ${F().bottomMen}% of men compete for the bottom
        ${F().bottomWomen}% of women</b>, while the top ${100 - F().bottomWomen}% of women compete for the top
        ${100 - F().bottomMen}% of men. <a href="#" data-jump="tinder-lorenz">How unequal is that?</a>`,
      kpis: () => [
        { label: "Average woman likes", value: F().likeRate + "%", meta: "of the men she sees (her own answer; a New York Times experiment found " + F().nytLikeRate + "%)" },
        { label: "Bottom " + F().bottomMen + "% of men", value: F().bottomWomen + "%", meta: "of women are left to them: the least attractive " + F().bottomWomen + "%" },
        { label: "Top " + (100 - F().bottomMen) + "% of men", value: 100 - F().bottomWomen + "%", meta: "of women compete for them" },
        { label: "Men like more", value: num(F().menLikeMore, 1) + "×", meta: "a man likes a woman " + num(F().menLikeMore, 1) + " times as often as she likes him" },
      ],
      legend: (p) => [boxKey("Female advantage: he is more likely to like her", Dash.withAlpha(p.tinder, 0.45)), boxKey("Male advantage: she is more likely to like him", Dash.withAlpha(p.blue, 0.45))],
      chart(p, animate) {
        const pts = every(0.5, (x) => ({ x, y: Math.round(at(D().choosiness, x) * 10) / 10 }));
        const o = baseOptions(p, animate);
        return {
          type: "line",
          data: {
            datasets: [
              {
                label: "top",
                data: [{ x: 0, y: 100 }, { x: 100, y: 100 }],
                borderWidth: 0,
                pointRadius: 0,
                pointHitRadius: 0,
                fill: { target: 1 },
                backgroundColor: Dash.withAlpha(p.blue, 0.3),
                tdSkip: true,
              },
              {
                label: "Least attractive man she likes",
                data: pts,
                borderColor: p.text,
                borderWidth: 2.25,
                pointRadius: 0,
                pointHoverRadius: 4,
                pointHitRadius: 6,
                tension: 0,
                fill: "origin",
                backgroundColor: Dash.withAlpha(p.tinder, 0.3),
              },
            ],
          },
          options: {
            ...o,
            scales: {
              x: pctAxis(p, "Her attractiveness (percentile of women)"),
              y: pctAxis(p, "Least attractive man she likes (percentile)"),
            },
            plugins: {
              ...o.plugins,
              tooltip: {
                ...Dash.chartTooltipStyle(p),
                filter: (item) => !item.dataset.tdSkip,
                callbacks: {
                  title: (items) => (items.length ? "A woman at the " + ordinal(items[0].raw.x) + " percentile" : ""),
                  label: (item) => " likes men from the " + ordinal(item.raw.y) + " percentile up (the top " + num(100 - item.raw.y, item.raw.y % 1 ? 1 : 0) + "%)",
                },
              },
              tdGuides: { items: [{ x: F().bottomWomen, y: F().bottomMen, color: p.text }] },
              tdLabels: {
                items: [
                  { x: 6, y: 92, text: "Male advantage", color: p.text, size: 14, bold: true },
                  { x: 55, y: 45, text: "Female advantage", color: p.text, size: 14, bold: true },
                  {
                    x: F().bottomWomen,
                    y: F().bottomMen,
                    dx: 10,
                    dy: 18,
                    text: "Bottom " + F().bottomWomen + "% of women ↔ bottom " + F().bottomMen + "% of men",
                    color: p.text,
                    halo: Dash.withAlpha(p.surface, 0.85),
                  },
                ],
              },
            },
          },
        };
      },
    },

    "tinder-lorenz": {
      figure: 2,
      title: 'Lorenz curve: Tinder "likes" vs US income',
      sub:
        "Line up everyone from the fewest likes (or least income) to the most. The curves show what share of all likes or income the bottom x% get. " +
        "The straight diagonal is perfect equality; the shaded gap is Tinder's inequality.",
      intro: () => `A Lorenz curve is how economists draw inequality. Line people up from poorest to richest and plot what share
        of all the money the poorest x% have. If everyone had the same, it would be the straight diagonal. The further the curve
        sags below it, the more unequal. Tinder's curve sags far below the curve of US incomes: <b>the bottom half of men share
        about 9% of the likes, while the top 20% get about 59%</b> (the top 20% of US households get about 50% of the income).`,
      kpis: () => {
        const t = D().lorenz.tinder;
        return [
          { label: "Bottom 50% of men", value: Math.round(t[10]) + "%", meta: "of all likes (if equal: 50%)" },
          { label: "Top 20% of men", value: Math.round(100 - t[16]) + "%", meta: "of all likes (if equal: 20%)" },
          { label: "Top 10% of men", value: Math.round(100 - t[18]) + "%", meta: "of all likes (if equal: 10%)" },
          { label: "Top 20% in the US", value: Math.round(100 - D().lorenz.usQuintiles[4]) + "%", meta: "of all household income, for comparison" },
        ];
      },
      legend: (p) => [lineKey('Tinder "likes"', p.tinder), lineKey("US income", p.blue), lineKey("Perfect equality", p.muted, "5 4")],
      chart(p, animate) {
        const o = baseOptions(p, animate);
        const line = (label, data, col, extra) => ({
          label,
          data,
          borderColor: col,
          backgroundColor: col,
          borderWidth: 2.5,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHitRadius: 6,
          tension: 0,
          ...(extra || {}),
        });
        const t = D().lorenz.tinder;
        return {
          type: "line",
          data: {
            datasets: [
              line("Perfect equality", every(5, (x) => ({ x, y: x })), p.muted, { borderWidth: 1.5, borderDash: [5, 4], pointHoverRadius: 0 }),
              line("US income", usPoints(), p.blue),
              line('Tinder "likes"', lorenzPoints(), p.tinder, { fill: { target: 0 }, backgroundColor: Dash.withAlpha(p.tinder, 0.12), borderWidth: 3 }),
            ],
          },
          options: {
            ...o,
            interaction: { mode: "index", intersect: false, axis: "x" },
            scales: {
              x: pctAxis(p, "Share of people, from the fewest likes (or least income) to the most"),
              y: pctAxis(p, "Share of all likes or income they get"),
            },
            plugins: {
              ...o.plugins,
              tooltip: {
                ...Dash.chartTooltipStyle(p),
                filter: (item) => item.datasetIndex > 0 && item.raw.x > 0 && item.raw.x < 100,
                callbacks: {
                  title: (items) => (items.length ? "The bottom " + items[0].raw.x + "% get" : ""),
                  label: (item) => " " + item.dataset.label + ": " + num(item.raw.y, item.raw.y % 1 ? 1 : 0) + "%",
                },
              },
              tdGuides: { items: [{ x: 50, y: t[10], color: p.tinder }, { x: 80, y: t[16], color: p.tinder }] },
              tdLabels: {
                items: [
                  { x: 50, y: t[10], dx: 10, dy: 16, text: "Bottom 50% of men: " + Math.round(t[10]) + "% of likes", color: p.tinder, bold: true, halo: Dash.withAlpha(p.surface, 0.85) },
                  { x: 80, y: t[16], dx: 10, dy: 8, text: "Bottom 80% of men: " + Math.round(t[16]) + "%", color: p.tinder, bold: true, halo: Dash.withAlpha(p.surface, 0.85) },
                  { x: 30, y: 30, dx: -8, dy: -12, align: "right", text: "Perfect equality", color: p.muted, halo: Dash.withAlpha(p.surface, 0.85) },
                  { x: 60, y: 27, dx: -10, dy: -14, align: "right", text: "US income", color: p.blue, bold: true, halo: Dash.withAlpha(p.surface, 0.85) },
                ],
              },
            },
          },
        };
      },
    },

    "tinder-gini": {
      figure: 3,
      title: "Income inequality (Gini coefficient) of 162 countries, and Tinder",
      sub:
        "Countries sorted from the most equal (left) to the least equal (right). The Gini coefficient is 0 when everyone has the same and 1 when one person has everything. " +
        "Tinder's number is for likes, the countries' for income.",
      intro: () => `The Gini coefficient turns a Lorenz curve into one number: the gap between the curve and the diagonal,
        doubled. 0 means everyone has the same; 1 means one person has everything. Tinder's likes have a Gini of
        <b>${num(F().gini, 2)}</b>, more unequal than the incomes of <b>${num(F().aboveCountries, 1)}% of the world's countries</b>.
        The US, one of the most unequal rich countries, is at ${num(F().giniUS, 2)}; Denmark and Sweden, among the most equal, are
        around 0.25. In the article only ${F().moreUnequal.length} countries were more unequal than Tinder.`,
      kpis: () => [
        { label: "Tinder", value: num(F().gini, 2), meta: "more unequal than " + num(F().aboveCountries, 1) + "% of " + F().countries + " countries" },
        { label: "United States", value: num(F().giniUS, 2), meta: "more unequal than " + F().usAboveCountries + "% of countries" },
        { label: "Denmark", value: "0.24", meta: "among the most equal countries (read off the chart)" },
        { label: "More unequal than Tinder", value: F().moreUnequal.length + " countries", meta: F().moreUnequal.join(", ") },
      ],
      legend: (p) => [lineKey("162 countries, by income Gini", p.muted), dotKey("Marked in the article", p.blue), dotKey('Tinder "likes"', p.tinder)],
      chart(p, animate) {
        const o = baseOptions(p, animate);
        const d = D();
        const halo = Dash.withAlpha(p.surface, 0.85);
        // Where each name goes next to its dot (as in the article).
        const place = {
          Denmark: { dx: 10, dy: 22, text: "Denmark, Sweden" },
          Sweden: null,
          "European average": { dx: 0, dy: -22, align: "center" },
          Canada: { dx: 0, dy: 22, align: "center" },
          "Japan, Iraq": { dx: -6, dy: -22, align: "center" },
          "World average": { dx: 6, dy: 22, align: "center" },
          "United States": { dx: -6, dy: -22, align: "center" },
          Venezuela: { dx: 0, dy: 22, align: "center" },
          "South Africa": { dx: -10, dy: -10, align: "right" },
        };
        const names = d.marked
          .filter((m) => place[m[0]])
          .map((m) => ({ x: m[1], y: m[2], text: place[m[0]].text || m[0], dx: place[m[0]].dx, dy: place[m[0]].dy, align: place[m[0]].align || "left", color: p.text, halo }));
        names.push({ x: d.tinderRank, y: F().gini, dx: -12, dy: 18, align: "right", text: "Tinder " + num(F().gini, 2), color: p.tinder, bold: true, size: 14, halo });
        return {
          type: "line",
          data: {
            datasets: [
              {
                label: "Tinder",
                data: [{ x: d.tinderRank, y: F().gini, name: 'Tinder "likes"' }],
                showLine: false,
                pointRadius: 7,
                pointHoverRadius: 8,
                pointBackgroundColor: p.tinder,
                pointBorderColor: p.surface,
                pointBorderWidth: 2,
                borderColor: p.tinder,
                backgroundColor: p.tinder,
                order: 0,
              },
              {
                label: "Marked",
                data: d.marked.map((m) => ({ x: m[1], y: m[2], name: m[0] })),
                showLine: false,
                pointRadius: 5,
                pointHoverRadius: 6,
                pointBackgroundColor: p.blue,
                pointBorderColor: p.surface,
                pointBorderWidth: 1.5,
                borderColor: p.blue,
                backgroundColor: p.blue,
                order: 1,
              },
              {
                label: "Countries",
                data: d.ranking.map(([x, y]) => ({ x, y })),
                borderColor: p.muted,
                backgroundColor: p.muted,
                borderWidth: 3,
                pointRadius: 0,
                pointHoverRadius: 0,
                pointHitRadius: 0,
                tension: 0.2,
                cubicInterpolationMode: "monotone",
                order: 2,
              },
            ],
          },
          options: {
            ...o,
            interaction: { mode: "nearest", intersect: false },
            scales: {
              x: pctAxis(p, "Countries, from most equal to least equal (% of 162)"),
              y: {
                type: "linear",
                min: 0.2,
                max: 0.7,
                grid: { color: p.grid, drawTicks: false },
                border: { display: false },
                title: axisTitle(p, "Gini coefficient"),
                ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8, stepSize: 0.1, callback: (v) => num(v, 1) },
              },
            },
            plugins: {
              ...o.plugins,
              tooltip: {
                ...Dash.chartTooltipStyle(p),
                filter: (item) => item.dataset.label !== "Countries",
                callbacks: {
                  title: (items) => (items.length ? items[0].raw.name : ""),
                  label: (item) => " Gini " + num(item.raw.y, 2) + ", more unequal than about " + Math.round(item.raw.x) + "% of countries",
                },
              },
              tdGuides: { items: [{ x: d.tinderRank, y: F().gini, color: p.tinder }] },
              tdLabels: { items: names },
            },
          },
        };
      },
    },

    "tinder-looks": {
      figure: 4,
      title: "Share of women who like a man, by how attractive he is",
      sub:
        "His attractiveness as a percentile of men (0 = least, 100 = most attractive). Log scale: each step up the axis is ten times as many likes. " +
        "Dashed: the article's formula, attractiveness% = 16.8 × ln(like%) + 52.3.",
      intro: () => `What does this mean for one man? From the women's answers (and his earlier experiment) the author estimated
        the share of women who will like a man, by how attractive he is. The left axis grows ten times per step and the line is
        almost straight, so likes grow exponentially with looks: <b>a man of average looks is liked by about
        ${num(F().averageMan, 2)}% of women (${oneIn(F().averageMan)})</b>, while the best-looking men get about ${F().topMan}%.
        Type in your own swipes below to see where the formula puts you.`,
      kpis: () => [
        { label: "Average man", value: num(F().averageMan, 2) + "%", meta: "of women like him: " + "1 in " + F().oneIn + " (50th percentile)" },
        { label: "Top 25% (75th percentile)", value: share(likesFromLooks(75)), meta: oneIn(likesFromLooks(75)) + " women (formula)" },
        { label: "Bottom 25% (25th percentile)", value: share(likesFromLooks(25)), meta: oneIn(likesFromLooks(25)) + " women (formula)" },
        { label: "Best-looking men", value: "≈" + F().topMan + "%", meta: "about 1 in 5 women like them" },
      ],
      legend: (p) => [lineKey("The article's estimate", p.tinder), lineKey("Formula", p.text, "5 4")],
      calculator: true,
      chart(p, animate) {
        const o = baseOptions(p, animate);
        const datasets = [
          {
            label: "Share of women who like him",
            data: D().likes.map(([x, y]) => ({ x, y })),
            borderColor: p.tinder,
            backgroundColor: p.tinder,
            borderWidth: 3,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointHitRadius: 6,
            tension: 0.3,
            cubicInterpolationMode: "monotone",
          },
          {
            label: "Formula",
            data: every(2.5, (x) => ({ x, y: likesFromLooks(x) })),
            borderColor: p.text,
            backgroundColor: p.text,
            borderWidth: 1.5,
            borderDash: [5, 4],
            pointRadius: 0,
            pointHoverRadius: 0,
            tension: 0,
          },
        ];
        const you = youPoint();
        if (you) {
          datasets.unshift({
            label: "You",
            data: [{ x: you.looks, y: you.like }],
            showLine: false,
            pointRadius: 7,
            pointHoverRadius: 8,
            pointBackgroundColor: p.blue,
            pointBorderColor: p.surface,
            pointBorderWidth: 2,
            borderColor: p.blue,
            backgroundColor: p.blue,
            tdYou: true,
          });
        }
        const marks = [{ x: 50, y: F().averageMan, color: p.text }];
        const names = [
          { x: 50, y: F().averageMan, dx: 10, dy: 16, text: "Average man: " + num(F().averageMan, 2) + "% (" + oneIn(F().averageMan) + ")", color: p.text, bold: true, halo: Dash.withAlpha(p.surface, 0.85) },
        ];
        if (you) {
          marks.push({ x: you.looks, y: you.like, color: p.blue });
          names.push({ x: you.looks, y: you.like, dx: you.looks > 70 ? -12 : 12, dy: -20, align: you.looks > 70 ? "right" : "left", text: "You: " + ordinal(you.looks) + " percentile", color: p.blue, bold: true, halo: Dash.withAlpha(p.surface, 0.85) });
        }
        const TICKS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
        return {
          type: "line",
          data: { datasets },
          options: {
            ...o,
            interaction: { mode: "nearest", intersect: false, axis: "x" },
            scales: {
              x: pctAxis(p, "His attractiveness (percentile of men)"),
              y: {
                type: "logarithmic",
                min: 0.04,
                max: 30,
                grid: { color: p.grid, drawTicks: false },
                border: { display: false },
                title: axisTitle(p, "Women who like him (log scale)"),
                afterBuildTicks: (scale) => (scale.ticks = TICKS.map((value) => ({ value }))),
                ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8, callback: (v) => num(v, v < 0.1 ? 2 : v < 1 ? 1 : 0) + "%" },
              },
            },
            plugins: {
              ...o.plugins,
              tooltip: {
                ...Dash.chartTooltipStyle(p),
                filter: (item) => item.dataset.label !== "Formula",
                callbacks: {
                  title: (items) => (items.length ? (items[0].dataset.tdYou ? "You" : "A man at the " + ordinal(items[0].raw.x) + " percentile") : ""),
                  label: (item) => " liked by " + share(item.raw.y) + " of women (" + oneIn(item.raw.y) + ")",
                },
              },
              tdGuides: { items: marks },
              tdLabels: { items: names },
            },
          },
        };
      },
    },
  };

  /* ---------- Shared bits ---------- */

  const lineKey = (label, c, dash) =>
    '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c +
    '" stroke-width="2.5" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/></svg>" + esc(label) + "</span>";
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const dotKey = (label, c) => '<span><svg class="sg-key bm-dot-key" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" style="fill:' + c + '"/></svg>' + esc(label) + "</span>";

  function sourceHtml(tab) {
    const extra = tab.figure === 2 ? " US income as drawn in the article (by fifths of households)." : tab.figure === 3 ? " Countries' income Gini coefficients as drawn in the article." : "";
    return (
      '<p class="sg-source"><span class="sg-badge is-read" title="The article only published a picture; the curve was read off it. Numbers in the text are exact.">Read off the chart</span><span><b>Source:</b> ' +
      '<a href="' + ARTICLE + '" target="_blank" rel="noopener">worst-online-dater, "Tinder Experiments II", Medium, March 2015</a>, figure ' + tab.figure +
      ". <b>Period:</b> 2015." + extra +
      " A blogger's experiment, not a scientific study: " + F().women + " women's own answers, and it assumes women mostly agree on who is attractive.</span></p>"
    );
  }

  function kpiHtml(k) {
    return (
      '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value ' + (k.tone || "") + '">' + esc(k.value) +
      '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>"
    );
  }

  /* ---------- The calculator (Likes by looks) ---------- */

  // What was typed: right swipes and matches. Kept while the page is open.
  const calc = { swipes: "", matches: "" };
  const parse = (s) => {
    const v = Number(String(s).replace(",", ".").trim());
    return String(s).trim() && Number.isFinite(v) ? v : null;
  };
  function youPoint() {
    const s = parse(calc.swipes);
    const m = parse(calc.matches);
    if (s == null || m == null || s <= 0 || m <= 0 || m > s) return null;
    const like = (m / s) * 100;
    const looks = Math.max(0, Math.min(100, looksFromLikes(like)));
    return { like, looks, raw: looksFromLikes(like) };
  }

  function calculatorHtml() {
    return `
      <div class="td-calc" role="group" aria-labelledby="td-calc-label">
        <span class="wt-control-label" id="td-calc-label">Where would you be?</span>
        <label class="td-field">I swiped right on
          <input class="nd-input td-input" id="td-swipes" inputmode="numeric" autocomplete="off" placeholder="e.g. 500" value="${esc(calc.swipes)}" aria-label="Women you swiped right on">
          women</label>
        <label class="td-field">and got
          <input class="nd-input td-input" id="td-matches" inputmode="numeric" autocomplete="off" placeholder="e.g. 5" value="${esc(calc.matches)}" aria-label="Matches you got">
          matches</label>
        <p class="td-result" id="td-result" aria-live="polite"></p>
      </div>`;
  }

  function writeResult() {
    const out = $("result");
    if (!out) return;
    const s = parse(calc.swipes);
    const m = parse(calc.matches);
    const you = youPoint();
    out.classList.toggle("is-bad", false);
    if (!String(calc.swipes).trim() && !String(calc.matches).trim()) {
      out.innerHTML = "Swipe right on everyone for a while and count the matches: the formula turns your match rate into a place in the line-up.";
    } else if (s == null || m == null || s <= 0 || m < 0) {
      out.textContent = "Type two whole numbers.";
      out.classList.toggle("is-bad", true);
    } else if (m > s) {
      out.textContent = "You can't get more matches than right swipes.";
      out.classList.toggle("is-bad", true);
    } else if (m === 0) {
      out.textContent = "No matches yet: swipe some more. With 0.87% the average man needs about 115 right swipes per match.";
    } else {
      const top = you.raw >= 100;
      out.innerHTML =
        "A match rate of <b>" + share(you.like) + "</b> (" + oneIn(you.like) + "). " +
        (top
          ? "That is above the top of the scale: <b>more attractive than about 100% of men</b> on Tinder, by this formula."
          : you.raw <= 0
            ? "By this formula that is at the very bottom of the scale."
            : "By this formula you are at about the <b>" + ordinal(you.looks) + " percentile</b>: more attractive than about " + Math.round(you.looks) + "% of men on Tinder.");
    }
  }

  /* ---------- The page ---------- */

  // The four parts, top to bottom (Erik, Dec 2026: one page to scroll, not tabs).
  const ORDER = [
    ["tinder", "Who likes whom"],
    ["tinder-lorenz", "Lorenz curve"],
    ["tinder-gini", "Gini vs countries"],
    ["tinder-looks", "Likes by looks"],
  ];

  let root = null;
  let lastKey = "";
  const charts = {};
  const $ = (id) => root.querySelector("#td-" + id);

  const pageIntro = () => `In 2015 a blogger treated Tinder as an economy where the money is "likes" (right swipes), and
    measured how evenly that money is shared, the way economists measure income inequality. He set up a fake profile and
    asked the ${F().women} women who liked it how many men they swipe right on. The four charts below rebuild his results,
    from who likes whom to how Tinder compares with the world's most unequal countries.`;

  function sectionHtml([id, name], i) {
    const tab = TABS[id];
    return `
        <section class="td-section" id="td-sec-${id}" aria-labelledby="td-${id}-title">
          <p class="td-step wt-control-label">${i + 1} · ${esc(name)}</p>
          <p class="metric-description sg-intro">${tab.intro()}</p>
          <div class="kpis wt-kpis">${tab.kpis().map(kpiHtml).join("")}</div>
          <div class="card sg-card">
            <div class="card-head"><div class="card-title">
              <h2 id="td-${id}-title">${esc(tab.title)}</h2>
              <p class="card-sub">${esc(tab.sub)}</p>
            </div></div>
            ${tab.calculator ? calculatorHtml() : ""}
            <p class="chart-legend wt-legend">${tab.legend(palette()).join("")}</p>
            <div class="sg-chart" style="--sg-h:480px"><canvas id="td-${id}-canvas" role="img" aria-label="${esc(tab.title)}"></canvas></div>
            ${sourceHtml(tab)}
          </div>
        </section>`;
  }

  function pageHtml() {
    return `
      <div class="sg-page wt-page td-page">
        <p class="metric-description sg-intro">${pageIntro()}</p>
        <nav class="td-toc" aria-label="On this page">
          <span class="wt-control-label">On this page</span>
          ${ORDER.map(([id, name], i) => '<a href="#" data-jump="' + id + '">' + (i + 1) + " · " + esc(name) + "</a>").join("")}
        </nav>
        ${ORDER.map(sectionHtml).join("")}
      </div>`;
  }

  function draw(id, animate) {
    if (charts[id]) charts[id].destroy();
    charts[id] = newChart($(id + "-canvas"), TABS[id].chart(palette(), animate));
  }

  function wireCalculator() {
    const swipes = $("swipes");
    if (!swipes) return;
    const onInput = () => {
      calc.swipes = swipes.value;
      calc.matches = $("matches").value;
      writeResult();
      draw("tinder-looks", false);
    };
    swipes.addEventListener("input", onInput);
    $("matches").addEventListener("input", onInput);
    writeResult();
  }

  // "On this page" links (and "How unequal is that?") scroll to their part.
  // The address bar's # is used for the page itself, so the links don't change it.
  function wireJumps() {
    root.querySelectorAll("a[data-jump]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const target = $("sec-" + a.dataset.jump);
        if (target) target.scrollIntoView({ behavior: Dash.motion.reduced() ? "auto" : "smooth", block: "start" });
      })
    );
  }

  // `topicId` is "tinder"; old links to the former tabs (#topic=tinder-gini …)
  // are sent here by Dash.TOPIC_ALIASES.
  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = "tinder|" + mode;
    if (key === lastKey && charts.tinder) return; // nothing changed

    // Animate the first time the page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && !lastKey;
    lastKey = key;
    Object.keys(charts).forEach((id) => {
      charts[id].destroy();
      delete charts[id];
    });

    root.innerHTML = pageHtml();
    ORDER.forEach(([id]) => draw(id, animate));
    wireCalculator();
    wireJumps();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  Dash.tinder = {
    // Draws the page into `container`.
    render,
    // The parts of the page, for tests: id -> which figure of the article it shows.
    parts: () => Object.fromEntries(ORDER.map(([id]) => [id, TABS[id].figure])),
    // The article's formula, both ways (for tests and the start page).
    looksFromLikes,
    likesFromLooks,
  };
})();
