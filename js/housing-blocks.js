/*
 * housing-blocks.js — Housing > Block map: Denmark built from thousands of
 * small 3D blocks, one per 2.5 × 2.5 km. Colour and height show one number at
 * a time; picking another number makes the blocks swirl together into a small
 * object (a house, coins, an hourglass…) and fly out again as the next map.
 *
 * Erik asked for this look in December 2026, after a video of US maps by
 * @zxckjp on X. The numbers are in js/data/housing-blocks.js, made by
 * tools/build-housing-blocks.js from the data of the other Housing pages.
 *
 *   STATS      the numbers you can pick: classes, colours, object
 *   OBJECTS    the shapes the blocks form in between, as little 3D formulas
 *   scene()    the drawing: plain WebGL 2, no library. Every block is one box
 *              that the graphics card moves from where it is (A) to where it
 *              is going (B), so thousands of blocks stay smooth.
 *   render()   the page around it: buttons, key, highest and lowest
 *
 * Nothing is drawn while nothing moves. With "reduce motion" on, the maps
 * change at once. Colours are --hb-* in css/themes.css.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_BLOCKS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RAD = Math.PI / 180;

  /* ---------- The numbers ---------- */

  const YEAR = 2026;
  const COL = { c: 0, r: 1, m: 2, n: 3, price: 4, built: 5 };
  // breaks: where each colour starts, after the first. tall: 0–1, how high a
  // block stands. block: the number in one square (missing = the
  // municipality's number everywhere in it). whole: only whole numbers.
  const STATS = [
    {
      id: "homes",
      whole: true,
      label: "Homes for sale",
      title: "Homes for sale",
      sub: "Homes for sale in each block of 2.5 × 2.5 km",
      key: "Homes for sale per block",
      object: "house",
      breaks: [1, 3, 6, 10, 20, 50],
      block: (b) => b[COL.n],
      muni: (m) => m.homes,
      tall: (v) => Math.sqrt(v / 323),
      text: (v) => num(v) + (v === 1 ? " home" : " homes"),
      tick: (v) => num(v),
      heads: ["Most homes for sale", "Fewest"],
      source: "homes",
    },
    {
      id: "price",
      label: "Asking price",
      title: "Asking price per m²",
      sub: "The middle asking price per m² of the 15 homes for sale nearest to each block",
      key: "Asking price, kr per m²",
      object: "coins",
      breaks: [6000, 9000, 13000, 20000, 30000, 50000],
      block: (b) => b[COL.price] * 100,
      muni: (m) => m.price,
      tall: (v) => v / 100000,
      text: (v) => num(Math.round(v / 100) * 100) + " kr/m²",
      tick: (v) => v / 1000 + "k",
      heads: ["Most expensive", "Cheapest"],
      source: "homes",
    },
    {
      id: "age",
      whole: true,
      label: "Age",
      title: "Age of the homes for sale",
      sub: "How old the middle one of the 15 homes for sale nearest to each block is",
      key: "Age in years",
      object: "windmill",
      breaks: [45, 55, 65, 75, 95, 115],
      block: (b) => Math.max(0, YEAR - b[COL.built]),
      muni: (m) => YEAR - m.built,
      tall: (v) => (0.4 * v) / 180,
      text: (v) => num(v) + " years (built " + (YEAR - v) + ")",
      short: (v) => num(v) + " years",
      tick: (v) => num(v),
      heads: ["Oldest homes", "Newest homes"],
      source: "homes",
    },
    {
      id: "days",
      whole: true,
      label: "Days to sell",
      title: "Days it takes to sell a home",
      sub: "Average time on the market in each municipality, the four quarters up to Q2 2026",
      key: "Days to sell",
      object: "hourglass",
      breaks: [75, 100, 125, 150, 175, 200],
      muni: (m) => m.days,
      tall: (v) => (0.5 * v) / 302,
      text: (v) => num(v) + " days",
      tick: (v) => num(v),
      heads: ["Slowest to sell", "Quickest to sell"],
      source: "fd",
    },
    {
      id: "cut",
      label: "Discount",
      title: "Discount off the asking price",
      sub: "How far below the last asking price homes sell in each municipality, the four quarters up to Q2 2026",
      key: "Discount in %",
      object: "tag",
      breaks: [2, 3, 4, 5, 6, 7],
      muni: (m) => m.cut,
      tall: (v) => (0.5 * v) / 11.25,
      text: (v) => num(v, 1) + "%",
      tick: (v) => num(v),
      heads: ["Biggest discount", "Smallest discount"],
      source: "fd",
    },
    {
      id: "since",
      label: "Since 2000",
      title: "Sale prices since 2000",
      sub: "How many times higher the sale price per m² is than in 2000, not adjusted for inflation",
      key: "Price now ÷ price in 2000",
      object: "bars",
      breaks: [1.6, 1.9, 2.2, 2.6, 3, 3.6],
      muni: (m) => m.since,
      tall: (v) => (0.6 * v) / 5.66,
      text: (v) => num(v, 1) + " times",
      tick: (v) => num(v, 1),
      heads: ["Risen the most", "Risen the least"],
      source: "fd",
    },
  ];
  const statOf = (id) => STATS.find((s) => s.id === id);
  const valueOf = (s, b) => (s.block ? s.block(b) : s.muni(D().munis[b[COL.m]]));
  const classOf = (s, v) => s.breaks.filter((x) => v >= x).length;

  // "--hb-price: #a, #b, …" -> a list of CSS colours.
  const list = (name) => (Dash.cssColor(name) || "").split(",").map((c) => c.trim()).filter(Boolean);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  /* ---------- The objects ---------- */

  // Each takes a place (x right, y up, z towards you, all -1 to 1) and gives
  // the number of a colour in its --hb-<object> list, or -1 for empty.
  const box = (x, y, a, b, c, d) => x >= a && x <= b && y >= c && y <= d;
  const OBJECTS = {
    // walls, roof, door, windows, chimney
    house(x, y, z) {
      if (Math.abs(z) <= 0.12 && box(x, y, 0.34, 0.54, 0.1, 0.86)) return 4;
      if (y > 0.02) {
        const half = 0.86 * (1 - (y - 0.02) / 0.84);
        if (y > 0.86 || Math.abs(x) > half || Math.abs(z) > 0.62) return -1;
        if (Math.abs(x) > half - 0.17) return 1;
        if (Math.abs(z) > 0.5) return -1;
        return z > 0.44 && x * x + (y - 0.28) * (y - 0.28) < 0.013 ? 3 : 0;
      }
      if (y < -0.8 || Math.abs(x) > 0.64 || Math.abs(z) > 0.5) return -1;
      if (z > 0.44) {
        if (box(x, y, -0.13, 0.13, -0.8, -0.28)) return 2;
        if (box(Math.abs(x), y, 0.27, 0.51, -0.5, -0.22) && Math.abs(Math.abs(x) - 0.39) > 0.02) return 3;
      }
      return 0;
    },
    // gold, its shade, its shine
    coins(x, y, z) {
      const stack = [[-0.56, 0.12, 0.34, 0.05], [0.12, -0.2, 0.36, 0.8], [0.6, 0.34, 0.32, -0.38]].find(([cx, cz, r, top]) => y <= top && Math.hypot(x - cx, z - cz) <= r);
      if (!stack || y < -0.8) return -1;
      const d = Math.hypot(x - stack[0], z - stack[1]) / stack[2];
      if (y > stack[3] - 0.05) return d < 0.55 ? 1 : d < 0.72 ? 2 : 0;
      return ((y + 0.8) % 0.17) < 0.045 ? 1 : 0;
    },
    // tower, cap, sails, door
    windmill(x, y, z) {
      const u = x * 0.85 + (y - 0.22) * 0.53, w = -x * 0.53 + (y - 0.22) * 0.85;
      if (z > 0.44 && z < 0.56) {
        for (const [a, b] of [[u, w], [w, -u], [-u, -w], [-w, u]]) {
          if (a > 0 && a < 0.98 && Math.abs(b) < 0.03) return 2;
          if (a > 0.2 && a < 0.98 && b > 0 && b < 0.2 && (a * 100) % 13 < 9) return 4;
        }
      }
      if (Math.hypot(u, w) < 0.07 && z > 0 && z < 0.6) return 2;
      if (y > 0.2) return y < 0.56 && (x / 0.31) ** 2 + ((y - 0.2) / 0.36) ** 2 + (z / 0.4) ** 2 < 1 ? 1 : -1;
      if (y < -0.98) return -1;
      const r = 0.28 + ((0.2 - y) / 1.18) * 0.2;
      if (Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) * 0.72) > r) return -1;
      if (z > 0 && box(x, y, -0.1, 0.1, -0.98, -0.62)) return 3;
      return z > 0 && box(x, y, -0.06, 0.06, -0.38, -0.22) ? 3 : 0;
    },
    // wood, glass, sand
    hourglass(x, y, z) {
      const d = Math.hypot(x, z), a = Math.abs(y);
      if (a > 0.95) return -1;
      if (a > 0.8) return d < 0.62 ? 0 : -1;
      for (const k of [0.6, 2.7, 4.8]) if (Math.hypot(x - 0.54 * Math.cos(k), z - 0.54 * Math.sin(k)) < 0.05) return 0;
      if (d > 0.06 + 0.42 * Math.pow(a / 0.8, 0.8)) return -1;
      return (y > 0 && y < 0.42) || y < -0.42 ? 2 : 1;
    },
    // the tag, what is written on it
    tag(x, y, z) {
      if (Math.abs(z) > 0.13) return -1;
      const u = x * 0.82 + y * 0.57, v = -x * 0.57 + y * 0.82;
      if (u < -0.92 || u > 0.92 || Math.abs(v) > 0.56 - Math.max(0, u - 0.42) * 0.72) return -1;
      if (Math.hypot(u - 0.66, v) < 0.1) return -1;
      if (z < 0.06) return 0;
      // The % stands upright on the tilted tag.
      const p = x + 0.16, q = y + 0.11;
      const ring = (a, b) => { const d = Math.hypot(a, b); return d > 0.06 && d < 0.16; };
      if (ring(p + 0.2, q - 0.17) || ring(p - 0.2, q + 0.17)) return 1;
      return Math.abs(p * 0.8 - q * 0.6) < 0.045 && Math.abs(p * 0.6 + q * 0.8) < 0.36 ? 1 : 0;
    },
    // four bars, low to high, and the arrow
    bars(x, y, z) {
      if (Math.abs(z) < 0.1) {
        const along = (x + 0.88) * 0.84 + (y + 0.2) * 0.54, off = Math.abs((y + 0.2) * 0.84 - (x + 0.88) * 0.54);
        if (along > 0 && along < 1.65 && off < 0.06) return 4;
        if (along >= 1.6 && along < 1.96 && off < (1.96 - along) * 0.62) return 4;
      }
      if (Math.abs(z) > 0.2 || y < -0.9) return -1;
      const i = [-0.69, -0.23, 0.23, 0.69].findIndex((c) => Math.abs(x - c) < 0.17);
      return i >= 0 && y < [-0.58, -0.3, 0, 0.3][i] ? i : -1;
    },
  };

  // An object in as many little cubes as there are blocks: only the ones you
  // can see, as fine as the number allows. Left-over blocks hide inside others.
  const shapes = {};
  function shape(name, count) {
    if (shapes[name]) return shapes[name];
    const fn = OBJECTS[name];
    const cut = (res) => {
      const at = (i) => ((i + 0.5) / res) * 2 - 1;
      const grid = new Int8Array(res * res * res).fill(-1);
      for (let k = 0; k < res; k++) for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) grid[(k * res + j) * res + i] = fn(at(i), at(j), at(k));
      const empty = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= res || j >= res || k >= res || grid[(k * res + j) * res + i] < 0;
      const out = [];
      for (let k = 0; k < res; k++) for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
        const c = grid[(k * res + j) * res + i];
        if (c >= 0 && (empty(i, j, k + 1) || empty(i, j + 1, k) || empty(i + 1, j, k) || empty(i - 1, j, k) || empty(i, j - 1, k))) out.push([at(i), at(j), at(k), c]);
      }
      return { out, res };
    };
    let lo = 16, hi = 110, best = cut(lo);
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1, r = cut(mid);
      if (r.out.length <= count) (lo = mid), (best = r);
      else hi = mid;
    }
    return (shapes[name] = { cubes: best.out, size: 2 / best.res });
  }

  /* ---------- Denmark ---------- */

  // Places in blocks from the middle of the map: x east, y north. Bornholm
  // lies 150 km further east, so it moves into a box, as on Denmark maps.
  const BOX = { x0: 97, x1: 118, y0: 5, y1: 25 };
  let land = null;
  function layout() {
    if (land) return land;
    const { blocks, munis } = D();
    const isl = munis.findIndex((m) => m.code === "bornholm");
    const main = blocks.filter((b) => b[2] !== isl), other = blocks.filter((b) => b[2] === isl);
    const span = (l, i) => [Math.min(...l.map((b) => b[i])), Math.max(...l.map((b) => b[i]))];
    const [c0, c1] = span(main, 0), [r0, r1] = span(main, 1), [i0, i1] = span(other, 0), [j0, j1] = span(other, 1);
    const cx = (c0 + c1) / 2, cy = (r0 + r1) / 2;
    const dx = Math.round((BOX.x0 + BOX.x1 - i0 - i1) / 2), dy = Math.round((BOX.y0 + BOX.y1 - j0 - j1) / 2);
    const cells = blocks.map((b) => (b[2] === isl ? { x: b[0] + dx - cx, y: cy - b[1] - dy, b } : { x: b[0] - cx, y: cy - b[1], b }));
    const byPlace = new Map();
    cells.forEach((q, i) => byPlace.set(Math.round(q.x * 2) + "," + Math.round(q.y * 2), i));
    const capital = new Set(["kbh", "frederiksberg", "gentofte", "gladsaxe", "lyngby", "rudersdal", "hvidovre", "taarnby", "ballerup", "glostrup", "brondby", "albertslund", "hojetaastrup", "furesoe", "horsholm", "dragor", "rodovre", "herlev", "ishoj", "vallensbaek", "greve", "solrod", "egedal", "allerod", "roskilde", "koge", "fredensborg"]);
    const isCapital = munis.map((m) => capital.has(m.code));
    return (land = {
      cells,
      cx, cy,
      radius: Math.max(...cells.map((q) => Math.hypot(q.x, q.y))),
      find: (x, y) => { // the block standing on a place, or -1
        const i = byPlace.get(2 * Math.round(x - cells[0].x) + Math.round(cells[0].x * 2) + "," + (2 * Math.round(y - cells[0].y) + Math.round(cells[0].y * 2)));
        return i == null ? -1 : i;
      },
      frame: [[BOX.x0 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y0], [BOX.x0 - cx, cy - BOX.y0]],
      areas: {
        all: cells.map((q) => [q.x, q.y]).concat([[BOX.x0 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y1]]),
        capital: cells.filter((q) => isCapital[q.b[2]]).map((q) => [q.x, q.y]),
      },
    });
  }

  /* ---------- The drawing ---------- */

  const TALL = 20; // the highest block, in block widths
  const FLOAT = 1.4; // the map hovers this far over the paper
  const LIGHT = [-0.46, 0.5, 0.733]; // towards the light: up left, over your shoulder
  const F = 1 / Math.tan(13 * RAD); // a long lens: 26° from top to bottom

  const VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 aA; layout(location=3) in vec2 aSA; layout(location=4) in vec3 aCA;
  layout(location=5) in vec3 aB; layout(location=6) in vec2 aSB; layout(location=7) in vec3 aCB;
  layout(location=8) in vec3 aR; layout(location=9) in float aM;
  uniform float uT, uDt, uRad, uHot, uHotT, uZ; uniform int uKind; uniform bool uLightPass;
  uniform mat3 uObj, uCam, uSun; uniform vec3 uAt; uniform vec4 uLens; uniform float uFar; // uLens: f/aspect, f, distance, near
  out vec3 vN, vC, vL, vS, vW; flat out float vDim;
  const float PI = 3.14159265, FLOAT = ${FLOAT.toFixed(2)};
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  // The map's blocks stand lower when the camera is close (uZ).
  float low(float z, bool map) { return map ? FLOAT + (z - FLOAT) * uZ : z; }
  // The blocks nearest the middle leave, and land, first.
  float own(float t) {
    float d = clamp(length((uKind == 0 ? aA : aB).xy) / uRad * .8 + aR.x * .2, 0., 1.);
    float q = clamp(t * 1.9 - d * .9, 0., 1.);
    return q * q * (3. - 2. * q);
  }
  vec3 at(float e) {
    float w = sin(PI * e), turn = uKind == 0 ? 4.2 : 1.1;
    vec2 v = mix(rot(-turn * e) * aA.xy, rot(turn * (1. - e)) * aB.xy, e);
    if (uKind == 0) v = mix(v, v / (length(v) + .01) * uRad * (.36 + .38 * aR.y), .8 * w);
    return vec3(v, mix(low(aA.z, uKind == 0), low(aB.z, uKind == 1), e) + w * (uKind == 0 ? 8. + 22. * aR.z : 5. + 26. * aR.z));
  }
  void main() {
    float e = own(uT), w = sin(PI * e);
    vec2 s = mix(aSA * vec2(1., uKind == 0 ? uZ : 1.), aSB * vec2(1., uKind == 1 ? uZ : 1.), e) * (1. - .2 * w);
    vec3 size = vec3(s.x, s.x, s.y), p = aP * size;
    float k = uKind == 0 ? e : 1. - e;
    mat3 o = mat3(1.); 
    for (int i = 0; i < 3; i++) o[i] = normalize(mix(o[i], uObj[i], k));
    if (w > .001) {
      vec3 a = normalize(aR - .5 + vec3(.01, .02, .03)); float g = w * 7. * (aR.y - .5), c = cos(g), d = sin(g);
      o = o * (mat3(c) + (1. - c) * outerProduct(a, a) + d * mat3(0., a.z, -a.y, -a.z, 0., a.x, a.y, -a.x, 0.));
    }
    vec3 c = at(e), off = o * p, q = c + off;
    // A streak behind blocks that move fast.
    vec3 go = c - at(own(uT - uDt));
    q -= go * .5 * min(1., 7. / (length(go) + .001)) * step(dot(off, go), 0.);
    vN = o * aN; vL = aP * size; vS = size; vC = mix(aCA, aCB, e); vW = q;
    vDim = uHot < 0. || abs(aM - uHot) < .5 ? 0. : uHotT;
    if (uLightPass) { vec3 l = q * uSun; gl_Position = vec4(l.xy / 150., -l.z / 260., 1.); return; }
    vec3 v = (q - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth);
  }`;
  const SHADE = `
  uniform mediump sampler2DShadow uShadow; uniform mat3 uSun;
  float lit(vec3 p) {
    vec3 l = p * uSun; vec3 s = vec3(l.xy / 150., -l.z / 260.) * .5 + .5;
    float t = 0.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) t += texture(uShadow, s + vec3(vec2(i, j) / 2048., -.0012));
    return t / 9.;
  }`;
  const FRAGMENT = `#version 300 es
  precision highp float;
  in vec3 vN, vC, vL, vS, vW; flat in float vDim; out vec4 o;
  uniform bool uLightPass; uniform vec3 uLight, uPaper; uniform mat3 uCam;
  ${SHADE}
  void main() {
    if (uLightPass) { o = vec4(1.); return; }
    vec3 n = normalize(vN); float d = dot(n, uLight);
    // The top shows exactly the colour in the key; the sides are darker.
    float b = mix(.58, 1., clamp(max(d, dot(n, uCam[2]) * .7) / uLight.z, 0., 1.));
    // A thin edge around every block: light towards the light, dark away from it.
    vec3 h = vS * .5 - abs(vL), px = fwidth(vL) + 1e-4; vec3 side = step(abs(h), vec3(1e-3)) * 9.;
    vec3 edge = (1. - smoothstep(vec3(0.), max(px * 1.1, vec3(.09)), h + side)) * clamp(.35 / px, 0., 1.);
    b += .1 * max(edge.x * step(vL.x, 0.), edge.y * step(0., vL.y)) - .17 * max(edge.x * step(0., vL.x), edge.y * step(vL.y, 0.));
    // Tall blocks look stacked.
    if (vS.z > 1.5 * vS.x && abs(n.z) < .5) { float g = fract((vL.z + vS.z * .5) / vS.x); b -= .12 * (1. - smoothstep(0., .16, g)) * clamp(.35 / px.z, 0., 1.); }
    float s = d > 0. ? lit(vW + n * .12) : 1.;
    vec3 c = vC * b * mix(vec3(.66, .68, .76), vec3(1.), s);
    o = vec4(mix(c, uPaper, vDim), 1.);
  }`;
  const FLOOR_VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; uniform mat3 uCam; uniform vec3 uAt; uniform vec4 uLens; uniform float uFar; out vec3 vW;
  void main() { vW = aP; vec3 v = (aP - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth); }`;
  const FLOOR_FRAGMENT = `#version 300 es
  precision highp float; in vec3 vW; out vec4 o; uniform vec4 uInk; uniform bool uLine;
  ${SHADE}
  void main() { float a = uInk.a * (uLine ? 1. : (1. - lit(vW)) * smoothstep(148., 120., length(vW.xy))); o = vec4(uInk.rgb * a, a); }`;

  // uCam and uSun hold right, up, back as columns; "p * matrix" gives p in them.
  function basis(yaw, tilt) {
    const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
    return [cy, sy, 0, -sy * ct, cy * ct, st, sy * st, -cy * st, ct];
  }
  const col = (m, i) => m.slice(i * 3, i * 3 + 3);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const times = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]);

  function scene(canvas, onFrame) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    const L = layout(), N = L.cells.length;

    const program = (vs, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      const at = {};
      return { use: () => gl.useProgram(p), u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
    };

    let blocks, floor, vao, floorVao, bufs, shadowMap, shadowFb;
    function setup() {
      blocks = program(VERTEX, FRAGMENT);
      floor = program(FLOOR_VERTEX, FLOOR_FRAGMENT);
      // One box: six faces of two triangles.
      const cube = [];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const p = (u, v) => { const q = [0, 0, 0]; q[a] = s / 2; q[(a + 1) % 3] = u / 2; q[(a + 2) % 3] = v / 2; const n = [0, 0, 0]; n[a] = s; return [...q, ...n]; };
        const [k, l, m, n] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
        cube.push(...(s > 0 ? [k, l, m, k, m, n] : [k, m, l, k, n, m]).flat());
      }
      const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
      const attr = (i, n, stride, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, each); };
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      buffer(new Float32Array(cube));
      attr(0, 3, 6, 0, 0);
      attr(1, 3, 6, 3, 0);
      // A and B: place (3), size across and up (2), colour (3).
      bufs = [2, 5].map((i) => {
        const b = buffer(new Float32Array(N * 8), gl.DYNAMIC_DRAW);
        attr(i, 3, 8, 0, 1);
        attr(i + 1, 2, 8, 3, 1);
        attr(i + 2, 3, 8, 5, 1);
        return b;
      });
      const each = new Float32Array(N * 4);
      L.cells.forEach((q, i) => each.set([seed[i][0], seed[i][1], seed[i][2], q.b[2]], i * 4));
      buffer(each);
      attr(8, 3, 4, 0, 1);
      attr(9, 1, 4, 3, 1);
      floorVao = gl.createVertexArray();
      gl.bindVertexArray(floorVao);
      const E = 150, f = L.frame;
      const thin = 0.14;
      const strip = (a, b) => { // a line on the paper
        const along = a[1] === b[1];
        const [x0, x1, y0, y1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
        const [p, q, r, s] = along ? [x0 - thin, x1 + thin, y0 - thin, y0 + thin] : [x0 - thin, x0 + thin, y0, y1];
        return [p, r, 0, q, r, 0, q, s, 0, p, r, 0, q, s, 0, p, s, 0];
      };
      buffer(new Float32Array([-E, -E, 0, E, -E, 0, E, E, 0, -E, -E, 0, E, E, 0, -E, E, 0, ...f.flatMap((a, i) => strip(a, f[(i + 1) % 4]))]));
      attr(0, 3, 3, 0, 0);
      gl.bindVertexArray(null);
      shadowMap = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      shadowFb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
      gl.drawBuffers([gl.NONE]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // The same "random" numbers every time, so a map always builds the same way.
    let r = 7;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const seed = L.cells.map(() => [rand(), rand(), rand()]);
    // Blocks near the middle of the map become the middle of the object.
    const inward = L.cells.map((q, i) => [Math.hypot(q.x, q.y) + 14 * seed[i][0], i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

    const sun = (() => {
      const yaw = Math.atan2(LIGHT[0], -LIGHT[1]), tilt = Math.acos(LIGHT[2]);
      return basis(yaw, tilt);
    })();

    const s = {
      yaw: 0, tilt: 30 * RAD, area: "all", mix: 0, // mix: 0 = all of Denmark, 1 = the capital
      kind: 1, t: 1, dt: 0, hot: -1, hotT: 0, obj: basis(0, 0),
      W: 0, H: 0,
      heights: new Float32Array(N), colours: null, theme: null,
    };

    function mapState(stat) {
      const out = new Float32Array(N * 8), ramp = list("--hb-" + stat.id).map(rgb), none = rgb(list("--hb-none")[0]);
      L.cells.forEach((q, i) => {
        const v = valueOf(stat, q.b);
        const h = v == null ? 1 : 1 + TALL * clamp(stat.tall(v), 0, 1);
        s.heights[i] = h;
        out.set([q.x, q.y, FLOAT + h / 2, 1, h, ...(v == null ? none : ramp[classOf(stat, v)])], i * 8);
      });
      return out;
    }
    // The object faces you, wherever you turned the map, a little from the side.
    function objectState(name) {
      const { cubes, size } = shape(name, N), colours = list("--hb-" + name).map(rgb);
      const cam = basis(s.yaw, s.tilt), [sy, cy, sp, cp] = [Math.sin(-0.5), Math.cos(-0.5), Math.sin(0.36), Math.cos(0.36)];
      const o = [[cy, sp * sy, -cp * sy], [0, cp, sp], [sy, -sp * cy, cp * cy]].flatMap((axis) => times(cam, axis));
      s.obj = o;
      // In the middle of the picture, high enough to clear the paper, and
      // smaller when the camera is close.
      const c = camera(s.W, s.H), half = 0.118 * c.d;
      const mid = c.at.map((v, i) => v + (cam[6 + i] * half * (0.95 * Math.sin(s.tilt) + 0.75)) / Math.max(0.5, Math.cos(s.tilt)));
      const order = cubes.map((c, i) => [Math.hypot(c[0], c[1], c[2]), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const out = new Float32Array(N * 8);
      inward.forEach((cell, k) => {
        // Spread the blocks evenly over the cubes; doubles sit inside each other.
        const q = cubes[order[Math.floor((k * cubes.length) / N)]];
        const p = times(o, [q[0] * half, q[1] * half, q[2] * half]);
        out.set([p[0] + mid[0], p[1] + mid[1], p[2] + mid[2], size * half, size * half, ...colours[q[3]]], cell * 8);
      });
      return out;
    }
    const upload = (i, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };

    // How far away, and where to look, so all the places fit the picture.
    const low = () => 1 - 0.6 * s.mix;
    const FITS = ["all", "capital"];
    function fit(points, cam, W, H) {
      const [right, up, back] = [0, 1, 2].map((i) => col(cam, i));
      const pad = [18, 14, 18, 52]; // left, top, right, bottom (the key)
      const fx = (F * H) / 2, mx = (W - pad[0] - pad[2]) / 2, my = (H - pad[1] - pad[3]) / 2;
      const ps = points.map((p) => { const q = [p[0], p[1], FLOAT + 5]; return [dot(q, right), dot(q, up), dot(q, back)]; });
      let a = 0, b = 0, d = 300;
      for (let n = 0; n < 6; n++) {
        d = 1;
        ps.forEach((p) => { d = Math.max(d, p[2] + (Math.abs(p[0] - a) * fx) / mx, p[2] + (Math.abs(p[1] - b) * fx) / my); });
        const e = [Infinity, -Infinity, Infinity, -Infinity];
        ps.forEach((p) => { const k = 1 / (d - p[2]), x = (p[0] - a) * k, y = (p[1] - b) * k; e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.min(e[2], y); e[3] = Math.max(e[3], y); });
        a += ((e[0] + e[1]) / 2) * d;
        b += ((e[2] + e[3]) / 2) * d;
      }
      a += (((pad[2] - pad[0]) / 2) * d) / fx;
      b += (((pad[1] - pad[3]) / 2) * d) / fx;
      return { at: [0, 1, 2].map((i) => right[i] * a + up[i] * b), d };
    }
    function camera(W, H) {
      const cam = basis(s.yaw, s.tilt);
      const [a, b] = FITS.map((k) => fit(L.areas[k], cam, W, H));
      const m = s.mix, d = a.d * Math.pow(b.d / a.d, m);
      // Zooming and moving together, so the capital stays in the picture on the way.
      const k = m === 0 || m === 1 ? m : (a.d - d) / (a.d - b.d);
      return { cam, at: a.at.map((x, i) => x + (b.at[i] - x) * k), d, W, H };
    }

    let last = null; // the camera of the last frame, for the pointer
    function draw(W, H) {
      if (gl.isContextLost()) return;
      const c = (last = camera(W, H));
      const light = Float32Array.from(LIGHT), sunM = Float32Array.from(sun);
      const lens = [(F * H) / W, F, c.d, Math.max(4, c.d - 170)], far = c.d + 200;
      const paper = rgb(list("--hb-paper")[0]);
      const dark = document.documentElement.dataset.mode === "dark";
      const line = rgb(Dash.cssColor("--muted"));
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      // 1. What the light sees.
      blocks.use();
      const u = blocks.u;
      gl.uniform1i(u("uKind"), s.kind);
      gl.uniform1f(u("uT"), s.t);
      gl.uniform1f(u("uDt"), s.t > 0 && s.t < 1 ? s.dt : 0);
      gl.uniform1f(u("uRad"), L.radius);
      gl.uniform1f(u("uHot"), s.hot);
      gl.uniform1f(u("uHotT"), s.hotT);
      gl.uniform1f(u("uZ"), low());
      gl.uniformMatrix3fv(u("uObj"), false, s.obj);
      gl.uniformMatrix3fv(u("uCam"), false, c.cam);
      gl.uniformMatrix3fv(u("uSun"), false, sunM);
      gl.uniform3fv(u("uAt"), c.at);
      gl.uniform4fv(u("uLens"), lens);
      gl.uniform1f(u("uFar"), far);
      gl.uniform3fv(u("uLight"), light);
      gl.uniform3fv(u("uPaper"), paper);
      gl.uniform1i(u("uShadow"), 0);
      gl.uniform1i(u("uLightPass"), 1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.viewport(0, 0, 2048, 2048);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
      // 2. The paper: only the shadows on it and Bornholm's box.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      floor.use();
      gl.uniformMatrix3fv(floor.u("uCam"), false, c.cam);
      gl.uniformMatrix3fv(floor.u("uSun"), false, sunM);
      gl.uniform3fv(floor.u("uAt"), c.at);
      gl.uniform4fv(floor.u("uLens"), lens);
      gl.uniform1f(floor.u("uFar"), far);
      gl.uniform1i(floor.u("uShadow"), 0);
      gl.uniform1i(floor.u("uLine"), 0);
      gl.uniform4f(floor.u("uInk"), 0.05, 0.05, 0.12, dark ? 0.5 : 0.2);
      gl.depthMask(false);
      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const still = s.kind === 1 ? clamp((s.t - 0.7) / 0.3, 0, 1) : clamp(1 - s.t * 4, 0, 1);
      if (still) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(floor.u("uLine"), 1);
        gl.uniform4f(floor.u("uInk"), ...line, 0.6 * still);
        gl.drawArrays(gl.TRIANGLES, 6, 24);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true);
      // 3. The blocks.
      blocks.use();
      gl.uniform1i(u("uLightPass"), 0);
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
      gl.bindVertexArray(null);
      return still;
    }

    // Which block is under a point of the picture: follow the line of sight down.
    function pick(px, py) {
      if (!s.W) return -1;
      const { cam, at, d, W, H } = camera(s.W, s.H);
      const [right, up, back] = [0, 1, 2].map((i) => col(cam, i));
      const x = (px / W) * 2 - 1, y = 1 - (py / H) * 2;
      const from = at.map((v, i) => v + back[i] * d);
      const dir = [0, 1, 2].map((i) => right[i] * ((x * W) / H / F) + up[i] * (y / F) - back[i]);
      const top = TALL + 1 + FLOAT;
      for (let t = (top - from[2]) / dir[2], step = 0.2 / Math.hypot(...dir), end = (FLOAT - from[2]) / dir[2]; t <= end; t += step) {
        const i = L.find(from[0] + dir[0] * t, from[1] + dir[1] * t);
        if (i >= 0 && from[2] + dir[2] * t <= FLOAT + s.heights[i] * low()) return i;
      }
      return -1;
    }
    // Where a place on the map is in the picture.
    function project(p) {
      if (!last) return null;
      const { cam, at, d, W, H } = last;
      const q = p.map((v, i) => v - at[i]);
      const k = F / (d - dot(q, col(cam, 2)));
      return [((dot(q, col(cam, 0)) * k * H) / W + 1) * (W / 2), (1 - dot(q, col(cam, 1)) * k) * (H / 2)];
    }

    /* ----- Moving ----- */

    let raf = 0, tweens = [], stat = null, dead = false;
    const frame = (now) => {
      raf = 0;
      if (dead || !s.W) return;
      const ended = [];
      tweens = tweens.filter((w) => {
        if (w.start == null) w.start = now;
        const t = clamp((now - w.start) / w.ms, 0, 1);
        w.step(t);
        if (t === 1 && w.done) ended.push(w.done);
        return t < 1;
      });
      ended.forEach((done) => done());
      onFrame({ still: draw(s.W, s.H), project, frame: L.frame });
      if (tweens.length) redraw();
    };
    const redraw = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    function tween(id, ms, step, done) {
      tweens = tweens.filter((w) => w.id !== id);
      if (Dash.motion.reduced() || !ms) {
        step(1);
        if (done) done();
      } else tweens.push({ id, ms, step, done });
      redraw();
    }
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

    const FLY = [1000, 480, 1250]; // together, the object, apart again
    // Shows another number. ready() is called when its object stands there,
    // so the title can change with it.
    function show(next, { ready, landed, still } = {}) {
      const first = !stat;
      const finish = () => {
        upload(1, mapState(next));
        s.kind = 1;
        stat = next;
      };
      if (still || Dash.motion.reduced()) {
        tweens = tweens.filter((w) => w.id !== "fly");
        if (ready) ready();
        finish();
        s.t = 1;
        redraw();
        if (landed) landed();
        return;
      }
      const apart = () => {
        const o = objectState(next.object);
        upload(0, o);
        finish();
        s.t = 0;
        s.dt = 24 / FLY[2];
        if (ready) ready();
        tween("fly", FLY[1], () => {}, () => tween("fly", FLY[2], (t) => (s.t = t), landed));
      };
      if (first) return apart();
      // A map still on its way lands at once.
      upload(0, mapState(stat));
      upload(1, objectState(next.object));
      s.kind = 0;
      s.t = 0;
      s.dt = 24 / FLY[0];
      tween("fly", FLY[0], (t) => (s.t = t), apart);
    }

    setup();
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      setup();
      if (stat) show(stat, { still: true });
    });

    return {
      show, pick, redraw,
      heights: s.heights,
      busy: () => tweens.some((w) => w.id === "fly" || w.id === "area"),
      size(W, H) {
        s.W = W;
        s.H = H;
        if (!W) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        // Right away: changing the size empties the canvas.
        if (raf) cancelAnimationFrame(raf);
        frame(performance.now());
      },
      // Fades the other municipalities: a little under the pointer, so the map
      // still reads, and more from the list.
      hot(m, much = 0.3) {
        if (m === s.hot || (m < 0 && s.hot < 0)) return;
        const from = s.hotT;
        if (m >= 0) {
          s.hot = m;
          tween("hot", 140, (t) => (s.hotT = from + (much - from) * t));
        } else tween("hot", 200, (t) => (s.hotT = from * (1 - t)), () => (s.hot = -1));
      },
      turn(yaw, tilt) {
        s.yaw = clamp(yaw, -1.2, 1.2);
        s.tilt = clamp(tilt, 0, 1.15);
        redraw();
      },
      angles: () => [s.yaw, s.tilt],
      home() {
        const [a, b] = [s.yaw, s.tilt];
        tween("cam", 500, (t) => this.turn(a * (1 - ease(t)), b + (30 * RAD - b) * ease(t)));
      },
      area(name) {
        const from = s.mix, to = FITS.indexOf(name);
        tween("area", 900, (t) => (s.mix = t === 1 ? to : from + (to - from) * ease(t)));
      },
      // The map as it stands, drawn again in another shape (the download).
      picture(b, scale) {
        const keep = [canvas.width, canvas.height, s.hot];
        const out = document.createElement("canvas");
        out.width = canvas.width = Math.max(1, Math.round(b.w * scale));
        out.height = canvas.height = Math.max(1, Math.round(b.h * scale));
        s.hot = -1;
        try {
          draw(b.w, b.h);
          out.getContext("2d").drawImage(canvas, 0, 0);
        } finally {
          [canvas.width, canvas.height, s.hot] = keep;
          if (s.W) draw(s.W, s.H);
        }
        return { image: out, w: b.w, h: b.h };
      },
      stat: () => stat,
      destroy() {
        dead = true;
        if (raf) cancelAnimationFrame(raf);
      },
    };
  }

  /* ---------- The page ---------- */

  const state = { stat: "homes", area: "all", playing: false };
  let page = null;

  function labels(s) {
    const t = s.breaks.map(s.tick);
    // Whole numbers: 3, 6 -> "3–5"; others: "2 to 3".
    const mid = (x, i) => (s.whole ? x + "–" + s.tick(s.breaks[i + 1] - 1) : x + " to " + t[i + 1]);
    return [s.id === "homes" ? "None" : "Under " + t[0], ...t.slice(0, -1).map(mid), t.at(-1) + " or more"];
  }

  function sourceHtml(s) {
    const d = D();
    const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const [src, period] =
      s.source === "homes"
        ? ['<a href="https://www.boligsiden.dk" target="_blank" rel="noopener">Boligsiden</a> and the estate agents\' own sites', day(d.dates[0]).replace(/ \D+$/, "") + " to " + day(d.dates[1]) + " " + d.dates[1].slice(0, 4)]
        : ['<a href="https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=' + ({ days: "BM030", cut: "BM010", since: "BM010" })[s.id] + '" target="_blank" rel="noopener">Finans Danmark ' + ({ days: "BM030", cut: "BM010 and BM020", since: "BM010" })[s.id] + "</a>", s.id === "since" ? "the four quarters up to Q2 2026 against the year 2000" : "Q3 2025 to Q2 2026"];
    return (
      "<span><b>Source:</b> " + src + ". <b>Period:</b> " + period + ". Villas and terraced houses, but apartments in Copenhagen, Frederiksberg, Aarhus, Aalborg and Odense." +
      (s.id === "since" ? " Ærø has no published price for 2000." : "") +
      "</span>"
    );
  }

  function build(container) {
    container.innerHTML = `
      <div class="hb">
        <section class="card sg-card hb-card" aria-labelledby="hb-title">
          <div class="card-head">
            <div class="card-title"><h2 id="hb-title"></h2><p class="card-sub"></p></div>
            <div class="hb-tools">
              <div class="segmented" role="group" aria-label="Part of the map">
                <button type="button" data-area="all">Denmark</button><button type="button" data-area="capital">Greater Copenhagen</button>
              </div>
              <div class="segmented"><button type="button" class="hb-full" aria-pressed="false">Full screen</button></div>
            </div>
          </div>
          <div class="hb-picks">
            <div class="segmented" role="group" aria-label="What the blocks show">${STATS.map((s) => '<button type="button" data-stat="' + s.id + '">' + esc(s.label) + "</button>").join("")}</div>
            <div class="segmented"><button type="button" class="hb-play" aria-pressed="false">Play all</button></div>
          </div>
          <div class="hb-body">
            <div class="hb-stage">
              <canvas tabindex="0" role="img" aria-label="Denmark built from small 3D blocks. Drag to turn it, or use the arrow keys."></canvas>
              <span class="hb-island" hidden>Bornholm</span>
              <div class="hb-key"><p></p><div class="hb-ramp"></div></div>
              <p class="hb-help">Drag to turn, double-click to turn back</p>
              <div class="hb-tip" hidden></div>
            </div>
            <div class="hb-side" aria-label="Municipalities"></div>
          </div>
          <p class="sg-source"></p>
        </section>
      </div>`;
    const $ = (q) => container.querySelector(q);
    const card = $(".hb-card"), stage = $(".hb-stage"), canvas = $("canvas"), tip = $(".hb-tip"), island = $(".hb-island");

    let view = null;
    try {
      view = scene(canvas, ({ still, project, frame }) => {
        // Bornholm's name follows its box.
        const p = project([frame[0][0], frame[0][1], 0]);
        island.hidden = !still || state.area !== "all";
        if (p) island.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)";
      });
    } catch (e) {
      console.error(e);
    }
    if (!view) stage.innerHTML = '<p class="hb-none">This browser can\'t draw the 3D blocks. The highest and lowest municipalities are on the right.</p>';

    /* ----- Title, key and list ----- */

    function press(sel, on) {
      container.querySelectorAll(sel).forEach((b) => b.setAttribute("aria-pressed", String(on(b))));
    }
    function write() {
      const s = statOf(state.stat);
      $("h2").textContent = s.title;
      $(".card-sub").textContent = s.sub;
      $(".hb-card > .sg-source").innerHTML = sourceHtml(s);
      if (view) {
        const ramp = list("--hb-" + s.id);
        $(".hb-key p").textContent = s.key;
        $(".hb-ramp").innerHTML = ramp.map((c, i) => '<span><i style="background:' + c + '"></i>' + (i ? esc(s.tick(s.breaks[i - 1])) : "") + "</span>").join("");
      }
      const ms = D().munis.map((m, i) => ({ i, name: m.name, v: s.muni(m) })).filter((m) => m.v != null).sort((a, b) => b.v - a.v || a.name.localeCompare(b.name));
      const row = (m) => '<li><button type="button" data-muni="' + m.i + '"><span>' + esc(m.name) + "</span><b>" + esc((s.short || s.text)(m.v)) + "</b></button></li>";
      $(".hb-side").innerHTML = "<h3>" + s.heads[0] + "</h3><ol>" + ms.slice(0, 7).map(row).join("") + "</ol><h3>" + s.heads[1] + "</h3><ol>" + ms.slice(-7).reverse().map(row).join("") + "</ol>";
    }

    /* ----- Picking a number, and playing them all ----- */

    let timer = 0;
    function pick(id, opts = {}) {
      clearTimeout(timer);
      hide();
      state.stat = id;
      press("[data-stat]", (b) => b.dataset.stat === id);
      const landed = () => {
        // The pointer may be resting on the map.
        if (state.playing) timer = setTimeout(() => { if (container.offsetParent) pick(STATS[(STATS.findIndex((s) => s.id === state.stat) + 1) % STATS.length].id); else play(false); }, Dash.motion.reduced() ? 4000 : 2400);
      };
      if (view) view.show(statOf(id), { ready: write, landed, still: opts.still });
      else {
        write();
        landed();
      }
    }
    function play(on) {
      state.playing = on;
      clearTimeout(timer);
      const b = $(".hb-play");
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? "Stop" : "Play all";
      if (on) pick(STATS[(STATS.findIndex((s) => s.id === state.stat) + 1) % STATS.length].id);
    }

    /* ----- The pointer ----- */

    function hide() {
      tip.hidden = true;
      if (view) view.hot(-1);
    }
    function point(e) {
      const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const i = view.busy() ? -1 : view.pick(x, y);
      if (i < 0) return hide();
      const b = layout().cells[i].b, m = D().munis[b[COL.m]], s = statOf(state.stat);
      const v = valueOf(s, b), all = s.muni(m);
      tip.innerHTML =
        "<b>" + esc(m.name) + "</b><dl>" +
        (s.block ? "<dt>This block</dt><dd>" + esc(s.text(v)) + "</dd><dt>Whole municipality</dt><dd>" + esc((s.short || s.text)(all)) + "</dd>" : "<dt>" + esc(s.label) + "</dt><dd>" + (all == null ? "No number" : esc(s.text(all))) + "</dd>") +
        "</dl>" + (m.flat ? "<span>Apartments only</span>" : "");
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.transform = "translate(" + Math.round(x + 18 + w > r.width ? x - w - 14 : x + 18) + "px," + Math.round(clamp(y - h / 2, 4, r.height - h - 4)) + "px)";
      view.hot(b[COL.m]);
    }
    if (view) {
      let grab = null;
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        grab = { x: e.clientX, y: e.clientY, at: view.angles() };
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        if (!grab) return point(e);
        const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
        if (!grab.on && Math.hypot(dx, dy) < 4) return;
        grab.on = true;
        hide();
        stage.classList.add("is-turning");
        view.turn(grab.at[0] - dx * 0.005, grab.at[1] - dy * 0.005);
      });
      const drop = () => {
        grab = null;
        stage.classList.remove("is-turning");
      };
      canvas.addEventListener("pointerup", drop);
      canvas.addEventListener("pointercancel", drop);
      canvas.addEventListener("pointerleave", () => !grab && hide());
      canvas.addEventListener("dblclick", () => view.home());
      canvas.addEventListener("keydown", (e) => {
        const by = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
        if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        const a = view.angles();
        view.turn(a[0] + by[0], a[1] + by[1]);
      });
      const side = $(".hb-side");
      const from = (e) => {
        const b = e.target.closest("[data-muni]");
        if (b) view.hot(Number(b.dataset.muni), 0.72);
      };
      side.addEventListener("pointerover", from);
      side.addEventListener("focusin", from);
      side.addEventListener("pointerleave", hide);
      side.addEventListener("focusout", hide);
    }

    /* ----- Buttons ----- */

    const isFull = () => card.classList.contains("is-full");
    function setFull(on) {
      card.classList.toggle("is-full", on);
      const b = $(".hb-full");
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? "Exit full screen" : "Full screen";
    }
    container.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.stat) {
        if (state.playing) play(false);
        if (b.dataset.stat !== state.stat) pick(b.dataset.stat);
      } else if (b.dataset.area) {
        state.area = b.dataset.area;
        hide();
        press("[data-area]", (x) => x === b);
        stage.classList.toggle("is-close", state.area === "capital");
        if (view) view.area(state.area);
      } else if (b.matches(".hb-play")) play(!state.playing);
      else if (b.matches(".hb-full")) {
        if (document.fullscreenElement === card) document.exitFullscreen();
        else if (card.requestFullscreen) card.requestFullscreen().catch(() => {});
      }
    });
    card.addEventListener("fullscreenchange", () => setFull(document.fullscreenElement === card));

    press("[data-area]", (b) => b.dataset.area === state.area);
    write();
    if (view) {
      // Starts when the page first has a size (it can be drawn while hidden).
      let begun = false;
      new ResizeObserver(() => {
        const r = stage.getBoundingClientRect();
        view.size(r.width, r.height);
        if (r.width && !begun) {
          begun = true;
          pick(state.stat);
        }
      }).observe(stage);
      // Light or dark: the same map in the other colours.
      new MutationObserver(() => {
        write();
        if (view.stat()) view.show(statOf(state.stat), { still: true });
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
    } else pick(state.stat);

    page = { view, pick, play, isFull };
  }

  function render(container) {
    if (!container.firstElementChild) build(container);
  }

  // The download: the map on show, with its key.
  function exportItem() {
    if (!page || !page.view) return null;
    const s = statOf(state.stat), ramp = list("--hb-" + s.id);
    return {
      parts: [{ el: document.querySelector(".hb-stage canvas"), picture: page.view.picture }],
      legend: labels(s).map((label, i) => ({ kind: "box", color: ramp[i], label })),
    };
  }

  Dash.housingBlocks = { render, exportItem, STATS, page: () => page };
})();
