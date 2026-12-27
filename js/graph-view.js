/*
 * graph-view.js — the full screen graph: one standard, interactive view for
 * every graph on the site that is drawn with Chart.js.
 *
 * Erik asked for this in December 2026. A small button in the corner of each
 * graph's card opens it. It never changes the graph on the page: it makes a
 * copy of it (same numbers, colours and tooltips) and gives the copy the whole
 * screen, always with the same tools in the same places:
 *
 *   Move      drag the graph around, scroll to zoom where the pointer is
 *             (over the numbers along an edge: only that direction)
 *   Zoom box  drag a box, and the graph zooms to it
 *   Measure   drag from one point in time to another, and read every line's change
 *   Settings  the gear: which lines, which years, index = 100 or change in %,
 *             log scale, line look, gridlines, text size
 *   Overview  a strip under the graph with the whole period; drag the window in it
 *
 * Only the settings that make sense for a graph are shown, always in the same order.
 *
 * How it works, in short:
 *   src     the page's graph: its options and data, copied once when it opens
 *   S       the settings (null means "as on the page")
 *   axes.x / axes.y   one entry per scale: `home` (what the page shows), `ext` (as far as
 *           you can go) and `win` (what is on screen now; null = home). They are
 *           kept in "steps": the number itself, its logarithm on a log scale, or
 *           the row number on a scale with names, so zooming is the same sum for all.
 *   build() makes fresh Chart.js options from src + S + the windows.
 */
window.Dash = window.Dash || {};

(function () {
  const STORE = "stat-graph-view"; // the look you picked last (this browser only)
  // The settings that are remembered from graph to graph.
  const REMEMBER = ["shape", "width", "dots", "gridX", "gridY", "names", "strip", "text"];
  const TEXT = { small: 1, normal: 1.15, large: 1.45 };
  const WIDTHS = { thin: 1.5, normal: 2.25, bold: 3.5 };
  const BARS = { thin: 0.5, normal: null, wide: 0.96 };
  // The page's own plugins that this view has its own version of.
  const REPLACED = new Set(["smoothLines", "measure", "highlightLine", "crosshair", "endLabels", "bmEnd", "wtEnd", "sgEnd", "hsEnd"]);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isPlain = (o) => o && typeof o === "object" && (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  // Copies options: plain objects and lists; functions, Sets and the like stay as they are.
  function copy(o) {
    if (Array.isArray(o)) return o.map(copy);
    if (!isPlain(o)) return o;
    const out = {};
    Object.keys(o).forEach((k) => (out[k] = copy(o[k])));
    return out;
  }

  let view = null; // the open view, or null

  /* ---------- Numbers and labels ---------- */

  // A round step (1, 2 or 5 times a power of ten) giving about n steps in span.
  function niceStep(span, n) {
    const raw = span / Math.max(1, n);
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    return (f <= 1.5 ? 1 : f <= 3.5 ? 2 : f <= 7.5 ? 5 : 10) * pow;
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // 2021.5 -> "Jul 2021", 2021 -> "2021" (or "Jan 2021" with full).
  function yearText(v, full) {
    let y = Math.floor(v + 1e-6);
    let m = Math.round((v - y) * 12);
    if (m === 12) { m = 0; y += 1; }
    return m === 0 && !full ? String(y) : MONTHS[m] + " " + y;
  }

  /*
   * The page writes its axis numbers short ("$70K", "3m"). Zoomed in, that is
   * too coarse: three lines in a row would all say "3m". This rewrites the
   * digits with as many decimals as `step` needs, and keeps the rest.
   */
  function sharpen(text, v, step) {
    if (typeof text !== "string" || !v) return text;
    const m = text.match(/\d[\d,]*\.?\d*/);
    if (!m) return text;
    const shown = Number(m[0].replace(/,/g, ""));
    const abs = Math.abs(v);
    let pow = shown ? Math.round(Math.log10(abs / shown)) : 0;
    if (!shown) {
      const unit = text.slice(m.index + m[0].length).trim().charAt(0).toLowerCase();
      pow = { k: 3, m: 6, b: 9, t: 12 }[unit] || 0;
      if (abs < Math.pow(10, pow - 3)) pow = 0;
    }
    const factor = Math.pow(10, pow);
    // Only a plain short number may change: what is written has to be `v`, rounded.
    // ("−60%" for 0.4 on a "0.4 times as much" scale isn't.)
    const place = Math.pow(10, -((m[0].split(".")[1] || "").length));
    if (shown && Math.abs(abs / factor - shown) > place * 0.501) return text;
    if (Math.abs(shown * factor - abs) < step * 0.02) return text;
    const d = clamp(Math.ceil(-Math.log10(step / factor) - 1e-9), 0, 6);
    const digits = (abs / factor).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    return text.slice(0, m.index) + digits + text.slice(m.index + m[0].length);
  }

  /* ---------- The view ---------- */

  function create(canvas, opener) {
    const page = window.Chart.getChart(canvas);
    if (!page) return;
    const raw = page.config._config;
    const type = raw.type;
    const src = { options: copy(raw.options), plugins: raw.plugins || [] };
    const sideways = src.options.indexAxis === "y";
    const main = sideways ? "y" : "x"; // the direction with the years, names or rows
    const cross = sideways ? "x" : "y"; // the direction with the values
    const isBar = type === "bar";
    const isDots = type === "scatter" || type === "bubble";
    const isLine = type === "line";
    const datasets = raw.data.datasets.map((ds, i) => {
      const d = Object.assign({}, ds, { data: Array.from(ds.data) });
      d.hidden = !page.isDatasetVisible(i);
      return d;
    });
    const before = datasets.map((d) => Object.assign({}, d));
    const labels = raw.data.labels ? Array.from(raw.data.labels) : undefined;
    const pageScales = Object.keys(page.scales).map((id) => ({ id, axis: page.scales[id].axis, type: page.scales[id].type }));
    const typeOf = (axis) => (pageScales.find((s) => s.axis === axis) || {}).type;
    const mainType = typeOf(main);
    const stacked = pageScales.some((s) => src.options.scales[s.id] && src.options.scales[s.id].stacked) || Boolean(src.options.stacked);
    const xy = datasets.some((d) => d.data.some((p) => p && typeof p === "object"));
    const valueOf = (p) => (p == null ? null : typeof p === "object" ? p[cross] : p);
    const stepOf = (p, i) => (p && typeof p === "object" ? p[main] : i);
    const allMain = mainType === "category" ? [] : datasets.flatMap((d) => d.data.map((p, i) => stepOf(p, i))).filter(Number.isFinite);
    // Is the main axis years (1990, 2021.5)? Then its labels are years and months.
    const years = mainType === "linear" && allMain.length > 0 && Math.min(...allMain) > 1500 && Math.max(...allMain) < 2200;
    const wholeYears = years && allMain.every((v) => Number.isInteger(v));
    const named = datasets.filter((d) => d.label && !d.$noLabel);
    const values = datasets.flatMap((d) => d.data.map(valueOf)).filter(Number.isFinite);
    const positive = values.length > 0 && Math.min(...values) > 0;
    // The Ranks graph: two columns of places, 1 at the top. It only moves up and down.
    const isRanks = src.plugins.some((p) => p.id === "rankLabels") && Boolean((src.options.plugins.rankLabels || {}).enabled);
    const hasStrip = !isDots && !sideways && Math.max(0, ...datasets.map((d) => d.data.length)) > 3;

    /* ----- Settings ----- */

    const defaults = () => ({
      hidden: new Set(datasets.map((d, i) => (before[i].hidden ? i : -1)).filter((i) => i >= 0)),
      values: "as", // as | index | change
      base: null,
      log: null,
      zero: null,
      shape: null,
      width: null,
      dots: null,
      dotSize: "normal",
      bars: "normal",
      gridX: null,
      gridY: null,
      names: true,
      strip: true,
      text: "normal",
      scroll: isLine || isDots ? "both" : "main",
      tool: "move",
      panel: false,
    });
    const S = defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
      REMEMBER.forEach((k) => saved[k] !== undefined && (S[k] = saved[k]));
    } catch (e) { /* nothing remembered */ }
    const remember = () => {
      try {
        localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(REMEMBER.map((k) => [k, S[k]]))));
      } catch (e) { /* private window: fine */ }
    };

    /* ----- The page around the graph ----- */

    const card = canvas.closest(".card, section") || canvas.parentElement;
    const textOf = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
    const above = canvas.parentElement.previousElementSibling; // the name over each of "Two charts"
    const title = (above && above.matches(".split-label:not([hidden])") && textOf(above)) || textOf(card.querySelector("h2")) || textOf(document.getElementById("topic-title"));
    // Without the sentences about clicking on the page's own graph.
    const sub = textOf(card.querySelector(".card-sub")).split(/(?<=[.!?])\s+/).filter((t) => !/\b(click|press play)\b/i.test(t)).join(" ");
    const pageKey = card.querySelector(".chart-legend");
    const source = card.querySelector(".sg-source") || document.getElementById("panel-foot");

    const root = document.createElement("div");
    root.className = "gv";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Full screen graph: " + title);
    const tool = (id, text, key) => `<button type="button" data-tool="${id}" aria-pressed="${S.tool === id}" title="${text} (${key})">${text}</button>`;
    root.innerHTML = `
      <header class="gv-head">
        <div class="gv-title"><h2>${esc(title)}</h2><p class="card-sub" title="${esc(sub)}">${esc(sub)}</p></div>
        <div class="gv-tools">
          <div class="segmented" role="group" aria-label="What dragging does">
            ${tool("move", "Move", "V")}${tool("box", "Zoom box", "Z")}${hasStrip ? tool("measure", "Measure", "M") : ""}
          </div>
          <div class="segmented gv-zoom" role="group" aria-label="Zoom">
            <button type="button" data-do="out" title="Zoom out (−)" aria-label="Zoom out">${Dash.icon("minus")}</button>
            <button type="button" data-do="fit" class="gv-level" title="Back to the whole graph (0)"></button>
            <button type="button" data-do="in" title="Zoom in (+)" aria-label="Zoom in">${Dash.icon("plus")}</button>
          </div>
          <button type="button" class="icon-button gv-icon" data-do="settings" aria-expanded="false" aria-controls="gv-panel" title="Settings (S)" aria-label="Settings">${Dash.icon("gear")}</button>
          <button type="button" class="icon-button gv-icon" data-do="download" title="Download this view as a picture" aria-label="Download this view as a picture">${Dash.icon("download")}</button>
          <button type="button" class="button gv-exit" data-do="close" title="Exit full screen (Esc)">${Dash.icon("close")}Exit</button>
        </div>
      </header>
      <div class="gv-key chart-legend" aria-hidden="true"></div>
      <div class="gv-body">
        <div class="gv-main">
          <div class="gv-stage" tabindex="0" aria-label="The graph. Arrow keys move it, plus and minus zoom, 0 shows all of it.">
            <canvas role="img" aria-label="${esc(canvas.getAttribute("aria-label") || title)}"></canvas>
            <div class="gv-box" hidden></div>
            <div class="measure-box gv-measure" role="status" hidden></div>
          </div>
          <div class="gv-strip" ${hasStrip ? "" : "hidden"}>
            <canvas aria-hidden="true"></canvas>
            <div class="gv-win" title="Drag to move along the graph"><i data-edge="0"></i><i data-edge="1"></i></div>
          </div>
        </div>
        <aside class="gv-panel" id="gv-panel" aria-label="Graph settings" hidden></aside>
      </div>
      <footer class="gv-foot"><div class="gv-source"></div><p class="gv-hint">Scroll to zoom · Drag to move · Double-click to zoom in · 0 to see it all</p></footer>`;
    if (source) root.querySelector(".gv-source").innerHTML = source.innerHTML;
    root.querySelectorAll(".gv-source [id]").forEach((el) => el.removeAttribute("id"));
    const $ = (sel) => root.querySelector(sel);
    const stage = $(".gv-stage");
    const cv = stage.querySelector("canvas");
    const strip = $(".gv-strip");
    const stripCv = strip.querySelector("canvas");
    const winEl = $(".gv-win");
    const panel = $(".gv-panel");
    const measureBox = $(".gv-measure");
    const boxEl = $(".gv-box");

    /* ----- Zoom windows ----- */

    const axes = { x: [], y: [] };
    const scaleType = (s) => (s.axis === cross && S.log != null ? (S.log ? "logarithmic" : "linear") : s.type);
    const to = (a, v) => (a.type === "logarithmic" ? Math.log10(Math.max(v, 1e-300)) : v);
    const from = (a, t) => (a.type === "logarithmic" ? Math.pow(10, t) : t);
    const atHome = (axis) => axes[axis].every((a) => !a.win);
    let chart = null;
    let zoomText = 1; // text size: the graph is laid out smaller and drawn bigger

    // Reads what the graph shows when nothing is zoomed, and how far you can go.
    function readHome() {
      ["x", "y"].forEach((axis) => {
        axes[axis] = pageScales
          .filter((s) => s.axis === axis)
          .map((s) => {
            const sc = chart.scales[s.id];
            const a = { id: s.id, type: scaleType(s), win: null, reverse: Boolean(sc.options.reverse) };
            a.home = [to(a, sc.min), to(a, sc.max)];
            a.ext = a.home.slice();
            if (a.type !== "category") {
              // Numbers the page keeps off its edge (earlier years) can be reached too.
              if (!stacked && !isBar) {
                datasets.forEach((d, i) => {
                  const own = d[axis + "AxisID"];
                  if (S.hidden.has(i) || (own && own !== s.id) || (!own && pageScales.find((q) => q.axis === axis).id !== s.id)) return;
                  d.data.forEach((p, k) => {
                    const v = axis === cross ? valueOf(p) : stepOf(p, k);
                    if (!Number.isFinite(v) || (a.type === "logarithmic" && v <= 0)) return;
                    a.ext[0] = Math.min(a.ext[0], to(a, v));
                    a.ext[1] = Math.max(a.ext[1], to(a, v));
                  });
                });
              }
              const room = (a.ext[1] - a.ext[0]) * 0.12;
              a.lim = [a.ext[0] - room, a.ext[1] + room];
            } else a.lim = a.ext.slice();
            a.least = a.type === "category" ? Math.min(2, a.home[1] - a.home[0]) : leastSpan(axis, a);
            return a;
          });
      });
    }

    // The closest you can zoom: about three points across, or a 400th of the values.
    function leastSpan(axis, a) {
      const span = a.ext[1] - a.ext[0] || 1;
      if (axis !== main) return span / 400;
      const xs = [...new Set(allMain)].sort((p, q) => p - q);
      if (xs.length < 3) return span / 50;
      return Math.max(span / 1000, Math.min(span, ((xs[xs.length - 1] - xs[0]) / (xs.length - 1)) * 3));
    }

    const win = (a) => a.win || a.home;
    function settle(a, w) {
      const most = a.lim[1] - a.lim[0];
      const span = clamp(w[1] - w[0], Math.min(a.least, most), most);
      const mid = (w[0] + w[1]) / 2;
      let lo = Math.abs(span - (w[1] - w[0])) > 1e-12 ? mid - span / 2 : w[0];
      lo = clamp(lo, a.lim[0], a.lim[1] - span);
      return [lo, lo + span];
    }
    const sameAsHome = (a, w) => Math.abs(w[0] - a.home[0]) + Math.abs(w[1] - a.home[1]) < (a.home[1] - a.home[0]) * 1e-3;
    function setWin(a, w) {
      const s = settle(a, w);
      a.win = sameAsHome(a, s) ? null : s;
    }

    // Zooms one direction by `k` round a point (0 = start of the axis, 1 = its end).
    function zoomAxis(axis, k, f) {
      axes[axis].forEach((a) => {
        const w = win(a);
        const g = a.reverse ? 1 - f : f;
        const span = clamp((w[1] - w[0]) / k, Math.min(a.least, a.lim[1] - a.lim[0]), a.lim[1] - a.lim[0]);
        const at = lerp(w[0], w[1], g);
        setWin(a, [at - span * g, at + span * (1 - g)]);
      });
    }
    function panAxis(axis, share) {
      axes[axis].forEach((a) => {
        const w = win(a);
        const d = (w[1] - w[0]) * share * (a.reverse ? -1 : 1);
        setWin(a, [w[0] + d, w[1] + d]);
      });
    }

    // Sideways zoom on a line graph: the height follows the lines you can see.
    function fitCross() {
      if (S.scroll !== "main" || !isLine || stacked) return;
      if (atHome(main)) return axes[cross].forEach((a) => (a.win = null));
      const m = axes[main][0];
      const [lo, hi] = win(m);
      const first = pageScales.find((q) => q.axis === cross).id;
      axes[cross].forEach((a) => {
        let min = Infinity;
        let max = -Infinity;
        const see = (v) => {
          if (!Number.isFinite(v) || (a.type === "logarithmic" && v <= 0)) return;
          min = Math.min(min, to(a, v));
          max = Math.max(max, to(a, v));
        };
        datasets.forEach((d, i) => {
          if (S.hidden.has(i) || (d[cross + "AxisID"] || first) !== a.id) return;
          let last = null;
          d.data.forEach((p, k) => {
            const v = valueOf(p);
            const t = stepOf(p, k);
            if (!Number.isFinite(v)) return;
            if (t >= lo && t <= hi) see(v);
            // Where the line crosses the edges of the window.
            [lo, hi].forEach((e) => last && last.t < e && t > e && see(lerp(last.v, v, (e - last.t) / (t - last.t))));
            last = { t, v };
          });
        });
        if (min > max) return;
        const pad = (max - min || Math.abs(max) || 1) * 0.08;
        const floor = S.zero && a.type !== "logarithmic" ? Math.min(0, min) : min - pad;
        a.win = [floor, max + pad];
      });
    }

    /* ----- Options for the copy ----- */

    const pageCallback = (id) => {
      const s = src.options.scales[id];
      return s && s.ticks && s.ticks.callback;
    };

    // A value on an axis, written the way the page writes it, `step` apart.
    function write(id, v, step) {
      const s = pageScales.find((q) => q.id === id);
      if (s.axis === cross && S.values !== "as") {
        const d = step < 1 ? 1 : 0;
        const n = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
        return (v < 0 ? "−" : S.values === "change" && v > 0 ? "+" : "") + n + (S.values === "change" ? "%" : "");
      }
      if (s.type === "category") {
        const t = pageText(id, v) || (labels ? labels[v] : v);
        return Array.isArray(t) ? t.join(" ") : t == null ? "" : String(t);
      }
      if (s.axis === main && years) return yearText(v, step < 1 && !wholeYears && !Number.isInteger(v));
      let t = pageText(id, v, step);
      if (Array.isArray(t)) t = t.join(" ");
      if (t == null || t === "") t = v.toLocaleString("en-US", { maximumFractionDigits: clamp(Math.ceil(-Math.log10(step)), 0, 6) }).replace("-", "−");
      return sharpen(String(t), v, step);
    }
    function pageText(id, v, step) {
      const cb = pageCallback(id);
      if (!cb || !chart) return null;
      try {
        return cb.call(chart.scales[id], v, v, [{ value: v }, { value: v + (step || 1) }]);
      } catch (e) {
        return null; // it needs something only the page's graph has
      }
    }

    // Own ticks once an axis is zoomed or changed: round numbers, never too many.
    function ownTicks(axis, id) {
      return (scale) => {
        const long = axis === "x";
        const room = long ? scale.chart.chartArea ? scale.chart.width - 80 : 800 : scale.chart.height - 60;
        const n = Math.max(2, room / (long ? 105 : 62));
        const { min, max } = scale;
        if (!(max > min)) return;
        const out = [];
        let step;
        if (scale.type === "logarithmic" && Math.log10(max / min) > 1.2) {
          const picks = Math.log10(max / min) > n / 2 ? [1] : [1, 2, 5];
          for (let p = Math.floor(Math.log10(min)); p <= Math.ceil(Math.log10(max)); p++)
            picks.forEach((k) => {
              const v = k * Math.pow(10, p);
              if (v >= min * 0.9999 && v <= max * 1.0001) out.push(v);
            });
          step = null;
        } else {
          step = niceStep(max - min, n);
          if (axis === main && years) {
            if (wholeYears) step = Math.max(1, step);
            else if (step < 1) step = (max - min) * 12 <= n ? 1 / 12 : (max - min) * 4 <= n ? 1 / 4 : (max - min) * 2 <= n ? 1 / 2 : 1;
          }
          for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
        }
        // On a log scale round numbers crowd together: keep the ones with room.
        if (scale.type === "logarithmic") {
          const full = Math.log10(max / min);
          let last = -1;
          for (let i = 0; i < out.length; i++) {
            const at = Math.log10(out[i] / min) / full;
            if (last >= 0 && at - last < 0.9 / n) out.splice(i--, 1);
            else last = at;
          }
        }
        scale.ticks = out.map((v) => ({ value: v, step: step || Math.abs(v) }));
      };
    }

    function build() {
      const o = copy(src.options);
      o.animation = false;
      o.responsive = false;
      o.maintainAspectRatio = false;
      delete o.devicePixelRatio;
      delete o.onHover;
      delete o.onClick;
      delete o.onResize;
      delete o.aspectRatio;
      const zoomed = !atHome("x") || !atHome("y");
      if (zoomed) delete o.clip; // lines stop at the edge of the graph
      const t = Dash.chartTheme();

      pageScales.forEach((s) => {
        const sc = o.scales[s.id] || (o.scales[s.id] = {});
        const a = axes[s.axis].find((q) => q.id === s.id);
        const isCross = s.axis === cross;
        const changed = isCross && (S.values !== "as" || S.log != null || S.zero != null);
        sc.type = scaleType(s);
        sc.ticks = sc.ticks || {};
        sc.grid = sc.grid || {};
        if (changed) {
          ["min", "max", "suggestedMin", "suggestedMax", "beginAtZero", "grace", "afterDataLimits"].forEach((k) => delete sc[k]);
          if (S.zero) sc.beginAtZero = true;
          sc.grace = S.log ? 0 : "4%";
        }
        if (a && a.win) {
          delete sc.grace;
          delete sc.beginAtZero;
          delete sc.suggestedMin;
          delete sc.suggestedMax;
          delete sc.bounds;
          delete sc.afterDataLimits;
          if (s.type === "category") {
            sc.min = Math.round(a.win[0]);
            sc.max = Math.round(a.win[1]);
          } else {
            sc.min = from(a, a.win[0]);
            sc.max = from(a, a.win[1]);
          }
        }
        if (s.type === "category") {
          // The page's labels go by row number; keep them right when the first rows are scrolled away.
          const cb = sc.ticks.callback;
          // Close up there is room for the names the page leaves out.
          const close = s.axis === "x" && labels && a && a.win && a.win[1] - a.win[0] < 14;
          if (cb)
            sc.ticks.callback = function (v, i, all) {
              const t = cb.call(this, v, v, all);
              return t || !close ? t : labels[v];
            };
          ["color", "font"].forEach((k) => {
            const f = sc.ticks[k];
            if (typeof f === "function") sc.ticks[k] = (c, x) => f(Object.assign(Object.create(c), { index: c.tick ? c.tick.value : c.index }), x);
          });
          const rows = a && a.win ? a.win[1] - a.win[0] + 1 : (labels || []).length;
          const squeezed = stage.clientHeight / zoomText / Math.max(1, rows) < 12.5;
          if (s.axis === "x" || squeezed) sc.ticks.autoSkip = true;
        } else if (changed || (a && a.win)) {
          sc.afterBuildTicks = ownTicks(s.axis, s.id);
          delete sc.ticks.stepSize;
          delete sc.ticks.count;
          delete sc.ticks.precision;
          sc.ticks.autoSkip = true;
          sc.ticks.maxTicksLimit = 24;
          sc.ticks.includeBounds = false;
          sc.ticks.callback = (v, i, all) => write(s.id, v, (all[i] && all[i].step) || Math.abs(v) || 1);
        }
        const want = s.axis === "x" ? S.gridX : S.gridY;
        if (want != null) {
          sc.grid.display = want;
          if (want) Object.assign(sc.grid, { color: t.grid, drawTicks: false, drawOnChartArea: true });
        }
      });

      // Room for the names at the line ends.
      const pad = typeof o.layout === "object" && o.layout ? o.layout.padding : 0;
      const p = typeof pad === "number" ? { top: pad, right: pad, bottom: pad, left: pad } : Object.assign({}, isPlain(pad) ? pad : {});
      if (isLine && !isRanks) p.right = Math.max(nameRoom(), 18);
      p.top = Math.max(p.top || 0, 14);
      o.layout = Object.assign({}, o.layout, { padding: p });

      o.plugins = o.plugins || {};
      REPLACED.forEach((id) => delete o.plugins[id]);
      const tip = (o.plugins.tooltip = o.plugins.tooltip || {});
      const foot = tip.callbacks && tip.callbacks.footer;
      if (foot) tip.callbacks.footer = function (items) { const f = foot.call(this, items); return typeof f === "string" && /^Click/.test(f) ? "" : f; };
      if (S.values !== "as") {
        tip.callbacks = {
          title: (items) => (items.length ? stepText(stepOf(items[0].raw, items[0].dataIndex)) + (S.values === "index" ? " (" + baseText() + " = 100)" : ", change since " + baseText()) : ""),
          label: (item) => " " + item.dataset.label + ": " + write(axes[cross][0].id, item.parsed[cross], 0.1),
        };
        tip.itemSort = (p1, p2) => p2.parsed[cross] - p1.parsed[cross];
        tip.filter = (item) => Number.isFinite(item.parsed[cross]);
      }
      return o;
    }

    // The page's plugins (bands, marks, values at the bars), kept inside the
    // graph once it's zoomed, plus this view's own.
    const HOOKS = ["beforeDraw", "beforeDatasetsDraw", "beforeDatasetDraw", "afterDatasetDraw", "afterDatasetsDraw", "afterDraw"];
    const plugins = src.plugins
      .filter((p) => !REPLACED.has(p.id))
      .map((p) => {
        const out = Object.assign({}, p);
        HOOKS.forEach((h) => {
          if (typeof p[h] !== "function") return;
          out[h] = function (c, args, o) {
            // Marks at fixed values say nothing once the values are an index.
            if (S.values !== "as" && !isBar) return undefined;
            if (atHome("x") && atHome("y")) return p[h](c, args, o);
            const a = c.chartArea;
            c.ctx.save();
            c.ctx.beginPath();
            if (sideways || isRanks) c.ctx.rect(0, a.top, c.width, a.bottom - a.top);
            else c.ctx.rect(a.left, 0, a.right - a.left, a.bottom);
            c.ctx.clip();
            try {
              return p[h](c, args, o);
            } finally {
              c.ctx.restore();
            }
          };
        });
        return out;
      });

    /* ----- Drawn by this view: names, the hover line, the measured span ----- */

    const NAME_FONT = () => "600 12px " + Dash.chartFont().family;
    const noName = (d) => !d.label || d.$noLabel || d.bmNoEnd || d.wtNoEnd || d.sgNoEnd || (d.type && d.type !== "line");
    const pageNames = src.plugins.some((p) => p.id === "tdLabels") || isRanks; // a page with names beside its lines
    const withNames = () => isLine && !pageNames && S.names && !stacked && datasets.filter((d, i) => !S.hidden.has(i) && !noName(d)).length > 1;
    function nameRoom() {
      if (!withNames()) return 0;
      const ctx = cv.getContext("2d");
      ctx.save();
      ctx.font = NAME_FONT();
      const w = Math.max(0, ...datasets.map((d, i) => (S.hidden.has(i) || noName(d) ? 0 : ctx.measureText(d.label).width)));
      ctx.restore();
      return Math.round(Math.min(w + 30, 260, stage.clientWidth / zoomText / 4));
    }
    const solid = (d) => [d.borderColor, d.backgroundColor].find((c) => typeof c === "string" && c !== "transparent") || null;

    const names = {
      id: "gvNames",
      afterDatasetsDraw(c) {
        if (!withNames()) return;
        const { ctx, chartArea: a } = c;
        const list = [];
        // A second axis on the right: the names go after its numbers.
        const past = Object.values(c.scales).reduce((w, sc) => (sc.axis === "y" && sc.position === "right" && sc.options.display !== false ? w + sc.width : w), 0);
        datasets.forEach((d, i) => {
          if (S.hidden.has(i) || noName(d)) return;
          const pts = c.getDatasetMeta(i).data;
          let k = -1;
          pts.forEach((el, j) => !el.skip && Number.isFinite(el.y) && el.x <= a.right + 0.5 && (k = j));
          if (k < 0) return;
          let { x, y } = pts[k];
          // The line goes on past the edge: its height right at the edge.
          const next = pts.slice(k + 1).find((el) => !el.skip && Number.isFinite(el.y));
          if (next) {
            y = lerp(y, next.y, (a.right - x) / (next.x - x || 1));
            x = a.right;
          }
          if (x < a.left || y < a.top - 2 || y > a.bottom + 2) return;
          list.push({ text: d.label, x: (past ? a.right + past : x) + 9, y, color: solid(d) || Dash.cssColor("--text") });
        });
        list.sort((p, q) => p.y - q.y);
        const gap = 15;
        for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + gap);
        for (let i = list.length - 1; i >= 0; i--) list[i].y = Math.min(list[i].y, i === list.length - 1 ? a.bottom - 4 : list[i + 1].y - gap);
        ctx.save();
        ctx.font = NAME_FONT();
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        const ink = Dash.cssColor("--text");
        list.forEach((l) => {
          ctx.fillStyle = l.color;
          ctx.beginPath();
          ctx.arc(l.x + 4, l.y, 4, 0, Math.PI * 2);
          ctx.fill();
          let text = l.text;
          const room = c.width - l.x - 14;
          while (text.length > 2 && ctx.measureText(text).width > room) text = text.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
          ctx.fillStyle = ink;
          ctx.fillText(text, l.x + 12, l.y);
        });
        ctx.restore();
      },
    };

    const hoverLine = {
      id: "gvHover",
      beforeEvent: () => (dragging ? false : undefined),
      afterDatasetsDraw(c) {
        const on = c.tooltip && c.tooltip.getActiveElements();
        if (!isLine || dragging || !on || !on.length) return;
        const { top, bottom } = c.chartArea;
        c.ctx.save();
        c.ctx.strokeStyle = Dash.cssColor("--muted");
        c.ctx.globalAlpha = 0.5;
        c.ctx.lineWidth = 1;
        c.ctx.beginPath();
        c.ctx.moveTo(on[0].element.x, top);
        c.ctx.lineTo(on[0].element.x, bottom);
        c.ctx.stroke();
        c.ctx.restore();
      },
    };

    const measured = {
      id: "gvMeasure",
      beforeDatasetsDraw(c) {
        if (!span || span.a === span.b) return;
        const { top, bottom, left, right } = c.chartArea;
        const [p, q] = [span.a, span.b].map((v) => c.scales[axes.x[0].id].getPixelForValue(v)).sort((m, n) => m - n);
        const accent = Dash.cssColor("--accent");
        c.ctx.save();
        c.ctx.beginPath();
        c.ctx.rect(left, top, right - left, bottom - top);
        c.ctx.clip();
        c.ctx.fillStyle = accent;
        c.ctx.globalAlpha = 0.09;
        c.ctx.fillRect(p, top, q - p, bottom - top);
        c.ctx.globalAlpha = 0.7;
        c.ctx.strokeStyle = accent;
        c.ctx.beginPath();
        [p, q].forEach((x) => { c.ctx.moveTo(x, top); c.ctx.lineTo(x, bottom); });
        c.ctx.stroke();
        c.ctx.restore();
      },
    };

    /* ----- Changing the lines themselves ----- */

    // Index and "change since" start from one point: the first one every line has.
    function firstShared() {
      const m = axes[main][0];
      let at = -Infinity;
      datasets.forEach((d, i) => {
        if (S.hidden.has(i) || noNameAtAll(d)) return;
        const k = before[i].data.findIndex((p, j) => Number.isFinite(valueOf(p)) && stepOf(p, j) >= m.home[0] - 1e-6);
        if (k >= 0) at = Math.max(at, stepOf(before[i].data[k], k));
      });
      return Number.isFinite(at) ? at : m.home[0];
    }
    const noNameAtAll = (d) => !d.label;
    const stepText = (v) => (mainType === "category" ? write(axes[main][0].id, Math.round(v), 1) : years ? yearText(v, !wholeYears) : write(axes[main][0].id, v, 1));
    const baseText = () => stepText(S.base);

    function applyData() {
      if (S.values !== "as" && S.base == null) S.base = firstShared();
      datasets.forEach((d, i) => {
        const b = before[i];
        d.data = b.data;
        if (S.values !== "as") {
          // The number at the start point, or the nearest one after it.
          const k = b.data.findIndex((p, j) => Number.isFinite(valueOf(p)) && stepOf(p, j) >= S.base - 1e-6);
          const v0 = k >= 0 ? valueOf(b.data[k]) : null;
          const turn = (v) => (!Number.isFinite(v) || !v0 ? null : S.values === "index" ? (v / v0) * 100 : (v / v0 - 1) * 100);
          d.data = b.data.map((p) => (p && typeof p === "object" ? Object.assign({}, p, { [cross]: turn(p[cross]) }) : turn(p)));
        }
        const line = isLine && (!b.type || b.type === "line");
        if (line) {
          d.tension = S.shape ? 0 : b.tension;
          d.cubicInterpolationMode = S.shape ? (S.shape === "smooth" ? "monotone" : "default") : b.cubicInterpolationMode;
          d.capBezierPoints = false;
          const w = typeof b.borderWidth === "number" ? b.borderWidth : 2;
          d.borderWidth = S.width ? (w === 0 ? 0 : WIDTHS[S.width] * Math.min(1, w / 2)) : b.borderWidth;
          if (S.dots != null) {
            const own = typeof b.pointRadius === "number" ? b.pointRadius : 0;
            d.pointRadius = b.showLine === false ? b.pointRadius : S.dots ? Math.max(own, 3) : 0;
            d.pointBackgroundColor = b.pointBackgroundColor || solid(b) || undefined;
          }
        }
        if (isDots && typeof b.pointRadius === "number") d.pointRadius = b.pointRadius * { small: 0.65, normal: 1.15, large: 1.8 }[S.dotSize];
        // (A bar a few pixels thick is a line between two dots: it stays one.)
        if (isBar && !(b.barThickness < 8)) {
          delete d.barThickness;
          d.maxBarThickness = 90;
          d.barPercentage = BARS[S.bars] || b.barPercentage;
          if (d.barPercentage === undefined) delete d.barPercentage;
        }
        d.hidden = S.hidden.has(i);
      });
    }

    /* ----- Drawing ----- */

    let raf = 0;
    function draw() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        drawNow();
      });
    }
    function drawNow() {
      if (!chart) return;
      chart.options = build();
      chart.update("none");
      const a = axes[main][0];
      const w = win(a);
      const level = (a.home[1] - a.home[0]) / (w[1] - w[0] || 1);
      const c = axes[cross][0];
      const levelC = (c.home[1] - c.home[0]) / (win(c)[1] - win(c)[0] || 1);
      const shown = isRanks ? levelC : S.scroll === "both" ? Math.sqrt(level * levelC) : level;
      $(".gv-level").textContent = Math.round(shown * 100) + "%";
      root.classList.toggle("is-zoomed", !(atHome("x") && atHome("y")));
      drawStrip();
      placeMeasure();
      syncRange();
    }

    // After a change that moves the values (log, index, hidden lines…): read the
    // whole graph again, then go back to the part you were looking at.
    function reset(keep) {
      const old = keep ? axes[main].map((a) => a.win) : null;
      ["x", "y"].forEach((axis) => axes[axis].forEach((a) => (a.win = null)));
      applyData();
      chart.data.datasets.forEach((d, i) => chart.setDatasetVisibility(i, !S.hidden.has(i)));
      chart.options = build();
      chart.update("none");
      readHome();
      if (old) axes[main].forEach((a, i) => old[i] && setWin(a, old[i]));
      fitCross();
      drawNow();
    }

    // Glides from the window on screen to the new one.
    let glide = 0;
    function glideTo(change) {
      cancelAnimationFrame(glide);
      const all = axes.x.concat(axes.y);
      const start = all.map((a) => win(a).slice());
      change();
      fitCross();
      const end = all.map((a) => a.win && a.win.slice());
      if (Dash.motion.reduced()) return drawNow();
      const t0 = performance.now();
      const frame = (now) => {
        const t = clamp((now - t0) / 320, 0, 1);
        const e = 1 - Math.pow(1 - t, 4);
        all.forEach((a, i) => (a.win = t >= 1 ? end[i] : [0, 1].map((j) => lerp(start[i][j], (end[i] || a.home)[j], e))));
        drawNow();
        if (t < 1) glide = requestAnimationFrame(frame);
      };
      glide = requestAnimationFrame(frame);
    }

    function size() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h || !chart) return;
      zoomText = TEXT[S.text];
      chart.platform.getDevicePixelRatio = () => Math.min(3, window.devicePixelRatio || 1) * zoomText;
      chart.options = build();
      chart.resize(Math.round(w / zoomText), Math.round(h / zoomText));
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      drawNow();
    }

    /* ----- The strip with the whole period ----- */

    function drawStrip() {
      if (strip.hidden || !chart) return;
      const area = chart.chartArea;
      const left = area.left * zoomText;
      const width = (area.right - area.left) * zoomText;
      stripCv.style.left = left + "px";
      const h = strip.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      stripCv.width = Math.round(width * dpr);
      stripCv.height = Math.round(h * dpr);
      stripCv.style.width = width + "px";
      stripCv.style.height = h + "px";
      const a = axes.x[0];
      const cat = a.type === "category" && chart.scales[a.id].options.offset ? 0.5 : 0; // rows have half a step either side
      const lo = a.ext[0] - cat;
      const hi = a.ext[1] + cat;
      const px = (v) => ((v - lo) / (hi - lo)) * width;
      const ctx = stripCv.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.lineJoin = "round";
      ctx.lineWidth = 1;
      const log = S.log || (S.log == null && typeOf(cross) === "logarithmic");
      const byScale = new Map();
      const first = pageScales.find((q) => q.axis === "y").id;
      datasets.forEach((d, i) => {
        if (S.hidden.has(i)) return;
        const id = d.yAxisID || first;
        if (!byScale.has(id)) byScale.set(id, [isBar ? 0 : Infinity, isBar ? 0 : -Infinity]);
        const r = byScale.get(id);
        d.data.forEach((p) => {
          let v = valueOf(p);
          if (!Number.isFinite(v) || (log && v <= 0)) return;
          if (log) v = Math.log10(v);
          r[0] = Math.min(r[0], v);
          r[1] = Math.max(r[1], v);
        });
      });
      datasets.forEach((d, i) => {
        if (S.hidden.has(i) || (d.$noLabel && datasets.length > 12)) return;
        const r = byScale.get(d.yAxisID || first);
        const y = (v) => h - 5 - (((log ? Math.log10(v) : v) - r[0]) / (r[1] - r[0] || 1)) * (h - 10);
        const colour = solid(d) || (Array.isArray(d.backgroundColor) && d.backgroundColor.find((c) => c && c !== "transparent")) || Dash.cssColor("--muted");
        ctx.strokeStyle = ctx.fillStyle = colour;
        if ((d.type || type) === "bar") {
          ctx.globalAlpha = 0.45;
          const n = d.data.length || 1;
          const bw = Math.max(1, (width / n) * 0.7);
          d.data.forEach((p, k) => Number.isFinite(valueOf(p)) && ctx.fillRect(px(stepOf(p, k)) - bw / 2, Math.min(y(valueOf(p)), y(0)), bw, Math.max(1, Math.abs(y(valueOf(p)) - y(0)))));
          ctx.globalAlpha = 1;
          return;
        }
        ctx.beginPath();
        let pen = false;
        d.data.forEach((p, k) => {
          const v = valueOf(p);
          if (!Number.isFinite(v) || (log && v <= 0)) return;
          if (pen) ctx.lineTo(px(stepOf(p, k)), y(v));
          else ctx.moveTo(px(stepOf(p, k)), y(v));
          pen = true;
        });
        ctx.stroke();
      });
      const w = win(a);
      const p0 = clamp(px(w[0] - cat), 0, width);
      const p1 = clamp(px(w[1] + cat), 0, width);
      winEl.style.left = left + p0 + "px";
      winEl.style.width = Math.max(10, p1 - p0) + "px";
      strip.$px = { left, width, lo, hi };
    }

    winEl.parentElement.addEventListener("pointerdown", (e) => {
      const m = strip.$px;
      if (!m || e.button) return;
      e.preventDefault();
      strip.setPointerCapture(e.pointerId);
      cancelAnimationFrame(glide);
      const at = (ev) => lerp(m.lo, m.hi, (ev.clientX - strip.getBoundingClientRect().left - m.left) / m.width);
      const edge = e.target.dataset.edge;
      const a0 = at(e);
      let w0 = win(axes.x[0]).slice();
      if (edge == null && (a0 < w0[0] || a0 > w0[1])) {
        // A click outside the window brings the window there.
        const half = (w0[1] - w0[0]) / 2;
        setWin(axes.x[0], [a0 - half, a0 + half]);
        w0 = win(axes.x[0]).slice();
        fitCross();
        draw();
      }
      const move = (ev) => {
        const d = at(ev) - a0;
        const a = axes.x[0];
        if (edge == null) setWin(a, [w0[0] + d, w0[1] + d]);
        else if (edge === "0") setWin(a, [Math.min(w0[0] + d, w0[1] - a.least), w0[1]]);
        else setWin(a, [w0[0], Math.max(w0[1] + d, w0[0] + a.least)]);
        fitCross();
        draw();
      };
      const up = () => {
        strip.removeEventListener("pointermove", move);
        ["pointerup", "pointercancel"].forEach((t) => strip.removeEventListener(t, up));
      };
      strip.addEventListener("pointermove", move);
      ["pointerup", "pointercancel"].forEach((t) => strip.addEventListener(t, up));
    });

    /* ----- Mouse, touch and wheel on the graph ----- */

    let dragging = false;
    let span = null; // the measured span { a, b } on the main axis
    const pointers = new Map();
    const place = (e) => {
      const r = stage.getBoundingClientRect();
      return { x: (e.clientX - r.left) / zoomText, y: (e.clientY - r.top) / zoomText };
    };
    // Where a point is along each axis, 0 to 1, and which axis it's over.
    function share(p) {
      const a = chart.chartArea;
      return {
        x: clamp((p.x - a.left) / (a.right - a.left), 0, 1),
        y: clamp((a.bottom - p.y) / (a.bottom - a.top), 0, 1),
        over: p.y > a.bottom && p.x > a.left ? "x" : p.x < a.left && p.y < a.bottom ? "y" : null,
      };
    }
    // Rows on a sideways bar chart run from the top down.
    const flip = (axis, f) => (axis === "y" && axes.y[0].type === "category" ? 1 - f : f);
    const directions = (over) => (isRanks ? ["y"] : over ? [over] : S.scroll === "both" ? ["x", "y"] : [main]);
    function hideTip() {
      chart.setActiveElements([]);
      chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    }

    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        cancelAnimationFrame(glide);
        const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
        const f = share(place(e));
        const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit;
        if (!isRanks && Math.abs(dx) > Math.abs(e.shiftKey ? 0 : e.deltaY * unit)) panAxis("x", dx / (stage.clientWidth || 1));
        else {
          const k = Math.exp(-clamp(e.deltaY * unit, -240, 240) * (e.ctrlKey ? 0.01 : 0.0016));
          directions(f.over).forEach((axis) => zoomAxis(axis, k, flip(axis, f[axis])));
        }
        if (f.over !== cross) fitCross();
        draw();
      },
      { passive: false },
    );

    stage.addEventListener("pointerdown", (e) => {
      if (e.button || e.target.closest(".gv-measure")) return;
      cancelAnimationFrame(glide);
      stage.setPointerCapture(e.pointerId);
      const p = place(e);
      pointers.set(e.pointerId, { start: p, last: p });
      const only = pointers.size === 1;
      const me = pointers.get(e.pointerId);
      me.wins = axes.x.concat(axes.y).map((a) => win(a).slice());
      me.over = share(p).over;
      me.crossed = !atHome(cross);
      me.tool = only ? S.tool : "move";
      if (me.tool === "measure" && only) {
        const v = nearest(p.x);
        span = { a: v, b: v };
        hideTip();
        dragging = true;
        draw();
      }
      stage.classList.toggle("is-dragging", me.tool === "move");
    });

    stage.addEventListener("pointermove", (e) => {
      const me = pointers.get(e.pointerId);
      if (!me) return;
      const p = place(e);
      if (!dragging && Math.hypot(p.x - me.start.x, p.y - me.start.y) < 3) return;
      if (!dragging) {
        dragging = true;
        hideTip();
      }
      const area = chart.chartArea;
      if (pointers.size === 2) {
        // Two fingers: zoom and move at once.
        const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1].last;
        const d0 = Math.hypot(me.last.x - other.x, me.last.y - other.y) || 1;
        const d1 = Math.hypot(p.x - other.x, p.y - other.y) || 1;
        const f = share({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
        directions().forEach((axis) => zoomAxis(axis, d1 / d0, flip(axis, f[axis])));
      } else if (me.tool === "move") {
        axes.x.concat(axes.y).forEach((a, i) => (a.win = me.wins[i].slice()));
        const sx = -(p.x - me.start.x) / (area.right - area.left);
        const sy = (p.y - me.start.y) / (area.bottom - area.top);
        // Bars keep their baseline in view unless you zoomed the values too.
        const dirs = isRanks ? ["y"] : me.over ? [me.over] : S.scroll === "both" || (me.crossed && !(isLine && !stacked)) ? ["x", "y"] : [main];
        if (dirs.includes("x")) panAxis("x", sx);
        else axes.x.forEach((a) => setWin(a, win(a)));
        if (dirs.includes("y")) panAxis("y", flip("y", 1) === 1 ? sy : -sy);
        else axes.y.forEach((a) => setWin(a, win(a)));
      } else if (me.tool === "box") {
        const b = boxOf(me.start, p, area);
        boxEl.hidden = false;
        Object.assign(boxEl.style, { left: b.x0 * zoomText + "px", top: b.y0 * zoomText + "px", width: (b.x1 - b.x0) * zoomText + "px", height: (b.y1 - b.y0) * zoomText + "px" });
      } else if (me.tool === "measure") {
        span.b = nearest(p.x);
      }
      me.last = p;
      if (me.over !== cross && me.tool === "move") fitCross();
      if (me.tool !== "box") draw();
    });

    // The dragged box, kept inside the graph; on bars it takes the full height (or width).
    function boxOf(p, q, a) {
      const b = {
        x0: clamp(Math.min(p.x, q.x), a.left, a.right),
        x1: clamp(Math.max(p.x, q.x), a.left, a.right),
        y0: clamp(Math.min(p.y, q.y), a.top, a.bottom),
        y1: clamp(Math.max(p.y, q.y), a.top, a.bottom),
      };
      if (isRanks) Object.assign(b, { x0: a.left, x1: a.right });
      else if (S.scroll === "main") Object.assign(b, main === "x" ? { y0: a.top, y1: a.bottom } : { x0: a.left, x1: a.right });
      return b;
    }

    const lift = (e) => {
      const me = pointers.get(e.pointerId);
      if (!me) return;
      pointers.delete(e.pointerId);
      stage.classList.remove("is-dragging");
      if (me.tool === "box" && dragging && e.type === "pointerup") {
        const a = chart.chartArea;
        const b = boxOf(me.start, me.last, a);
        boxEl.hidden = true;
        if (b.x1 - b.x0 > 6 && b.y1 - b.y0 > 6) {
          const f0 = share({ x: b.x0, y: b.y1 });
          const f1 = share({ x: b.x1, y: b.y0 });
          glideTo(() =>
            directions().forEach((axis) => {
              const [p, q] = [flip(axis, f0[axis]), flip(axis, f1[axis])].sort((m, n) => m - n);
              axes[axis].forEach((ax) => {
                const w = win(ax);
                setWin(ax, [lerp(w[0], w[1], p), lerp(w[0], w[1], q)]);
              });
            }),
          );
        }
      }
      boxEl.hidden = true;
      if (me.tool === "measure" && span && span.a === span.b) span = null;
      if (!pointers.size) {
        dragging = false;
        draw();
      }
    };
    ["pointerup", "pointercancel"].forEach((t) => stage.addEventListener(t, lift));

    stage.addEventListener("dblclick", (e) => {
      if (S.tool === "measure") return;
      const f = share(place(e));
      glideTo(() => directions(f.over).forEach((axis) => zoomAxis(axis, e.shiftKey ? 0.5 : 2, flip(axis, f[axis]))));
    });

    /* ----- Measuring ----- */

    // The point in time (or row) with a number nearest to a place on the graph.
    function nearest(px) {
      const sc = chart.scales[axes.x[0].id];
      const v = sc.getValueForPixel(px);
      if (mainType === "category") return clamp(Math.round(v), 0, (labels || []).length - 1);
      let best = null;
      allMain.forEach((x) => (best == null || Math.abs(x - v) < Math.abs(best - v)) && (best = x));
      return best;
    }

    function numberAt(i, v) {
      const data = datasets[i].data;
      let best = null;
      let gap = Infinity;
      data.forEach((p, k) => {
        const d = Math.abs(stepOf(p, k) - v);
        if (Number.isFinite(valueOf(p)) && d < gap) { gap = d; best = valueOf(p); }
      });
      // Lines with their own dates: a point close by counts, a far one doesn't.
      const room = mainType === "category" ? 0 : wholeYears ? 0 : (axes[main][0].ext[1] - axes[main][0].ext[0]) / 60;
      return gap <= room + 1e-9 ? best : null;
    }

    function placeMeasure() {
      const on = span && span.a !== span.b;
      measureBox.hidden = !on;
      if (!on) return;
      const [lo, hi] = [Math.min(span.a, span.b), Math.max(span.a, span.b)];
      const id = axes[cross][0].id;
      const digits = (v) => write(id, v, Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1)) - 2));
      const percent = S.values !== "index" && /%|pts/.test(write(id, values.find((v) => v) || 1, 1));
      const rows = datasets
        .map((d, i) => ({ d, i }))
        .filter(({ d, i }) => !S.hidden.has(i) && !d.$noLabel && (d.label || datasets.length === 1))
        .map(({ d, i }) => {
          const p = numberAt(i, lo);
          const q = numberAt(i, hi);
          const amount = p == null || q == null || (!percent && p === 0) ? null : percent ? q - p : ((q - p) / Math.abs(p)) * 100;
          return { d, p, q, amount };
        })
        .sort((r1, r2) => (r2.amount == null ? -Infinity : r2.amount) - (r1.amount == null ? -Infinity : r1.amount));
      const more = Math.max(0, rows.length - 14);
      measureBox.innerHTML =
        '<p class="measure-title">' + esc(stepText(lo)) + " → " + esc(stepText(hi)) + "</p><ul>" +
        rows.slice(0, 14).map(({ d, p, q, amount }) => {
          const dir = amount == null ? "" : Math.abs(amount) < 0.05 ? "is-flat" : amount > 0 ? "is-up" : "is-down";
          const text = amount == null ? "–" : (amount > 0.05 ? "+" : amount < -0.05 ? "−" : "") + Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + (percent ? " pts" : "%");
          return (
            '<li><span class="swatch" aria-hidden="true" style="background:' + esc(solid(d) || "var(--muted)") + '"></span><span class="measure-name">' + esc(d.label || title) +
            '</span><span class="gv-from-to">' + (amount == null ? "" : esc(digits(p)) + " → " + esc(digits(q))) + '</span><span class="measure-value ' + dir + '">' + text + "</span></li>"
          );
        }).join("") + "</ul>" + (more ? '<p class="gv-more">and ' + more + " more</p>" : "");
      // Beside the measured span: right of it, or left where there is no room.
      const sc = chart.scales[axes.x[0].id];
      const [p0, p1] = [sc.getPixelForValue(lo) * zoomText, sc.getPixelForValue(hi) * zoomText];
      const w = measureBox.offsetWidth;
      let x = p1 + 14;
      if (x + w > stage.clientWidth - 8) x = p0 - w - 14;
      if (x < 8) x = 8;
      measureBox.style.transform = "translate(" + Math.round(x) + "px, " + Math.round(chart.chartArea.top * zoomText + 10) + "px)";
    }

    /* ----- The settings panel: always the same groups in the same order ----- */

    const pick = (key, label, options, now) =>
      `<div class="setting-group"><span class="setting-label">${label}</span><div class="segmented" role="group" aria-label="${label}">` +
      options.map(([v, text]) => `<button type="button" data-set="${key}" data-value="${v}" aria-pressed="${v === now}">${text}</button>`).join("") + "</div></div>";
    const flick = (key, label, on) => `<label class="switch-row"><span class="switch-text">${label}</span><input type="checkbox" role="switch" data-flick="${key}" ${on ? "checked" : ""} /></label>`;

    const pageGrid = (axis) => {
      const s = pageScales.find((q) => q.axis === axis);
      const g = (src.options.scales[s.id] || {}).grid || {};
      return g.display !== false && g.drawOnChartArea !== false;
    };
    const pageShape = () => (before.some((d) => d.tension > 0 || d.cubicInterpolationMode === "monotone") ? "smooth" : "straight");
    const pageDots = () => before.some((d) => typeof d.pointRadius === "number" && d.pointRadius > 0 && d.showLine !== false);
    const isLog = () => (S.log != null ? S.log : typeOf(cross) === "logarithmic");
    const isZero = () => (S.zero != null ? S.zero : axes[cross][0].type !== "logarithmic" && Math.abs(axes[cross][0].home[0]) < 1e-9);
    const unitIsPercent = () => /%/.test(String(pageText(pageScales.find((s) => s.axis === cross).id, values[0] || 1) || ""));

    function rangeHtml() {
      if (sideways || isDots || !hasStrip) return "";
      const a = axes[main][0];
      if (mainType === "category") {
        const o = (labels || []).map((l, i) => [i, stepText(i) || String(Array.isArray(l) ? l.join(" ") : l)]);
        const sel = (k, name) => `<span class="select-button"><select data-range="${k}" aria-label="${name}">${o.map(([i, t]) => `<option value="${i}">${esc(t)}</option>`).join("")}</select>${Dash.icon("chevron")}</span>`;
        return `<div class="setting-group"><span class="setting-label">From and to</span><div class="gv-range">${sel(0, "From")}<span>to</span>${sel(1, "To")}</div></div>`;
      }
      const step = years ? 1 : niceStep(a.ext[1] - a.ext[0], 40);
      const input = (k, name) => `<input type="number" data-range="${k}" aria-label="${name}" step="${step}" min="${Math.floor(a.ext[0])}" max="${Math.ceil(a.ext[1])}" />`;
      return `<div class="setting-group"><span class="setting-label">${years ? "Years" : "From and to"}</span><div class="gv-range">${input(0, "From")}<span>to</span>${input(1, "To")}</div></div>`;
    }

    function syncRange() {
      if (panel.hidden) return;
      const w = win(axes[main][0]);
      panel.querySelectorAll("[data-range]").forEach((el) => {
        if (el === document.activeElement && el.tagName === "INPUT") return;
        const v = w[el.dataset.range];
        el.value = mainType === "category" ? Math.round(v) : years ? Math.round(v) : Number(v.toPrecision(4));
      });
    }

    function drawPanel() {
      if (panel.hidden) return;
      const top = panel.scrollTop;
      const listed = datasets.map((d, i) => ({ d, i })).filter(({ d }) => d.label);
      const canChange = isLine && !isRanks && !stacked && positive && hasStrip;
      const group = (label, inner) => (inner ? `<div class="setting-group"><span class="setting-label">${label}</span>${inner}</div>` : "");
      const lineWord = isLine ? "Lines" : isBar ? "Bars" : "Groups";
      panel.innerHTML =
        '<div class="gv-panel-head"><h2>Settings</h2><button type="button" class="gv-link" data-do="reset">Reset</button></div>' +
        (listed.length > 1
          ? group(
              `${lineWord} <span class="setting-count">${listed.filter(({ i }) => !S.hidden.has(i)).length} of ${listed.length}</span>`,
              '<ul class="gv-lines">' +
                listed.map(({ d, i }) =>
                  `<li><button type="button" data-line="${i}" aria-pressed="${!S.hidden.has(i)}" title="Click to show or hide. Double-click to show only this one."><span class="swatch" style="background:${esc(solid(d) || "var(--muted)")}"></span><span>${esc(d.label)}</span></button></li>`).join("") +
                "</ul>" + (S.hidden.size ? '<button type="button" class="gv-link" data-do="all">Show all</button>' : ""),
            )
          : "") +
        rangeHtml() +
        (canChange ? pick("values", "Values", [["as", "As they are"], ["index", "Start = 100"], ["change", "Change in %"]], S.values) : "") +
        (canChange && S.values !== "as" ? `<p class="setting-hint gv-base">Starts at ${esc(baseText())}. <button type="button" class="gv-link" data-do="base">Start at the left edge</button></p>` : "") +
        (isLine && !isRanks ? pick("shape", "Line shape", [["smooth", "Smooth"], ["straight", "Straight"]], S.shape || pageShape()) : "") +
        (isLine ? pick("width", "Line thickness", [["thin", "Thin"], ["normal", "Normal"], ["bold", "Bold"]], S.width || "normal") : "") +
        (isBar ? pick("bars", "Bar thickness", [["thin", "Thin"], ["normal", "Normal"], ["wide", "Wide"]], S.bars) : "") +
        (isDots ? pick("dotSize", "Dot size", [["small", "Small"], ["normal", "Normal"], ["large", "Large"]], S.dotSize) : "") +
        pick("text", "Text size", [["small", "Small"], ["normal", "Normal"], ["large", "Large"]], S.text) +
        (isRanks ? "" : pick("scroll", "Scrolling zooms", [["both", "Both ways"], ["main", sideways ? "Up and down" : "Sideways"]], S.scroll)) +
        group(
          "Show",
          '<div class="switches">' +
            (isLine && !stacked && !isRanks && S.values !== "change" && (positive || isLog()) ? flick("log", "Log scale", isLog()) : "") +
            (isLine && !stacked && !isRanks && !isLog() ? flick("zero", "Start at zero", isZero()) : "") +
            (isLine && !isRanks ? flick("dots", "Dots on the points", S.dots != null ? S.dots : pageDots()) : "") +
            (isLine && !stacked && !pageNames && listed.length > 1 ? flick("names", "Names at the line ends", S.names) : "") +
            flick("gridY", "Horizontal gridlines", S.gridY != null ? S.gridY : pageGrid("y")) +
            flick("gridX", "Vertical gridlines", S.gridX != null ? S.gridX : pageGrid("x")) +
            (hasStrip ? flick("strip", "Overview strip", S.strip) : "") +
            "</div>",
        );
      panel.scrollTop = top;
      syncRange();
    }

    function drawKey() {
      const key = $(".gv-key");
      const own = pageKey && pageKey.getClientRects().length && textOf(pageKey);
      if (own) key.innerHTML = pageKey.innerHTML;
      else if (!isLine && named.length > 1 && named.length <= 14) key.innerHTML = named.filter((d) => solid(d)).map((d) => `<span><i class="wt-swatch" style="background:${esc(solid(d))}"></i>${esc(d.label)}</span>`).join("");
      if (own) key.className = "gv-key " + pageKey.className;
      key.hidden = !key.childNodes.length || (isLine && withNames());
      key.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    }

    function set(key, value) {
      S[key] = value;
      if (REMEMBER.includes(key)) remember();
      if (key === "values" || key === "log" || key === "zero") {
        if (key === "values") S.base = null;
        if (key === "values" && value === "change" && isLog()) S.log = false; // a change can be below zero
        if (key === "values" && value === "as") { S.log = S.log === false && typeOf(cross) !== "logarithmic" ? null : S.log; }
        span = null;
        reset(true);
      } else if (key === "strip") {
        strip.hidden = !value || !hasStrip;
        size();
      } else if (key === "text") size();
      else if (key === "scroll") {
        if (value === "main" && isLine) glideTo(() => {});
        else drawNow();
      } else {
        applyData();
        drawNow();
      }
      drawKey();
      drawPanel();
    }

    let lastLine = { i: -1, at: 0 };
    function toggleLine(i) {
      const now = performance.now();
      const all = datasets.map((d, k) => k).filter((k) => datasets[k].label);
      if (lastLine.i === i && now - lastLine.at < 350) {
        S.hidden = new Set(all.filter((k) => k !== i)); // double-click: only this one
      } else if (S.hidden.has(i)) S.hidden.delete(i);
      else if (all.filter((k) => !S.hidden.has(k)).length > 1) S.hidden.add(i);
      lastLine = { i, at: now };
      reset(true);
      drawKey();
      drawPanel();
    }

    panel.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.set) {
        set(b.dataset.set, b.dataset.value);
        const again = panel.querySelector(`[data-set="${b.dataset.set}"][data-value="${b.dataset.value}"]`);
        if (again) again.focus({ preventScroll: true });
      } else if (b.dataset.line) {
        toggleLine(Number(b.dataset.line));
        panel.querySelector(`[data-line="${b.dataset.line}"]`).focus({ preventScroll: true });
      }
    });
    panel.addEventListener("change", (e) => {
      const el = e.target;
      if (el.dataset.flick) {
        set(el.dataset.flick, el.checked);
        const again = panel.querySelector(`[data-flick="${el.dataset.flick}"]`);
        if (again) again.focus({ preventScroll: true });
      } else if (el.dataset.range) {
        const [p, q] = [...panel.querySelectorAll("[data-range]")].map((x) => Number(x.value));
        if (Number.isFinite(p) && Number.isFinite(q) && p < q) glideTo(() => axes[main].forEach((a) => setWin(a, [p, q])));
        else syncRange();
      }
    });

    /* ----- Buttons and keys ----- */

    function setTool(id) {
      S.tool = id;
      if (id !== "measure" && span) {
        span = null;
        draw();
      }
      root.dataset.tool = id;
      root.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === id)));
    }
    const zoomBy = (k) => glideTo(() => directions().forEach((axis) => zoomAxis(axis, k, 0.5)));

    const actions = {
      in: () => zoomBy(1.6),
      out: () => zoomBy(1 / 1.6),
      fit: () => glideTo(() => ["x", "y"].forEach((axis) => axes[axis].forEach((a) => (a.win = null)))),
      settings: () => {
        S.panel = !S.panel;
        panel.hidden = !S.panel;
        $('[data-do="settings"]').setAttribute("aria-expanded", String(S.panel));
        drawPanel();
        size();
      },
      all: () => {
        S.hidden.clear();
        reset(true);
        drawPanel();
      },
      base: () => {
        S.base = null;
        const lo = win(axes[main][0])[0];
        reset(true);
        S.base = Math.max(firstShared(), mainType === "category" ? Math.round(lo) : lo);
        reset(true);
        drawPanel();
      },
      reset: () => {
        const { tool: t, panel: open } = S;
        Object.assign(S, defaults(), { tool: t, panel: open });
        remember();
        span = null;
        strip.hidden = !hasStrip;
        reset(false);
        size();
        drawKey();
        drawPanel();
      },
      download,
      close: () => close(),
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.tool) setTool(b.dataset.tool);
      else if (b.dataset.do) actions[b.dataset.do]();
    });

    const onKey = (e) => {
      if (document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        return span ? ((span = null), draw()) : close();
      }
      if (e.target.closest && e.target.closest("input, select")) return;
      const keys = {
        "+": actions.in, "=": actions.in, "-": actions.out, "−": actions.out, 0: actions.fit,
        s: actions.settings, v: () => setTool("move"), z: () => setTool("box"), m: () => hasStrip && setTool("measure"),
        ArrowLeft: () => !isRanks && glideTo(() => panAxis("x", -0.2)),
        ArrowRight: () => !isRanks && glideTo(() => panAxis("x", 0.2)),
        ArrowUp: () => glideTo(() => panAxis("y", flip("y", 1) === 1 ? 0.2 : -0.2)),
        ArrowDown: () => glideTo(() => panAxis("y", flip("y", 1) === 1 ? -0.2 : 0.2)),
      };
      const act = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!act) {
        if (e.key === "Tab") keepFocus(e);
        return;
      }
      e.preventDefault();
      act();
    };
    // Tab stays inside the view.
    function keepFocus(e) {
      const all = [...root.querySelectorAll("button, input, select, a[href], [tabindex='0']")].filter((el) => el.getClientRects().length);
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0]).focus();
      }
    }

    // The download editor (js/export.js), with this view instead of the page's graph.
    function download() {
      const items = Dash.chartExport ? Dash.chartExport.pageItems() : [];
      let spec = null;
      for (const it of items) {
        const s = it.build();
        if (s && s.parts && s.parts.some((p) => p.el === canvas)) {
          spec = s;
          break;
        }
      }
      if (!spec) spec = { title, subtitle: sub, legend: [], source: "", notes: "", background: getComputedStyle(card).backgroundColor };
      span = null;
      drawNow();
      // "…, 2000–2024" in the subtitle follows the years on screen.
      const [lo, hi] = win(axes[main][0]);
      const period = years && !atHome(main) ? (t) => t.replace(/\b\d{4}–\d{4}$/, Math.ceil(lo - 0.01) + "–" + Math.floor(hi + 0.01)) : (t) => t;
      const unit = S.values === "index" ? baseText() + " = 100. " : S.values === "change" ? "Change since " + baseText() + ". " : "";
      Dash.chartExport.open({ label: title, build: () => Object.assign({}, spec, { subtitle: unit + period(spec.subtitle || ""), legend: withNames() ? [] : spec.legend, parts: [{ el: cv, restore: () => size() }] }) });
    }

    /* ----- Opening and closing ----- */

    document.body.append(root);
    document.documentElement.classList.add("gv-locked");
    const behind = [...document.body.children].filter((el) => el !== root && el.id === "app");
    behind.forEach((el) => (el.inert = true));
    root.dataset.tool = S.tool;
    strip.hidden = !hasStrip || !S.strip;

    applyData();
    zoomText = TEXT[S.text];
    chart = new window.Chart(cv, { type, data: { labels, datasets }, options: build(), plugins: plugins.concat([measured, hoverLine, names]) });
    chart.resize(Math.round(stage.clientWidth / zoomText), Math.round(stage.clientHeight / zoomText));
    readHome();
    drawKey();
    size();
    stage.focus({ preventScroll: true });

    // More rows than fit (a country on each): open on the top ones, big enough to read.
    const rowsOnPage = isRanks ? datasets.length : sideways && mainType === "category" ? (labels || []).length : 0;
    const rowsHere = Math.floor(stage.clientHeight / zoomText / 20);
    if (stage.clientHeight / zoomText / Math.max(1, rowsOnPage) < 12.5) {
      const a = axes.y[0];
      setWin(a, [a.home[0], a.home[0] + rowsHere - 1]);
      drawNow();
    }

    const watcher = new ResizeObserver(() => size());
    watcher.observe(stage);
    document.addEventListener("keydown", onKey);
    const onFull = () => {
      if (document.fullscreenElement === root) wasFull = true;
      // Esc with the download editor open: only full screen ends, both stay.
      else if (wasFull && document.querySelector("dialog[open]")) wasFull = false;
      else if (wasFull) close();
    };
    let wasFull = false;
    root.addEventListener("fullscreenchange", onFull);
    window.addEventListener("popstate", close);
    // Where the browser refuses full screen, the view fills the window instead.
    if (root.requestFullscreen) root.requestFullscreen().catch(() => {});

    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(glide);
      watcher.disconnect();
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", close);
      if (document.fullscreenElement === root) document.exitFullscreen();
      chart.destroy();
      chart = null;
      root.remove();
      behind.forEach((el) => (el.inert = false));
      document.documentElement.classList.remove("gv-locked");
      view = null;
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    }

    return { root, S, axes, close, actions, set, setTool, get chart() { return chart; } };
  }

  /* ---------- The button on every graph ---------- */

  const usable = (c) => {
    const r = c.getBoundingClientRect();
    return r.width >= 260 && r.height >= 120 && Boolean(window.Chart.getChart(c));
  };

  function addButtons() {
    document.querySelectorAll("#main .card, #main section").forEach((card) => {
      if (card.querySelector(":scope .card, :scope section")) return; // only the innermost box
      const graphs = [...card.querySelectorAll("canvas")].filter(usable);
      if (!graphs.length) return;
      if (!card.querySelector(".gv-open.is-first")) {
        // It opens the first graph showing in the card (a card can switch graphs).
        const b = openButton(() => [...card.querySelectorAll("canvas")].find(usable));
        b.classList.add("is-first");
        const head = card.querySelector(".card-head");
        if (head) head.append(b);
        else corner(card, b);
      }
      // Two graphs in one card ("Two charts"): the second gets its own button.
      graphs.slice(1).forEach((c) => {
        const box = c.parentElement;
        if (!box.querySelector(".gv-open")) corner(box, openButton(() => c));
      });
    });
  }

  function corner(box, b) {
    box.classList.add("gv-has-open");
    box.append(b);
  }

  function openButton(find) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-button gv-open";
    b.innerHTML = Dash.icon("expand");
    b.title = "Open full screen: zoom, move and change the graph";
    b.setAttribute("aria-label", "Open this graph full screen");
    b.addEventListener("click", () => {
      const c = find();
      if (c && !view) view = create(c, b) || null;
    });
    return b;
  }

  let timer = 0;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(addButtons, 150);
  };
  const start = () => {
    const box = document.getElementById("main");
    if (!box || !window.Chart) return;
    new MutationObserver(soon).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    soon();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  Dash.graphView = {
    open: (canvas) => (view = view || create(canvas, null) || null),
    get current() {
      return view;
    },
  };
})();
