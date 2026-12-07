/*
 * baumol.js — the "Baumol's cost disease" pages: why services keep getting
 * more expensive while factory-made goods get cheaper.
 *
 * Erik asked for this in December 2026. The pages are tabs of the
 * "Baumol's cost disease" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Goods vs services   how the prices of 23 goods and services changed since
 *                       2000, 2010 or 2019, in dollars or in hours of work
 *   Why it happens      output per hour, prices and pay in 33 industries, and
 *                       services against goods since 1957
 *   Feels vs facts      how people feel about prices (University of Michigan
 *                       surveys) next to what an hour of pay buys
 *
 * The numbers are in js/data/baumol.js (made by tools/build-baumol.js from the
 * BLS and University of Michigan files). The "Feels vs facts" tab also reads
 * the grocery prices of the Work time pages (js/data/worktime.js).
 * Everything is for the United States: the BLS is the only statistics office
 * with prices of single services and productivity of single industries this
 * far back.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.BAUMOL_DATA;
  const W = () => Dash.WORKTIME_DATA;
  const MAX_PICKS = 8;
  const FROM_YEARS = [2000, 2010, 2019];

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const dollars = (n) => "$" + num(n, 2);
  // −59% with a real minus sign; +5% with a plus.
  const change = (p) => (Math.round(p) > 0 ? "+" : Math.round(p) < 0 ? "−" : "±") + num(Math.abs(p), 0) + "%";
  // A ratio (1.5) as a change (+50%).
  const ratioChange = (r) => change((r - 1) * 100);
  const times = (r) => num(r, r < 10 ? 1 : 0) + "×";

  const lastYear = () => D().lastYear;
  const yearName = (y) => (y === lastYear() ? y + " so far" : String(y));
  const cpiAt = (code, y) => D().cpi[code].rows[y];
  const wageAt = (y) => D().wage[y];
  // Price change from `from` to the latest year, as a ratio; in hours of work
  // when `work` (the price divided by the hourly wage).
  const priceRatio = (code, from, work) => {
    const r = cpiAt(code, lastYear()) / cpiAt(code, from);
    return work ? r / (wageAt(lastYear()) / wageAt(from)) : r;
  };
  const ITEM_CODES = () => Object.keys(D().cpi).filter((c) => D().cpi[c].kind !== "total");

  function palette() {
    const t = Dash.chartTheme();
    const series = [];
    for (let i = 1; i <= 8; i++) series.push(color("--series-" + i));
    return {
      ...t,
      series,
      up: color("--up"),
      down: color("--down"),
      service: color("--series-2"),
      good: color("--series-3"),
      groups: { making: color("--series-3"), selling: color("--series-6"), serving: color("--series-2") },
    };
  }

  const GROUPS = {
    making: "Factories",
    selling: "Shops, transport, phone and media",
    serving: "Services done by people",
  };

  /* ---------- Chart.js plugins used only here ---------- */

  // The newest value (or a name) written at the end of each line.
  const endLabels = {
    id: "bmEnd",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const { ctx, chartArea: a } = chart;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        if (ds.bmNoEnd || !chart.isDatasetVisible(i)) return;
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

  // Dashed reference lines: vertical ones on a sideways bar chart ({ x }) or
  // horizontal ones on a line chart ({ y }), each with a small label.
  const refLines = {
    id: "bmRefs",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.items || !o.items.length) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      ctx.font = "500 11px " + Dash.chartFont().family;
      o.items.forEach((m, k) => {
        ctx.strokeStyle = m.color;
        ctx.fillStyle = m.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(m.dash || [5, 4]);
        ctx.beginPath();
        if (m.x != null) {
          const x = scales.x.getPixelForValue(m.x);
          if (x < a.left - 1 || x > a.right + 1) return;
          ctx.moveTo(x, a.top);
          ctx.lineTo(x, a.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          // Labels sit above the chart, one per row so they never overlap.
          ctx.textAlign = x > a.left + (a.right - a.left) * 0.7 ? "right" : "left";
          ctx.fillText(m.label, x + (ctx.textAlign === "right" ? -4 : 4), a.top - 6 - k * 14);
        } else {
          const y = scales.y.getPixelForValue(m.y);
          if (y < a.top - 1 || y > a.bottom + 1) return;
          ctx.moveTo(a.left, y);
          ctx.lineTo(a.right, y);
          ctx.stroke();
          ctx.setLineDash([]);
          if (m.label) {
            ctx.textAlign = "left";
            ctx.fillText(m.label, a.left + 4, y - 5);
          }
        }
      });
      ctx.restore();
    },
  };

  // The value at the end of each bar of a sideways bar chart.
  const barValues = {
    id: "bmBarValues",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      ctx.textBaseline = "middle";
      chart.data.datasets.forEach((ds, i) => {
        if (!chart.isDatasetVisible(i)) return;
        chart.getDatasetMeta(i).data.forEach((bar, k) => {
          const v = ds.data[k];
          if (v == null) return;
          const neg = v < 0;
          const label = o.format(v, k);
          ctx.fillStyle = o.color;
          ctx.textAlign = neg ? "right" : "left";
          ctx.fillText(label, bar.x + (neg ? -6 : 6), bar.y);
        });
      });
      ctx.restore();
    },
  };

  // Names next to some of the dots of a scatter chart.
  const dotNames = {
    id: "bmDotNames",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.show) return;
      const { ctx, chartArea: a } = chart;
      ctx.save();
      ctx.font = "500 11px " + Dash.chartFont().family;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = o.color;
      // A name goes right of its dot, or left when that has no room or would
      // cover a name already written; with no room either side it is left out.
      const placed = [];
      const free = (b) => b.x1 >= a.left && b.x2 <= chart.width - 2 && !placed.some((q) => b.x1 < q.x2 && b.x2 > q.x1 && b.y1 < q.y2 && b.y2 > q.y1);
      chart.data.datasets.forEach((ds, i) => {
        chart.getDatasetMeta(i).data.forEach((pt, k) => {
          const d = ds.data[k];
          if (!d || !(chart.width < 520 ? o.few : o.show).has(d.code)) return;
          const w = ctx.measureText(d.name).width;
          const box = (x) => ({ x1: x - 2, x2: x + w + 2, y1: pt.y - 7, y2: pt.y + 7 });
          const right = box(pt.x + 8);
          const left = box(pt.x - 8 - w);
          const b = free(right) ? right : free(left) ? left : null;
          if (!b) return;
          placed.push(b);
          ctx.fillText(d.name, b.x1 + 2, pt.y);
        });
      });
      ctx.restore();
    },
  };

  // Every chart here gets these plugins (each does nothing without options).
  function newChart(canvas, cfg) {
    cfg.plugins = (cfg.plugins || []).concat([refLines, endLabels, barValues, dotNames]);
    return new window.Chart(canvas, cfg);
  }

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
            const base = o.xStep || 10;
            const step = base * (base < 10 && scale.chart.width / ((scale.max - scale.min) / base) < 80 ? 2 : 1);
            const t = [];
            for (let v = Math.ceil(scale.min / step) * step; v <= scale.max; v += step) t.push({ value: v });
            scale.ticks = t;
          },
          ticks: { ...ticks, maxRotation: 0, autoSkip: false, callback: (v) => String(v) },
        },
        y: {
          type: o.log ? "logarithmic" : "linear",
          beginAtZero: !!o.zero,
          min: o.yMin,
          max: o.yMax,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          afterBuildTicks: o.yTicks
            ? (scale) => {
                scale.ticks = o.yTicks.filter((v) => v >= scale.min && v <= scale.max).map((value) => ({ value }));
              }
            : undefined,
          ticks: { ...ticks, maxTicksLimit: 7, autoSkip: !o.yTicks, callback: o.yFormat || ((v) => num(v)) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          footerColor: p.textSecondary,
          footerFont: { ...Dash.chartFont(), weight: "500" },
          filter: (item) => item.raw && item.raw.y != null,
          itemSort: (a, b) => b.raw.y - a.raw.y,
          callbacks: {
            title: (items) => (items.length ? (o.title || yearName)(items[0].raw.x) : ""),
            label: o.label,
            footer: o.footer,
          },
        },
        bmEnd: o.endFormat ? { format: o.endFormat } : null,
        bmRefs: { items: o.refs || [] },
      },
    };
  }

  // A sideways bar chart: one bar per name, the value as a change in %.
  function barOptions(o) {
    const p = palette();
    const ticks = { color: p.textSecondary, font: Dash.chartFont(), padding: 6 };
    return {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: o.animate ? { duration: 700, easing: "easeOutQuart" } : false,
      layout: { padding: { right: 56, left: 4, top: o.refs && o.refs.length ? 14 * o.refs.length + 6 : 4 } },
      scales: {
        x: {
          min: o.xMin,
          max: o.xMax,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          ticks: { ...ticks, font: Dash.chartNumberFont(), maxTicksLimit: 7, callback: (v) => change(v) },
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            ...ticks,
            autoSkip: false,
            // On a narrow chart (phones) long names go on two lines.
            callback: function (v) {
              const label = this.getLabelForValue(v);
              if (this.chart.width >= 520 || label.length <= 16) return label;
              const words = label.split(" ");
              const half = Math.ceil(words.length / 2);
              return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
            },
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          footerColor: p.textSecondary,
          callbacks: { label: o.label, footer: o.footer, title: (items) => (items.length ? items[0].label : "") },
        },
        bmBarValues: { format: (v) => change(v), color: p.text },
        bmRefs: { items: o.refs || [] },
      },
    };
  }

  /* ---------- Shared bits of the cards ---------- */

  function sourceHtml(parts, period, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span><span><b>Source:</b> ' +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  const BLS_CPI = { text: "US Bureau of Labor Statistics, Consumer Price Index (CPI-U), US city average", url: "https://www.bls.gov/cpi/data.htm" };
  const BLS_WAGE = { text: "BLS Current Employment Statistics, series CEU0500000008", url: "https://data.bls.gov/timeseries/CEU0500000008" };
  const BLS_IP = { text: "BLS Productivity by detailed industry", url: "https://www.bls.gov/productivity/tables/" };
  const UMICH = { text: "University of Michigan, Surveys of Consumers", url: "https://data.sca.isr.umich.edu/" };
  const BLS_AP = { text: "BLS Average Price Data (CPI), US city average", url: "https://www.bls.gov/cpi/factsheets/average-prices.htm" };

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="bm-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="bm-' + id + '-label" id="bm-' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (String(o.value) === String(current)) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  function kpiHtml(k) {
    return (
      '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) +
      '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>"
    );
  }

  const lineKey = (label, c, dash) =>
    '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c +
    '" stroke-width="2.5" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/></svg>" + esc(label) + "</span>";
  const dotKey = (label, c) => '<span><svg class="sg-key bm-dot-key" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" style="fill:' + c + '"/></svg>' + esc(label) + "</span>";
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";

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

  const PRICE_DASH = [6, 4];
  const PAY_DASH = [2, 3];

  /* ---------- Page 1: goods vs services ---------- */

  function pricesKpis() {
    const from = state.from;
    const to = lastYear();
    const codes = ITEM_CODES();
    const cheaper = codes.filter((c) => priceRatio(c, from, true) < 1).length;
    return [
      {
        label: "Hourly pay",
        value: ratioChange(wageAt(to) / wageAt(from)),
        meta: dollars(wageAt(from)) + " in " + from + " → " + dollars(wageAt(to)) + " in " + yearName(to) + ", before tax",
      },
      {
        label: "All prices",
        value: ratioChange(priceRatio("SA0", from)),
        meta: "the whole consumer price index, " + from + " to " + yearName(to),
      },
      {
        label: "Services vs goods",
        value: ratioChange(priceRatio("SAS", from)) + " / " + ratioChange(priceRatio("SAC", from)),
        meta: "all services against all goods, " + from + " to " + yearName(to),
      },
      {
        label: "Take less work to buy",
        value: cheaper + " of " + codes.length,
        meta: "of the things below cost fewer hours of work in " + yearName(to) + " than in " + from,
      },
    ];
  }

  function pricesPageHtml() {
    return `
      <div class="sg-page wt-page bm-page">
        <p class="metric-description sg-intro"><b>Baumol's cost disease</b> is why a haircut, a year of college or a day in hospital
        keeps getting more expensive while TVs, toys and computers get cheaper. Factories and software get far more done per hour of work every
        decade, so what they make gets cheaper. A haircut, a nurse's shift or a string quartet takes about as many hours as it always did.
        But hairdressers and nurses still need pay rises to keep up with everyone else, so the price of their work goes up.
        The economist William Baumol described it in 1965. See <a href="#topic=baumol-why" data-tab="baumol-why">Why it happens</a> for the numbers behind it,
        and <a href="#topic=baumol-feel" data-tab="baumol-feel">Feels vs facts</a> for how people feel about prices.</p>
        <div class="bm-toolbar">
          ${segmentedHtml("from", "From", FROM_YEARS.map((y) => ({ value: y, label: String(y) })), state.from)}
          ${segmentedHtml("measure", "Show", [
            { value: "price", label: "Price" },
            { value: "work", label: "Hours of work" },
          ], state.measure)}
        </div>
        <div class="kpis wt-kpis" id="bm-kpis" aria-live="polite"></div>
        <section class="card sg-card" aria-labelledby="bm-bars-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bm-bars-title"></h2>
            <p class="card-sub" id="bm-bars-sub"></p>
          </div></div>
          <p class="chart-legend wt-legend" id="bm-bars-legend"></p>
          <div class="sg-chart bm-tall" id="bm-bars-box"><canvas id="bm-bars-canvas" role="img" aria-label="Change in the price of each good and service"></canvas></div>
          ${sourceHtml(
            [BLS_CPI, BLS_WAGE],
            "yearly averages, 2000 to " + lastYear() + " (" + lastYear() + " = " + D().lastYearMonths.prices + " for prices, " + D().lastYearMonths.wage + " for pay)",
            "Price indexes allow for better quality (a 2026 TV does more than a 2000 one). Hourly pay is for production and nonsupervisory workers (about 4 in 5 private-sector employees), before tax."
          )}
        </section>
        <section class="card sg-card" aria-labelledby="bm-trend-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bm-trend-title"></h2>
            <p class="card-sub" id="bm-trend-sub"></p>
          </div></div>
          <div class="wt-picks" id="bm-picks" role="group" aria-label="Goods and services on the chart"></div>
          <p class="chart-legend wt-legend" id="bm-trend-legend"></p>
          <div class="sg-chart" style="--sg-h:420px"><canvas id="bm-trend-canvas" role="img" aria-label="Prices of the picked goods and services, by year"></canvas></div>
          ${sourceHtml([BLS_CPI, BLS_WAGE], "yearly averages, 2000 to " + yearName(lastYear()), "The scale is logarithmic: each step up doubles or more, so falls and rises of the same size look the same.")}
        </section>
      </div>`;
  }

  function barRows() {
    const work = state.measure === "work";
    return ITEM_CODES()
      .map((code) => ({ code, item: D().cpi[code], pct: (priceRatio(code, state.from, work) - 1) * 100 }))
      .sort((a, b) => b.pct - a.pct);
  }

  function drawBars(animate) {
    const p = palette();
    const work = state.measure === "work";
    const rows = barRows();
    const to = yearName(lastYear());
    $("bars-title").textContent = work ? "Hours of work to buy each one, " + state.from + " to " + to : "Price change since " + state.from;
    $("bars-sub").textContent = work
      ? "Change in how many hours of work at the average hourly wage it takes to buy each good or service. Below zero: it takes less work than in " + state.from + "."
      : "Change in the price of each good or service from " + state.from + " to " + to + ", with all prices and hourly pay for comparison.";
    const allPrices = (priceRatio("SA0", state.from, work) - 1) * 100;
    const pay = (wageAt(lastYear()) / wageAt(state.from) - 1) * 100;
    const refs = [{ x: allPrices, label: "All prices " + change(allPrices), color: p.textSecondary, dash: PRICE_DASH }];
    if (!work) refs.push({ x: pay, label: "Hourly pay " + change(pay), color: p.text, dash: PAY_DASH });
    $("bars-legend").innerHTML =
      boxKey("Services", p.service) + boxKey("Goods", p.good) + lineKey("All prices", p.textSecondary, "4 3") + (work ? "" : lineKey("Hourly pay", p.text, "1.5 3"));
    $("bars-box").style.setProperty("--sg-h", Math.max(420, rows.length * (root.clientWidth < 560 ? 32 : 26) + 70) + "px");
    const min = Math.min(0, ...rows.map((r) => r.pct));
    const max = Math.max(pay, ...rows.map((r) => r.pct));
    const data = {
      labels: rows.map((r) => r.item.name),
      datasets: [
        {
          label: work ? "Hours of work" : "Price",
          data: rows.map((r) => r.pct),
          backgroundColor: rows.map((r) => (r.item.kind === "service" ? p.service : p.good)),
          borderWidth: 0,
          barPercentage: 0.78,
          categoryPercentage: 0.9,
        },
      ],
    };
    const opts = barOptions({
      animate,
      // Room left of the lowest bar and right of the highest for their numbers
      // (more on a narrow chart, where each % is fewer pixels).
      xMin: Math.floor((min - (root.clientWidth < 560 ? 110 : 30)) / 50) * 50,
      xMax: Math.ceil((max + 30) / 50) * 50,
      refs,
      label: (item) => " " + (work ? "Hours of work: " : "Price: ") + change(item.raw) + " since " + state.from,
      footer: (items) => {
        const r = rows[items[0].dataIndex];
        return (r.item.kind === "service" ? "Service" : "Good") + " · BLS series " + r.item.series;
      },
    });
    const old = charts.get("bars");
    if (old) {
      old.data.labels = data.labels;
      old.data.datasets[0].data = data.datasets[0].data;
      old.data.datasets[0].backgroundColor = data.datasets[0].backgroundColor;
      old.options.scales.x.min = opts.scales.x.min;
      old.options.scales.x.max = opts.scales.x.max;
      old.options.layout = opts.layout;
      old.options.plugins.bmRefs = opts.plugins.bmRefs;
      old.options.plugins.tooltip.callbacks = opts.plugins.tooltip.callbacks;
      old.update();
      return;
    }
    charts.set("bars", newChart($("bars-canvas"), { type: "bar", data, options: opts }));
  }

  function drawPicks() {
    const p = palette();
    const codes = ITEM_CODES().slice().sort((a, b) => D().cpi[a].name.localeCompare(D().cpi[b].name));
    $("picks").innerHTML = codes
      .map((code) => {
        const k = state.picks.indexOf(code);
        const swatch = k >= 0 ? ' style="--pick:' + p.series[k % p.series.length] + '"' : "";
        return '<button type="button" class="wt-pick" data-id="' + code + '" aria-pressed="' + (k >= 0) + '"' + swatch + ">" + esc(D().cpi[code].name) + "</button>";
      })
      .join("");
  }

  function drawTrend(animate) {
    const p = palette();
    const work = state.measure === "work";
    const from = state.from;
    $("trend-title").textContent = work ? "Prices in hours of work over time" : "Prices over time";
    $("trend-sub").textContent =
      (work ? "Each price divided by the hourly wage, " : "Each price as an index, ") + from + " = 100. Click up to " + MAX_PICKS + " goods and services.";
    $("trend-legend").innerHTML = lineKey("All prices", p.textSecondary, "4 3") + (work ? "" : lineKey("Hourly pay", p.text, "1.5 3"));
    const index = (code, y) => {
      const v = cpiAt(code, y);
      if (v == null || cpiAt(code, from) == null) return null;
      const r = v / cpiAt(code, from);
      return (work ? r / (wageAt(y) / wageAt(from)) : r) * 100;
    };
    const years = [];
    for (let y = from; y <= lastYear(); y++) years.push(y);
    const line = (label, values, c, extra) => ({
      label,
      data: years.map((y, i) => ({ x: y, y: values[i] })),
      borderColor: c,
      backgroundColor: c,
      borderWidth: 2.25,
      pointRadius: 0,
      pointHoverRadius: 4,
      pointHitRadius: 6,
      tension: 0,
      ...extra,
    });
    const datasets = state.picks.map((code, k) => line(D().cpi[code].name, years.map((y) => index(code, y)), p.series[k % p.series.length]));
    datasets.push(line("All prices", years.map((y) => index("SA0", y)), p.textSecondary, { borderDash: PRICE_DASH, borderWidth: 1.75 }));
    if (!work) datasets.push(line("Hourly pay", years.map((y) => (wageAt(y) / wageAt(from)) * 100), p.text, { borderDash: PAY_DASH, borderWidth: 1.75 }));
    const values = datasets.flatMap((ds) => ds.data.map((d) => d.y)).filter((v) => v != null);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const opts = yearOptions({
      animate,
      log: true,
      xMin: from,
      xMax: lastYear(),
      xStep: from >= 2019 ? 1 : 5,
      yMin: Math.max(0.5, lo * 0.85),
      yMax: hi * 1.12,
      yTicks: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000],
      yFormat: (v) => num(v),
      label: (item) => " " + item.dataset.label + ": " + num(item.raw.y, item.raw.y < 10 ? 1 : 0) + " (" + change(item.raw.y - 100) + ")",
      endFormat: (pt) => num(pt.y, pt.y < 10 ? 1 : 0),
    });
    const old = charts.get("trend");
    if (old) {
      old.data.datasets = datasets;
      old.options.scales = opts.scales;
      old.options.plugins.tooltip.callbacks = opts.plugins.tooltip.callbacks;
      old.update();
      return;
    }
    charts.set("trend", newChart($("trend-canvas"), { type: "line", data: { datasets }, options: opts }));
  }

  function wirePricesPage() {
    const pick = (id, key, cast) =>
      $(id).addEventListener("click", (e) => {
        const b = e.target.closest("button[data-value]");
        if (!b) return;
        state[key] = cast(b.dataset.value);
        $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        $("kpis").innerHTML = pricesKpis().map(kpiHtml).join("");
        drawBars(false);
        drawTrend(false);
      });
    pick("from", "from", Number);
    pick("measure", "measure", String);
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

  /* ---------- Page 2: why it happens ---------- */

  const LONG_FROM = 1957;
  const byCode = (code) => D().industries.find((i) => i.code === code);
  const median = (xs) => {
    const s = xs.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };

  function whyKpis() {
    const svc = priceRatio("SASLE", LONG_FROM);
    const goods = priceRatio("SACL1E", LONG_FROM);
    const hosp = byCode("N622A__");
    const online = byCode("N454___");
    const pays = D().industries.map((i) => i.pay);
    return [
      { label: "Services since " + LONG_FROM, value: times(svc), meta: "prices of services, against " + times(goods) + " for goods (both without energy and food)" },
      { label: "Hospitals, 2000–2023", value: ratioChange(hosp.productivity), meta: "output per hour, while their prices rose " + ratioChange(hosp.price) },
      { label: "Online shops, 2000–2023", value: ratioChange(online.productivity), meta: "output per hour, while their prices rose " + ratioChange(online.price) },
      {
        label: "Pay, 2000–2023",
        value: ratioChange(median(pays)),
        meta: "typical rise in pay per hour in these " + pays.length + " industries (from " + ratioChange(Math.min(...pays)) + " to " + ratioChange(Math.max(...pays)) + ")",
      },
    ];
  }

  function whyPageHtml() {
    return `
      <div class="sg-page wt-page bm-page">
        <p class="metric-description sg-intro">How it works, in three steps. <b>1.</b> In some industries each hour of work gets more done every year:
        machines, computers and online shops do more of the work. <b>2.</b> In others it barely changes: a nurse, a teacher or a hairdresser
        still serves about as many people per hour. <b>3.</b> But pay rises in all industries alike, because people can switch jobs. So the cost
        of an hour of service work rises with pay, while the cost of goods falls. Below, each dot is one US industry, 2000 to 2023.</p>
        <div class="kpis wt-kpis">${whyKpis().map(kpiHtml).join("")}</div>
        <section class="card sg-card" aria-labelledby="bm-long-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bm-long-title">Services have got dearer than goods for 70 years</h2>
            <p class="card-sub">Prices of services and of goods in the US consumer price index, ${LONG_FROM} = 100. Energy and food left out, as they swing with oil and harvests.</p>
          </div></div>
          <p class="chart-legend wt-legend" id="bm-long-legend"></p>
          <div class="sg-chart" style="--sg-h:380px"><canvas id="bm-long-canvas" role="img" aria-label="Prices of services and goods since ${LONG_FROM}"></canvas></div>
          ${sourceHtml([BLS_CPI], LONG_FROM + " to " + yearName(lastYear()), "Series CUUR0000SASLE (services less energy services) and CUUR0000SACL1E (commodities less food and energy commodities), yearly averages.")}
        </section>
        <section class="card sg-card" aria-labelledby="bm-prod-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bm-prod-title">Output per hour of work, six industries</h2>
            <p class="card-sub">How much one hour of work produces, 2000 = 100. Online shops and computer makers raced ahead; hospitals and restaurants stood still.</p>
          </div></div>
          <p class="chart-legend wt-legend" id="bm-prod-legend"></p>
          <div class="sg-chart" style="--sg-h:380px"><canvas id="bm-prod-canvas" role="img" aria-label="Output per hour in six industries since 2000"></canvas></div>
          ${sourceHtml([BLS_IP], "2000 to 2023", "Labor productivity (real output per hour worked).")}
        </section>
        <div class="sg-charts">
          <section class="card sg-card" aria-labelledby="bm-price-title">
            <div class="card-head"><div class="card-title">
              <h2 id="bm-price-title">Where output per hour grew, prices fell</h2>
              <p class="card-sub">Each dot is an industry: change in output per hour of work (across) and in the prices it charges (up), 2000 to 2023. The dashed line is the trend.</p>
            </div></div>
            <p class="chart-legend wt-legend" id="bm-price-legend"></p>
            <div class="sg-chart" style="--sg-h:440px"><canvas id="bm-price-canvas" role="img" aria-label="Change in productivity and in prices, by industry"></canvas></div>
            ${sourceHtml([BLS_IP], "2000 to 2023", "Prices are each industry's sectoral output price deflator. Both axes are logarithmic.")}
          </section>
          <section class="card sg-card" aria-labelledby="bm-pay-title">
            <div class="card-head"><div class="card-title">
              <h2 id="bm-pay-title">…but pay rose almost everywhere alike</h2>
              <p class="card-sub">The same industries: change in output per hour (across) and in pay per hour (up), 2000 to 2023. Pay roughly doubled whether output per hour fell or grew sixfold.</p>
            </div></div>
            <p class="chart-legend wt-legend" id="bm-pay-legend"></p>
            <div class="sg-chart" style="--sg-h:440px"><canvas id="bm-pay-canvas" role="img" aria-label="Change in productivity and in pay, by industry"></canvas></div>
            ${sourceHtml([BLS_IP], "2000 to 2023", "Pay is hourly compensation (wages plus benefits), before tax and price changes. Both axes are logarithmic.")}
          </section>
        </div>

      </div>`;
  }

  function drawLong(animate) {
    const p = palette();
    const svcC = p.service;
    const goodC = p.good;
    $("long-legend").innerHTML = lineKey("Services", svcC) + lineKey("Goods", goodC);
    const years = [];
    for (let y = LONG_FROM; y <= lastYear(); y++) years.push(y);
    const ds = (label, code, c) => ({
      label,
      data: years.map((y) => ({ x: y, y: (cpiAt(code, y) / cpiAt(code, LONG_FROM)) * 100 })),
      borderColor: c,
      backgroundColor: c,
      borderWidth: 2.25,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0,
    });
    charts.set(
      "long",
      newChart($("long-canvas"), {
        type: "line",
        data: { datasets: [ds("Services", "SASLE", svcC), ds("Goods", "SACL1E", goodC)] },
        options: yearOptions({
          animate,
          zero: true,
          xMin: LONG_FROM,
          xMax: lastYear(),
          xStep: 10,
          yFormat: (v) => num(v),
          label: (item) => " " + item.dataset.label + ": " + num(item.raw.y) + " (" + times(item.raw.y / 100) + ")",
          endFormat: (pt) => times(pt.y / 100),
          padRight: 48,
        }),
      })
    );
  }

  // Which dots get their name written next to them (the rest only on hover).
  const NAMED = {
    price: new Set(["N443___", "N454___", "N5173__", "N5112__", "N334___", "N622A__", "N7225__", "N8121__", "N315___", "N331___", "N56172_"]),
    pay: new Set(["N454___", "N443___", "N5173__", "N334___", "N622A__", "N541213", "N51213_", "N315___", "N491___", "N7225__"]),
    // On a narrow chart (phones) only these.
    few: new Set(["N443___", "N454___", "N622A__", "N315___"]),
  };

  // A scatter of industries: output per hour (x) against `key` (y), both as
  // 2023 divided by 2000 on log axes.
  function drawScatter(key, yLabel, animate) {
    const id = key;
    const p = palette();
    $(id + "-legend").innerHTML = Object.keys(GROUPS).map((g) => dotKey(GROUPS[g], p.groups[g])).join("");
    const inds = D().industries;
    const datasets = Object.keys(GROUPS).map((g) => ({
      label: GROUPS[g],
      data: inds.filter((i) => i.group === g).map((i) => ({ x: i.productivity, y: i[key], code: i.code, name: i.name })),
      backgroundColor: p.groups[g],
      borderColor: p.groups[g],
      pointRadius: 5,
      pointHoverRadius: 7,
    }));
    // The trend: a straight line through the dots on the log axes.
    const xs = inds.map((i) => Math.log(i.productivity));
    const ys = inds.map((i) => Math.log(i[key]));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const slope = xs.reduce((s, x, k) => s + (x - mx) * (ys[k] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    const at = (x) => Math.exp(my + slope * (Math.log(x) - mx));
    const xMin = 0.5;
    const xMax = 10;
    datasets.push({
      label: "Trend",
      type: "line",
      data: [
        { x: xMin, y: at(xMin) },
        { x: xMax, y: at(xMax) },
      ],
      borderColor: p.textSecondary,
      borderWidth: 1.5,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHoverRadius: 0,
      pointHitRadius: 0,
      bmTrend: true,
    });
    const allY = inds.map((i) => i[key]);
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 6 };
    const logTicks = (list) => (scale) => {
      scale.ticks = list.filter((v) => v >= scale.min * 0.999 && v <= scale.max * 1.001).map((value) => ({ value }));
    };
    charts.set(
      id,
      newChart($(id + "-canvas"), {
        type: "scatter",
        data: { datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: animate ? { duration: 700, easing: "easeOutQuart" } : false,
          layout: { padding: { right: 8, top: 6 } },
          scales: {
            x: {
              type: "logarithmic",
              min: xMin,
              max: xMax,
              grid: { color: p.grid, drawTicks: false },
              border: { display: false },
              afterBuildTicks: logTicks([0.5, 1, 2, 4, 8]),
              ticks: { ...ticks, callback: (v) => ratioChange(v) },
              title: { display: true, text: "Output per hour, 2000 to 2023", color: p.textSecondary, font: Dash.chartFont() },
            },
            y: {
              type: "logarithmic",
              min: Math.min(0.8, Math.min(...allY) * 0.85),
              max: Math.max(...allY) * 1.15,
              grid: { color: p.grid, drawTicks: false },
              border: { display: false },
              afterBuildTicks: logTicks([0.2, 0.5, 1, 1.5, 2, 3, 4]),
              ticks: { ...ticks, callback: (v) => ratioChange(v) },
              title: { display: true, text: yLabel, color: p.textSecondary, font: Dash.chartFont() },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...Dash.chartTooltipStyle(p),
              filter: (item) => !item.dataset.bmTrend,
              callbacks: {
                title: (items) => (items.length ? items[0].raw.name : ""),
                label: (item) => [" Output per hour: " + ratioChange(item.raw.x), " " + yLabel.replace(/, 2000 to 2023$/, "") + ": " + ratioChange(item.raw.y)],
              },
            },
            bmDotNames: { show: NAMED[key], few: NAMED.few, color: p.text },
            bmRefs: { items: [{ y: 1, color: p.textSecondary, dash: [2, 4] }] },
          },
        },
      })
    );
  }

  const PROD_LINES = ["N454___", "N334___", "N336___", "N8121__", "N7225__", "N622A__"];

  function drawProductivity(animate) {
    const p = palette();
    const lines = PROD_LINES.map((code, k) => ({ code, name: byCode(code).name, rows: D().productivityLines[code], c: p.series[k] }));
    $("prod-legend").innerHTML = lines.map((l) => lineKey(l.name, l.c)).join("");
    charts.set(
      "prod",
      newChart($("prod-canvas"), {
        type: "line",
        data: {
          datasets: lines.map((l) => ({
            label: l.name,
            data: l.rows.map(([x, y]) => ({ x, y })),
            borderColor: l.c,
            backgroundColor: l.c,
            borderWidth: 2.25,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0,
          })),
        },
        options: yearOptions({
          animate,
          zero: true,
          xMin: 2000,
          xMax: 2023,
          xStep: 5,
          yFormat: (v) => num(v),
          label: (item) => " " + item.dataset.label + ": " + num(item.raw.y) + " (" + change(item.raw.y - 100) + ")",
          endFormat: (pt) => num(pt.y),
          refs: [{ y: 100, color: p.textSecondary, dash: [2, 4] }],
        }),
      })
    );
  }

  /* ---------- Page 3: feels vs facts ---------- */

  const BASE = 2019;

  // Hourly pay divided by all prices, BASE = 100 ("what an hour of pay buys").
  function realPay() {
    const rows = [];
    for (let y = 1980; y <= lastYear(); y++) {
      if (wageAt(y) == null || cpiAt("SA0", y) == null) continue;
      rows.push([y, (wageAt(y) / cpiAt("SA0", y) / (wageAt(BASE) / cpiAt("SA0", BASE))) * 100]);
    }
    return rows;
  }

  // Grocery items (from the Work time pages): minutes of work in BASE and now.
  function groceryRows() {
    const w = W();
    if (!w) return [];
    const to = w.lastYear;
    return w.items
      .map((item) => {
        const a = item.rows.find((r) => r[0] === BASE);
        const b = item.rows.find((r) => r[0] === to);
        return a && b ? { name: item.name, a: a[1], b: b[1], pct: (b[1] / a[1] - 1) * 100 } : null;
      })
      .filter(Boolean)
      .sort((r1, r2) => r1.pct - r2.pct);
  }

  function feelKpis() {
    const m = D().mood;
    const worse = m.worsePrices;
    const last = worse[worse.length - 1];
    const base = worse.find((r) => r[0] === BASE);
    const sent = m.sentiment;
    const sLast = sent[sent.length - 1];
    const lowest = sent.reduce((a, b) => (b[1] < a[1] ? b : a));
    const real = realPay();
    const rLast = real[real.length - 1];
    const groc = groceryRows();
    const less = groc.filter((r) => r.pct < 0).length;
    return [
      { label: "Worse off: prices", value: last[1] + "%", meta: "said they were worse off than a year before because of higher prices in " + last[0] + ", against " + base[1] + "% in " + BASE },
      {
        label: "Consumer mood",
        value: num(sLast[1], 1),
        meta: "University of Michigan sentiment index in " + sLast[0] + (lowest[0] === sLast[0] ? ", the lowest yearly reading since records here began in " + sent[0][0] : " (" + BASE + ": " + num(sent.find((r) => r[0] === BASE)[1], 1) + ")"),
      },
      { label: "What an hour of pay buys", value: change(rLast[1] - 100), meta: "hourly pay after price rises, " + BASE + " to " + yearName(rLast[0]) },
      { label: "Groceries since " + BASE, value: less + " of " + groc.length, meta: "grocery items take fewer minutes of work to buy in " + yearName(W().lastYear) + " than in " + BASE },
    ];
  }

  function feelPageHtml() {
    return `
      <div class="sg-page wt-page bm-page">
        <p class="metric-description sg-intro">Many people feel that prices are far higher than they should be, or that things were much cheaper a few years ago.
        Prices did jump: all prices rose about ${num((priceRatio("SA0", BASE) - 1) * 100)}% from ${BASE} to ${yearName(lastYear())}.
        But hourly pay rose about ${num((wageAt(lastYear()) / wageAt(BASE) - 1) * 100)}%, so an hour of work buys a little <b>more</b> than in ${BASE},
        including most groceries (see <a href="#topic=worktime" data-tab="worktime">Work time</a>). People remember the old prices and feel each rise,
        while a pay rise feels earned. And the things that rose most are the services Baumol's cost disease is about:
        hospitals, childcare, car repairs and vets (the <a href="#topic=baumol" data-tab="baumol">Goods vs services</a> tab).</p>
        <div class="kpis wt-kpis">${feelKpis().map(kpiHtml).join("")}</div>
        <div class="sg-charts">
          <section class="card sg-card" aria-labelledby="bm-blame-title">
            <div class="card-head"><div class="card-title">
              <h2 id="bm-blame-title">Blaming prices is back at its 1980 level</h2>
              <p class="card-sub">Share of US adults who say they are worse off than a year ago because prices are higher, and who say it is a bad time to buy large household goods because prices are high.</p>
            </div></div>
            <p class="chart-legend wt-legend" id="bm-blame-legend"></p>
            <div class="sg-chart" style="--sg-h:340px"><canvas id="bm-blame-canvas" role="img" aria-label="Share blaming high prices, by year"></canvas></div>
            ${sourceHtml([UMICH], "1978 to 2025, yearly", "Tables 7 and 36. People answer in their own words; about 500 to 1,000 adults a month.")}
          </section>
          <section class="card sg-card" aria-labelledby="bm-mood-title">
            <div class="card-head"><div class="card-title">
              <h2 id="bm-mood-title">The mood fell while an hour of pay bought more</h2>
              <p class="card-sub">Consumer sentiment and what an hour of pay buys (hourly pay divided by all prices), both as an index, ${BASE} = 100.</p>
            </div></div>
            <p class="chart-legend wt-legend" id="bm-mood-legend"></p>
            <div class="sg-chart" style="--sg-h:340px"><canvas id="bm-mood-canvas" role="img" aria-label="Consumer sentiment and real hourly pay, index ${BASE} = 100"></canvas></div>
            ${sourceHtml([UMICH, BLS_WAGE, BLS_CPI], "1980 to " + yearName(lastYear()) + " (sentiment to 2025)", "Pay is for production and nonsupervisory workers, before tax.")}
          </section>
        </div>
        <section class="card sg-card" aria-labelledby="bm-groc-title">
          <div class="card-head"><div class="card-title">
            <h2 id="bm-groc-title">Most groceries take less work to buy than in ${BASE}</h2>
            <p class="card-sub">Change in the minutes of work it takes to buy each grocery item at the average hourly wage, ${BASE} to ${yearName(W() ? W().lastYear : lastYear())}.</p>
          </div></div>
          <p class="chart-legend wt-legend" id="bm-groc-legend"></p>
          <div class="sg-chart bm-tall" id="bm-groc-box"><canvas id="bm-groc-canvas" role="img" aria-label="Change in minutes of work to buy each grocery item since ${BASE}"></canvas></div>
          ${sourceHtml([BLS_AP, BLS_WAGE], BASE + " to " + yearName(lastYear()) + " (" + lastYear() + " = January to October)", "The same numbers as the Work time pages.")}
        </section>
      </div>`;
  }

  function drawBlame(animate) {
    const p = palette();
    const m = D().mood;
    const a = p.series[3];
    const b = p.series[1];
    $("blame-legend").innerHTML = lineKey("Worse off because of higher prices", a) + lineKey("Bad time to buy: prices are high", b);
    const ds = (label, rows, c) => ({ label, data: rows.map(([x, y]) => ({ x, y })), borderColor: c, backgroundColor: c, borderWidth: 2.25, pointRadius: 0, pointHoverRadius: 4, tension: 0 });
    charts.set(
      "blame",
      newChart($("blame-canvas"), {
        type: "line",
        data: { datasets: [ds("Worse off: higher prices", m.worsePrices, a), ds("Bad time to buy: high prices", m.badTimePrices, b)] },
        options: yearOptions({
          animate,
          zero: true,
          xMin: 1978,
          xMax: 2025,
          xStep: 10,
          yFormat: (v) => num(v) + "%",
          title: (x) => String(x),
          label: (item) => " " + item.dataset.label + ": " + item.raw.y + "%",
          endFormat: (pt) => pt.y + "%",
          padRight: 40,
        }),
      })
    );
  }

  function drawMood(animate) {
    const p = palette();
    const m = D().mood;
    const sentC = p.series[3];
    const payC = p.series[0];
    $("mood-legend").innerHTML = lineKey("Consumer sentiment", sentC) + lineKey("What an hour of pay buys", payC);
    const sBase = m.sentiment.find((r) => r[0] === BASE)[1];
    const ds = (label, rows, c) => ({ label, data: rows.map(([x, y]) => ({ x, y })), borderColor: c, backgroundColor: c, borderWidth: 2.25, pointRadius: 0, pointHoverRadius: 4, tension: 0 });
    const sent = m.sentiment.filter((r) => r[0] >= 1980).map(([y, v]) => [y, (v / sBase) * 100]);
    charts.set(
      "mood",
      newChart($("mood-canvas"), {
        type: "line",
        data: { datasets: [ds("Consumer sentiment", sent, sentC), ds("What an hour of pay buys", realPay(), payC)] },
        options: yearOptions({
          animate,
          xMin: 1980,
          xMax: lastYear(),
          xStep: 10,
          yFormat: (v) => num(v),
          label: (item) => " " + item.dataset.label + ": " + num(item.raw.y) + " (" + change(item.raw.y - 100) + " from " + BASE + ")",
          endFormat: (pt) => num(pt.y),
          refs: [{ y: 100, color: p.textSecondary, dash: [2, 4], label: BASE + " = 100" }],
        }),
      })
    );
  }

  function drawGroceries(animate) {
    const p = palette();
    const rows = groceryRows();
    $("groc-legend").innerHTML = boxKey("Less work than in " + BASE, p.up) + boxKey("More work", p.down);
    $("groc-box").style.setProperty("--sg-h", Math.max(380, rows.length * (root.clientWidth < 560 ? 28 : 24) + 60) + "px");
    const min = Math.min(0, ...rows.map((r) => r.pct));
    const max = Math.max(0, ...rows.map((r) => r.pct));
    charts.set(
      "groc",
      newChart($("groc-canvas"), {
        type: "bar",
        data: {
          labels: rows.map((r) => r.name),
          datasets: [{ label: "Minutes of work", data: rows.map((r) => r.pct), backgroundColor: rows.map((r) => (r.pct < 0 ? p.up : p.down)), borderWidth: 0, barPercentage: 0.78, categoryPercentage: 0.9 }],
        },
        options: barOptions({
          animate,
          xMin: Math.floor((min - (root.clientWidth < 560 ? 25 : 5)) / 10) * 10,
          xMax: Math.ceil((max + 15) / 10) * 10,
          label: (item) => " Minutes of work: " + change(item.raw) + " since " + BASE,
          footer: (items) => {
            const r = rows[items[0].dataIndex];
            return num(r.a, 1) + " min in " + BASE + " → " + num(r.b, 1) + " min in " + yearName(W().lastYear);
          },
        }),
      })
    );
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = new Map();
  const state = { from: 2000, measure: "price", picks: ["SEMD01", "SEEB01", "SEEB03", "SERE01", "SEEE02", "SERA01"] };
  const $ = (id) => root.querySelector("#bm-" + id);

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

    if (topicId === "baumol-why") {
      root.innerHTML = whyPageHtml();
      drawLong(animate);
      drawScatter("price", "Prices, 2000 to 2023", animate);
      drawScatter("pay", "Pay per hour, 2000 to 2023", animate);
      drawProductivity(animate);
    } else if (topicId === "baumol-feel") {
      root.innerHTML = feelPageHtml();
      drawBlame(animate);
      drawMood(animate);
      drawGroceries(animate);
    } else {
      root.innerHTML = pricesPageHtml();
      $("kpis").innerHTML = pricesKpis().map(kpiHtml).join("");
      wirePricesPage();
      drawBars(animate);
      drawPicks();
      drawTrend(animate);
    }
    wireTabLinks();
  }

  Dash.baumol = {
    // Draws the page for `topicId` (one of the Baumol tabs) into `container`.
    render,
    // The chart add-ons, also used by the Oil and Africa pages (js/oil.js).
    plugins: [refLines, endLabels, barValues, dotNames],
  };
})();
