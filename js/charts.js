/*
 * charts.js — draws the two charts with Chart.js (https://www.chartjs.org).
 *   Dash.drawLineChart: one line per country, over time.
 *   Dash.drawBarChart:  countries ranked for one year.
 */
window.Dash = window.Dash || {};

(function () {
  let lineChart = null;
  let barChart = null;

  // Reads a colour token from css/style.css, so charts follow light/dark mode.
  Dash.cssColor = function (name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  };

  function theme() {
    return {
      text: Dash.cssColor("--text"),
      textSecondary: Dash.cssColor("--text-secondary"),
      grid: Dash.cssColor("--grid"),
      surface: Dash.cssColor("--surface"),
      border: Dash.cssColor("--border"),
    };
  }

  function baseFont() {
    return { family: getComputedStyle(document.body).fontFamily, size: 12 };
  }

  function tooltipStyle(t) {
    return {
      backgroundColor: t.surface,
      titleColor: t.text,
      bodyColor: t.text,
      borderColor: t.border,
      borderWidth: 1,
      padding: 10,
      boxPadding: 4,
      usePointStyle: true,
    };
  }

  // Draws a thin vertical line where the mouse is, on the line chart.
  const crosshair = {
    id: "crosshair",
    afterDatasetsDraw(chart) {
      const active = chart.tooltip && chart.tooltip.getActiveElements();
      if (!active || !active.length) return;
      const x = active[0].element.x;
      const { top, bottom } = chart.chartArea;
      const ctx = chart.ctx;
      ctx.save();
      ctx.strokeStyle = theme().textSecondary;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.restore();
    },
  };

  // Writes each country's name at the end of its line (only when there are few lines).
  const endLabels = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, opts) {
      if (!opts.enabled) return;
      const ctx = chart.ctx;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden || !meta.data.length) return;
        const last = meta.data[meta.data.length - 1];
        labels.push({ text: ds.label, x: last.x + 8, y: last.y });
      });
      // Nudge labels apart so they don't overlap.
      labels.sort((a, b) => a.y - b.y);
      const gap = 15;
      for (let i = 1; i < labels.length; i++) {
        if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
      }
      ctx.save();
      ctx.font = "600 12px " + baseFont().family;
      ctx.fillStyle = theme().text;
      ctx.textBaseline = "middle";
      labels.forEach((l) => ctx.fillText(l.text, l.x, l.y));
      ctx.restore();
    },
  };

  // Writes the value at the end of each bar.
  const barValues = {
    id: "barValues",
    afterDatasetsDraw(chart, args, opts) {
      const ctx = chart.ctx;
      const meta = chart.getDatasetMeta(0);
      const values = chart.data.datasets[0].data;
      ctx.save();
      ctx.font = "12px " + baseFont().family;
      ctx.fillStyle = theme().text;
      ctx.textBaseline = "middle";
      meta.data.forEach((bar, i) => {
        const v = values[i];
        const text = Dash.formatValue(v, opts.format);
        // Negative bars point left, so their label goes just right of zero instead.
        ctx.textAlign = "left";
        ctx.fillText(text, Math.max(bar.x, bar.base) + 6, bar.y);
      });
      ctx.restore();
    },
  };

  /*
   * series: [{ name, color, points: [{ year, value }] }]
   */
  Dash.drawLineChart = function (canvas, series, format) {
    const t = theme();
    const showEndLabels = series.length > 0 && series.length <= 4;
    const years = series.flatMap((s) => s.points.map((p) => p.year));
    if (lineChart) lineChart.destroy();

    lineChart = new Chart(canvas, {
      type: "line",
      data: {
        datasets: series.map((s) => ({
          label: s.name,
          data: s.points.map((p) => ({ x: p.year, y: p.value })),
          borderColor: s.color,
          backgroundColor: s.color,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBorderWidth: 2,
          pointHoverBorderColor: t.surface,
          tension: 0,
        })),
      },
      options: {
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { right: showEndLabels ? 100 : 8, top: 6 } },
        // Hovering anywhere picks the nearest year and shows every country for it.
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: years.length ? Math.min(...years) : undefined,
            max: years.length ? Math.max(...years) : undefined,
            grid: { display: false },
            border: { color: t.border },
            ticks: { color: t.textSecondary, font: baseFont(), callback: (v) => String(v), maxTicksLimit: 8, precision: 0 },
          },
          y: {
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.textSecondary, font: baseFont(), callback: (v) => Dash.formatValue(v, format), maxTicksLimit: 6 },
          },
        },
        plugins: {
          legend: { display: false },
          endLabels: { enabled: showEndLabels },
          tooltip: Object.assign(tooltipStyle(t), {
            itemSort: (a, b) => b.parsed.y - a.parsed.y,
            callbacks: {
              title: (items) => (items.length ? String(items[0].parsed.x) : ""),
              label: (item) => " " + item.dataset.label + ": " + Dash.formatValue(item.parsed.y, format, "long"),
            },
          }),
        },
      },
      plugins: [crosshair, endLabels],
    });
  };

  /*
   * rows: [{ name, color, value }] already sorted from highest to lowest.
   */
  Dash.drawBarChart = function (canvas, rows, format) {
    const t = theme();
    if (barChart) barChart.destroy();

    // Give each bar the same height, however many countries there are.
    canvas.parentElement.style.height = Math.max(120, rows.length * 38 + 30) + "px";

    barChart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [
          {
            data: rows.map((r) => r.value),
            backgroundColor: rows.map((r) => r.color),
            borderRadius: 4,
            borderSkipped: "start",
            barThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: "y",
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { right: 64 } },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.textSecondary, font: baseFont(), callback: (v) => Dash.formatValue(v, format), maxTicksLimit: 5 },
          },
          y: {
            grid: { display: false },
            border: { color: t.border },
            ticks: { color: t.text, font: baseFont() },
          },
        },
        plugins: {
          legend: { display: false },
          barValues: { format },
          tooltip: Object.assign(tooltipStyle(t), {
            callbacks: {
              label: (item) => " " + Dash.formatValue(item.parsed.x, format, "long"),
            },
          }),
        },
      },
      plugins: [barValues],
    });
  };
})();
