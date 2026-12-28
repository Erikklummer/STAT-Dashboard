/*
 * denmark-maps.js — "Denmark maps": a new map of Denmark every day, and a
 * gallery of them all (Erik, Dec 2026).
 *
 * The idea is the template. Whatever a map is about (wind turbines, forests,
 * street names, distances), it is drawn by the same code in the same place:
 * the same outline of Denmark with Bornholm in its box, the same colours, the
 * same five steps, and beside it the same panel (key, headline number, one
 * finding, most and fewest by municipality, your municipality, source). A new
 * map is only new data; it can't have a design of its own.
 *
 * Four kinds of map share the template:
 *   dots    one dot per thing (up to five groups, one colour each)
 *   lines   roads, railways, power lines
 *   grid    small squares in five steps (or named categories, cat: 1)
 *   areas   the 98 municipalities in five steps
 *
 * Data (made by tools/denmark-maps, loaded only when the page is opened):
 *   js/data/denmark/shapes.js      the municipalities' outlines
 *   js/data/denmark/catalogue.js   every map's words and its number for each
 *                                  municipality, and the order of the days
 *   js/data/denmark/maps/<id>.js   the dots, lines or squares of one map
 * The coasts of Germany, Sweden and Norway: js/data/map-neighbours.js.
 * All positions are whole numbers from 0 to 65535 in a 360 × 360 km square
 * (UTM zone 32), so 1 is about 5.5 metres.
 *
 * Which map is today's: the days since `start` in the catalogue, counted in
 * Danish time, walk through `order`; after the last map it starts over.
 */
window.Dash = window.Dash || {};

(function () {
  const VERSION = "2"; // raise when the data files change
  const SIZE = 65535;
  const TOPIC = "denmark";
  const DATA = "js/data/denmark/";

  /* ---------- Small helpers ---------- */

  const el = (tag, className, text) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  };
  const css = (name) => Dash.cssColor(name) || "#888";
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const plain = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ø/g, "o").replace(/æ/g, "ae");
  const fmt = (map, v) =>
    v == null
      ? "No number"
      : map.pre + Number(v).toLocaleString("en-US", { minimumFractionDigits: map.dec, maximumFractionDigits: map.dec }).replace("-", "−") + map.suf;
  const isCount = (map) => (map.kind === "dots" || map.kind === "lines") && !map.low;

  // Base64 text -> whole numbers (two bytes each).
  function numbers(text) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Uint16Array(bytes.buffer);
  }

  /* ---------- Loading the data ---------- */

  let shapes = null;
  let cat = null;
  const loaded = {}; // map id -> its dots, lines or squares
  const waiting = {}; // file -> promise

  function script(file) {
    if (!waiting[file])
      waiting[file] = new Promise((ok, fail) => {
        const s = document.createElement("script");
        s.src = DATA + file + "?v=" + VERSION;
        s.onload = ok;
        s.onerror = () => {
          delete waiting[file];
          s.remove();
          fail(new Error("Could not load " + file));
        };
        document.head.append(s);
      });
    return waiting[file];
  }
  const ready = () => Promise.all([script("shapes.js"), script("catalogue.js")]);

  // Municipality outlines share their borders: a border is stored once.
  function readShapes(raw) {
    const p = numbers(raw.pts);
    const arcs = [];
    let at = 0;
    raw.lens.forEach((n) => {
      arcs.push(p.subarray(at * 2, (at + n) * 2));
      at += n;
    });
    const trace = (path, arc, back, start) => {
      const n = arc.length / 2;
      for (let i = 0; i < n; i++) {
        const j = back ? n - 1 - i : i;
        if (i === 0 && start) path.moveTo(arc[j * 2], arc[j * 2 + 1]);
        else path.lineTo(arc[j * 2], arc[j * 2 + 1]);
      }
    };
    const land = new Path2D();
    const areas = raw.polys.map((polys) => {
      const path = new Path2D();
      (polys || []).forEach((rings) =>
        rings.forEach((ring) => {
          ring.forEach((k, i) => trace(path, arcs[k < 0 ? ~k : k], k < 0, i === 0));
          path.closePath();
        }),
      );
      land.addPath(path);
      return path;
    });
    const inner = new Set(raw.inner);
    const borders = new Path2D();
    const coast = new Path2D();
    arcs.forEach((arc, i) => trace(inner.has(i) ? borders : coast, arc, false, true));
    const abroad = new Path2D((Dash.MAP_NEIGHBOURS || {}).denmark || "");
    shapes = { names: raw.names, codes: raw.codes, areas, land, borders, coast, abroad };
  }

  function readMap(id, raw) {
    const out = {};
    if (raw.groups) out.groups = raw.groups.map((g) => ({ label: g.label, n: g.n, names: g.names, p: numbers(g.p) }));
    if (raw.lines)
      out.lines = raw.lines.map((g) => {
        const p = numbers(g.p);
        const path = new Path2D();
        let at = 0;
        g.lens.forEach((n) => {
          for (let i = 0; i < n; i++, at++) i ? path.lineTo(p[at * 2], p[at * 2 + 1]) : path.moveTo(p[at * 2], p[at * 2 + 1]);
        });
        return { label: g.label, w: g.w, path };
      });
    if (raw.png) out.png = raw.png;
    loaded[id] = out;
  }

  // The squares come as a small grey picture: the grey level is the step.
  function readSquares(d) {
    if (!d.png || d.steps) return Promise.resolve(d);
    return new Promise((ok, fail) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        d.steps = new Uint8Array(c.width * c.height);
        for (let i = 0; i < d.steps.length; i++) d.steps[i] = Math.round(px[i * 4] / 25);
        d.size = c.width;
        d.png = null;
        ok(d);
      };
      img.onerror = fail;
      img.src = "data:image/png;base64," + d.png;
    });
  }

  function mapData(id) {
    if (cat.maps[id].kind === "areas") return Promise.resolve({});
    return script("maps/" + id + ".js").then(() => readSquares(loaded[id]));
  }

  /* ---------- Colours: the same for every map ---------- */

  const GROUPS = ["--c1", "--c2", "--c3", "--c4", "--c5", "--series-6", "--series-7", "--series-10", "--series-11"];
  function colours(map) {
    const step = [1, 2, 3, 4, 5].map((i) => css("--dk-" + i));
    const group = GROUPS.map(css);
    return { land: css("--dk-land"), border: css("--dk-border"), coast: css("--dk-coast"), text: css("--text"), muted: css("--muted"), rule: css("--border"), paper: css("--plot"), step, group, one: css("--dk-dot"), nodata: css("--map-nodata"), sea: css("--map-sea"), shore: css("--map-shore"), abroad: css("--map-abroad"), ink: css("--map-sea-ink"), line: css("--map-line"), shade: css("--map-shade"), map };
  }
  const single = (map) => !map.key || map.key.length < 2;
  // The colour of part i of a map (a group of dots, a kind of line, a step).
  function partColour(map, c, i) {
    if (map.kind === "grid" && !map.cat) return c.step[i];
    if (map.kind === "areas") return c.step[i];
    if (map.kind === "grid" && (map.keys || []).length === 1) return c.step[3];
    return single(map) && map.kind !== "grid" ? c.one : c.group[i];
  }
  const stepOf = (map, v) => map.breaks.filter((b) => v >= b).length;

  // The key: [{ label, colour, shape }], in the same order on every map.
  function keyOf(map, c) {
    if (map.kind === "areas") {
      const b = map.breaks;
      const f = (v) => fmt(map, v);
      const labels = ["Under " + f(b[0])];
      for (let i = 1; i < b.length; i++) labels.push(f(b[i - 1]) + " to " + f(b[i]));
      labels.push(f(b[b.length - 1]) + " or more");
      return labels.map((label, i) => ({ label, colour: c.step[i], shape: "box" })).reverse();
    }
    if (map.kind === "grid") {
      const items = map.keys.map((label, i) => ({ label, colour: partColour(map, c, i), shape: "box" })).filter((it) => it.label);
      return map.cat ? items : items.reverse();
    }
    const shape = map.kind === "lines" ? "line" : "dot";
    if (single(map)) return [{ label: map.kind === "lines" ? (map.key && map.key[0]) || map.title : map.sub.startsWith("One dot per") ? map.sub.split(/[,.]/)[0] : "One dot each", colour: c.one, shape }];
    return map.key.map((label, i) => ({ label, colour: c.group[i], shape, n: map.n && map.n[i] }));
  }

  /* ---------- Drawing a map (page, gallery and downloaded picture alike) ---------- */

  // How big a dot is depends only on how many there are.
  function dotRadius(n) {
    return n > 60000 ? 0.62 : n > 25000 ? 0.8 : n > 12000 ? 1.05 : n > 5000 ? 1.4 : n > 2000 ? 1.9 : n > 900 ? 2.4 : n > 350 ? 3 : n > 120 ? 3.8 : 4.6;
  }

  /*
   * Draws `map` on a canvas context, w × w pixels.
   * view: { k, x, y } = zoom and the top left corner (in map units).
   */
  function draw(ctx, w, map, d, c, view, thumb) {
    const v = view || { k: 1, x: 0, y: 0 };
    const s = (w / SIZE) * v.k; // pixels per map unit
    const place = () => ctx.setTransform(s, 0, 0, s, -v.x * s, -v.y * s);
    const px = w / 760; // everything is sized for a 760 pixel map
    const grow = Math.pow(v.k, 0.45);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // The sea, with a lighter rim along the coasts, and the land next door.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = c.sea;
    ctx.fillRect(0, 0, w, w);
    place();
    ctx.strokeStyle = c.shore;
    ctx.lineWidth = (7 * px * grow) / s;
    ctx.stroke(shapes.abroad);
    ctx.stroke(shapes.coast);
    ctx.fillStyle = ctx.strokeStyle = c.abroad;
    ctx.fill(shapes.abroad);
    ctx.lineWidth = 300; // closes the gap to the more exact Danish border
    ctx.stroke(shapes.abroad);
    // The land throws a small shadow, like a model on a table.
    if (!thumb) {
      const off = (2 * px * grow) / s;
      ctx.translate(off * 0.8, off);
      ctx.fillStyle = c.shade;
      ctx.fill(shapes.land, "nonzero");
      place();
    }
    ctx.fillStyle = c.land;
    if (map.kind === "areas") {
      shapes.areas.forEach((path, i) => {
        ctx.fillStyle = map.m[i] == null ? c.nodata : c.step[stepOf(map, map.m[i])];
        ctx.fill(path);
      });
    } else ctx.fill(shapes.land, "nonzero");

    if (map.kind === "grid") {
      ctx.save();
      ctx.clip(shapes.land, "nonzero");
      ctx.imageSmoothingEnabled = v.k < 2.2;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(squares(map, d, c), 0, 0, SIZE, SIZE);
      ctx.restore();
    }

    // Borders between municipalities (not on the smallest pictures).
    if (!thumb) {
      ctx.lineWidth = ((map.kind === "areas" ? 0.7 : 0.6) * px) / s;
      ctx.strokeStyle = map.kind === "areas" ? c.line : c.border;
      ctx.stroke(shapes.borders);
    }
    if (map.kind !== "grid" || !thumb) {
      ctx.lineWidth = ((thumb ? 0.5 : 0.8) * Math.max(px, 0.6)) / s;
      ctx.strokeStyle = c.coast;
      ctx.stroke(shapes.coast);
    }

    if (map.kind === "lines") {
      for (let i = d.lines.length - 1; i >= 0; i--) {
        const l = d.lines[i];
        ctx.strokeStyle = partColour(map, c, i);
        ctx.lineWidth = Math.max(thumb ? 0.7 : 0, l.w * 0.8 * px * grow) / s;
        ctx.stroke(l.path);
      }
    }

    if (map.kind === "dots") {
      const total = d.groups.reduce((a, g) => a + g.n, 0);
      const r = Math.max(thumb ? (total > 25000 ? 0.3 : 0.55) : 0.5, dotRadius(total) * px * grow * (thumb ? 1.5 : 1));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = total > 12000 ? 0.75 : 0.88;
      // Groups are mixed, a slice of each at a time, so the last one doesn't cover the rest.
      const slices = d.groups.length > 1 ? 24 : 1;
      for (let q = 0; q < slices; q++) {
        d.groups.forEach((g, i) => {
          ctx.fillStyle = partColour(map, c, i);
          ctx.beginPath();
          for (let j = q; j < g.n; j += slices) {
            const x = (g.p[j * 2] - v.x) * s;
            const y = (g.p[j * 2 + 1] - v.y) * s;
            if (x < -9 || y < -9 || x > w + 9 || y > w + 9) continue;
            if (r < 1.3) ctx.rect(x - r, y - r, r * 2, r * 2);
            else {
              ctx.moveTo(x + r, y);
              ctx.arc(x, y, r, 0, 6.2832);
            }
          }
          ctx.fill();
        });
      }
      ctx.globalAlpha = 1;
    }

    // Bornholm's box: the island lies 150 km further east.
    place();
    ctx.lineWidth = (0.8 * Math.max(px, 0.7)) / s;
    ctx.strokeStyle = c.ink;
    ctx.strokeRect(54950, 280, 7830, 9150);
    if (!thumb) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = c.ink;
      ctx.font = "400 " + Math.max(10 * px, view ? 9 * Math.min(3, window.devicePixelRatio || 1) : w / 56) + "px " + (css("--font-axis") || "monospace");
      ctx.textBaseline = "top";
      ctx.fillText("Bornholm", (54950 - v.x) * s, (9650 - v.y) * s);
      if (v.k === 1) scaleBar(ctx, w, px, c);
    }
    ctx.restore();
  }

  function scaleBar(ctx, w, px, c) {
    const len = (50 / 360) * w;
    const y = w - 16 * px;
    const x = 14 * px;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = px;
    ctx.beginPath();
    ctx.moveTo(x, y - 4 * px);
    ctx.lineTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.lineTo(x + len, y - 4 * px);
    ctx.stroke();
    ctx.fillText("50 km", x, y - 18 * px);
  }

  // The squares in the page's colours, kept until the colours change.
  function squares(map, d, c) {
    const tag = c.step.join() + c.group[0];
    if (d.painted && d.tag === tag) return d.painted;
    const cv = document.createElement("canvas");
    cv.width = cv.height = d.size;
    const ctx = cv.getContext("2d");
    const im = ctx.createImageData(d.size, d.size);
    const rgb = map.keys.map((_, i) => {
      const t = document.createElement("canvas").getContext("2d");
      t.fillStyle = partColour(map, c, i);
      t.fillRect(0, 0, 1, 1);
      return t.getImageData(0, 0, 1, 1).data;
    });
    d.steps.forEach((k, i) => {
      const col = k && rgb[k - 1];
      if (!col) return;
      im.data[i * 4] = col[0];
      im.data[i * 4 + 1] = col[1];
      im.data[i * 4 + 2] = col[2];
      im.data[i * 4 + 3] = 255;
    });
    ctx.putImageData(im, 0, 0);
    d.painted = cv;
    d.tag = tag;
    return cv;
  }

  /* ---------- Days ---------- */

  // Today's date in Denmark as "2026-12-25".
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Copenhagen", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const DAY = 86400000;
  const dayNumber = (iso) => Math.max(0, Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(cat.start + "T00:00:00Z")) / DAY));
  const isoOf = (n) => new Date(Date.parse(cat.start + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
  const mapOfDay = (n) => cat.order[n % cat.order.length];
  const longDate = (n) => new Date(isoOf(n) + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const shortDate = (n) => new Date(isoOf(n) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  /* ---------- What is on show ---------- */

  const HOME = "stat-denmark-home"; // your municipality, remembered in the browser
  const state = {
    day: null, // days since the start; null = today
    map: null, // a map picked from the gallery (id), instead of a day's
    home: null,
    theme: "All",
    query: "",
  };
  try {
    state.home = localStorage.getItem(HOME);
  } catch (e) {
    /* private window: nothing is remembered */
  }
  const dayShown = () => (state.day == null ? dayNumber(today()) : state.day);
  const idShown = () => (state.map && cat.maps[state.map] ? state.map : mapOfDay(dayShown()));

  // The address: #topic=denmark&map=forest, or &day=2026-12-25 for an earlier day.
  let asked = { map: null, day: null };
  function readParams(params) {
    asked = { map: params.get("map"), day: params.get("day") };
    applyAsked();
  }
  function applyAsked() {
    if (!cat) return;
    state.map = asked.map && cat.maps[asked.map] ? asked.map : null;
    const n = asked.day && /^\d{4}-\d\d-\d\d$/.test(asked.day) ? dayNumber(asked.day) : null;
    state.day = n != null && n < dayNumber(today()) ? n : null;
  }
  function hashOptions() {
    if (!cat) return (asked.map ? "&map=" + asked.map : "") + (asked.day ? "&day=" + asked.day : "");
    return state.map ? "&map=" + state.map : state.day != null ? "&day=" + isoOf(state.day) : "";
  }
  const link = (extra) => "#topic=" + TOPIC + (extra || "");
  const go = (extra) => (location.hash = link(extra));

  /* ---------- The page with one map ---------- */

  let page = null; // the elements of the open page
  let view = { k: 1, x: 0, y: 0 };
  let hover = -1;
  let token = 0;

  function buildPage(box) {
    box.innerHTML = "";
    const root = el("div", "dk-page");
    root.innerHTML = `
      <div class="dk-bar">
        <div class="dk-when"><span class="setting-label dk-label"></span><span class="dk-date"></span></div>
        <div class="dk-nav">
          <a class="button dk-back" hidden>Back to today's map</a>
          <div class="segmented" role="group" aria-label="Change the day">
            <button type="button" class="dk-prev">Day before</button>
            <button type="button" class="dk-today">Today</button>
            <button type="button" class="dk-next">Day after</button>
          </div>
          <button type="button" class="button dk-random">Surprise me</button>
        </div>
      </div>
      <div class="dk-grid">
        <section class="card dk-card" aria-labelledby="dk-title">
          <div class="card-title"><h2 id="dk-title"></h2><p class="card-sub"></p></div>
          <div class="dk-map">
            <canvas class="dk-main" role="img"></canvas>
            <canvas class="dk-over" aria-hidden="true"></canvas>
            <div class="dk-zoom" role="group" aria-label="Zoom">
              <button type="button" data-zoom="in" aria-label="Zoom in" title="Zoom in">+</button>
              <button type="button" data-zoom="out" aria-label="Zoom out" title="Zoom out">−</button>
              <button type="button" data-zoom="all" aria-label="Show all of Denmark" title="Show all of Denmark">${Dash.icon("fit")}</button>
            </div>
            <div class="dk-tip" hidden></div>
            <p class="dk-status" role="status"></p>
          </div>
        </section>
        <aside class="card dk-side" aria-label="About this map">
          <section><h3 class="setting-label">Key</h3><ul class="dk-key"></ul></section>
          <section class="dk-big"><p class="dk-number"></p><p class="dk-number-label"></p><p class="dk-fact"></p></section>
          <section><h3 class="setting-label dk-most-title"></h3><ol class="dk-most"></ol></section>
          <section class="dk-least-box"><h3 class="setting-label dk-least-title"></h3><ol class="dk-least"></ol></section>
          <section class="dk-home">
            <label class="setting-label" for="dk-home">Your municipality</label>
            <span class="select-button"><select id="dk-home"></select>${Dash.icon("chevron")}</span>
            <p class="dk-home-value"></p>
          </section>
          <section class="dk-source"><h3 class="setting-label">Source</h3><p></p></section>
        </aside>
      </div>
      <section class="dk-strip" aria-labelledby="dk-days-title"><h3 class="setting-label" id="dk-days-title">Earlier days</h3><div class="dk-thumbs"></div></section>
      <section class="dk-strip" aria-labelledby="dk-more-title"><h3 class="setting-label" id="dk-more-title"></h3><div class="dk-thumbs"></div></section>`;
    box.append(root);
    const $ = (s) => root.querySelector(s);
    page = { root, $, main: $(".dk-main"), over: $(".dk-over"), tip: $(".dk-tip"), wrap: $(".dk-map") };
    $(".dk-back").href = link();
    $(".dk-prev").onclick = () => go("&day=" + isoOf(dayShown() - 1));
    $(".dk-next").onclick = () => (dayShown() + 1 >= dayNumber(today()) ? go() : go("&day=" + isoOf(dayShown() + 1)));
    $(".dk-today").onclick = () => go();
    $(".dk-random").onclick = () => {
      const others = cat.order.filter((id) => id !== idShown());
      go("&map=" + others[Math.floor(Math.random() * others.length)]);
    };
    const pick = $("#dk-home");
    pick.append(new Option("Choose one", ""));
    shapes.names
      .map((name, i) => [name, shapes.codes[i]])
      .sort((a, b) => a[0].localeCompare(b[0], "da"))
      .forEach(([name, code]) => pick.append(new Option(name, code)));
    pick.onchange = () => setHome(pick.value || null);
    bindMap();
    new ResizeObserver(() => paint()).observe(page.wrap);
  }

  function setHome(code) {
    state.home = code;
    try {
      code ? localStorage.setItem(HOME, code) : localStorage.removeItem(HOME);
    } catch (e) {
      /* not remembered */
    }
    showHome();
    paintOver();
  }
  const homeIndex = () => (state.home ? shapes.codes.indexOf(state.home) : -1);

  // 1 = the highest number; ties share a place.
  const rankOf = (map, i) => 1 + map.m.filter((v) => v != null && v > map.m[i]).length;

  function showHome() {
    const map = cat.maps[page.id];
    const i = homeIndex();
    page.$("#dk-home").value = state.home || "";
    const p = page.$(".dk-home-value");
    p.textContent = "";
    if (i < 0) return p.append("Pick one and it is outlined on every map.");
    p.append(el("b", null, fmt(map, map.m[i])), " " + map.unit + (map.m[i] == null ? "" : ". Number " + rankOf(map, i) + " of 98."));
  }

  function ranking(list, map, rows) {
    list.innerHTML = "";
    const max = Math.max(...map.m.filter((v) => v != null).map(Math.abs)) || 1;
    rows.forEach((i) => {
      const li = el("li");
      const b = el("button", "dk-rank");
      b.type = "button";
      b.title = "Show " + shapes.names[i] + " on the map";
      const bar = el("span", "dk-rank-bar");
      bar.style.width = Math.max(1, (Math.abs(map.m[i]) / max) * 100) + "%";
      b.append(el("span", "dk-rank-name", shapes.names[i]), el("span", "dk-rank-value", fmt(map, map.m[i])), bar);
      const on = (x) => () => {
        hover = x;
        paintOver();
      };
      b.onmouseenter = b.onfocus = on(i);
      b.onmouseleave = b.onblur = on(-1);
      b.onclick = () => setHome(shapes.codes[i]);
      li.append(b);
      list.append(li);
    });
  }

  function keyItem(it) {
    const li = el("li");
    const mark = el("span", "dk-mark is-" + it.shape);
    mark.style.background = it.colour;
    li.append(mark, el("span", null, it.label));
    if (it.n != null) li.append(el("span", "dk-key-n", it.n.toLocaleString("en-US")));
    return li;
  }

  function show() {
    const id = idShown();
    const map = cat.maps[id];
    const { $ } = page;
    const now = dayNumber(today());
    const n = dayShown();
    const picked = Boolean(state.map);
    $(".dk-label").textContent = picked ? "From the collection" : n === now ? "Map of the day" : "Map of an earlier day";
    $(".dk-date").textContent = picked ? map.theme : longDate(n);
    $(".dk-back").hidden = !picked;
    $(".dk-nav .segmented").hidden = picked;
    $(".dk-prev").disabled = n <= 0;
    $(".dk-next").disabled = $(".dk-today").disabled = n >= now;

    if (page.id !== id) {
      view = { k: 1, x: 0, y: 0 };
      hover = -1;
      page.tip.hidden = true;
    }
    page.id = id;
    $("#dk-title").textContent = map.title;
    $(".card-sub").textContent = map.sub;
    page.main.setAttribute("aria-label", "Map of Denmark: " + map.title + ". " + map.sub + ". " + map.big.join(" ") + ".");
    $(".dk-number").textContent = map.big[0];
    $(".dk-number-label").textContent = map.big[1];
    $(".dk-fact").textContent = map.fact;
    const order = map.m.map((_, i) => i).filter((i) => map.m[i] != null).sort((a, b) => map.m[b] - map.m[a]);
    const count = isCount(map);
    const far = map.theme === "Distance";
    $(".dk-most-title").textContent = far ? "Furthest away on average" : count ? "Most " + map.unit : "Highest";
    ranking($(".dk-most"), map, order.slice(0, 5));
    $(".dk-least-box").hidden = count;
    $(".dk-least-title").textContent = far ? "Closest on average" : "Lowest";
    if (!count) ranking($(".dk-least"), map, order.slice(-3).reverse());
    $(".dk-source p").textContent = map.source + "." + (map.note ? " " + map.note : "") + (map.source.startsWith("OpenStreetMap") ? " © OpenStreetMap contributors: volunteers draw it, so a few things may be missing." : "");
    showHome();
    paintKey();

    const mine = ++token;
    const status = $(".dk-status");
    page.wrap.classList.add("is-loading");
    status.textContent = "";
    mapData(id).then(
      (d) => {
        if (mine !== token) return;
        page.data = d;
        page.wrap.classList.remove("is-loading");
        paint();
        if (!reduced()) page.main.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
      },
      () => {
        if (mine !== token) return;
        page.wrap.classList.remove("is-loading");
        page.data = null;
        page.main.getContext("2d").clearRect(0, 0, page.main.width, page.main.height);
        status.textContent = "This map could not be loaded. Check your connection and reload the page.";
      },
    );

    // The strips under the map.
    const [days, more] = page.root.querySelectorAll(".dk-strip");
    const last = [];
    for (let k = now; k >= 0 && last.length < 6; k--) if (picked || k !== n) last.push(k);
    days.hidden = !last.length;
    fillStrip(days, last.map((k) => ({ id: mapOfDay(k), top: k === now ? "Today" : shortDate(k), extra: k === now ? "" : "&day=" + isoOf(k) })));
    more.querySelector("h3").textContent = "More maps: " + map.theme;
    const same = cat.order.filter((x) => x !== id && cat.maps[x].theme === map.theme).slice(0, 6);
    more.hidden = !same.length;
    fillStrip(more, same.map((x) => ({ id: x, extra: "&map=" + x })));
  }

  function fillStrip(strip, items) {
    const row = strip.querySelector(".dk-thumbs");
    row.innerHTML = "";
    items.forEach((it) => row.append(thumb(it.id, it.extra, it.top)));
  }

  function paintKey() {
    const map = cat.maps[page.id];
    const ul = page.$(".dk-key");
    ul.innerHTML = "";
    keyOf(map, colours(map)).forEach((it) => ul.append(keyItem(it)));
  }

  function sized(canvas, w) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const n = Math.round(w * dpr);
    if (canvas.width !== n) canvas.width = canvas.height = n;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, n, n);
    return [ctx, n];
  }

  function paint() {
    if (!page || !page.data || !page.root.isConnected) return;
    const w = page.wrap.clientWidth;
    if (!w) return;
    const map = cat.maps[page.id];
    const [ctx, n] = sized(page.main, w);
    draw(ctx, n, map, page.data, colours(map), view);
    paintOver();
    page.root.querySelector('[data-zoom="out"]').disabled = page.root.querySelector('[data-zoom="all"]').disabled = view.k <= 1;
    page.wrap.classList.toggle("is-zoomed", view.k > 1);
  }

  // Your municipality and the one under the pointer, outlined on top.
  function paintOver() {
    if (!page || !page.data) return;
    const w = page.wrap.clientWidth;
    if (!w) return;
    const [ctx, n] = sized(page.over, w);
    const s = (n / SIZE) * view.k;
    ctx.lineJoin = "round";
    const ring = (i, colour, width) => {
      if (i < 0) return;
      ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
      ctx.strokeStyle = css("--plot");
      ctx.lineWidth = ((width + 2) * n) / w / s;
      ctx.stroke(shapes.areas[i]);
      ctx.strokeStyle = colour;
      ctx.lineWidth = (width * n) / w / s;
      ctx.stroke(shapes.areas[i]);
    };
    ring(homeIndex(), css("--c2"), 2);
    if (hover !== homeIndex()) ring(hover, css("--text"), 1.5);
  }

  /* ---------- Pointing, zooming and dragging ---------- */

  const probe = document.createElement("canvas").getContext("2d");
  function areaAt(x, y) {
    return shapes.areas.findIndex((path) => probe.isPointInPath(path, x, y));
  }
  function clampView() {
    view.k = Math.min(24, Math.max(1, view.k));
    const room = SIZE - SIZE / view.k;
    view.x = Math.min(room, Math.max(0, view.x));
    view.y = Math.min(room, Math.max(0, view.y));
  }
  // Zooms by `factor` around a point given as shares of the map's width and height.
  function zoomAt(fx, fy, factor) {
    const before = view.k;
    const k = Math.min(24, Math.max(1, before * factor));
    view = { k, x: view.x + (fx * SIZE) / before - (fx * SIZE) / k, y: view.y + (fy * SIZE) / before - (fy * SIZE) / k };
    clampView();
    paint();
  }

  // The nearest named dot within 9 pixels of the pointer.
  function dotAt(x, y, unit) {
    const d = page.data;
    if (!d || !d.groups || !d.groups[0].names) return null;
    let best = 9 * unit;
    let found = null;
    d.groups.forEach((g) => {
      for (let j = 0; j < g.n; j++) {
        const far = Math.hypot(g.p[j * 2] - x, g.p[j * 2 + 1] - y);
        if (far < best && g.names[j]) {
          best = far;
          found = g.names[j];
        }
      }
    });
    return found;
  }

  function bindMap() {
    const wrap = page.wrap;
    let drag = null;
    let frame = 0;
    const place = (e) => {
      const r = wrap.getBoundingClientRect();
      return { fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height, w: r.width };
    };
    const leave = () => {
      page.tip.hidden = true;
      if (hover !== -1) {
        hover = -1;
        paintOver();
      }
    };
    const point = (e) => {
      if (!page.data) return;
      const p = place(e);
      const unit = SIZE / view.k;
      const x = view.x + p.fx * unit;
      const y = view.y + p.fy * unit;
      const i = areaAt(x, y);
      if (i !== hover) {
        hover = i;
        paintOver();
      }
      const name = dotAt(x, y, unit / p.w);
      if (i < 0 && !name) return void (page.tip.hidden = true);
      const map = cat.maps[page.id];
      page.tip.innerHTML = "";
      if (name) page.tip.append(el("p", "dk-tip-name", name));
      if (i >= 0) {
        page.tip.append(el("p", name ? "dk-tip-area" : "dk-tip-name", shapes.names[i]));
        const v = el("p", "dk-tip-value");
        v.append(el("b", null, fmt(map, map.m[i])), " " + map.unit);
        page.tip.append(v);
        if (map.m[i] != null) page.tip.append(el("p", "dk-tip-area", "Number " + rankOf(map, i) + " of 98"));
      }
      page.tip.hidden = false;
      const tw = page.tip.offsetWidth;
      const th = page.tip.offsetHeight;
      const px = p.fx * p.w;
      const py = p.fy * p.w;
      page.tip.style.left = (px + 16 + tw > p.w ? px - tw - 14 : px + 16) + "px";
      page.tip.style.top = Math.max(4, Math.min(p.w - th - 4, py - th / 2)) + "px";
    };
    wrap.addEventListener("pointermove", (e) => {
      if (drag) {
        const p = place(e);
        view.x = drag.x - ((p.fx - drag.fx) * SIZE) / view.k;
        view.y = drag.y - ((p.fy - drag.fy) * SIZE) / view.k;
        clampView();
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(paint);
        return;
      }
      if (e.target.closest(".dk-zoom")) return leave();
      point(e);
    });
    wrap.addEventListener("pointerleave", () => !drag && leave());
    wrap.addEventListener("pointerdown", (e) => {
      if (e.button || view.k <= 1 || e.target.closest(".dk-zoom")) return;
      const p = place(e);
      drag = { fx: p.fx, fy: p.fy, x: view.x, y: view.y };
      wrap.setPointerCapture(e.pointerId);
      wrap.classList.add("is-dragging");
      leave();
    });
    const drop = () => {
      drag = null;
      wrap.classList.remove("is-dragging");
    };
    wrap.addEventListener("pointerup", drop);
    wrap.addEventListener("pointercancel", drop);
    wrap.addEventListener("dblclick", (e) => {
      if (e.target.closest(".dk-zoom")) return;
      const p = place(e);
      zoomAt(p.fx, p.fy, 2);
    });
    // Plain scrolling scrolls the page; pinching (or Ctrl and the wheel) zooms the map.
    wrap.addEventListener(
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const p = place(e);
        zoomAt(p.fx, p.fy, Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.012 : 0.003)));
        leave();
      },
      { passive: false },
    );
    page.$(".dk-zoom").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.zoom === "all") {
        view = { k: 1, x: 0, y: 0 };
        paint();
      } else zoomAt(0.5, 0.5, b.dataset.zoom === "in" ? 1.8 : 1 / 1.8);
    });
  }

  /* ---------- Small maps: the strips and the gallery ---------- */

  // A small map is drawn when it scrolls into view, so opening the gallery is quick.
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        seen.unobserve(en.target);
        paintThumb(en.target);
      }),
    { rootMargin: "240px" },
  );

  function paintThumb(canvas) {
    const map = cat.maps[canvas.dataset.map];
    canvas.dataset.drawn = "1";
    mapData(map.id).then(
      (d) => {
        const w = canvas.clientWidth;
        if (!w || !canvas.isConnected) return void delete canvas.dataset.drawn;
        const [ctx, n] = sized(canvas, w);
        draw(ctx, n, map, d, colours(map), null, true);
      },
      () => delete canvas.dataset.drawn,
    );
  }

  function thumb(id, extra, top) {
    const map = cat.maps[id];
    const a = el("a", "dk-thumb");
    a.href = link(extra);
    const c = el("canvas");
    c.dataset.map = id;
    c.setAttribute("aria-hidden", "true");
    a.append(c);
    if (top) a.append(el("span", "setting-label", top));
    a.append(el("span", "dk-thumb-title", map.title));
    seen.observe(c);
    return a;
  }

  // Today's map as a small picture, for the Niche start page (js/overview.js).
  // It is drawn when it scrolls into view, like the gallery's small maps.
  const mini = () =>
    ready().then(() => {
      const id = mapOfDay(dayNumber(today()));
      const canvas = el("canvas");
      canvas.dataset.map = id;
      canvas.setAttribute("aria-hidden", "true");
      seen.observe(canvas);
      return { canvas, title: cat.maps[id].title };
    });

  let gallery = null;
  function buildGallery(box) {
    box.innerHTML = "";
    const root = el("div", "dk-page dk-gallery");
    const themes = ["All"].concat(Array.from(new Set(cat.order.map((id) => cat.maps[id].theme))).sort());
    const bar = el("div", "dk-filter");
    const seg = el("div", "segmented dk-themes");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "Theme");
    themes.forEach((t) => {
      const b = el("button", null, t);
      b.type = "button";
      b.onclick = () => {
        state.theme = t;
        filter();
      };
      seg.append(b);
    });
    const search = el("label", "search-field dk-search");
    search.innerHTML = '<span class="visually-hidden">Find a map</span>' + Dash.icon("search");
    const input = el("input");
    input.type = "search";
    input.placeholder = "Find a map";
    input.oninput = () => {
      state.query = input.value;
      filter();
    };
    search.append(input);
    bar.append(seg, search);
    const count = el("p", "dk-count");
    count.setAttribute("role", "status");
    const grid = el("div", "dk-all");
    const cards = Object.values(cat.maps)
      .sort((a, b) => a.theme.localeCompare(b.theme) || a.title.localeCompare(b.title))
      .map((map) => {
        const a = thumb(map.id, "&map=" + map.id, map.theme);
        const big = el("span", "dk-thumb-big");
        big.append(el("b", null, map.big[0]), " " + map.big[1]);
        a.append(big);
        a.dataset.search = plain([map.title, map.sub, map.theme, map.unit, map.da || "", (map.key || []).join(" ")].join(" "));
        grid.append(a);
        return { a, map };
      });
    root.append(bar, count, grid);
    box.append(root);
    const filter = () => {
      seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === state.theme)));
      const words = plain(state.query.trim()).split(/\s+/);
      let n = 0;
      cards.forEach(({ a, map }) => {
        const ok = (state.theme === "All" || map.theme === state.theme) && words.every((w) => a.dataset.search.includes(w));
        a.hidden = !ok;
        if (ok) n++;
      });
      count.textContent = n === 1 ? "1 map" : n ? n + " maps" : "No map matches. Try another word or theme.";
    };
    filter();
    gallery = root;
  }

  /* ---------- Called by js/app.js and js/export.js ---------- */

  function render(box, topicId) {
    if (!cat || !shapes) {
      if (!box.querySelector(".dk-wait")) box.innerHTML = '<p class="dk-wait" role="status">Loading the maps…</p>';
      ready().then(
        () => {
          applyAsked();
          if (!box.hidden) render(box, topicId);
          const t = Dash.TOPICS.find((x) => x.id === topicId);
          if (!box.hidden && Dash.chartExport && t) Dash.chartExport.sync(t);
        },
        () => (box.innerHTML = '<p class="dk-wait" role="status">The maps could not be loaded. Check your connection and reload the page.</p>'),
      );
      return;
    }
    if (topicId === "denmark-all") {
      if (!gallery || !box.contains(gallery)) buildGallery(box);
      return;
    }
    if (!page || !box.contains(page.root)) buildPage(box);
    show();
  }

  // The map as a picture for the download editor: always the whole country.
  function exportItem() {
    if (!page || !page.data || !cat) return null;
    const map = cat.maps[page.id];
    const data = page.data;
    return {
      label: map.title,
      build: () => {
        const c = colours(map);
        const kind = { box: "box", dot: "dot", line: "line" };
        return {
          title: map.title,
          subtitle: map.sub,
          legend: single(map) && map.kind !== "grid" && map.kind !== "areas" ? [] : keyOf(map, c).map((it) => ({ label: it.label, kind: kind[it.shape], color: it.colour })),
          parts: [
            {
              el: page.main,
              picture: (box, scale) => {
                const side = Math.min(box.w, box.h);
                const image = document.createElement("canvas");
                image.width = image.height = Math.round(side * scale);
                // The squares are painted again: the editor may have changed a colour.
                if (data.painted) data.tag = null;
                draw(image.getContext("2d"), image.width, map, data, colours(map), null);
                if (data.painted) data.tag = null;
                return { image, w: side, h: side };
              },
            },
          ],
          source: map.source,
          notes: [],
          background: css("--panel"),
        };
      },
    };
  }

  document.addEventListener("themeToggle", () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!cat || !shapes) return;
        if (page && page.id) {
          paintKey();
          paint();
        }
        document.querySelectorAll(".dk-thumb canvas[data-drawn], .ov-map canvas[data-drawn]").forEach((c) => {
          delete c.dataset.drawn;
          seen.observe(c);
        });
      }),
    ),
  );

  Dash.denmarkMaps = {
    // The data files call these three.
    shapes: readShapes,
    catalogue: (c) => (cat = c),
    data: readMap,
    render,
    mini,
    readParams,
    hashOptions,
    exportItem,
  };
})();
