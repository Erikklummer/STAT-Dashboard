/*
 * worktime.js — the "Work time" pages: how long you work to buy groceries.
 *
 * Erik asked for this in December 2026, after a chart by @Rothmus ("8 of 10
 * groceries take less work to buy than in 1980") and one on the share of
 * income spent on food. The pages are tabs of the "Work time" sidebar entry
 * (see Dash.TOPICS in js/config.js):
 *
 *   Minutes per item   each grocery's price divided by the hourly wage,
 *                      then and now, and over time (United States, 1980 on)
 *   Share of income    how much of after-tax income goes to groceries and
 *                      eating out (United States, 1929 on)
 *
 * The numbers are in js/data/worktime.js (made by tools/build-worktime.js
 * from the BLS and USDA files). Only the United States publishes average
 * prices of single items this far back, so these pages are about the US.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.WORKTIME_DATA;
  const WORKDAY_MINUTES = 8 * 60;
  const MAX_PICKS = 8;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const alpha = (c, a) => "color-mix(in srgb, " + c + " " + Math.round(a * 100) + "%, transparent)";
  const minutes = (m) => num(m, 1) + " min";
  const dollars = (n) => "$" + num(n, 2);
  // −59% with a real minus sign; +5% with a plus.
  const change = (p) => (p > 0 ? "+" : p < 0 ? "−" : "±") + num(Math.abs(p), 0) + "%";

  const lastYear = () => D().lastYear;
  // "2026 so far" for the year that isn't over yet.
  const yearName = (y) => (y === lastYear() ? y + " so far" : String(y));
  const wageOf = (y) => D().wage[y][0];
  const rowAt = (item, y) => item.rows.find((r) => r[0] === y) || null;

  function palette() {
    const t = Dash.chartTheme();
    const series = [];
    for (let i = 1; i <= 8; i++) series.push(color("--series-" + i));
    return { ...t, series, up: color("--up"), down: color("--down"), muted: color("--muted") };
  }

  /* ---------- Chart.js plugins used only here ---------- */

  // The newest value written at the end of each line, in the line's colour.
  // Labels that would overlap are moved apart.
  const endLabels = {
    id: "wtEnd",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const { ctx, chartArea: a } = chart;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        if (ds.wtNoEnd || !chart.isDatasetVisible(i)) return;
        const meta = chart.getDatasetMeta(i);
        let k = ds.data.length - 1;
        while (k >= 0 && (ds.data[k] == null || ds.data[k].y == null)) k--;
        if (k < 0 || !meta.data[k]) return;
        const pt = meta.data[k];
        labels.push({ text: o.format(ds.data[k], ds), color: ds.borderColor, x: pt.x + 8, y: Math.max(a.top + 6, pt.y + 4) });
      });
      labels.sort((l1, l2) => l1.y - l2.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
      labels.forEach((l) => {
        ctx.textAlign = "left";
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
      });
      ctx.restore();
    },
  };

  // A dashed vertical line with a label (where the USDA's method changes).
  const marks = {
    id: "wtMarks",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      const p = palette();
      ctx.save();
      o.items.forEach((m) => {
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
          ctx.font = "500 11px " + Dash.chartFont().family;
          ctx.textAlign = m.side === "left" ? "right" : "left";
          ctx.fillText(m.label, x + (m.side === "left" ? -6 : 6), a.top + 12);
        }
        if (m.y != null) {
          const y = scales.y.getPixelForValue(m.y);
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(a.left, y);
          ctx.lineTo(a.right, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      });
      ctx.restore();
    },
  };

  // A line chart over years, in the same look as the other pages' charts.
  function yearOptions(o) {
    const p = palette();
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: o.animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: o.padRight != null ? o.padRight : 52, top: 6 } },
      interaction: { mode: "index", intersect: false, axis: "x" },
      scales: {
        x: {
          type: "linear",
          min: o.xMin,
          max: o.xMax,
          grid: { display: false },
          border: { display: false },
          afterBuildTicks: (scale) => {
            // Every 5 or 10 years; twice as far apart on a narrow chart (phones).
            const step = (o.xStep || 10) * (scale.chart.width < 560 && (o.xStep || 10) < 10 ? 2 : 1);
            const t = [];
            for (let v = Math.ceil(scale.min / step) * step; v <= scale.max; v += step) t.push({ value: v });
            scale.ticks = t;
          },
          ticks: { ...ticks, maxRotation: 0, autoSkip: false, callback: (v) => String(v) },
        },
        y: {
          stacked: !!o.stacked,
          beginAtZero: true,
          max: o.yMax,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          ticks: { ...ticks, maxTicksLimit: 7, callback: o.yFormat || ((v) => num(v)) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          footerColor: p.textSecondary,
          footerFont: { ...Dash.chartFont(), weight: "500" },
          filter: (item) => item.raw && item.raw.y != null,
          callbacks: {
            title: (items) => (items.length ? (o.title || yearName)(items[0].raw.x) : ""),
            label: o.label,
            footer: o.footer,
          },
        },
        wtEnd: o.endFormat ? { format: o.endFormat } : null,
        wtMarks: { items: o.marks || [] },
      },
    };
  }

  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([marks, endLabels]);
    return new window.Chart(canvas, cfg);
  }

  /* ---------- Shared bits of the cards ---------- */

  function sourceHtml(parts, period, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span><span><b>Source:</b> ' +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  const BLS_PRICES = { text: "US Bureau of Labor Statistics, Average Price Data (CPI), US city average", url: "https://www.bls.gov/cpi/factsheets/average-prices.htm" };
  const BLS_WAGE = { text: "BLS Current Employment Statistics, series CES0500000008", url: "https://data.bls.gov/timeseries/CES0500000008" };
  const ERS = { text: "USDA Economic Research Service, Food Expenditure Series", url: "https://www.ers.usda.gov/data-products/food-expenditure-series" };

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="wt-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="wt-' + id + '-label" id="wt-' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (o.value === current) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  function kpiHtml(k) {
    return (
      '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) +
      '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>"
    );
  }

  /* ---------- Page 1: minutes of work per item ---------- */

  const FROM_YEARS = [1980, 1990, 2000, 2010, 2020];

  // The items that have a price in both years, biggest fall in work time first.
  function compared(from, to) {
    const rows = [];
    const missing = [];
    D().items.forEach((item) => {
      const a = rowAt(item, from);
      const b = rowAt(item, to);
      if (!a || !b) return missing.push(item);
      rows.push({ item, a, b, pct: (b[1] / a[1] - 1) * 100 });
    });
    rows.sort((r1, r2) => r1.pct - r2.pct);
    return { rows, missing };
  }

  const median = (xs) => {
    const s = xs.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  function itemsKpis(from, to, rows) {
    const less = rows.filter((r) => r.pct < 0).length;
    const top = rows[0];
    const bottom = rows[rows.length - 1];
    return [
      {
        label: "Hourly wage",
        value: dollars(wageOf(to)),
        meta: "in " + yearName(to) + ", up from " + dollars(wageOf(from)) + " in " + from + " (" + num(wageOf(to) / wageOf(from), 1) + "×), before tax",
      },
      {
        label: "Take less work",
        value: less + " of " + rows.length,
        meta: "items took fewer minutes to buy in " + yearName(to) + " than in " + from,
      },
      {
        label: "Typical item",
        value: change(median(rows.map((r) => r.pct))),
        meta: "median change in minutes of work, " + from + " to " + yearName(to),
      },
      bottom.pct > 0
        ? {
            label: "Biggest rise",
            value: change(bottom.pct),
            meta: bottom.item.name + ": " + minutes(bottom.a[1]) + " → " + minutes(bottom.b[1]),
          }
        : {
            label: "Biggest drop",
            value: change(top.pct),
            meta: top.item.name + ": " + minutes(top.a[1]) + " → " + minutes(top.b[1]),
          },
    ];
  }

  function itemsPageHtml() {
    const toYears = [lastYear() - 1, lastYear()];
    return `
      <div class="sg-page wt-page">
        <p class="metric-description sg-intro">How many minutes does an American worker have to work to buy each grocery item?
        The answer is the item's average shop price divided by the average hourly wage. The wage is the one for production and
        nonsupervisory workers (about 4 in 5 private-sector employees), before tax. Only the United States publishes average prices of
        single items this far back; Denmark and Eurostat publish price indexes, not prices.</p>
        <div class="kpis wt-kpis" id="wt-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="wt-compare-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="wt-compare-title">Minutes of work to buy each item</h2>
              <p class="card-sub">Each item's price in minutes of work at the average hourly wage. Sorted from the biggest drop to the biggest rise.</p>
            </div>
            <div class="wt-controls">
              ${segmentedHtml("from", "From", FROM_YEARS.map((y) => ({ value: y, label: String(y) })), state.from)}
              ${segmentedHtml("to", "To", toYears.map((y) => ({ value: y, label: yearName(y) })), state.to)}
            </div>
          </div>
          <p class="chart-legend wt-legend" id="wt-legend"></p>
          <ol class="wt-rows" id="wt-rows"></ol>
          <p class="wt-note" id="wt-missing"></p>
          ${sourceHtml(
            [BLS_PRICES, BLS_WAGE],
            "yearly averages, 1980 to " + lastYear() + " (" + lastYear() + " = January to October)",
            "October 2025 is missing (no BLS data during the government shutdown). Ground beef is BLS's ground chuck, the only ground-beef price that goes back to 1980. Prices aren't adjusted for quality or pack size."
          )}
        </section>
        <section class="card sg-card" aria-labelledby="wt-trend-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="wt-trend-title">Minutes of work over time</h2>
              <p class="card-sub">Minutes of work to buy each item, one point per year. Gaps are years with too few prices. Click up to ${MAX_PICKS} items below.</p>
            </div>
          </div>
          <div class="wt-picks" id="wt-picks" role="group" aria-label="Items on the chart"></div>
          <div class="sg-chart" style="--sg-h:380px"><canvas id="wt-trend-canvas" role="img" aria-label="Minutes of work to buy the picked items, by year"></canvas></div>
          ${sourceHtml([BLS_PRICES, BLS_WAGE], "1980 to " + yearName(lastYear()) + " (some items start later)")}
        </section>
      </div>`;
  }

  function drawCompare() {
    const { rows, missing } = compared(state.from, state.to);
    const max = Math.max(...rows.map((r) => Math.max(r.a[1], r.b[1])));
    $("kpis").innerHTML = itemsKpis(state.from, state.to, rows).map(kpiHtml).join("");
    $("legend").innerHTML =
      '<span><i class="wt-swatch is-from"></i>' + state.from + '</span><span><i class="wt-swatch is-less"></i>' + esc(yearName(state.to)) +
      ', less work</span><span><i class="wt-swatch is-more"></i>' + esc(yearName(state.to)) + ", more work</span>";
    $("rows").innerHTML = rows
      .map((r) => {
        const dir = r.pct < 0 ? "is-less" : "is-more";
        const tip =
          r.item.name + " (" + r.item.unit + "): " + dollars(r.a[2]) + " in " + state.from + " at " + dollars(wageOf(state.from)) + " an hour; " +
          dollars(r.b[2]) + " in " + yearName(state.to) + " at " + dollars(wageOf(state.to)) + " an hour";
        return `
          <li class="wt-row" title="${esc(tip)}">
            <div class="wt-name"><b>${esc(r.item.name)}</b><span>${esc(r.item.unit)}</span></div>
            <div class="wt-bars">
              <div class="wt-bar"><span class="wt-fill is-from" style="--f:${(r.a[1] / max).toFixed(4)}"></span><span class="wt-val">${minutes(r.a[1])}</span></div>
              <div class="wt-bar"><span class="wt-fill ${dir}" style="--f:${(r.b[1] / max).toFixed(4)}"></span><span class="wt-val">${minutes(r.b[1])}</span></div>
            </div>
            <div class="wt-change ${dir}">${change(r.pct)}</div>
          </li>`;
      })
      .join("");
    $("missing").textContent = missing.length
      ? "Not shown, because BLS has no price for them in " + state.from + ": " + missing.map((i) => i.name.toLowerCase()).join(", ") + "."
      : "";
  }

  function drawPicks() {
    const p = palette();
    const items = D().items.slice().sort((a, b) => a.name.localeCompare(b.name));
    $("picks").innerHTML = items
      .map((item) => {
        const k = state.picks.indexOf(item.id);
        const swatch = k >= 0 ? ' style="--pick:' + p.series[k % p.series.length] + '"' : "";
        return '<button type="button" class="wt-pick" data-id="' + item.id + '" aria-pressed="' + (k >= 0) + '"' + swatch + ">" + esc(item.name) + "</button>";
      })
      .join("");
  }

  function drawTrend(animate) {
    const p = palette();
    const first = 1980;
    const datasets = state.picks.map((id, k) => {
      const item = D().items.find((i) => i.id === id);
      const data = [];
      for (let y = first; y <= lastYear(); y++) {
        const r = rowAt(item, y);
        data.push({ x: y, y: r ? r[1] : null, price: r ? r[2] : null });
      }
      const c = p.series[k % p.series.length];
      return { label: item.name, unit: item.unit, data, borderColor: c, backgroundColor: c, borderWidth: 2.25, pointRadius: 0, pointHoverRadius: 4, pointHitRadius: 6, tension: 0, spanGaps: false };
    });
    const old = charts.get("trend");
    if (old) {
      old.data.datasets = datasets;
      old.update();
      return;
    }
    charts.set(
      "trend",
      newChart($("trend-canvas"), {
        type: "line",
        data: { datasets },
        options: yearOptions({
          animate,
          xMin: first,
          xMax: lastYear(),
          xStep: 5,
          yFormat: (v) => num(v) + " min",
          label: (item) => " " + item.dataset.label + ": " + minutes(item.raw.y) + " (" + dollars(item.raw.price) + " " + item.dataset.unit + ")",
          footer: (items) => (items.length ? "Wage: " + dollars(wageOf(items[0].raw.x)) + " an hour" : ""),
          endFormat: (pt) => num(pt.y, 1),
        }),
      })
    );
  }

  function wireItemsPage() {
    const pick = (id, key) =>
      $(id).addEventListener("click", (e) => {
        const b = e.target.closest("button[data-value]");
        if (!b) return;
        state[key] = Number(b.dataset.value);
        $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        drawCompare();
      });
    pick("from", "from");
    pick("to", "to");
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

  /* ---------- Page 2: share of income spent on food ---------- */

  // The USDA's older estimates up to 1996, its current series from 1997 (as the USDA's own chart does).
  const SWITCH_YEAR = 1997;
  function shareRows() {
    const s = D().share;
    return s.old.filter((r) => r[0] < SWITCH_YEAR).concat(s.current.filter((r) => r[0] >= SWITCH_YEAR));
  }
  const oneIn = (pct) => Math.round(100 / pct);
  const dayMinutes = (pct) => (pct / 100) * WORKDAY_MINUTES;

  function shareKpis(rows) {
    const first = rows[0];
    const last = rows[rows.length - 1];
    return [
      { label: "Groceries, " + last[0], value: num(last[1], 1) + "%", meta: "of after-tax income: about 1 dollar in " + oneIn(last[1]) },
      { label: "Groceries, " + first[0], value: num(first[1], 1) + "%", meta: "of after-tax income: about 1 dollar in " + oneIn(first[1]) },
      { label: "All food, " + last[0], value: num(last[3], 1) + "%", meta: "groceries " + num(last[1], 1) + "% + eating out " + num(last[2], 1) + "%" },
      {
        label: "Of an 8-hour workday",
        value: num(dayMinutes(last[1])) + " min",
        meta: "went to groceries in " + last[0] + ", against " + num(dayMinutes(first[1])) + " min in " + first[0],
      },
    ];
  }

  function sharePageHtml() {
    const rows = shareRows();
    const first = rows[0][0];
    const last = rows[rows.length - 1][0];
    return `
      <div class="sg-page wt-page">
        <p class="metric-description sg-intro">How much of Americans' income goes to food. The share is of <b>disposable personal income</b>:
        what people have left after taxes. Groceries (food bought to eat at home) took 1 dollar in ${oneIn(rows[0][1])} in ${first}
        and 1 in ${oneIn(rows[rows.length - 1][1])} in ${last}. Food got cheaper compared with pay, so the share fell, even as people ate out more.</p>
        <div class="kpis wt-kpis">${shareKpis(rows).map(kpiHtml).join("")}</div>
        <section class="card sg-card" aria-labelledby="wt-share-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="wt-share-title">How much of your pay goes to food</h2>
              <p class="card-sub" id="wt-share-sub"></p>
            </div>
            <div class="wt-controls">
              ${segmentedHtml("unit", "Show", [
                { value: "share", label: "Share of income" },
                { value: "minutes", label: "Minutes of an 8-hour day" },
              ], state.shareUnit)}
            </div>
          </div>
          <p class="chart-legend wt-legend" id="wt-share-legend"></p>
          <div class="sg-chart" style="--sg-h:400px"><canvas id="wt-share-canvas" role="img" aria-label="Share of after-tax income spent on groceries and eating out, by year"></canvas></div>
          ${sourceHtml(
            [ERS],
            first + " to " + last,
            "Up to " + (SWITCH_YEAR - 1) + " from the USDA's earlier estimates, from " + SWITCH_YEAR + " its current series (updated June 2026); the two differ a little where they overlap. " +
              "Minutes of an 8-hour day = the share × 480 minutes, as if all after-tax income came from that day's work."
          )}
        </section>
        <section class="card sg-card" aria-labelledby="wt-away-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="wt-away-title">Eating out took over half of the food budget</h2>
              <p class="card-sub">Eating out (restaurants, takeaway, canteens) as a share of all money spent on food.</p>
            </div>
          </div>
          <div class="sg-chart" style="--sg-h:300px"><canvas id="wt-away-canvas" role="img" aria-label="Eating out as a share of all food spending, by year"></canvas></div>
          ${sourceHtml([ERS], first + " to " + last, "Same two series as above.")}
        </section>
      </div>`;
  }

  function drawShare(animate) {
    const p = palette();
    const rows = shareRows();
    const mins = state.shareUnit === "minutes";
    const conv = (v) => (mins ? dayMinutes(v) : v);
    const fmt = (v) => (mins ? num(v) + " min" : num(v, 1) + "%");
    $("share-sub").textContent = mins
      ? "Minutes of an 8-hour workday that pay for food, stacked: groceries at the bottom, eating out on top."
      : "Share of disposable (after-tax) personal income spent on food, stacked: groceries at the bottom, eating out on top.";
    const home = p.series[0];
    const away = p.series[1];
    $("share-legend").innerHTML =
      '<span><i class="wt-swatch" style="background:' + home + '"></i>Groceries</span><span><i class="wt-swatch" style="background:' + away + '"></i>Eating out</span>';
    const datasets = [
      {
        label: "Groceries",
        data: rows.map((r) => ({ x: r[0], y: conv(r[1]) })),
        borderColor: home,
        backgroundColor: alpha(home, 0.55),
        fill: "origin",
        wtNoEnd: true,
      },
      {
        label: "Eating out",
        data: rows.map((r) => ({ x: r[0], y: conv(r[2]), total: conv(r[3]) })),
        borderColor: away,
        backgroundColor: alpha(away, 0.35),
        fill: "-1",
        wtNoEnd: true,
      },
    ].map((ds) => ({ ...ds, borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 3, tension: 0 }));
    const old = charts.get("share");
    if (old) old.destroy();
    charts.set(
      "share",
      newChart($("share-canvas"), {
        type: "line",
        data: { datasets },
        options: yearOptions({
          animate,
          stacked: true,
          padRight: 16,
          xMin: rows[0][0],
          xMax: rows[rows.length - 1][0],
          xStep: 10,
          yFormat: (v) => (mins ? num(v) + " min" : num(v) + "%"),
          title: (x) => String(x),
          label: (item) => " " + item.dataset.label + ": " + fmt(item.raw.y),
          footer: (items) => {
            const r = rows.find((q) => q[0] === items[0].raw.x);
            return r ? "All food: " + fmt(conv(r[3])) + (mins ? "" : " (1 dollar in " + oneIn(r[1]) + " on groceries)") : "";
          },
          marks: [{ x: SWITCH_YEAR, label: "New USDA method", side: "right" }],
        }),
      })
    );
  }

  function drawAway(animate) {
    const p = palette();
    const rows = shareRows();
    const c = p.series[1];
    charts.set(
      "away",
      newChart($("away-canvas"), {
        type: "line",
        data: {
          datasets: [
            {
              label: "Eating out",
              data: rows.map((r) => ({ x: r[0], y: (r[2] / r[3]) * 100 })),
              borderColor: c,
              backgroundColor: c,
              borderWidth: 2.25,
              pointRadius: 0,
              pointHoverRadius: 4,
              tension: 0,
            },
          ],
        },
        options: yearOptions({
          animate,
          xMin: rows[0][0],
          xMax: rows[rows.length - 1][0],
          xStep: 10,
          yMax: 60,
          yFormat: (v) => num(v) + "%",
          title: (x) => String(x),
          label: (item) => " Eating out: " + num(item.raw.y, 1) + "% of food spending",
          endFormat: (pt) => num(pt.y, 0) + "%",
          marks: [{ x: SWITCH_YEAR, y: 50, label: "New USDA method", side: "left" }],
        }),
      })
    );
  }

  function wireSharePage() {
    $("unit").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || b.dataset.value === state.shareUnit) return;
      state.shareUnit = b.dataset.value;
      $("unit").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      drawShare(!Dash.motion.reduced());
    });
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = new Map();
  const state = { from: 1980, to: null, picks: ["bananas", "coffee", "eggs", "groundChuck", "bread"], shareUnit: "share" };
  const $ = (id) => root.querySelector("#wt-" + id);

  function destroyAll() {
    charts.forEach((c) => c && c.destroy());
    charts.clear();
  }

  function render(container, topicId) {
    root = container;
    if (state.to == null) state.to = lastYear();
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = topicId + "|" + mode;
    if (key === lastKey && charts.size) return; // nothing changed
    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && key.split("|")[0] !== lastKey.split("|")[0];
    lastKey = key;
    destroyAll();

    if (topicId === "worktime-share") {
      root.innerHTML = sharePageHtml();
      wireSharePage();
      drawShare(animate);
      drawAway(animate);
      return;
    }
    root.innerHTML = itemsPageHtml();
    wireItemsPage();
    drawCompare();
    drawPicks();
    drawTrend(animate);
  }

  Dash.worktime = {
    // Draws the page for `topicId` (one of the Work time tabs) into `container`.
    render,
  };
})();
