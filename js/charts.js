/*
 * charts.js — draws the line chart with Chart.js (https://www.chartjs.org).
 *   Dash.drawLineChart: one line per country, over time.
 * The ranking bars and the small trend lines in the table are plain HTML/SVG,
 * built in js/app.js.
 */
window.Dash = window.Dash || {};

(function () {
  let lineChart = null;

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

  // A dashed horizontal line with a label, e.g. "Replacement level 2.1" for fertility.
  const referenceLine = {
    id: "referenceLine",
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || opts.value == null) return;
      const y = chart.scales.y.getPixelForValue(opts.value);
      const { left, right, top, bottom } = chart.chartArea;
      if (y < top || y > bottom) return;
      const t = theme();
      const ctx = chart.ctx;
      ctx.save();
      ctx.strokeStyle = t.textSecondary;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "12px " + baseFont().family;
      ctx.fillStyle = t.textSecondary;
      ctx.textBaseline = "bottom";
      ctx.fillText(opts.label || "", left + 6, y - 4);
      ctx.restore();
    },
  };

  /*
   * series: [{ name, color, points: [{ year, value }] }]
   */
  Dash.drawLineChart = function (canvas, series, format, reference) {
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
            // Make sure the reference line (if any) is always inside the chart.
            suggestedMin: reference ? reference.value : undefined,
            suggestedMax: reference ? reference.value : undefined,
            grid: { color: t.grid },
            border: { display: false },
            ticks: { color: t.textSecondary, font: baseFont(), callback: (v) => Dash.formatValue(v, format), maxTicksLimit: 6 },
          },
        },
        plugins: {
          legend: { display: false },
          endLabels: { enabled: showEndLabels },
          referenceLine: reference || {},
          tooltip: Object.assign(tooltipStyle(t), {
            itemSort: (a, b) => b.parsed.y - a.parsed.y,
            callbacks: {
              title: (items) => (items.length ? String(items[0].parsed.x) : ""),
              label: (item) => " " + item.dataset.label + ": " + Dash.formatValue(item.parsed.y, format, "long"),
            },
          }),
        },
      },
      plugins: [crosshair, referenceLine, endLabels],
    });
  };
})();
