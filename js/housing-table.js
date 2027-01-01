/*
 * housing-table.js — the round table the maps of Housing > Map stand on
 * (Erik, 1 January 2027: "like you're in a carousel slide projector … on a
 * round table rotating around", and zoomed out "all the different block maps
 * at the same time"). It looks like the tray of a slide projector: a slide for
 * every number, notches along the edge, and a lens in the middle.
 *
 * This file is the table itself; js/housing-blocks.js puts the maps on it,
 * turns it and moves the camera. Everything is measured in blocks of 2.5 km.
 * The map in front stands exactly where Denmark stands without a table, so
 * zooming in from there is the same as ever; the table's middle lies R behind it.
 *
 * A seat's angle: 0 = in front, and on to the right (STEP = the next number).
 * "face": 0 = the maps are fixed to the table, as on a real one; 1 = they all
 * stay north up, so you can read them when you see them all.
 *
 * Colours: --pj-* in css/themes.css.
 */
window.Dash = window.Dash || {};

Dash.housingTable = (function () {
  const N = 5, STEP = (2 * Math.PI) / N;
  const R = 172, EDGE = 286, THICK = 13; // the seats' distance from the middle, and the table's size
  const MID = [0, R];
  const SLIDE = [-65, -92, 65, 77]; // a slide around its map: left, front, right, back. The name stands in front
  const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

  // From a place on the map to where it is on the table, and back.
  const rot = (a, [x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  function seat(p, a, face) {
    const s = rot(a, [0, -R]), q = rot(a * (1 - face), p);
    return [MID[0] + s[0] + q[0], MID[1] + s[1] + q[1]];
  }
  function unseat(p, a, face) {
    const s = rot(a, [0, -R]);
    return rot(-a * (1 - face), [p[0] - MID[0] - s[0], p[1] - MID[1] - s[1]]);
  }

  // The same in a shader. uTable: the middle, R (0 = there is no table), face.
  const GLSL = `
  uniform vec4 uTable;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  vec2 seat(vec2 p, float a) { return uTable.xy + rot(a) * vec2(0., -uTable.z) + rot(a * (1. - uTable.w)) * (p - uTable.xy + vec2(0., uTable.z)); }`;

  const VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; uniform mat3 uCam; uniform vec3 uAt; uniform vec4 uLens, uTable; uniform float uFar, uDown, uEdge; uniform highp int uPart;
  out vec3 vW; out vec2 vP;
  void main() {
    vP = aP.xy;
    vW = vec3(uTable.xy + aP.xy * uEdge * (uPart == 0 ? 1.25 : uPart == 1 ? 1. : 1.02), -uDown - (uPart == 0 ? ${THICK}. : uPart == 1 ? ${THICK}. * aP.z : 0.));
    vec3 v = (vW - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth);
  }`;
  // uPart: 0 its shadow on the paper, 1 its side, 2 the top.
  const fragment = (SHADE) => `#version 300 es
  precision highp float;
  in vec3 vW; in vec2 vP; out vec4 o;
  uniform vec4 uTable; uniform float uTurn, uShow, uEdge, uLit; uniform highp int uPart; uniform vec2 uLamp, uHot, uSheet;
  uniform vec3 uTop, uRim, uTick, uSlide, uLine, uGlow, uInk, uPaper, uLight; uniform float uShade;
  const float PI = 3.14159265;
  ${SHADE}
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  float box(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    vec2 p = vW.xy - uTable.xy; float r = length(p), at = atan(p.x, -p.y) + uTurn;
    if (uPart == 0) {
      float a = uShow * uShade * (1. - smoothstep(uEdge * .9, uEdge * 1.14, length(p - vec2(10., -14.))));
      o = vec4(vec3(.03, .03, .06) * a, a); return;
    }
    // Notches, one every six degrees; how wide they are is the same everywhere.
    float notch = abs(fract(at / PI * 30. + .5) - .5) / 30. * PI * r, px = fwidth(r) + 1e-4;
    if (uPart == 1) {
      float w = fwidth(at * uEdge) ; w = w > 20. ? 1. : w;
      float light = .72 + .28 * clamp(dot(normalize(p), normalize(uLight.xy)) * .8 + .5, 0., 1.);
      vec3 c = mix(uRim, uTop, .5) * light; c = mix(c, uTick, .3 * (1. - smoothstep(.8, .8 + w, notch)));
      o = vec4(c * uShow, uShow); return;
    }
    vec3 c = uTop;
    // The edge, the slots the slides stand in, and the lens in the middle.
    c = mix(c, uRim, smoothstep(uEdge - 11. - px, uEdge - 11., r));
    c = mix(c, uTick, .6 * (1. - smoothstep(.55, .55 + px, notch)) * smoothstep(uEdge - 9. - px, uEdge - 9., r) * (1. - smoothstep(uEdge - 3., uEdge - 3. + px, r)));
    c = mix(c, uTick, .35 * (1. - smoothstep(.4, .4 + px, notch)) * smoothstep(42. - px, 42., r) * (1. - smoothstep(66., 66. + px, r)));
    c = mix(c, uRim, 1. - smoothstep(36., 36. + px, r));
    c = mix(c, uTick, .5 * (1. - smoothstep(.5, .5 + px, abs(r - 31.))));
    c = mix(c, mix(uRim, uGlow, .55 + .45 * uLit), 1. - smoothstep(20., 20. + px, r));
    c = mix(c, vec3(1.), (.18 + .5 * uLit) * exp(-dot(p - vec2(-5., 6.), p - vec2(-5., 6.)) / 60.));
    // The slides, the one in front last: close by it is a sheet that fills the picture.
    int front = int(floor(uTurn / ${STEP.toFixed(6)} + .5));
    for (int i = 1; i <= ${N}; i++) {
      int k = front + i;
      float a = float(k) * ${STEP.toFixed(6)} - uTurn; a -= 2. * PI * floor((a + PI) / (2. * PI));
      float more = uSheet.x * (1. - smoothstep(.1, .6, abs(a)));
      vec2 q = rot(-a * (1. - uTable.w)) * (p - rot(a) * vec2(0., -uTable.z)) - vec2(0., ${((SLIDE[1] + SLIDE[3]) / 2).toFixed(1)});
      float d = box(q, vec2(${SLIDE[2].toFixed(1)}, ${((SLIDE[3] - SLIDE[1]) / 2).toFixed(1)}) + more, 7.), hot = abs(mod(float(k), ${N}.) - uHot.x) < .5 ? uHot.y : 0.;
      c = mix(c, c * .6, .5 * (1. - smoothstep(0., 7., d)));
      c = mix(c, mix(mix(uPaper, uSlide, uSheet.y), uGlow, .1 * hot), 1. - smoothstep(0., px, d));
      c = mix(c, mix(uLine, uInk, hot), 1. - smoothstep(.3 + .9 * hot, .3 + .9 * hot + px, abs(d)));
    }
    // The light the blocks pass through on their way.
    vec2 g = vW.xy - uLamp;
    c = mix(c, uGlow, .75 * uLit * exp(-dot(g, g) / 1500.));
    c *= mix(vec3(.66, .68, .76), vec3(1.), lit(vW));
    float a = uShow * (1. - smoothstep(uEdge, uEdge + px, r));
    o = vec4(c * a, a);
  }`;

  // What draws it. program() and SHADE are js/housing-blocks.js's own.
  function maker(gl, program, SHADE) {
    const it = program(VERTEX, fragment(SHADE)), SIDES = 144, pts = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];
    for (let i = 0; i < SIDES; i++) {
      const [a, b] = [i, i + 1].map((k) => [Math.cos((k / SIDES) * 2 * Math.PI), Math.sin((k / SIDES) * 2 * Math.PI)]);
      pts.push(...a, 1, ...b, 1, ...b, 0, ...a, 1, ...b, 0, ...a, 0);
    }
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    // put(u): the camera and the shadows. o: { face, turn, show, out (0: the slide in front is a sheet that fills the picture, 1: a slide), lit, lamp, hot, colours, light, shade }
    return (put, o) => {
      const { u } = it;
      it.use();
      put(u);
      gl.uniform4f(u("uTable"), ...MID, R, o.face);
      gl.uniform1f(u("uTurn"), o.turn);
      gl.uniform1f(u("uShow"), o.show);
      gl.uniform1f(u("uEdge"), EDGE);
      gl.uniform1f(u("uLit"), o.lit);
      gl.uniform2f(u("uLamp"), ...o.lamp);
      gl.uniform2f(u("uHot"), ...o.hot);
      gl.uniform2f(u("uSheet"), 300 * (1 - o.out) ** 2.5, o.out);
      gl.uniform1f(u("uShade"), o.shade);
      gl.uniform3f(u("uLight"), ...o.light);
      Object.entries(o.colours).forEach(([name, c]) => gl.uniform3f(u(name), ...c));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(vao);
      [[0, 0, 6], [1, 6, SIDES * 6], [2, 0, 6]].forEach(([part, from, n]) => { gl.uniform1i(u("uPart"), part); gl.drawArrays(gl.TRIANGLES, from, n); });
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    };
  }

  // All of it from above, for the camera to fit in the picture.
  const points = Array.from({ length: 24 }, (_, i) => { const p = rot((i * Math.PI) / 12, [0, -EDGE]); return [MID[0] + p[0], MID[1] + p[1]]; });

  return { N, STEP, R, EDGE, MID, SLIDE, GLSL, TILT: 47, points, wrap, seat, unseat, maker };
})();
