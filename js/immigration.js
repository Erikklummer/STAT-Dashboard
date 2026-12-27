/*
 * immigration.js — the "Immigration" page.
 *
 * A map of Europe and North America. Click a country and lines run to it from
 * every country its newcomers came from since 2020. The thicker the line, the
 * more people. Droplets keep running along the lines towards the country, so
 * the map is always moving.
 *
 * "Immigrants" / "Asylum seekers" switches what the lines and numbers count.
 * The panel on the right shows arrivals per 1,000 inhabitants, the biggest
 * countries of origin, and a small pie of why immigrants came.
 *
 * The numbers are stored with the dashboard in js/data/immigration.js (made by
 * tools/build-immigration.js from the official files; every figure there says
 * where it comes from and which years it covers). Country outlines come from
 * js/data/world-shapes.js and the start/end points of the lines from
 * js/data/world-anchors.js.
 *
 * js/app.js shows this page for topics with view: "immigration" (js/config.js).
 */
window.Dash = window.Dash || {};

(function () {
  const SVG = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /*
   * The countries you can click: Europe and North America (with Central
   * America and the Caribbean). Russia and Türkiye are left out because most
   * of their land is in Asia; Greenland's numbers are not part of Denmark's.
   */
  const EUROPE = [
    "AUT", "BEL", "BGR", "HRV", "CYP", "CZE", "DNK", "EST", "FIN", "FRA", "DEU", "GRC", "HUN", "IRL", "ITA",
    "LVA", "LTU", "LUX", "MLT", "NLD", "POL", "PRT", "ROU", "SVK", "SVN", "ESP", "SWE",
    "ISL", "NOR", "CHE", "LIE", "GBR", "AND", "MCO", "SMR",
    "ALB", "BIH", "MNE", "MKD", "SRB", "XKX", "UKR", "MDA", "BLR",
  ];
  const NORTH_AMERICA = [
    "USA", "CAN", "MEX", "GTM", "BLZ", "SLV", "HND", "NIC", "CRI", "PAN",
    "CUB", "DOM", "HTI", "JAM", "BHS", "TTO", "PRI",
  ];
  const CLICKABLE = new Set(EUROPE.concat(NORTH_AMERICA));
  const DEFAULT_DEST = "DEU";

  /*
   * The three views. `noun` is used in sentences ("123,000 asylum applications").
   * Net = foreigners who moved in minus foreigners who moved away.
   */
  const KINDS = [
    { key: "net", label: "Net immigration", noun: "net immigrants", one: "net immigrant" },
    { key: "immigrants", label: "All arrivals", noun: "immigrants", one: "immigrant" },
    { key: "asylum", label: "Asylum seekers", noun: "asylum applications", one: "asylum application" },
  ];
  const kindOf = (key) => KINDS.find((k) => k.key === key) || KINDS[0];

  // The reasons in the pie, in this order, with their colours (the palette's chart colours).
  const REASONS = [
    { key: "work", label: "Work", color: "var(--c1)" },
    { key: "family", label: "Family", color: "var(--c2)" },
    { key: "study", label: "Study", color: "var(--c3)" },
    { key: "protection", label: "Asylum and protection", color: "var(--c4)" },
    { key: "free", label: "Free movement (EU/EEA)", color: "var(--c5)" },
    { key: "other", label: "Other", color: "var(--border-strong)" },
  ];

  /*
   * How the lines are drawn. Their thickness is in proportion to the number
   * of people: the biggest flow is MAX_LINE pixels wide, one half its size
   * half as wide, and so on. Flows smaller than MIN_SHARE of the biggest are
   * not drawn (they would be thinner than a hair); the list still counts them.
   */
  const MAX_LINE = 16; // pixels on screen, for the biggest flow (less on a small map)
  const maxLine = () => (svg && svg.clientWidth ? Math.max(7, Math.min(MAX_LINE, svg.clientWidth / 50)) : MAX_LINE);
  const MIN_LINE = 0.6; // the thinnest line drawn, in pixels
  const MIN_SHARE = 0.01;
  const MAX_LINES = 80;
  const DROP_GAP = 34; // pixels between droplets on a line
  const DROP_SPEED = 46; // pixels per second
  const TOP_LIST = 10;

  const data = () => Dash.IMMIGRATION || { countries: {} };
  const shapes = () => Dash.WORLD_SHAPES;
  const anchors = () => Dash.WORLD_ANCHORS || {};
  const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const pct = (v) => (v >= 9.95 ? Math.round(v) : nf1.format(v)) + "%";

  const reducedMotion = () => (Dash.motion && Dash.motion.reduced ? Dash.motion.reduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // The name of a country: the dashboard's own list first, then the map's.
  let namesByCode = null;
  function nameOf(code) {
    if (!namesByCode) {
      namesByCode = {};
      (Dash.COUNTRIES || []).forEach((c) => (namesByCode[c.code] = c.name));
      Object.assign(namesByCode, data().names || {});
    }
    return namesByCode[code] || (shapes() && shapes().names[code]) || code;
  }

  const state = {
    kind: "net",
    dest: DEFAULT_DEST,
    hover: null, // { code } of an origin or a country under the pointer
    view: null, // the map's current window: { x, y, w, h }
    wide: false, // "Whole map": show both Europe and North America
    anim: null, // the running zoom
  };
  let root = null;
  let svg = null;
  let layers = {};
  let resizeObserver = null;
  let lastWidth = 0;

  // ---------- The numbers ----------

  const record = (code) => data().countries[code] || null;
  // The figures for a country in the current view, or { missing: "why" }.
  function flowsOf(code) {
    const rec = record(code);
    const part = rec && rec[state.kind];
    if (!part) {
      if (state.kind === "net") {
        return {
          missing:
            "No figures on foreigners moving away from " + nameOf(code) + " by citizenship in the sources this page uses, so net immigration can't be worked out. " +
            (rec && rec.immigrants ? "Switch to All arrivals to see who came." : ""),
        };
      }
      const what = state.kind === "asylum" ? "asylum applications" : "immigrants by country of origin";
      return { missing: "No figures on " + what + " for " + nameOf(code) + " in the sources this page uses." };
    }
    return part;
  }
  function originsOf(part) {
    if (!part || !part.origins) return [];
    return Object.entries(part.origins)
      .filter(([code, n]) => n > 0 && code !== state.dest)
      .sort((a, b) => b[1] - a[1]);
  }
  const period = (part) => (part.first === part.last ? String(part.first) : part.first + "–" + part.last);
  // How many years have a figure (a source can skip a year; the note then says so).
  const yearsIn = (part) => (part.years ? Object.keys(part.years).length : part.last - part.first + 1);

  // ---------- Building the page (once) ----------

  function build(container) {
    root = container;
    root.innerHTML = `
      <p class="metric-description">Click a country in Europe or North America to see where the people who moved there since 2020 came from.
      Each line runs from a country of origin to the country you picked, and the thicker the line, the more people.
      Net immigration is the people who moved in minus the people who moved away; All arrivals counts everyone who came; Asylum seekers counts asylum applications.
      Drag the map to move around, and scroll or use the + and − buttons to zoom.</p>

      <div class="im-toolbar">
        <span class="setting-label" id="im-kind-label">Show</span>
        <div class="segmented" id="im-kind" role="group" aria-labelledby="im-kind-label"></div>
        <label class="im-pick">
          <span class="visually-hidden">Country</span>
          <span class="select-button"><select id="im-dest"></select><span class="chevron-slot"></span></span>
        </label>
      </div>

      <div class="im-grid">
        <section class="card im-map-card" aria-labelledby="im-map-title">
          <div class="card-title">
            <h2 id="im-map-title">Where they came from</h2>
            <p class="card-sub" id="im-map-sub"></p>
          </div>
          <div class="im-map-box" id="im-map-box">
            <svg class="im-map" id="im-map" role="img" aria-labelledby="im-map-title im-map-sub" focusable="false"></svg>
            <div class="im-tip" id="im-tip" role="status" hidden></div>
            <p class="im-map-empty" id="im-map-empty" hidden></p>
            <div class="im-map-tools">
              <button type="button" class="button im-zoom" id="im-zoom-in" aria-label="Zoom in">+</button>
              <button type="button" class="button im-zoom" id="im-zoom-out" aria-label="Zoom out">−</button>
              <button type="button" class="button im-wide" id="im-wide" aria-pressed="false">Whole map</button>
            </div>
          </div>
          <div class="im-key" id="im-key" aria-label="Line thickness key"></div>
          <p class="card-note" id="im-map-note"></p>
        </section>

        <aside class="card im-side" aria-labelledby="im-side-title">
          <div class="im-side-head">
            <p class="setting-label" id="im-side-kind"></p>
            <h2 class="im-side-title" id="im-side-title"></h2>
          </div>
          <p class="im-missing" id="im-missing" hidden></p>
          <div class="im-tiles" id="im-tiles"></div>
          <section class="im-block" aria-labelledby="im-top-title">
            <h3 class="im-block-title" id="im-top-title">Biggest countries of origin</h3>
            <ol class="im-top" id="im-top"></ol>
          </section>
          <section class="im-block" aria-labelledby="im-pie-title">
            <h3 class="im-block-title" id="im-pie-title">Why immigrants came</h3>
            <div class="im-pie-wrap" id="im-pie-wrap"></div>
          </section>
          <section class="im-block im-sources" aria-labelledby="im-src-title">
            <h3 class="im-block-title" id="im-src-title">Sources</h3>
            <ul class="im-src" id="im-src"></ul>
          </section>
        </aside>
      </div>`;

    // Immigrants / Asylum seekers
    const kinds = $("im-kind");
    KINDS.forEach((k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.kind = k.key;
      b.textContent = k.label;
      b.addEventListener("click", () => setKind(k.key, true));
      kinds.appendChild(b);
    });

    // The same countries as the map, in a list (for keyboards and screen readers).
    const pick = $("im-dest");
    const options = Array.from(CLICKABLE)
      .filter((c) => shapes().shapes[c] || record(c))
      .map((c) => ({ code: c, name: nameOf(c) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    pick.innerHTML = options.map((o) => '<option value="' + o.code + '">' + esc(o.name) + "</option>").join("");
    pick.addEventListener("change", () => setDest(pick.value, true));
    root.querySelector(".chevron-slot").innerHTML = Dash.icon("chevron");

    $("im-wide").addEventListener("click", () => {
      state.wide = !state.wide;
      $("im-wide").setAttribute("aria-pressed", String(state.wide));
      $("im-wide").textContent = state.wide ? "Zoom to the flows" : "Whole map";
      clearFlows();
      zoomTo(targetView(originsOf(flowsOf(state.dest))), drawFlows);
    });
    $("im-zoom-in").addEventListener("click", () => zoomBy(1 / 1.6));
    $("im-zoom-out").addEventListener("click", () => zoomBy(1.6));

    buildMap();
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(SVG, name);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  }

  function buildMap() {
    svg = $("im-map");
    const s = shapes();
    svg.innerHTML = "";
    const defs = el("defs", {}, svg);
    layers = {
      defs,
      sea: el("g", { class: "im-sea" }, svg),
      land: el("g", { class: "im-land" }, svg),
      lines: el("g", { class: "im-lines" }, svg),
      drops: el("g", { class: "im-drops" }, svg),
      marks: el("g", { class: "im-marks" }, svg),
    };
    // The sea goes on past the edge of the world: you can drag the map.
    layers.sea.innerHTML = Dash.mapSea([-s.width, -s.width, 3 * s.width, 3 * s.width], Object.values(s.shapes).join(""));
    Object.entries(s.shapes).forEach(([code, d]) => {
      const p = el("path", { d, "data-code": code }, layers.land);
      if (CLICKABLE.has(code)) p.classList.add("is-pickable");
    });
    // The outline of the country you picked, and its pulsing dot.
    layers.outline = el("path", { class: "im-outline" }, layers.marks);
    layers.pulse = el("circle", { class: "im-pulse", r: 3 }, layers.marks);
    layers.dot = el("circle", { class: "im-dot", r: 2.5 }, layers.marks);

    svg.addEventListener("click", (e) => {
      // The end of a drag is not a click on a country.
      if (justDragged) {
        justDragged = false;
        return;
      }
      const code = e.target.closest("[data-code]") && e.target.closest("[data-code]").dataset.code;
      if (code && CLICKABLE.has(code)) setDest(code, true);
    });
    svg.addEventListener("pointerdown", startDrag);
    svg.addEventListener("pointermove", (e) => (drag ? moveDrag(e) : onPointer(e)));
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);
    svg.addEventListener("pointerleave", () => drag || showTip(null));
    svg.addEventListener("wheel", onWheel, { passive: false });

    resizeObserver = new ResizeObserver(() => {
      const w = svg.clientWidth;
      if (w && Math.abs(w - lastWidth) > 2) {
        lastWidth = w;
        drawFlows();
      }
    });
    resizeObserver.observe(svg);
  }

  // ---------- The map's window (zoom) ----------

  /*
   * The part of the world to show. Normally: the continent of the picked
   * country, widened to take in the countries that 85% of its newcomers came
   * from. "Whole map" shows both Europe and North America as well.
   * Boxes are [left, top, right, bottom] in map units (see js/data/world-shapes.js).
   */
  const EUROPE_BOX = [418, 18, 628, 152];
  const AMERICA_BOX = [40, 6, 335, 236];
  const continentBox = (code) => (NORTH_AMERICA.includes(code) ? AMERICA_BOX : EUROPE_BOX);

  function targetView(origins) {
    let [x0, y0, x1, y1] = continentBox(state.dest);
    const grow = (b) => {
      x0 = Math.min(x0, b[0]);
      y0 = Math.min(y0, b[1]);
      x1 = Math.max(x1, b[2]);
      y1 = Math.max(y1, b[3]);
    };
    if (state.wide) {
      grow(EUROPE_BOX);
      grow(AMERICA_BOX);
    }
    const a = anchors();
    const total = origins.reduce((s, o) => s + o[1], 0);
    let sum = 0;
    for (const [code, n] of origins) {
      if (sum >= total * 0.85) break;
      sum += n;
      const p = a[code];
      if (p) grow([p[0] - 22, p[1] - 16, p[0] + 22, p[1] + 16]);
    }
    // Keep the map's shape the same as the box it sits in.
    const box = svg.getBoundingClientRect();
    const ratio = box.width && box.height ? box.width / box.height : 16 / 10;
    let w = x1 - x0;
    let h = y1 - y0;
    if (w / h > ratio) {
      const nh = w / ratio;
      y0 -= (nh - h) / 2;
      h = nh;
    } else {
      const nw = h * ratio;
      x0 -= (nw - w) / 2;
      w = nw;
    }
    return { x: x0, y: y0, w, h };
  }

  function setViewBox(v) {
    state.view = v;
    svg.setAttribute("viewBox", [v.x, v.y, v.w, v.h].map((n) => Math.round(n * 10) / 10).join(" "));
  }

  // Glides from the current window to the new one.
  function zoomTo(target, after) {
    if (state.anim) cancelAnimationFrame(state.anim);
    const from = state.view;
    if (!from || reducedMotion()) {
      setViewBox(target);
      after();
      return;
    }
    const start = performance.now();
    const ms = 650;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const t = Math.min(1, (now - start) / ms);
      const k = ease(t);
      setViewBox({
        x: from.x + (target.x - from.x) * k,
        y: from.y + (target.y - from.y) * k,
        w: from.w + (target.w - from.w) * k,
        h: from.h + (target.h - from.h) * k,
      });
      if (t < 1) state.anim = requestAnimationFrame(step);
      else {
        state.anim = null;
        after();
      }
    };
    state.anim = requestAnimationFrame(step);
  }

  // ---------- Moving around: drag to pan, scroll or +/− to zoom ----------

  const WORLD = () => ({ w: shapes().width || 1000, h: shapes().height || 441 });
  const MIN_VIEW_W = 50; // the closest zoom, in map units across
  let drag = null; // { id, x, y, view, moved }
  let justDragged = false;
  let redrawTimer = 0;

  // Keeps the window from drifting off the map, and its zoom within limits.
  function clampView(v) {
    const world = WORLD();
    const ratio = v.w / v.h;
    let w = Math.max(MIN_VIEW_W, Math.min(v.w, world.w * 1.2));
    const h = w / ratio;
    const x = Math.max(-w / 2, Math.min(v.x + (v.w - w) / 2, world.w - w / 2));
    const y = Math.max(-h / 2, Math.min(v.y + (v.h - h) / 2, world.h - h / 2));
    return { x, y, w, h };
  }

  // Lines keep their width in pixels, so they are redrawn once zooming stops.
  function redrawSoon() {
    clearTimeout(redrawTimer);
    redrawTimer = setTimeout(drawFlows, 140);
  }

  function startDrag(e) {
    // Mouse and pen only; on a touch screen a swipe keeps scrolling the page.
    if (e.button !== 0 || e.pointerType === "touch" || !state.view) return;
    if (state.anim) {
      cancelAnimationFrame(state.anim);
      state.anim = null;
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, view: Object.assign({}, state.view), moved: false };
  }

  function moveDrag(e) {
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      svg.setPointerCapture(drag.id);
      svg.classList.add("is-dragging");
      showTip(null);
    }
    const upp = drag.view.w / (svg.clientWidth || 1);
    setViewBox(clampView({ x: drag.view.x - dx * upp, y: drag.view.y - dy * upp, w: drag.view.w, h: drag.view.h }));
  }

  function endDrag() {
    if (!drag) return;
    if (drag.moved) {
      justDragged = true;
      // A click only follows a pointerup on the same element; don't block the next real one.
      setTimeout(() => (justDragged = false), 0);
      svg.classList.remove("is-dragging");
    }
    drag = null;
  }

  // Zooms by `factor` (below 1 = closer) around a point on the map (default: the middle).
  function zoomView(v, factor, fx, fy) {
    const px = v.x + v.w * fx;
    const py = v.y + v.h * fy;
    const w = v.w * factor;
    const h = v.h * factor;
    return clampView({ x: px - w * fx, y: py - h * fy, w, h });
  }

  function onWheel(e) {
    if (!state.view) return;
    e.preventDefault();
    if (state.anim) {
      cancelAnimationFrame(state.anim);
      state.anim = null;
    }
    const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const factor = Math.exp(Math.max(-1, Math.min(1, e.deltaY * lines * 0.0015)));
    const box = svg.getBoundingClientRect();
    setViewBox(zoomView(state.view, factor, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height));
    showTip(null);
    redrawSoon();
  }

  function zoomBy(factor) {
    if (!state.view) return;
    zoomTo(zoomView(state.view, factor, 0.5, 0.5), drawFlows);
  }

  // Map units per pixel on screen, so lines keep their size in pixels at any zoom.
  const unitsPerPx = () => (state.view && svg.clientWidth ? state.view.w / svg.clientWidth : 1);

  // ---------- Drawing the flows ----------

  // A gentle arc from a to b, bowing upwards (like a flight path).
  function arc(a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy) || 1;
    let nx = -dy / dist;
    let ny = dx / dist;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const bend = Math.min(dist * 0.22, 60);
    const cx = (a[0] + b[0]) / 2 + nx * bend;
    const cy = (a[1] + b[1]) / 2 + ny * bend;
    const r = (n) => Math.round(n * 10) / 10;
    return "M" + r(a[0]) + "," + r(a[1]) + "Q" + r(cx) + "," + r(cy) + " " + r(b[0]) + "," + r(b[1]);
  }

  function clearFlows() {
    layers.lines.innerHTML = "";
    layers.drops.innerHTML = "";
    layers.defs.innerHTML = "";
  }

  function drawFlows() {
    if (!svg || !state.view) return;
    clearFlows();
    const part = flowsOf(state.dest);
    const origins = originsOf(part);
    const to = anchors()[state.dest];
    if (!origins.length || !to) return;
    const u = unitsPerPx();
    const max = origins[0][1];
    const shown = origins.filter(([code, n], i) => i < MAX_LINES && n >= max * MIN_SHARE && anchors()[code]);
    // Smallest first, so the big lines sit underneath and the thin ones stay visible.
    shown.slice().reverse().forEach(([code, n]) => {
      const from = anchors()[code];
      const d = arc(from, to);
      const px = Math.max(MIN_LINE, (maxLine() * n) / max);
      const id = "im-grad-" + code;
      // The line fades in from the country of origin and is strongest at the destination.
      const g = el("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: from[0], y1: from[1], x2: to[0], y2: to[1] }, layers.defs);
      el("stop", { offset: "0", class: "im-grad-start" }, g);
      el("stop", { offset: "1", class: "im-grad-end" }, g);
      const line = el("path", { d, class: "im-line", "data-origin": code, stroke: "url(#" + id + ")" }, layers.lines);
      line.style.strokeWidth = px * u;
      // The droplets: round dots on the same path, moving towards the destination.
      const drop = el("path", { d, class: "im-drop", "data-origin": code }, layers.drops);
      const gap = DROP_GAP * u;
      const size = Math.max(2.2, Math.min(px * 0.75 + 1.6, 10)) * u;
      drop.style.strokeWidth = size;
      drop.style.strokeDasharray = "0 " + gap;
      if (!reducedMotion()) {
        const length = line.getTotalLength ? line.getTotalLength() : 100;
        // Start each line at a different point so the droplets don't march in step.
        const offset = (length * 0.37) % gap;
        drop.animate([{ strokeDashoffset: -offset }, { strokeDashoffset: -offset - gap }], {
          duration: (DROP_GAP / DROP_SPEED) * 1000,
          iterations: Infinity,
          easing: "linear",
        });
      }
    });
    // The destination: a dot with a ring that keeps pulsing outwards.
    layers.dot.setAttribute("cx", to[0]);
    layers.dot.setAttribute("cy", to[1]);
    layers.dot.setAttribute("r", 3.2 * u);
    layers.pulse.setAttribute("cx", to[0]);
    layers.pulse.setAttribute("cy", to[1]);
    layers.pulse.getAnimations().forEach((a) => a.cancel());
    if (!reducedMotion()) {
      layers.pulse.animate(
        [
          { r: 3 * u, opacity: 0.7 },
          { r: 16 * u, opacity: 0 },
        ],
        { duration: 1800, iterations: Infinity, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    } else layers.pulse.setAttribute("r", 3 * u);
  }

  // Colours the land: the picked country, the countries people came from, the rest.
  function paintLand() {
    const part = flowsOf(state.dest);
    const origins = originsOf(part);
    const max = origins.length ? origins[0][1] : 1;
    const share = {};
    origins.forEach(([code, n]) => (share[code] = n / max));
    // Net view: countries more people left for than came from.
    const losses = (!part.missing && part.losses) || {};
    layers.land.querySelectorAll("path").forEach((p) => {
      const code = p.dataset.code;
      p.classList.toggle("is-dest", code === state.dest);
      p.classList.toggle("is-loss", code !== state.dest && losses[code] > 0);
      const s = share[code];
      p.classList.toggle("is-origin", s != null);
      // Stronger tint for the countries more people came from (square root, so small ones still show).
      p.style.setProperty("--im-tint", s != null ? Math.round(14 + 66 * Math.sqrt(s)) + "%" : null);
      if (s == null) p.style.removeProperty("--im-tint");
    });
    const d = shapes().shapes[state.dest];
    layers.outline.setAttribute("d", d || "");
  }

  // ---------- The box next to the pointer ----------

  function onPointer(e) {
    const t = e.target.closest("[data-code], [data-origin]");
    if (!t) return showTip(null);
    const code = t.dataset.origin || t.dataset.code;
    showTip(code, e);
  }

  function showTip(code, e) {
    const tip = $("im-tip");
    layers.lines.querySelectorAll(".is-hover").forEach((l) => l.classList.remove("is-hover"));
    if (!code) {
      tip.hidden = true;
      svg.classList.remove("has-hover");
      return;
    }
    const part = flowsOf(state.dest);
    const k = kindOf(state.kind);
    let html = "";
    if (code === state.dest) {
      html =
        '<p class="im-tip-name">' + esc(nameOf(code)) + "</p>" +
        (part.missing ? '<p class="im-tip-text">' + esc(part.missing) + "</p>" : '<p class="im-tip-text">' + nf.format(part.total) + " " + k.noun + ", " + period(part) + "</p>");
    } else {
      const n = part.origins ? part.origins[code] : null;
      html = '<p class="im-tip-name">' + esc(nameOf(code)) + (n ? " → " + esc(nameOf(state.dest)) : "") + "</p>";
      if (n) {
        html += '<p class="im-tip-value">' + nf.format(n) + '</p><p class="im-tip-text">' + k.noun + ", " + period(part) + " · " + pct((n / part.total) * 100) + " of all</p>";
        const line = layers.lines.querySelector('[data-origin="' + code + '"]');
        if (line) {
          line.classList.add("is-hover");
          svg.classList.add("has-hover");
        }
      } else if (part.losses && part.losses[code]) {
        html +=
          '<p class="im-tip-value">−' + nf.format(part.losses[code]) + '</p><p class="im-tip-text">More of its citizens moved away from ' + esc(nameOf(state.dest)) +
          " than arrived, " + period(part) + "</p>";
      } else if (!part.missing) {
        html += '<p class="im-tip-text">No ' + k.noun + " to " + esc(nameOf(state.dest)) + " recorded from here, " + period(part) + "</p>";
      }
      if (CLICKABLE.has(code)) html += '<p class="im-tip-hint">Click to see arrivals in ' + esc(nameOf(code)) + "</p>";
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const box = $("im-map-box").getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    tip.style.left = Math.max(4, Math.min(x + 14, box.width - w - 4)) + "px";
    tip.style.top = Math.max(4, y + 16 + h > box.height ? y - h - 12 : y + 16) + "px";
  }

  // ---------- The panel on the right ----------

  function renderSide() {
    const k = kindOf(state.kind);
    const part = flowsOf(state.dest);
    const rec = record(state.dest) || {};
    $("im-side-kind").textContent = k.label;
    $("im-side-title").textContent = nameOf(state.dest);
    const missing = $("im-missing");
    missing.hidden = !part.missing;
    missing.textContent = part.missing || "";

    // The headline numbers.
    const pop = rec.population;
    const tiles = [];
    if (!part.missing) {
      tiles.push(tile("Since 2020", nf.format(part.total), k.noun + ", " + period(part)));
      if (state.kind === "net") tiles.push(tile("Arrived / left", compact.format(part.arrived) + " / " + compact.format(part.left), "foreigners, " + period(part)));
      if (pop && pop.value) {
        const perYear = (part.total / yearsIn(part) / pop.value) * 1000;
        tiles.push(tile("Per 1,000 inhabitants", nf1.format(perYear), "a year on average, " + period(part)));
        tiles.push(tile("Per 1,000, all years", nf1.format((part.total / pop.value) * 1000), "in total, " + period(part)));
      } else {
        tiles.push(tile("Per 1,000 inhabitants", "No data", "No population figure for this country", true));
      }
      const last = part.years && part.years[part.last];
      if (last != null) tiles.push(tile("In " + part.last, nf.format(last), pop && pop.value ? nf1.format((last / pop.value) * 1000) + " per 1,000 inhabitants" : k.noun));
    }
    $("im-tiles").innerHTML = tiles.join("");

    // The biggest countries of origin, with a bar for each.
    const origins = originsOf(part);
    const top = origins.slice(0, TOP_LIST);
    const max = top.length ? top[0][1] : 1;
    $("im-top").innerHTML = part.missing
      ? '<li class="im-none">No figures.</li>'
      : top
          .map(
            ([code, n]) =>
              '<li data-origin="' + code + '"><span class="im-top-name">' + esc(nameOf(code)) + '</span><span class="im-top-value">' + compact.format(n) +
              '</span><span class="im-top-bar" style="--w:' + ((n / max) * 100).toFixed(1) + '%"></span></li>',
          )
          .join("") +
        (part.noBreakdown ? '<li class="im-none">' + esc(part.noBreakdown) + "</li>" : "") +
        (part.others && top.length ? '<li class="im-top-note">Smaller countries, not listed one by one: ' + nf.format(part.others) + "</li>" : "") +
        (part.unknown && !part.noBreakdown && Math.abs(part.unknown) >= Math.abs(part.total) * 0.01
          ? '<li class="im-top-note">Country not stated or not broken down by the source: ' + nf.format(part.unknown) + "</li>"
          : "") +
        lossList(part);

    // The pie is about all immigrants, so say so when the asylum view is on.
    $("im-pie-title").textContent =
      state.kind === "asylum" ? "Why immigrants came (all immigrants, not only asylum seekers)" : state.kind === "net" ? "Why immigrants came (all arrivals, not net)" : "Why immigrants came";
    renderPie(rec.reasons);
    renderSources(rec, part);
  }

  // Net view: the countries more people left for than came from.
  function lossList(part) {
    const losses = Object.entries(part.losses || {}).sort((a, b) => b[1] - a[1]);
    if (!losses.length) return "";
    return (
      '<li class="im-top-note im-loss-title">More moved away than arrived:</li>' +
      losses
        .slice(0, 5)
        .map(([code, n]) => '<li class="im-loss" data-origin="' + code + '"><span class="im-top-name">' + esc(nameOf(code)) + '</span><span class="im-top-value">−' + compact.format(n) + "</span></li>")
        .join("")
    );
  }

  function tile(label, value, sub, isNone) {
    return (
      '<div class="im-tile"><p class="im-tile-label">' + esc(label) + '</p><p class="im-tile-value' + (isNone ? " im-none" : "") + '">' + esc(value) +
      '</p><p class="im-tile-sub">' + esc(sub) + "</p></div>"
    );
  }

  // A small doughnut chart of why immigrants came, with its key.
  function renderPie(reasons) {
    const wrap = $("im-pie-wrap");
    if (!reasons || reasons.missing || !reasons.parts) {
      wrap.innerHTML = '<p class="im-none">' + esc((reasons && reasons.missing) || "No figures on why immigrants came to " + nameOf(state.dest) + ".") + "</p>";
      return;
    }
    const parts = REASONS.map((r) => Object.assign({ value: reasons.parts[r.key] || 0 }, r)).filter((r) => r.value > 0);
    const total = parts.reduce((s, r) => s + r.value, 0);
    const R = 40;
    const r0 = 24;
    let angle = -Math.PI / 2;
    const slices = parts
      .map((p) => {
        const a = (p.value / total) * Math.PI * 2;
        const path = slice(50, 50, R, r0, angle, angle + a);
        angle += a;
        return '<path d="' + path + '" style="fill:' + p.color + '"><title>' + esc(p.label) + ": " + pct((p.value / total) * 100) + "</title></path>";
      })
      .join("");
    wrap.innerHTML =
      '<div class="im-pie"><svg viewBox="0 0 100 100" role="img" aria-label="' + esc(parts.map((p) => p.label + " " + pct((p.value / total) * 100)).join(", ")) + '">' + slices +
      '</svg><ul class="im-pie-key">' +
      parts
        .map((p) => '<li><span class="im-swatch" style="background:' + p.color + '"></span><span class="im-pie-label">' + esc(p.label) + '</span><span class="im-pie-value">' + pct((p.value / total) * 100) + "</span></li>")
        .join("") +
      "</ul></div>" +
      '<p class="im-pie-note">' + esc(reasons.label || "") + (reasons.label ? " · " : "") + nf.format(total) + " people, " + period(reasons) + ". " + esc(reasons.note || "") + "</p>";
  }

  // One slice of a doughnut, from angle a0 to a1.
  function slice(cx, cy, R, r, a0, a1) {
    if (a1 - a0 >= Math.PI * 2 - 1e-6) a1 = a0 + Math.PI * 2 - 1e-4;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)].map((n) => n.toFixed(2)).join(" ");
    return "M" + p(R, a0) + "A" + R + " " + R + " 0 " + large + " 1 " + p(R, a1) + "L" + p(r, a1) + "A" + r + " " + r + " 0 " + large + " 0 " + p(r, a0) + "Z";
  }

  function renderSources(rec, part) {
    const items = [];
    const link = (s) => (s.sourceUrl ? '<a href="' + esc(s.sourceUrl) + '" target="_blank" rel="noopener">' + esc(s.source) + "</a>" : esc(s.source));
    if (part && !part.missing) items.push("<li><b>" + esc(kindOf(state.kind).label) + "</b>: " + link(part) + ", " + period(part) + ". " + esc(part.note || "") + "</li>");
    else items.push("<li><b>" + esc(kindOf(state.kind).label) + "</b>: " + esc(part.missing) + "</li>");
    if (rec.population) items.push("<li><b>Population</b>: " + link(rec.population) + ", " + rec.population.year + "</li>");
    else items.push("<li><b>Population</b>: no figure</li>");
    if (rec.reasons && !rec.reasons.missing) items.push("<li><b>Why they came</b>: " + link(rec.reasons) + ", " + period(rec.reasons) + "</li>");
    else items.push("<li><b>Why they came</b>: no figures</li>");
    $("im-src").innerHTML = items.join("");
  }

  // ---------- Everything together ----------

  function renderKey(part, origins) {
    const key = $("im-key");
    if (part.missing || !origins.length) {
      key.innerHTML = "";
      return;
    }
    const max = origins[0][1];
    // Three example thicknesses: the biggest flow, half of it and a tenth of it.
    const rows = [1, 0.5, 0.1].map((f) => {
      const px = Math.max(MIN_LINE, maxLine() * f);
      return '<li><svg width="44" height="18" aria-hidden="true"><line x1="2" y1="9" x2="42" y2="9" style="stroke-width:' + px + 'px"/></svg>' + compact.format(max * f) + "</li>";
    });
    key.innerHTML = '<p class="setting-label">Line thickness</p><ul>' + rows.join("") + '</ul><p class="im-key-drops"><span class="im-key-drop" aria-hidden="true"></span>Droplets run towards ' + esc(nameOf(state.dest)) + "</p>";
  }

  function update() {
    const k = kindOf(state.kind);
    root.querySelectorAll("#im-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === state.kind)));
    $("im-dest").value = state.dest;
    const part = flowsOf(state.dest);
    const origins = originsOf(part);
    $("im-map-title").textContent =
      state.kind === "net"
        ? "Net immigration to " + nameOf(state.dest) + ", by where people came from"
        : (state.kind === "asylum" ? "Where asylum seekers in " : "Where immigrants to ") + nameOf(state.dest) + " came from";
    $("im-map-sub").textContent = part.missing
      ? "No figures"
      : state.kind === "net"
        ? nf.format(part.arrived) + " foreigners arrived and " + nf.format(part.left) + " left, " + period(part) + ": " + nf.format(part.total) +
          " net, by citizenship. Line thickness shows the net gain from each country."
        : nf.format(part.total) + " " + k.noun + ", " + period(part) + ", by " + (part.by || "country of origin") + ". Line thickness shows the number of people.";
    const drawn = origins.filter(([, n], i) => i < MAX_LINES && n >= (origins[0] ? origins[0][1] : 0) * MIN_SHARE).length;
    const notes = [];
    if (!part.missing) {
      if (part.note) notes.push(part.note);
      if (part.losses && Object.keys(part.losses).length) notes.push("Countries shaded red: more of their citizens moved away than arrived, so no line is drawn from them.");
      if (origins.length > drawn) notes.push("The " + drawn + " biggest countries of origin are drawn; the smaller ones are too thin to see but are counted in the numbers.");
    }
    $("im-map-note").textContent = notes.join(" ");
    const empty = $("im-map-empty");
    const emptyText = part.missing || part.noBreakdown || "";
    empty.hidden = !emptyText;
    empty.textContent = emptyText;
    renderKey(part, origins);
    paintLand();
    renderSide();
    clearFlows();
    zoomTo(targetView(origins), drawFlows);
  }

  function setKind(key, fromClick) {
    const k = kindOf(key).key;
    if (k === state.kind && root) return;
    state.kind = k;
    if (!root) return;
    update();
    if (fromClick && Dash.immigration.onChange) Dash.immigration.onChange();
  }

  function setDest(code, fromClick) {
    if (!CLICKABLE.has(code) || (code === state.dest && root)) return;
    state.dest = code;
    if (!root) return;
    showTip(null);
    update();
    if (fromClick && Dash.immigration.onChange) Dash.immigration.onChange();
  }

  Dash.immigration = {
    get kind() {
      return state.kind;
    },
    get dest() {
      return state.dest;
    },
    setKind: (k) => setKind(k, false),
    setDest: (c) => setDest(c, false),
    // Draws the page into `container` (builds it the first time).
    render(container) {
      if (!root) build(container);
      update();
    },
    onChange: null, // set by js/app.js to save the view and country in the page address
  };
})();
