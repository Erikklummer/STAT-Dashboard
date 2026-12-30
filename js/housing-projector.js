/*
 * housing-projector.js — the slide projector on the map of Housing > Map
 * (Erik, 30 December 2026: a carousel slide projector together with the
 * streams of a video he sent). A round tray with one slide per number, each a
 * small picture of the map. The one on show stands up in the gate over the
 * lens; picking another turns the tray there while js/housing-blocks.js sends
 * the blocks through the beam, in the direction the tray turns.
 *
 * Dash.housingProjector(stage, { slides, picture, colours, pick }) puts it on the map:
 *   slides        [{ id, label }]
 *   picture(id)   a small canvas with that slide's picture
 *   colours(id)   the slide's colours; the lens shines in one of them
 *   pick(id, way) a slide was picked; way: 1 = the next one, -1 = the one before
 * and gives { show(id, way), repaint(), fade(0–1) }.
 *
 * It is drawn on a small canvas from the side and above, without perspective,
 * so every slide is a plain slanted picture. Colours: --pj-* in css/themes.css.
 */
window.Dash = window.Dash || {};

Dash.housingProjector = function (stage, { slides, picture, colours, pick }) {
  const N = slides.length, STEP = (2 * Math.PI) / N;
  const W = 232, H = 196, CX = 116, CY = 108; // the middle of the tray's top
  const R = 84, DEEP = 0.5, UP = 0.86; // the tray; how much depth and height show
  const IN = 26, OUT = 82, TALL = 56; // a slide: from here to there from the middle, and how high
  const SUNK = 25, OPEN = -1; // how deep it stands in the tray, and in the gate
  const LENS = [-(IN + OUT) / 2, 62, -21];

  const box = document.createElement("div");
  box.className = "hb-projector";
  box.innerHTML =
    '<canvas aria-hidden="true"></canvas><p aria-hidden="true"></p>' +
    '<button type="button" data-way="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg></button>' +
    '<button type="button" data-way="1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>';
  stage.appendChild(box);
  const canvas = box.querySelector("canvas"), ctx = canvas.getContext("2d"), name = box.querySelector("p"), [before, next] = box.querySelectorAll("button");

  let at = 0; // the slide on show
  let pos = 0; // the slide in the gate; between two while the tray turns
  let low = 0; // 0: the slide stands up in the gate, 1: all are down in the tray
  let glow = 0; // how much more the lens shines while the blocks fly
  let over = -1; // the slide under the pointer
  let raf = 0, move = null;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
  const wrap = (i) => ((i % N) + N) % N;
  const put = (x, y, z) => [CX + x, CY + y * DEEP - z * UP];
  // The next slide stands in front of the gate, so the front of the tray goes
  // the way the map goes.
  const angle = (i) => Math.PI - (i - pos) * STEP;
  const inGate = (i) => { const d = Math.abs(wrap(i - pos + N / 2) - N / 2); return d < 0.02 ? 1 - low : 0; };

  // The corners of a slide's part above the tray, from its left top around.
  function corners(i) {
    const a = angle(i), c = Math.cos(a), s = Math.sin(a), sunk = SUNK + (OPEN - SUNK) * inGate(i) - (i === over && !inGate(i) ? 9 : 0);
    const [l, r] = c < 0 ? [OUT, IN] : [IN, OUT], z = 12 - sunk;
    return { depth: s, l: [l * c, l * s], r: [r * c, r * s], z, top: z + TALL, pts: [put(l * c, l * s, z + TALL), put(r * c, r * s, z + TALL), put(r * c, r * s, 12), put(l * c, l * s, 12)] };
  }
  const trace = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

  function draw() {
    const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
    const scale = canvas.clientWidth / W, dpr = Math.max(2, window.devicePixelRatio || 1);
    if (!scale) return;
    const w = Math.round(W * scale * dpr), h = Math.round(H * scale * dpr);
    if (canvas.width !== w || canvas.height !== h) (canvas.width = w), (canvas.height = h);
    const k = w / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.lineWidth = 1;
    const line = v("--pj-line"), tray = v("--pj-tray"), rim = v("--pj-rim"), mount = v("--pj-mount");

    // Its shadow on the paper, and the housing: a flat box.
    const X = 104, Y = 62, [x0, y0] = put(-X, -Y, 0), [x1, y1] = put(X, Y, 0), foot = put(0, Y, -46)[1];
    ctx.fillStyle = v("--pj-shade");
    ctx.beginPath(); ctx.roundRect(x0 + 5, y0 + 26, x1 - x0, foot - y0 - 20, 8); ctx.fill();
    ctx.strokeStyle = line;
    ctx.fillStyle = v("--pj-top");
    ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, foot - y0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = v("--pj-front");
    ctx.beginPath(); ctx.roundRect(x0, y1, x1 - x0, foot - y1, [0, 0, 7, 7]); ctx.fill(); ctx.stroke();

    // The tray: a dark drum with a notch for every slide it could hold.
    const oval = (r, z) => { ctx.beginPath(); ctx.ellipse(CX, CY - z * UP, r, r * DEEP, 0, 0, 2 * Math.PI); };
    ctx.fillStyle = tray;
    oval(R + 2, 0); ctx.fill();
    ctx.fillRect(CX - R - 2, CY - 12 * UP, 2 * R + 4, 12 * UP);
    ctx.fillStyle = rim;
    oval(R + 2, 12); ctx.fill();
    ctx.strokeStyle = tray;
    for (let i = 0; i < 48; i++) {
      const a = angle(0) + (i * Math.PI) / 24, c = Math.cos(a), s = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(...put(IN * c, IN * s, 12)); ctx.lineTo(...put(R * c, R * s, 12)); ctx.stroke();
    }

    const list = slides.map((s, i) => ({ i, id: s.id, ...corners(i) })).sort((a, b) => a.depth - b.depth);
    let hub = false;
    const middle = () => {
      hub = true;
      ctx.fillStyle = tray; oval(IN - 3, 12); ctx.fill();
      ctx.fillStyle = v("--pj-top"); oval(IN - 9, 15); ctx.fill();
      ctx.strokeStyle = line; ctx.stroke();
    };
    list.forEach((s) => {
      if (!hub && s.depth > 0.02) middle();
      ctx.save();
      // What stands in the tray doesn't show.
      trace(s.pts); ctx.fillStyle = mount; ctx.fill();
      ctx.save(); ctx.clip();
      const o = put(...s.l, s.top), wide = OUT - IN;
      ctx.transform((s.pts[1][0] - o[0]) / wide, (s.pts[1][1] - o[1]) / wide, 0, UP, o[0], o[1]);
      const m = 6, img = picture(s.id), room = [wide - 2 * m, TALL - 2 * m], f = Math.min((room[0] - 4) / img.width, (room[1] - 4) / img.height);
      ctx.fillStyle = v("--hb-paper"); ctx.fillRect(m, m, ...room);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, wide / 2 - (img.width * f) / 2, TALL / 2 - (img.height * f) / 2, img.width * f, img.height * f);
      ctx.strokeStyle = line; ctx.lineWidth = 0.75; ctx.strokeRect(m, m, ...room);
      ctx.restore();
      // Those further from the gate are in the shade.
      const shade = 0.16 * (1 - inGate(s.i)) * (s.i === over ? 0 : 1);
      trace(s.pts);
      if (shade) { ctx.globalAlpha = shade; ctx.fillStyle = tray; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = line; ctx.stroke();
      // Seen from its edge it is still a card.
      if (Math.abs(s.pts[1][0] - s.pts[0][0]) < 3) { ctx.strokeStyle = mount; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...s.pts[0]); ctx.lineTo(...s.pts[3]); ctx.stroke(); }
      ctx.restore();
    });
    if (!hub) middle();

    // The lens, lit in the colour of the slide.
    const [lx, ly] = put(...LENS), light = colours(slides[at].id)[3], shine = 0.55 + 0.45 * glow;
    if (glow > 0.01) {
      const g = ctx.createRadialGradient(lx, ly, 10, lx, ly, 40);
      ctx.globalAlpha = 0.6 * glow;
      g.addColorStop(0, light); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.fillRect(lx - 40, ly - 40, 80, 80);
      ctx.globalAlpha = 1;
    }
    const disc = (r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(lx, ly, r, 0, 2 * Math.PI); ctx.fill(); };
    disc(18, tray); disc(15.5, rim); disc(13, tray);
    ctx.globalAlpha = shine; disc(11.5, light);
    const g = ctx.createRadialGradient(lx - 3, ly - 3, 0, lx, ly, 11.5);
    g.addColorStop(0, "#fff"); g.addColorStop(1, "rgb(255 255 255 / 0)");
    ctx.globalAlpha = 0.35 + 0.6 * glow; disc(11.5, g);
    ctx.globalAlpha = 1;
  }

  const frame = (now) => {
    raf = 0;
    if (move) {
      const m = move, t = now - (m.t0 ??= now), turn = m.turn;
      // Down, around notch by notch, and up in the gate.
      low = t < 170 ? m.low + (1 - m.low) * ease(t / 170) : 1 - ease(clamp((t - 130 - turn) / 260, 0, 1));
      const along = clamp((t - 130) / turn, 0, 1) * m.steps, notch = Math.min(m.steps - 1, Math.floor(along)), part = m.steps > 1 && notch > 0 && notch < m.steps - 1 ? along - notch : ease(along - notch);
      pos = m.from + ((m.to - m.from) * (notch + part)) / m.steps;
      glow = Math.sin(Math.PI * clamp((t - 120) / 1900, 0, 1)) ** 0.7;
      if (t > 2050) (pos = at = wrap(m.to)), (low = glow = 0), (move = null);
    }
    draw();
    if (move) raf = requestAnimationFrame(frame);
  };
  const redraw = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function label() {
    name.textContent = slides[over < 0 ? at : over].label;
    before.title = "Back to " + slides[wrap(at - 1)].label;
    next.title = "Next: " + slides[wrap(at + 1)].label;
    [before, next].forEach((b) => b.setAttribute("aria-label", b.title));
  }

  // The slide under a point: the one in front counts.
  function hit(e) {
    const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 8; // the ones seen from their edge are thin
    const on = slides.map((_, i) => ({ i, ...corners(i) })).sort((a, b) => b.depth - a.depth).find(({ pts }) => { trace(pts); return ctx.isPointInPath(x, y) || ctx.isPointInStroke(x, y); });
    ctx.restore();
    return on ? on.i : -1;
  }
  const point = (i) => { if (i === over) return; over = i; canvas.style.cursor = i < 0 ? "" : "pointer"; label(); redraw(); };
  canvas.addEventListener("pointermove", (e) => point(move ? -1 : hit(e)));
  canvas.addEventListener("pointerleave", () => point(-1));
  canvas.addEventListener("click", (e) => { const i = hit(e); if (i >= 0 && i !== at) pick(slides[i].id); });
  [before, next].forEach((b) => b.addEventListener("click", () => { const way = +b.dataset.way; pick(slides[wrap(at + way)].id, way); }));

  return {
    // way: which way around; without it, the shortest. Gives back the way it went.
    show(id, way, still) {
      const to = slides.findIndex((s) => s.id === id), d = wrap(to - at + N / 2) - N / 2, go = way || (d < 0 && d > -N / 2 ? -1 : 1);
      if (to === at) return redraw(), label(), 1;
      const steps = wrap((to - at) * go), from = pos;
      at = to;
      over = -1;
      if (still || Dash.motion.reduced()) (pos = to), (low = glow = 0), (move = null);
      else {
        // From where the tray is now, also when it is still turning.
        let end = to;
        while (end - from > N) end -= N;
        while ((end - from) * go <= 0) end += go * N;
        while ((end - from) * go > N) end -= go * N;
        move = { from, to: end, low, steps, turn: 200 + 90 * steps };
      }
      label();
      redraw();
      return go;
    },
    repaint: () => (label(), redraw()),
    // As big as the map has room for; when it is small its name doesn't fit.
    size(w, h) {
      const k = clamp(w < 900 ? (w / 1000) * 0.86 : Math.min(w / 1000, h / 480), 0.64, 1.2);
      box.style.setProperty("--pj", k.toFixed(3));
      name.hidden = k < 0.92;
      redraw();
    },
    fade(o) {
      box.style.opacity = o.toFixed(2);
      box.hidden = o <= 0;
      box.style.pointerEvents = o < 0.6 ? "none" : "";
    },
    el: box,
  };
};
