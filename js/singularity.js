/*
 * singularity.js — the "Singularity" pages: charts of AI speeding things up.
 *
 * Erik collected pictures of charts that people point to as signs of a
 * "singularity" (Dec 2026). Each one is rebuilt here from its source, as an
 * interactive chart in the dashboard's own look. The pages are tabs of the
 * "Singularity" sidebar entry (see Dash.TOPICS in js/config.js).
 *
 * The overview compares the raw metrics alongside their combined index.
 * Data and source notes live in js/data/singularity{,-index}.js.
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
      paper: color("--panel"),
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
            const right = m.side === "left" && x - a.left > 65;
            ctx.textAlign = right ? "right" : "left";
            const lines = String(m.label).split("\n");
            const top = m.bottom ? a.bottom - 35 - (lines.length - 1) * 14 : a.top + 14;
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
        labels.push({ text, color: ds.borderColor, x: inside ? pt.x - 8 : pt.x + (pt.width || 0) / 2 + 8, inside, y: Math.max(a.top + 6, inside ? pt.y - 10 : pt.y + 4) });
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
        return { m, px, py, left: px > a.left + (a.right - a.left) * 0.78, w: ctx.measureText(m.label).width };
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
    // Limit long histories to the recent window without dropping older points.
    if (state.history === "recent" && o.xMin < 2021 && !o.keepHistory) {
      o.xMin = 2021 - (o.offset || 0);
      o.xStep = 1;
    }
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
            autoSkip: true,
            maxTicksLimit: 10,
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
            label: (item) => " " + item.dataset.label + ": " + (o.tipFormat || o.yFormat || ((v) => num(v)))(item.raw.y, item),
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
      clip: { top: 6, right: 6, bottom: 6, left: 0 },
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
  function cardHtml(c, metric) {
    const isIndex = c.id === "index";
    if (isIndex) {
      const rows = indexData().index;
      const [x, y] = last(rows);
      const base = valueAt(rows, x - 1);
      metric = { value: num(y, y % 1 ? 1 : 0), when: monthName(x), change: signed(y - base, " pts"), comparison: "from " + num(base, base % 1 ? 1 : 0) + " in " + monthName(x - 1) };
    }
    const badge =
      c.accuracy === "exact"
        ? '<span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span>'
        : c.accuracy === "calc"
          ? '<span class="sg-badge is-read" title="Worked out here from the other charts\' numbers">Calculated here</span>'
        : c.accuracy === "mixed"
          ? '<span class="sg-badge is-read" title="Some numbers exact, some read off the picture">Partly read off the chart</span>'
          : '<span class="sg-badge is-read" title="The source only published a picture; these numbers were read off it">Read off the chart</span>';
    const sources = c.sources
      .map((s) => (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>" : esc(s.text)))
      .join(" · ");
    return `
      <section class="card sg-card" id="sg-${c.id}" aria-labelledby="sg-${c.id}-title">
        <div class="card-head">
          <h2 id="sg-${c.id}-title">${esc(c.title)}</h2>
          ${c.controls ? '<div class="segmented sg-seg" role="group" aria-label="' + esc(c.controlsLabel || "View") + '" id="sg-' + c.id + '-seg"></div>' : ""}
        </div>
        <div class="sg-figures" id="sg-${c.id}-figures">${figures(metric)}</div>
        <p class="card-sub">${c.sub}</p>
        ${c.legend ? '<p class="chart-legend sg-legend" id="sg-' + c.id + '-legend"></p>' : ""}
        ${c.body || '<div class="sg-chart" style="--sg-h:' + (c.height || 340) + 'px"><canvas id="sg-' + c.id + '-canvas" role="img" aria-label="' + esc(c.title) + '"></canvas></div>'}
        <details class="sg-notes">
          <summary>${isIndex ? "How the index works" : "Sources and notes"} ${badge}</summary>
          <p class="sg-source"><span><b>Source:</b> ${sources}. <b>Period:</b> ${esc(c.period)}.${c.note ? " " + c.note : ""}</span></p>
        </details>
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

  // The weekly spending rows with the day as a year with decimals.
  const spendingRows = () =>
    D().spending.map(([iso, v]) => {
      const y = +iso.slice(0, 4);
      return [y + (Date.parse(iso) - Date.UTC(y, 0, 1)) / (365 * 864e5), v];
    });

  const CHATGPT = 2022 + 10 / 12 + 29 / 365; // Nov 30, 2022

  const CHARTS = {
    pew: {
      title: "AI-written webpages, by domain",
      sub: "Share of English pages likely written or substantially edited by AI. The headline tracks .com sites.",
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
      title: "AI and human authorship",
      sub: "Share of new English articles each quarter. The headline tracks AI-generated articles.",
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
      title: "Bot and human web traffic",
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
      title: "Monthly Steam releases",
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
        const updateFigures = (r) => {
          $("steam-figures").innerHTML = figures({ id: "steam", ...annual(r, count) });
        };
        updateFigures(rows);
        const set = line(pick === "hist" ? "Games tagged Historical" : "Games released", rows, p.blue, {
          fill: { target: "origin", above: alpha(p.blue, 0.1) },
          borderWidth: 2.25,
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
          updateFigures(r);
          chart.data.datasets[0].data = pts(r);
          chart.data.datasets[0].label = key === "hist" ? "Games tagged Historical" : "Games released";
          chart.options.animation = Dash.motion.reduced() ? false : { duration: 500, easing: "easeOutQuart" };
          chart.update();
        });
        return chart;
      },
    },

    steamAi: {
      title: "Steam games disclosing AI",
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
          const rows = d.map((r) => [r[0], isShare ? r[3] : r[2]]);
          $("steamAi-figures").innerHTML = figures(annual(rows, isShare ? sharePct : count));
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
      title: "iOS releases, usage and reviews",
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
      title: "Math problems solved since 2000",
      sub: "Cumulative count from Wikipedia’s list, including Erdős problems from September 2025. Orange labels mark AI assistance.",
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
        segmented($(c.id + "-seg"), [{ key: "all", label: state.history === "recent" ? "2021–2026" : "2000–2026" }, { key: "recent", label: "2025–2026" }], state.math, (key) => {
          state.math = key;
          chart.options = opts(key, !Dash.motion.reduced());
          chart.update();
        });
        return chart;
      },
    },

    proteins: {
      title: "Protein structures",
      sub: "AlphaFold predictions jumped from 1 million to 215 million in July 2022. Lab measurements are shown separately.",
      accuracy: "exact",
      sources: [
        { text: "Protein Data Bank", url: "https://www.rcsb.org/stats/growth/growth-released-structures" },
        { text: "AlphaFold Protein Structure Database (EMBL-EBI and Google DeepMind)", url: "https://alphafold.ebi.ac.uk/" },
        { text: "both via the open dataset protein-structures", url: "https://github.com/datasets/protein-structures" },
      ],
      period: "1976 to Nov 18, 2026 (AlphaFold's latest full count is from Sep 2025)",
      note: "A prediction is a computer model, not a measurement, and some are uncertain. The same protein can be measured many times. AlphaFold's predicted pairs of proteins, added in 2026, are not counted.",
      controls: true,
      controlsLabel: "Scale",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().proteins;
        const measured = d.map((r) => [r[0], r[1]]);
        const predicted = d.map((r) => [r[0], r[2]]); // null before 2021
        const short = (v) => (v >= 1e9 ? num(v / 1e9) + " billion" : v >= 1e6 ? num(v / 1e6) + " million" : num(v));
        const bar = (label, rows, col) => ({ type: "bar", label, data: pts(rows), backgroundColor: col, borderColor: col, stack: "g", barPercentage: 1, categoryPercentage: 0.8 });
        const names = ["Measured by scientists", "Predicted by AlphaFold (AI)"];
        let chart;
        const build = (key, anim) => {
          if (chart) chart.destroy();
          const real = key === "real";
          $(c.id + "-legend").innerHTML = legendHtml([
            { label: names[0], color: p.blue, box: real },
            { label: names[1], color: p.rust, box: real },
          ]);
          const o = timeOptions({
            animate: anim,
            log: !real,
            xMin: real ? 1975.4 : 1976, offset: real ? 0.6 : 0,
            xMax: real ? 2026.6 : 2026,
            xStep: 10,
            yMin: real ? 0 : 10,
            yMax: real ? 250e6 : 1e9,
            yStep: real ? 50e6 : undefined,
            yFormat: (v) => v >= 1e6 ? num(v / 1e6) + "M" : short(v),
            tipFormat: (v) => num(v),
            title: (x) => (x === 2026 ? "Nov 2026" : "End of " + x),
            endFormat: short,
            padRight: 96,
            marks: state.history === "recent" ? [] : [{ x: real ? 2020.5 : 2021, label: "AlphaFold database\nopens, Jul 2021", side: "left", bottom: true }],
          });
          if (real) {
            o.scales.x.stacked = true;
            o.scales.y.stacked = true;
            o.scales.x.offset = false;
          } else {
            // Gridlines on 10, 100, 1,000 ... only.
            o.scales.y.afterBuildTicks = (scale) => (scale.ticks = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => ({ value: Math.pow(10, k) })));
            o.scales.y.ticks.maxTicksLimit = 9;
          }
          const sets = real
            ? [bar(names[0], measured, p.blue), bar(names[1], predicted, p.rust)]
            : [line(names[0], measured, p.blue), line(names[1], predicted, p.rust, { pointRadius: 2.5 })];
          chart = newChart(ctx, { type: real ? "bar" : "line", data: { datasets: sets }, options: o });
          charts.set(c.id, chart);
        };
        build(state.proteins, animate);
        segmented($(c.id + "-seg"), [{ key: "real", label: "Real size" }, { key: "log", label: "Each line 10× more" }], state.proteins, (key) => {
          state.proteins = key;
          build(key, !Dash.motion.reduced());
        });
        return chart;
      },
    },

    openMath: {
      title: "Open problems solved in 2026",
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
      title: "Daily proofs on Left to Solve",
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
      title: "Estimated cyber incidents",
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
        const value = chart.data.datasets[0].data[k];
        ctx.fillText(num(value, Number.isInteger(value) ? 0 : 1), bar.x + 8, bar.y);
      });
      ctx.restore();
    },
  };

  /* ---------- The curves added from singularity-index.org's picture (Dec 2026) ---------- */

  // One curve over time, shaded underneath, with its newest value at the end.
  function areaChart(ctx, c, p, animate, o) {
    const set = line(o.label, o.rows, p[o.color], {
      borderWidth: o.width || 2.5,
      fill: { target: "origin", above: alpha(p[o.color], 0.09) },
    });
    return newChart(ctx, {
      type: "line",
      data: { datasets: [set] },
      options: timeOptions({
        animate,
        xMin: o.xMin,
        xMax: o.xMax,
        xStep: o.xStep,
        yMin: 0,
        yMax: o.yMax,
        yFormat: o.yFormat,
        tipFormat: o.tipFormat,
        title: o.title,
        endFormat: o.endFormat,
        padRight: o.padRight != null ? o.padRight : 62,
        marks: o.marks || [{ x: CHATGPT, label: "ChatGPT\nlaunches", side: "left" }],
      }),
    });
  }

  const sumRows = (table) => {
    const lists = Object.values(table);
    return lists[0].map((r, i) => [r[0], Math.round(lists.reduce((a, l) => a + l[i][1], 0) * 10) / 10]);
  };

  Object.assign(CHARTS, {
    github: {
      title: "Public GitHub pushes",
      sub: "Pushes (batches of saved code changes sent to GitHub) to public projects worldwide, each quarter.",
      accuracy: "exact",
      sources: [{ text: "GitHub Innovation Graph, git pushes", url: "https://innovationgraph.github.com/global-metrics/git-pushes" }],
      period: "Q1 2020 to Q2 2026 (quarters)",
      note: "All economies added up. GitHub leaves out economies with fewer than 100 active developers. A push can be made by a person or by a coding agent.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "Pushes", rows: D().github, color: "green", xMin: 2020, xMax: 2026.3, title: quarterName,
          yFormat: (v) => num(v) + "M", tipFormat: (v) => num(v, 1) + " million", endFormat: (v) => num(v) + "M",
        }),
    },

    cve: {
      title: "Published vulnerabilities (CVEs)",
      sub: "CVE records published each quarter. A CVE is the public ID given to one known security weakness in software.",
      accuracy: "exact",
      sources: [{ text: "CVE Program, published CVE records by quarter", url: "https://www.cve.org/About/Metrics" }],
      period: "Q1 2005 to Q3 2026 (quarters)",
      note: "Official totals. Part of the long rise is that many more organisations may now publish records, so compare the last year or two rather than 2005 with today.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "CVE records", rows: D().cve, color: "red", xMin: 2005, xMax: 2026.6, xStep: 5, title: quarterName,
          endFormat: (v) => num(v),
        }),
    },

    chips: {
      title: "Worldwide chip sales",
      sub: "What chip makers billed worldwide each quarter, in US dollars.",
      accuracy: "exact",
      sources: [{ text: "WSTS, Historical Billings Report (October 2026)", url: "https://www.wsts.org/67/Historical-Billings-Report" }],
      period: "Q1 1986 to Q3 2026 (quarters)",
      note: "Not adjusted for inflation. Sales rise with both more chips and higher prices.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "Chip sales", rows: D().chips, color: "purple", xMin: 1986, xMax: 2026.6, xStep: 5, title: quarterName,
          yFormat: (v) => "$" + num(v) + "bn", endFormat: (v) => "$" + num(v) + "bn", padRight: 66,
        }),
    },

    capex: {
      title: "Big Tech capital spending",
      sub: "Quarterly purchases of property and equipment, including data centers, by four US tech companies.",
      accuracy: "exact",
      sources: [{ text: "The companies' filings with the US SEC", url: "https://www.sec.gov/search-filings" }],
      period: "Q1 2018 to Q3 2026 (calendar quarters)",
      note: "Not only AI: Amazon's figure includes warehouses. Some leased equipment is not counted. Not adjusted for inflation.",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().capex;
        const names = { amzn: ["Amazon", p.orange], msft: ["Microsoft", p.blue], googl: ["Alphabet", p.green], meta: ["Meta", p.purple] };
        const sets = Object.keys(names).map((k) => ({
          label: names[k][0], data: pts(d[k]), backgroundColor: names[k][1], borderColor: names[k][1], borderWidth: 0,
          stack: "c", barPercentage: 1, categoryPercentage: 0.85,
        }));
        $(c.id + "-legend").innerHTML = legendHtml(sets.map((x) => ({ label: x.label, color: x.borderColor, box: true })));
        const o = timeOptions({
          animate, xMin: 2017.875, offset: 0.125, xMax: 2026.625, yMin: 0, padRight: 12, title: quarterName,
          yFormat: (v) => "$" + num(v) + "bn", tipFormat: (v) => "$" + num(v, 1) + "bn",
          afterBody: (items) => "Together: $" + num(items.reduce((a, it) => a + it.raw.y, 0), 1) + "bn",
        });
        o.scales.x.stacked = true;
        o.scales.x.offset = false;
        o.scales.y.stacked = true;
        return newChart(ctx, { type: "bar", data: { datasets: sets }, options: o });
      },
    },

    power: {
      title: "Data centers’ share of US electricity",
      sub: "Data centers' estimated share of all electricity used in each US state in 2023. For the whole US it is about 4%. Point at a state to see its numbers.",
      accuracy: "exact",
      sources: [
        { text: "EPRI, “Powering Intelligence” (May 2024), Table A1", url: "https://www.epri.com/research/products/000000003002028905" },
        { text: "map idea: Apollo", url: "https://www.apolloacademy.com/data-centers-share-of-total-power-consumption/" },
      ],
      period: "2023",
      note: "EPRI's own estimates. The six grey states are not in its table. EPRI's <a href=\"https://esca.epri.com/products/3002034696/\" target=\"_blank\" rel=\"noopener\">2026 update</a> expects data centers to use 9 to 17% of US electricity by 2030, and 39 to 57% in Virginia.",
      legend: true,
      body: '<div class="sg-map" id="sg-power-map"></div>',
      make(ctx, c) {
        const d = D().power;
        const geo = Dash.US_STATES;
        // Fixed steps; the colours are the map colours --dk-1 … --dk-5 (css/themes.css).
        const steps = [
          { below: 1, label: "Under 1%" },
          { below: 3, label: "1–3%" },
          { below: 6, label: "3–6%" },
          { below: 12, label: "6–12%" },
          { below: Infinity, label: "Over 12%" },
        ];
        const bin = (name) => (d[name] ? steps.findIndex((s) => d[name][0] < s.below) + 1 : 0);
        const fill = (b) => (b ? "var(--dk-" + b + ")" : "var(--map-nodata)");
        $(c.id + "-legend").innerHTML = legendHtml(
          steps.map((s, i) => ({ label: s.label, color: fill(i + 1), box: true })).concat({ label: "No data", color: fill(0), box: true })
        );
        // Too small for a number on the map; pointing at them shows it.
        const NO_LABEL = ["Connecticut", "Delaware", "Hawaii", "Maryland", "Massachusetts", "New Hampshire", "New Jersey", "Rhode Island"];
        // Moved from the middle of the outline, where the number wouldn't fit.
        const MOVE = { California: [-8, 0], Florida: [22, 4], Idaho: [2, 24], Kentucky: [10, 3], Louisiana: [-5, -4], Michigan: [10, 24], Virginia: [8, 6] };
        const names = Object.keys(geo.states);
        const box = $("power-map");
        box.innerHTML =
          '<svg viewBox="0 0 ' + geo.width + " " + geo.height + '" role="img" aria-label="Map of the US: data centers\' share of each state\'s electricity in 2023. Highest: Virginia 25.6%, North Dakota 15.4%, Nebraska 11.7%, Iowa 11.4%, Oregon 11.4%.">' +
          // Alaska and Hawaii are moved in under the others: they get a box of their own.
          Dash.mapSea([0, 0, geo.width, geo.height], names.map((n) => geo.states[n][0]).join(""), Dash.MAP_NEIGHBOURS.us, "M-2 454H208V514H340V612H-2Z") +
          names.map((n) => '<path class="sg-state" data-state="' + n + '" d="' + geo.states[n][0] + '" style="fill:' + fill(bin(n)) + '"/>').join("") +
          names
            .filter((n) => d[n] && !NO_LABEL.includes(n))
            .map((n) => {
              const [x, y] = geo.states[n][1];
              const [mx, my] = MOVE[n] || [0, 0];
              const v = d[n][0];
              return '<text class="sg-state-num" data-bin="' + bin(n) + '" x="' + (x + mx) + '" y="' + (y + my + 7) + '">' + (v < 1 ? "&lt;1%" : num(v) + "%") + "</text>";
            })
            .join("") +
          '</svg><div class="sg-map-tip" hidden></div>';
        const tip = box.querySelector(".sg-map-tip");
        const svg = box.querySelector("svg");
        const hide = () => {
          tip.hidden = true;
          svg.querySelectorAll(".is-on").forEach((s) => s.classList.remove("is-on"));
        };
        const show = (e) => {
          const state = e.target.closest(".sg-state");
          hide();
          if (!state) return;
          const n = state.dataset.state;
          state.classList.add("is-on");
          tip.innerHTML =
            "<b>" + esc(n) + "</b><span>" +
            (d[n] ? pct(d[n][0], d[n][0] < 0.1 ? 2 : 1) + " of its electricity</span><span>" + num(d[n][1] / 1e6, d[n][1] < 1e5 ? 2 : 1) + " TWh in 2023</span>" : "Not in EPRI's table</span>");
          tip.hidden = false;
          const r = box.getBoundingClientRect();
          const x = e.clientX - r.left;
          const y = e.clientY - r.top;
          tip.style.left = (x + 14 + tip.offsetWidth > r.width ? Math.max(0, x - 14 - tip.offsetWidth) : x + 14) + "px";
          tip.style.top = Math.max(0, y - tip.offsetHeight - 10) + "px";
        };
        svg.addEventListener("pointermove", show);
        svg.addEventListener("pointerdown", show);
        svg.addEventListener("pointerleave", hide);
        return null;
      },
    },

    rd: {
      title: "US private R&D spending",
      sub: "US private investment in research and development, at a yearly rate.",
      accuracy: "exact",
      sources: [{ text: "US Bureau of Economic Analysis, via FRED (series Y006RC1Q027SBEA)", url: "https://fred.stlouisfed.org/series/Y006RC1Q027SBEA" }],
      period: "Q1 1990 to Q3 2026 (quarters)",
      note: "Not adjusted for inflation, and it covers all research, not only AI. It was rising long before ChatGPT, so it says less about AI than the other curves.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "Private R&D", rows: D().rd, color: "teal", xMin: 1990, xMax: 2026.6, xStep: 5, title: quarterName,
          yFormat: (v) => "$" + num(v) + "bn", endFormat: (v) => "$" + num(v) + "bn", padRight: 66,
        }),
    },

    spending: {
      title: "Weekly spending on AI tokens",
      sub: "OpenRouter usage priced at fixed rates. This estimate overstates growth when prices fall.",
      accuracy: "read",
      sources: [
        { text: "Chart shared online, traced from OpenRouter's chart of Dec 18, 2026 (author not named)" },
        { text: "OpenRouter rankings", url: "https://openrouter.ai/rankings" },
      ],
      period: "Aug 10, 2025 to Dec 13, 2026 (weeks)",
      note: "A rough estimate, not real bills: it counts priced models only, with fixed prices and 75% input tokens. It probably shows too much growth, because prices fell in 2026: OpenRouter's own report, as quoted by <a href=\"https://cellcog.ai/blog/openrouter-state-of-ai-2026/\" target=\"_blank\" rel=\"noopener\">CellCog</a>, says weekly spending grew 8.4 times from early January to late November 2026, while this line grows more than 20 times.",
      controls: true,
      controlsLabel: "Scale",
      make(ctx, c, p, animate) {
        const rows = spendingRows();
        const day = new Map(D().spending.map((r, i) => [rows[i][0], r[0]]));
        const dayName = (iso) => MONTHS[+iso.slice(5, 7) - 1] + " " + +iso.slice(8) + ", " + iso.slice(0, 4);
        const usd = (v) => (v ? "$" + num(v, v < 10 && v % 1 ? 1 : 0) + "M" : "$0");
        const opts = (key, anim) => {
          const log = key === "log";
          const o = timeOptions({
            animate: anim,
            log,
            xMin: 2025 + 7 / 12,
            xMax: 2027,
            xStep: 1 / 4,
            yMin: log ? 1 : 0,
            yMax: log ? 300 : undefined,
            yFormat: usd,
            tipFormat: (v) => "about " + usd(v),
            title: (x) => "Week around " + dayName(day.get(x)),
            endFormat: usd,
            padRight: 48,
            marks: [],
          });
          // Every third month: Oct, Jan (as the year), Apr, Jul.
          o.scales.x.ticks.callback = (v) => {
            const m = Math.round(v * 12) % 12;
            return m === 0 ? String(Math.round(v)) : m % 3 === 0 ? MONTHS[m] : "";
          };
          if (log) {
            // Gridlines on 1, 2, 4, 8 ... 256: each one doubles.
            o.scales.y.afterBuildTicks = (scale) => (scale.ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ value: Math.pow(2, k) })));
            o.scales.y.ticks.maxTicksLimit = 9;
          }
          return o;
        };
        const set = line("Estimated spending", rows, p.blue);
        const chart = newChart(ctx, { type: "line", data: { datasets: [set] }, options: opts(state.spending, animate) });
        segmented($(c.id + "-seg"), [{ key: "log", label: "Doubling scale" }, { key: "real", label: "Linear scale" }], state.spending, (key) => {
          state.spending = key;
          chart.options = opts(key, !Dash.motion.reduced());
          chart.update();
        });
        return chart;
      },
    },

    tokens: {
      title: "Monthly tokens on OpenRouter",
      sub: "Trillions of tokens processed each month by the 50 most used models in each day’s rankings.",
      accuracy: "exact",
      sources: [{ text: "OpenRouter rankings, daily figures collected by Interconnects", url: "https://dashboard.interconnects.ai/" }],
      period: "Jan 2025 to Nov 2026 (months)",
      note: "One service, not all AI use, and models outside the daily top 50 are not counted. June and July 2025 are each missing one day.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "Tokens", rows: D().tokens, color: "blue", xMin: 2025, xMax: 2026.9, xStep: 1, marks: [],
          yFormat: (v) => num(v) + "T", tipFormat: (v) => num(v, 1) + " trillion", endFormat: (v) => num(v) + "T",
        }),
    },

    wiki: {
      title: "Wikipedia page views",
      sub: "Page views by people on all language editions of Wikipedia, each month.",
      accuracy: "exact",
      sources: [{ text: "Wikimedia pageviews API", url: "https://stats.wikimedia.org/" }],
      period: "Jan 2016 to Nov 2026 (months)",
      note: "AI answers are one likely reason, but not the only one, and Wikimedia has also changed how it spots automated visitors.",
      make: (ctx, c, p, animate) =>
        areaChart(ctx, c, p, animate, {
          label: "Views", rows: D().wiki, color: "rust", xMin: 2016, xMax: 2026.9, xStep: 2,
          yFormat: (v) => num(v) + "bn", tipFormat: (v) => num(v, 2) + " billion", endFormat: (v) => num(v, 1) + "bn",
        }),
    },

    jobs: {
      title: "Customer service jobs by age",
      sub: "People employed as customer service representatives at US firms using ADP payroll, by age. The headline tracks ages 22–25.",
      accuracy: "exact",
      sources: [{ text: "Stanford Digital Economy Lab, Canaries Dashboard (with ADP)", url: "https://digitaleconomy.stanford.edu/project/indicators/canaries-dashboard/" }],
      period: "Dec 2021 to Nov 2026 (months)",
      note: "A sample of employers, not all US jobs. The timing fits AI, but this chart alone doesn't prove AI is the cause.",
      legend: true,
      make(ctx, c, p, animate) {
        const d = D().jobs;
        const sets = [
          line("Age 22–25", d.a22, p.red, { borderWidth: 2.75 }),
          line("Age 26–30", d.a26, p.orange),
          line("Age 41–49", d.a41, p.blue),
          line("Age 50 and over", d.a50, p.grey),
        ];
        legend(c, sets);
        return newChart(ctx, {
          type: "line",
          data: { datasets: sets },
          options: timeOptions({
            animate, xMin: 2021.9, xMax: 2026.9, yMin: 75, yMax: 120, yStep: 5, padRight: 40,
            tipFormat: (v) => num(v, 1), endFormat: (v) => num(v),
            marks: [{ x: CHATGPT, label: "ChatGPT\nlaunches" }, { y: 100 }],
          }),
        });
      },
    },

    prose: {
      title: "Civil cases without a lawyer",
      sub: "Share of new federal civil cases where the person suing represents themselves (prisoner cases left out).",
      accuracy: "exact",
      sources: [
        { text: "Federal Judicial Center data, monthly share computed by singularity-index.org", url: "https://singularity-index.org/" },
        { text: "Shah & Levy (Mar 2026), yearly figures from the courts' Table C-13", url: "https://avshah1.github.io/assets/pdf/papers/pro-se/Pro_Se_Automation.pdf" },
      ],
      period: "Jan 2005 to Sep 2026 (months)",
      note: "The two count slightly differently but show the same jump. The share was creeping up before ChatGPT, and the researchers don't claim to have proved AI caused the jump.",
      legend: true,
      make(ctx, c, p, animate) {
        const sets = [
          line("Each month", D().prose, p.blue, { borderWidth: 1.5 }),
          line("Courts' yearly figure (fiscal 2022–2025)", D().proseOfficial, p.orange, { pointRadius: 4, borderWidth: 2.5, sgNoEnd: true }),
        ];
        legend(c, sets);
        return newChart(ctx, {
          type: "line",
          data: { datasets: sets },
          options: timeOptions({
            animate, xMin: 2005, xMax: 2026.8, xStep: 5, yMin: 0, mode: "nearest",
            yFormat: (v) => num(v) + "%", tipFormat: (v) => pct(v, 1), endFormat: (v) => pct(v, 1),
            marks: [{ x: CHATGPT, label: "ChatGPT\nlaunches", side: "left" }],
          }),
        });
      },
    },
  });

  /* ---------- The index: all the curves in one line ---------- */

  // The curves that go into the index. quarterly: one number per quarter.
  // falls: going down is the change being measured, so it is turned upside down.
  const INDEX_PARTS = [
    { id: "cve", name: "Security holes (CVE)", rows: () => D().cve, quarterly: true },
    { id: "github", name: "GitHub pushes", rows: () => D().github, quarterly: true },
    { id: "chips", name: "Chip sales", rows: () => D().chips, quarterly: true },
    { id: "capex", name: "Tech giants' capital spending", rows: () => sumRows(D().capex), quarterly: true },
    { id: "rd", name: "US private R&D", rows: () => D().rd, quarterly: true },
    { id: "graphite", name: "AI-written articles", rows: () => D().graphite.ai, quarterly: true },
    { id: "tokens", name: "OpenRouter tokens", rows: () => D().tokens },
    { id: "steam", name: "New Steam games", rows: () => D().steamAll },
    { id: "prose", name: "Self-represented court cases", rows: () => D().prose },
    { id: "jobs", name: "Young customer service jobs (fall)", rows: () => D().jobs.a22, falls: true },
    { id: "wiki", name: "Wikipedia views (fall)", rows: () => D().wiki, falls: true },
  ];

  // Months are counted as whole numbers (year × 12 + month) while calculating.
  // Method, after singularity-index.org's: from 2019, smooth each curve twice
  // (3-month half-life), stretch it to 0–1, average the month-to-month changes
  // of the curves there are, add them up, smooth lightly, stretch to 0–100.
  let indexCache = null;
  function indexData() {
    if (indexCache) return indexCache;
    const START = 2019 * 12;
    const ema = (values, halfLife) => {
      let v = null;
      return values.map(([m, x], i) => {
        const gap = i ? m - values[i - 1][0] : 0;
        v = v == null ? x : v + (1 - Math.pow(2, -gap / halfLife)) * (x - v);
        return [m, v];
      });
    };
    const stretch = (values, top) => {
      const ys = values.map((r) => r[1]);
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      return values.map(([m, x]) => [m, ((x - lo) / (hi - lo)) * top]);
    };
    const parts = INDEX_PARTS.map((part) => {
      let months = [];
      part.rows().forEach(([x, y]) => {
        if (y == null) return;
        const m = Math.round(x * 12);
        // A quarter's number counts once the quarter is over: its last month and the two after.
        if (part.quarterly) [2, 3, 4].forEach((k) => months.push([m + k, y]));
        else months.push([m, y]);
      });
      const lastData = Math.max(...INDEX_PARTS.filter((q) => !q.quarterly).map((q) => Math.round(last(q.rows())[0] * 12)));
      months = months.filter((r) => r[0] >= START && r[0] <= lastData);
      if (part.falls) months = months.map(([m, y]) => [m, -y]);
      return { name: part.name, values: stretch(ema(ema(months, 3), 3), 1) };
    });
    const end = Math.max(...parts.map((q) => q.values[q.values.length - 1][0]));
    const maps = parts.map((q) => new Map(q.values));
    let total = 0;
    const sum = [[START, 0]];
    for (let m = START + 1; m <= end; m++) {
      const changes = maps.filter((mp) => mp.has(m) && mp.has(m - 1)).map((mp) => mp.get(m) - mp.get(m - 1));
      if (changes.length) total += changes.reduce((a, b) => a + b, 0) / changes.length;
      sum.push([m, total]);
    }
    const rows = (values) => values.map(([m, v]) => [m / 12, Math.round(v * 10) / 10]);
    indexCache = {
      index: rows(stretch(ema(sum, 1.5), 100)),
      parts: parts.map((q) => ({ name: q.name, rows: rows(q.values.map(([m, v]) => [m, v * 100])) })),
    };
    return indexCache;
  }

  CHARTS.index = {
    title: "Combined index",
    sub: "The scale runs from 0 to 100, the lowest and highest levels since 2019.",
    accuracy: "calc",
    sources: [{ text: "Dashboard data, following the method of singularity-index.org", url: "https://singularity-index.org/" }],
    period: "Jan 2019 to Nov 2026 (months)",
    note: "Each series is smoothed and scaled to its own range. Falls in Wikipedia views and young workers’ employment count as increases. We average the available monthly changes, add them up, smooth the result and scale it to 0–100. The series were chosen for large movements. The index cannot predict when AI might start improving itself.",
    controls: true,
    controlsLabel: "Index curves",
    legend: true,
    make(ctx, c, p, animate) {
      const d = indexData();
      const grey = alpha(p.textSecondary, 0.45);
      const legend = $("index-legend");
      legend.innerHTML = legendHtml([
        { label: "Combined index", color: p.green },
        { label: "Individual metrics on the same scale", color: grey },
      ]);
      legend.hidden = state.index === "solo";
      const yearAgo = d.index.length - 13;
      const sets = [line("Combined index", d.index, p.green, {
        borderWidth: 3.25, clip: false,
        pointRadius: (pt) => pt.dataIndex === d.index.length - 1 || pt.dataIndex === yearAgo ? 4 : 0,
        pointBackgroundColor: (pt) => pt.dataIndex === yearAgo ? p.paper : p.green,
        fill: { target: "origin", above: alpha(p.green, 0.1) },
      })].concat(d.parts.map((q) => line(q.name, q.rows, grey, {
        borderWidth: 1.5, order: 1, hidden: state.index === "solo",
      })));
      const o = timeOptions({
        animate, keepHistory: true, xMin: 2019, xMax: 2026.95, yMin: 0, yMax: 100, yStep: 25, mode: "nearest",
        tipFormat: (v) => num(v, 1), padRight: 10,
        marks: [{ x: CHATGPT, label: "ChatGPT launches", side: "left" }],
      });
      // With overlapping lines, pick the closest curve in both dimensions.
      o.interaction.axis = "xy";
      const chart = newChart(ctx, { type: "line", data: { datasets: sets }, options: o });
      segmented($("index-seg"), [{ key: "solo", label: "Index only" }, { key: "all", label: "All curves" }], state.index, (key) => {
        state.index = key;
        legend.hidden = key === "solo";
        d.parts.forEach((_, i) => chart.setDatasetVisibility(i + 1, key === "all"));
        chart.update("none");
      });
      return chart;
    },
  };

  const wrap = (lines) => lines;

  function legend(c, sets) {
    const el = $(c.id + "-legend");
    if (el) el.innerHTML = legendHtml(sets.map((s) => ({ label: s.label, color: s.borderColor })));
  }

  /* ---------- The pages ---------- */

  const PAGES = {
    "singularity-web": ["pew", "graphite", "bots", "wiki"],
    "singularity-games": ["github", "steam", "steamAi", "ios"],
    "singularity-math": ["math", "proteins", "openMath", "leftDaily"],
    "singularity-agents": ["tokens", "spending", "cyber", "cve", "checkpoint", "agents"],
    "singularity-money": ["chips", "capex", "power", "rd"],
    "singularity-jobs": ["jobs", "prose"],
  };

  // The overview and the larger charts use the same observations and comparisons.
  // Never infer growth from the normalised index lines or fill a missing year.
  const count = (v) => num(v);
  const sharePct = (v) => pct(v);
  function annual(rows, format, date = monthName) {
    const [x, y] = last(rows);
    const base = valueAt(rows, x - 1);
    const current = { value: format(y), when: date(x) };
    if (!(base > 0)) return current;
    const ratio = y / base;
    return {
      ...current, ratio, baseline: x - 1,
      change: format === sharePct ? signed(y - base, " pp") : signed((ratio - 1) * 100, "%"),
      comparison: "vs " + format(base) + " in " + date(x - 1),
    };
  }

  function metrics() {
    const d = D();
    const billions = (v) => "$" + num(v) + "bn";
    const items = {};
    function add(id, label, rows, color, format, date = monthName, extra = {}) {
      items[id] = { id, label, rows, color, format, date, ...annual(rows, format, date), ...extra };
    }
    add("tokens", "OpenRouter tokens per month", d.tokens, "blue", (v) => num(v, v < 100 ? 1 : 0) + "T");
    add("cve", "Published CVEs per quarter", d.cve, "red", count, quarterName);
    add("steam", "New Steam games per month", d.steamAll, "blue", count);
    add("chips", "World chip sales per quarter", d.chips, "purple", billions, quarterName);
    add("capex", "Big Tech capital spending", sumRows(d.capex), "green", billions, quarterName);
    add("github", "Public GitHub pushes", d.github, "green", (v) => num(v, 1) + "M", quarterName);
    add("rd", "US private R&D, annual rate", d.rd, "teal", billions, quarterName);
    add("prose", "Civil cases without a lawyer", d.prose, "blue", sharePct);
    add("graphite", "AI-written articles", d.graphite.ai, "blue", sharePct, quarterName);
    add("jobs", "Customer service jobs, ages 22–25", d.jobs.a22, "red", (v) => num(v, 1), monthName, { unit: "Nov 2022 = 100" });
    add("wiki", "Monthly Wikipedia views", d.wiki, "rust", (v) => num(v, 1) + "bn");

    add("spending", "Weekly AI token spending", spendingRows(), "blue", (v) => "$" + num(v, v < 10 ? 1 : 0) + "M",
      monthName, { comparison: "vs the same week last year, at fixed prices" });
    add("cyber", "Cyber incidents, annual rate", d.cyber, "red", count);
    add("checkpoint", "Weekly attacks per organization", d.checkpoint.map((r, i) => [2026 + i / 12, r.value]), "red", count,
      monthName, { change: signed(d.checkpoint.at(-1).change, "%"), comparison: "vs Oct 2025" });
    add("steamAi", "Steam games disclosing AI", d.pcgame.map((r) => [r[0], r[3]]), "orange", sharePct);
    add("ios", "New iOS apps", d.ios.releases, "blue", count, monthName, { unit: "2024 = 100" });
    add("pew", "AI-written .com pages", d.pew.com, "purple", sharePct, halfName);
    add("bots", "Web traffic from bots", d.bots.map((r) => [r.year, r.bots]), "blue", sharePct, String,
      { when: "2026 forecast", forecast: true });
    add("math", "Math problems solved since 2000", d.math, "blue", count, monthName,
      { when: "Late 2026", change: "", comparison: "Up from about " + num(valueAt(d.math, 2025.58)) + " in mid-2025" });
    add("proteins", "AlphaFold protein predictions", d.proteins.filter((r) => r[2] != null && r[0] <= 2025).map((r) => [r[0], r[2]]),
      "rust", (v) => num(v / 1e6, 1) + "M", String, { change: "", comparison: "Up from 805,000 in 2021", when: "Sep 2025 count" });
    const daily = d.leftToSolveDaily;
    const peak = daily.reduce((best, row) => row.proved > best.proved ? row : best);
    items.leftDaily = {
      id: "leftDaily", label: "Lean proofs accepted per day", color: "rust", format: count,
      rows: daily.map((r, i) => [i, r.proved]), date: (i) => daily[i].day, daily: true,
      when: daily.at(-1).day + ", 2026", value: count(daily.at(-1).proved),
      comparison: "Peak of " + num(peak.proved) + " on " + peak.day,
    };
    // These are comparisons, not time series.
    items.power = { id: "power", label: "Data center electricity share", value: sharePct(d.power.Virginia[0]), when: "Virginia, 2023",
      comparison: "About 4% across the US", bars: [4, d.power.Virginia[0]], names: ["US", "Virginia"], color: "green" };
    const erdos = d.openMath.erdosTo - d.openMath.erdosFrom;
    items.openMath = { id: "openMath", label: "Open problems solved by AI", value: num(d.openMath.leftToSolve), when: "10 days in 2026",
      comparison: erdos + " different Erdős problems in 10 months", bars: [erdos, d.openMath.leftToSolve], names: ["Erdős", "Left to Solve"], color: "rust" };
    items.agents = { id: "agents", label: "Daily tokens used by AI agents", value: "7.3T", when: "Aug 2026",
      change: "14×", comparison: "as many as in Sep 2025", bars: [1, 14], names: ["Sep 2025", "Aug 2026"], color: "blue" };
    return items;
  }

  function signed(n, unit) {
    return (n > 0 ? "+" : n < 0 ? "−" : "") + num(Math.abs(n), Number.isInteger(n) || (unit === "%" && Math.abs(n) >= 10) ? 0 : 1) + unit;
  }

  function figures(k) {
    // SteamDB prints the latest count, but its year-ago baseline was read from the chart.
    const approx = CHARTS[k.id]?.accuracy === "read";
    const approximateChange = approx && k.change ? "≈" : "";
    const direction = k.change?.startsWith("−") ? "down" : "up";
    return `<span class="sg-current"><strong>${approx && k.id !== "steam" ? "≈" : ""}${esc(k.value)}</strong>
      <span>${esc(k.when)}${k.unit ? " · " + esc(k.unit) : ""}</span></span>
      <span class="sg-comparison">${k.change ? `<b class="sg-${direction}">${approximateChange}${esc(k.change)}</b> ` : ""}${esc(k.comparison)}</span>`;
  }

  function metricLink(k) {
    const tab = Object.keys(PAGES).find((key) => PAGES[key].includes(k.id));
    const params = new URLSearchParams(location.hash.slice(1));
    params.set("topic", tab);
    params.set("focus", k.id);
    return `href="#${esc(params.toString())}"`;
  }

  function overviewHtml(items) {
    const parts = INDEX_PARTS.map((part) => items[part.id]).sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1));
    const others = Object.values(items).filter((k) => !parts.includes(k));
    const grid = (cards) => `<div class="sg-overview">${cards.map((k) => `
      <a class="card sg-mini" ${metricLink(k)}>
        <span class="sg-label">${esc(k.label)}${Dash.icon("arrowRight")}</span>
        ${figures(k)}
        <span class="sg-spark"><canvas id="sg-spark-${k.id}" aria-hidden="true"></canvas></span>
        <span class="sg-dates" id="sg-dates-${k.id}"></span>
      </a>`).join("")}</div>`;
    const shortNames = { tokens: "OpenRouter tokens", cve: "Published CVEs", steam: "New Steam games", chips: "World chip sales", capex: "Big Tech spending" };
    return `
      <div class="sg-lead">
        ${cardHtml({ id: "index", ...CHARTS.index })}
        <section class="card sg-ranking">
          <h2>Fastest growth</h2>
          <p class="card-sub">Top five index metrics vs a year earlier</p>
          <div class="sg-leaders">${parts.filter((k) => k.ratio > 1).slice(0, 5).map((k) => `
            <a ${metricLink(k)}>
              <span><b>${esc(shortNames[k.id] || k.label)}</b><small>${esc(k.when)}</small></span>
              <span class="sg-trend"><canvas id="sg-trend-${k.id}" aria-hidden="true"></canvas></span>
              <strong class="sg-up">${CHARTS[k.id].accuracy === "read" ? "≈" : ""}${num(k.ratio, 1)}×</strong>
            </a>`).join("")}</div>
          <a class="sg-coding-link" href="#topic=singularity-coding">AI coding in 2025 vs 2026 ${Dash.icon("arrowRight")}</a>
        </section>
      </div>
      <div class="sg-heading"><div><h2>Index metrics</h2>
        <p class="card-sub">Hollow dots mark a year earlier. Changes in shares use percentage points (pp). ≈ marks estimates.</p></div>
        ${rangeHtml()}</div>
      ${grid(parts)}
      <div class="sg-heading"><div><h2>Other indicators</h2>
        <p class="card-sub">These metrics are shown for context and excluded from the index.</p></div></div>
      ${grid(others)}`;
  }

  const rangeHtml = () => '<div class="segmented sg-seg" role="group" aria-label="Chart history" id="sg-range"></div>';


  /* ---------- Model scores and independent examples of AI coding ---------- */

  function codingPage(p, animate) {
    const { gains, models, examples } = Dash.SINGULARITY_CODING;
    const multiple = num(gains[1] / gains[0], 1);
    const example = (item) => `
      <article class="sg-example">
        <time>${esc(item.date)}</time>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.text)}</p>
        <a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.source)}</a>
        ${item.demo ? `<a href="${item.demo}">Try the chart ${Dash.icon("arrowRight")}</a>` : ""}
      </article>`;

    root.innerHTML = `<div class="sg-page sg-dashboard">
      <div class="sg-coding">
        <section class="card sg-card" aria-labelledby="sg-gains-title">
          <h2 id="sg-gains-title">How much did scores rise?</h2>
          <div class="sg-current"><strong class="sg-multiple">${multiple}×</strong> the 2025 gain by December 1, 2026</div>
          <p class="card-sub">OpenAI’s OECI score compares how well AI models do on a set of tests. Higher is better. Each bar shows how many points the score gained.</p>
          <div class="sg-chart sg-gains"><canvas id="sg-gains" role="img" aria-label="2025 gained ${gains[0]} points. 2026 gained ${gains[1]} points through December 1."></canvas></div>
          <p class="sg-takeaway">The score rose by <b>${num(gains[1] - gains[0], 1)} more points</b> in 2026. A bigger gain doesn’t mean the models write code ${multiple} times faster.</p>
          <p class="sg-source"><span><b>Source:</b> OpenAI ECI v1.3.1 over time. <b>Period:</b> 2025 and Jan 1–Dec 1, 2026. Gains printed on the chart.</span></p>
        </section>
        <section class="card sg-card" aria-labelledby="sg-models-title">
          <h2 id="sg-models-title">Selected model scores</h2>
          <p class="card-sub">Each dot shows one public OpenAI model. The dates mark an internal rollout or first test, which can come before public release.</p>
          <div class="sg-chart sg-models"><canvas id="sg-models" role="img" aria-label="Approximate OECI scores. ${models.map(([, score, name]) => esc(name) + ' ' + score).join(', ')}"></canvas></div>
          <p class="sg-source"><span><b>Source:</b> OpenAI ECI v1.3.1 over time. <b>Period:</b> Dec 2024–Dec 2026. Dates and scores read from the chart. The original shows uncertainty around each score, so small gaps may be inconclusive.</span></p>
        </section>
      </div>
      <div class="sg-heading"><div><h2>What could AI help you build?</h2>
        <p class="card-sub">Compare examples from the same quarter in each year. The dates show when each example was documented. People guided the work, and the scores above don’t measure these projects directly.</p>
      </div></div>
      <div class="card sg-examples">
        <div class="sg-year"><h2>2025</h2><h2>2026</h2></div>
        ${examples.map((pair) => `<div class="sg-pair">${pair.map(example).join("")}</div>`).join("")}
      </div>
    </div>`;

    const ax = axisStyle(p);
    charts.set("gains", newChart($("gains"), {
      type: "bar",
      data: { labels: ["2025", ["2026", "to Dec 1"]], datasets: [{
        label: "OECI points gained", data: gains, backgroundColor: [p.blue, p.green], maxBarThickness: 36,
      }] },
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false, animation: false,
        layout: { padding: { right: 51 } },
        scales: {
          x: { ...ax, min: 0, max: 25, ticks: { ...ax.ticks, stepSize: 5 } },
          y: { ...ax, grid: { display: false }, ticks: { ...ax.ticks, color: p.text } },
        },
        plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p) } },
      },
      plugins: [barEnds],
    }));

    const data = models.map(([month, score, label]) => ({ x: 2024 + (11 + month) / 12, y: score, label }));
    const options = timeOptions({
      animate, xMin: 2024 + 10 / 12, xMax: 2027, xStep: 0.5, yMin: 140, yMax: 180, yStep: 10,
      padRight: 12, mode: "nearest", marks: [{ x: 2026 }],
      title: (x) => "Around " + monthName(x), tipFormat: (v) => "≈" + num(v, 1),
    });
    options.scales.x.ticks.callback = (v) => v === 2027 ? "" : Number.isInteger(v) ? String(v) : "Jul";
    options.interaction.axis = "xy";
    options.plugins.tooltip.callbacks.label = (it) => it.raw.label + " ≈" + num(it.raw.y, 1) + " points";
    charts.set("models", newChart($("models"), {
      type: "scatter",
      data: { datasets: [{ label: "OECI score", data, pointRadius: 4.5, pointHoverRadius: 6, backgroundColor: data.map((pt) => pt.x >= 2026 ? p.green : p.blue) }] },
      options,
      plugins: [{
        id: "sgModelNames",
        afterDatasetsDraw(chart) {
          const { ctx } = chart;
          ctx.save();
          ctx.font = "500 12px " + Dash.chartFont().family;
          ctx.fillStyle = p.text;
          const dots = chart.getDatasetMeta(0).data;
          // Alternate early names above and below their points. Stack the
          // tightly clustered late-2026 names in score order with leader lines.
          const cluster = [];
          dots.forEach(({ x, y }, i) => {
            const { label, x: date } = data[i];
            if (date >= 2026.5) {
              cluster.push({ x, y, label });
              return;
            }
            ctx.textAlign = i === 0 ? "left" : "center";
            ctx.fillText(label, x, y + (i % 2 ? -12 : 21));
          });
          ctx.textAlign = "right";
          ctx.strokeStyle = alpha(p.textSecondary, 0.65);
          const right = Math.min(...cluster.map((pt) => pt.x)) - 16;
          let next = chart.chartArea.top + 10;
          cluster.sort((a, b) => a.y - b.y).forEach(({ x, y, label }) => {
            const row = Math.max(y - 8, next);
            ctx.beginPath();
            ctx.moveTo(x - 6, y);
            ctx.lineTo(right + 4, row);
            ctx.stroke();
            ctx.fillText(label, right, row + 4);
            next = row + 17;
          });
          ctx.restore();
        },
      }],
    }));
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
  const state = { history: "recent", index: "solo", steam: "all", steamAi: "share", math: "all", proteins: "real", spending: "real" };
  let lastKey = "";
  const $ = (id) => root.querySelector("#sg-" + id);

  function destroyAll() {
    charts.forEach((c) => c && c.destroy());
    charts.clear();
  }

  function sparkline(canvas, k, p, compact) {
    const col = p[k.color];
    const ax = { display: false };
    const common = {
      responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: { top: 7, bottom: 5, left: 3, right: 6 } },
      interaction: { mode: "nearest", axis: "x", intersect: false },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    };
    const dates = compact ? null : $("dates-" + k.id);
    if (k.bars) {
      dates.innerHTML = k.names.map((name) => "<span>" + esc(name) + "</span>").join("");
      dates.classList.add("sg-bar-dates");
      return newChart(canvas, {
        type: "bar",
        data: { labels: k.names, datasets: [{ data: k.bars, backgroundColor: [alpha(col, 0.4), col], borderWidth: 0, barPercentage: 0.75 }] },
        options: { ...common, scales: { x: ax, y: { ...ax, min: 0 } } },
      });
    }
    const end = last(k.rows)[0];
    const start = compact ? end - 1 : state.history === "recent" ? 2021 : -Infinity;
    const rows = k.daily ? k.rows : k.rows.filter(([x]) => x >= start - 0.001 && x <= end);
    const data = pts(rows);
    // A hollow point marks the comparison period and a solid one marks today.
    const baseline = !compact && k.change && k.baseline != null ? data.findIndex((pt) => Math.abs(pt.x - k.baseline) < 0.01) : -1;
    if (dates) {
      dates.innerHTML = [rows[0][0], end].map((x) => "<span>" + esc(k.date(x)) + "</span>").join("");
      common.plugins.tooltip = {
        ...Dash.chartTooltipStyle(p), displayColors: false,
        callbacks: {
          title: ([it]) => k.date(it.raw.x) + (k.forecast && it.raw.x === end ? " forecast" : ""),
          label: (it) => k.format(it.raw.y),
        },
      };
    }
    return newChart(canvas, {
      type: "line",
      data: { datasets: [{
        data, clip: false, borderColor: col, borderWidth: compact ? 2 : 2.5,
        pointRadius: (pt) => pt.dataIndex === data.length - 1 ? (compact ? 2 : 3.5) : pt.dataIndex === baseline ? 3.5 : 0,
        pointBackgroundColor: (pt) => pt.dataIndex === baseline ? p.paper : col,
        pointHoverRadius: compact ? 0 : 4,
        segment: k.forecast ? { borderDash: (s) => s.p1DataIndex === data.length - 1 ? [4, 4] : [] } : undefined,
        fill: { target: "origin", above: alpha(col, 0.1) },
      }] },
      options: { ...common, scales: {
        x: { type: "linear", ...ax, min: data[0].x, max: end },
        y: { ...ax, min: 0, max: Math.max(...rows.map((r) => r[1])) },
      } },
    });
  }

  function render(container, topicId, focus) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = [topicId, mode, focus].join("|");
    if (key === lastKey && charts.size) return;
    const changed = topicId !== lastKey.split("|")[0];
    // Links from the overview represent all Steam releases and the AI share.
    if (changed && focus === "steam") state.steam = "all";
    if (changed && focus === "steamAi") state.steamAi = "share";
    const animate = !Dash.motion.reduced() && changed;
    lastKey = key;
    destroyAll();
    const p = palette();
    if (topicId === "singularity-coding") return codingPage(p, animate);
    const items = metrics();
    const ids = PAGES[topicId];
    if (!ids) {
      root.innerHTML = '<div class="sg-page sg-dashboard">' + overviewHtml(items) + "</div>";
      charts.set("index", CHARTS.index.make($("index-canvas"), CHARTS.index, p, animate));
      Object.values(items).forEach((k) => {
        const trend = $("trend-" + k.id);
        if (trend) charts.set("trend-" + k.id, sparkline(trend, k, p, true));
      });
    } else {
      // A linked metric comes first, so even a chart from the last row opens in view.
      const order = ids.includes(focus) ? [focus, ...ids.filter((id) => id !== focus)] : ids;
      const hasHistory = ids.some((id) => !items[id].daily && items[id].rows?.[0][0] < 2021);
      root.innerHTML = `<div class="sg-page sg-dashboard">
        <div class="sg-heading"><h2>${esc(Dash.TOPICS.find((t) => t.id === topicId).tab)}</h2>${hasHistory ? rangeHtml() : ""}</div>
        <div class="sg-charts">${order.map((id) => id === "agents" ? agentsFactsHtml() : cardHtml({ id, ...CHARTS[id] }, items[id])).join("")}</div>
      </div>`;
    }
    function draw(anim) {
      if (!ids) {
        Object.values(items).forEach((k) => {
          const key = "spark-" + k.id;
          charts.get(key)?.destroy();
          charts.set(key, sparkline($(key), k, p, false));
        });
      } else {
        ids.forEach((id) => {
          if (id === "agents") return;
          const c = { id, ...CHARTS[id] };
          charts.get(id)?.destroy();
          charts.set(id, c.make($(id + "-canvas"), c, p, anim));
        });
      }
    }
    draw(animate);
    if (changed && ids?.includes(focus)) document.getElementById("main").scrollIntoView({ block: "start" });
    if ($("range")) {
      segmented($("range"), [{ key: "recent", label: "Since 2021" }, { key: "all", label: "Full history" }], state.history, (key) => {
        if (key === state.history) return;
        state.history = key;
        draw(false);
      });
    }
  }

  Dash.singularity = { render };
})();
