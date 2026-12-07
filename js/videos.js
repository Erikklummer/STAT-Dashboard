/*
 * videos.js — the "Videos" section: Erik's time-lapse videos, played right in
 * the dashboard and saved as video files.
 *
 * Erik asked for this in December 2026. The first (and so far only) video is
 * "European Population Distribution": a circle (donut) chart of each
 * country's share of Europe's people, from 1600 to today, because in the
 * 1700s France had about three times as many people as Britain and today the
 * two are about the same size. France and the UK have their own colours and a
 * panel on the right; the other big countries are grey slices with names, and
 * the rest of Europe is one "Other" slice.
 *
 * The whole frame (title, chart, numbers, source, "Chart by") is drawn on one
 * canvas, 1920 × 1080 units, so what you see is exactly what "Save as video"
 * records. The numbers are in js/data/europe-population.js
 * (made by tools/build-europe-population.js).
 *
 * To add a video: add a topic with view: "videos" in js/config.js (group
 * "Videos") and a VIDEOS entry below.
 */
window.Dash = window.Dash || {};

(function () {
  const W = 1920;
  const H = 1080;
  const CREATOR = "Chart by @Statisticus_eng";
  const OWID = "https://ourworldindata.org/grapher/population";
  const SOURCES = "https://ourworldindata.org/population-sources";

  /* ---------- The numbers ---------- */

  const D = () => Dash.EUROPE_POPULATION;
  const FIRST = 1600;
  const LAST = () => D().years[D().years.length - 1];

  // Population (thousands) of every slice in a year, fractional years joined
  // by straight lines between the years in the data.
  function at(year) {
    const d = D();
    const ys = d.years;
    const n = ys.length - 1;
    let lo = 0;
    let hi = 0;
    if (year >= ys[n]) lo = hi = n;
    else if (year > ys[0]) {
      hi = ys.findIndex((y) => y >= year);
      lo = ys[hi] === year ? hi : hi - 1;
    }
    const f = lo === hi ? 0 : (year - ys[lo]) / (ys[hi] - ys[lo]);
    const mix = (arr) => arr[lo] + (arr[hi] - arr[lo]) * f;
    const out = { total: mix(d.total), other: mix(d.other), by: {} };
    d.countries.forEach((c) => (out.by[c.code] = mix(c.values)));
    return out;
  }

  // The years where one of two countries passes the other (by straight lines).
  function crossings(a, b) {
    const d = D();
    const A = d.countries.find((c) => c.code === a).values;
    const B = d.countries.find((c) => c.code === b).values;
    const out = [];
    for (let i = 1; i < d.years.length; i++) {
      const g0 = A[i - 1] - B[i - 1];
      const g1 = A[i] - B[i];
      if (g0 === 0 || Math.sign(g0) === Math.sign(g1)) continue;
      const f = g0 / (g0 - g1);
      out.push({ year: d.years[i - 1] + f * (d.years[i] - d.years[i - 1]), leader: g1 > 0 ? a : b });
    }
    return out;
  }

  /* ---------- Formatting ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const millions = (k) => (k / 1000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " million";
  const mShort = (k) => (k / 1000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "m";
  const share = (v, total, d = 1) => ((100 * v) / total).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
  const times = (r) => r.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "×";

  /* ---------- The video: European Population Distribution ---------- */

  // The slices, clockwise from the top: France first, the UK last, so the
  // two meet at 12 o'clock. hi: one of the two story countries.
  const SLICES = [
    { code: "FRA", name: "France", hi: "--series-3" },
    { code: "ESP", name: "Spain" },
    { code: "PRT", name: "Portugal" },
    { code: "ITA", name: "Italy" },
    { code: "AUT", name: "Austria" },
    { code: "CZE", name: "Czechia" },
    { code: "DEU", name: "Germany" },
    { code: "NLD", name: "Netherlands" },
    { code: "POL", name: "Poland" },
    { code: "UKR", name: "Ukraine" },
    { code: "RUS", name: "Russia" },
    { code: "ROU", name: "Romania" },
    { code: "OTHER", name: "Other" },
    { code: "GBR", name: "United Kingdom", short: "UK", hi: "--series-4" },
  ];

  // Seconds of video per stretch of years (at normal speed): the 1600s pass
  // quickly (there are only two numbers), the 1900s slowly.
  const PACE = [
    [1600, 0],
    [1700, 3],
    [1800, 9],
    [1900, 18],
    [2023, 30.3],
  ];
  const HOLD_START = 1.2; // seconds the first frame is shown in a saved video
  const HOLD_END = 3.5; // seconds the last frame is shown in a saved video

  function timeOf(year) {
    for (let i = 1; i < PACE.length; i++) {
      const [y0, t0] = PACE[i - 1];
      const [y1, t1] = PACE[i];
      if (year <= y1 || i === PACE.length - 1) return t0 + ((Math.min(year, y1) - y0) / (y1 - y0)) * (t1 - t0);
    }
    return 0;
  }
  function yearOf(t) {
    for (let i = 1; i < PACE.length; i++) {
      const [y0, t0] = PACE[i - 1];
      const [y1, t1] = PACE[i];
      if (t <= t1 || i === PACE.length - 1) return y0 + ((Math.min(t, t1) - t0) / (t1 - t0)) * (y1 - y0);
    }
    return FIRST;
  }
  const DURATION = () => timeOf(LAST());

  // The story under the year: the text for each stretch of years, made from
  // the numbers where it quotes them.
  function captions() {
    const v = (code, y) => at(y).by[code];
    const pct = (a, b) => Math.round((100 * (b - a)) / a);
    const cross = crossings("FRA", "GBR");
    const ukPasses = cross.find((c) => c.leader === "GBR");
    const frBack = cross.find((c) => c.leader === "FRA" && c.year > 1950);
    const ukAgain = cross.filter((c) => c.leader === "GBR").pop();
    const last = LAST();
    const list = [
      { from: 1600, to: 1700, text: "In 1600 France is the biggest country in Europe: " + millions(v("FRA", 1600)) + " people, " + times(v("FRA", 1600) / v("GBR", 1600)) + " as many as the land that is now the UK." },
      { from: 1700, to: 1789, text: "Through the 1700s France has about three times as many people as Britain." },
      { from: 1789, to: 1800, text: "1789, the French Revolution: France has " + millions(v("FRA", 1789)) + " people, the UK " + millions(v("GBR", 1789)) + "." },
      { from: 1800, to: 1850, text: "The Industrial Revolution: from 1800 to 1850 the UK grows by " + pct(v("GBR", 1800), v("GBR", 1850)) + "%, France by " + pct(v("FRA", 1800), v("FRA", 1850)) + "%." },
      { from: 1850, to: Math.floor(ukPasses.year), text: "French families have fewer children much earlier than the rest of Europe, so France grows slowly and the UK catches up." },
      { from: Math.floor(ukPasses.year), to: 1914, text: "Around " + Math.round(ukPasses.year) + " the UK passes France." },
      { from: 1914, to: 1919, text: "1914 to 1918, World War I: France's population falls." },
      { from: 1919, to: 1945, text: "Between the wars France barely grows: " + millions(v("FRA", 1939)) + " people in 1939, about as many as in 1910." },
      { from: 1945, to: Math.floor(frBack.year), text: "After 1945 France's baby boom is bigger and lasts longer, and the gap to the UK closes." },
      { from: Math.floor(frBack.year), to: Math.floor(ukAgain.year), text: "From " + Math.round(frBack.year) + " to " + (Math.round(ukAgain.year) - 1) + " the two are neck and neck, France slightly ahead." },
      { from: Math.floor(ukAgain.year), to: last + 1, text: "Today the two are almost the same size: the UK " + millions(v("GBR", last)) + ", France " + millions(v("FRA", last)) + " (" + last + ")." },
    ];
    return list;
  }
  let captionList = null;
  const captionAt = (year) => {
    captionList = captionList || captions();
    return (captionList.find((c) => year >= c.from && year < c.to) || captionList[captionList.length - 1]).text;
  };

  /* ---------- Colours and fonts (from the page, so light and dark work) ---------- */

  const probe = document.createElement("canvas").getContext("2d");
  function rgb(color) {
    probe.fillStyle = "#000";
    probe.fillStyle = color;
    const v = probe.fillStyle;
    if (v.startsWith("#")) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
    return v.match(/[\d.]+/g).slice(0, 3).map(Number);
  }
  const mixColor = (a, b, f) => {
    const A = rgb(a);
    const B = rgb(b);
    return "rgb(" + A.map((x, i) => Math.round(x + (B[i] - x) * f)).join(",") + ")";
  };

  function look() {
    const css = (n) => Dash.cssColor(n);
    const s = getComputedStyle(document.documentElement);
    const font = (n, fallback) => s.getPropertyValue(n).trim() || fallback;
    const paper = css("--surface") || "#fff";
    const muted = css("--muted") || css("--text-secondary") || "#777";
    return {
      paper,
      text: css("--text") || "#222",
      muted,
      rule: css("--rule") || css("--grid") || "#ddd",
      // Two greys taking turns, so neighbouring slices can be told apart.
      greys: [mixColor(muted, paper, 0.42), mixColor(muted, paper, 0.62)],
      other: mixColor(muted, paper, 0.8),
      hi: { FRA: css("--series-3") || "#3C5E95", GBR: css("--series-4") || "#B04A4A" },
      heading: font("--font-heading", "monospace"),
      number: font("--font-number", "serif"),
      body: font("--font-body", "sans-serif"),
    };
  }

  /* ---------- Drawing one frame ---------- */

  const CX = 560;
  const CY = 585;
  const R_OUT = 330;
  const R_IN = 190;

  // The slices of a year: value, share, start and end angle.
  function slicesAt(year) {
    const a = at(year);
    let angle = -Math.PI / 2;
    return SLICES.map((s) => {
      const value = s.code === "OTHER" ? a.other : a.by[s.code];
      const sweep = (value / a.total) * Math.PI * 2;
      const out = { ...s, value, share: value / a.total, a0: angle, a1: angle + sweep, total: a.total };
      angle += sweep;
      return out;
    });
  }

  function text(ctx, str, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.fillText(str, x, y);
  }

  // Word-wraps `str` to `width`, returns the lines.
  function wrap(ctx, str, width) {
    const words = str.split(" ");
    const lines = [];
    let line = "";
    words.forEach((w) => {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > width && line) {
        lines.push(line);
        line = w;
      } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawDonut(ctx, L, slices) {
    let grey = 0;
    slices.forEach((s) => {
      if (s.a1 - s.a0 <= 0) return;
      ctx.beginPath();
      ctx.arc(CX, CY, R_OUT, s.a0, s.a1);
      ctx.arc(CX, CY, R_IN, s.a1, s.a0, true);
      ctx.closePath();
      ctx.fillStyle = s.hi ? L.hi[s.code] : s.code === "OTHER" ? L.other : L.greys[grey++ % 2];
      ctx.fill();
    });
    // Thin gaps between the slices, in the paper colour.
    ctx.strokeStyle = L.paper;
    ctx.lineWidth = 3;
    slices.forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(s.a0) * (R_IN - 1), CY + Math.sin(s.a0) * (R_IN - 1));
      ctx.lineTo(CX + Math.cos(s.a0) * (R_OUT + 1), CY + Math.sin(s.a0) * (R_OUT + 1));
      ctx.stroke();
    });
  }

  // Names outside the circle for slices of 2% or more, pushed apart so they don't overlap.
  function drawLabels(ctx, L, slices) {
    const items = slices
      .filter((s) => s.share >= 0.02 || s.hi)
      .map((s) => {
        const mid = (s.a0 + s.a1) / 2;
        const right = Math.cos(mid) >= 0;
        return { s, mid, right, y: CY + Math.sin(mid) * (R_OUT + 46) };
      });
    const GAP = 30;
    [true, false].forEach((side) => {
      const col = items.filter((i) => i.right === side).sort((a, b) => a.y - b.y);
      for (let i = 1; i < col.length; i++) col[i].y = Math.max(col[i].y, col[i - 1].y + GAP);
      const over = col.length ? col[col.length - 1].y - (CY + R_OUT + 60) : 0;
      if (over > 0) {
        col[col.length - 1].y -= over;
        for (let i = col.length - 2; i >= 0; i--) col[i].y = Math.min(col[i].y, col[i + 1].y - GAP);
      }
    });
    items.forEach(({ s, mid, right, y }) => {
      const ex = CX + Math.cos(mid) * (R_OUT + 6);
      const ey = CY + Math.sin(mid) * (R_OUT + 6);
      const dy = Math.max(-R_OUT - 50, Math.min(R_OUT + 50, y - CY));
      const reach = Math.sqrt(Math.max(0, (R_OUT + 46) ** 2 - dy * dy));
      const lx = CX + (right ? 1 : -1) * Math.max(reach, R_OUT * 0.55);
      const tx = lx + (right ? 14 : -14);
      ctx.strokeStyle = s.hi ? L.hi[s.code] : L.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(lx, y);
      ctx.lineTo(lx + (right ? 8 : -8), y);
      ctx.stroke();
      const name = s.short || s.name;
      const pct = share(s.value, s.total);
      ctx.textBaseline = "middle";
      if (s.hi) {
        text(ctx, name + " " + pct, tx, y, "700 26px " + L.body, L.hi[s.code], right ? "left" : "right");
      } else {
        text(ctx, name + " " + pct, tx, y, "500 21px " + L.body, L.muted, right ? "left" : "right");
      }
      ctx.textBaseline = "alphabetic";
    });
  }

  function drawCentre(ctx, L, year, total) {
    ctx.textBaseline = "middle";
    text(ctx, String(Math.floor(year)), CX, CY - 14, "600 112px " + L.number, L.text, "center");
    text(ctx, "Europe: " + Math.round(total / 1000) + " million", CX, CY + 62, "400 24px " + L.body, L.muted, "center");
    ctx.textBaseline = "alphabetic";
  }

  // The right panel: the story line, France vs UK, and their lines so far.
  function drawPanel(ctx, L, year, slices, top) {
    const X = 1110;
    const PW = 746;
    const fr = slices.find((s) => s.code === "FRA");
    const uk = slices.find((s) => s.code === "GBR");

    // The story line for this year (up to three lines).
    ctx.font = "500 30px " + L.body;
    const lines = wrap(ctx, captionAt(year), PW).slice(0, 3);
    lines.forEach((l, i) => text(ctx, l, X, top + 30 + i * 40, "500 30px " + L.body, L.text));

    // France vs UK.
    let y = top + 178;
    text(ctx, "FRANCE VS UNITED KINGDOM", X, y, "500 20px " + L.heading, L.muted);
    const MAX = 70000; // 70 million: both bars on one scale, the same in every year
    [fr, uk].forEach((s, i) => {
      const ry = y + 34 + i * 92;
      ctx.fillStyle = L.hi[s.code];
      ctx.fillRect(X, ry, 16, 16);
      text(ctx, s.name, X + 28, ry + 15, "600 24px " + L.body, L.text);
      text(ctx, millions(s.value), X + PW, ry + 16, "600 30px " + L.number, L.hi[s.code], "right");
      ctx.fillStyle = L.rule;
      ctx.fillRect(X, ry + 34, PW, 12);
      ctx.fillStyle = L.hi[s.code];
      ctx.fillRect(X, ry + 34, Math.max(2, (PW * s.value) / MAX), 12);
      text(ctx, share(s.value, s.total) + " of Europe", X, ry + 74, "400 20px " + L.body, L.muted);
    });
    const r = fr.value / uk.value;
    const gap = Math.abs(fr.value - uk.value);
    const ratio =
      gap < 50
        ? "France and the UK are the same size"
        : Math.max(r, 1 / r) < 1.15
          ? (r > 1 ? "France has " : "The UK has ") + millions(gap) + " more people than " + (r > 1 ? "the UK" : "France")
          : r > 1
            ? "France has " + times(r) + " as many people as the UK"
            : "The UK has " + times(1 / r) + " as many people as France";
    text(ctx, ratio, X, y + 246, "600 24px " + L.body, L.text);

    // Their populations so far, 1600 to now.
    const gx = X + 52;
    const gw = PW - 52;
    const gy = y + 290;
    const gh = 172;
    const d = D();
    const px = (yr) => gx + ((yr - FIRST) / (LAST() - FIRST)) * gw;
    const py = (k) => gy + gh - (k / MAX) * gh;
    ctx.lineWidth = 1;
    ctx.strokeStyle = L.rule;
    [0, 20000, 40000, 60000].forEach((k) => {
      ctx.beginPath();
      ctx.moveTo(gx, Math.round(py(k)) + 0.5);
      ctx.lineTo(gx + gw, Math.round(py(k)) + 0.5);
      ctx.stroke();
      ctx.textBaseline = "middle";
      text(ctx, k / 1000 + "m", gx - 10, py(k), "400 16px " + L.heading, L.muted, "right");
      ctx.textBaseline = "alphabetic";
    });
    [1600, 1700, 1800, 1900, 2000].forEach((yr) => text(ctx, String(yr), px(yr), gy + gh + 26, "400 16px " + L.heading, L.muted, "center"));
    ["FRA", "GBR"].forEach((code) => {
      const vals = d.countries.find((c) => c.code === code).values;
      ctx.strokeStyle = L.hi[code];
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.beginPath();
      let started = false;
      d.years.forEach((yr, i) => {
        if (yr > year) return;
        const x = px(yr);
        const yy = py(vals[i]);
        if (!started) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
        started = true;
      });
      const now = at(year).by[code];
      ctx.lineTo(px(year), py(now));
      ctx.stroke();
      ctx.fillStyle = L.hi[code];
      ctx.beginPath();
      ctx.arc(px(year), py(now), 6, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function sourceLine(last) {
    return "Source: Our World in Data (HYDE 3.3, Gapminder v7, UN World Population Prospects 2024). Today's borders; UK adjusted to today's borders for 1800–1925. 1600 to " + last + ".";
  }

  /*
   * Draws the frame for `year` on ctx, which is already scaled to 1920 × 1080
   * units. o.chrome false leaves out the title and footer (for the download
   * picture, which adds its own).
   */
  function drawFrame(ctx, year, o) {
    const L = look();
    const slices = slicesAt(year);
    // The paper colour behind the frame (the download picture has its own).
    if (o.chrome !== false) {
      ctx.fillStyle = L.paper;
      ctx.fillRect(0, 0, W, H);
      text(ctx, "European Population Distribution", 64, 92, "600 44px " + L.heading, L.text);
      text(ctx, "Each country's share of Europe's population, " + FIRST + " to " + LAST() + ", in today's borders", 64, 136, "400 24px " + L.body, L.muted);
      ctx.fillStyle = L.rule;
      ctx.fillRect(64, 1010, W - 128, 1);
      text(ctx, sourceLine(LAST()), 64, 1046, "400 18px " + L.body, L.muted);
      text(ctx, CREATOR, W - 64, 1046, "600 20px " + L.body, L.text, "right");
    }
    drawDonut(ctx, L, slices);
    drawLabels(ctx, L, slices);
    drawCentre(ctx, L, year, slices[0].total);
    drawPanel(ctx, L, year, slices, 200);
  }

  /* ---------- The page ---------- */

  const state = {
    year: FIRST,
    playing: false,
    speed: 1,
    recording: null,
    raf: 0,
    last: 0,
  };
  let root = null;
  let lastKey = "";
  let resizeObs = null;
  const $ = (id) => root && root.querySelector("#vd-" + id);

  function pageHtml() {
    const last = LAST();
    return `
      <div class="sg-page vd-page">
        <p class="metric-description sg-intro">A time lapse of how Europe's people are split between its countries, from ${FIRST} to ${last}.
          In the 1700s France had about three times as many people as Britain; today the UK and France are almost the same size.
          Press play, drag the slider to any year, or save the whole time lapse as a video file.</p>
        <section class="card sg-card vd-card" aria-label="European Population Distribution, the video">
          <div class="vd-stage" id="vd-stage">
            <canvas id="vd-canvas" role="img" aria-label="European population distribution in ${FIRST}"></canvas>
            <button type="button" class="vd-big-play" id="vd-big-play" aria-label="Play the time lapse">${Dash.icon("play")}</button>
            <div class="vd-tip" id="vd-tip" hidden></div>
          </div>
          <div class="vd-controls">
            <button type="button" class="vd-button vd-play" id="vd-play" aria-label="Play">${Dash.icon("play")}</button>
            <output class="vd-year" id="vd-year" for="vd-scrub">${FIRST}</output>
            <input type="range" class="vd-scrub" id="vd-scrub" min="${FIRST}" max="${last}" step="1" value="${FIRST}" aria-label="Year" />
            <div class="segmented vd-speed" id="vd-speed" role="group" aria-label="Speed">
              <button type="button" data-speed="0.5" aria-pressed="false">0.5×</button>
              <button type="button" data-speed="1" aria-pressed="true">1×</button>
              <button type="button" data-speed="2" aria-pressed="false">2×</button>
            </div>
            <button type="button" class="vd-button vd-text-button" id="vd-full" title="Full screen">Full screen</button>
            <button type="button" class="vd-button vd-text-button vd-save" id="vd-save">Save as video</button>
          </div>
          <p class="vd-status" id="vd-status" role="status"></p>
          <p class="sg-source"><span class="sg-badge is-read" title="Historical population estimates, joined from three sources">Estimates</span><span><b>Source:</b>
            <a href="${OWID}" target="_blank" rel="noopener">Our World in Data, population</a> (HYDE 3.3 before 1800, Gapminder v7 for 1800–1949,
            UN World Population Prospects 2024 from 1950; <a href="${SOURCES}" target="_blank" rel="noopener">how they are joined</a>).
            <b>Period:</b> ${FIRST} to ${last} (${last} is the newest year). Countries in today's borders. Europe is Our World in Data's Europe region:
            all of Russia, not Turkey. The source counts the UK as Great Britain only up to 1810 and with all of Ireland from 1820 to 1921; here it is
            put in today's borders (Great Britain + Northern Ireland) with the Irish and Northern Irish census counts. Before 1800 there are numbers only
            for 1600 and every 10 years from 1700; the video moves in straight lines between them. Germany and Ukraine jump in the 1790s, where HYDE and Gapminder disagree.</span></p>
        </section>
      </div>`;
  }

  // Sizes the page canvas to its box (sharp on any screen) and draws.
  function draw() {
    const canvas = $("canvas");
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 960;
    const w = Math.round(cssW * dpr);
    const h = Math.round((w * H) / W);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
    drawFrame(ctx, state.year, {});
    const yr = Math.floor(state.year);
    const out = $("year");
    if (out && out.textContent !== String(yr)) out.textContent = String(yr);
    const scrub = $("scrub");
    if (scrub && document.activeElement !== scrub) scrub.value = String(Math.round(state.year));
    if (state.recording) {
      const rc = state.recording.ctx;
      rc.setTransform(1, 0, 0, 1, 0, 0);
      drawFrame(rc, state.year, {});
    }
  }

  function describe() {
    const c = $("canvas");
    if (!c) return;
    const s = slicesAt(state.year);
    const fr = s.find((x) => x.code === "FRA");
    const uk = s.find((x) => x.code === "GBR");
    c.setAttribute(
      "aria-label",
      "European population distribution in " + Math.floor(state.year) + ": France " + share(fr.value, fr.total) + " (" + millions(fr.value) + "), United Kingdom " + share(uk.value, uk.total) + " (" + millions(uk.value) + ")."
    );
  }

  function setPlayButton() {
    const b = $("play");
    if (!b) return;
    b.innerHTML = Dash.icon(state.playing ? "pause" : "play");
    b.setAttribute("aria-label", state.playing ? "Pause" : "Play");
    const big = $("big-play");
    if (big) big.hidden = state.started || state.playing || !!state.recording;
  }

  // The page is still on screen (not another topic).
  const onScreen = () => root && root.isConnected && !root.hidden && !root.closest("[hidden]");

  function tick(now) {
    state.raf = 0;
    const dt = Math.min(0.1, (now - state.last) / 1000);
    state.last = now;
    if (state.recording) {
      const r = state.recording;
      const t = ((now - r.start) / 1000) * r.speed - HOLD_START;
      state.year = yearOf(Math.max(0, Math.min(DURATION(), t)));
      const left = Math.max(0, (DURATION() + HOLD_END - t) / r.speed);
      if (now - r.shown > 500) {
        r.shown = now;
        status("Recording… " + Math.ceil(left) + " s left. Keep this tab open.");
      }
      draw();
      if (t >= DURATION() + HOLD_END) return stopRecording(true);
    } else if (state.playing) {
      if (!onScreen()) {
        state.playing = false;
        setPlayButton();
        return;
      }
      const t = timeOf(state.year) + dt * state.speed;
      state.year = yearOf(Math.min(DURATION(), t));
      draw();
      if (t >= DURATION()) {
        state.playing = false;
        setPlayButton();
        describe();
        return;
      }
    } else return;
    state.raf = requestAnimationFrame(tick);
  }

  function loop() {
    if (state.raf) return;
    state.last = performance.now();
    state.raf = requestAnimationFrame(tick);
  }

  function play() {
    if (state.recording) return;
    state.started = true;
    if (state.year >= LAST()) state.year = FIRST;
    state.playing = true;
    setPlayButton();
    loop();
  }
  function pause() {
    state.playing = false;
    setPlayButton();
    describe();
  }

  function status(msg) {
    const el = $("status");
    if (el) el.textContent = msg;
  }

  /* ---------- Saving as a video file ---------- */

  // The best video format this browser can record: MP4 if it can, else WebM.
  function videoType() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    const types = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    return types.find((t) => MediaRecorder.isTypeSupported(t)) || null;
  }

  function startRecording() {
    const type = videoType();
    if (!type) return status("This browser can't record video. Try Chrome, Edge or Firefox.");
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    drawFrame(ctx, FIRST, {});
    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12000000 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    state.playing = false;
    state.recording = { canvas, ctx, rec, chunks, type, start: performance.now(), shown: 0, speed: state.speed, stream };
    rec.onstop = () => finishRecording(chunks, type);
    rec.start(1000);
    state.year = FIRST;
    setPlayButton();
    const save = $("save");
    if (save) save.textContent = "Stop recording";
    root.querySelectorAll(".vd-play, .vd-scrub, .vd-speed button").forEach((el) => (el.disabled = true));
    status("Recording…");
    draw();
    loop();
  }

  function stopRecording(done) {
    const r = state.recording;
    if (!r) return;
    r.keep = done;
    state.recording = null;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    r.rec.stop();
    r.stream.getTracks().forEach((t) => t.stop());
    if (root) {
      const save = $("save");
      if (save) save.textContent = "Save as video";
      root.querySelectorAll(".vd-play, .vd-scrub, .vd-speed button").forEach((el) => (el.disabled = false));
    }
    setPlayButton();
    describe();
    if (!done) status("Recording stopped; nothing was saved.");
    state.lastRecording = r;
  }

  function finishRecording(chunks, type) {
    const r = state.lastRecording;
    if (!r || !r.keep) return;
    const blob = new Blob(chunks, { type: type.split(";")[0] });
    const ext = type.startsWith("video/mp4") ? "mp4" : "webm";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "european-population-distribution." + ext;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    status("Saved european-population-distribution." + ext + " (" + (blob.size / 1e6).toFixed(1) + " MB, " + ext.toUpperCase() + ", 1920 × 1080).");
  }

  /* ---------- Pointing at a slice ---------- */

  function showTip(e) {
    const canvas = $("canvas");
    const tip = $("tip");
    if (!canvas || !tip) return;
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    const dx = x - CX;
    const dy = y - CY;
    const dist = Math.hypot(dx, dy);
    if (dist < R_IN || dist > R_OUT) return (tip.hidden = true);
    let ang = Math.atan2(dy, dx);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    const s = slicesAt(state.year).find((sl) => ang >= sl.a0 && ang < sl.a1);
    if (!s) return (tip.hidden = true);
    tip.innerHTML = "<b>" + esc(s.code === "OTHER" ? "Rest of Europe" : s.name) + "</b><span>" + esc(millions(s.value)) + " · " + esc(share(s.value, s.total)) + " of Europe, " + Math.floor(state.year) + "</span>";
    tip.hidden = false;
    const sx = e.clientX - box.left;
    const sy = e.clientY - box.top;
    tip.style.left = Math.min(box.width - tip.offsetWidth - 8, sx + 14) + "px";
    tip.style.top = Math.max(8, sy - tip.offsetHeight - 10) + "px";
  }

  /* ---------- Wiring ---------- */

  function wire() {
    $("play").addEventListener("click", () => (state.playing ? pause() : play()));
    $("big-play").addEventListener("click", play);
    $("canvas").addEventListener("click", () => {
      if (state.recording) return;
      state.playing ? pause() : play();
    });
    $("canvas").addEventListener("pointermove", showTip);
    $("canvas").addEventListener("pointerleave", () => ($("tip").hidden = true));
    $("scrub").addEventListener("input", (e) => {
      if (state.recording) return;
      state.playing = false;
      state.started = true;
      setPlayButton();
      state.year = Number(e.target.value);
      draw();
      describe();
    });
    $("speed").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-speed]");
      if (!b) return;
      state.speed = Number(b.dataset.speed);
      $("speed").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    });
    $("save").addEventListener("click", () => (state.recording ? stopRecording(false) : startRecording()));
    if (!videoType()) {
      $("save").disabled = true;
      $("save").title = "This browser can't record video";
    }
    const stage = $("stage");
    $("full").addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    });
    stage.addEventListener("fullscreenchange", () => requestAnimationFrame(draw));
    if (resizeObs) resizeObs.disconnect();
    resizeObs = new ResizeObserver(() => draw());
    resizeObs.observe($("canvas"));
  }

  function render(container, topicId) {
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = topicId + "|" + mode;
    if (container === root && key === lastKey && $("canvas")) {
      draw();
      return;
    }
    lastKey = key;
    root = container;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    root.innerHTML = pageHtml();
    wire();
    setPlayButton();
    if (state.recording) {
      $("save").textContent = "Stop recording";
      root.querySelectorAll(".vd-play, .vd-scrub, .vd-speed button").forEach((el) => (el.disabled = true));
    }
    $("speed").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(Number(x.dataset.speed) === state.speed)));
    draw();
    describe();
    if (state.playing || state.recording) loop();
    // Draw again once the fonts have loaded (canvas text doesn't wait for them).
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => onScreen() && draw());
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  /*
   * The chart of the year on screen as a picture for the download button
   * (js/export.js): the circle and the France/UK panel, without the frame's
   * own title and footer (the download adds its own).
   */
  function picture(box, scale) {
    const top = 160;
    const ch = 840;
    const fit = Math.min(box.w / W, box.h / ch);
    const w = W * fit;
    const h = ch * fit;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    const k = fit * scale;
    ctx.setTransform(k, 0, 0, k, 0, -top * k);
    drawFrame(ctx, state.year, { chrome: false });
    return { image: canvas, w, h };
  }

  Dash.videos = {
    // Draws the page for `topicId` (a Videos topic) into `container`.
    render,
    picture,
    // For the download button and the tests.
    year: () => state.year,
    setYear: (y) => {
      state.playing = false;
      state.year = Math.max(FIRST, Math.min(LAST(), y));
      setPlayButton();
      draw();
      describe();
    },
    sourceLine: () => sourceLine(LAST()),
    captionAt,
    crossings,
    timeOf,
    yearOf,
    duration: DURATION,
  };
})();
