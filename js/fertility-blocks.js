/*
 * fertility-blocks.js — the world map of the Fertility decline page, in small
 * 3D blocks, in the same look as Housing > Map (Erik, December 2026). From
 * afar a block is 160 km wide, and a country stands as high as its number is
 * big. Scroll in and every block splits into four, five times over, down to
 * 5 km, while the land comes out: mountains, forests, deserts, ice, lakes and
 * rivers. The colours stay the fertility colours all the way.
 *
 * js/fertility-map.js is the page around it: it says which colour and height
 * every country gets, and hears which country is pointed at or clicked.
 *
 *   the data   js/data/fertility-land/ (made by tools/build-fertility-land.js):
 *              the whole world in three sizes, and tiles for the finer three,
 *              fetched when you come near
 *   scene()    the drawing and the camera: plain WebGL 2, no library. The blocks
 *              in the picture are one list for the graphics card; each knows
 *              what it is itself and what the block twice as wide was that it
 *              came from, and uSplit (0 to 1) turns the one into the other. It
 *              follows from the camera's distance alone, so zooming never stops.
 *   mount()    the map on the page: pointer, wheel, buttons, names
 *
 * The light, the edges of the blocks, the camera and the ways the blocks move
 * when the number changes are those of js/housing-blocks.js: change both. The
 * buttons and names use css/housing-blocks.css; the rest is
 * css/fertility-blocks.css. The land's colours are --fm-* in css/themes.css.
 */
window.Dash = window.Dash || {};

(function () {
  const LAND_V = 1; // raise when the files in js/data/fertility-land change
  const FOLDER = "js/data/fertility-land/";
  const D = () => Dash.FERTILITY_LAND;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const RAD = Math.PI / 180;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  /* ---------- The land ---------- */

  const TOP = 5; // the finest level: blocks of 160 km / 2^5
  const BASE = 2; // levels up to this one are in world.bin
  const RIVER = 7, LAKE = 6; // kinds of land, see tools/build-fertility-land.js
  const world = []; // level -> { w, h, own, high, kind }
  const tiles = new Map(); // "4-3-1" -> { own, high, kind, used } once it is there
  const fetching = new Map(); // "4-3-1" -> true, or when to try again
  let known = null; // the tiles there are: the others are sea

  // Three layers of n = w × h bytes at `from`: country, height, kind.
  function unpack(bytes, from, w, h) {
    const n = w * h, own = bytes.subarray(from, from + n), high = bytes.subarray(from + n, from + 2 * n), kind = bytes.subarray(from + 2 * n, from + 3 * n);
    for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
      const a = c ? high[i - 1] : 0, b = r ? high[i - w] : 0, k = c && r ? high[i - w - 1] : 0;
      high[i] += k >= Math.max(a, b) ? Math.min(a, b) : k <= Math.min(a, b) ? Math.max(a, b) : a + b - k;
    }
    return { w, h, own, high, kind };
  }
  async function file(name) {
    const r = await fetch(FOLDER + name + ".bin?v=" + LAND_V);
    if (!r.ok) throw new Error(name + ": " + r.status);
    return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  let loading = null;
  function load() {
    return (loading =
      loading ||
      Promise.all([
        D() ? 0 : new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = FOLDER + "index.js?v=" + LAND_V;
          s.onload = resolve;
          s.onerror = () => { s.remove(); reject(new Error("no index")); };
          document.head.append(s);
        }),
        file("world"),
      ]).then(([, bytes]) => {
        known = new Set(D().tiles);
        for (let l = 0, at = 0; l <= BASE; l++) {
          const w = D().cols << l, h = D().rows << l;
          world[l] = unpack(bytes, at, w, h);
          at += 3 * w * h;
        }
      }).catch((e) => { loading = null; throw e; }));
  }
  // The tiles of a level under a rectangle of its blocks: [names].
  function under(level, [c0, r0, c1, r1]) {
    const T = D().tile, out = [], w = D().cols << level, h = D().rows << level;
    for (let y = Math.floor(clamp(r0, 0, h - 1) / T); y <= Math.floor(clamp(r1 - 1, 0, h - 1) / T); y++)
      for (let x = Math.floor(clamp(c0, 0, w - 1) / T); x <= Math.floor(clamp(c1 - 1, 0, w - 1) / T); x++) if (known.has(level + "-" + x + "-" + y)) out.push(level + "-" + x + "-" + y);
    return out;
  }
  let clock = 0;
  const MOST_TILES = 48;
  function bring(name, then) {
    if (tiles.has(name) || (fetching.has(name) && performance.now() < fetching.get(name))) return;
    fetching.set(name, Infinity);
    file(name).then((bytes) => {
      fetching.delete(name);
      tiles.set(name, { ...unpack(bytes, 0, D().tile, D().tile), used: ++clock });
      while (tiles.size > MOST_TILES) tiles.delete([...tiles].reduce((a, b) => (b[1].used < a[1].used ? b : a))[0]);
      then();
    }).catch(() => { fetching.set(name, performance.now() + 5000); setTimeout(then, 5100); });
  }
  // What lies in a rectangle of blocks. Where a tile isn't there yet, the
  // bigger blocks fill in.
  function grab(level, c0, r0, w, h) {
    const out = { w, h, own: new Uint8Array(w * h), high: new Uint8Array(w * h), kind: new Uint8Array(w * h) };
    const copy = (from, x, y) => { // from: a grid whose top left block is x, y
      const a = Math.max(c0, x), b = Math.min(c0 + w, x + from.w);
      if (a >= b) return;
      for (let r = Math.max(r0, y); r < Math.min(r0 + h, y + from.h); r++) {
        const s = (r - y) * from.w + a - x, t = (r - r0) * w + a - c0;
        for (const k of ["own", "high", "kind"]) out[k].set(from[k].subarray(s, s + b - a), t);
      }
    };
    if (level <= BASE) return copy(world[level], 0, 0), out;
    const T = D().tile, missing = [];
    under(level, [c0, r0, c0 + w, r0 + h]).forEach((name) => {
      const [, x, y] = name.split("-").map(Number), t = tiles.get(name);
      if (t) (t.used = ++clock), copy(t, x * T, y * T);
      else missing.push([x * T, y * T]);
    });
    if (missing.length) {
      const a = c0 >> 1, b = r0 >> 1, up = grab(level - 1, a, b, ((c0 + w - 1) >> 1) - a + 1, ((r0 + h - 1) >> 1) - b + 1);
      missing.forEach(([x, y]) => {
        for (let r = Math.max(r0, y); r < Math.min(r0 + h, y + T); r++) for (let c = Math.max(c0, x); c < Math.min(c0 + w, x + T); c++) {
          const s = ((r >> 1) - b) * up.w + (c >> 1) - a, t = (r - r0) * w + c - c0;
          (out.own[t] = up.own[s]), (out.high[t] = up.high[s]), (out.kind[t] = up.kind[s] === RIVER ? 0 : up.kind[s]);
        }
      });
    }
    return out;
  }
  // One block: [country, height, kind], or null for the sea.
  function blockAt(level, c, r) {
    if (c < 0 || r < 0 || c >= D().cols << level || r >= D().rows << level) return null;
    for (let l = level; l >= 0; l--, c >>= 1, r >>= 1) {
      let g = world[l], i;
      if (l > BASE) {
        const T = D().tile, name = l + "-" + Math.floor(c / T) + "-" + Math.floor(r / T);
        if (!known.has(name)) return null;
        g = tiles.get(name);
        if (!g) continue;
        i = (r % T) * T + (c % T);
      } else i = r * g.w + c;
      return g.own[i] ? [g.own[i], g.high[i], g.kind[i]] : null;
    }
    return null;
  }

  /* ---------- The drawing ---------- */

  const LIGHT = [-0.46, 0.5, 0.733]; // towards the light: up left, over your shoulder
  const F = 1 / Math.tan(13 * RAD); // a long lens: 26° from top to bottom
  const SUN = 150; // how far the shadows reach on the whole map, in blocks
  const TALL = 14; // no country stands higher, in blocks

  // The ways the blocks go from one year to the next, as in Housing.
  const MOVES = [
    { id: 1, name: "swirl", ms: 1700 },
    { id: 2, name: "ripple", ms: 2000, spot: true },
    { id: 3, name: "rain", ms: 1900 },
    { id: 4, name: "flip", ms: 1800, sweep: true },
    { id: 5, name: "spring", ms: 1900, sweep: true },
    { id: 6, name: "burst", ms: 1700, spot: true },
  ];

  const VERTEX = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  layout(location=2) in uvec2 aC; // column, row
  layout(location=3) in uvec4 aO; layout(location=4) in uvec4 aQ; // itself, and the block it came from: country, height, kind, shade
  layout(location=5) in uvec4 aE; // the sides that are a border, of itself and of the other
  uniform sampler2D uLook; // for each country: colour and height, before (row 0) and after (row 1)
  uniform float uS, uSplit, uLand, uHill, uFlat; uniform vec2 uHalf; uniform vec4 uKind[8];
  uniform float uT, uDt, uRad; uniform int uMove; uniform vec2 uDir, uMid; uniform bool uLightPass;
  uniform mat3 uCam, uSun; uniform vec3 uAt; uniform vec4 uLens, uBox; uniform float uFar;
  out vec3 vN, vC, vL, vS, vW; flat out ivec2 vRim; flat out float vRimBy;
  const float PI = 3.14159265;
  vec2 P, SA, SB; vec3 R; // the place, width and height before and after, three dice
  vec3 dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  mat3 turn(vec3 a, float g) { float c = cos(g), d = sin(g); return mat3(c) + (1. - c) * outerProduct(a, a) + d * mat3(0., a.z, -a.y, -a.z, 0., a.x, a.y, -a.x, 0.); }
  float ease(float q) { return q * q * (3. - 2. * q); }
  float own(float t) {
    float across = dot(P, uDir) / uRad * .5 + .5, d = length(P - uMid) / uRad * .8 + R.x * .2, k = .9;
    if (uMove == 0) k = .4;
    else if (uMove == 2) { d = length(P - uMid) / uRad * .6; k = 1.1; }
    else if (uMove == 3) { d = R.x * .75 + across * .25; k = 1.; }
    else if (uMove == 4) { d = across + R.x * .05; k = 1.6; }
    else if (uMove == 5) { d = across + R.x * .08; k = 1.; }
    else if (uMove == 6) k = .5;
    return clamp(t * (1. + k) - clamp(d, 0., 1.) * k, 0., 1.);
  }
  vec2 sizeAt(float q) {
    float e = ease(q), w = sin(PI * e);
    vec2 s = mix(SA, SB, e);
    if (uMove == 1 || uMove == 6) s *= 1. - .2 * w;
    else if (uMove == 3) s = q < .4 ? SA * (1. - ease(q / .4)) : SB * smoothstep(.4, .55, q);
    else if (uMove == 4) s.y = mix(s.y, min(s.y, s.x), smoothstep(0., .3, q) * (1. - smoothstep(.7, 1., q)));
    else if (uMove == 5) {
      float g = clamp((q - .4) / .6, 0., 1.);
      s.y = q < .4 ? mix(SA.y, .12, ease(q / .4)) : mix(.12, SB.y, 1. - (1. - g) * exp(-2.5 * g) * cos(11. * g));
    }
    return s;
  }
  vec3 at(float q) {
    float e = ease(q), w = sin(PI * e), up = 0.;
    vec2 v = P;
    float z = mix(SA.y, SB.y, e) * .5;
    if (uMove == 1) {
      v = rot(-2. * PI * uDir.x * e) * v;
      v = mix(v, v / (length(v) + .01) * uRad * (.36 + .38 * R.y), .8 * w);
      up = w * (8. + 22. * R.z);
    } else if (uMove == 2) up = 26. * (1. - q) * (1. - q) * sin(5. * PI * q);
    else if (uMove == 3) {
      float g = clamp((q - .4) / .6, 0., 1.);
      z = sizeAt(q).y * .5;
      up = q < .4 ? 0. : g < .72 ? 75. * (1. - g * g / .5184) : 3. * sin(PI * (g - .72) / .28);
    } else if (uMove == 4) { z = sizeAt(q).y * .5; up = 14. * w; }
    else if (uMove == 5) z = sizeAt(q).y * .5;
    else if (uMove == 6) { vec2 o = v - uMid; v += normalize(o + (R.xy - .5) * 6.) * uRad * (.15 + .75 * R.y) * w; up = w * (4. + 34. * R.z); }
    return vec3(v, z + up * uFlat);
  }
  // How high the land stands on top of the country's number. Trees aren't all as tall; water lies lower.
  float ground(uvec4 b, float s) {
    float z = pow(float(b.g) / 255., 1.5) * uHill;
    if (b.b == 1u) z += s * uLand * (.1 + .35 * R.y);
    else if (b.b == ${LAKE}u) z -= s * uLand * .45;
    else if (b.b == ${RIVER}u) z -= s * uLand * .3;
    return z;
  }
  // The colour in the key, with a little of the land in it, lighter on slopes towards the light.
  vec3 paint(vec3 c, uvec4 b) {
    vec4 k = uKind[b.b];
    float s = mix(.5, float(b.a) / 255., uLand);
    if (b.b >= ${LAKE}u && aN.z < .5) k.a = 0.; // water lies on top; the sides are the country's
    // Plants and sand only change the tint, not how dark it is: that is what the key is read by.
    if (b.b < 5u) { const vec3 eye = vec3(.3, .59, .11); k.rgb = min(k.rgb * mix(1., dot(c, eye) / max(.05, dot(k.rgb, eye)), .9), vec3(1.)); }
    return mix(c, k.rgb, k.a * uLand) * (.5 + s) + max(0., s - .5) * .3;
  }
  void main() {
    P = vec2((float(aC.x) + .5) * uS - uHalf.x, uHalf.y - (float(aC.y) + .5) * uS);
    R = dice(vec2(aC));
    // Land that is only there before or after the split grows, or shrinks away.
    uvec4 o = aO.r == 0u ? aQ : aO, q = aQ.r == 0u ? aO : aQ;
    float there = aO.r == 0u ? 1. - uSplit : aQ.r == 0u ? uSplit : 1.;
    vec4 oa = texelFetch(uLook, ivec2(o.r, 0), 0), ob = texelFetch(uLook, ivec2(o.r, 1), 0), qa = texelFetch(uLook, ivec2(q.r, 0), 0), qb = texelFetch(uLook, ivec2(q.r, 1), 0);
    float land = mix(ground(q, uS * 2.), ground(o, uS), uSplit), low = .2 * uS;
    SA = vec2(uS, max(low, mix(qa.a, oa.a, uSplit) * uFlat + land)) * there;
    SB = vec2(uS, max(low, mix(qb.a, ob.a, uSplit) * uFlat + land)) * there;
    float r = own(uT), e = ease(r), w = sin(PI * e);
    vec2 s = sizeAt(r);
    vec3 size = vec3(s.x, s.x, s.y), c = at(r), p = aP * size; mat3 m = mat3(1.);
    if ((uMove == 1 || uMove == 6) && w > .001) m = turn(normalize(R - .5 + vec3(.01, .02, .03)), w * 7. * (R.y - .5));
    else if (uMove == 4) m = turn(vec3(-uDir.y, uDir.x, 0.), 2. * PI * e);
    vec3 off = m * p, v = c + off;
    if (uMove == 1 || uMove == 3 || uMove == 6) { vec3 go = c - at(own(uT - uDt)); v -= go * .5 * min(1., 7. / (length(go) + .001)) * step(dot(off, go), 0.); }
    vN = m * aN; vL = p; vS = size; vW = v;
    float by = uMove > 1 ? smoothstep(.35, .65, e) : e;
    vC = mix(paint(mix(qa.rgb, qb.rgb, by), q), paint(mix(oa.rgb, ob.rgb, by), o), uSplit);
    vRim = uMove == 0 ? ivec2(aE.xy) : ivec2(0); vRimBy = uSplit;
    if (size.x <= 0. || size.z <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (uLightPass) { vec3 l = (v - uBox.xyz) * uSun / uBox.w; gl_Position = vec4(l.xy, clamp(-l.z / 1.75, -1., 1.), 1.); return; }
    vec3 g = (v - uAt) * uCam; float depth = uLens.z - g.z;
    gl_Position = vec4(g.x * uLens.x, g.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth);
  }`;
  const SHADE = `
  uniform mediump sampler2DShadow uShadow; uniform mat3 uSun; uniform vec4 uBox;
  float lit(vec3 p) {
    vec3 l = (p - uBox.xyz) * uSun / uBox.w; vec3 s = vec3(l.xy, -l.z / 1.75) * .5 + .5;
    float t = 0., r = max(abs(l.x), abs(l.y));
    if (r > 1.) return 1.;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) t += texture(uShadow, s + vec3(vec2(i, j) / 2048., -.0009));
    return mix(t / 9., 1., smoothstep(.85, 1., r));
  }`;
  const FRAGMENT = `#version 300 es
  precision highp float;
  in vec3 vN, vC, vL, vS, vW; flat in ivec2 vRim; flat in float vRimBy; out vec4 o;
  uniform bool uLightPass; uniform vec3 uLight, uPaper; uniform mat3 uCam; uniform float uLand;
  ${SHADE}
  // A line along the sides that are a border between two countries.
  float line(int rim, vec2 px) {
    vec2 far = vS.xy, wide = max(px * .7, vec2(.05 * vS.x));
    if ((rim & 1) != 0) far.x = min(far.x, vS.x * .5 + vL.x);
    if ((rim & 2) != 0) far.x = min(far.x, vS.x * .5 - vL.x);
    if ((rim & 4) != 0) far.y = min(far.y, vS.y * .5 + vL.y);
    if ((rim & 8) != 0) far.y = min(far.y, vS.y * .5 - vL.y);
    vec2 l = 1. - smoothstep(wide, wide + px, far);
    return max(l.x, l.y);
  }
  void main() {
    if (uLightPass) { o = vec4(1.); return; }
    vec3 n = normalize(vN); float d = dot(n, uLight);
    // The top shows exactly the colour in the key; the sides are darker.
    float b = mix(.58, 1., clamp(max(d, dot(n, uCam[2]) * .7) / uLight.z, 0., 1.));
    vec3 h = vS * .5 - abs(vL), px = fwidth(vL) + 1e-6; vec3 side = step(abs(h), vS.x * vec3(1e-3)) * 9.;
    vec3 edge = (1. - smoothstep(vec3(0.), max(px * 1.1, vec3(.09 * vS.x)), h + side)) * clamp(.35 * vS.x / px, 0., 1.);
    float light = max(edge.x * step(vL.x, 0.), edge.y * step(0., vL.y)), dark = max(edge.x * step(0., vL.x), edge.y * step(vL.y, 0.));
    b += .1 * light - .17 * dark;
    if (vS.z > 1.7 * vS.x && abs(n.z) < .5) { float g = fract((vL.z + vS.z * .5) / vS.x); b -= .12 * (1. - smoothstep(0., .16, g)) * clamp(.35 * vS.x / px.z, 0., 1.); }
    float s = d > 0. ? lit(vW + n * .0009 * uBox.w) : 1.;
    vec3 c = vC * b * mix(vec3(.66, .68, .76), vec3(1.), s);
    // On the near-black of the biggest falls a darker edge can't be seen: a little light on the other one.
    c += .05 * light * (1. - smoothstep(.1, .5, max(vC.r, max(vC.g, vC.b))));
    if (n.z > .5) c = mix(c, uPaper, mix(.6, .85, uLand) * mix(line(vRim.y, px.xy), line(vRim.x, px.xy), vRimBy));
    o = vec4(c, 1.);
  }`;
  const FLOOR_VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; uniform mat3 uCam; uniform vec3 uAt; uniform vec4 uLens; uniform float uFar, uDown; out vec3 vW;
  void main() { vW = vec3(aP.xy, -uDown); vec3 v = (vW - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth); }`;
  const FLOOR_FRAGMENT = `#version 300 es
  precision highp float; in vec3 vW; out vec4 o; uniform vec4 uInk;
  ${SHADE}
  void main() { float a = uInk.a * (1. - lit(vW)); o = vec4(uInk.rgb * a, a); }`;

  // uCam and uSun hold right, up, back as columns; "p * matrix" gives p in them.
  function basis(yaw, tilt) {
    const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
    return [cy, sy, 0, -sy * ct, cy * ct, st, sy * st, -cy * st, ct];
  }
  const col = (m, i) => m.slice(i * 3, i * 3 + 3);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const near = (a, b, e) => Math.abs(a - b) < e;

  function scene(canvas, hooks) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    // Places on the map: x east, y north, in blocks of 160 km from its middle.
    const HALF = [D().cols / 2, D().rows / 2];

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

    let blocks, floor, blockVao, floorVao, listBuf, lookTex, shadowMap, shadowFb;
    const STRIDE = 16; // bytes for each block in the list
    function setup() {
      blocks = program(VERTEX, FRAGMENT);
      floor = program(FLOOR_VERTEX, FLOOR_FRAGMENT);
      const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
      // One box: six faces of two triangles.
      const cube = [];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const p = (u, v) => { const q = [0, 0, 0]; q[a] = s / 2; q[(a + 1) % 3] = u / 2; q[(a + 2) % 3] = v / 2; const n = [0, 0, 0]; n[a] = s; return [...q, ...n]; };
        const [k, l, m, n] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
        cube.push(...(s > 0 ? [k, l, m, k, m, n] : [k, m, l, k, n, m]).flat());
      }
      blockVao = gl.createVertexArray();
      gl.bindVertexArray(blockVao);
      buffer(new Float32Array(cube));
      [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, 12 * i); });
      listBuf = buffer();
      [[2, 2, gl.UNSIGNED_SHORT, 0], [3, 4, gl.UNSIGNED_BYTE, 4], [4, 4, gl.UNSIGNED_BYTE, 8], [5, 4, gl.UNSIGNED_BYTE, 12]].forEach(([i, n, type, off]) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribIPointer(i, n, type, STRIDE, off);
        gl.vertexAttribDivisor(i, 1);
      });
      floorVao = gl.createVertexArray();
      gl.bindVertexArray(floorVao);
      const E = 1.4 * SUN;
      buffer(new Float32Array([-E, -E, 0, E, -E, 0, E, E, 0, -E, -E, 0, E, E, 0, -E, E, 0]));
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      gl.bindVertexArray(null);
      lookTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, lookTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 256, 2);
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST));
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

    /* ----- What the countries look like ----- */

    // 4 numbers for each country (its place in the list + 1): colour, height.
    const from = new Float32Array(1024), to = new Float32Array(1024); // before and after a change of year
    let t = 1, dt = 0, way = { move: 0, dir: [1, 0], mid: [0, 0] }; // how far that change is
    let freshLooks = true, stale = true; // to send to the graphics card; the shadows to draw again
    let kinds = null;
    const colours = () => {
      const c = (n) => rgb(Dash.cssColor("--fm-" + n)), k = (n, a) => [...c(n), a];
      return (kinds = kinds || new Float32Array([0, 0, 0, 0, ...k("wood", 0.16), ...k("sand", 0.14), ...k("field", 0.08), ...k("wet", 0.16), ...k("ice", 0.36), ...k("lake", 0.85), ...k("lake", 0.6)]));
    };

    /* ----- The blocks in the picture ----- */

    // "lod" is how fine they are: 2 = blocks of level 2; 2.3 = blocks of
    // level 3, three tenths on their way from the level 2 blocks they were.
    let lod = 0;
    let list = null; // { level, rect, n }: what the graphics card has
    const levelOf = (l) => Math.max(0, Math.ceil(l - 1e-4));
    const closeness = (d) => Math.log2(whole / d); // 0 = the whole world, 1 = twice as close …
    const wanted = (d) => { const f = Math.max(0, closeness(d) - 0.15), n = Math.floor(f); return Math.min(TOP, n + smooth(0.3, 0.95, f - n)); };
    // The blocks of a level in the picture (and some around it): [column, row, column, row].
    function region(level, c, more) {
      const ps = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => ground(...p, c)), reach = c.d * 1.15, k = 2 ** level;
      const side = (i, sign) => clamp(Math[sign > 0 ? "max" : "min"](...ps.map((p) => p[i])), [c.x, c.y][i] - reach, [c.x, c.y][i] + reach) + sign * more * c.d;
      const g = (v, most) => clamp(v, 0, most * k);
      return [g(Math.floor((side(0, -1) + HALF[0]) * k), D().cols), g(Math.floor((HALF[1] - side(1, 1)) * k), D().rows), g(Math.ceil((side(0, 1) + HALF[0]) * k), D().cols), g(Math.ceil((HALF[1] - side(1, -1)) * k), D().rows)];
    }
    const holds = (a, b) => a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];
    // Are the tiles for this view there? If not, they are sent for.
    function there(level, c) {
      if (level <= BASE) return true;
      const names = under(level, region(level, c, 0.02));
      names.forEach((n) => bring(n, landed));
      return names.every((n) => tiles.has(n));
    }
    let arrived = 0;
    function landed() { arrived++; if (list && list.level > BASE) list.rough = true; redraw(); }

    const metres = (v) => (v / 255) ** 1.5 * D().tallest; // as in the shader
    let bytes = new ArrayBuffer(0);
    function fill(level, rect) {
      const [c0, r0, c1, r1] = rect, w = c1 - c0, h = r1 - r0;
      const pc = level ? c0 >> 1 : 0, pr = level ? r0 >> 1 : 0;
      const a = grab(level, c0 - 1, r0 - 1, w + 2, h + 2);
      const b = level ? grab(level - 1, pc - 1, pr - 1, ((c1 - 1) >> 1) - pc + 3, ((r1 - 1) >> 1) - pr + 3) : null;
      // Which sides are a border, and how much light falls on the slope.
      const sides = (g, i) => { const m = g.own[i], o = (j) => g.own[j] && g.own[j] !== m; return (o(i - 1) ? 1 : 0) | (o(i - g.w) ? 8 : 0); }; // left and above: one line per border
      const shade = (g, i, l) => {
        const k = (steepAt(whole / 2 ** (l + 0.5)) * 2 ** l) / 2 / KM, z = (j) => metres(g.high[g.own[j] ? j : i]);
        const dx = (z(i + 1) - z(i - 1)) * k, dy = (z(i - g.w) - z(i + g.w)) * k;
        const lit = (LIGHT[2] - dx * LIGHT[0] - dy * LIGHT[1]) / Math.sqrt(1 + dx * dx + dy * dy) / LIGHT[2] - 1;
        return clamp(0.5 + 0.6 * lit, 0.1, 0.92) * 255;
      };
      const up = b && { sides: new Int16Array(b.own.length).fill(-1), shade: new Uint8Array(b.own.length) };
      if (bytes.byteLength < w * h * STRIDE) bytes = new ArrayBuffer(w * h * STRIDE);
      const u8 = new Uint8Array(bytes), u16 = new Uint16Array(bytes);
      let n = 0;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
        const i = (r - r0 + 1) * a.w + c - c0 + 1, j = b ? ((r >> 1) - pr + 1) * b.w + (c >> 1) - pc + 1 : 0;
        const was = b ? b.own[j] : 0;
        if (!a.own[i] && !was) continue;
        const o = n++ * STRIDE;
        (u16[o / 2] = c), (u16[o / 2 + 1] = r);
        (u8[o + 4] = a.own[i]), (u8[o + 5] = a.high[i]), (u8[o + 6] = a.kind[i]), (u8[o + 7] = a.own[i] ? shade(a, i, level) : 128);
        (u8[o + 8] = was), (u8[o + 9] = b ? b.high[j] : 0), (u8[o + 10] = b ? b.kind[j] : 0);
        u8[o + 11] = 128;
        u8[o + 12] = a.own[i] ? sides(a, i) : 0;
        u8[o + 13] = 0;
        if (was) {
          if (up.sides[j] < 0) (up.sides[j] = sides(b, j)), (up.shade[j] = shade(b, j, level - 1));
          u8[o + 11] = up.shade[j];
          u8[o + 13] = up.sides[j] & ((c & 1 ? 2 : 1) | (r & 1 ? 4 : 8)); // the part of its sides this quarter has
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, listBuf);
      gl.bufferData(gl.ARRAY_BUFFER, u8.subarray(0, n * STRIDE), gl.DYNAMIC_DRAW);
      list = { level, rect, n, arrived };
      stale = true;
    }
    // Every frame: the right blocks for where the camera is.
    function detail(c, ms) {
      let want = wanted(c.d);
      while (want > BASE && !there(levelOf(want), c)) want = levelOf(want) - 1;
      // A little ahead on the way in, so the next tiles are there in time.
      const next = levelOf(wanted(c.d)) + 1;
      if (closeness(goal.d) > next - 1.6 && next <= TOP) there(next, flying() ? goal : c);
      if (ms == null || Dash.motion.reduced()) lod = want;
      else {
        lod += (want - lod) * (1 - Math.exp(-ms / 90));
        if (Math.abs(want - lod) > 1.2) lod = want - Math.sign(want - lod) * 1.2;
        if (Math.abs(want - lod) < 0.004) lod = want;
      }
      const level = levelOf(lod), view = region(level, c, 0.03);
      if (!list || list.level !== level || !holds(list.rect, view) || (list.rough && list.arrived !== arrived)) fill(level, level < 2 ? [0, 0, D().cols << level, D().rows << level] : region(level, c, 0.12));
      return lod === want;
    }

    // How far the land is out, how high the countries stand and how steep the
    // hills are drawn, all from the distance. Mountains are drawn far higher
    // than they are: true to scale, even the Alps would be flat from here.
    const KM = 160000;
    const landAt = (d) => smooth(0.25, 1.9, closeness(d));
    const flatAt = (d) => { const q = d / whole; return Math.min(Math.pow(q, 0.6), 1.5 * q, 1) * mix(1, 0.5, landAt(d)); };
    const steepAt = (d) => 75 * Math.pow(clamp(d / whole, 0.001, 1), 0.4);
    const hillAt = (d) => ((steepAt(d) * D().tallest) / KM) * landAt(d);
    const place = (x, y, level) => [Math.floor((x + HALF[0]) * 2 ** level), Math.floor((HALF[1] - y) * 2 ** level)];
    const under1 = (x, y) => blockAt(levelOf(lod), ...place(x, y, levelOf(lod)));
    // How high the top of a block is in the picture (b from blockAt()).
    const topOf = (b, d = cam.d) => (b ? to[b[0] * 4 + 3] * flatAt(d) + (b[1] / 255) ** 1.5 * hillAt(d) : 0);

    /* ----- The camera ----- */

    // Where it looks (x, y on the ground), how far away it is, and how it is
    // turned. "cam" is what you see; "goal" is where it glides to.
    const HOME = { yaw: 0, tilt: 30 * RAD }, CLOSE = 44 * RAD;
    const lean = (d) => { const s = clamp(Math.log((whole * 0.8) / d) / Math.log(20), 0, 1); return mix(HOME.tilt, CLOSE, s * s * (3 - 2 * s)); };
    let cam = { x: 0, y: 0, d: 300, ...HOME }, goal = { ...cam };
    let W = 0, H = 0, quality = 1;
    let whole = 300, mid = { x: 0, y: 0 }; // how far away the whole world fits, and where the camera looks then
    const edges = []; // the corners of the land, for that
    for (let r = 0, i = 0; r < world[0].h; r++) {
      let a = -1, b = -1;
      for (let c = 0; c < world[0].w; c++, i++) if (world[0].own[i]) (b = c + 1), a < 0 && (a = c);
      if (a >= 0) [a, b].forEach((c) => [r, r + 1].forEach((y) => edges.push([c - HALF[0], HALF[1] - y])));
    }

    // The camera at this angle that shows all these points.
    function fit(points, angle, w = W, h = H, pad = PAD) {
      const [rt, up, back] = [0, 1, 2].map((i) => col(basis(angle.yaw, angle.tilt), i));
      const fx = (F * h) / 2, mx = Math.max(40, (w - pad[0] - pad[2]) / 2), my = Math.max(40, (h - pad[1] - pad[3]) / 2);
      const ox = points.reduce((s, p) => s + p[0], 0) / points.length, oy = points.reduce((s, p) => s + p[1], 0) / points.length;
      const ps = points.map((p) => { const q = [p[0] - ox, p[1] - oy, 0]; return [dot(q, rt), dot(q, up), dot(q, back)]; });
      let a = 0, b = 0, d;
      for (let n = 0; n < 10; n++) {
        d = 1e-3;
        for (const p of ps) d = Math.max(d, p[2] + (Math.abs(p[0] - a) * fx) / mx, p[2] + (Math.abs(p[1] - b) * fx) / my);
        const e = [Infinity, -Infinity, Infinity, -Infinity];
        for (const p of ps) { const k = 1 / (d - p[2]), x = (p[0] - a) * k, y = (p[1] - b) * k; e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.min(e[2], y); e[3] = Math.max(e[3], y); }
        a += ((e[0] + e[1]) / 2) * d;
        b += ((e[2] + e[3]) / 2) * d;
      }
      a += (((pad[2] - pad[0]) / 2) * d) / fx;
      b += (((pad[1] - pad[3]) / 2) * d) / fx;
      // From the plane through the middle of the map to the ground.
      const at = [0, 1, 2].map((i) => rt[i] * a + up[i] * b), s = at[2] / back[2];
      return { x: ox + at[0] - back[0] * s, y: oy + at[1] - back[1] * s, d: d + s, yaw: angle.yaw, tilt: angle.tilt };
    }
    const PAD = [14, 26, 14, 76]; // left, top, right, bottom
    const homeView = (w, h) => fit(edges, HOME, w, h);
    const LOWEST = 1 / 90; // the closest: Denmark fills the picture
    // The further out, the nearer to the middle, so zooming out always ends
    // with the whole world in the picture.
    function limits(c) {
      c.d = clamp(c.d, whole * LOWEST, whole);
      const k = clamp((1 - c.d / whole) / 0.5, 0, 1), side = (e, v, m, s) => clamp(v, mix(m - s, -e, k), mix(m + s, e, k));
      c.x = side(HALF[0], c.x, mid.x, 40);
      c.y = side(HALF[1], c.y, mid.y, 20);
      c.tilt = clamp(c.tilt, 0, 62 * RAD);
      return c;
    }

    const eye = (c) => { const m = basis(c.yaw, c.tilt), b = col(m, 2); return { m, from: [c.x + b[0] * c.d, c.y + b[1] * c.d, b[2] * c.d] }; };
    // The line of sight through a point of the picture.
    function ray(px, py, c = cam) {
      const { m, from } = eye(c), x = ((px / W) * 2 - 1) * (W / H / F), y = (1 - (py / H) * 2) / F;
      return { from, dir: [0, 1, 2].map((i) => m[i] * x + m[3 + i] * y - m[6 + i]) };
    }
    // The spot at height z under a point of the picture.
    function ground(px, py, c = cam, z = 0) {
      const { from, dir } = ray(px, py, c), s = (z - from[2]) / Math.min(dir[2], -0.12);
      return [from[0] + dir[0] * s, from[1] + dir[1] * s];
    }
    // Where a place on the map is in the picture.
    function project(p, c = cam, w = W, h = H) {
      const m = basis(c.yaw, c.tilt), q = [p[0] - c.x, p[1] - c.y, p[2]], k = F / (c.d - dot(q, col(m, 2)));
      return [((dot(q, col(m, 0)) * k * h) / w + 1) * (w / 2), (1 - dot(q, col(m, 1)) * k) * (h / 2)];
    }

    /* ----- One picture ----- */

    function draw(w, h, c = cam) {
      if (gl.isContextLost() || !list) return;
      const m = basis(c.yaw, c.tilt), sun = sunward;
      const lens = [(F * h) / w, F, c.d, c.d * 0.06], far = c.d * 4 + 30, at = [c.x, c.y, 0];
      const paper = rgb(Dash.cssColor("--hb-paper")), dark = document.documentElement.dataset.mode === "dark";
      // Close to the ground the light looks at a smaller piece, so the shadows
      // stay sharp: half, a quarter … of it, in steps, so they don't swim.
      const need = c.d * (0.3 + (0.3 * w) / h) * 1.3, r = SUN / 2 ** clamp(Math.floor(Math.log2(SUN / need)), 0, 12);
      const box = r < SUN ? [Math.round(c.x / (r / 4)) * (r / 4), Math.round(c.y / (r / 4)) * (r / 4), 0, r] : [0, 0, 0, SUN];
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      const common = (p) => {
        gl.uniformMatrix3fv(p.u("uCam"), false, m);
        gl.uniformMatrix3fv(p.u("uSun"), false, sun);
        gl.uniform3fv(p.u("uAt"), at);
        gl.uniform4fv(p.u("uLens"), lens);
        gl.uniform4fv(p.u("uBox"), box);
        gl.uniform1f(p.u("uFar"), far);
        gl.uniform1i(p.u("uShadow"), 0);
      };
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, lookTex);
      if (freshLooks) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.FLOAT, from);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 1, 256, 1, gl.RGBA, gl.FLOAT, to);
        freshLooks = false;
      }
      gl.activeTexture(gl.TEXTURE0);
      blocks.use();
      const u = blocks.u, split = list.level === 0 ? 1 : clamp(lod - list.level + 1, 0, 1), land = landAt(c.d);
      common(blocks);
      gl.uniform1i(u("uLook"), 1);
      gl.uniform3fv(u("uLight"), LIGHT);
      gl.uniform3fv(u("uPaper"), paper);
      gl.uniform1f(u("uS"), 1 / 2 ** list.level);
      gl.uniform1f(u("uSplit"), split);
      gl.uniform1f(u("uLand"), land);
      gl.uniform1f(u("uHill"), hillAt(c.d));
      gl.uniform1f(u("uFlat"), flatAt(c.d));
      gl.uniform2fv(u("uHalf"), HALF);
      gl.uniform4fv(u("uKind"), colours());
      gl.uniform1f(u("uT"), t);
      gl.uniform1f(u("uDt"), t > 0 && t < 1 ? dt : 0);
      gl.uniform1f(u("uRad"), HALF[0]);
      gl.uniform1i(u("uMove"), t < 1 ? way.move : 0);
      gl.uniform2fv(u("uDir"), way.dir);
      gl.uniform2fv(u("uMid"), way.mid);
      gl.bindVertexArray(blockVao);
      // The sides of a box, as in the buffer: left, right, front, back, bottom, top.
      const wide = Math.sin(Math.atan(Math.hypot(1, w / h) / F)), b = col(m, 2);
      const seen = (v, tol) => [-v[0], v[0], -v[1], v[1], -v[2], v[2]].flatMap((x, i) => (x > -tol && i !== 4 ? [i] : []));
      const paint = (faces) => {
        if (way.move && t < 1) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, list.n);
        else faces.forEach((f) => gl.drawArraysInstanced(gl.TRIANGLES, f * 6, 6, list.n));
      };
      // 1. What the light sees; only when something but the camera moved.
      const shade = [split, land, flatAt(c.d), ...box].join();
      if (stale || shade !== draw.shade) {
        draw.shade = shade;
        gl.uniform1i(u("uLightPass"), 1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
        gl.viewport(0, 0, 2048, 2048);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        paint(seen(LIGHT, 0));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        stale = false;
      }
      // 2. The paper: only the shadows on it.
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      floor.use();
      common(floor);
      gl.uniform1f(floor.u("uDown"), (1.4 * c.d) / whole); // the map floats a little over the paper
      gl.uniform4f(floor.u("uInk"), 0.05, 0.05, 0.12, dark ? 0.5 : 0.2);
      gl.depthMask(false);
      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
      // 3. The blocks.
      blocks.use();
      gl.uniform1i(u("uLightPass"), 0);
      gl.bindVertexArray(blockVao);
      paint(seen(b, wide));
      gl.bindVertexArray(null);
    }
    const sunward = Float32Array.from(basis(Math.atan2(LIGHT[0], -LIGHT[1]), Math.acos(LIGHT[2])));

    /* ----- What is under the pointer ----- */

    // { code, x, y, b }: the country, the spot, and its block; or null.
    function pick(px, py) {
      if (!W || !list) return null;
      const { from: o, dir } = ray(px, py), s = 1 / 2 ** levelOf(lod);
      const most = TALL * flatAt(cam.d) + hillAt(cam.d), t0 = (most - o[2]) / dir[2], end = -o[2] / dir[2];
      const step = Math.max((0.25 * s) / Math.hypot(...dir), (end - t0) / 600);
      for (let q = t0; q <= end + step; q += step) {
        const x = o[0] + dir[0] * q, y = o[1] + dir[1] * q, z = Math.max(0, o[2] + dir[2] * q), b = under1(x, y);
        if (b && z <= topOf(b)) return { code: D().countries[b[0] - 1][0], x, y, b };
      }
      return null;
    }

    /* ----- Moving ----- */

    let raf = 0, tweens = [], last = 0, moving = false;
    let anchor = null; // the spot that stays under the pointer while zooming
    let held = null; // the last one: zooming on there goes on with the same spot
    let glide = 45; // how softly the camera follows, in ms
    const still = () => near(cam.x, goal.x, cam.d * 2e-5) && near(cam.y, goal.y, cam.d * 2e-5) && near(cam.d / goal.d, 1, 2e-4) && near(cam.yaw, goal.yaw, 2e-4) && near(cam.tilt, goal.tilt, 2e-4);
    const flying = () => tweens.some((w) => w.id === "cam");
    let fine = true; // the blocks are as they should be
    const settled = () => !tweens.length && !anchor && still() && fine;
    function follow(ms) {
      const by = (k) => 1 - Math.exp(-ms / k);
      cam.d *= Math.pow(goal.d / cam.d, by(85));
      cam.yaw += (goal.yaw - cam.yaw) * by(70);
      cam.tilt += (goal.tilt - cam.tilt) * by(70);
      if (anchor) {
        // The spot itself gets a little higher or lower as its block splits.
        const b = anchor.b && under1(...anchor.g);
        if (b && b[0] === anchor.b[0]) anchor.b[1] += (b[1] - anchor.b[1]) * by(60);
        const g = ground(anchor.x, anchor.y, cam, topOf(anchor.b));
        cam.x += anchor.g[0] - g[0];
        cam.y += anchor.g[1] - g[1];
        limits(cam);
        if (near(cam.d / goal.d, 1, 2e-4)) (goal.x = cam.x), (goal.y = cam.y), (held = anchor), (anchor = null);
      } else {
        cam.x += (goal.x - cam.x) * by(glide);
        cam.y += (goal.y - cam.y) * by(glide);
      }
      if (still() && !anchor) cam = { ...goal };
    }
    let slow = 0;
    const frame = (now) => {
      raf = 0;
      if (!W) return;
      const ms = moving ? clamp(now - last, 1, 50) : 16;
      // A slow computer: fewer pixels while things move, all of them at rest.
      if (moving) {
        slow = slow * 0.9 + (now - last) * 0.1;
        if (slow > 26 && quality > 0.5) (quality = Math.max(0.5, quality * 0.8)), (slow = 16), pixels();
      }
      last = now;
      moving = true;
      const running = tweens, ended = [];
      tweens = [];
      running.forEach((w) => {
        if (w.start == null) w.start = now;
        const k = clamp((now - w.start) / w.ms, 0, 1);
        w.step(k);
        if (k < 1) tweens.push(w);
        else if (w.done) ended.push(w.done);
      });
      ended.forEach((done) => done());
      if (!flying()) follow(ms);
      fine = detail(cam, ms);
      if (settled()) {
        moving = false;
        slow = 0;
        if (quality < 1 && document.visibilityState === "visible") (quality = 1), pixels();
      }
      draw(W, H);
      hooks.frame(settled());
      if (!settled()) redraw();
    };
    const redraw = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const stop = (id) => (tweens = tweens.filter((w) => w.id !== id));
    function tween(id, ms, step, done) {
      stop(id);
      if (Dash.motion.reduced() || !ms) {
        step(1);
        if (done) done();
      } else tweens.push({ id, ms, step, done });
      redraw();
    }
    function pixels() {
      const dpr = Math.min(2, window.devicePixelRatio || 1) * quality;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    // A flight: out, across and in, along the smoothest way between two views
    // (van Wijk and Nuij 2003, the way street maps fly).
    function fly(end, ms) {
      const a = { ...cam }, RHO = 1.35, u1 = Math.hypot(end.x - a.x, end.y - a.y) * F * 0.5, [w0, w1] = [a.d, end.d];
      const turn = ((((end.yaw - a.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      let S, at;
      if (u1 < 0.02 * Math.min(w0, w1)) {
        S = Math.abs(Math.log(w1 / w0)) / RHO;
        at = (s) => [S ? s / S : 1, w0 * Math.pow(w1 / w0, S ? s / S : 1)];
      } else {
        const b = (i) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * RHO ** 4 * u1 * u1) / (2 * (i ? w1 : w0) * RHO * RHO * u1);
        const r0 = Math.log(Math.sqrt(b(0) ** 2 + 1) - b(0)), r1 = Math.log(Math.sqrt(b(1) ** 2 + 1) - b(1));
        S = (r1 - r0) / RHO;
        at = (s) => [(w0 * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))) / (RHO * RHO * u1), (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0)];
      }
      anchor = held = null;
      goal = { ...end };
      tween("cam", ms ?? clamp(780 * S, 600, 3200), (k) => {
        const e = 0.5 - Math.cos(Math.PI * k) / 2, [m, d] = k === 1 ? [1, end.d] : at(e * S);
        cam = k === 1 ? { ...end } : { x: mix(a.x, end.x, m), y: mix(a.y, end.y, m), d, yaw: a.yaw + turn * e, tilt: mix(a.tilt, end.tilt, e) };
      });
    }
    // The pointer takes over: the camera stops where it is.
    function take() {
      stop("cam");
      goal = { ...cam };
      anchor = held = null;
    }
    // The rest of a zoom goes on without a spot to hold on to.
    function loose() {
      if (flying()) take();
      if (anchor) (goal.x = cam.x), (goal.y = cam.y);
      anchor = held = null;
    }
    // What is at a point of the picture: { x, y, g: the spot, b: its block }.
    function hold(px, py) {
      const p = pick(px, py), b = p && p.b;
      return { x: px, y: py, b, g: ground(px, py, cam, topOf(b)) };
    }

    /* ----- Another year, other colours ----- */

    // Every year another way, each once before one comes back, and never the
    // same twice in a row.
    let bag = [], lastMove = null;
    function nextMove() {
      if (!bag.length) {
        bag = MOVES.map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        if (bag[0] === lastMove) bag.push(bag.shift());
      }
      return (lastMove = bag.shift());
    }
    function heading(move) {
      const a = Math.random() * 2 * Math.PI, e = edges[Math.floor(Math.random() * edges.length)];
      return { move: move.id, dir: move.sweep ? [Math.cos(a), Math.sin(a)] : [a < Math.PI ? 1 : -1, 0], mid: move.spot ? e : [0, 0] };
    }
    let shown = false;
    // looks: a Float32Array like `to`. big: the numbers changed, not only the colours.
    function show(looks, big) {
      const change = () => { freshLooks = stale = true; };
      const now = Float32Array.from(to);
      if (!shown) {
        shown = true;
        // The first map rises from flat, pale land.
        const none = rgb(Dash.cssColor("--hb-none"));
        for (let i = 0; i < 1024; i += 4) from.set([...none, 0.5], i);
        way = { move: 0, dir: [0.8, -0.6], mid: [0, 0] };
      } else if (!big) {
        // Soft, on top of whatever is going on.
        return tween("looks", 220, (k) => { const e = k * k * (3 - 2 * k); for (let i = 0; i < 1024; i++) to[i] = mix(now[i], looks[i], e); change(); });
      } else {
        from.set(now);
        const move = closeness(cam.d) < 0.6 && !Dash.motion.reduced() ? nextMove() : null;
        way = move ? { ms: move.ms, ...heading(move) } : { ms: 500, move: 0, dir: [1, 0], mid: [0, 0] };
      }
      stop("looks");
      to.set(looks);
      t = 0;
      change();
      const ms = way.ms || 1200;
      dt = 24 / ms;
      tween("year", ms, (k) => { t = k; stale = true; });
    }

    setup();
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => { setup(); list = null; freshLooks = stale = true; redraw(); });

    const nearHome = () => { const v = homeView(); return near(goal.d / v.d, 1, 0.02) && Math.hypot(goal.x - v.x, goal.y - v.y) < v.d * 0.01 && near(goal.yaw, 0, 0.01) && near(goal.tilt, v.tilt, 0.01); };
    return {
      show, pick, project, ground, redraw, flying, take, nearHome,
      cam: () => cam,
      goal: () => goal,
      whole: () => whole,
      closeness: () => closeness(cam.d),
      busy: () => tweens.some((w) => w.id === "year"),
      moving: () => !settled(),
      lod: () => lod,
      list: () => list,
      moves: (names) => { if (names) bag = names.map((n) => MOVES.find((m) => m.name === n)); return MOVES.map((m) => m.name); }, // what comes next (for testing)
      top: (x, y) => topOf(under1(x, y)),
      size(w, h) {
        const home = !W || (!flying() && nearHome());
        W = w;
        H = h;
        if (!w) return;
        mid = homeView();
        whole = mid.d;
        if (home) (cam = { ...mid }), (goal = { ...cam });
        else (limits(goal), limits(cam));
        pixels();
        // Right away: changing the size empties the canvas.
        if (raf) cancelAnimationFrame(raf);
        frame(performance.now());
      },
      zoomBy(k, px, py) {
        if (flying()) take();
        const by = anchor || held, same = by && near(by.x, px, 2) && near(by.y, py, 2);
        if (!same) loose();
        const c = limits({ ...cam, d: goal.d * k });
        anchor = same ? by : hold(px, py);
        goal = { ...goal, d: c.d, tilt: clamp(goal.tilt + lean(c.d) - lean(goal.d), 0, 62 * RAD) };
        redraw();
      },
      /* Dragging: the ground follows the pointer, and glides on when it lets go. */
      grab(px, py) { take(); glide = 28; return hold(px, py); },
      pan(at, px, py) {
        const g = ground(px, py, goal, topOf(at.b, goal.d));
        goal.x += at.g[0] - g[0];
        goal.y += at.g[1] - g[1];
        limits(goal);
        redraw();
      },
      release(vx, vy) {
        glide = 170;
        goal.x += vx * glide;
        goal.y += vy * glide;
        limits(goal);
        redraw();
      },
      turn(yaw, tilt) {
        loose();
        goal.yaw = yaw;
        goal.tilt = tilt;
        limits(goal);
        redraw();
      },
      shift(dx, dy) { // by a share of the picture (the arrow keys)
        loose();
        const s = (goal.d / F) * 2, [c, n] = [Math.cos(goal.yaw), Math.sin(goal.yaw)];
        glide = 90;
        goal.x += (dx * c - dy * n) * s;
        goal.y += (dx * n + dy * c) * s;
        limits(goal);
        redraw();
      },
      home() { fly(homeView()); },
      straight() { fly({ ...goal, yaw: 0, tilt: lean(goal.d) }, 500); },
      // To a place, so that about this many blocks of 160 km fit from top to bottom.
      visit(x, y, tall) {
        const d = clamp((tall * F) / 2, whole * LOWEST * 1.5, whole * 0.8);
        fly(limits({ x, y, d, yaw: 0, tilt: lean(d) }));
      },
      repaint() { kinds = null; stale = true; redraw(); },
      // The map as it stands, drawn again in another shape (the download).
      picture(b, scale, write) {
        const keep = [canvas.width, canvas.height, lod], out = document.createElement("canvas");
        out.width = canvas.width = Math.max(1, Math.round(b.w * scale));
        out.height = canvas.height = Math.max(1, Math.round(b.h * scale));
        const c = nearHome() ? homeView(b.w, b.h) : { ...cam, d: cam.d * Math.max(1, W / H / (b.w / b.h)) };
        try {
          const [w, h] = [W, H];
          (W = b.w), (H = b.h);
          if (list && list.level > 1) fill(list.level, region(list.level, c, 0.5));
          (W = w), (H = h);
          draw(b.w, b.h, c);
          const ctx = out.getContext("2d");
          ctx.drawImage(canvas, 0, 0);
          if (write) (ctx.scale(scale, scale), write(ctx, (p) => project(p, c, b.w, b.h), closeness(c.d)));
        } finally {
          [canvas.width, canvas.height, lod] = keep;
          list = null;
          if (W) (detail(cam), draw(W, H));
        }
        return { image: out, w: b.w, h: b.h };
      },
    };
  }

  /* ---------- On the page ---------- */

  const ICON = (d) => '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '"/></svg>';

  // Puts the map into `stage`. hooks:
  //   name(code)            the country's name on the map, or "" for none
  //   point(code, {x, y})   the pointer is on a country (null: on none)
  //   click(code, {x, y}, touch)
  //   move()                the map moves: boxes at the pointer should go
  function mount(stage, hooks) {
    stage.classList.add("hb-stage", "fm-stage");
    stage.insertAdjacentHTML(
      "afterbegin",
      `<canvas id="map-blocks" tabindex="0" role="application"></canvas>
      <div class="hb-names" aria-hidden="true"></div>
      <p class="hb-none fm-wait" role="status">Loading the map…</p>
      <div class="hb-buttons" role="group" aria-label="Move the map">
        <button type="button" data-do="in" aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" data-do="out" aria-label="Zoom out" title="Zoom out">−</button>
        <button type="button" data-do="fit" aria-label="Show the whole world" title="Show the whole world">${ICON("M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4")}</button>
        <button type="button" data-do="north" class="hb-north" aria-label="Turn north up" title="Turn north up"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="n" d="M8 1.5 11 8H5z"/><path d="M8 14.5 5 8h6z"/></svg></button>
      </div>`
    );
    const $ = (q) => stage.querySelector(q);
    const canvas = $("canvas"), names = $(".hb-names"), needle = $(".hb-north svg"), wait = $(".fm-wait");
    let view = null, spans = [], mouse = null, drag = null, over = null, waiting = null, label = "";

    /* ----- Names ----- */

    // A name shows when its country is big enough in the picture for it.
    const HALF = () => [D().cols / 2, D().rows / 2];
    function plates(project, close, W, H, k, wide, taken = []) {
      const put = taken.slice(), out = [];
      if (close < 0.45) return out;
      const px = (k * H) / 2; // points on the screen for one block of 160 km
      spans.forEach((s) => {
        const w = wide(s);
        if (Math.sqrt(s.area) * px * 1.15 < w || put.length > 60) return;
        const [x, y] = project([...s.at, view.top(...s.at)]);
        if (x < w + 4 || x > W - w - 4 || y < 14 || y > H - 14 || put.some((p) => Math.abs(p.x - x) < p.w + w + 4 && Math.abs(p.y - y) < (p.h || 24))) return;
        put.push({ x, y, w });
        out.push({ s, x, y });
      });
      return out;
    }
    function write() {
      // Never half under the key.
      const key = stage.querySelector(".fm-key"), under = key ? [{ x: key.offsetLeft + key.offsetWidth / 2, y: key.offsetTop + key.offsetHeight / 2, w: key.offsetWidth / 2, h: key.offsetHeight / 2 + 12 }] : [];
      const cam = view.cam(), on = new Map(plates(view.project, view.closeness(), stage.clientWidth, stage.clientHeight, F / cam.d, (s) => s.w, under).map((p) => [p.s, p]));
      names.style.opacity = smooth(0.45, 0.8, view.closeness()).toFixed(2);
      spans.forEach((s) => {
        const p = on.get(s);
        s.el.classList.toggle("is-on", !!p);
        if (p) s.el.style.transform = "translate(-50%,-50%) translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
      });
    }

    function begin() {
      try {
        view = scene(canvas, {
          frame(settled) {
            needle.style.transform = "rotate(" + ((view.cam().yaw * 180) / Math.PI).toFixed(2) + "deg)";
            stage.classList.toggle("is-close", view.closeness() > 0.25);
            stage.classList.toggle("is-flying", view.flying());
            write();
            if (settled && mouse && !drag) point();
          },
        });
      } catch (e) {
        console.error(e);
      }
      if (!view) return fail("This browser can't draw the 3D blocks. The list of countries on this page has the same numbers.");
      wait.remove();
      canvas.setAttribute("aria-label", label);
      const h = HALF();
      D().countries.forEach(([code, c, r, area]) => {
        const name = c == null ? "" : hooks.name(code);
        if (!name) return;
        const el = document.createElement("span");
        el.textContent = name;
        names.append(el);
        spans.push({ el, name, area, at: [c - h[0], h[1] - r] });
      });
      spans.sort((a, b) => b.area - a.area);
      spans.forEach((s) => (s.w = s.el.offsetWidth / 2));
      wire();
      new ResizeObserver(() => {
        view.size(stage.clientWidth, stage.clientHeight);
        if (stage.clientWidth && !spans.some((s) => s.w)) spans.forEach((s) => (s.w = s.el.offsetWidth / 2));
        if (stage.clientWidth && waiting) view.show(...waiting), (waiting = null);
      }).observe(stage);
      // Light or dark: the page sends the new colours itself.
      new MutationObserver(() => view.repaint()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
    }
    function fail(text) {
      stage.querySelectorAll("canvas, .hb-buttons").forEach((el) => (el.hidden = true));
      wait.textContent = text;
    }

    /* ----- The pointer ----- */

    const spot = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function hide() {
      canvas.style.cursor = "";
      if (over) hooks.point((over = null));
    }
    function point() {
      if (view.busy() || view.flying()) return hide();
      const p = view.pick(mouse.x, mouse.y), code = p && hooks.name(p.code) ? p.code : null;
      if (!code) return hide();
      over = code;
      canvas.style.cursor = "pointer";
      hooks.point(code, mouse);
    }
    const middle = () => [stage.clientWidth / 2, stage.clientHeight / 2];
    const act = {
      in: () => view.zoomBy(0.6, ...middle()),
      out: () => view.zoomBy(1 / 0.6, ...middle()),
      fit: () => view.home(),
      north: () => view.straight(),
    };
    function wire() {
      let touches = new Map(), pinch = 0;
      canvas.addEventListener("pointerdown", (e) => {
        const p = spot(e);
        if (e.pointerType === "touch") {
          touches.set(e.pointerId, p);
          if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); if (drag) (view.take(), (drag = null)); return; }
        }
        if (e.button > 2 || drag) return;
        drag = { id: e.pointerId, turn: e.button > 0 || e.shiftKey || e.ctrlKey || e.metaKey, ...p, x0: p.x, y0: p.y, trail: [] };
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        const p = spot(e);
        if (e.pointerType === "touch") {
          touches.set(e.pointerId, p);
          if (touches.size === 2) {
            const [a, b] = [...touches.values()], now = Math.hypot(a.x - b.x, a.y - b.y);
            view.zoomBy(clamp(pinch / Math.max(now, 1), 0.6, 1.7), (a.x + b.x) / 2, (a.y + b.y) / 2);
            pinch = now;
            return;
          }
        } else mouse = p;
        if (!drag) return view.flying() || view.busy() ? hide() : mouse && point();
        if (e.pointerId !== drag.id) return;
        if (!drag.on) {
          if (Math.hypot(p.x - drag.x0, p.y - drag.y0) < 4) return;
          drag.on = true;
          hide();
          hooks.move();
          stage.classList.add("is-moving");
          drag.at = view.grab(drag.x0, drag.y0);
          const g = view.goal();
          drag.angle = [g.yaw, g.tilt];
        }
        if (drag.turn) return view.turn(drag.angle[0] - (p.x - drag.x0) * 0.006, drag.angle[1] - (p.y - drag.y0) * 0.005);
        view.pan(drag.at, p.x, p.y);
        const g = view.goal();
        drag.trail.push([e.timeStamp, g.x, g.y]);
        while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
      });
      const drop = (e) => {
        touches.delete(e.pointerId);
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        stage.classList.remove("is-moving");
        if (!d.on) {
          if (e.type !== "pointerup" || d.turn || view.busy()) return;
          const at = spot(e), p = view.pick(at.x, at.y);
          return hooks.click(p && hooks.name(p.code) ? p.code : null, at, e.pointerType === "touch");
        }
        // Let go while moving: the map glides on.
        const [a, b] = [d.trail[0], d.trail.at(-1)];
        if (!d.turn && a && b[0] > a[0] && e.timeStamp - b[0] < 60 && !Dash.motion.reduced()) view.release((b[1] - a[1]) / (b[0] - a[0]), (b[2] - a[2]) / (b[0] - a[0]));
      };
      canvas.addEventListener("pointerup", drop);
      canvas.addEventListener("pointercancel", drop);
      canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      canvas.addEventListener("pointerleave", () => {
        mouse = null;
        if (!drag) hide();
      });
      canvas.addEventListener("dblclick", (e) => { const p = spot(e); hide(); view.zoomBy(0.4, p.x, p.y); });
      canvas.addEventListener("wheel", (e) => {
        const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), p = spot(e);
        if (by > 0 && view.goal().d >= view.whole() * 0.999) return; // all of it is in the picture: the page scrolls on
        e.preventDefault();
        hide();
        hooks.move();
        view.zoomBy(clamp(Math.exp(by * (e.ctrlKey ? 0.01 : 0.0017)), 0.6, 1.7), p.x, p.y);
      }, { passive: false });
      canvas.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "+" || e.key === "=") act.in();
        else if (e.key === "-") act.out();
        else {
          const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
          if (!by) return;
          const g = view.goal();
          if (e.shiftKey) view.turn(g.yaw + by[0] * 0.12, g.tilt + by[1] * 0.08);
          else view.shift(by[0] * 0.08, by[1] * 0.08);
        }
        e.preventDefault();
        hide();
        hooks.move();
      });
      stage.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-do]");
        if (b) (hide(), hooks.move(), act[b.dataset.do]());
      });
    }

    load().then(begin, () => fail("The map couldn't load. Check your connection and reload the page."));
    const placeOf = (code) => D() && D().countries.find((c) => c[0] === code);
    return {
      canvas,
      // colour(code) -> { color: [r, g, b], h: height in blocks }. big: the numbers changed too.
      show(look, big) {
        const go = () => {
          const out = new Float32Array(1024);
          D().countries.forEach(([code], i) => { const l = look(code); out.set([...l.color, Math.min(TALL, l.h)], (i + 1) * 4); });
          if (view && stage.clientWidth && !waiting) view.show(out, big);
          else waiting = [out, true];
        };
        load().then(go, () => {});
      },
      label(text) { label = text; canvas.setAttribute("aria-label", text); },
      // Where a country is in the picture, or null when it is outside it.
      where(code) {
        const c = placeOf(code);
        if (!view || !c || c[1] == null) return null;
        const at = [c[1] - D().cols / 2, D().rows / 2 - c[2]], [x, y] = view.project([...at, view.top(...at)]);
        return x > 20 && y > 20 && x < stage.clientWidth - 20 && y < stage.clientHeight - 20 ? { x, y } : null;
      },
      visit(code) {
        const c = placeOf(code);
        if (view && c && c[1] != null) view.visit(c[1] - D().cols / 2, D().rows / 2 - c[2], Math.max(5, 3.2 * Math.sqrt(c[3])));
      },
      picture(b, scale) {
        if (!view) return null;
        return view.picture(b, scale, (ctx, project, close) => {
          ctx.font = "500 12px " + getComputedStyle(names).fontFamily;
          ctx.textAlign = "center";
          ctx.lineJoin = "round";
          ctx.lineWidth = 4;
          ctx.strokeStyle = Dash.cssColor("--hb-paper");
          ctx.fillStyle = Dash.cssColor("--text");
          plates(project, close, b.w, b.h, F / (view.whole() / 2 ** close), (s) => ctx.measureText(s.name).width / 2 + 5).forEach((p) => {
            ctx.strokeText(p.s.name, p.x, p.y + 4);
            ctx.fillText(p.s.name, p.x, p.y + 4);
          });
        });
      },
      view: () => view, // for tests
    };
  }

  Dash.fertilityBlocks = { mount, ready: load };
})();
