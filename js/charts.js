/*
 * charts.js — draws the line chart with Chart.js (https://www.chartjs.org).
 *   Dash.drawLineChart: one line per country, over time. Each canvas keeps its
 *     own chart, so "Two charts" can show two line charts on top of each other.
 *   Dash.hoverLineChart: shows the tooltip for one year on a line chart (used to
 *     keep the two charts of "Two charts" in step).
 *   Measuring: hold the mouse button down on a line chart and drag left or
 *     right. The years in between are shaded, and a small box at the cursor
 *     shows how much each country went up or down between the two years.
 * The other chart types (bubbles, trails, dumbbell, ranks) are in js/compare.js.
 *
 * The chart is made once and then updated, so when you switch metric, years
 * or countries every line glides from its old shape to the new one instead
 * of being redrawn from scratch.
 * What it shows (countries, years, average line, log scale…) is chosen in the
 * chart settings panel, built in js/app.js.
 */
window.Dash = window.Dash || {};

(function () {
  // One chart per canvas id: { chart, datasetsByCode }.
  // datasetsByCode keeps one dataset object per country between updates. Chart.js
  // matches old and new lines by these objects, so Denmark's line morphs into Denmark's line.
  const instances = {};

  // Reads a colour token from css/style.css, so charts follow light/dark mode.
  // "#2447D8" -> "rgba(36, 71, 216, 0.15)" (other colours are returned as they are).
  // Any CSS colour (hex, rgb, color-mix…) made see-through. The colour is
  // painted on a 1×1 canvas and read back, so every colour format works.
  const rgbCache = {};
  let probe = null;
  function withAlpha(color, alpha) {
    if (!color) return color;
    if (!rgbCache[color]) {
      probe = probe || document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = color;
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      rgbCache[color] = d[0] + ", " + d[1] + ", " + d[2];
    }
    return "rgba(" + rgbCache[color] + ", " + alpha + ")";
  }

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

  // The palette's font for numbers (used for the axis labels).
  function numberFont() {
    const styles = getComputedStyle(document.documentElement);
    // --font-axis (if the palette has one) is for axis labels; else the numbers font.
    const family = styles.getPropertyValue("--font-axis").trim() || styles.getPropertyValue("--font-number").trim();
    return { family: family || baseFont().family, size: 12 };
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

  // Shared with js/compare.js, so every chart type looks the same.
  Dash.chartTheme = theme;
  Dash.chartFont = baseFont;
  Dash.withAlpha = withAlpha;
  Dash.chartNumberFont = numberFont;
  Dash.chartTooltipStyle = tooltipStyle;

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
  const LABEL_FONT = () => "600 12px " + baseFont().family;

  function fit(ctx, text, width) {
    if (ctx.measureText(text).width <= width) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(cut + "…").width > width) cut = cut.slice(0, -1);
    return cut.trimEnd() + "…";
  }

  const endLabels = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, opts) {
      if (!opts.enabled) return;
      const ctx = chart.ctx;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) return;
        // Background lines get no name, unless the pointer is on them.
        const hl = chart.$highlight;
        if (ds.$noLabel && hl !== i) return;
        // The last point that has a number and sits inside the chart.
        const right = chart.chartArea.right + 1;
        let last = null;
        for (let j = meta.data.length - 1; j >= 0; j--) {
          const el = meta.data[j];
          if (!el.skip && Number.isFinite(el.y) && el.x <= right) {
            last = el;
            break;
          }
        }
        if (!last) return;
        labels.push({ text: ds.label, x: last.x + 8, y: last.y, faded: hl != null && hl !== i, strong: hl === i });
      });
      // Nudge labels apart so they don't overlap.
      labels.sort((a, b) => a.y - b.y);
      const gap = 15;
      for (let i = 1; i < labels.length; i++) {
        if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
      }
      // If that pushed the lowest names below the chart, move them back up.
      const bottom = chart.chartArea.bottom - 6;
      for (let i = labels.length - 1; i >= 0; i--) {
        const limit = i === labels.length - 1 ? bottom : labels[i + 1].y - gap;
        if (labels[i].y > limit) labels[i].y = limit;
      }
      ctx.save();
      ctx.font = LABEL_FONT();
      ctx.fillStyle = theme().text;
      ctx.textBaseline = "middle";
      // A name too long for the space left is shortened with "…".
      labels.forEach((l) => {
        // While one line is highlighted, the other names fade too.
        ctx.globalAlpha = l.faded ? 0.3 : 1;
        ctx.fillText(fit(ctx, l.text, chart.width - l.x - 2), l.x, l.y);
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    },
  };

  /*
   * view.highlight: after each pointer move, the line nearest the pointer is
   * highlighted (chart.$highlight; the colours are in the dataset's segment
   * styles) and drawn on top; leaving the chart clears it.
   */
  const highlightLine = {
    id: "highlightLine",
    afterEvent(chart, args, opts) {
      if (!opts || !opts.enabled || args.replay) return;
      const e = args.event;
      if (e.type !== "mousemove" && e.type !== "mouseout") return;
      const active = e.type === "mouseout" || !args.inChartArea ? [] : chart.getActiveElements();
      const hl = active.length ? active[0].datasetIndex : null;
      if (hl === chart.$highlight) return;
      chart.$highlight = hl;
      chart.data.datasets.forEach((d, i) => (d.order = i === hl ? -1 : d.$noLabel ? 10 : 0));
      chart.update("none");
    },
  };

  // Distance from the pointer to a line's drawn segments, for every line; the
  // closest wins. Many background lines overlap the chosen ones, so a chosen
  // (coloured) line wins whenever it is within a few pixels of the closest.
  function nearestLine(chart, px, py) {
    const PREFER = 6;
    let best = null;
    let bestD = Infinity;
    let bestMain = null;
    let bestMainD = Infinity;
    chart.data.datasets.forEach((ds, i) => {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden || !chart.isDatasetVisible(i)) return;
      let d = Infinity;
      let prev = null;
      meta.data.forEach((el) => {
        if (el.skip) return; // gaps are bridged (spanGaps), so measure across them too
        d = Math.min(d, prev ? segDist(px, py, prev.x, prev.y, el.x, el.y) : Math.hypot(px - el.x, py - el.y));
        prev = el;
      });
      if (d < bestD) { bestD = d; best = i; }
      if (!ds.$noLabel && d < bestMainD) { bestMainD = d; bestMain = i; }
    });
    if (bestD > 24) return null; // too far from every line
    return bestMain != null && bestMainD <= bestD + PREFER ? bestMain : best;
  }

  // As an interaction mode, so the tooltip and the highlight always agree:
  // the point of the chosen line nearest the pointer's x.
  if (window.Chart && !Chart.Interaction.modes.line) {
    Chart.Interaction.modes.line = (chart, e) => {
      const pos = Chart.helpers.getRelativePosition(e, chart);
      const i = nearestLine(chart, pos.x, pos.y);
      if (i == null) return [];
      const meta = chart.getDatasetMeta(i);
      let index = -1;
      meta.data.forEach((el, j) => {
        if (!el.skip && (index < 0 || Math.abs(el.x - pos.x) < Math.abs(meta.data[index].x - pos.x))) index = j;
      });
      return index < 0 ? [] : [{ element: meta.data[index], datasetIndex: i, index }];
    };
  }

  function segDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // A thin vertical line at the focus year, with the year written at the top.
  const focusYear = {
    id: "focusYear",
    beforeDatasetsDraw(chart, args, opts) {
      if (!opts || opts.year == null) return;
      const x = chart.scales.x.getPixelForValue(opts.year);
      const { left, right, top, bottom } = chart.chartArea;
      if (x < left - 1 || x > right + 1) return;
      const t = theme();
      const ctx = chart.ctx;
      ctx.save();
      // A "strong" line is dark, like an axis (e.g. year 0 on the GDP milestones page).
      ctx.strokeStyle = opts.strong ? t.text : t.border;
      ctx.lineWidth = opts.strong ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.font = "600 11px " + baseFont().family;
      ctx.fillStyle = opts.strong ? t.text : t.textSecondary;
      ctx.textAlign = x > right - 20 ? "right" : x < left + 20 ? "left" : "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(opts.label || String(opts.year), x, top - 4);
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
   * Smooth or straight lines, with a glide between the two.
   * Chart.js draws each line as smooth curves of the "monotone" kind: a curve
   * never bulges above or below the real numbers, so it can't invent a high
   * or a low that isn't in the data. This plugin then pulls each curve towards
   * a straight line by `curve.amount` (1 = fully smooth, 0 = straight). Changing
   * the setting slides the amount from one to the other, so the lines bend or
   * straighten in front of you.
   * (It uses two internal Chart.js fields, _pointsUpdated and _path, from the
   * copy in lib/, version 4.4.1.)
   */
  const curve = { amount: 1, target: 1, frame: 0 };

  const smoothLines = {
    id: "smoothLines",
    beforeDatasetDraw(chart, args) {
      const line = args.meta.dataset;
      if (!line || !line.points || !line.points.length) return;
      // Work out the fully smooth curve fresh...
      line._pointsUpdated = false;
      line._path = undefined;
      line.updateControlPoints(chart.chartArea, args.meta.iScale.axis);
      if (curve.amount >= 1) return;
      // ...then flatten it: each curve handle moves towards its own point.
      const k = curve.amount;
      line.points.forEach((p) => {
        if (p.cp1x === undefined) return;
        p.cp1x = p.x + (p.cp1x - p.x) * k;
        p.cp1y = p.y + (p.cp1y - p.y) * k;
        p.cp2x = p.x + (p.cp2x - p.x) * k;
        p.cp2y = p.y + (p.cp2y - p.y) * k;
      });
    },
  };

  function setCurve(target, animate) {
    if (target === curve.target) return;
    curve.target = target;
    cancelAnimationFrame(curve.frame);
    curve.frame = 0;
    if (!animate) {
      curve.amount = target;
      return;
    }
    const from = curve.amount;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / Dash.motion.DURATION);
      curve.amount = from + (target - from) * (1 - Math.pow(1 - t, 4)); // ease-out, like the other changes
      Object.values(instances).forEach((inst) => inst.chart && inst.chart.draw());
      curve.frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    curve.frame = requestAnimationFrame(step);
  }

  /*
   * Measuring a change: press on the chart, drag to another year, let go.
   * While the button is held, the span between the two years is shaded, each
   * line gets a dot at both ends, and a box next to the cursor lists every
   * country's change from the first year to the second. Letting go clears it.
   * On a touch screen, a sideways drag does the same (up and down still scrolls).
   */
  const measure = {
    id: "measure",
    // While measuring, the normal hover tooltip stays out of the way.
    beforeEvent(chart) {
      if (chart.$measure && chart.$measure.active) return false;
    },
    beforeTooltipDraw(chart) {
      if (chart.$measure && chart.$measure.active) return false;
    },
    beforeDatasetsDraw(chart) {
      const m = chart.$measure;
      if (!m || !m.active || m.from === m.to) return;
      const x = chart.scales.x;
      const { left, right, top, bottom } = chart.chartArea;
      const a = Math.max(left, Math.min(right, x.getPixelForValue(Math.min(m.from, m.to))));
      const b = Math.max(left, Math.min(right, x.getPixelForValue(Math.max(m.from, m.to))));
      const accent = Dash.cssColor("--accent");
      const ctx = chart.ctx;
      ctx.save();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.08;
      ctx.fillRect(a, top, b - a, bottom - top);
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      [a, b].forEach((px) => {
        ctx.moveTo(Math.round(px) + 0.5, top);
        ctx.lineTo(Math.round(px) + 0.5, bottom);
      });
      ctx.stroke();
      ctx.restore();
    },
    afterDatasetsDraw(chart) {
      const m = chart.$measure;
      if (!m || !m.active || m.from === m.to) return;
      const surface = theme().surface;
      const ctx = chart.ctx;
      ctx.save();
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) return;
        [m.from, m.to].forEach((year) => {
          const j = ds.data.findIndex((p) => p.x === year);
          const el = j >= 0 ? meta.data[j] : null;
          if (!el || el.skip || !Number.isFinite(ds.data[j].y)) return;
          ctx.beginPath();
          ctx.arc(el.x, el.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = ds.borderColor;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = surface;
          ctx.stroke();
        });
      });
      ctx.restore();
    },
  };

  // The nearest year with points to an x position on the canvas.
  function yearAt(chart, px) {
    const scale = chart.scales.x;
    const year = Math.round(scale.getValueForPixel(px));
    return Math.max(Math.ceil(scale.min), Math.min(Math.floor(scale.max), year));
  }

  function valueIn(ds, year) {
    const p = ds.data.find((d) => d.x === year);
    return p && Number.isFinite(p.y) ? p.y : null;
  }

  function fillMeasureBox(inst) {
    const chart = inst.chart;
    const m = chart.$measure;
    const box = inst.box;
    const from = Math.min(m.from, m.to);
    const to = Math.max(m.from, m.to);
    const rows = chart.data.datasets
      .map((ds) => ({ ds, change: Dash.formatChange(valueIn(ds, from), valueIn(ds, to), inst.format) }))
      .sort((a, b) => (b.change ? b.change.amount : -Infinity) - (a.change ? a.change.amount : -Infinity));
    box.innerHTML = "";
    const title = document.createElement("p");
    title.className = "measure-title";
    title.textContent = inst.xText ? inst.xText(from, "tick") + " → " + inst.xText(to, "tick") : from + " → " + to;
    box.append(title);
    const list = document.createElement("ul");
    rows.forEach(({ ds, change }) => {
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "swatch";
      dot.setAttribute("aria-hidden", "true");
      dot.style.background = ds.borderColor;
      const name = document.createElement("span");
      name.className = "measure-name";
      name.textContent = ds.label;
      const value = document.createElement("span");
      value.className = "measure-value";
      if (change) {
        value.classList.add("is-" + change.direction);
        const sign = change.direction === "up" ? "+" : change.direction === "down" ? "−" : "";
        value.textContent = sign + change.text;
        value.setAttribute("aria-label", (change.direction === "up" ? "up " : change.direction === "down" ? "down " : "unchanged ") + change.text);
      } else {
        value.textContent = "–";
        value.title = "No number for one of the years";
      }
      li.append(dot, name, value);
      list.append(li);
    });
    box.append(list);
  }

  // Puts the box beside the cursor, flipping to the other side near an edge.
  function placeMeasureBox(inst, px, py) {
    const box = inst.box;
    const wrap = box.parentElement;
    const gap = 14;
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    let x = px + gap;
    if (x + w > wrap.clientWidth) x = px - gap - w;
    x = Math.max(0, Math.min(wrap.clientWidth - w, x));
    let y = py - h - gap;
    if (y < 0) y = py + gap;
    y = Math.max(0, Math.min(Math.max(0, wrap.clientHeight - h), y));
    box.style.transform = "translate(" + Math.round(x) + "px, " + Math.round(y) + "px)";
  }

  function setUpMeasuring(canvas, inst) {
    const box = document.createElement("div");
    box.className = "measure-box";
    box.setAttribute("role", "status");
    box.hidden = true;
    canvas.parentElement.append(box);
    inst.box = box;
    let pointer = null;

    const inside = (chart, x, y) => {
      const a = chart.chartArea;
      return x >= a.left && x <= a.right && y >= a.top && y <= a.bottom;
    };
    const stop = () => {
      const chart = inst.chart;
      pointer = null;
      box.hidden = true;
      canvas.classList.remove("is-measuring");
      if (chart && chart.$measure) {
        chart.$measure.active = false;
        chart.draw();
      }
    };

    canvas.addEventListener("pointerdown", (e) => {
      const chart = inst.chart;
      if (!chart || pointer !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
      if (!inside(chart, e.offsetX, e.offsetY)) return;
      const year = yearAt(chart, e.offsetX);
      chart.$measure = { active: true, from: year, to: year };
      pointer = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // Capture isn't essential: the drag still works while over the chart.
      }
      // Hide the hover tooltip and line while measuring.
      chart.setActiveElements([]);
      chart.tooltip.setActiveElements([], { x: 0, y: 0 });
      canvas.classList.add("is-measuring");
      chart.draw();
      if (e.pointerType === "mouse") e.preventDefault(); // no text selection while dragging
    });

    canvas.addEventListener("pointermove", (e) => {
      const chart = inst.chart;
      if (pointer !== e.pointerId || !chart || !chart.$measure) return;
      const year = yearAt(chart, e.offsetX);
      const m = chart.$measure;
      if (year !== m.to) {
        m.to = year;
        chart.draw();
        if (m.from !== m.to) fillMeasureBox(inst);
      }
      box.hidden = m.from === m.to;
      if (!box.hidden) placeMeasureBox(inst, e.offsetX, e.offsetY);
    });

    ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
      canvas.addEventListener(type, (e) => {
        if (pointer === e.pointerId) stop();
      }),
    );
    window.addEventListener("blur", () => pointer !== null && stop());
  }

  /*
   * series:  [{ code, name, color, data: [{ x: year, y: value or null }] }]
   *          Every country gets one point per year from the same first year,
   *          so point number 5 is always the same year and can glide to its new value.
   *          A series with dashed: true is drawn as a dashed grey line (the average).
   * view:    { min, max } the years to show. Points outside are still there,
   *          just off the edge, so changing "since" slides the lines sideways.
   *          Also the chart settings: { focusYear, dots, labels, log, zero,
   *          smooth (true for curves), lineWidth (in pixels) }.
   *          view.onHover(year or null) is called when the mouse moves over a year.
   *          view.xText(x) (optional) writes the x axis numbers and the tooltip
   *          title, for charts whose x is not a calendar year (e.g. "Year 5").
   *          A point may carry its calendar year ({ x, y, year }) and a note
   *          (e.g. "1.20 births"); the tooltip then adds them after the value.
   *          view.focusLabel and view.focusStrong: the focus line's text, and
   *          a dark line instead of a light one.
   *          view.greyBefore (an x value): every line is grey up to it, and in
   *          its own colour after it.
   *          view.highlight: pointing at a line highlights it (all of it, grey
   *          part too) and fades the others; the tooltip shows just that line.
   *          A series with context: true is a thin faint background line with
   *          no name at its end (until it's highlighted).
   * options: { instant: true } to skip the animation (used when changing topic).
   */
  // Room on the right for the names at the line ends: as wide as the longest
  // name, but never more than a third of the chart.
  function labelRoom(canvas, series) {
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.font = LABEL_FONT();
    const widest = Math.max(0, ...series.map((s) => ctx.measureText(s.name).width));
    ctx.restore();
    return Math.round(Math.max(60, Math.min(widest + 14, canvas.clientWidth / 3)));
  }

  Dash.drawLineChart = function (canvas, series, format, reference, view, options) {
    const inst = instances[canvas.id] || (instances[canvas.id] = { chart: null, datasetsByCode: {} });
    const datasetsByCode = inst.datasetsByCode;
    inst.format = format; // the measuring box writes changes in the chart's own units
    inst.xText = view.xText || null;
    const t = theme();
    const showEndLabels = series.length > 0 && Boolean(view.labels);
    const animate = !(options && options.instant) && !Dash.motion.reduced();
    setCurve(view.smooth === false ? 0 : 1, animate && Boolean(inst.chart));

    const datasets = series.map((s) => {
      let ds = datasetsByCode[s.code];
      if (!ds) {
        ds = datasetsByCode[s.code] = {
          borderWidth: 2,
          borderJoinStyle: "round",
          borderCapStyle: "round",
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBorderWidth: 2,
          cubicInterpolationMode: "monotone", // smooth, without overshooting (see smoothLines)
          spanGaps: true, // a missing year doesn't break the line
        };
      }
      ds.label = s.name;
      ds.data = s.data;
      ds.borderColor = s.color;
      ds.backgroundColor = s.color;
      ds.pointHoverBorderColor = t.surface;
      ds.borderDash = s.dashed ? [6, 4] : [];
      ds.$noLabel = Boolean(s.context);
      ds.order = s.context ? 10 : 0; // background lines are drawn first, under the others
      // Grey up to view.greyBefore, the line's own colour after it. With
      // view.highlight, the line under the pointer is all colour and the rest fade.
      // The "before" grey: the muted text colour, half see-through (--border-strong is
      // the text colour itself in some designs, far too strong for lines).
      const grey = view.greyBefore != null ? withAlpha(Dash.cssColor("--muted"), 0.5) : null;
      const own = s.context ? withAlpha(s.color, 0.35) : s.color;
      const strong = s.context ? Dash.cssColor("--text") : s.color;
      ds.borderColor = own;
      ds.backgroundColor = strong; // the dot under the pointer
      if (grey || view.highlight) {
        ds.segment = {
          borderColor: (c) => {
            const hl = c.chart.$highlight;
            if (view.highlight && hl != null) {
              if (c.datasetIndex === hl) return strong;
              return withAlpha(grey && !s.context && c.p1.parsed.x <= view.greyBefore ? grey : s.color, s.context ? 0.06 : 0.16);
            }
            return grey && !s.context && c.p1.parsed.x <= view.greyBefore ? grey : own;
          },
          borderWidth: (c) => (view.highlight && c.chart.$highlight === c.datasetIndex ? (view.lineWidth || 2) + 1 : undefined),
        };
      } else ds.segment = undefined;
      // Line thickness from the settings; it thickens and thins smoothly.
      const width = view.lineWidth || 2;
      ds.borderWidth = s.context ? 1 : s.dashed ? Math.max(1, width * 0.75) : width;
      // Dots on every year, if switched on. They grow and shrink smoothly.
      ds.pointRadius = view.dots ? (s.dashed ? 0 : Math.max(2.5, width)) : 0;
      return ds;
    });
    Object.keys(datasetsByCode).forEach((code) => {
      if (!series.some((s) => s.code === code)) delete datasetsByCode[code];
    });

    const chartOptions = {
      maintainAspectRatio: false,
      // Lines glide from old to new over the same time as the bars and numbers.
      animation: animate ? { duration: Dash.motion.DURATION, easing: "easeOutQuart" } : false,
      layout: { padding: { right: showEndLabels ? labelRoom(canvas, series.filter((x) => !x.context)) : 8, top: view.focusYear != null ? 20 : 6 } },
      // Hovering anywhere picks the nearest year and shows every country for it
      // (with view.highlight: the nearest line, and just that line).
      interaction: view.highlight ? { mode: "line", intersect: false } : { mode: "nearest", axis: "x", intersect: false },
      scales: {
        x: {
          type: "linear",
          min: view.min == null ? undefined : view.min,
          max: view.max == null ? undefined : view.max,
          grid: { display: false },
          border: { color: t.border },
          ticks: { color: t.textSecondary, font: numberFont(), callback: (v) => (view.xText ? view.xText(v, "tick") : String(v)), maxTicksLimit: 8, precision: 0 },
        },
        y: {
          // "Log scale" makes equal steps mean equal growth, so small countries aren't squashed flat.
          type: view.log ? "logarithmic" : "linear",
          // view.yMin / view.yMax: fixed ends (lines outside them are cut off).
          min: view.yMin == null ? undefined : view.yMin,
          max: view.yMax == null ? undefined : view.yMax,
          beginAtZero: Boolean(view.zero) && !view.log,
          // "Zoomed out" topics: some empty room above the highest line.
          grace: view.roomy && !view.log ? "15%" : 0,
          // Make sure the reference line (if any) is always inside the chart.
          suggestedMin: reference ? reference.value : undefined,
          suggestedMax: reference ? reference.value : undefined,
          grid: { color: t.grid },
          border: { display: false },
          ticks: { color: t.textSecondary, font: numberFont(), callback: (v) => Dash.formatValue(v, format), maxTicksLimit: view.yStep ? 12 : 6, stepSize: view.yStep || undefined },
          // A fixed width (when asked) lines up the years of two charts on top of each other.
          afterFit: view.yWidth ? (scale) => (scale.width = view.yWidth) : undefined,
        },
      },
      onHover:
        view.onHover
          ? (event, active, chart) => {
              const first = active[0];
              if (view.onHover) view.onHover(first ? chart.data.datasets[first.datasetIndex].data[first.index].x : null);
            }
          : undefined,
      plugins: {
        legend: { display: false },
        endLabels: { enabled: showEndLabels },
        referenceLine: reference || {},
        focusYear: { year: view.focusYear, label: view.focusLabel, strong: view.focusStrong },
        highlightLine: { enabled: Boolean(view.highlight) },
        tooltip: Object.assign(tooltipStyle(t), {
          filter: (item) => Number.isFinite(item.parsed.y),
          itemSort: (a, b) => b.parsed.y - a.parsed.y,
          callbacks: {
            title: (items) => (items.length ? (view.xText ? view.xText(items[0].parsed.x, "title") : String(items[0].parsed.x)) : ""),
            label: (item) => {
              const year = item.raw && item.raw.year;
              const note = item.raw && item.raw.note;
              return (
                " " + item.dataset.label + ": " + Dash.formatValue(item.parsed.y, format, "long") + (note ? " · " + note : "") + (year ? " (" + year + ")" : "")
              );
            },
          },
        }),
      },
    };

    if (!inst.chart) {
      inst.chart = new Chart(canvas, {
        type: "line",
        data: { datasets },
        options: chartOptions,
        plugins: [smoothLines, measure, focusYear, crosshair, referenceLine, endLabels, highlightLine],
      });
      setUpMeasuring(canvas, inst);
      return;
    }
    inst.chart.data.datasets = datasets;
    inst.chart.options = chartOptions;
    inst.chart.$highlight = null; // new lines: nothing highlighted until the pointer moves
    if (!animate) inst.chart.stop(); // a glide still running would otherwise carry on to the old place
    inst.chart.update(animate ? undefined : "none");
    const m = inst.chart.$measure;
    if (m && m.active && m.from !== m.to) fillMeasureBox(inst);
  };

  // Shows the tooltip (and the hover line) for one year, or hides it when year is null.
  Dash.hoverLineChart = function (canvasId, year) {
    const inst = instances[canvasId];
    if (!inst || !inst.chart) return;
    const chart = inst.chart;
    const active = [];
    if (year != null) {
      chart.data.datasets.forEach((ds, i) => {
        const index = ds.data.findIndex((p) => p.x === year);
        if (index >= 0 && Number.isFinite(ds.data[index].y)) active.push({ datasetIndex: i, index });
      });
    }
    const first = active.length ? chart.getDatasetMeta(active[0].datasetIndex).data[active[0].index] : null;
    chart.setActiveElements(active);
    chart.tooltip.setActiveElements(active, first ? { x: first.x, y: first.y } : { x: 0, y: 0 });
    chart.update("none");
  };
})();
