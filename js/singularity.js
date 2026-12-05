/*
 * singularity.js — the "Singularity" pages: charts of AI speeding things up.
 *
 * Erik collected pictures of charts that people point to as signs of a
 * "singularity" (Dec 2026). Each one is rebuilt here from its source, as an
 * interactive chart in the dashboard's own look. The pages are tabs of the
 * "Singularity" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Overview         every curve as a small card; click one to open its tab
 *   The web          AI-written webpages and articles, bot traffic
 *   Games & apps     Steam releases, Steam games disclosing AI, iOS app releases
 *   Mathematics      famous problems solved since 2000, open problems in 2026
 *   Security & agents cyber incidents, cyber attacks, AI agents' token use
 *
 * The numbers are in js/data/singularity.js, each with its source. Every chart
 * shows its source and period, and says whether the numbers are exact (from
 * the source's own table) or read off the published picture.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.SINGULARITY_DATA;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (n, d = 1) => num(n, d) + "%";
  const color = (name) => Dash.cssColor(name) || "#888";
  const alpha = (c, a) => "color-mix(in srgb, " + c + " " + Math.round(a * 100) + "%, transparent)";
  // 2024.8333 -> "Nov 2024"
  const monthName = (x) => {
    const y = Math.floor(x + 1e-6);
    const m = Math.round((x - y) * 12);
    return MONTHS[Math.min(11, m)] + " " + y;
  };
  const quarterName = (x) => {
    const y = Math.floor(x + 1e-6);
    return "Q" + (Math.round((x - y) * 4) + 1) + " " + y;
  };
  const halfName = (x) => {
    const y = Math.floor(x + 1e-6);
    return (x - y > 0.25 ? "Jul " : "Jan ") + y;
  };
  const pts = (rows) => rows.map((r) => ({ x: r[0], y: r[1] }));
  const last = (rows) => {
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i][1] != null) return rows[i];
    return null;
  };
  const valueAt = (rows, x) => {
    const r = rows.find((p) => Math.abs(p[0] - x) < 0.01);
    return r ? r[1] : null;
  };

  // The dashboard's chart colours, read from the page (they change with light/dark).
  function palette() {
    const t = Dash.chartTheme();
    return {
      ...t,
      green: color("--series-1"),
      orange: color("--series-2"),
      blue: color("--series-3"),
      red: color("--series-4"),
      purple: color("--series-5"),
      teal: color("--series-6"),
      rust: color("--series-7"),
      grey: color("--series-8"),
      up: color("--up") || color("--series-1"),
    };
  }

  /* ---------- Chart.js plugins used only here ---------- */

  // Dashed vertical lines with a label (e.g. "ChatGPT released"), shaded
  // periods (e.g. "Agentic AI") and a dashed horizontal line (e.g. 100 = 2024).
  const marks = {
    id: "sgMarks",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      const p = palette();
      const font = Dash.chartFont();
      ctx.save();
      o.items.forEach((m) => {
        if (m.from != null) {
          const x1 = Math.max(a.left, scales.x.getPixelForValue(m.from));
          const x2 = Math.min(a.right, scales.x.getPixelForValue(m.to != null ? m.to : scales.x.max));
          ctx.fillStyle = alpha(p.textSecondary, 0.09);
          ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
          if (m.label) {
            ctx.fillStyle = p.textSecondary;
            ctx.font = "500 11px " + font.family;
            ctx.textAlign = "left";
            ctx.fillText(m.label, x1 + 8, a.top + 16);
          }
        } else if (m.x != null) {
          const x = scales.x.getPixelForValue(m.x);
          if (x < a.left || x > a.right) return;
          ctx.strokeStyle = p.textSecondary;
          ctx.globalAlpha = 0.7;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, a.top);
          ctx.lineTo(x, a.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          if (m.label) {
            ctx.fillStyle = p.textSecondary;
            ctx.font = "500 11px " + font.family;
            const right = m.side === "left";
            ctx.textAlign = right ? "right" : "left";
            const lines = String(m.label).split("\n");
            const top = m.bottom ? a.bottom - 10 - (lines.length - 1) * 14 : a.top + 14;
            lines.forEach((line, i) => ctx.fillText(line, x + (right ? -6 : 6), top + i * 14));
          }
        } else if (m.y != null) {
          const y = scales.y.getPixelForValue(m.y);
          ctx.strokeStyle = p.textSecondary;
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.left, y);
          ctx.lineTo(a.right, y);
          ctx.stroke();
          ctx.restore();
          ctx.save();
        }
      });
      ctx.restore();
    },
  };

  // The newest value written at the end of a line, in the line's colour.
  // Labels that would overlap are moved apart.
  const endLabels = {
    id: "sgEnd",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const { ctx, chartArea: a } = chart;
      ctx.save();
      const nf = Dash.chartNumberFont();
      ctx.font = "600 12px " + nf.family;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        if (ds.sgNoEnd || !chart.isDatasetVisible(i)) return;
        const meta = chart.getDatasetMeta(i);
        let k = ds.data.length - 1;
        while (k >= 0 && (ds.data[k] == null || ds.data[k].y == null)) k--;
        if (k < 0 || !meta.data[k]) return;
        const pt = meta.data[k];
        const text = o.format(ds.data[k].y, ds);
        const w = ctx.measureText(text).width;
        const inside = pt.x + 8 + w > chart.width;
        labels.push({ text, color: ds.borderColor, x: inside ? pt.x - 8 : pt.x + 8, inside, y: Math.max(a.top + 6, inside ? pt.y - 10 : pt.y + 4) });
      });
      labels.sort((l1, l2) => l1.y - l2.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
      labels.forEach((l) => {
        ctx.textAlign = l.inside ? "right" : "left";
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
      });
      ctx.restore();
    },
  };

  // Names next to chosen points (the math milestones). Labels that would
  // overlap are pushed apart and joined to their point by a thin line.
  const pointNames = {
    id: "sgNames",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.points) return;
      const { ctx, chartArea: a, scales } = chart;
      const p = palette();
      const font = Dash.chartFont();
      const small = chart.width < 560;
      ctx.save();
      ctx.font = (small ? "500 10px " : "500 11px ") + font.family;
      const shown = o.points.filter((m) => m.x >= scales.x.min && m.x <= scales.x.max && (!small || m.keyOnSmall !== false));
      // Points near the right edge get their name on the left, stacked.
      // The others get it above, on a short vertical line, raised until it
      // doesn't overlap another name.
      const placed = shown.map((m) => {
        const px = scales.x.getPixelForValue(m.x);
        const py = scales.y.getPixelForValue(m.y);
        return { m, px, py, left: px > a.left + (a.right - a.left) * 0.86, w: ctx.measureText(m.label).width };
      });
      const lefts = placed.filter((q) => q.left).sort((q1, q2) => q1.py - q2.py);
      const gap = small ? 13 : 15;
      lefts.forEach((q, i) => (q.ty = i && q.py - 8 - lefts[i - 1].ty < gap ? lefts[i - 1].ty + gap : q.py - 8));
      const boxes = [];
      placed
        .filter((q) => !q.left)
        .sort((q1, q2) => q1.px - q2.px)
        .forEach((q) => {
          for (let lift = 38; lift < 220; lift += 18) {
            const ty = q.py - lift;
            const box = { x1: q.px - q.w / 2 - 4, x2: q.px + q.w / 2 + 4, y1: ty - 11, y2: ty + 3 };
            if (!boxes.some((b) => b.x1 < box.x2 && box.x1 < b.x2 && b.y1 < box.y2 && box.y1 < b.y2)) {
              q.ty = Math.max(a.top + 10, ty);
              boxes.push(box);
              return;
            }
          }
          q.ty = q.py - 38;
        });
      placed.forEach((q) => {
        ctx.strokeStyle = alpha(p.textSecondary, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (q.left) {
          ctx.moveTo(q.px - 6, q.py);
          ctx.lineTo(q.px - 13, q.ty - 4);
        } else {
          ctx.moveTo(q.px, q.py - 7);
          ctx.lineTo(q.px, q.ty + 4);
        }
        ctx.stroke();
        ctx.textAlign = q.left ? "right" : "center";
        ctx.fillStyle = q.m.ai ? p.rust : p.text;
        ctx.fillText(q.m.label, q.left ? q.px - 16 : q.px, q.ty);
      });
      ctx.restore();
    },
  };

  /* ---------- Shared chart setup ---------- */

  // Every chart on these pages gets the marks and end-label plugins (given per
  // chart, so the other pages' charts are not touched).
  function newChart(ctx, cfg) {
    const own = cfg.plugins || [];
    cfg.plugins = own.concat([marks, endLabels].filter((pl) => !own.includes(pl)));
    return new window.Chart(ctx, cfg);
  }

  function axisStyle(p) {
    return {
      grid: { color: p.grid, drawTicks: false },
      border: { display: false },
      ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 },
    };
  }

  // A line chart over time. x values are years with decimals.
  function timeOptions(o) {
    const p = palette();
    const ax = axisStyle(p);
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: o.animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: o.padRight != null ? o.padRight : 56, top: 6 } },
      interaction: { mode: o.mode || "index", intersect: false, axis: "x" },
      scales: {
        x: {
          type: "linear",
          min: o.xMin,
          max: o.xMax,
          ...ax,
          grid: { display: false },
          // Ticks on round values only (every xStep years, or quarters).
          afterBuildTicks: (scale) => {
            const step = o.xStep || 1;
            const ticks = [];
            for (let v = Math.ceil(scale.min / step - 1e-9) * step; v <= scale.max + 1e-9; v += step) ticks.push({ value: Math.round(v * 1000) / 1000 });
            scale.ticks = ticks;
          },
          ticks: {
            ...ax.ticks,
            maxRotation: 0,
            autoSkip: false,
            callback: (v) => (Number.isInteger(v) ? String(v) : ""),
          },
        },
        y: {
          type: o.log ? "logarithmic" : "linear",
          min: o.yMin,
          max: o.yMax,
          beginAtZero: o.yMin == null && !o.log,
          ...ax,
          ticks: { ...ax.ticks, maxTicksLimit: o.yStep ? 12 : 7, stepSize: o.yStep, callback: o.yFormat || ((v) => num(v)) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          filter: (item) => item.raw && item.raw.y != null && !item.dataset.sgNoTip,
          callbacks: {
            title: (items) => (items.length ? (o.title || monthName)(items[0].raw.x) : ""),
            label: (item) => " " + item.dataset.label + ": " + (o.tipFormat || o.yFormat || num)(item.raw.y, item),
            afterBody: o.afterBody,
          },
        },
        sgMarks: { items: o.marks || [] },
        sgEnd: o.endFormat ? { format: o.endFormat } : null,
        sgNames: o.names ? { points: o.names } : null,
      },
    };
  }

  function line(label, rows, c, extra) {
    return {
      label,
      data: pts(rows),
      borderColor: c,
      backgroundColor: c,
      borderWidth: 2.25,
      pointRadius: 0,
      pointHoverRadius: 4,
      pointHitRadius: 6,
      tension: 0,
      spanGaps: false,
      ...extra,
    };
  }

  /* ---------- The cards ---------- */

  // One chart card: title, short explanation, legend, chart, and where the
  // numbers come from. Returns the <section>; the chart is made after.
  function cardHtml(c) {
    const badge =
      c.accuracy === "exact"
        ? '<span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span>'
        : c.accuracy === "mixed"
          ? '<span class="sg-badge is-read" title="Some numbers exact, some read off the picture">Partly read off the chart</span>'
          : '<span class="sg-badge is-read" title="The source only published a picture; these numbers were read off it">Read off the chart</span>';
    const sources = c.sources
      .map((s) => (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>" : esc(s.text)))
      .join(" · ");
    return `
      <section class="card sg-card${c.wide ? " is-wide" : ""}" id="sg-${c.id}" aria-labelledby="sg-${c.id}-title">
        <div class="card-head">
          <div class="card-title">
            <h2 id="sg-${c.id}-title">${esc(c.title)}</h2>
            <p class="card-sub">${c.sub}</p>
          </div>
          ${c.controls ? '<div class="segmented sg-seg" role="group" aria-label="' + esc(c.controlsLabel || "View") + '" id="sg-' + c.id + '-seg"></div>' : ""}
        </div>
        ${c.legend ? '<p class="chart-legend sg-legend" id="sg-' + c.id + '-legend"></p>' : ""}
        ${c.body || '<div class="sg-chart" style="--sg-h:' + (c.height || 340) + 'px"><canvas id="sg-' + c.id + '-canvas" role="img" aria-label="' + esc(c.title) + '"></canvas></div>'}
        <p class="sg-source">${badge}<span><b>Source:</b> ${sources}. <b>Period:</b> ${esc(c.period)}.${c.note ? " " + c.note : ""}</span></p>
      </section>`;
  }

  function legendHtml(items) {
    return items
      .map(
        (it) =>
          '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true">' +
          (it.box
            ? '<rect x="4" y="0" width="14" height="10" style="fill:' + it.color + '"/>'
            : '<line x1="1" y1="5" x2="21" y2="5" style="stroke:' + it.color + '" stroke-width="2.5" stroke-linecap="round"' + (it.dash ? ' stroke-dasharray="4 3"' : "") + "/>") +
          "</svg>" + esc(it.label) + "</span>"
      )
      .join("");
  }

  function segmented(box, options, current, onPick) {
    box.innerHTML = "";
    options.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.setAttribute("aria-pressed", String(o.key === current));
      b.addEventListener("click", () => {
        box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        onPick(o.key);
      });
      box.appendChild(b);
    });
  }

  /* ---------- Each chart ---------- */

  const CHATGPT = 2022 + 10 / 12 + 29 / 365; // Nov 30, 2022

  const CHARTS = {
    pew: {
      title: "AI-written webpages, by domain",
      sub: "Share of English-language webpages likely written or substantially edited by AI. Each point is one web snapshot (January and July).",
      accuracy: "exact",
      sources: [{ text: "Pew Research Center, “How Much of the Internet Is Written With AI?” (Aug 20, 2026)", url: "https://www.pewresearch.org/data-labs/2026/08/20/how-much-of-the-internet-is-written-with-ai/" }],
      period: "Jan 2021 to Jan 2026 (Common Crawl snapshots)",
      note: "About 490,000 pages, checked by the Open Pangram AI detector.",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().pew;
        const sets = [
          line(".com", d.com, p.purple, { pointRadius: 2.5 }),
          line(".org", d.org, p.teal, { pointRadius: 2.5 }),
          line(".edu", d.edu, p.blue, { pointRadius: 2.5 }),
          line(".gov", d.gov, p.red, { pointRadius: 2.5 }),
        ];
        legend(c, sets);
        return newChart(ctx, {
          type: "line",
          data: { datasets: sets },
          options: timeOptions({
            animate,
            xMin: 2021,
            xMax: 2026.1,
            yMin: 0,
            yFormat: (v) => num(v, v % 1 ? 1 : 0) + "%",
            tipFormat: (v) => pct(v, 2),
            title: halfName,
            endFormat: (v) => pct(v, 1),
            marks: [{ x: CHATGPT, label: "ChatGPT released\nNov 30, 2022" }],
          }),
        });
      },
    },

    graphite: {
      title: "AI now writes as many new articles as humans",
      sub: "Share of new English articles each quarter that are primarily AI-generated or primarily human-written.",
      accuracy: "exact",
      sources: [{ text: "Graphite, “AI Now Writes as Many Online Articles as Humans” (May 15, 2026)", url: "https://graphite.io/research/ai-now-writes-as-many-online-articles-as-humans-do" }],
      period: "Q1 2020 to Q1 2026 (quarters)",
      note: "55,400 articles from Common Crawl; the average of three AI detectors (Pangram, GPTZero, Copyleaks).",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().graphite;
        const sets = [line("Primarily AI-generated", d.ai, p.blue), line("Primarily human-written", d.human, p.rust)];
        legend(c, sets);
        return newChart(ctx, {
          type: "line",
          data: { datasets: sets },
          options: timeOptions({
            animate,
            xMin: 2020,
            xMax: 2026.25,
            yMin: 0,
            yMax: 100,
            yFormat: (v) => v + "%",
            tipFormat: (v) => pct(v, 1),
            title: quarterName,
            endFormat: (v) => pct(v, 1),
            marks: [{ x: CHATGPT, label: "ChatGPT\nlaunches", side: "left", bottom: true }, { y: 50 }],
          }),
        });
      },
    },

    bots: {
      title: "Bots now make up more than half of web traffic",
      sub: "Share of all web traffic from bots and from humans, each year. 2026 is a forecast.",
      accuracy: "exact",
      sources: [
        { text: "a16z chart (2026), from NP Digital (Jan 2026), Imperva, Security Magazine and Soax", url: "https://a16z.news/" },
      ],
      period: "2021 to 2026 (2026 forecast)",
      note: "The percentages are the ones printed on the chart.",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().bots;
        const fade = (col) => d.map((r) => (r.forecast ? alpha(col, 0.45) : col));
        const sets = [
          { label: "Bots", data: d.map((r) => r.bots), backgroundColor: fade(p.blue), borderColor: p.blue, borderWidth: 0, borderSkipped: false },
          { label: "Humans", data: d.map((r) => r.human), backgroundColor: fade(p.rust), borderColor: p.rust, borderWidth: 0 },
        ];
        $(c.id + "-legend").innerHTML = legendHtml([
          { label: "Bots", color: p.blue, box: true },
          { label: "Humans", color: p.rust, box: true },
          { label: "Forecast (2026)", color: alpha(p.textSecondary, 0.45), box: true },
        ]);
        const ax = axisStyle(p);
        return newChart(ctx, {
          type: "bar",
          data: { labels: d.map((r) => (r.forecast ? r.year + "*" : String(r.year))), datasets: sets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
            datasets: { bar: { categoryPercentage: 0.72, barPercentage: 0.92 } },
            scales: {
              x: { stacked: true, ...ax, grid: { display: false } },
              y: { stacked: true, min: 0, max: 100, ...ax, ticks: { ...ax.ticks, stepSize: 25, callback: (v) => v + "%" } },
            },
            plugins: {
              legend: { display: false },
              tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (it) => " " + it.dataset.label + ": " + it.raw + "%" } },
              sgMarks: { items: [{ y: 50 }] },
            },
          },
          plugins: [barValues],
        });
      },
    },

    steam: {
      title: "New games on Steam, month by month",
      sub: "Games released on Steam each month. Pick “Historical” for only the games with that tag.",
      accuracy: "read",
      sources: [{ text: "SteamDB, Steam game releases by month", url: "https://steamdb.info/stats/releases/" }],
      period: "2006 to Nov 2026 (months)",
      note: "Read off SteamDB's charts (about ±60 games a month, ±3 for Historical); November 2026 (5,253 and 172) is SteamDB's own number. SteamDB counts releases a little differently from PCGame.com below.",
      controls: true,
      controlsLabel: "Which games",
      make(ctx, c, p, animate) {
        const d = D();
        const pick = state.steam;
        const rows = pick === "hist" ? d.steamHist : d.steamAll;
        const set = line(pick === "hist" ? "Games tagged Historical" : "Games released", rows, p.blue, {
          fill: { target: "origin", above: alpha(p.blue, 0.1) },
          borderWidth: 1.75,
        });
        const chart = newChart(ctx, {
          type: "line",
          data: { datasets: [set] },
          options: timeOptions({
            animate,
            xMin: 2006,
            xMax: 2026.95,
            xStep: 5,
            yMin: 0,
            endFormat: (v) => num(v),
            marks: [
              { x: 2012 + 7 / 12, label: "Steam\nGreenlight", side: "left" },
              { x: 2017 + 5 / 12, label: "Steam\nDirect", side: "left" },
            ],
          }),
        });
        segmented($(c.id + "-seg"), [{ key: "all", label: "All games" }, { key: "hist", label: "Historical" }], pick, (key) => {
          state.steam = key;
          const r = key === "hist" ? d.steamHist : d.steamAll;
          chart.data.datasets[0].data = pts(r);
          chart.data.datasets[0].label = key === "hist" ? "Games tagged Historical" : "Games released";
          chart.options.animation = Dash.motion.reduced() ? false : { duration: 500, easing: "easeOutQuart" };
          chart.update();
        });
        return chart;
      },
    },

    steamAi: {
      title: "More than half of new Steam games now disclose AI content",
      sub: "Games released on Steam each month that tell Valve they contain AI-generated content (Steam's AI disclosure, from January 2024).",
      accuracy: "exact",
      sources: [{ text: "PCGame.com, “AI on Steam in numbers” (data as of Dec 5, 2026), from Steam's public data", url: "https://www.pcgame.com/steam-ai-statistics" }],
      period: "Jan 2024 to Nov 2026 (months)",
      note: "Self-reported: AI a developer doesn't disclose isn't counted. Each game counts in the month it was released.",
      controls: true,
      controlsLabel: "Show",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().pcgame;
        const share = () => [line("Share disclosing AI", d.map((r) => [r[0], r[3]]), p.orange, { pointRadius: 2.5 })];
        const counts = () => [
          { type: "bar", label: "Disclose AI", data: d.map((r) => ({ x: r[0], y: r[2] })), backgroundColor: p.orange, stack: "g", barPercentage: 1, categoryPercentage: 0.85 },
          { type: "bar", label: "No AI disclosure", data: d.map((r) => ({ x: r[0], y: r[1] - r[2] })), backgroundColor: alpha(p.textSecondary, 0.28), stack: "g", barPercentage: 1, categoryPercentage: 0.85 },
        ];
        const setLegend = (key) =>
          ($(c.id + "-legend").innerHTML =
            key === "share"
              ? legendHtml([{ label: "Share of new games disclosing AI", color: p.orange }, { label: "Half of all new games", color: p.textSecondary, dash: true }])
              : legendHtml([{ label: "Disclose AI", color: p.orange, box: true }, { label: "No AI disclosure", color: alpha(p.textSecondary, 0.28), box: true }]));
        const byX = new Map(d.map((r) => [r[0].toFixed(3), r]));
        const extra = (items) => {
          const r = items.length && byX.get(items[0].raw.x.toFixed(3));
          return r ? [" " + num(r[2]) + " of " + num(r[1]) + " games"] : [];
        };
        let chart;
        const build = (key, anim) => {
          if (chart) chart.destroy();
          setLegend(key);
          const isShare = key === "share";
          const o = timeOptions({
            animate: anim,
            xMin: isShare ? 2024 : 2023.96,
            xMax: isShare ? 2026.92 : 2026.88,
            yMin: 0,
            yMax: isShare ? 60 : undefined,
            yFormat: isShare ? (v) => v + "%" : (v) => num(v),
            tipFormat: isShare ? (v) => pct(v, 1) : (v) => num(v),
            endFormat: isShare ? (v) => pct(v, 1) : null,
            afterBody: isShare ? extra : undefined,
            marks: isShare ? [{ y: 50 }] : [],
            padRight: isShare ? 56 : 12,
          });
          if (!isShare) {
            o.scales.x.stacked = true;
            o.scales.y.stacked = true;
            o.scales.x.offset = false;
          }
          chart = newChart(ctx, { type: isShare ? "line" : "bar", data: { datasets: isShare ? share() : counts() }, options: o, plugins: [marks, endLabels] });
          charts.set(c.id, chart);
        };
        build(state.steamAi, animate);
        segmented($(c.id + "-seg"), [{ key: "share", label: "Share" }, { key: "count", label: "Number of games" }], state.steamAi, (key) => {
          state.steamAi = key;
          build(key, !Dash.motion.reduced());
        });
        return chart;
      },
    },

    ios: {
      title: "iOS app releases jumped once AI agents could write code",
      sub: "New iOS apps released, app reviews and apps with significant use each month, as an index: 2024 average = 100.",
      accuracy: "read",
      sources: [
        { text: "Demirer et al., “Writing Code vs. Shipping Code” (2026), NBER working paper 35275", url: "https://www.nber.org/papers/w35275" },
        { text: "chart by the Financial Times (John Burn-Murdoch)" },
      ],
      period: "Jul 2023 to Feb 2026 (months)",
      note: "Read off the FT's chart, about ±2 index points. Missing points are where the lines cross and can't be told apart.",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().ios;
        const sets = [
          line("App releases", d.releases, p.blue, { borderWidth: 2.75 }),
          line("Apps with significant usage", d.usage, p.teal, { spanGaps: true }),
          line("App reviews", d.reviews, p.purple),
        ];
        legend(c, sets);
        return newChart(ctx, {
          type: "line",
          data: { datasets: sets },
          options: timeOptions({
            animate,
            xMin: 2023.5,
            xMax: 2026.17,
            yMin: 60,
            yMax: 200,
            yStep: 20,
            endFormat: (v) => num(v),
            tipFormat: (v) => num(v),
            marks: [{ from: 2025 + 1 / 12, label: "Agentic AI" }, { y: 100 }],
          }),
        });
      },
    },

    math: {
      title: "Famous math problems solved since 2000",
      sub: "Problems solved so far, counted up. Famous problems from Wikipedia's list, plus Erdős problems from September 2025. Orange names were solved with AI's help, as labelled on the original chart.",
      accuracy: "read",
      sources: [{ text: "Chart shared online, built from Wikipedia's list of solved problems and erdosproblems.com (author not named)" }],
      period: "2000 to late 2026",
      note: "Read off the chart: about ±3 problems and ±2 months. Dates are as the chart puts them (e.g. the Einstein monotile in 2024, when its paper was published).",
      controls: true,
      controlsLabel: "Years",
      make(ctx, c, p, animate) {
        const d = D();
        const big = new Map(d.mathMilestones.map((m) => [m.x.toFixed(2), m]));
        const radius = (cx) => (cx.raw && big.has(cx.raw.x.toFixed(2)) ? 5 : 1.6);
        const pointColor = (cx) => {
          const m = cx.raw && big.get(cx.raw.x.toFixed(2));
          return m && m.ai ? p.rust : p.blue;
        };
        const rows = d.math.concat(d.mathMilestones.filter((m) => !d.math.some((r) => Math.abs(r[0] - m.x) < 0.005)).map((m) => [m.x, m.y]));
        rows.sort((a, b) => a[0] - b[0]);
        const set = line("Problems solved", rows, p.blue, {
          pointRadius: radius,
          pointBackgroundColor: pointColor,
          pointBorderColor: pointColor,
          pointHoverRadius: 6,
          fill: { target: "origin", above: alpha(p.blue, 0.08) },
          sgNoEnd: true,
        });
        const range = (key) => (key === "recent" ? { xMin: 2025, xMax: 2026.95, xStep: 1 / 4 } : { xMin: 2000, xMax: 2026.95, xStep: 5 });
        const opts = (key, anim) => {
          const r = range(key);
          const o = timeOptions({
            animate: anim,
            ...r,
            yMin: 0,
            yMax: 350,
            yStep: 50,
            mode: "nearest",
            padRight: 24,
            title: (x) => {
              const m = big.get(x.toFixed(2));
              return (m ? m.label + " · " : "") + "about " + monthName(x);
            },
            tipFormat: (v) => "about " + num(v),
            names: d.mathMilestones,
          });
          if (key === "recent") o.scales.x.ticks.callback = (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : MONTHS[Math.round((v % 1) * 12)]);
          return o;
        };
        const chart = newChart(ctx, { type: "line", data: { datasets: [set] }, options: opts(state.math, animate), plugins: [marks, pointNames] });
        segmented($(c.id + "-seg"), [{ key: "all", label: "2000–2026" }, { key: "recent", label: "2025–2026" }], state.math, (key) => {
          state.math = key;
          chart.options = opts(key, !Dash.motion.reduced());
          chart.update();
        });
        return chart;
      },
    },

    openMath: {
      title: "2026: open math problems solved in ten months vs ten days",
      sub: "Erdős problems solved in the Erdős problems database from Jan 1 to Oct 5, 2026, and open problems solved by AI agents on Left to Solve in its first ten days, each proof checked by the Lean proof checker.",
      accuracy: "exact",
      sources: [
        { text: "erdosproblems.com (451 → 586 solved, as printed on the chart Erik saved)", url: "https://www.erdosproblems.com/" },
        { text: "Left to Solve (read on the site Dec 5, 2026)", url: "https://lefttosolve.com/" },
      ],
      period: "Jan 1 to Oct 5, 2026 and Nov 26 to Dec 5, 2026",
      note: "Most Left to Solve problems are conjectures about number sequences (OEIS), smaller than the famous problems above. Claims about the Navier–Stokes, Yang–Mills and Riemann problems in 2026 are not peer-reviewed and are left out.",
      height: 220,
      make(ctx, c, p, animate) {
        const o = D().openMath;
        const vals = [o.erdosTo - o.erdosFrom, o.leftToSolve];
        const ax = axisStyle(p);
        return newChart(ctx, {
          type: "bar",
          data: {
            labels: ["Erdős database, Jan 1–Oct 5 (10 months)", "Left to Solve, Nov 26–Dec 5 (10 days)"],
            datasets: [{ label: "Open problems solved", data: vals, backgroundColor: [p.blue, p.rust], borderWidth: 0, barPercentage: 0.7, categoryPercentage: 0.9 }],
          },
          options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            animation: animate ? { duration: 900, easing: "easeOutQuart" } : false,
            layout: { padding: { right: 64 } },
            scales: {
              x: { min: 0, ...ax, ticks: { ...ax.ticks, maxTicksLimit: 6, callback: (v) => num(v) } },
              y: { ...ax, grid: { display: false }, ticks: { ...ax.ticks, font: Dash.chartFont(), color: p.text, callback: (v, i) => wrap(i === 0 ? ["Erdős database", "Jan 1–Oct 5"] : ["Left to Solve", "Nov 26–Dec 5"]) } },
            },
            plugins: {
              legend: { display: false },
              tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (it) => " " + num(it.raw) + " open problems solved" } },
            },
          },
          plugins: [barEnds],
        });
      },
    },

    leftDaily: {
      title: "Proofs checked by Lean each day on Left to Solve",
      sub: "Proofs accepted by the proof checker each day since the site opened: open problems, known results and smaller steps together.",
      accuracy: "exact",
      sources: [{ text: "Left to Solve, calendar (read Dec 5, 2026)", url: "https://lefttosolve.com/calendar" }],
      period: "Nov 26 to Dec 4, 2026 (days, UTC)",
      height: 260,
      make(ctx, c, p, animate) {
        const d = D().leftToSolveDaily;
        const ax = axisStyle(p);
        return newChart(ctx, {
          type: "bar",
          data: { labels: d.map((r) => r.day), datasets: [{ label: "Proofs accepted", data: d.map((r) => r.proved), backgroundColor: p.rust, borderWidth: 0, barPercentage: 0.8 }] },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
            scales: { x: { ...ax, grid: { display: false } }, y: { min: 0, ...ax, ticks: { ...ax.ticks, maxTicksLimit: 6, callback: (v) => num(v) } } },
            plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (it) => " " + num(it.raw) + " proofs accepted" } } },
          },
        });
      },
    },

    cyber: {
      title: "Estimated cyber incidents went nearly straight up in late 2026",
      sub: "Bridgewater's estimate of total cyber incidents, 60-day average, annualized.",
      accuracy: "read",
      sources: [{ text: "Bridgewater Associates (Nov 13, 2026), chart by Situational Awareness LP" }, { text: "reported by BeInCrypto", url: "https://beincrypto.com/cyber-attacks-go-vertical-ai-hackers/" }],
      period: "Late 2016 to Nov 2026 (months)",
      note: "Bridgewater published only a chart, so the line is read off it: about ±150. November 2026 (9,800) is printed on the chart. Bridgewater hasn't shown that the model caused the jump.",
      make(ctx, c, p, animate) {
        const set = line("Incidents a year (est.)", D().cyber, p.red, { borderWidth: 2.5, fill: { target: "origin", above: alpha(p.red, 0.08) } });
        return newChart(ctx, {
          type: "line",
          data: { datasets: [set] },
          options: timeOptions({
            animate,
            xMin: 2016.7,
            xMax: 2026.95,
            xStep: 2,
            yMin: 0,
            yMax: 10000,
            tipFormat: (v) => "about " + num(v),
            endFormat: (v) => num(v),
            marks: [{ x: 2026 + 7 / 12, label: "GLM 5.3 weights\nreleased, Aug 2026", side: "left" }],
          }),
        });
      },
    },

    checkpoint: {
      title: "Cyber attacks per organization, 2026",
      sub: "Average weekly cyber attacks per organization worldwide, each month of 2026. Darker bars: 25% or more above the same month of 2025 (hover to see the change).",
      accuracy: "exact",
      sources: [{ text: "Check Point Research, as reported by BeInCrypto (Nov 20, 2026)", url: "https://beincrypto.com/cyber-attacks-go-vertical-ai-hackers/" }],
      period: "Jan to Oct 2026 (months)",
      height: 280,
      make(ctx, c, p, animate) {
        const d = D().checkpoint;
        const ax = axisStyle(p);
        return newChart(ctx, {
          type: "bar",
          data: {
            labels: d.map((r) => r.month),
            datasets: [{ label: "Weekly attacks per organization", data: d.map((r) => r.value), backgroundColor: d.map((r) => (r.change >= 25 ? p.red : alpha(p.red, 0.45))), borderWidth: 0, barPercentage: 0.8 }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
            scales: { x: { ...ax, grid: { display: false } }, y: { min: 0, ...ax, ticks: { ...ax.ticks, maxTicksLimit: 6, callback: (v) => num(v) } } },
            plugins: {
              legend: { display: false },
              tooltip: {
                ...Dash.chartTooltipStyle(p),
                callbacks: {
                  title: (items) => items[0].label + " 2026",
                  label: (it) => " " + num(it.raw) + " attacks a week",
                  afterLabel: (it) => {
                    const ch = d[it.dataIndex].change;
                    return " " + (ch >= 0 ? "+" : "−") + num(Math.abs(ch), ch % 1 ? 1 : 0) + "% vs the same month of 2025";
                  },
                },
              },
            },
          },
        });
      },
    },
  };

  // Numbers inside stacked bars (the bot / human shares).
  const barValues = {
    id: "sgBarValues",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const nf = Dash.chartNumberFont();
      ctx.save();
      ctx.font = "600 12px " + nf.family;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      chart.data.datasets.forEach((ds, i) => {
        chart.getDatasetMeta(i).data.forEach((bar, k) => {
          const h = Math.abs(bar.base - bar.y);
          if (h < 18) return;
          ctx.fillStyle = "#fff";
          ctx.fillText(ds.data[k] + "%", bar.x, (bar.y + bar.base) / 2);
        });
      });
      ctx.restore();
    },
  };

  // The number at the end of each horizontal bar.
  const barEnds = {
    id: "sgBarEnds",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const p = palette();
      ctx.save();
      ctx.font = "600 15px " + Dash.chartNumberFont().family;
      ctx.textBaseline = "middle";
      chart.getDatasetMeta(0).data.forEach((bar, k) => {
        ctx.fillStyle = p.text;
        ctx.fillText(num(chart.data.datasets[0].data[k]), bar.x + 8, bar.y);
      });
      ctx.restore();
    },
  };

  const wrap = (lines) => lines;

  function legend(c, sets) {
    const el = $(c.id + "-legend");
    if (el) el.innerHTML = legendHtml(sets.map((s) => ({ label: s.label, color: s.borderColor })));
  }

  /* ---------- The pages ---------- */

  const PAGES = {
    "singularity-web": ["pew", "graphite", "bots"],
    "singularity-games": ["steam", "steamAi", "ios"],
    "singularity-math": ["math", "openMath", "leftDaily"],
    "singularity-agents": ["cyber", "checkpoint"],
  };

  const INTRO = {
    "singularity-web": "How much of what's online is now written, or read, by machines.",
    "singularity-games": "Making a game or an app takes much less work with AI. The number of new ones shows it.",
    "singularity-math": "AI systems started solving open math problems in 2025. Proofs checked by computer make the new results easy to verify.",
    "singularity-agents": "AI that can write code can also break into computers, and AI agents now use more AI than people do.",
  };

  // The small cards on the Overview: one per curve.
  function overviewCards() {
    const d = D();
    const pc = d.pcgame;
    const firstPc = pc[0];
    const lastPc = pc[pc.length - 1];
    return [
      {
        tab: "singularity-web", label: "AI-written webpages (.com)", value: pct(last(d.pew.com)[1], 1),
        meta: "of English .com pages in " + halfName(last(d.pew.com)[0]) + ", up from " + pct(d.pew.com[0][1], 1) + " in 2021",
        rows: d.pew.com, color: "purple", accuracy: "exact", source: "Pew Research Center",
      },
      {
        tab: "singularity-web", label: "New articles written by AI", value: pct(last(d.graphite.ai)[1], 1),
        meta: "in " + quarterName(last(d.graphite.ai)[0]) + ", up from " + pct(d.graphite.ai[0][1], 1) + " in 2020",
        rows: d.graphite.ai, color: "blue", accuracy: "exact", source: "Graphite",
      },
      {
        tab: "singularity-web", label: "Web traffic from bots", value: d.bots[d.bots.length - 1].bots + "%",
        meta: "forecast for 2026, up from " + d.bots[0].bots + "% in 2021",
        rows: d.bots.map((r) => [r.year, r.bots]), color: "blue", accuracy: "exact", source: "a16z, from NP Digital and others",
      },
      {
        tab: "singularity-games", label: "New Steam games per month", value: num(last(d.steamAll)[1]),
        meta: "in Nov 2026, about " + num(Math.round(valueAt(d.steamAll, 2025 + 10 / 12) / 100) * 100) + " a year earlier",
        rows: d.steamAll.filter((r) => r[0] >= 2016), color: "blue", accuracy: "read", source: "SteamDB",
      },
      {
        tab: "singularity-games", label: "New Steam games disclosing AI", value: pct(lastPc[3], 1),
        meta: "in " + monthName(lastPc[0]) + " (" + num(lastPc[2]) + " games), from " + pct(firstPc[3], 1) + " in Jan 2024",
        rows: pc.map((r) => [r[0], r[3]]), color: "orange", accuracy: "exact", source: "PCGame.com",
      },
      {
        tab: "singularity-games", label: "New iOS apps (2024 = 100)", value: "≈ " + num(last(d.ios.releases)[1]),
        meta: "in Feb 2026, while app reviews fell to about " + num(last(d.ios.reviews)[1]),
        rows: d.ios.releases, color: "blue", accuracy: "read", source: "Demirer et al. (NBER), FT chart",
      },
      {
        tab: "singularity-math", label: "Famous math problems solved since 2000", value: "≈ " + num(last(d.math)[1]),
        meta: "by late 2026; about " + num(valueAt(d.math, 2025.58) || 93) + " by mid-2025",
        rows: d.math, color: "blue", accuracy: "read", source: "Wikipedia + erdosproblems.com",
      },
      {
        tab: "singularity-math", label: "Open problems solved by AI agents", value: num(d.openMath.leftToSolve),
        meta: "in 10 days on Left to Solve, vs " + (d.openMath.erdosTo - d.openMath.erdosFrom) + " Erdős problems in Jan–Oct 2026",
        bars: [d.openMath.erdosTo - d.openMath.erdosFrom, d.openMath.leftToSolve], color: "rust", accuracy: "exact", source: "Left to Solve, erdosproblems.com",
      },
      {
        tab: "singularity-agents", label: "Cyber incidents a year (est.)", value: "≈ " + num(last(d.cyber)[1]),
        meta: "in Nov 2026, from about " + num(Math.round(valueAt(d.cyber, 2026.5) / 100) * 100) + " in Jul 2026",
        rows: d.cyber, color: "red", accuracy: "read", source: "Bridgewater Associates",
      },
    ];
  }

  function overviewHtml() {
    const cards = overviewCards();
    return `
      <p class="metric-description sg-intro">The <b>singularity</b> is the idea that AI will one day improve so fast that everything around it speeds up at once.
      Nobody can say whether that is happening. But at the end of 2026 many curves bent upward at the same time. Here they are, rebuilt from their sources.
      Click a card to see the full chart.</p>
      <div class="sg-overview">
        ${cards
          .map(
            (k, i) => `
          <a class="card sg-mini" href="#topic=${k.tab}" data-tab="${k.tab}">
            <span class="kpi-label">${esc(k.label)}</span>
            <span class="kpi-value sg-mini-value">${esc(k.value)}</span>
            <span class="kpi-meta">${esc(k.meta)}</span>
            <span class="sg-spark"><canvas id="sg-spark-${i}" aria-hidden="true"></canvas></span>
            <span class="sg-mini-foot"><span class="sg-dot ${k.accuracy === "exact" ? "is-exact" : "is-read"}" aria-hidden="true"></span>${k.accuracy === "exact" ? "Exact" : "Read off a chart"} · ${esc(k.source)}</span>
          </a>`
          )
          .join("")}
        <a class="card sg-mini sg-mini-facts" href="#topic=singularity-agents" data-tab="singularity-agents">
          <span class="kpi-label">AI agents' tokens a day on OpenRouter</span>
          <span class="kpi-value sg-mini-value">7.3 trillion</span>
          <span class="kpi-meta">7-day average in early Aug 2026: 14× more than in Sep 2025. Agents passed people on Feb 6, 2026.</span>
          <span class="sg-mini-foot"><span class="sg-dot is-exact" aria-hidden="true"></span>Exact · a16z, from openrouter.ai</span>
        </a>
      </div>
      <p class="sg-legend-note"><span class="sg-dot is-exact" aria-hidden="true"></span><b>Exact</b>: the source's own numbers. <span class="sg-dot is-read" aria-hidden="true"></span><b>Read off a chart</b>: the source only published a picture, so the numbers were measured from it and are close, not exact. Every chart says which, with its source and period.</p>`;
  }

  function agentsFactsHtml() {
    return `
      <section class="card sg-card" id="sg-agents" aria-labelledby="sg-agents-title">
        <div class="card-head"><div class="card-title">
          <h2 id="sg-agents-title">AI agents now use far more AI than people do</h2>
          <p class="card-sub">Tokens (pieces of text) processed each day on OpenRouter, a service that sends requests to many AI models, 7-day average.</p>
        </div></div>
        <div class="kpis sg-facts">
          <div class="kpi"><span class="kpi-label">Agents, early Aug 2026</span><span class="kpi-value">7.3 trillion</span><p class="kpi-meta">tokens a day</p></div>
          <div class="kpi"><span class="kpi-label">Since Sep 2025</span><span class="kpi-value">14×</span><p class="kpi-meta">as many tokens used by agents</p></div>
          <div class="kpi"><span class="kpi-label">Agents passed people</span><span class="kpi-value">Feb 6, 2026</span><p class="kpi-meta">the day agentic tokens first beat human ones</p></div>
        </div>
        <p class="sg-source"><span class="sg-badge is-exact">Exact numbers</span><span><b>Source:</b> a16z chart, from <a href="https://openrouter.ai/rankings" target="_blank" rel="noopener">openrouter.ai/rankings</a>. <b>Period:</b> Sep 5, 2025 to Aug 7, 2026.
        The full line isn't shown: the picture is too small to read it reliably, and OpenRouter no longer shows this split on its rankings page. Only the numbers printed on the chart are given.</span></p>
      </section>`;
  }

  /* ---------- Drawing ---------- */

  let root = null;
  const charts = new Map();
  const state = { steam: "all", steamAi: "share", math: "all" };
  let lastKey = "";
  const $ = (id) => root.querySelector("#sg-" + id);

  function destroyAll() {
    charts.forEach((c) => c && c.destroy());
    charts.clear();
  }

  function sparkline(canvas, k, p, animate) {
    const col = p[k.color] || p.blue;
    const ax = { display: false };
    const common = {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 800, easing: "easeOutQuart" } : false,
      events: [],
      layout: { padding: { top: 6, bottom: 2, left: 2, right: 6 } },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    };
    if (k.bars) {
      return newChart(canvas, {
        type: "bar",
        data: { labels: ["a", "b"], datasets: [{ data: k.bars, backgroundColor: [alpha(col, 0.35), col], borderWidth: 0, barPercentage: 0.85 }] },
        options: { ...common, indexAxis: "y", scales: { x: { ...ax, min: 0 }, y: ax } },
      });
    }
    const data = pts(k.rows.filter((r) => r[1] != null));
    return newChart(canvas, {
      type: "line",
      data: {
        datasets: [{
          data,
          borderColor: col,
          borderWidth: 2,
          pointRadius: data.map((_, i) => (i === data.length - 1 ? 3 : 0)),
          pointBackgroundColor: col,
          fill: { target: "origin", above: alpha(col, 0.1) },
          tension: 0,
        }],
      },
      options: { ...common, scales: { x: { type: "linear", ...ax, min: data[0].x, max: data[data.length - 1].x }, y: { ...ax, beginAtZero: true } } },
    });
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
    const p = palette();

    if (!PAGES[topicId]) {
      root.innerHTML = '<div class="sg-page">' + overviewHtml() + "</div>";
      overviewCards().forEach((k, i) => charts.set("spark" + i, sparkline(root.querySelector("#sg-spark-" + i), k, p, animate)));
      root.querySelectorAll(".sg-mini").forEach((a) =>
        a.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !Dash.goToTopic) return;
          e.preventDefault();
          Dash.goToTopic(a.dataset.tab);
        })
      );
      return;
    }

    const ids = PAGES[topicId];
    root.innerHTML =
      '<div class="sg-page"><p class="metric-description sg-intro">' + esc(INTRO[topicId]) + '</p><div class="sg-charts">' +
      ids.map((id) => cardHtml({ id, ...CHARTS[id] })).join("") +
      (topicId === "singularity-agents" ? agentsFactsHtml() : "") +
      "</div></div>";
    ids.forEach((id) => {
      const c = { id, ...CHARTS[id] };
      const canvas = $(id + "-canvas");
      const chart = c.make(canvas, c, p, animate);
      if (!charts.has(id)) charts.set(id, chart);
    });
  }

  Dash.singularity = {
    // Draws the page for `topicId` (one of the Singularity tabs) into `container`.
    render,
  };
})();
