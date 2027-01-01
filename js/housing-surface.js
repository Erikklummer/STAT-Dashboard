/*
 * housing-surface.js — the 3D landscape at the top of the experimental
 * "Housing appreciation" page (Erik, Dec 2026), in the spirit of the 3D yield
 * curve chart in The New York Times' Upshot (2015): one curve per year, side by
 * side, so they form a surface you can turn, with numbered steps that move the
 * camera to what matters.
 *
 *   left to right  the year they bought
 *   into the depth how many years they have owned the house
 *   height         the house's gain after taxes as a share of the income they
 *                  kept after tax (or both in kroner)
 *
 * Drawn on a plain 2D canvas, no 3D library: every small square of the surface
 * is drawn from the far side to the near side, so near ones cover far ones.
 * The calculator button opens "Your own house" (js/housing-own.js): your numbers
 * become a line next to the typical house bought the same year.
 * Sums: js/housing-appreciation-model.js. Used by js/housing-appreciation.js:
 *   const s = Dash.housingSurface.create({ card, state, view, areas, onPick, onArea }); s.update(); s.destroy();
 */
window.Dash = window.Dash || {};

(function () {
  const M = () => Dash.housingAppreciationModel;
  const D = () => Dash.HOUSING_APPRECIATION_DATA;

  const FIRST = 1970; // first purchase year with a price
  const MIN_OWNED = 5; // before that a small income divides a year's price jump, and the share swings wildly
  const SLICE = 15; // "after 15 years" in the steps
  const RAD = Math.PI / 180;

  // The ridges: booms in house prices, each one a year of selling. The year is
  // found in the numbers (see build()), inside these years; the causes are from
  // Nationalbanken and Økonomi & Politik (listed under Sources on the page).
  const BOOMS = [
    { from: 1977, to: 1980, name: "before the oil crisis", why: (rate) => "Ended by the second oil crisis (1979) and mortgage rates up to " + rate(1982) + "." },
    { from: 1984, to: 1988, name: "before the potato diet", why: (rate) => "Mortgage rates had halved, to " + rate(1986) + ". Ended by the potato diet and the 1987 tax reform." },
    { from: 2004, to: 2009, name: "the cheap-loan boom", why: () => "Interest-only and adjustable-rate loans. Turned in 2007; the 2008 crisis deepened the fall." },
    { from: 2019, to: 2023, name: "the pandemic boom", why: (rate) => "Pandemic demand and rates near " + rate(2021) + ". Ended by inflation and rates of " + rate(2023) + "." },
  ];

  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const minus = (v) => (v < 0 ? "−" : "");
  const pct = (v, d = 0) => minus(Math.round(v * 100 * 10 ** d)) + num(Math.abs(v * 100), d) + "%";
  const kr = (v) => {
    const a = Math.abs(v);
    return minus(v) + (a >= 1e6 ? num(a / 1e6, 2) + "M" : num(Math.round(a / 1000)) + "k") + " kr";
  };
  const mkr = (v) => (v === 0 ? "0" : minus(v) + num(Math.abs(v) / 1e6, Math.abs(v) % 1e6 ? 1 : 0) + "M");
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- Colours ---------- */

  const rgb = (css) => {
    const h = String(css).trim().replace("#", "");
    const f = h.length === 3 ? h.replace(/./g, "$&$&") : h;
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0);
  };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const css = (c, a) => (a == null ? "rgb(" + c.join(",") + ")" : "rgba(" + c.join(",") + "," + a + ")");

  function colours() {
    const get = (name) => rgb(Dash.cssColor(name) || "#888888");
    return {
      paper: get("--panel"),
      text: get("--text"),
      muted: get("--muted"),
      grid: get("--border"),
      up: get("--up"), // green: the house made money (the site's colour for a rise)
      down: get("--down"), // red: it lost money
      income: get("--c5"), // purple, as in the charts below
      own: get("--c2"), // ochre: your own house
      ridge: get("--c3"), // blue: the ridges, readable on both green and red
    };
  }
  // c from -1 (biggest loss) over 0 to 1 (biggest gain); darker (light mode) =
  // further from 0. Clearly green or red from the first krone (Erik, Dec 2026).
  const shade = (p, c) => mix(p.paper, c < 0 ? p.down : p.up, 0.42 + 0.58 * Math.pow(Math.min(1, Math.abs(c)), 0.75));

  /* ---------- The camera's fixed views ---------- */

  // az: turn around the surface, el: height above it (degrees), flat: 1 = no perspective.
  const VIEWS = {
    turn: { az: 32, el: 27, flat: 0, zoom: 1 },
    front: { az: 0, el: 0, flat: 1, zoom: 1 },
    side: { az: 90, el: 0, flat: 1, zoom: 1 },
    top: { az: 0, el: 90, flat: 1, zoom: 1 },
  };
  const VIEW_BUTTONS = [
    ["turn", "3D"],
    ["front", "By year bought"],
    ["side", "By years owned"],
    ["top", "From above"],
  ];
  // The box the surface stands in: half its width, depth and height.
  const BOX = { x: 1.15, y: 0.72, z: 0.4 };

  function niceTicks(lo, hi, count) {
    const raw = (hi - lo) / count;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return out;
  }

  /* ---------- One landscape ---------- */

  function create({ card, state, view, areas, onPick, onArea }) {
    const $ = (sel) => card.querySelector(sel);
    const canvas = $("canvas");
    const stage = $(".hs3-stage");
    const tip = $(".hs3-tip");
    let ctx = canvas.getContext("2d");
    const p = colours();
    const fontOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "sans-serif";
    const numberFont = fontOf("--font-axis") || fontOf("--font-heading");
    const bodyFont = fontOf("--font-body");
    const s = view; // the step, the camera and what the height shows
    // The page can count in today's kroner or in the kroner of each year.
    const nominal = () => state.basis === "nominal";
    const units = () => (nominal() ? "nominal kroner" : "kroner of " + D().last);
    const costs = () => (s.mortgage ? (nominal() ? "taxes and mortgage interest" : "taxes and the mortgage") : "taxes");

    let W = 0;
    let H = 0;
    let guide = 0; // how far the guide reaches in from the left
    let aside = 0; // how far the calculator reaches in from the right
    let reach = 1; // how much of your own house's line is drawn, 0 to 1
    let grid = null; // the numbers: see build()
    let from = null; // the surface it is changing from
    let morph = 1;
    let cam = { ...VIEWS.turn, px: 0, py: 0, ...(s.cam || {}) };
    let drawn = []; // squares on screen, far to near, for finding what's under the mouse
    let hover = null;
    let raf = 0;
    let anims = [];
    let dead = false;

    /* ----- The numbers ----- */

    // Every family (year bought) and every year they owned the house.
    function build() {
      const o = { area: state.area, buyAge: state.buyAge, refinance: state.refinance, basis: state.basis };
      const list = [];
      for (let y = FIRST; y <= D().last - MIN_OWNED; y++) {
        const c = M().cohort(y, o);
        if (c && c.path.length >= MIN_OWNED) list.push(c);
      }
      const maxOwned = Math.max(...list.map((c) => c.path.length));
      const nx = list.length;
      const ny = maxOwned - MIN_OWNED + 1;
      const g = { list, nx, ny, first: list[0].buyYear, last: list[nx - 1].buyYear, maxOwned, mode: s.mode };
      g.row = (i, j) => (i >= 0 && i < nx && j >= 0 ? list[i].path[j + MIN_OWNED - 1] || null : null);
      g.gain = (r) => r.gainAfterTax - (s.mortgage ? r.mortgageCost : 0);
      g.share = (r) => g.gain(r) / r.incomeAfterTax;
      const height = s.mode === "share" ? g.share : g.gain;
      const vals = [];
      const incomes = [];
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const r = g.row(i, j);
          vals.push(r ? height(r) : null);
          incomes.push(r ? r.incomeAfterTax : null);
        }
      const have = vals.filter((v) => v != null);
      const lo = Math.min(0, ...have);
      const hi = Math.max(0, ...have);
      // Your own house: its height each year, for as long as the typical family is there.
      const two = own.pair();
      const i = two ? two.own.buyYear - g.first : -1;
      const mine = two ? two.own.path.filter((r) => g.row(i, r.owned - MIN_OWNED)).map((r) => ({ j: r.owned - MIN_OWNED, year: r.year, v: height(r) })) : [];
      g.mine = mine.length ? { i, points: mine } : null;
      const seen = mine.map((q) => q.v);
      g.ticks = niceTicks(Math.min(lo, ...seen), Math.max(s.mode === "both" ? Math.max(...incomes) : hi, ...seen), 7);
      g.lo = g.ticks[0];
      g.hi = g.ticks[g.ticks.length - 1];
      const z = (v) => (v - g.lo) / (g.hi - g.lo);
      const most = Math.max(-lo, hi) || 1;
      g.valueLo = lo;
      g.valueHi = hi;
      g.most = most;
      g.zOf = z;
      mine.forEach((q) => (q.z = z(q.v)));
      g.height = height;
      g.z = vals.map((v) => (v == null ? null : z(v)));
      g.c = vals.map((v) => (v == null ? null : v / most));
      // Above the house: the income surface, only when both are shown.
      g.top = s.mode === "both" ? incomes.map((v) => (v == null ? null : z(v))) : null;
      // How the average family's share moved from year to year, added up: its top
      // inside each boom is the ridge. (The plain average would jump each time a
      // new family joins.)
      const level = {};
      let sum = 0;
      for (let y = g.first + MIN_OWNED + 1; y <= D().last; y++) {
        const moves = [];
        for (let i = 0; i < nx; i++) {
          const j = y - (g.first + i) - MIN_OWNED;
          const [a, b] = [g.row(i, j - 1), g.row(i, j)];
          if (j >= 1 && a && b) moves.push(g.share(b) - g.share(a));
        }
        if (moves.length) sum += moves.reduce((t, v) => t + v, 0) / moves.length;
        level[y] = sum;
      }
      g.ridges = BOOMS.map((b) => {
        let year = null;
        for (let y = b.from; y <= b.to; y++) if (level[y] != null && (year == null || level[y] > level[year])) year = y;
        // The name hangs on the ridge's highest point.
        let node = null;
        for (let i = 0; i < nx; i++) {
          const j = year - (g.first + i) - MIN_OWNED;
          if (g.row(i, j) && (!node || vals[i * ny + j] > vals[node[0] * ny + node[1]])) node = [i, j];
        }
        return { year, node, name: b.name, why: b.why };
      }).filter((r) => r.node);
      g.format = s.mode === "share" ? (v) => pct(v) : mkr;
      return g;
    }

    /* ----- From the box to the screen ----- */

    const wx = (i) => (grid.nx > 1 ? (i / (grid.nx - 1)) * 2 - 1 : 0) * BOX.x;
    const wy = (j) => (grid.ny > 1 ? (j / (grid.ny - 1)) * 2 - 1 : 0) * BOX.y;
    const wz = (z) => (z * 2 - 1) * BOX.z;

    function projector() {
      const az = cam.az * RAD;
      const el = cam.el * RAD;
      const ca = Math.cos(az);
      const sa = Math.sin(az);
      const ce = Math.cos(el);
      const se = Math.sin(el);
      const near = 0.24 * (1 - cam.flat); // how strong the perspective is
      const raw = (x, y, z) => {
        const r = x * ca + y * sa;
        const u = -x * sa * se + y * ca * se + z * ce;
        const d = x * sa * ce - y * ca * ce + z * se; // towards the viewer
        const k = 1 / (1 - d * near);
        return [r * k, u * k];
      };
      // Fill the canvas with the box whatever the angle, with room for the labels.
      let x0 = 9;
      let x1 = -9;
      let y0 = 9;
      let y1 = -9;
      [-1, 1].forEach((x) => [-1, 1].forEach((y) => [-1, 1].forEach((z) => {
        const q = raw(x * BOX.x, y * BOX.y, z * BOX.z);
        x0 = Math.min(x0, q[0]);
        x1 = Math.max(x1, q[0]);
        y0 = Math.min(y0, q[1]);
        y1 = Math.max(y1, q[1]);
      })));
      // The guide lies over the top left corner. The hill mostly passes beside it;
      // a flat view fills the whole canvas, so it starts to the right of the box.
      const beside = clamp(0.3 + (1500 - W) / 2000, 0.3, 0.6); // more on a laptop, where the corner is small
      // With the guide folded it starts at the left edge: then it stands above the colour scale.
      const under = cam.flat * 62 * (1 - clamp(guide / 200, 0, 1));
      const pad = { l: 74 + guide * lerp(beside, 1, cam.flat), r: 44 + aside, t: 30 + cam.flat * 36, b: 62 + under };
      // Seen flat from one side the picture may be stretched to fill the canvas.
      const sx = (W - pad.l - pad.r) / (x1 - x0);
      const sy = (H - pad.t - pad.b) / (y1 - y0);
      const k = Math.min(sx, sy);
      // In 3D it may still get a third wider than it is, to use a wide canvas.
      const stretch = cam.flat;
      const kx = Math.min(sx, k * lerp(1.35, 1.9, stretch)) * cam.zoom;
      const ky = (k + (Math.min(sy, k * 1.9) - k) * stretch) * cam.zoom;
      const cx = pad.l + (W - pad.l - pad.r) / 2 + cam.px;
      const cy = pad.t + (H - pad.t - pad.b) / 2 + cam.py;
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      const at = (x, y, z) => {
        const q = raw(x, y, z);
        return [cx + (q[0] - mx) * kx, cy - (q[1] - my) * ky];
      };
      // Where the viewer stands, seen from above: decides which squares are far.
      at.eye = near > 0.001 ? [sa * ce / near, -ca * ce / near] : [sa * ce * 1e4, -ca * ce * 1e4];
      return at;
    }

    /* ----- Drawing ----- */

    const lerp = (a, b, t) => a + (b - a) * t;
    const heightAt = (key, k) => {
      const v = grid[key][k];
      if (v == null || morph >= 1 || !from || !from[key] || from[key][k] == null) return v;
      return lerp(from[key][k], v, ease(morph));
    };

    function path(points) {
      ctx.beginPath();
      points.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    }
    function stroke(points, colour, width, dash) {
      path(points);
      ctx.setLineDash(dash || []);
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const yearTicks = () => {
      const out = [];
      for (let y = Math.ceil(grid.first / 10) * 10; y <= grid.last; y += 10) out.push(y);
      return out;
    };
    const ownedTicks = () => {
      const out = [];
      for (let o = MIN_OWNED; o <= grid.maxOwned; o += 5) out.push(o);
      return out;
    };

    // One square in its colours: cut in four so the shades run smoothly, and
    // cut again exactly where the gain is 0, so green and red never blend.
    // Returns the pieces of the break-even line that cross it.
    function patches(ids, q) {
      const c = ids.map((k) => heightAt("c", k));
      const n = q.length;
      const avg = (list) => list.reduce((t, v) => t + v, 0) / list.length;
      const half = (a, b) => [(q[a][0] + q[b][0]) / 2, (q[a][1] + q[b][1]) / 2, (c[a] + c[b]) / 2];
      const mid = [avg(q.map((v) => v[0])), avg(q.map((v) => v[1])), avg(c)];
      const zero = [];
      const paint = (points, value) => {
        if (points.length < 3) return;
        const fill = css(shade(p, value));
        path(points);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = fill; // closes the hairline between two patches
        ctx.lineWidth = 0.8;
        ctx.stroke();
      };
      for (let a = 0; a < n; a++) {
        // Corners as [x, y, gain].
        const piece = [[q[a][0], q[a][1], c[a]], half(a, (a + 1) % n), mid, half(a, (a + n - 1) % n)];
        const value = avg(piece.map((v) => v[2]));
        if (piece.every((v) => v[2] >= 0) || piece.every((v) => v[2] < 0)) {
          paint(piece, value);
          continue;
        }
        const up = [];
        const down = [];
        const cut = [];
        piece.forEach((v, k) => {
          const w = piece[(k + 1) % 4];
          (v[2] >= 0 ? up : down).push(v);
          if (v[2] >= 0 !== w[2] >= 0) {
            const x = [lerp(v[0], w[0], v[2] / (v[2] - w[2])), lerp(v[1], w[1], v[2] / (v[2] - w[2]))];
            up.push(x);
            down.push(x);
            cut.push(x);
          }
        });
        paint(up, Math.max(0, value));
        paint(down, Math.min(-1e-9, value));
        if (cut.length === 2) zero.push(cut);
      }
      return zero;
    }

    // The floor, the two far walls and their grid lines.
    function drawBox(at) {
      const { x: X, y: Y, z: Z } = BOX;
      const farX = Math.sin(cam.az * RAD) >= 0 ? -X : X;
      const farY = Math.cos(cam.az * RAD) >= 0 ? Y : -Y;
      const line = css(p.grid, 0.9);
      const faint = css(p.grid, 0.55);
      yearTicks().forEach((y) => {
        const x = wx(y - grid.first);
        stroke([at(x, -Y, -Z), at(x, Y, -Z)], faint, 1);
        if (cam.el < 80) stroke([at(x, farY, -Z), at(x, farY, Z)], faint, 1);
      });
      ownedTicks().forEach((o) => {
        const y = wy(o - MIN_OWNED);
        stroke([at(-X, y, -Z), at(X, y, -Z)], faint, 1);
        if (cam.el < 80) stroke([at(farX, y, -Z), at(farX, y, Z)], faint, 1);
      });
      if (cam.el < 80)
        grid.ticks.forEach((v) => {
          const z = wz(grid.zOf(v));
          stroke([at(-X, farY, z), at(X, farY, z)], v === 0 ? css(p.muted) : line, 1);
          stroke([at(farX, -Y, z), at(farX, Y, z)], v === 0 ? css(p.muted) : line, 1);
        });
      stroke([at(-X, -Y, -Z), at(X, -Y, -Z), at(X, Y, -Z), at(-X, Y, -Z), at(-X, -Y, -Z)], line, 1);
    }

    function drawLabels(at) {
      const { x: X, y: Y, z: Z } = BOX;
      const sa = Math.sin(cam.az * RAD);
      const ca = Math.cos(cam.az * RAD);
      // Seen from above the years owned stand on the left, like an ordinary chart.
      const nearX = sa >= 0 && !(cam.el > 80 && Math.abs(sa) < 0.1) ? X : -X;
      const nearY = ca >= 0 ? -Y : Y;
      const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      ctx.textBaseline = "middle";

      // Labels stand just outside an edge, away from the box's middle.
      const mid = at(0, 0, cam.el > 60 ? 0 : -Z);
      const edge = (a, b, ticks, title) => {
        const A = at(...a);
        const B = at(...b);
        const L = len(A, B);
        if (L < 80) return;
        let nx = -(B[1] - A[1]) / L;
        let ny = (B[0] - A[0]) / L;
        const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        const out = (m[0] - mid[0]) * nx + (m[1] - mid[1]) * ny;
        if (out < -1 || (Math.abs(out) <= 1 && ny < 0)) {
          nx = -nx;
          ny = -ny;
        }
        // Leaning away from the edge, so the two labels at a corner don't meet.
        ctx.textAlign = nx > 0.2 ? "left" : nx < -0.2 ? "right" : "center";
        ctx.font = "400 12px " + numberFont;
        ctx.fillStyle = css(p.muted);
        ticks.forEach((t) => {
          const q = at(...t.at);
          ctx.fillText(t.text, q[0] + nx * 11, q[1] + ny * 16);
        });
        ctx.textAlign = "center";
        if (L < 150) return; // too short for its name
        let turn = Math.atan2(B[1] - A[1], B[0] - A[0]);
        if (turn > Math.PI / 2 + 0.01) turn -= Math.PI;
        if (turn <= -Math.PI / 2 + 0.01) turn += Math.PI;
        ctx.save();
        ctx.translate(m[0] + nx * 52, m[1] + ny * 42);
        ctx.rotate(turn);
        ctx.font = "500 12px " + bodyFont;
        ctx.fillStyle = css(p.text);
        ctx.fillText(title, 0, 0);
        ctx.restore();
      };
      edge([-X, nearY, -Z], [X, nearY, -Z], yearTicks().map((y) => ({ text: String(y), at: [wx(y - grid.first), nearY, -Z] })), "Year they bought");
      edge([nearX, -Y, -Z], [nearX, Y, -Z], ownedTicks().map((o) => ({ text: String(o), at: [nearX, wy(o - MIN_OWNED), -Z] })), "Years they have owned it");

      // The height scale: up the corner furthest to the left.
      if (cam.el < 70) {
        const corner = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]].map((c) => ({ c, q: at(c[0], c[1], 0) })).sort((a, b) => a.q[0] - b.q[0])[0];
        ctx.textAlign = "right";
        ctx.font = "400 12px " + numberFont;
        // Too close together: every second or third one, always with 0.
        const gap = len(at(corner.c[0], corner.c[1], -Z), at(corner.c[0], corner.c[1], Z)) / (grid.ticks.length - 1);
        const every = Math.max(1, Math.ceil(15 / Math.max(1, gap)));
        const zero = grid.ticks.indexOf(0);
        grid.ticks.forEach((v, n) => {
          if ((n - zero) % every) return;
          const q = at(corner.c[0], corner.c[1], wz(grid.zOf(v)));
          ctx.fillStyle = v === 0 ? css(p.text) : css(p.muted);
          ctx.fillText(grid.format(v), q[0] - 9, q[1]);
        });
        const top = at(corner.c[0], corner.c[1], Z);
        ctx.textAlign = "left";
        ctx.font = "500 12px " + bodyFont;
        ctx.fillStyle = css(p.text);
        const titleY = Math.max(12, top[1] - 24);
        const covered = guide && titleY < $(".hs3-guide").offsetHeight + 8; // beside the guide, not half under it
        const titleX = Math.max(covered ? guide + 10 : 8, top[0] - 62);
        ctx.fillText(s.mode === "share" ? "House gain ÷ income" : units().replace(/^./, (c) => c.toUpperCase()), titleX, titleY);
      }
    }

    // The ridges show on the steps about them and whenever you look around yourself.
    const ridgesOn = () => s.mode !== "both" && (s.free || !!(steps()[s.step] || {}).ridges);

    // Lines along the surface that the step (or the mouse, or the picked year) points at.
    function marks() {
      const out = [];
      const st = steps()[s.step];
      const h = st && !s.free ? st.mark : null;
      const add = (m) => m && out.push(m);
      if (ridgesOn()) grid.ridges.forEach((r) => add({ sold: r.year, ridge: true, tags: s.free && grid.mine ? [] : [{ text: r.year + ": " + r.name, node: r.node }] }));
      if (h) h.forEach(add);
      if (s.free && !(grid.mine && state.pick === grid.first + grid.mine.i)) add({ year: state.pick, text: "Picked: " + state.pick });
      if (hover) add({ year: grid.first + hover.i, soft: true });
      return out;
    }
    const nodes = (m) => {
      const out = [];
      if (m.year != null) for (let j = 0; j < grid.ny; j++) out.push([m.year - grid.first, j]);
      if (m.owned != null) for (let i = 0; i < grid.nx; i++) out.push([i, m.owned - MIN_OWNED]);
      if (m.sold != null) for (let i = 0; i < grid.nx; i++) out.push([i, m.sold - (grid.first + i) - MIN_OWNED]);
      return out.filter(([i, j]) => grid.row(i, j));
    };

    function draw(density) {
      if (dead || !grid || !W) return;
      const dpr = density || Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const at = projector();
      drawBox(at);

      const { nx, ny } = grid;
      const layers = grid.top ? ["z", "top"] : ["z"];
      const pts = {};
      layers.forEach((key) => {
        pts[key] = new Array(nx * ny);
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++) {
            const z = heightAt(key, i * ny + j);
            pts[key][i * ny + j] = z == null ? null : at(wx(i), wy(j), wz(z));
          }
      });

      // Marked lines, cut into pieces that are drawn with the square they lie on.
      const list = marks();
      const pieces = new Map();
      list.forEach((m) => {
        const n = nodes(m);
        for (let q = 1; q < n.length; q++) {
          const [a, b] = [n[q - 1], n[q]];
          [[0, 0], [-1, 0], [0, -1]].forEach(([di, dj]) => {
            const id = (Math.min(a[0], b[0]) + di) * ny + Math.min(a[1], b[1]) + dj;
            if (!pieces.has(id)) pieces.set(id, []);
            pieces.get(id).push([a[0] * ny + a[1], b[0] * ny + b[1], m]);
          });
        }
      });

      // Far squares first. For a landscape seen from outside, going towards the
      // viewer along both sides of the floor is exact, no sorting needed.
      const towards = (n, pos, eye) => Array.from({ length: n - 1 }, (_, i) => i).sort((a, b) => Math.abs(pos(b + 0.5) - eye) - Math.abs(pos(a + 0.5) - eye));
      const is = towards(nx, wx, at.eye[0]);
      const js = towards(ny, wy, at.eye[1]);
      const seen = [];
      const lineSoft = css(p.paper, 0.6);
      const square = (key, i, j) => {
        const P = pts[key];
        const a = i * ny + j;
        const ids = [a, a + ny, a + ny + 1, a + 1].filter((k) => P[k]);
        if (ids.length < 3) return;
        const q = ids.map((k) => P[k]);
        if (key === "top") {
          path(q);
          ctx.closePath();
          ctx.fillStyle = css(p.income, 0.16);
          ctx.fill();
        }
        const zero = key === "z" ? patches(ids, q) : [];
        seen.push({ i, j, q, key });
        // One thin line per family, along the years they own the house, and
        // one across for every fifth year.
        const line = (k1, k2, strong) => {
          if (!P[k1] || !P[k2]) return;
          stroke([P[k1], P[k2]], key === "top" ? css(p.income, strong ? 0.6 : 0.28) : strong ? css(p.paper, 0.95) : lineSoft, strong ? 1.1 : 0.7);
        };
        line(a, a + 1, (grid.first + i) % 10 === 0);
        line(a + ny, a + ny + 1, (grid.first + i + 1) % 10 === 0);
        if (j % 5 === 0) line(a, a + ny, true);
        if ((j + 1) % 5 === 0) line(a + 1, a + ny + 1, true);
        zero.forEach((cut) => stroke(cut, css(p.text, 0.9), 1.4)); // break-even
        if (key === "z")
          (pieces.get(a) || []).forEach(([k1, k2, m]) => {
            if (P[k1] && P[k2]) stroke([P[k1], P[k2]], css(m.ridge ? p.ridge : p.text, m.soft ? 0.7 : 1), m.ridge ? 3 : m.soft ? 1.4 : 2.4);
          });
      };
      is.forEach((i) => js.forEach((j) => layers.forEach((key) => square(key, i, j))));
      drawn = seen;

      // The marked lines once more, faint, so the part behind a hill can be followed.
      list.forEach((m) => {
        const n = nodes(m).map(([i, j]) => pts.z[i * ny + j]);
        if (n.length > 1) stroke(n, css(m.ridge ? p.ridge : p.text, m.ridge ? 0.4 : 0.28), m.soft ? 1 : 1.6);
      });
      const mine = drawMine(at, pts.z);
      drawLabels(at);
      drawNames(mine.concat(list), pts, ny);
      if (hover) {
        const q = pts.z[hover.i * ny + hover.j];
        if (q) dot(q, 5);
      }
    }

    // Your own house: a thick line above or below the typical one bought the
    // same year, with the difference between them filled in. Always on top, as
    // half of it would hide inside the hill when it did worse. Returns the names.
    function drawMine(at, Z) {
      const m = grid.mine;
      if (!m) return [];
      const old = morph < 1 && from && from.mine && from.mine.i === m.i && from.mine.points.length === m.points.length ? from.mine.points : null;
      const n = Math.max(1, Math.ceil(m.points.length * reach));
      const a = m.points.slice(0, n).map((q, k) => at(wx(m.i), wy(q.j), wz(old ? lerp(old[k].z, q.z, ease(morph)) : q.z)));
      const b = m.points.slice(0, n).map((q) => Z[m.i * grid.ny + q.j]);
      if (n > 1) {
        path(a.concat(b.slice().reverse()));
        ctx.closePath();
        ctx.fillStyle = css(p.own, 0.3);
        ctx.fill();
        m.points.slice(0, n).forEach((q, k) => q.j % 5 === 0 && stroke([a[k], b[k]], css(p.own, 0.8), 1));
        stroke(b, css(p.paper, 0.9), 5);
        stroke(b, css(p.text), 2.4);
        stroke(a, css(p.paper, 0.95), 7);
        stroke(a, css(p.own), 4);
      }
      if (reach < 1) return [];
      const e = m.points[n - 1];
      const typical = grid.height(grid.row(m.i, e.j));
      const f = s.mode === "share" ? (v) => pct(v) : kr;
      const up = a[n - 1][1] <= b[n - 1][1];
      return [
        { own: true, tags: [{ q: a[n - 1], text: "Your house, " + e.year + ": " + f(e.v), below: !up }] },
        { tags: [{ q: b[n - 1], text: "Typical: " + f(typical), below: up }] },
      ];
    }

    function dot(q, r, colour) {
      ctx.beginPath();
      ctx.arc(q[0], q[1], r, 0, 7);
      ctx.fillStyle = css(colour || p.text);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = css(p.paper);
      ctx.stroke();
    }

    // Names on the marked lines: { text, node: [i, j] } on a small paper tag.
    function drawNames(list, pts, ny) {
      const tags = [];
      list.forEach((m) => {
        (m.tags || (m.text ? [{ text: m.text }] : [])).forEach((t) => {
          let node = t.node;
          if (!node && !t.q) {
            const n = nodes(m);
            node = n[n.length - 1];
          }
          const q = t.q || (node && pts.z[node[0] * ny + node[1]]);
          if (q) tags.push({ q, text: t.text, below: t.below, colour: m.own ? p.own : m.ridge ? p.ridge : p.text });
        });
      });
      ctx.font = "600 12px " + bodyFont;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      const boxes = [];
      tags.forEach((t) => {
        const w = ctx.measureText(t.text).width + 14;
        // Above the point, or below it when the guide's box is in the way.
        if (guide && t.q[0] - w / 2 < guide && t.q[1] - 38 < $(".hs3-guide").offsetHeight + 4) t.below = true;
        let x = clamp(t.q[0] - w / 2, 4, Math.max(4, W - aside - w - 4));
        let y = clamp(t.q[1] + (t.below ? 16 : -38), 4, H - 26);
        // Two tags never lie on top of each other.
        for (let n = 0; n < 6 && boxes.some((b) => x < b.x + b.w + 4 && x + w + 4 > b.x && y < b.y + 26 && y + 26 > b.y); n++) y = clamp(y + (t.below ? 26 : -26), 4, H - 26);
        boxes.push({ x, y, w });
        stroke([t.q, [t.q[0], y + (t.below ? 0 : 22)]], css(t.colour), 1);
        ctx.fillStyle = css(p.paper, 0.94);
        ctx.fillRect(x, y, w, 22);
        ctx.strokeStyle = css(t.colour);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 21);
        ctx.fillStyle = css(p.text);
        ctx.fillText(t.text, x + 7, y + 11.5);
        dot(t.q, 4, t.colour);
      });
    }

    // The same view drawn anew in any size, for the download button (js/export.js).
    function picture(box, scale) {
      const keep = { ctx, W, H, guide, aside, drawn, hover };
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(box.w * scale));
      out.height = Math.max(1, Math.round(box.h * scale));
      try {
        ctx = out.getContext("2d");
        W = box.w;
        H = box.h;
        guide = 0; // not in the picture
        aside = 0;
        hover = null;
        draw(scale);
      } finally {
        ({ ctx, W, H, guide, aside, drawn, hover } = keep);
      }
      return { image: out, w: box.w, h: box.h };
    }
    const legend = () => [
      { kind: "box", color: css(shade(p, 0.7)), label: "Made money" },
      { kind: "box", color: css(shade(p, -0.7)), label: "Lost money" },
    ].concat(ridgesOn() ? [{ kind: "line", color: css(p.ridge), label: "Housing booms, by year of selling" }] : [], grid.mine ? [{ kind: "line", color: css(p.own), label: "Your house" }, { kind: "line", color: css(p.text), label: "Typical house bought the same year" }] : [], s.mode === "both" ? [{ kind: "box", color: css(mix(p.paper, p.income, 0.4)), label: "Income after tax" }] : []);

    const redraw = () => {
      if (!raf && !dead) raf = requestAnimationFrame(tick);
    };
    function tick(now) {
      raf = 0;
      anims = anims.filter((a) => {
        if (a.start == null) a.start = now;
        const t = Math.min(1, (now - a.start) / a.ms);
        a.step(t);
        return t < 1;
      });
      draw();
      if (anims.length) redraw();
    }
    function animate(id, ms, step) {
      anims = anims.filter((a) => a.id !== id);
      if (Dash.motion.reduced() || !ms) step(1);
      else anims.push({ id, ms, step });
      redraw();
    }

    /* ----- Moving the camera ----- */

    function flyTo(view, ms) {
      const a = { ...cam };
      const b = { px: 0, py: 0, ...view };
      const turn = ((((b.az - a.az) % 360) + 540) % 360) - 180; // the short way round
      animate("cam", ms == null ? 1100 : ms, (t) => {
        const e = ease(t);
        ["el", "flat", "zoom", "px", "py"].forEach((k) => (cam[k] = lerp(a[k], b[k], e)));
        cam.az = a.az + turn * e;
        s.cam = { ...cam };
      });
    }
    const showView = (name) => card.querySelectorAll("[data-hs3-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.hs3View === name)));

    /* ----- The steps: what to look at, worked out from the numbers ----- */

    let stepCache = null;
    function steps() {
      if (stepCache) return stepCache;
      const g = grid;
      const years = g.list.map((c) => c.buyYear);
      const iOf = (y) => y - g.first;
      const rateIn = (y) => Math.round(D().rate[y - D().first]) + "%";
      const js = SLICE - MIN_OWNED;
      const after = years.map((y) => ({ y, r: g.row(iOf(y), js) })).filter((v) => v.r).map((v) => ({ y: v.y, v: g.share(v.r), r: v.r }));
      const best = after.reduce((a, b) => (b.v > a.v ? b : a));
      const worst = after.reduce((a, b) => (b.v < a.v ? b : a));
      // Years to sell: the average of everybody who could sell that year.
      const sales = [];
      for (let y = g.first + 15; y <= D().last; y++) {
        const all = years.map((b) => g.row(iOf(b), y - b - MIN_OWNED)).filter(Boolean).map(g.share);
        if (all.length >= 8) sales.push({ y, v: all.reduce((a, b) => a + b, 0) / all.length });
      }
      const boom = sales.reduce((a, b) => (b.v > a.v ? b : a));
      const bust = sales.reduce((a, b) => (b.v < a.v ? b : a));
      let lost = 0;
      let all = 0;
      let lostLate = 0;
      let late = 0;
      for (let i = 0; i < g.nx; i++)
        for (let j = 0; j < g.ny; j++) {
          const r = g.row(i, j);
          if (!r) continue;
          all++;
          if (g.share(r) < 0) lost++;
          if (j + MIN_OWNED >= 25) {
            late++;
            if (g.share(r) < 0) lostLate++;
          }
        }
      const bestRow = g.list[iOf(best.y)];
      const endOf = (c) => c.path[c.path.length - 1];
      const e = endOf(bestRow);
      const sum = (v) => (v < 0 ? "a loss of " + pct(-v) : "a gain of " + pct(v));
      stepCache = [
        {
          title: "Every family since " + g.first,
          text:
            "Each thin line is a family, by the year they bought. The height is the house's gain after " + costs() +
            ", next to their income after tax. <b class=\"is-up\">Green</b>: made money. <b class=\"is-down\">Red</b>: lost money. <b class=\"is-ridge\">Blue</b>: housing booms.",
          view: VIEWS.turn,
          mode: "share",
          ridges: true,
          mark: [],
        },
        {
          title: "What made each ridge",
          text:
            "Each ridge is one year of selling. Best: <b>" + boom.y + "</b> (" + pct(boom.v) +
            " of income on average). Worst: <b>" + bust.y + "</b> (" + pct(bust.v) + ").",
          list: g.ridges.map((r) => "<b>" + r.year + "</b> " + r.why(rateIn)),
          view: { az: 24, el: 48, flat: 0.3, zoom: 1 },
          mode: "share",
          ridges: true,
          mark: [],
        },
        {
          title: "Best and worst after " + SLICE + " years",
          text:
            "Give every family the same " + SLICE + " years. The best year to buy was <b>" + best.y + "</b>: " + sum(best.v) + " of the income they kept. The worst was <b>" +
            worst.y + "</b>: " + sum(worst.v) + ".",
          view: { az: 14, el: 26, flat: 0.3, zoom: 1 },
          mode: "share",
          mark: [{ owned: SLICE, tags: [{ text: "Best: bought " + best.y + ", " + pct(best.v), node: [iOf(best.y), js] }, { text: "Worst: bought " + worst.y + ", " + pct(worst.v), node: [iOf(worst.y), js], below: true }] }],
        },
        {
          title: "Following the " + best.y + " buyers",
          text:
            "Their gain moves with the housing market. After " + SLICE + " years it was " + pct(best.v) + " of their income" +
            (e.owned > SLICE ? "; by " + e.year + ", after " + e.owned + " years, it was " + pct(g.share(e)) + (g.share(e) >= best.v ? "" : g.gain(e) < g.gain(best.r) ? ", because the house lost some of its gain while their income kept adding up" : ", because their income grew faster than the gain") : "") + ".",
          view: { az: 58, el: 40, flat: 0.3, zoom: 1 },
          mode: "share",
          mark: [{ year: best.y, tags: [{ text: "After " + SLICE + " years: " + pct(best.v), node: [iOf(best.y), js] }].concat(e.owned > SLICE + 3 ? [{ text: e.year + ": " + pct(g.share(e)), node: [iOf(best.y), e.owned - MIN_OWNED] }] : []) }],
        },
        {
          title: "From above: where it paid to own",
          text:
            "Seen from above it is a map. The house lost after " + costs() + " in " + pct(lost / all) + " of all these combinations of buying year and years owned. Among those who stayed 25 years or more: " +
            pct(lostLate / late) + ".",
          view: VIEWS.top,
          button: "top",
          mode: "share",
          ridges: true,
          mark: [],
        },
        {
          title: "The house next to the pay",
          text:
            "Now both in kroner, on one scale. The <b class=\"is-income\">purple</b> surface is the income they kept after tax, added up. The one below is the house. The " +
            best.y + " buyers kept " + kr(e.incomeAfterTax) + " of pay by " + e.year + " and the house " + (g.gain(e) < 0 ? "lost " : "added ") + kr(Math.abs(g.gain(e))) + ".",
          view: { az: 40, el: 16, flat: 0, zoom: 1 },
          mode: "both",
          mark: [{ year: best.y, text: "House, bought " + best.y }],
        },
      ];
      return stepCache;
    }

    /* ----- The panel beside it ----- */

    function writePanel() {
      const list = steps();
      const st = list[s.step];
      $(".hs3-title").textContent = st.title;
      $(".hs3-text").innerHTML = st.text;
      $(".hs3-causes").hidden = !st.list;
      $(".hs3-causes").innerHTML = (st.list || []).map((t) => "<li>" + t + "</li>").join("");
      $("[data-hs3-go='-1']").disabled = s.step === 0;
      $("[data-hs3-go='1']").disabled = s.step === list.length - 1;
      card.querySelectorAll("[data-hs3-step]").forEach((b, i) => {
        if (i === s.step) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });
      card.querySelectorAll("[data-hs3-mode] button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === s.mode)));
      card.querySelectorAll("[data-hs3-cost] button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.value === "yes") === s.mortgage)));
      const f = grid.format;
      const stops = [];
      // The scale: red up to 0, a hard edge, then green, as on the hill.
      const span = grid.valueHi - grid.valueLo;
      const at0 = clamp(-grid.valueLo / span, 0, 1);
      const stop = (value, where) => stops.push(css(shade(p, value / grid.most)) + " " + (where * 100).toFixed(2) + "%");
      if (at0 > 0) for (let i = 0; i <= 8; i++) stop(Math.min(-1e-9, grid.valueLo * (1 - i / 8)), (at0 * i) / 8);
      if (at0 < 1) for (let i = 0; i <= 8; i++) stop(Math.max(0, grid.valueLo) + (grid.valueHi - Math.max(0, grid.valueLo)) * (i / 8), at0 + ((1 - at0) * i) / 8);
      $(".hs3-ramp").style.background = "linear-gradient(90deg," + stops.join(",") + ")";
      const zero = (-grid.valueLo / (grid.valueHi - grid.valueLo)) * 100;
      $(".hs3-zero").style.left = zero + "%";
      $(".hs3-zero").hidden = zero < 12 || zero > 88;
      $(".hs3-lo").textContent = f(s.mode === "share" ? grid.valueLo : Math.round(grid.valueLo / 1e5) * 1e5);
      $(".hs3-hi").textContent = f(s.mode === "share" ? grid.valueHi : Math.round(grid.valueHi / 1e5) * 1e5);
      $(".hs3-ramp-label").textContent = "House gain after " + costs() + (s.mode === "share" ? ", share of income after tax" + (nominal() ? " (nominal)" : " (after inflation)") : ", " + units());
      $(".hs3-income-key").hidden = s.mode !== "both";
      canvas.setAttribute("aria-label", "3D landscape of the house's gain by year bought and years owned. " + st.title + ". " + $(".hs3-text").textContent + (grid.mine ? " Your own house is drawn as a line next to the typical one bought in " + (grid.first + grid.mine.i) + "." : ""));
    }

    function goTo(i, ms) {
      s.step = clamp(i, 0, steps().length - 1);
      s.free = false;
      const st = steps()[s.step];
      if (s.mode !== st.mode) {
        s.mode = st.mode;
        rebuild();
      }
      hover = null;
      hideTip();
      writePanel();
      showView(st.button != null ? st.button : s.step === 0 ? "turn" : "");
      flyTo(st.view, ms);
    }

    // New numbers: the surface grows from its old shape into the new one.
    function rebuild() {
      const old = grid;
      grid = build();
      stepCache = null;
      hover = null;
      hideTip();
      from = old && old.nx === grid.nx && old.ny === grid.ny ? old : null;
      if (from) animate("morph", 700, (t) => (morph = t));
      else morph = 1;
      redraw();
    }

    /* ----- Mouse, keys and buttons ----- */

    const inside = (q, x, y) => {
      let hit = false;
      for (let i = 0, j = q.length - 1; i < q.length; j = i++)
        if (q[i][1] > y !== q[j][1] > y && x < ((q[j][0] - q[i][0]) * (y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) hit = !hit;
      return hit;
    };
    // The nearest square under the mouse, then its closest corner.
    function find(x, y) {
      for (let n = drawn.length - 1; n >= 0; n--) {
        const d = drawn[n];
        if (d.key !== "z" || !inside(d.q, x, y)) continue;
        const at = projector();
        let bestNode = null;
        let bestD = 1e9;
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([di, dj]) => {
          const i = d.i + di;
          const j = d.j + dj;
          if (!grid.row(i, j)) return;
          const q = at(wx(i), wy(j), wz(grid.z[i * grid.ny + j]));
          const dist = Math.hypot(q[0] - x, q[1] - y);
          if (dist < bestD) {
            bestD = dist;
            bestNode = { i, j, q };
          }
        });
        return bestNode;
      }
      return null;
    }
    const hideTip = () => (tip.hidden = true);
    function showTip(h) {
      const r = grid.row(h.i, h.j);
      const c = grid.list[h.i];
      const gain = grid.gain(r);
      tip.innerHTML =
        "<b>Bought in " + c.buyYear + ", owned " + r.owned + " years</b><span>If they sold in " + r.year + ", at age " + r.age + "</span>" +
        "<dl><dt>Income, after tax</dt><dd>" + kr(r.incomeAfterTax) + "</dd><dt>House gain, after tax</dt><dd>" + kr(r.gainAfterTax) + "</dd>" +
        (s.mortgage ? "<dt>" + (nominal() ? "Mortgage interest, after tax" : "Mortgage, real cost") + "</dt><dd>" + kr(-r.mortgageCost) + "</dd>" : "") +
        "<dt>Gain ÷ income</dt><dd class=\"" + (gain < 0 ? "is-down" : "is-up") + "\">" + pct(grid.share(r), 1) + "</dd>" +
        (grid.mine && grid.mine.i === h.i && grid.mine.points[h.j] ? "<dt>Your house</dt><dd>" + (s.mode === "share" ? pct(grid.mine.points[h.j].v, 1) : kr(grid.mine.points[h.j].v)) + "</dd>" : "") +
        "</dl><span>Click to follow this family below</span>";
      tip.hidden = false;
      const w = tip.offsetWidth;
      const hh = tip.offsetHeight;
      const left = h.q[0] + 18 + w > W ? h.q[0] - w - 18 : h.q[0] + 18;
      tip.style.transform = "translate(" + Math.round(clamp(left, 4, W - w - 4)) + "px," + Math.round(clamp(h.q[1] - hh / 2, 4, H - hh - 4)) + "px)";
    }

    const free = () => {
      s.free = true;
      showView("");
      anims = anims.filter((a) => a.id !== "cam");
    };
    let drag = null;
    const where = (e) => {
      const b = canvas.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 1) return;
      drag = { x: e.clientX, y: e.clientY, cam: { ...cam }, moved: false, pan: e.shiftKey || e.button === 2 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) {
        const h = find(...where(e));
        const changed = !h !== !hover || (h && (h.i !== hover.i || h.j !== hover.j));
        canvas.style.cursor = h ? "pointer" : "grab";
        if (!changed) return;
        hover = h;
        if (h) showTip(h);
        else hideTip();
        redraw();
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.cam = { ...cam };
        free();
        hover = null;
        hideTip();
        canvas.style.cursor = "grabbing";
      }
      if (drag.pan) {
        cam.px = drag.cam.px + dx;
        cam.py = drag.cam.py + dy;
      } else {
        cam.az = drag.cam.az - dx * 0.35;
        cam.el = clamp(drag.cam.el + dy * 0.3, 0, 90);
        // A flat view gets its depth back as soon as it is turned.
        cam.flat = drag.cam.flat * Math.max(0, 1 - Math.hypot(dx, dy) / 160);
      }
      s.cam = { ...cam };
      redraw();
    });
    const drop = (e) => {
      const d = drag;
      drag = null;
      canvas.style.cursor = "grab";
      if (!d || d.moved || e.type !== "pointerup" || e.button !== 0) return;
      const h = find(...where(e));
      if (!h) return;
      s.free = true; // shows the picked family instead of the step's lines
      onPick(grid.first + h.i);
    };
    canvas.addEventListener("pointerup", drop);
    canvas.addEventListener("pointercancel", drop);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerleave", () => {
      if (drag || !hover) return;
      hover = null;
      hideTip();
      redraw();
    });

    function zoomBy(f, ms) {
      const to = clamp(cam.zoom * f, 0.6, 4);
      s.free = true;
      if (ms) flyTo({ ...cam, zoom: to }, ms);
      else {
        cam.zoom = to;
        s.cam = { ...cam };
        redraw();
      }
    }
    // Plain scrolling still scrolls the page; a pinch on the trackpad zooms.
    canvas.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey && !isFull()) return; // in full screen there is no page to scroll
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * (e.ctrlKey || e.metaKey ? 0.01 : 0.002)));
    }, { passive: false });
    let pinch = 1; // Safari's own pinch events
    canvas.addEventListener("gesturestart", (e) => {
      e.preventDefault();
      pinch = 1;
    });
    canvas.addEventListener("gesturechange", (e) => {
      e.preventDefault();
      zoomBy(e.scale / pinch);
      pinch = e.scale;
    });
    canvas.addEventListener("keydown", (e) => {
      const turn = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key];
      if (turn) {
        e.preventDefault();
        free();
        cam.az += turn[0];
        cam.el = clamp(cam.el + turn[1], 0, 90);
        cam.flat = 0;
        s.cam = { ...cam };
        redraw();
      } else if (e.key === "+" || e.key === "=") zoomBy(1.25, 200);
      else if (e.key === "-") zoomBy(0.8, 200);
      else if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull();
    });

    card.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.matches(".hs3-fold")) fold(!s.closed);
      else if (b.matches(".hs3-full")) toggleFull();
      else if (b.dataset.hs3Go) goTo(s.step + Number(b.dataset.hs3Go));
      else if (b.dataset.hs3Step) goTo(Number(b.dataset.hs3Step));
      else if (b.dataset.hs3View) {
        free();
        showView(b.dataset.hs3View);
        flyTo(VIEWS[b.dataset.hs3View]);
      } else if (b.dataset.hs3Zoom) zoomBy(Number(b.dataset.hs3Zoom), 260);
      else if (b.closest("[data-hs3-mode]")) {
        s.mode = b.dataset.value;
        s.free = true;
        rebuild();
        writePanel();
      } else if (b.closest("[data-hs3-cost]")) {
        s.mortgage = b.dataset.value === "yes";
        rebuild();
        writePanel();
      }
    });

    // Fold the guide away, or bring it back: the graph moves into its place.
    function fold(closed) {
      s.closed = closed;
      $(".hs3-guide").classList.toggle("is-closed", closed);
      const b = $(".hs3-fold");
      b.setAttribute("aria-expanded", String(!closed));
      b.textContent = closed ? "Show guide" : "Hide";
      const a = guide;
      const to = closed ? 0 : $(".hs3-guide").offsetWidth;
      animate("guide", 500, (t) => (guide = lerp(a, to, ease(t))));
    }
    fold(!!s.closed);

    /* ----- Your own house: the calculator in the right corner (js/housing-own.js) ----- */

    const own = Dash.housingOwn.create({
      card,
      state,
      view: s,
      areas,
      // New numbers from the calculator, or only another area.
      onShow(mine, area) {
        if (area && area !== state.area) onArea(area);
        if (!mine) return;
        s.mode = "gain"; // money earned, in kroner
        s.mortgage = true;
        free();
        if (mine.bought <= D().last - MIN_OWNED) onPick(mine.bought);
        rebuild();
        writePanel();
        if (!grid.mine) return;
        reach = 0;
        // Turned so that the side where the line stands is nearest.
        flyTo({ az: grid.mine.i > grid.nx / 2 ? 62 : -48, el: 24, flat: 0.2, zoom: 1 }, 1100);
        animate("mine", 1500, (t) => (reach = ease(t)));
      },
      onRemove() {
        rebuild();
        writePanel();
      },
      // The guide folds away while the calculator is open: one box at a time.
      onToggle(open) {
        if (open && !s.closed) {
          s.unfold = true;
          fold(true);
        } else if (!open && s.unfold) {
          s.unfold = false;
          if (s.closed) fold(false);
        }
        const a = aside;
        animate("aside", 500, (t) => (aside = lerp(a, own.width(), ease(t))));
      },
    });

    /* ----- Full screen: the card with its switches, and the graph in all the rest ----- */

    // Browsers without it for a card (iPhone) get the card laid over the page.
    const isFull = () => card.classList.contains("is-full");
    const setFull = (on) => {
      if (on === isFull()) return;
      card.classList.toggle("is-full", on);
      document.documentElement.classList.toggle("hs3-locked", on);
      const b = $(".hs3-full");
      b.textContent = on ? "Exit full screen" : "Full screen";
      b.setAttribute("aria-pressed", String(on));
      hover = null;
      hideTip();
    };
    const lay = () => {
      if (!card.showPopover) return;
      card.setAttribute("popover", "manual");
      card.showPopover();
      setFull(true);
    };
    const leave = () => {
      if (document.fullscreenElement === card) document.exitFullscreen();
      if (card.hasAttribute("popover")) card.removeAttribute("popover"); // also closes it
      setFull(false);
    };
    function toggleFull() {
      if (isFull()) leave();
      else if (card.requestFullscreen) card.requestFullscreen().catch(lay);
      else lay();
    }
    card.addEventListener("fullscreenchange", () => setFull(document.fullscreenElement === card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isFull()) leave();
    });

    const resize = () => {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      guide = s.closed ? 0 : $(".hs3-guide").offsetWidth;
      aside = own.width();
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      // Right away: changing the size empties the canvas.
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      draw();
      if (anims.length) redraw();
    };
    const watcher = new ResizeObserver(resize);
    watcher.observe(stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);

    return {
      // The page's area, age or loan changed, or another year was picked.
      update() {
        const key = [state.area, state.buyAge, state.refinance, state.basis].join("|");
        if (key !== this.key) {
          this.key = key;
          rebuild();
          writePanel();
          own.refresh();
        }
        redraw();
      },
      // The first time: come down from above to the first step.
      open(fly) {
        own.open();
        if (s.free) showView("");
        else goTo(s.step, 0);
        if (!fly) return;
        cam = { ...cam, az: -28, el: 62 };
        flyTo(steps()[s.step].view, 1800);
      },
      destroy() {
        dead = true;
        if (isFull()) leave();
        if (raf) cancelAnimationFrame(raf);
        watcher.disconnect();
      },
      steps,
      grid: () => grid,
      view: s,
      draw,
      picture,
      legend,
    };
  }

  /* ---------- The card ---------- */

  const seg = (attr, label, options, current) =>
    '<div class="wt-control"><span class="wt-control-label" id="hs3-' + attr + '-label">' + label + '</span><div class="segmented" role="group" aria-labelledby="hs3-' + attr +
    '-label" data-hs3-' + attr + ">" + options.map(([v, t]) => '<button type="button" data-value="' + v + '" aria-pressed="' + (v === current) + '">' + t + "</button>").join("") + "</div></div>";

  // The graph first, the settings of the whole page under it (Erik, January 2027).
  // `first` and `last` are the page's own switches, `after` what opens under them.
  function html({ first, last, after, source, view }) {
    const s = view;
    return `
      <div class="card sg-card hs3-card" id="ha-card-surface">
        <div class="visually-hidden">
          <h2 id="ha-surface-title">The best and worst years to own a house</h2>
          <p class="card-sub">What the house gained after taxes, next to the income the family kept after tax. Every year of buying since ${FIRST}, for every length of owning it from ${MIN_OWNED} years up.</p>
        </div>
          <div class="hs3-stage">
            <canvas tabindex="0" role="img" title="Drag to turn it, Shift and drag to move it. Click a line to follow that family below."></canvas>
            <div class="hs3-guide">
              <div class="hs3-nav">
                <button type="button" class="hs3-go" data-hs3-go="-1" aria-label="Previous step">←</button>
                <div class="hs3-dots">${[0, 1, 2, 3, 4, 5].map((i) => '<button type="button" data-hs3-step="' + i + '" aria-label="Step ' + (i + 1) + ' of 6">' + (i + 1) + "</button>").join("")}</div>
                <button type="button" class="hs3-go" data-hs3-go="1" aria-label="Next step">→</button>
                <button type="button" class="hs3-fold" aria-expanded="true">Hide</button>
              </div>
              <div class="hs3-story" aria-live="polite">
                <h3 class="hs3-title"></h3>
                <p class="hs3-text"></p>
                <ul class="hs3-causes" hidden></ul>
              </div>
            </div>
            <div class="hs3-key">
              <p class="hs3-ramp-label"></p>
              <div class="hs3-ramp"></div>
              <p class="hs3-ramp-ends"><span class="hs3-lo"></span><span class="hs3-zero">0</span><span class="hs3-hi"></span></p>
              <p class="hs3-income-key" hidden><i></i>Income after tax, added up</p>
            </div>
            <div class="hs3-tip" hidden></div>
            <div class="hs3-tools">
              <div class="segmented" role="group" aria-label="Zoom"><button type="button" data-hs3-zoom="0.8" aria-label="Zoom out">−</button><button type="button" data-hs3-zoom="1.25" aria-label="Zoom in">+</button></div>
              <div class="segmented"><button type="button" class="hs3-full" aria-pressed="false" title="Full screen (F)">Full screen</button></div>
              ${Dash.housingOwn.button()}
            </div>
            ${Dash.housingOwn.html()}
          </div>
        <div class="wt-controls ha-controls">
          ${first}
          ${seg("mode", "Height shows", [["share", "Gain ÷ income"], ["gain", "House gain, kr"], ["both", "Income and house, kr"]], s.mode)}
          <div class="wt-control"><span class="wt-control-label" id="hs3-view-label">View</span><div class="segmented" role="group" aria-labelledby="hs3-view-label">${VIEW_BUTTONS.map(([v, t]) => '<button type="button" data-hs3-view="' + v + '" aria-pressed="false">' + t + "</button>").join("")}</div></div>
          ${seg("cost", "Gain after", [["no", "Taxes"], ["yes", "Taxes and mortgage"]], s.mortgage ? "yes" : "no")}
          ${last}
        </div>
        ${after}
        ${source}
      </div>`;
  }

  Dash.housingSurface = { create, html, start: () => ({ step: 0, mode: "share", mortgage: false, free: false, closed: true, cam: null, mine: null, draft: null, ownOpen: false }) };
})();
