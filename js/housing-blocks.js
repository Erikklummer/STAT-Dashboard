/*
 * housing-blocks.js — the map of Housing > Map, in small 3D blocks: first all
 * of Denmark, one block per 2.5 × 2.5 km, coloured and raised by one number
 * at a time (the asking price per m² to start with). Scroll in and it is one
 * movement from the whole country to a single house: the blocks keep
 * splitting, the numbers turn into the land there, with streets, buildings
 * and every home for sale as a block on top.
 *
 * Erik asked for this look in December 2026, after a video of US maps by
 * @zxckjp on X, and on 28 December for one map instead of a street map and a
 * block map. js/housing.js is the page around it.
 *
 *   STATS      the numbers you can pick: classes, colours, heights
 *   closeUp()  one area's small squares (js/data/housing-land/<code>.js)
 *   scene()    the drawing and the camera: plain WebGL 2, no library. Every
 *              block is one box that the graphics card moves from where it is
 *              (A) to where it is going (B), so thousands stay smooth.
 *              detail() keeps the blocks the right size for the distance,
 *              blendAt() says how far the numbers have turned into land;
 *              both follow from the camera alone, so zooming never stops.
 *              Land and streets: js/housing-streets-worker.js
 *              hill() is how high the ground lies (js/data/housing-hills.bin)
 *              The five numbers stand on a round table that turns and that you
 *              see when you zoom out: js/housing-table.js
 *   mount()    the map on the page: pointer, wheel, buttons, key, names
 *
 * The camera glides towards a goal: dragging and zooming only move the goal,
 * and the ground under the pointer stays under it. Nothing is drawn while
 * nothing moves. With "reduce motion" on, everything changes at once.
 * Colours are --hb-* in css/themes.css. The data is made by
 * tools/build-housing-blocks.js, tools/build-housing-land.js and
 * tools/build-housing-hills.py.
 */
window.Dash = window.Dash || {};

(function () {
  // Every page with such a map gets one of its own. SET = its five numbers and
  // its words, when they aren't Housing > Map's (js/housing-immigration.js):
  //   stats   like STATS below, with "ramp": whose --hb-* colours it borrows
  //   help    what you can do with it, in a corner of the map
  //   foot(m, on) the last line of the box at the pointer; on: the one you chose
  //   nearest how close you can come, as a part of the whole distance. Then there
  //           is no land and no flight in: the municipality you click is marked
  //           (pin()) and the page is told, which shows more about it
  // Without a SET it is Housing > Map. With one there are no homes for sale on
  // it, and no Greenland and Faroe Islands in the corner.
  const make = (SET) => {
  const NEAREST = SET && SET.nearest; // no close-up: no nearer than this part of the whole distance, and a click only marks a municipality
  const D = () => Dash.HOUSING_BLOCKS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RAD = Math.PI / 180;

  /* ---------- The numbers ---------- */

  const COL = { c: 0, r: 1, m: 2, price: 4 };
  const money = (v) => num(Math.round(v / 1000) * 1000) + " kr";
  const homeOf = (m) => (m.flat ? "apartment" : "house") + " of " + m.m2 + " m²";
  // breaks: where each colour starts, after the first. tall: 0–1, how high a
  // block stands. block: the number in one square (missing = the
  // municipality's number everywhere in it). whole: only whole numbers.
  // more: the rows under it in the box at the pointer. labels: words for the classes.
  const STATS = SET ? SET.stats : [
    {
      id: "price",
      label: "Asking price",
      title: "Asking price per m²",
      sub: "The middle asking price per m² of the 15 homes for sale nearest to each block",
      key: "Asking price, kr per m²",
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
      id: "days",
      whole: true,
      label: "Days to sell",
      title: "Days it takes to sell a home",
      sub: "Average time on the market in each municipality, the four quarters up to Q2 2026",
      key: "Days to sell",
      breaks: [75, 100, 125, 150, 175, 200],
      muni: (m) => m.days,
      tall: (v) => (0.5 * v) / 302,
      text: (v) => num(v) + " days",
      tick: (v) => num(v),
      heads: ["Slowest to sell", "Quickest to sell"],
      source: "fd",
    },
    {
      id: "since",
      label: "Since 2000",
      title: "Sale prices since 2000",
      sub: "How many times higher the sale price per m² is than in 2000, not adjusted for inflation",
      key: "Price now ÷ price in 2000",
      breaks: [1.6, 1.9, 2.2, 2.6, 3, 3.6],
      muni: (m) => m.since,
      tall: (v) => (0.6 * v) / 5.66,
      text: (v) => num(v, 1) + " times",
      tick: (v) => num(v, 1),
      heads: ["Risen the most", "Risen the least"],
      source: "fd",
    },
    {
      id: "ratio",
      label: "Housing to income",
      title: "Housing-to-income ratio",
      sub: "How many years of pay a typical home costs the median local couple, before tax",
      key: "Years of income a typical home costs",
      breaks: [1.5, 2, 3, 4, 5, 6],
      muni: (m) => m.ratio,
      tall: (v) => (0.75 * v) / 7.97,
      text: (v) => num(v, 1) + " years",
      tick: (v) => num(v, v % 1 ? 1 : 0),
      more: (m) => [["A typical " + homeOf(m), money(m.cost)], ["The median couple earns", money(m.pay)]],
      heads: ["Highest ratio", "Lowest ratio"],
      source: "pay",
    },
    {
      id: "extra",
      label: "Extra income needed",
      title: "Extra income needed",
      sub: "Extra yearly pay the median local couple needs to afford a typical home. Green: none",
      key: "Extra income needed, 1,000 kr a year",
      breaks: [-500, -250, 0, 100, 200, 400].map((v) => v * 1000),
      muni: (m) => (m.need == null ? null : m.need - m.pay),
      tall: (v) => (0.9 * Math.max(0, v)) / 792000,
      text: (v) => (v > 0 ? "+" + money(v) : "None, " + money(-v) + " to spare"),
      tick: (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + num(Math.abs(v) / 1000),
      labels: ["Over 500 to spare", "250 to 500 to spare", "Up to 250 to spare", "Up to 100 more", "100 to 200 more", "200 to 400 more", "Over 400 more"],
      more: (m) => [["Income needed for a typical " + homeOf(m), money(m.need)], ["The median couple earns", money(m.pay)]],
      heads: ["Most extra needed", "Most to spare"],
      source: "pay",
    },
  ];
  const ALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"][STATS.length]; // "All five maps"
  const statOf = (id) => STATS.find((s) => s.id === id);
  const classOf = (s, v) => s.breaks.filter((x) => v >= x).length;

  // "--hb-price: #a, #b, …" -> a list of CSS colours.
  const list = (name) => (Dash.cssColor(name) || "").split(",").map((c) => c.trim()).filter(Boolean);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  /* ---------- Denmark ---------- */

  // The flat map: the same sum as tools/housing-grid.js, in metres.
  function xy(lon, lat) {
    const l = (lon - 10.5) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l), R = 6371000;
    return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))];
  }

  // Places in blocks from the middle of the map: x east, y north. Bornholm
  // lies 150 km further east, so it moves into a box, as on Denmark maps.
  const BOX = { x0: 97, x1: 118, y0: 5, y1: 25 };
  let land = null;
  function layout() {
    if (land) return land;
    const { blocks, munis, origin, cell } = D();
    const isl = munis.findIndex((m) => m.code === "bornholm");
    const main = blocks.filter((b) => b[2] !== isl), other = blocks.filter((b) => b[2] === isl);
    const span = (l, i) => [Math.min(...l.map((b) => b[i])), Math.max(...l.map((b) => b[i]))];
    const [c0, c1] = span(main, 0), [r0, r1] = span(main, 1), [i0, i1] = span(other, 0), [j0, j1] = span(other, 1);
    const cx = (c0 + c1) / 2, cy = (r0 + r1) / 2;
    const dx = Math.round((BOX.x0 + BOX.x1 - i0 - i1) / 2), dy = Math.round((BOX.y0 + BOX.y1 - j0 - j1) / 2);
    const moved = (code) => (code === "bornholm" ? [dx, dy] : [0, 0]);
    // Column and row of the big map (whole numbers in a block's middle) -> place.
    const place = (c, r, code) => { const m = moved(code); return [c + m[0] - cx, cy - r - m[1]]; };
    const cells = blocks.map((b) => { const [x, y] = place(b[0], b[1], munis[b[2]].code); return { x, y, b }; });
    const key = (x, y) => Math.round(x * 2) + "," + Math.round(y * 2);
    const byPlace = new Map(cells.map((q, i) => [key(q.x, q.y), i]));
    const [hx, hy] = [cells[0].x, cells[0].y];
    return (land = {
      cells, place,
      radius: Math.max(...cells.map((q) => Math.hypot(q.x, q.y))),
      find: (x, y) => byPlace.get(key(Math.round(x - hx) + hx, Math.round(y - hy) + hy)) ?? -1, // the block on a place, or -1
      spot: (lon, lat, code) => { const [x, y] = xy(lon, lat); return place((x - origin[0]) / (cell * 1000) - 0.5, (origin[1] - y) / (cell * 1000) - 0.5, code); },
      frame: [[BOX.x0 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y1], [BOX.x1 - cx, cy - BOX.y0], [BOX.x0 - cx, cy - BOX.y0]],
      // Back from a place to the big map's column and row (whole numbers on a
      // block's edges), and if that is in Bornholm's box.
      square: (x, y) => { const isle = x > BOX.x0 - cx && x < BOX.x1 - cx && y > cy - BOX.y1 && y < cy - BOX.y0; return [x + cx + 0.5 - (isle ? dx : 0), cy - y + 0.5 - (isle ? dy : 0), isle]; },
      column: (x, isle) => x + cx + 0.5 - (isle ? dx : 0), // the same, one at a time
      row: (y, isle) => cy - y + 0.5 - (isle ? dy : 0),
      boxed: (x, y) => (x == null || (x > BOX.x0 - cx && x < BOX.x1 - cx)) && (y == null || (y > cy - BOX.y1 && y < cy - BOX.y0)),
      isle: isl,
      points: cells.map((q) => [q.x, q.y]).concat([[BOX.x0 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y0], [BOX.x1 - cx, cy - BOX.y1]]),
    });
  }

  /* ---------- Denmark in smaller blocks, for when you zoom in ---------- */

  // Level 1 = blocks half as wide, 2 = a quarter (js/data/housing-fine.js,
  // fetched at the first zoom), 3 = an eighth (housing-finest.js, fetched when
  // you come closer). Raise FINE_V when the files change.
  const FINE_V = 3, fine = [], fining = {};
  function script(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = () => { el.remove(); reject(new Error("couldn't load " + src)); };
      document.head.append(el);
    });
  }
  function fetchFine(name, key) {
    return (fining[name] =
      fining[name] ||
      script("js/data/" + name + ".js?v=" + FINE_V).then(() => {
        const value = new Int16Array(128).fill(-1);
        for (let c = 35, i = 0; i < 90; c++) if (c !== 92) value[c] = i++;
        const read = (t) => { const out = new Uint16Array(t.length / 2); for (let i = 0; i < out.length; i++) out[i] = value[t.charCodeAt(2 * i)] * 90 + value[t.charCodeAt(2 * i + 1)]; return out; };
        Dash[key].forEach((l) => {
          const W = D().cols * l.k, H = D().rows * l.k, own = new Uint8Array(W * H), at = new Int32Array(W * H);
          for (let j = 0, i = 0; j < l.own.length; j += 2) (own.fill(l.own[j], i, i + l.own[j + 1])), (i += l.own[j + 1]);
          for (let i = 0, n = 0; i < own.length; i++) if (own[i]) at[i] = n++;
          fine[Math.log2(l.k) - 1] = { k: l.k, W, H, own, at, price: read(l.price) };
        });
        delete Dash[key]; // unpacked: the text isn't needed any more
      }).catch(() => setTimeout(() => delete fining[name], 5000))); // try again a little later
  }
  /* ---------- One area, close up ---------- */

  // How high the land stands, in squares: sea, field, park, town, forest, lake, main road;
  // close by: street, building (on top of its own height); and in Greenland ice.
  const LAND = ["", "field", "park", "town", "wood", "lake", "road", "street", "house", "ice"];
  const RISE = [0, 0.8, 0.85, 1, 1.5, 0.35, 0.7, 0.7, 1, 0.9];
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  function unpack(s, n) { // "A12B3" -> 0 × 12, 1 × 3
    const out = new Uint8Array(n);
    let i = 0;
    for (const m of s.matchAll(/([A-Za-z])(\d*)/g)) {
      const k = m[2] ? +m[2] : 1;
      out.fill(LETTERS.indexOf(m[1]), i, i + k);
      i += k;
    }
    return out;
  }
  // One area's land (js/data/housing-land/<code>.js), fetched the first time
  // someone points at it or goes there. Raise LAND_V when the files change.
  const LAND_V = 1, STREETS_V = 4, HILLS_V = 1, coming = {};
  const has = (code) => !!(Dash.HOUSING_LAND || {})[code];
  function fetchLand(code) {
    if (has(code)) return Promise.resolve();
    return (coming[code] =
      coming[code] ||
      script("js/data/housing-land/" + code + ".js?v=" + LAND_V).catch((e) => {
        delete coming[code]; // try again next time
        throw e;
      }));
  }
  // It, ready to draw: its small squares
  // (cells), the way to find one, its names and the points the camera fits.
  function closeUp(code) {
    const d = (Dash.HOUSING_LAND || {})[code];
    if (!d) return null;
    const L = layout(), { k } = d, [c0, r0, w, h] = d.at, W = w * k, H = h * k, g = 1 / k;
    const top = code.split("-")[0];
    const own = unpack(d.own, W * H), land = unpack(d.land, W * H);
    const at = (c, r) => L.place(c0 - 0.5 + (c + 0.5) * g, r0 - 0.5 + (r + 0.5) * g, top);
    const [ox, oy] = at(-0.5, -0.5);
    const cells = [], points = [], index = new Int32Array(W * H).fill(-1);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const i = r * W + c, [x, y] = at(c, r), from = L.find(x, y);
      if (!own[i] && from < 0) continue;
      index[i] = cells.length;
      cells.push({ x, y, own: own[i], land: land[i], from });
      // The corners of the area itself, for the camera.
      if (own[i] === 1 && (c === 0 || r === 0 || c === W - 1 || r === H - 1 || own[i - 1] !== 1 || own[i + 1] !== 1 || own[i - W] !== 1 || own[i + W] !== 1)) points.push([x, y]);
    }
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return {
      code, g, cells, points, box,
      near: d.near,
      mid: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2],
      size: Math.hypot(w, h) / 2,
      rect: [ox, oy - h, ox + w, oy],
      covers: (x, y) => x > ox && y < oy && x < ox + w && y > oy - h,
      find: (x, y) => { const c = Math.floor((x - ox) * k), r = Math.floor((oy - y) * k); return c < 0 || r < 0 || c >= W || r >= H ? -1 : index[r * W + c]; },
      names: d.names.map(([name, c, r]) => ({ name, at: at(c, r) })),
    };
  }

  // Denmark as scene() wants a world, with everything that is different
  // elsewhere (js/housing-north.js):
  const DENMARK = {
    id: "dk", D, xy, layout, fine, closeUp, has, fetchLand,
    lon0: 10.5,
    base: 1, // land where nothing else is known: field
    fetchFine: (n) => fetchFine(...[["housing-fine", "HOUSING_FINE"], ["housing-finest", "HOUSING_FINEST"]][n]),
    fetched: (n) => !!fining[["housing-fine", "housing-finest"][n]],
    top: 11, // the smallest blocks: 1.2 m
    lowest: 0.16, // how close the camera comes, in blocks: a few houses
    out: 1.15, loose: 30, // how far away, and how far from the middle then
    tilt: 30, // how it leans when all of it shows, in degrees
    reach: [0.055, 0.08], // where a municipality's land and homes begin to come: enterAt()
    stay: [Infinity, 1.7], // and by when they are gone again: blendAt()
    table: true, // the numbers stand on a round table, seen when you zoom out
    gate: 0.16, // closer than this part of the whole distance you are in one
    steep: 8, // how much higher than they are hills are drawn, from afar
    hills: { file: "js/data/housing-hills.bin?v=" + HILLS_V, level: 4, step: 0.7 }, // heights in steps of 0.7 m, 2^4 along a block
    valueOf: (s, b) => (s.block ? s.block(b) : s.muni(D().munis[b[COL.m]])),
    total: (s, m) => s.muni(m),
    unit: "municipality",
  };

  /* ---------- The drawing ---------- */

  const TABLE = Dash.housingTable; // the round table all the numbers stand on

  const TALL = 20; // the highest block, in block widths
  const LIGHT = [-0.46, 0.5, 0.733]; // towards the light: up left, over your shoulder
  const F = 1 / Math.tan(13 * RAD); // a long lens: 26° from top to bottom
  const SUN = 150; // how far the shadows reach on the map of Denmark, in blocks

  // The ways the blocks can go from one number to the next. "id" is uMove in the
  // shader below; one way = its delays in own(), its road in at() and its size
  // and turn in main(). The map uses "beam", around the table (Erik, 30 December
  // 2026 and 1 January 2027); the others were there before it, at random, and
  // come only when asked for: moves() below.
  const MOVES = [
    { id: 7, name: "beam", ms: 1700 }, // out to the side through a narrow lens, and wide again as the next map
    { id: 1, name: "swirl", ms: 1700 }, // up, once around the map, and down again
    { id: 2, name: "ripple", ms: 2000, spot: true }, // rings around a spot, like a drop in water
    { id: 3, name: "rain", ms: 1900 }, // the old blocks melt away, the new ones rain down
    { id: 4, name: "flip", ms: 1800, sweep: true }, // row by row the blocks tumble over
    { id: 5, name: "spring", ms: 1900, sweep: true }, // pressed flat, then they spring up
    { id: 6, name: "burst", ms: 1700, spot: true }, // out from a spot in all directions, and back
  ];

  // Every block is one box the graphics card moves from state A to state B
  // while uT goes from 0 to 1. In both states a block has two looks: the
  // number it shows (P: its height and colour) and the land there (L). Zooming
  // in turns the one into the other (uBlend), from the spot you zoom at
  // outwards, so there is never a moment where one map takes over from another.
  const VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 aA; layout(location=3) in vec3 aHA; layout(location=4) in vec4 aPA; layout(location=5) in vec4 aLA;
  layout(location=6) in vec3 aB; layout(location=7) in vec3 aHB; layout(location=8) in vec4 aPB; layout(location=9) in vec4 aLB;
  layout(location=10) in vec3 aR; layout(location=11) in float aM;
  uniform float uPale, uT, uDt, uRad, uHot, uHotT, uSel, uGrow; uniform bool uLightPass, uHomes, uSoft;
  uniform vec4 uHoles[14]; uniform int uHoleN; // left, bottom, right, top: smaller blocks stand here
  uniform int uMove; uniform vec2 uDir; uniform float uRun; // which of MOVES (0: straight from A to B), and where to; how far the next map stands
  uniform vec2 uMid; uniform float uFlat, uSlab, uHill; // the middle; how high the numbers and the land stand
  uniform float uBlend; uniform vec3 uOpen; // how far the land is out, and the circle it opens in
  uniform mat3 uCam, uSun; uniform vec3 uAt; uniform vec4 uLens, uBox; uniform float uFar;
  out vec3 vN, vC, vL, vS, vW; out float vTail; flat out float vDim, vGlow, vRim, vLand, vEdge;
  const float PI = 3.14159265;
  vec2 SA, SB; // width and height in A and B, as they are now
  // The round table (js/housing-table.js): at which angle the map stands on it,
  // and the one the blocks go to.
  ${TABLE.GLSL}
  uniform vec2 uSeats;
  // Turned by g around the line a.
  mat3 turn(vec3 a, float g) { float c = cos(g), d = sin(g); return mat3(c) + (1. - c) * outerProduct(a, a) + d * mat3(0., a.z, -a.y, -a.z, 0., a.x, a.y, -a.x, 0.); }
  float ease(float q) { return q * q * (3. - 2. * q); }
  vec3 axis() { return vec3(-uDir.y, uDir.x, 0.); }
  // How much of a place is land by now. The dice are the same for all blocks
  // of a piece of 312 m, so nothing flickers when a block splits.
  float landed(vec2 p) {
    if (uBlend <= 0. || uBlend >= 1.) return step(1., uBlend);
    float dice = fract(sin(dot(floor(p * 8. + .01), vec2(12.9898, 78.233))) * 43758.5453);
    return ease(clamp(uBlend * 1.9 - clamp(length(p - uOpen.xy) / uOpen.z * .8 + dice * .2, 0., 1.) * .9, 0., 1.));
  }
  // How far one block is, 0 to 1. Not all leave at once: d is its place in the
  // queue, k how long the queue is.
  float own(float t) {
    float across = dot(aB.xy, uDir) / uRad * .5 + .5, d = length(aB.xy - uMid) / uRad * .8 + aR.x * .2, k = .9;
    if (uMove == 0) k = .4;
    else if (uMove == 2) { d = length(aB.xy - uMid) / uRad * .6; k = 1.1; }
    else if (uMove == 3) { d = aR.x * .75 + across * .25; k = 1.; }
    else if (uMove == 4) { d = across + aR.x * .05; k = 1.6; }
    else if (uMove == 5) { d = across + aR.x * .08; k = 1.; }
    else if (uMove == 6) k = .5;
    else if (uMove == 7) { d = (.5 - dot(aB.xy, uDir) / uRad * .5) * .94 + aR.x * .06; k = .85; }
    return clamp(t * (1. + k) - clamp(d, 0., 1.) * k, 0., 1.);
  }
  // Width and height on the way.
  vec2 sizeAt(float q) {
    float e = ease(q), w = sin(PI * e);
    vec2 s = mix(SA, SB, e);
    if (uMove == 1 || uMove == 6) s *= 1. - .2 * w;
    else if (uMove == 3) s = q < .4 ? SA * (1. - ease(q / .4)) : SB * smoothstep(.4, .55, q);
    else if (uMove == 4) s.y = mix(s.y, min(s.y, s.x), smoothstep(0., .3, q) * (1. - smoothstep(.7, 1., q)));
    else if (uMove == 5) {
      float g = clamp((q - .4) / .6, 0., 1.);
      s.y = q < .4 ? mix(SA.y, .12, ease(q / .4)) : mix(.12, SB.y, 1. - (1. - g) * exp(-2.5 * g) * cos(11. * g));
    } else if (uMove == 7) { s.x *= 1. - .4 * w; s.y = mix(s.y, s.x, smoothstep(0., .6, w)); }
    return s;
  }
  // The beam: the next map stands uRun further on, and halfway is a lens that
  // every block goes through. along: how far it is; lens: 0 on a map, 1 in the lens.
  // On the table they go around its middle instead, to the seat of the next map.
  float along, lens;
  float off(vec2 p, float a) { p = rot(-a) * (p - uTable.xy); return atan(p.x, -p.y); }
  vec3 beam(float q) {
    if (uTable.z > 0.) {
      vec2 pa = seat(aA.xy, uSeats.x), pb = seat(aB.xy, uSeats.y); float e = ease(q), m = (uSeats.x + uSeats.y) * .5;
      float a = uSeats.x + off(pa, uSeats.x), b = uSeats.y + off(pb, uSeats.y), bend = 2. * m - (a + b) * .5;
      // Halfway all of them are at the same angle, close together.
      a = mix(mix(a, bend, e), mix(bend, b, e), e); along = e;
      lens = smoothstep(0., 1., 1. - abs(2. * e - 1.));
      float far = mix(mix(length(pa - uTable.xy), length(pb - uTable.xy), e), uTable.z * .97, .88 * lens);
      return vec3(uTable.xy + far * vec2(sin(a), -cos(a)), sizeAt(q).y * .5 + (lens * (9. + (aR.z - .5) * 12.) + uRun * sin(PI * e)) * uFlat);
    }
    vec2 n = vec2(-uDir.y, uDir.x); float a = dot(aA.xy, uDir), b = dot(aB.xy, uDir) + uRun, half_ = uRun * .5, m = dot(uMid, n);
    along = mix(a, b, ease(q));
    bool before = along < half_;
    lens = smoothstep(0., 1., before ? (along - a) / max(1., half_ - a) : (b - along) / max(1., b - half_));
    float side = m + (dot(before ? aA.xy : aB.xy, n) - m) * (1. - .87 * lens);
    return vec3(uDir * along + n * side, sizeAt(q).y * .5 + lens * (9. + (aR.z - .5) * 11.) * uFlat);
  }
  vec3 at(float q) {
    if (uMove == 7) return beam(q);
    float e = ease(q), w = sin(PI * e), up = 0.;
    vec2 v = mix(aA.xy, aB.xy, e);
    float z = mix(SA.y, SB.y, e) * .5;
    if (uMove == 1) {
      // Once around the middle of the map, pulled into a ring on the way.
      v = rot(-2. * PI * uDir.x * e) * v;
      v = mix(v, v / (length(v) + .01) * uRad * (.36 + .38 * aR.y), .8 * w);
      up = w * (8. + 22. * aR.z);
    } else if (uMove == 2) up = 26. * (1. - q) * (1. - q) * sin(5. * PI * q);
    else if (uMove == 3) {
      float g = clamp((q - .4) / .6, 0., 1.);
      z = sizeAt(q).y * .5;
      up = q < .4 ? 0. : g < .72 ? 75. * (1. - g * g / .5184) : 3. * sin(PI * (g - .72) / .28);
    } else if (uMove == 4) { z = sizeAt(q).y * .5; up = 14. * w; }
    else if (uMove == 5) z = sizeAt(q).y * .5;
    else if (uMove == 6) { vec2 o = v - uMid; v += normalize(o + (aR.xy - .5) * 6.) * uRad * (.15 + .75 * aR.y) * w; up = w * (4. + 34. * aR.z); }
    return vec3(v, z + up * uFlat);
  }
  void main() {
    float r = own(uT), e = ease(r), w = sin(PI * e), land = landed(aB.xy);
    vec2 high = vec2(mix(aHA.x * uFlat, aHA.y * uSlab + aHA.z * uHill, land), mix(aHB.x * uFlat, aHB.y * uSlab + aHB.z * uHill, land));
    SA = vec2(aA.z, high.x); SB = vec2(aB.z, high.y);
    vec3 size, c; mat3 o = mat3(1.);
    vDim = 0.; vGlow = 0.; vLand = land;
    // After the point in aM: which sides are a border between municipalities.
    vRim = uMove == 0 && !uHomes ? floor(fract(aM) * 16. + .5) : 0.; vEdge = uSoft ? e : 1.;
    if (uHomes) {
      // A home is a block of its own that stands on the ground (its height is
      // the ground's) and grows out of it as the land comes.
      size = vec3(mix(aA.z, aB.z, e) * uGrow * smoothstep(.25, 1., land)) * vec3(1., 1., 1.08);
      bool hot = abs(float(gl_InstanceID) - uHot) < .5, sel = abs(float(gl_InstanceID) - uSel) < .5;
      if (hot) { vGlow = .3 * uHotT; size *= 1. + .16 * uHotT; }
      if (sel) { vGlow = .3; size *= 1.3; } else vDim = uSel >= 0. ? .5 : uPale;
      c = vec3(mix(aA.xy, aB.xy, e), mix(high.x, high.y, e) + size.z * .5);
      // It goes on under the ground, so it never hangs in the air on a slope.
      c.z -= .25 * size.x; size.z += .5 * size.x;
    } else {
      vec2 s = sizeAt(r);
      size = vec3(s.x, s.x, s.y);
      c = at(r);
      // Pointed at: from afar the others fade, close by the neighbour gets darker.
      if (uHot >= 0.) vDim = abs(floor(aM) - uHot) < .5 ? -.16 * uHotT * land : uHotT * (1. - land);
      else vDim = uPale;
      if (uGrow < 1.) { float g = ease(clamp(uGrow * 1.5 - aR.x * .5, 0., 1.)); size *= g; c.z *= g; }
    }
    vec3 p = aP * size;
    if ((uMove == 1 || uMove == 6) && w > .001) o = turn(normalize(aR - .5 + vec3(.01, .02, .03)), w * 7. * (aR.y - .5));
    else if (uMove == 4) o = turn(axis(), 2. * PI * e);
    bool tabled = uTable.z > 0.;
    if (tabled) { mat2 t = rot((uMove == 7 ? mix(uSeats.x, uSeats.y, e) : uSeats.x) * (1. - uTable.w)); o = mat3(vec3(t[0], 0.), vec3(t[1], 0.), vec3(0., 0., 1.)) * o; if (uMove != 7) c.xy = seat(c.xy, uSeats.x); }
    vec3 off = o * p, q = c + off;
    // A streak behind blocks that move fast.
    if (uMove == 1 || uMove == 3 || uMove == 6) { vec3 go = c - at(own(uT - uDt)); q -= go * .5 * min(1., 7. / (length(go) + .001)) * step(dot(off, go), 0.); }
    vTail = 0.; float tint = uMove > 1 ? smoothstep(.35, .65, e) : e;
    if (uMove == 7) {
      // Long thin tails that fade away behind, and the picture goes along.
      vec3 go = c - beam(own(uT - uDt)); float l = length(go), back = step(dot(off, go), 0.) * smoothstep(.05, 1.2, l);
      c = beam(r);
      q = c + off * (1. - .75 * back) - go * back * min(4.5, 34. / (l + .001));
      vTail = back;
      tint = smoothstep(-.17, .17, (tabled ? along : along / uRun) - .5);
      vGlow = .2 * lens * lens * lens;
      if (!tabled) q.xy -= uDir * uRun * ease(clamp((uT - .06) / .74, 0., 1.));
    }
    vN = o * aN; vL = p; vS = size; vW = q;
    // The land's colour: lighter on slopes towards the light, darker on the others.
    vec3 la = aLA.rgb * (.5 + aLA.a), lb = aLB.rgb * (.5 + aLB.a);
    vC = mix(mix(aPA.rgb, la, land), mix(aPB.rgb, lb, land), tint);
    // A block without a size isn't there, and where smaller ones stand neither.
    bool gone = size.x <= 0. || size.z <= 0.;
    vec2 lo = aB.xy - aB.z * .49, hi = aB.xy + aB.z * .49;
    for (int i = 0; i < uHoleN; i++) if (all(greaterThan(hi, uHoles[i].xy)) && all(lessThan(lo, uHoles[i].zw))) gone = true;
    if (gone) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (uLightPass) { vec3 l = (q - uBox.xyz) * uSun / uBox.w; gl_Position = vec4(l.xy, clamp(-l.z / 1.75, -1., 1.), 1.); return; }
    vec3 v = (q - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth);
  }`;
  // uBox: the middle and the size of what the light sees.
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
  in vec3 vN, vC, vL, vS, vW; in float vTail; flat in float vDim, vGlow, vRim, vLand, vEdge; out vec4 o;
  uniform bool uLightPass, uHomes; uniform vec3 uLight, uPaper; uniform mat3 uCam;
  ${SHADE}
  void main() {
    if (uLightPass) { o = vec4(1.); return; }
    vec3 n = normalize(vN); float d = dot(n, uLight);
    // The top shows exactly the colour in the key; the sides are darker.
    float b = mix(.58, 1., clamp(max(d, dot(n, uCam[2]) * .7) / uLight.z, 0., 1.));
    // A thin edge around every block: light towards the light, dark away from it.
    vec3 h = vS * .5 - abs(vL), px = fwidth(vL) + 1e-6; vec3 side = step(abs(h), vS.x * vec3(1e-3)) * 9.;
    vec3 edge = (1. - smoothstep(vec3(0.), max(px * 1.1, vec3(.09 * vS.x)), h + side)) * clamp(.35 * vS.x / px, 0., 1.);
    b += .1 * max(edge.x * step(vL.x, 0.), edge.y * step(0., vL.y)) - .17 * max(edge.x * step(0., vL.x), edge.y * step(vL.y, 0.));
    // Close by, a square of land is itself drawn in smaller squares, so the map
    // stays as fine as it was from afar. A home stays one solid block: lines on
    // it would look like several homes.
    if (vLand > .5 && !uHomes) {
      float big = max(length(px.xy), px.z), l = log2(vS.x / (big * 7.)), n = exp2(floor(l));
      if (l > 0.) for (int i = 0; i < 2; i++) {
        float q = vS.x / n, on = i == 0 ? 1. : fract(l);
        vec3 f = abs(fract((vL + vS * .5) / q + .5) - .5) * q + step(abs(h), vS.x * vec3(1e-3)) * 9.;
        if (n > 1.) b -= .07 * on * (1. - smoothstep(0., 1., min(f.x, min(f.y, f.z)) / (big * 1.1)));
        n *= 2.;
      }
    }
    // Tall blocks look stacked.
    if (!uHomes && vS.z > 1.7 * vS.x && abs(n.z) < .5) { float g = fract((vL.z + vS.z * .5) / vS.x); b -= .12 * (1. - smoothstep(0., .16, g)) * clamp(.35 * vS.x / px.z, 0., 1.); }
    float s = d > 0. ? lit(vW + n * .0009 * uBox.w) : 1.;
    vec3 c = mix(vC, vec3(1.), vGlow) * b * mix(vec3(.66, .68, .76), vec3(1.), s);
    if (vRim > .5 && n.z > .5) {
      int rim = int(vRim + .5); vec2 far = vS.xy, wide = max(px.xy * .9, vec2(.05 * vS.x));
      if ((rim & 1) != 0) far.x = min(far.x, vS.x * .5 + vL.x);
      if ((rim & 2) != 0) far.x = min(far.x, vS.x * .5 - vL.x);
      if ((rim & 4) != 0) far.y = min(far.y, vS.y * .5 + vL.y);
      if ((rim & 8) != 0) far.y = min(far.y, vS.y * .5 - vL.y);
      vec2 line = 1. - smoothstep(wide, wide + px.xy, far);
      c = mix(c, uPaper, .9 * max(line.x, line.y) * (1. - vLand) * vEdge);
    }
    o = vec4(mix(c, uPaper, vDim + (1. - vDim) * .8 * vTail), 1.);
  }`;
  const FLOOR_VERTEX = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aP; uniform mat3 uCam; uniform vec3 uAt; uniform vec4 uLens; uniform float uFar, uDown, uSeat; out vec3 vW;
  ${TABLE.GLSL}
  void main() { vW = vec3(uTable.z > 0. ? seat(aP.xy, uSeat) : aP.xy, -uDown); vec3 v = (vW - uAt) * uCam; float depth = uLens.z - v.z;
    gl_Position = vec4(v.x * uLens.x, v.y * uLens.y, (depth * (uFar + uLens.w) - 2. * uFar * uLens.w) / (uFar - uLens.w), depth); }`;
  const FLOOR_FRAGMENT = `#version 300 es
  precision highp float; in vec3 vW; out vec4 o; uniform vec4 uInk; uniform bool uLine;
  ${SHADE}
  void main() { float a = uInk.a * (uLine ? 1. : 1. - lit(vW)); o = vec4(uInk.rgb * a, a); }`;

  // uCam and uSun hold right, up, back as columns; "p * matrix" gives p in them.
  function basis(yaw, tilt) {
    const [sy, cy, st, ct] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)];
    return [cy, sy, 0, -sy * ct, cy * ct, st, sy * st, -cy * st, ct];
  }
  const col = (m, i) => m.slice(i * 3, i * 3 + 3);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;

  // P: the world it draws. Denmark is one; js/housing-north.js has two more.
  function scene(canvas, hooks, P = DENMARK) {
    const { D, xy, layout, fine, closeUp, has, fetchLand } = P;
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

    let blocks, floor, tray = null, cubeBuf, floorVao, shadowMap, shadowFb;
    const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
    const attr = (i, n, stride, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, each); };
    function setup() {
      blocks = program(VERTEX, FRAGMENT);
      floor = program(FLOOR_VERTEX, FLOOR_FRAGMENT);
      if (P.table) tray = TABLE.maker(gl, program, SHADE);
      // One box: six faces of two triangles.
      const cube = [];
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
        const p = (u, v) => { const q = [0, 0, 0]; q[a] = s / 2; q[(a + 1) % 3] = u / 2; q[(a + 2) % 3] = v / 2; const n = [0, 0, 0]; n[a] = s; return [...q, ...n]; };
        const [k, l, m, n] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
        cube.push(...(s > 0 ? [k, l, m, k, m, n] : [k, m, l, k, n, m]).flat());
      }
      cubeBuf = buffer(new Float32Array(cube));
      diceBuf = buffer(dice);
      floorVao = gl.createVertexArray();
      gl.bindVertexArray(floorVao);
      const E = 1.2 * SUN, f = L.frame, thin = 0.14;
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

    /* ----- Layers of blocks ----- */

    // One block in one state, 8 numbers: x, y, width, height of the number,
    // height of the land, how high the ground lies there (hill()), and the two
    // colours, packed; the land's with its shade instead of see-through. A home:
    // x, y, width, the ground's three heights, its colour twice.
    const S8 = 8;
    const room = (n) => { const f = new Float32Array(n * S8); f.u = new Uint32Array(f.buffer); return f; };
    const copy = (a) => { const f = new Float32Array(a.buffer.slice(0)); f.u = new Uint32Array(f.buffer); return f; };
    const pack = (c) => (Math.round(c[0] * 255) | (Math.round(c[1] * 255) << 8) | (Math.round(c[2] * 255) << 16) | (255 << 24)) >>> 0;
    // A packed colour with a shade: 0.5 = as it is, to 1 lighter, to 0 darker.
    const shaded = (c, a = 0.5) => ((c & 0xffffff) | (Math.round(a * 255) << 24)) >>> 0;
    // The same "random" numbers every time, so a map always builds the same way.
    // All layers share the dice; what differs is only which block is whose.
    const dice = new Float32Array(3 * 240000);
    for (let i = 0, r = 7; i < dice.length; i++) dice[i] = (r = (r * 16807) % 2147483647) / 2147483647;
    let diceBuf = null;
    // A layer of n blocks. group(i): the number its block is picked out by.
    function layer(n, group, more) {
      const l = { n, t: 1, dt: 0, a: null, b: room(n), move: 0, dir: [1, 0], mid: [0, 0], rad: 1e6, run: 0, grow: 1, hot: () => hot, ...more };
      l.a = l.b;
      const each = new Float32Array(n);
      for (let i = 0; i < n; i++) each[i] = group(i);
      l.make = () => {
        l.vao = gl.createVertexArray();
        gl.bindVertexArray(l.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
        attr(0, 3, 6, 0, 0);
        attr(1, 3, 6, 3, 0);
        l.bufs = [l.a, l.b].map((data, j) => {
          const b = buffer(data, gl.DYNAMIC_DRAW), i = [2, 6][j];
          attr(i, 3, S8, 0, 1);
          attr(i + 1, 3, S8, 3, 1);
          [6, 7].forEach((at, k) => { gl.enableVertexAttribArray(i + 2 + k); gl.vertexAttribPointer(i + 2 + k, 4, gl.UNSIGNED_BYTE, true, S8 * 4, at * 4); gl.vertexAttribDivisor(i + 2 + k, 1); });
          return b;
        });
        l.each = buffer(each);
        attr(11, 1, 1, 0, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, diceBuf);
        attr(10, 3, 3, 0, 1);
        gl.bindVertexArray(null);
      };
      l.v = 0; // counts its changes
      l.set = (which, data) => { l[which] = data; if (which === "a") l.under = null; else l.v++; gl.bindBuffer(gl.ARRAY_BUFFER, l.bufs[which === "a" ? 0 : 1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); stale = true; };
      l.drop = () => { gl.deleteVertexArray(l.vao); [...l.bufs, l.each].forEach((b) => gl.deleteBuffer(b)); };
      l.make();
      return l;
    }

    const colour = (name) => rgb(list(name)[0]);
    const sun = basis(Math.atan2(LIGHT[0], -LIGHT[1]), Math.acos(LIGHT[2]));
    let stale = true; // the shadows have to be drawn again

    /* ----- What the blocks look like ----- */

    let stat = null; // the number on show on the map of Denmark
    let here = null; // the municipality you are in: closeUp(), its homes
    let around = []; // the places next to it, whose homes show as well
    let gone = []; // homes of the one before, on their way out
    let big = null; // the blocks of 2.5 km, all of Denmark
    let specks = null; // far away in the corner, the same: speckle()
    let stack = []; // the pieces of the map in smaller blocks, ever finer: cut()

    // One block of the big map: [height, colour].
    function look(q) {
      if (P.ice && q.b[COL.price] === P.ice) return [1, groundColours().ice]; // nobody lives there
      const v = P.valueOf(stat, q.b);
      return [v == null ? 1 : 1 + TALL * clamp(stat.tall(v), 0, 1), v == null ? colour("--hb-none") : ramp()[classOf(stat, v)]];
    }
    let ramps = {}, epoch = 1;
    const ramp = () => ramps[stat.id] || (ramps[stat.id] = list("--hb-" + (stat.ramp || stat.id)).map(rgb));
    // The same for the small blocks, remembered: many pieces show the same ones.
    const one = [0, 0, 0, 0, 0], known = [];
    function lookAt(level, v, m) {
      const l = fine[level], k = (known[level] = known[level] || { when: new Uint32Array(l.price.length), h: new Float32Array(l.price.length), c: new Uint32Array(l.price.length) });
      if (k.when[v] !== epoch) {
        (one[COL.m] = m), (one[COL.price] = l.price[v]);
        const [h, c] = look({ b: one });
        (k.when[v] = epoch), (k.h[v] = h), (k.c[v] = pack(c));
      }
      return k;
    }
    // The land's colours: the area you are in, and the rest mixed with paper.
    let grounds = null;
    function groundColours() {
      if (grounds) return grounds;
      const paper = colour("--hb-paper"), own = LAND.map((n) => (n ? colour("--hb-land-" + n) : [0, 0, 0]));
      return (grounds = { ice: own[9], own: own.map(pack), rest: own.map((c) => pack(c.map((x, i) => mix(x, paper[i], PALE)))) });
    }
    const PALE = 0.55;
    const self = () => (here ? D().munis.findIndex((m) => m.code === here.code.split("-")[0]) : -1);

    // All of Denmark in big blocks. Its land is only field: by then there are smaller ones.
    function denmark() {
      const out = room(N), c = groundColours(), me = self();
      L.cells.forEach((q, i) => {
        const [h, p] = look(q), o = i * S8;
        (out[o] = q.x), (out[o + 1] = q.y), (out[o + 2] = 1), (out[o + 3] = h), (out[o + 4] = RISE[q.t || 1]), (out[o + 5] = hill(q.x, q.y, 0));
        out.u[o + 6] = pack(p);
        out.u[o + 7] = shaded((me < 0 || (q.b[COL.m] === me && !here.district) ? c.own : c.rest)[q.t || 1]);
      });
      return out;
    }

    // The worlds in the corner, from afar: a few tiny blocks each, as high as
    // they are when you come near (flat() has made Denmark's lower by then).
    function speckle() {
      const list = specks.of.flatMap((w) => w.speck.map((q) => [w, q])), out = room(list.length), land = groundColours(), ice = pack(land.ice);
      list.forEach(([w, q], i) => {
        const o = i * S8, v = q.b[COL.price] === w.ice ? 0 : w.valueOf(stat, q.b), h = 0.084 * (v ? 1 + TALL * clamp(stat.tall(v), 0, 1) : 1);
        (out[o] = q.x), (out[o + 1] = q.y), (out[o + 2] = w.hidden ? 0 : q.size), (out[o + 3] = h), (out[o + 4] = 0.3);
        out.u[o + 6] = q.b[COL.price] === w.ice ? ice : pack(v == null ? colour("--hb-none") : ramp()[classOf(stat, v)]);
        out.u[o + 7] = shaded(q.b[COL.price] === w.ice ? ice : land.own[w.base]);
      });
      return out;
    }
    function sight(worlds) {
      const n = worlds.reduce((t, w) => t + w.speck.length, 0);
      specks = layer(n, () => 999, { of: worlds });
      if (stat) specks.set("b", speckle());
      specks.a = specks.b;
      redraw();
    }

    /* ----- The round table ----- */

    // The number on show ("at") stands in front, in the blocks above: big and
    // stack. The others are layers of their own, blank (a: a flat pale
    // print on the slide) or full (b). turn: where the table stands, as the
    // number in front of you; between two of them while it turns.
    const table = { at: 0, turn: 0, go: null, ring: null, hot: -1, hotT: 0, all: null };
    const numberOf = (s) => STATS.findIndex((x) => x.id === s.id);
    const round = (i, n = STATS.length) => ((i % n) + n) % n;
    const angleOf = (i) => TABLE.wrap((i - table.turn) * TABLE.STEP);
    function seated(s) { // all of Denmark by another number, and its blank slide
      const now = stat;
      stat = s;
      const full = denmark(), blank = copy(full), none = pack(colour("--hb-none").map((v, i) => mix(v, colour("--hb-paper")[i], 0.45)));
      stat = now;
      for (let o = 0; o < full.length; o += S8) (blank[o + 2] = 0.94), (blank[o + 3] = 0.3), (blank.u[o + 6] = none);
      return [blank, full];
    }
    function seats() {
      if (!P.table || table.ring) return;
      table.ring = STATS.map((s) => {
        const l = layer(N, () => 999, { slide: true }), [blank, full] = seated(s);
        l.set("b", full);
        l.a = copy(blank);
        l.set("a", blank);
        return l;
      });
    }
    // 0: one map fills the picture, 1: all of them are in it. And how much there is
    // to see of the table then, and how far the maps have turned to face you.
    const outward = (d) => (table.all ? clamp(Math.log(d / whole) / Math.log(table.all.d / whole), 0, 1) : 0);
    const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const shows = (s) => smooth(0.01, 0.3, s), faces = (s) => smooth(0.5, 0.95, s);
    // The way out: straight away from the map in front to all of the table.
    function way(d) {
      const t = clamp((d - whole) / (table.all.d - whole), 0, 1);
      return { x: mix(mid.x, table.all.x, t), y: mix(mid.y, table.all.y, t), z: 0, d, tilt: mix(HOME.tilt, table.all.tilt, smooth(0, 1, outward(d))) };
    }
    // While the table turns the camera steps back, so you see it turn: one swing
    // out and home, furthest away when the blocks are halfway. It hangs on a
    // soft spring, so it never stops or starts at once. Picking again on the
    // way just keeps it out there.
    const BACK = 0.43, back = { x: 0, v: 0 };
    function spring(dt) {
      const go = table.go, to = !go ? 0 : table.next || (go.on && big.t < 0.5) ? 1 : Math.sin(Math.PI * big.t) ** 2, K = 0.011; // per ms
      if (!to && back.x < 0.001 && Math.abs(back.v) < 1e-6) return (back.x = back.v = 0);
      for (let i = 0; i < 5; i++) (back.v += ((to - back.x) * K * K - 2 * K * back.v) * (dt / 5)), (back.x += back.v * (dt / 5));
    }
    function aside(c) {
      const d = whole * (table.all ? table.all.d / whole : 1) ** BACK, w = clamp(back.x, 0, 1);
      if (!w || c.d >= d) return c;
      const to = way(d);
      return { ...c, x: mix(c.x, to.x, w), y: mix(c.y, to.y, w), z: mix(c.z, 0, w), d: c.d * (d / c.d) ** w, tilt: mix(c.tilt, Math.max(c.tilt, to.tilt), w) };
    }
    // Is any of this slide in the picture (with room for its tall blocks)?
    function inPicture(i, c, w, h, face) {
      const [x0, y0, x1, y1] = TABLE.SLIDE, a = angleOf(i), ps = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map((p) => project([...TABLE.seat(p, a, face), 0], c, w, h));
      const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
      return Math.max(...xs) > -0.05 * w && Math.min(...xs) < 1.05 * w && Math.max(...ys) > -0.05 * h && Math.min(...ys) < 1.25 * h;
    }
    // Which number stands at this point of the picture; -1: none, or the table isn't there.
    function seatAt(px, py) {
      const s = outward(cam.d), g = ground(px, py), [x0, y0, x1, y1] = TABLE.SLIDE;
      if (s < 0.25) return -1;
      return STATS.findIndex((_, i) => { const [x, y] = TABLE.unseat(g, angleOf(i), faces(s)); return x > x0 && x < x1 && y > y0 && y < y1; });
    }

    /* ----- Denmark in ever smaller blocks ----- */

    // Zoomed in, the blocks in the picture split into four, and those again, so
    // they stay as small on the screen as they are from afar: level 1 = 1.25 km
    // … 3 = 312 m (from the numbers' own files), 4 = 156 m … 11 = 1.2 m (the
    // number of the 312 m around them; land, streets and buildings from
    // js/housing-streets-worker.js). Each piece is a rectangle; the coarser
    // ones stay under it, so zooming out only has to let go of the finest.
    const TOP = P.top, SPLIT = 0.62; // closer than this part of the whole distance: level 1; half of it: 2 …
    const levelAtD = (d) => { const n = (SPLIT * whole) / d; return n <= 1 ? 0 : Math.min(TOP, Math.floor(Math.log2(n)) + 1); };
    const within = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
    const holds = (a, b) => a[0] <= b[0] + 1e-6 && a[1] <= b[1] + 1e-6 && a[2] >= b[2] - 1e-6 && a[3] >= b[3] - 1e-6;
    const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const spotIn = (p, x, y) => p.index[Math.min(p.h - 1, Math.floor((p.rect[3] - y) / p.size)) * p.w + Math.min(p.w - 1, Math.floor((x - p.rect[0]) / p.size))];
    const ORIGIN = [L.cells[0].x - 0.5, L.cells[0].y - 0.5];
    // The ground in the picture and some around it, on whole blocks of a grid.
    function region(c, more, grid) {
      const ps = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => ground(...p, c)), reach = c.d * 1.15;
      const side = (i, sign) => {
        const mid = i ? c.y : c.x, v = clamp(Math[sign > 0 ? "max" : "min"](...ps.map((p) => p[i])), mid - reach, mid + reach) + sign * more * c.d;
        const at = clamp(v, EDGE[i] - 6, EDGE[i + 2] + 6);
        return ORIGIN[i] + Math[sign > 0 ? "ceil" : "floor"]((at - ORIGIN[i]) / grid - sign * 1e-6) * grid;
      };
      return [side(0, -1), side(1, -1), side(0, 1), side(1, 1)];
    }

    // The piece of level `level` on this rectangle. tile: what the worker
    // painted there, or null: then the land (streets and buildings too) comes
    // from the pieces that are painted already, so nothing goes away meanwhile.
    const near3 = new Map(); // for coasts: the nearest small block to one that isn't there
    function cut(level, rect, tile) {
      const size = 1 / 2 ** level, w = Math.round((rect[2] - rect[0]) / size), h = Math.round((rect[3] - rect[1]) / size), n0 = w * h;
      const kl = Math.min(level, 3) - 1, l = fine[kl], deep = level > 3;
      const index = new Int32Array(n0).fill(-1), cell = new Int32Array(n0), V = new Int32Array(n0), M = new Int16Array(n0), T = new Uint8Array(n0), rise = new Uint8Array(n0), own = new Uint8Array(n0).fill(2);
      const cols = [false, true].map((isle) => Int32Array.from({ length: w }, (_, c) => Math.floor(L.column(rect[0] + (c + 0.5) * size, isle) * l.k)));
      const boxed = Uint8Array.from({ length: w }, (_, c) => +L.boxed(rect[0] + (c + 0.5) * size, null));
      const below = stack.filter((p) => p.rect[0] < rect[2] && p.rect[2] > rect[0] && p.rect[1] < rect[3] && p.rect[3] > rect[1]).reverse();
      const block = (a, b, isle) => { // its place in the numbers' file, or -1
        if (a < 0 || b < 0 || a >= l.W || b >= l.H) return -1;
        const i = b * l.W + a, o = l.own[i];
        return o && (o - 1 === L.isle) === isle ? i : -1;
      };
      const coast = (a, b, isle) => {
        const key = b * l.W + a;
        if (near3.has(key)) return near3.get(key);
        let best = -1, bd = 9;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = i * i + j * j < bd ? block(a + i, b + j, isle) : -1; if (q >= 0) (best = q), (bd = i * i + j * j); }
        near3.set(key, best);
        return best;
      };
      const land = here && here.rect, inTile = tile && tile.isle, painted = below.filter((p) => p.tile || p.area), meters = size * D().cell * 1000;
      const area = tile ? tile.own && tile.area : here && here.code;
      let n = 0;
      // The nearest rows first, so the graphics card can skip what they hide.
      for (let r = h - 1; r >= 0; r--) {
        let i = r * w;
        const y = rect[3] - (r + 0.5) * size, rowBox = L.boxed(null, y), rows = [false, true].map((isle) => Math.floor(L.row(y, isle) * l.k));
        for (let c = 0; c < w; c++, i++) {
          const isle = !!boxed[c] && rowBox, a = cols[+isle][c], b = rows[+isle], x = rect[0] + (c + 0.5) * size;
          const known = tile && isle === inTile;
          let q = block(a, b, isle), t = known ? tile.land[i] : 0, sure = known, old = null, oj = -1;
          if (!known && painted.length && (old = painted.find((p) => p.isle === isle && within(p.rect, x, y)))) {
            oj = spotIn(old, x, y);
            t = oj < 0 || old.V[oj] < 0 ? 0 : tame(old.T[oj], meters);
            sure = old.level > 3;
          }
          if (deep && sure) { if (!t) q = -1; else if (q < 0) q = coast(a, b, isle); }
          if (q < 0) {
            // Nothing here; a block that was here has to shrink away.
            const p = below.find((p) => within(p.rect, x, y)), was = p ? spotIn(p, x, y) >= 0 && p.V[spotIn(p, x, y)] >= 0 : L.find(x, y) >= 0;
            if (!was) continue;
            V[n] = -1;
          } else {
            V[n] = l.at[q];
            M[n] = l.own[q] - 1;
            if (known) (rise[n] = tile.rise[i]), tile.own && (own[n] = tile.own[i]);
            else if (oj >= 0) (rise[n] = old.rise[oj]), old.area === area && (own[n] = old.own[oj]);
            if (!t) {
              if (land && within(land, x, y)) { const j = here.find(x, y); t = j < 0 ? 0 : here.cells[j].land; }
              if (!t) { const p = below.find((p) => within(p.rect, x, y)), j = p ? spotIn(p, x, y) : -1; t = j < 0 ? 0 : p.T[j]; }
            }
            T[n] = t || P.base;
          }
          cell[n] = i;
          index[i] = n++;
        }
      }
      // From 625 m: the sides where the neighbour is another municipality's: left, right, below, above.
      let rim = null;
      if (level > 1) {
        rim = new Uint8Array(n);
        for (let j = 0; j < n; j++) {
          if (V[j] < 0) continue;
          const i = cell[j], c = i % w, m = M[j], other = (k) => { const o = index[k]; return o >= 0 && V[o] >= 0 && M[o] !== m; };
          rim[j] = (c > 0 && other(i - 1) ? 1 : 0) | (c < w - 1 && other(i + 1) ? 2 : 0) | (i + w < n0 && other(i + w) ? 4 : 0) | (i >= w && other(i - w) ? 8 : 0);
        }
      }
      return { level, size, rect, w, h, n, index, cell: cell.slice(0, n), V: V.slice(0, n), M: M.slice(0, n), T: T.slice(0, n), rise: rise.slice(0, n), own: own.slice(0, n), area, isle: tile ? inTile : isleAt(rect), signs: tile || (below.find((p) => p.level === level) || {}).signs, rim, kl, tile, knew: painted.length ? painted[0].level : 0 };
    }
    // Land from smaller blocks on bigger ones: what is too narrow for them is town.
    const tame = (t, meters) => ((t === 8 && meters >= 16) || (t === 7 && meters > 40) ? 3 : t);
    // Is this block in the area you are in?
    function owner(p) {
      if (!here) return () => true;
      if (p.area === here.code) {
        const rest = p.tile && p.tile.own ? null : loosely(p);
        return (j) => (p.own[j] < 2 ? p.own[j] === 1 : !rest || rest(j));
      }
      return loosely(p);
    }
    function loosely(p) { // from the squares of the area itself, or the numbers' file
      if (here.district) return (j) => { const i = p.cell[j], q = here.cells[here.find(p.rect[0] + ((i % p.w) + 0.5) * p.size, p.rect[3] - (Math.floor(i / p.w) + 0.5) * p.size)]; return !!q && q.own === 1; };
      const me = self();
      return (j) => p.M[j] === me;
    }
    // The same place always throws the same number, 0 to 1: a wood looks the same after a drag.
    const chance = (x, y) => { let k = Math.imul(x, 374761393) + Math.imul(y, 668265263); k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
    function looks(p) {
      const { n, w, rect, size, cell, V, M, T } = p, out = room(n), u = out.u, z = slopes(p), cs = groundColours(), mine = owner(p), tall = 1.3 / (D().cell * 1000) / (0.9 * size), right = Math.round((rect[0] - ORIGIN[0]) / size), up = Math.round((rect[3] - ORIGIN[1]) / size);
      for (let j = 0, o = 0; j < n; j++, o += S8) {
        const i = cell[j];
        out[o] = rect[0] + ((i % w) + 0.5) * size;
        out[o + 1] = rect[3] - (Math.floor(i / w) + 0.5) * size;
        if (V[j] < 0) { u[o + 6] = u[o + 7] = 0x80808080; continue; }
        const k = lookAt(p.kl, V[j], M[j]), t = T[j], own = mine(j);
        out[o + 2] = size;
        out[o + 3] = k.h[V[j]];
        // Trees aren't all as tall; a building is about as high as it is.
        out[o + 4] = (own ? 1 : 0.8) * (RISE[t] + (t === 4 ? 0.5 * (chance(right + (i % w), up - Math.floor(i / w)) - 0.5) : t === 8 ? Math.max(0.5, p.rise[j] * tall) : 0));
        out[o + 5] = z ? z.high[i] : 0;
        u[o + 6] = k.c[V[j]];
        u[o + 7] = shaded((own ? cs.own : cs.rest)[t], z && t !== 5 ? z.shade(i) : 0.5);
      }
      return out;
    }
    /* ----- Hills ----- */

    // How high the ground lies (js/data/housing-hills.bin, made by
    // tools/build-housing-hills.py), in blocks of 2.5 km: smooth in between its
    // squares of 156 m. level: of the blocks that ask, so big ones get the
    // middle of all that is under them.
    let hills = null; // [the squares of 156 m, twice as wide, … a whole block]
    let grown = 0; // the hills come up when their file is there, 0 to 1
    const FULL = P.hills.level, HILL = P.hills.step / (P.D().cell * 1000); // one step in the file
    function hill(x, y, level = FULL) {
      if (!hills) return 0;
      const isle = L.boxed(x, null) && L.boxed(null, y), m = hills[Math.max(0, FULL - level)], c = L.column(x, isle) * m.k, r = L.row(y, isle) * m.k;
      const i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j;
      const a = [(1 - u) ** 2 / 2, 0.75 - (u - 0.5) ** 2, u * u / 2], b = [(1 - v) ** 2 / 2, 0.75 - (v - 0.5) ** 2, v * v / 2];
      let t = 0;
      for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) t += a[p] * b[q] * (m.at[(j + q - 1) * m.W + i + p - 1] || 0);
      return t * HILL;
    }
    // The heights of a piece's blocks, and how much light falls on each: a
    // slope towards the light is lighter, as on a printed map with hills.
    function slopes(p) {
      if (!hills) return null;
      if (p.high) return p.high;
      const { w, h, size, rect, level } = p, high = new Float32Array(w * h), m = hills[Math.max(0, FULL - level)];
      const weigh = (t) => { const i = Math.floor(t), u = t - i; return [i - 1, (1 - u) ** 2 / 2, 0.75 - (u - 0.5) ** 2, (u * u) / 2]; };
      const cols = [false, true].map((isle) => Array.from({ length: w }, (_, c) => weigh(L.column(rect[0] + (c + 0.5) * size, isle) * m.k)));
      const boxed = Array.from({ length: w }, (_, c) => L.boxed(rect[0] + (c + 0.5) * size, null));
      let lo = Infinity, hi = 0;
      for (let r = 0, i = 0; r < h; r++) {
        const y = rect[3] - (r + 0.5) * size, box = L.boxed(null, y), rows = [false, true].map((isle) => weigh(L.row(y, isle) * m.k));
        for (let c = 0; c < w; c++, i++) {
          const k = +(box && boxed[c]), a = cols[k][c], b = rows[k];
          let t = 0;
          for (let q = 0; q < 3; q++) { const o = (b[0] + q) * m.W + a[0]; t += b[q + 1] * (a[1] * (m.at[o] || 0) + a[2] * (m.at[o + 1] || 0) + a[3] * (m.at[o + 2] || 0)); }
          high[i] = t *= HILL;
          if (t < lo) lo = t;
          if (t > hi) hi = t;
        }
      }
      // As steep as it looks from where you see blocks of this size.
      const k = steepAt((SPLIT * whole) / 2 ** (level - 0.5)) / (2 * size);
      const shade = (i) => {
        const c = i % w, r = (i - c) / w, dx = (high[c < w - 1 ? i + 1 : i] - high[c ? i - 1 : i]) * k, dy = (high[r ? i - w : i] - high[r < h - 1 ? i + w : i]) * k;
        const lit = (LIGHT[2] - dx * LIGHT[0] - dy * LIGHT[1]) / Math.sqrt(1 + dx * dx + dy * dy) / LIGHT[2] - 1;
        return clamp(0.5 + 0.55 * lit, 0.12, 0.85);
      };
      return (p.high = { high, shade, lo, hi });
    }
    // How much higher than they are the hills are drawn: Denmark is so flat that
    // you wouldn't see them from afar; a few streets are nearly true to scale.
    const steepAt = (d) => clamp(P.steep * Math.pow(d / (0.016 * whole), 0.55), 1.3, P.steep);
    const steep = (d = cam.d) => steepAt(d) * grown;
    // How high the hill on a place stands in the picture at this moment.
    const standing = (x, y, d = cam.d) => (grown && blend > 0 ? hill(x, y) * steep(d) * landed(x, y) : 0);
    let hilly = null, tries = 3;
    function fetchHills() {
      if (hilly) return;
      const W = D().cols * 2 ** FULL, H = D().rows * 2 ** FULL;
      hilly = { W, H };
      if (!post({ hills: new URL(P.hills.file, document.baseURI).href, w: W, h: H })) hilly.no = true;
    }
    function gotHills(at) {
      if (!at) return void (--tries && setTimeout(() => (hilly = null), 20000)); // the land stays flat; try again later
      const list = [{ k: 2 ** FULL, W: hilly.W, H: hilly.H, at }];
      while (list.at(-1).k > 1) {
        const a = list.at(-1), W = a.W / 2, H = a.H / 2, to = new Float32Array(W * H);
        for (let r = 0, i = 0; r < H; r++) for (let c = 0; c < W; c++, i++) { const o = 2 * r * a.W + 2 * c; to[i] = (a.at[o] + a.at[o + 1] + a.at[o + a.W] + a.at[o + a.W + 1]) / 4; }
        list.push({ k: a.k / 2, W, H, at: to });
      }
      hills = list;
      if (stat) restyle(0, true);
      if (blend > 0) tween("hills", 900, (t) => { grown = ease(t); stale = true; }, () => settle(200));
      else grown = 1;
    }

    // The blocks of a piece looking like what is there without it (or before it).
    function asUnder(p, b, others) {
      const out = copy(b), u = out.u;
      for (let o = 0; o < out.length; o += S8) {
        const x = out[o], y = out[o + 1];
        let from = big.b, i = -1, k = 0;
        for (; k < others.length && !within(others[k].rect, x, y); k++);
        if (k < others.length) (from = others[k].layer.b), (i = spotIn(others[k], x, y));
        else i = L.find(x, y);
        out[o + 2] = p.size;
        if (i < 0 || !from[i * S8 + 2]) { out[o + 3] = out[o + 4] = 0; out[o + 5] = b[o + 5]; continue; }
        const f = i * S8;
        (out[o + 3] = from[f + 3]), (out[o + 4] = from[f + 4]), (out[o + 5] = from[f + 5]), (u[o + 6] = from.u[f + 6]), (u[o + 7] = from.u[f + 7]);
      }
      return out;
    }
    const finest = () => stack[stack.length - 1] || null;
    // A new piece takes its place; the finest one grows out of what was there.
    // It is made in a few steps, one per frame, so no frame has to wait for all of it.
    let making = null;
    function lift(level, rect, tile, ms) {
      making = steps(level, rect, tile, ms);
      making.tile = tile;
      if (Dash.motion.reduced()) while (making) onward();
      redraw();
    }
    function onward() {
      if (making && making.next().done) making = null;
      redraw();
    }
    function forget() { // something changed: start over
      if (making && making.tile) ASK.got = making.tile;
      making = null;
    }
    function* steps(level, rect, tile, ms) {
      const p = cut(level, rect, tile);
      yield;
      const b = looks(p);
      yield;
      const others = stack.slice().reverse(), at = stack.findIndex((q) => q.level >= level), same = at >= 0 && stack[at].level === level, top = at < 0 || (same && at === stack.length - 1);
      p.layer = layer(p.n, (j) => p.M[j] + (p.rim ? p.rim[j] / 16 : 0), { soft: level === 2 }); // the borders come with level 2
      p.layer.set("b", b);
      yield;
      if (top && ms && !Dash.motion.reduced()) {
        p.layer.set("a", asUnder(p, b, others));
        p.layer.t = 0;
      }
      if (same) {
        stop("split" + stack[at].id);
        stack[at].layer.drop();
        stack[at] = p;
      } else stack.splice(at < 0 ? stack.length : at, 0, p);
      p.id = ++count;
      if (p.layer.t < 1) run(p.layer, "split" + p.id, ms, 1);
      stale = true;
      if (top) settle(ms);
    }
    let count = 0;
    // What a piece shrinks to when you zoom out is worked out while nothing
    // moves: false when there is nothing left to do.
    const below = (p) => stack.filter((q) => q.level < p.level).map((q) => q.id + ":" + q.layer.v).join() + "|" + big.v + "|" + p.layer.v;
    function prepare() {
      for (const p of stack.slice(-4).reverse()) {
        const l = p.layer, key = below(p);
        if (l.t < 1 || l.move || p.leaving || l.under === key) continue;
        l.set("a", asUnder(p, l.b, stack.filter((q) => q.level < p.level).reverse()));
        l.under = key;
        return true;
      }
      return false;
    }
    function sink(ms) { // the finest blocks grow together again
      const p = finest(), l = p.layer;
      if (p.leaving) return;
      p.leaving = true;
      const done = () => { stack = stack.filter((q) => q !== p); l.drop(); stale = true; settle(200); redraw(); };
      if (!ms || Dash.motion.reduced()) return done();
      if (l.t === 1 && l.under !== below(p)) l.set("a", asUnder(p, l.b, stack.filter((q) => q !== p).reverse()));
      run(l, "split" + p.id, ms, 0, done);
    }

    // The worker paints one piece at a time: what it is on, what it brought.
    const ASK = { id: 0, wait: null, got: null, later: 0 };
    let helper = null;
    const samePlace = (a, b) => !!a && !!b && a.level === b.level && holds(a.rect, b.rect) && holds(b.rect, a.rect);
    function post(message) {
      if (!helper) {
        try { helper = new Worker("js/housing-streets-worker.js?v=" + STREETS_V); } catch (e) { ASK.later = Infinity; return false; }
        helper.onmessage = (e) => {
          if ("hills" in e.data) return gotHills(e.data.hills);
          const q = ASK.wait;
          if (!q || e.data.id !== q.id) return;
          ASK.wait = null;
          if (e.data.error) (ASK.later = performance.now() + 5000), setTimeout(redraw, 5100);
          else ASK.got = Object.assign(q, e.data);
          redraw();
        };
        helper.onerror = () => { ASK.wait = null; ASK.later = Infinity; };
      }
      helper.postMessage(message);
      return true;
    }
    const zoomFor = (meters) => (meters < 16 ? 14 : meters < 45 ? 13 : meters < 90 ? 12 : meters < 200 ? 11 : meters < 400 ? 10 : meters < 800 ? 9 : meters < 1600 ? 8 : 7);
    const isleAt = (rect) => { const x = (rect[0] + rect[2]) / 2, y = (rect[1] + rect[3]) / 2; return L.boxed(x, null) && L.boxed(null, y); };
    function order(level, rect) {
      const size = 1 / 2 ** level, q = D().cell * 1000, meters = size * q, isle = isleAt(rect), [x, y] = L.spot(P.lon0, 56, isle ? "bornholm" : ""), [u, v] = xy(P.lon0, 56);
      return { z: zoomFor(meters), rect, w: Math.round((rect[2] - rect[0]) / size), h: Math.round((rect[3] - rect[1]) / size), size, meters, ax: x - u / q, ay: y - v / q, isle, lon0: P.lon0, cell: q, base: P.base };
    }
    const told = new Set();
    function ask(level, rect) {
      if (performance.now() < ASK.later) return;
      const o = order(level, rect), area = here ? here.code : null;
      if (area && P.id === "dk" && !told.has(area)) {
        const top = area.split("-")[0];
        o.outline = hooks.outline(area).map((ring) => Float64Array.from(ring.flatMap((p) => L.spot(p[0], p[1], top))));
        told.add(area);
      }
      const wait = { id: ++ASK.id, level, rect, area, isle: o.isle, w: o.w, h: o.h, since: performance.now() };
      if (post({ id: ASK.id, area, ...o })) ASK.wait = wait;
    }
    // Fetches what the next step in will need, so it is there in time.
    function warm(c) {
      const level = levelAtD(c.d);
      if (level < 3 || performance.now() < ASK.later) return;
      const rect = region(c, 0.1, 1 / 2 ** Math.max(0, level - 4)), key = level + "|" + rect.map((x) => x.toFixed(4)).join();
      if (key !== warm.key) (warm.key = key), post({ warm: true, ...order(level, rect) });
    }

    // How many blocks a piece may have. It reaches a little further than the
    // picture, and (while you drag) further still where you are going: lead.
    const MOST = 150000;
    function rectFor(level, c, lead) {
      const grid = 1 / 2 ** Math.max(0, level - 4), many = (r) => (r[2] - r[0]) * (r[3] - r[1]) * 4 ** level;
      let rect = null;
      for (const more of [0.13, 0.07, 0.02]) {
        rect = region(c, more, grid);
        if (lead) { const b = region(lead, more, grid); rect = [Math.min(rect[0], b[0]), Math.min(rect[1], b[1]), Math.max(rect[2], b[2]), Math.max(rect[3], b[3])]; }
        if (many(rect) <= MOST) return rect;
      }
      return many(rect) > MOST * 1.5 ? (lead ? rectFor(level, c) : null) : rect;
    }
    // Every frame: are the blocks the right size, and do they fill the picture?
    function detail() {
      if (!stat || tweens.some((w) => w.id === "fly")) return;
      if (making) return onward();
      const near = cam.d / whole;
      if (near < 0.93 && !P.fetched(0)) P.fetchFine(0).then(redraw);
      if (!NEAREST && (near < 0.6 || flying())) fetchHills();
      if (near < 0.4 && !P.fetched(1)) P.fetchFine(1).then(redraw);
      const top = finest(), now = top ? top.level : 0;
      if (top && top.leaving) return;
      if (lonely()) return; // only sea here
      // On a flight in, or on the way out, a little ahead.
      const ahead = soon();
      let want = Math.min(levelAtD(ahead), fine[2] && fine[0] ? TOP : fine[0] ? 2 : 0);
      if (want === now - 1 && levelAtD(ahead / 1.12) === now) want = now; // not back and forth
      if (want < now) return coarser(want, now, ahead);
      if (!want) return;
      const half = top && top.layer.t < 0.6, view = region(cam, 0.01, 0.001), w = ASK.wait;
      if (want === now && holds(top.rect, view)) {
        // Right size, right place. The land it still has to get, or the same for the area you came into.
        const got = ASK.got, bare = want > 2 && !(top.tile && (!here || top.tile.area === here.code));
        const to = leading(), edge = !holds(top.rect, region(to, 0.02, 0.001)); // soon at its edge
        if (got && got.level === want && holds(got.rect, view) && (samePlace(got, top) || bare || edge)) {
          if (half) return;
          ASK.got = null;
          return lift(want, got.rect, got, 260);
        }
        const coming = w && w.level === want && holds(w.rect, view);
        if (edge && !coming) {
          const rect = rectFor(want, cam, to);
          if (rect && !holds(top.rect, rect)) return want > 2 ? ask(want, rect) : lift(want, rect, null, 160);
        }
        if (bare && !coming) return ask(want, top.rect);
        if (!w && !half && !flying() && (settled() || goal.d > cam.d * 1.05)) foundation(top);
        return;
      }
      let rect = rectFor(want, cam, want === now ? leading() : null); // (cam, not ahead: it has to fill the picture now)
      while (!rect && want > 1) rect = rectFor(--want, cam);
      if (!rect || want < now) return;
      if (half && want > now) return;
      const tile = taken(want, rect, view);
      if (want > 2 && !tile) {
        if (!w || w.level !== want || !holds(w.rect, view)) ask(want, rect);
        // A moment for the streets to arrive; without them the blocks split first.
        const since = ASK.wait ? performance.now() - ASK.wait.since : 1e9;
        if (want > 3 && want > now && !flying() && since < 160 && cam.d > ((SPLIT * whole) / 2 ** (want - 1)) * 0.75) return redraw();
        if (want === now && since < 120) return redraw();
        if (ASK.wait) rect = ASK.wait.level === want && holds(ASK.wait.rect, view) ? ASK.wait.rect : rect;
      }
      lift(want, tile ? tile.rect : rect, tile, want === now ? 160 : flying() ? 200 : 320);
      const a = anchor ? anchor.g : [cam.x, cam.y];
      warm({ ...cam, d: cam.d / 2, x: (cam.x + a[0]) / 2, y: (cam.y + a[1]) / 2 });
    }
    // Out at sea near the specks there is nothing to make smaller.
    function lonely() {
      if (!specks || cam.x > -40) return false;
      const v = region(cam, 0.05, 0.001);
      return !L.cells.some((q) => within(v, q.x, q.y));
    }
    // Zooming out: the finest blocks grow together again, straight to the size
    // that suits the distance, and what is finer than that is let go of.
    function coarser(want, now, ahead) {
      const view = region(cam, 0, 0.001), best = stack.reduce((t, p) => (p.tile ? p.level : t), 0);
      // Land that knows less than what is on show would jump to something else.
      const good = (p) => p.level < 3 || p.tile || p.knew >= best;
      const at = want ? stack.findIndex((p) => p.level >= want && holds(p.rect, view) && good(p)) : -1;
      if (want && (at < 0 || at === stack.length - 1)) {
        // What is under them doesn't fill the picture yet.
        const rect = rectFor(want, cam, { ...cam, d: Math.max(cam.d, Math.min(goal.d, cam.d * 1.25)) }) || rectFor(want, cam);
        if (rect) {
          const tile = want > 2 && taken(want, rect, view), w = ASK.wait;
          if (want > 2 && !tile) {
            if (!w || w.level !== want || !holds(w.rect, view)) ask(want, rect);
            if (ASK.wait && performance.now() - ASK.wait.since < 100 && levelAtD(cam.d / 2) >= now) return redraw();
          }
          return lift(want, tile ? tile.rect : rect, tile || null, 0);
        }
      }
      const top = finest();
      const rest = stack.filter((p, i) => p !== top && i > at && (want || p.level > 2)); // in between: neither seen nor needed
      if (at >= 0 || !want) rest.forEach(letGo);
      sink([240, 160][now - want - 1] || 0); // far behind: too small to see anyway
    }
    function letGo(p) {
      stop("split" + p.id);
      stack = stack.filter((q) => q !== p);
      p.layer.drop();
      stale = true;
    }
    // Where the camera is about to be while you drag it, or it glides on.
    function leading() {
      if (flying()) return cam;
      const most = 0.16 * cam.d, by = (v, to) => clamp(to + v * 260, -most, most);
      return { ...cam, x: cam.x + by(pace[0], goal.x - cam.x), y: cam.y + by(pace[1], goal.y - cam.y) };
    }
    // What the worker brought, if it is for this place.
    function taken(level, rect, view) {
      const g = ASK.got;
      if (!g || g.level !== level || !(view ? holds(g.rect, view) : samePlace(g, { level, rect }))) return null;
      ASK.got = null;
      return g;
    }
    // At rest, and on the way out: the next three sizes under the finest one, each as wide as the
    // picture will be when you zoom out to it, so that is only letting go.
    function foundation(top) {
      for (let level = top.level - 1; level > 0 && level >= top.level - 3; level--) {
        const d = (SPLIT * whole) / 2 ** (level - 1), c = { ...cam, d, tilt: clamp(cam.tilt + lean(d) - lean(cam.d), 0, 62 * RAD) }, view = region({ ...c, d: d * 0.85 }, 0, 0.001);
        if (stack.some((p) => p.level === level && holds(p.rect, view) && (settled() ? holds(p.rect, top.rect) : true) && (p.tile || level < 3 || performance.now() < ASK.later))) continue;
        const rect = rectFor(level, c) || rectFor(level, { ...c, d: d * 0.85 });
        if (!rect || !holds(rect, view)) continue;
        const g = ASK.got, tile = g && g.level === level && holds(g.rect, view) ? g : null;
        if (level > 2 && !tile && performance.now() >= ASK.later) return ask(level, rect);
        if (tile) ASK.got = null;
        return lift(level, tile ? tile.rect : rect, tile, 0);
      }
      if (settled() && !Dash.motion.reduced() && prepare()) redraw();
    }
    // The same blocks in other colours: another area, another number, dark mode.
    // At once, or (later) one piece per frame, the finest first.
    let todo = [];
    function restyle(ms, later) {
      forget();
      tweens.filter((w) => w.id.startsWith("split")).forEach((w) => { w.step(1); if (w.done) w.done(); });
      tweens = tweens.filter((w) => !w.id.startsWith("split"));
      const top = finest(), soft = ms && top && !Dash.motion.reduced();
      todo = [...stack.slice().reverse().map((p) => () => stack.includes(p) && (p.layer.set("b", looks(p)), (p.layer.t = 1))), () => (big.set("b", denmark()), (big.t = 1), specks && (specks.set("b", speckle()), (specks.t = 1)))];
      if (soft) {
        todo.shift();
        top.layer.set("a", top.layer.b);
        top.layer.set("b", looks(top));
        top.layer.t = 0;
        run(top.layer, "split" + top.id, ms, 1);
      }
      if (!later) while (todo.length) todo.shift()();
      redraw();
    }

    /* ----- From the numbers to the land ----- */

    // How far the land is out at this distance, 0 to 1. Scrolling in, it comes
    // between enterAt() and less than half of that. A municipality you clicked,
    // or have been in, stays until it is small in the picture.
    const bias = { v: 0 }; // so that going from one area to the next is soft too
    function blendAt(d) {
      if (!here) return 0;
      const f = clamp(Math.log(here.from / d) / Math.log(1 / 0.45), 0, 1);
      const g = here.hold ? clamp(1 - Math.log(d / Math.min(here.far * 1.2, P.stay[0] * whole)) / Math.log(P.stay[1]), 0, 1) : 0;
      return Math.max(f, g);
    }
    let blend = 0, open3 = [0, 0, 1];
    const flat = (d = cam.d) => clamp(Math.min(Math.pow(d / whole, 0.6), (1.5 * d) / whole), P.lowest / 400, 1); // Denmark's blocks stand lower when the camera is close
    const slab = (d = cam.d) => clamp(d / whole, P.lowest / 400, 1); // and the land stays a thin slab
    const landed = (x, y) => { // as in the shader, without its dice
      if (blend <= 0 || blend >= 1) return blend >= 1 ? 1 : 0;
      const t = clamp(blend * 1.9 - clamp((Math.hypot(x - open3[0], y - open3[1]) / open3[2]) * 0.8 + 0.1, 0, 1) * 0.9, 0, 1);
      return t * t * (3 - 2 * t);
    };
    // The three heights of the ground on a place: as a number, as land, the hill.
    const flatland = [0, 0, 0];
    function surface(x, y) {
      for (let k = stack.length - 1; k >= 0; k--) {
        const p = stack[k];
        if (p.leaving || !within(p.rect, x, y)) continue;
        const i = spotIn(p, x, y) * S8;
        return i < 0 ? flatland : [p.layer.b[i + 3], p.layer.b[i + 4], p.layer.b[i + 5]];
      }
      const i = L.find(x, y) * S8;
      return i < 0 ? flatland : [big.b[i + 3], big.b[i + 4], big.b[i + 5]];
    }
    const heightOf = (g, x, y) => mix(g[0] * flat(), g[1] * slab() + g[2] * steep(), landed(x, y));

    // The homes for sale: one block each, side by side on a grid. A home whose
    // spot is taken goes to the nearest free one on land. The closer the camera,
    // the finer the grid (level 0, 1, 2 …), so every home comes nearer to where
    // it really is.
    const spotKey = (c, r) => (c + 5e6) * 1e7 + r + 5e6;
    function grid(area, level) {
      if (area.grids[level]) return area.grids[level];
      const hs = area.hs0 / 2 ** level, taken = new Map(), top = area.code.split("-")[0];
      const free = (c, r) => { if (taken.has(spotKey(c, r))) return false; const q = area.cells[area.find((c + 0.5) * hs, (r + 0.5) * hs)]; return !!q && q.own === 1; };
      const late = [];
      area.homes.forEach((h, i) => {
        const [x, y] = L.spot(h.lon, h.lat, top), c = Math.floor(x / hs), r = Math.floor(y / hs);
        if (free(c, r)) taken.set(spotKey(c, r), i);
        else late.push([i, x, y, c, r]);
      });
      late.forEach(([i, x, y, c, r]) => {
        let best = null;
        const look = (a, b) => { const d = Math.hypot((a + 0.5) * hs - x, (b + 0.5) * hs - y); if ((!best || d < best[0]) && free(a, b)) best = [d, a, b]; };
        for (let n = 1; n < 80 && !(best && best[0] < (n - 1) * hs); n++) {
          for (let k = -n; k <= n; k++) look(c + k, r - n), look(c + k, r + n);
          for (let k = 1 - n; k < n; k++) look(c - n, r + k), look(c + n, r + k);
        }
        const [, a, b] = best || [0, c, r];
        taken.set(spotKey(a, b), i);
      });
      const at = new Array(area.homes.length);
      taken.forEach((i, k) => (at[i] = [(Math.floor(k / 1e7) - 5e6 + 0.5) * hs, ((k % 1e7) - 5e6 + 0.5) * hs]));
      // Nowhere to go (it can't happen with today's homes): on its own spot.
      area.homes.forEach((h, i) => at[i] || (at[i] = L.spot(h.lon, h.lat, top)));
      return (area.grids[level] = { hs, taken, at });
    }
    function lay(area) {
      const { hs, taken, at } = grid(area, area.level), out = room(area.homes.length), wide = 0.88 * hs, w = 0.44 * hs;
      let most = 0;
      area.homes.forEach((h, i) => {
        // A home stands on the highest block under it, and on a slope half way up.
        const [x, y] = at[i], g = [0, 0, 0], o = i * S8;
        [[-w, -w], [w, -w], [-w, w], [w, w], [0, 0]].forEach(([a, b]) => { const s = surface(x + a, y + b); (g[0] = Math.max(g[0], s[0])), (g[1] = Math.max(g[1], s[1])), (g[2] = Math.max(g[2], s[2])); });
        g[2] = (g[2] + surface(x, y)[2]) / 2;
        most = Math.max(most, g[1]);
        h.at = [x, y, g];
        (out[o] = x), (out[o + 1] = y), (out[o + 2] = wide), (out[o + 3] = g[0]), (out[o + 4] = g[1] + 0.02), (out[o + 5] = g[2]);
        out.u[o + 6] = pack(rgb(h.color));
        out.u[o + 7] = shaded(out.u[o + 6]);
      });
      Object.assign(area, { hs, taken, high1: 1.08 * wide, most });
      return out;
    }
    // Which grid suits this distance: the blocks grow on the screen as you come
    // closer than the whole area, but much slower than the map. Never coarser
    // than for the whole area: there would be no room for all of them.
    const levelAt = (area, d) => { const l = Math.log2(whole / d), l0 = Math.log2(whole / area.far); return Math.max(0, Math.round(l0 + 0.72 * Math.max(0, l - l0))); };
    const middle = (h, area = here) => [h.at[0], h.at[1], heightOf(h.at[2], h.at[0], h.at[1]) + area.high1 / 2]; // of a home's block

    /* ----- The camera ----- */

    // Where it looks (x, y on the ground), how far away it is, and how it is
    // turned. "cam" is what you see; "goal" is where it glides to.
    // The closer, the more it leans, all the way in and out.
    const HOME = { yaw: 0, tilt: P.tilt * RAD }, CLOSE = { yaw: 0, tilt: 42 * RAD };
    const lean = (d) => { const t = clamp(Math.log(whole * 0.6 / d) / Math.log(20), 0, 1); return table.all && d > whole ? way(d).tilt : mix(HOME.tilt, CLOSE.tilt, t * t * (3 - 2 * t)); };
    // z: how high the ground lies there, so the camera goes up and down with it.
    let cam = { x: 0, y: 0, z: 0, d: 300, ...HOME }, goal = { ...cam };
    let W = 0, H = 0, quality = 1;
    let whole = 300; // how far away all of Denmark fits
    let mid = { x: 0, y: 0 }; // and where the camera looks then

    // The camera at this angle that shows all these points.
    function fit(points, angle, w = W, h = H, pad = PAD) {
      const [rt, up, back] = [0, 1, 2].map((i) => col(basis(angle.yaw, angle.tilt), i));
      const fx = (F * h) / 2, mx = Math.max(40, (w - pad[0] - pad[2]) / 2), my = Math.max(40, (h - pad[1] - pad[3]) / 2);
      // Measured from the middle of the points; from there it closes in.
      const ox = points.reduce((t, p) => t + p[0], 0) / points.length, oy = points.reduce((t, p) => t + p[1], 0) / points.length;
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
    const PAD = [18, 26, 18, 56]; // left, top, right, bottom (the key)
    const NEAR = [40, 72, 64, 44];
    const wholeView = (w = W, h = H) => fit(L.points, HOME, w, h);
    const homeView = (w, h, area = here) => {
      if (!area) return wholeView(w, h);
      let v = fit(area.points, CLOSE, w, h, NEAR);
      for (let i = 0; i < 2; i++) v = fit(area.points, { yaw: 0, tilt: lean(v.d) }, w, h, NEAR);
      v.z = hill(v.x, v.y) * steep(v.d);
      return v;
    };
    // Closer than this to a municipality its land and homes begin to come:
    // about 30 km from top to bottom anywhere, closer still at a small one.
    const reachOf = {};
    function enterAt(code) {
      const id = code.split("-")[0], key = W + "x" + H;
      if (reachOf.key !== key) Object.keys(reachOf).forEach((k) => delete reachOf[k]), (reachOf.key = key);
      return (reachOf[id] = reachOf[id] || clamp(2 * fit(L.cells.filter((q) => D().munis[q.b[COL.m]].code === id).flatMap((q) => [[q.x - 0.5, q.y - 0.5], [q.x + 0.5, q.y + 0.5]]), CLOSE, W, H, NEAR).d, whole * P.reach[0], whole * P.reach[1]));
    }
    const EDGE = P.edge || [-94, -76, Math.max(90, L.frame[1][0]), Math.max(76, L.frame[2][1])]; // Denmark with Bornholm's box
    // The further out, the nearer to the middle, so zooming out always ends
    // with all of Denmark in the picture, and then the whole table.
    function limits(c) {
      c.d = clamp(c.d, NEAREST ? NEAREST * whole : P.lowest, table.all ? table.all.d : whole * P.out);
      if (table.all && c.d > whole) {
        const to = way(c.d), loose = P.loose * (1 - smooth(0, 0.3, outward(c.d)));
        c.x = clamp(c.x, to.x - loose, to.x + loose);
        c.y = clamp(c.y, to.y - loose, to.y + loose);
        c.tilt = clamp(c.tilt, 0, 62 * RAD);
        return c;
      }
      const k = clamp((1 - c.d / whole) / 0.5, 0, 1), side = (lo, hi, v, m) => clamp(v, mix(m - P.loose, lo, k), mix(m + P.loose, hi, k));
      c.x = side(EDGE[0], EDGE[2], c.x, mid.x);
      c.y = side(EDGE[1], EDGE[3], c.y, mid.y);
      c.tilt = clamp(c.tilt, 0, 62 * RAD);
      return c;
    }

    const eye = (c) => { const m = basis(c.yaw, c.tilt), b = col(m, 2); return { m, from: [c.x + b[0] * c.d, c.y + b[1] * c.d, (c.z || 0) + b[2] * c.d] }; };
    // The line of sight through a point of the picture.
    function ray(px, py, c = cam) {
      const { m, from } = eye(c), x = ((px / W) * 2 - 1) * (W / H / F), y = (1 - (py / H) * 2) / F;
      return { from, dir: [0, 1, 2].map((i) => m[i] * x + m[3 + i] * y - m[6 + i]) };
    }
    // The spot on the ground (as high as where the camera looks) under a point of the picture.
    function ground(px, py, c = cam) {
      const { from, dir } = ray(px, py, c), t = ((c.z || 0) - from[2]) / Math.min(dir[2], -0.12);
      return [from[0] + dir[0] * t, from[1] + dir[1] * t];
    }
    // Where a place on the map is in the picture.
    function project(p, c = cam, w = W, h = H) {
      const m = basis(c.yaw, c.tilt), q = [p[0] - c.x, p[1] - c.y, p[2] - (c.z || 0)];
      const k = F / (c.d - dot(q, col(m, 2)));
      return [((dot(q, col(m, 0)) * k * h) / w + 1) * (w / 2), (1 - dot(q, col(m, 1)) * k) * (h / 2)];
    }

    /* ----- One picture ----- */

    let hot = -1, hotT = 0, hotHome = -1, hotArea = null, sel = -1;
    function draw(w, h, c = cam) {
      if (gl.isContextLost()) return;
      const m = basis(c.yaw, c.tilt), light = Float32Array.from(LIGHT), sunM = Float32Array.from(sun);
      const lens = [(F * h) / w, F, c.d, c.d * 0.06], far = c.d * 4 + 30, at = [c.x, c.y, c.z || 0];
      const paper = colour("--hb-paper"), dark = document.documentElement.dataset.mode === "dark", low = flat(c.d), out = blendAll(c.d);
      // Close to the ground the light looks at a smaller piece, so the shadows
      // stay sharp: half, a quarter … of it, in steps, so they don't swim.
      const need = c.d * (0.3 + (0.3 * w) / h) * 1.3, r = SUN / 2 ** clamp(Math.floor(Math.log2(SUN / need)), 0, 12);
      const away = P.table ? outward(c.d) : 0, laid = table.ring ? shows(away) : 0, face = faces(away), turning = !!table.go || Math.abs(table.turn - table.at) > 1e-6;
      let under = laid > 0 ? [0, mix(0, TABLE.MID[1], laid), 0, mix(SUN, TABLE.EDGE + 25, laid)] : r < SUN ? [Math.round(c.x / (r / 4)) * (r / 4), Math.round(c.y / (r / 4)) * (r / 4), Math.round((c.z || 0) / (r / 8)) * (r / 8), r] : [0, 0, 0, SUN];
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      blocks.use();
      const u = blocks.u;
      gl.uniformMatrix3fv(u("uCam"), false, m);
      gl.uniformMatrix3fv(u("uSun"), false, sunM);
      gl.uniform3fv(u("uAt"), at);
      gl.uniform4fv(u("uLens"), lens);
      gl.uniform4fv(u("uBox"), under);
      gl.uniform1f(u("uFar"), far);
      gl.uniform3fv(u("uLight"), light);
      gl.uniform3fv(u("uPaper"), paper);
      gl.uniform1i(u("uShadow"), 0);
      gl.uniform1f(u("uHotT"), hotT);
      gl.uniform1f(u("uFlat"), low);
      gl.uniform1f(u("uSlab"), slab(c.d));
      gl.uniform1f(u("uHill"), steep(c.d));
      gl.uniform1f(u("uBlend"), out);
      gl.uniform3fv(u("uOpen"), open3);
      // A piece that finer ones hide completely isn't drawn at all.
      const view = region(c, 0.02, 0.001), pieces = [{ layer: big, rect: null }, ...stack];
      const layers = pieces.map((p, i) => ({ l: p.layer, holes: pieces.slice(i + 1).map((q) => q.rect) })).filter((p, i) => !(c === cam && !turning && (p.holes.some((q) => holds(q, view)) || (i && !meet(pieces[i].rect, view)))));
      if (specks && !(blend >= 1 && c.d < 2) && away < 0.12) (specks.grow = 1 - away / 0.12), layers.push({ l: specks, holes: [] });
      // The other maps on the table, and a blank slide where blocks leave or land.
      if (laid > 0) table.ring.forEach((l, i) => { if ((table.go || i !== table.at) && inPicture(i, c, w, h, face)) (l.grow = smooth(0.55, 1, laid)), (l.seat = angleOf(i)), (l.number = i), layers.push({ l, holes: [] }); });
      // Where the map itself stands, and while it is on its way the next one.
      const go = table.go, stands = go ? [(go.from - table.turn) * TABLE.STEP, (go.to - table.turn) * TABLE.STEP] : Array(2).fill((table.at - table.turn) * TABLE.STEP);
      if (out > 0) [...gone, ...around.map((a) => a.homesLayer), here && here.homesLayer].forEach((l) => l && l.n && layers.push({ l, holes: [] }));
      // The sides of a box, as in the buffer: left, right, front, back, bottom, top.
      const wide = Math.sin(Math.atan(Math.hypot(1, w / h) / F)), b = col(m, 2);
      const seen = (v, tol) => [-v[0], v[0], -v[1], v[1], -v[2], v[2]].flatMap((x, i) => (x > -tol && i !== 4 ? [i] : []));
      const spun = (v, a) => (a ? [v[0] * Math.cos(a) + v[1] * Math.sin(a), v[1] * Math.cos(a) - v[0] * Math.sin(a), v[2]] : v);
      const paint = (from, tol) => layers.forEach(({ l, holes }) => {
        const own = l.slide ? [l.seat, l.seat] : stands, on = l.slide || (turning && l !== specks && !l.homes);
        const sides = seen(spun(from, on ? own[0] * (1 - face) : 0), tol), dim = table.hot >= 0 && (l.slide ? l.number : table.at) !== table.hot ? table.hotT : 0;
        gl.uniform4f(u("uTable"), ...TABLE.MID, on ? TABLE.R : 0, face);
        gl.uniform2f(u("uSeats"), ...own);
        gl.uniform1i(u("uHomes"), l.homes ? 1 : 0);
        gl.uniform1f(u("uT"), l.t);
        gl.uniform1f(u("uDt"), l.t > 0 && l.t < 1 ? l.dt : 0);
        gl.uniform1f(u("uRad"), l.rad);
        gl.uniform1f(u("uGrow"), l.grow);
        gl.uniform1i(u("uSoft"), l.soft ? 1 : 0);
        gl.uniform2fv(u("uMid"), l.mid);
        gl.uniform1i(u("uMove"), l.t < 1 ? l.move : 0);
        gl.uniform2fv(u("uDir"), l.dir);
        gl.uniform1f(u("uRun"), l.run);
        gl.uniform1i(u("uHoleN"), Math.min(14, holes.length));
        if (holes.length) gl.uniform4fv(u("uHoles"), holes.slice(-14).flat());
        gl.uniform1f(u("uHot"), l.homes ? (hotArea && l === hotArea.homesLayer ? hotHome : -1) : l.slide ? -1 : hot);
        gl.uniform1f(u("uPale"), l.pale || dim);
        gl.uniform1f(u("uSel"), l.homes && here && l === here.homesLayer ? sel : -1);
        gl.bindVertexArray(l.vao);
        // Blocks between two numbers can show any side; the others only those towards you.
        if (l.move && l.t < 1) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, l.n);
        else sides.forEach((f) => gl.drawArraysInstanced(gl.TRIANGLES, f * 6, 6, l.n));
      });
      // 1. What the light sees; only when something but the camera moved.
      const shade = [low, grown, out, laid, face, table.turn, ...(out > 0 && out < 1 ? open3 : []), ...under].join();
      // While it moves every other picture: nobody sees that they are a moment late.
      const due = stale || shade !== draw.shade, late = due && draw.just && c === cam && !table.go && !settled(); // (on the turning table they would)
      draw.just = due && !late;
      if (late) gl.uniform4fv(u("uBox"), (under = draw.under));
      else if (due) {
        draw.shade = shade;
        draw.under = under;
        gl.uniform1i(u("uLightPass"), 1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
        gl.viewport(0, 0, 2048, 2048);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        paint(LIGHT, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        stale = false;
      }
      // 2. The paper: only the shadows on it and Bornholm's box.
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      floor.use();
      const down = 1.4 * Math.min(1.15, c.d / whole); // the map floats a little over the paper
      const eyes = (u) => {
        gl.uniformMatrix3fv(u("uCam"), false, m);
        gl.uniformMatrix3fv(u("uSun"), false, sunM);
        gl.uniform3fv(u("uAt"), at);
        gl.uniform4fv(u("uLens"), lens);
        gl.uniform4fv(u("uBox"), under);
        gl.uniform1f(u("uFar"), far);
        gl.uniform1f(u("uDown"), down);
        gl.uniform1i(u("uShadow"), 0);
      };
      eyes(floor.u);
      gl.uniform4f(floor.u("uTable"), 0, 0, 0, 0);
      gl.uniform1i(floor.u("uLine"), 0);
      gl.uniform4f(floor.u("uInk"), 0.05, 0.05, 0.12, dark ? 0.5 : 0.2);
      gl.depthMask(false);
      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (laid > 0) {
        // The lamp under the blocks' way to the next slide lights up as they pass.
        const lit = go ? Math.sin(Math.PI * clamp(big.t * 1.1 - 0.05, 0, 1)) ** 2 : 0, a = go ? (stands[0] + stands[1]) / 2 : 0, rgbOf = (n) => rgb(Dash.cssColor(n));
        tray(eyes, {
          face, show: clamp(laid * 12, 0, 1), out: laid, lit, turn: table.turn * TABLE.STEP, lamp: TABLE.seat([0, 0], a, 0), hot: [table.hot, table.hotT / 0.35], light: LIGHT, shade: dark ? 0.5 : 0.16,
          colours: { uTop: rgbOf("--pj-tray"), uRim: rgbOf("--pj-rim"), uTick: rgbOf("--pj-line"), uSlide: rgbOf("--pj-slide"), uLine: rgbOf("--pj-line"), uInk: rgbOf("--text"), uPaper: paper, uGlow: ramp()[3] },
        });
        floor.use();
        gl.bindVertexArray(floorVao);
      }
      const ink = !L.frame[1][0] ? 0 : 0.6 * (big.move && !turning ? clamp(Math.max(1 - big.t * 5, (big.t - 0.75) / 0.25), 0, 1) : 1) * clamp((c.d / whole - 0.3) * 4, 0, 1);
      if (ink) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(floor.u("uLine"), 1);
        gl.uniform4f(floor.u("uInk"), ...rgb(Dash.cssColor("--muted")), ink);
        if (!turning) gl.drawArrays(gl.TRIANGLES, 6, 24);
        // Bornholm's box on the other slides too.
        if (laid > 0) STATS.forEach((_, i) => {
          if (!turning && i === table.at) return;
          gl.uniform4f(floor.u("uTable"), ...TABLE.MID, TABLE.R, face);
          gl.uniform1f(floor.u("uSeat"), angleOf(i));
          gl.uniform4f(floor.u("uInk"), ...rgb(Dash.cssColor("--muted")), 0.6 * smooth(0.7, 1, laid));
          gl.drawArrays(gl.TRIANGLES, 6, 24);
        });
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true);
      // 3. The blocks.
      blocks.use();
      gl.uniform1i(u("uLightPass"), 0);
      paint(b, wide);
      gl.bindVertexArray(null);
      return turning ? 0 : ink * (1 - laid);
    }

    /* ----- What is under the pointer ----- */

    // The blocks of the homes are small, so a near miss counts too.
    function nearest(px, py) {
      if (!here || !(blend > 0.7)) return null;
      const m = basis(cam.yaw, cam.tilt), k0 = (F * H) / 2;
      let best = null, bd = 7;
      [here, ...around].forEach((area) => area.taken && area.homes.forEach((h, i) => {
        const a = middle(h, area), q = [a[0] - cam.x, a[1] - cam.y, a[2] - cam.z], k = k0 / (cam.d - (q[0] * m[6] + q[1] * m[7] + q[2] * m[8]));
        const d = Math.hypot(W / 2 + (q[0] * m[0] + q[1] * m[1] + q[2] * m[2]) * k - px, H / 2 - (q[0] * m[3] + q[1] * m[4] + q[2] * m[5]) * k - py);
        if (d < bd) (bd = d), (best = { home: i, area });
      }));
      return best;
    }
    // { home, area } (a home for sale) or { code } (an area), with { block } on the map of Denmark; or null.
    function pick(px, py) {
      if (!W) return null;
      const by = nearest(px, py);
      const { from, dir } = ray(px, py), low = flat(), thin = slab();
      const homey = blend > 0.7 && here ? [here, ...around].filter((a) => a.taken) : [];
      const p0 = finest(), hi = blend > 0 && grown ? (p0 && p0.high ? p0.high : { lo: 0, hi: 0.07 }) : { lo: 0, hi: 0 }, bottom = blend < 1 ? 0 : hi.lo * steep();
      const top = Math.max(blend < 1 ? (TALL + 1) * low : 0, blend > 0 ? hi.hi * steep() + 4 * thin + homey.reduce((t, a) => Math.max(t, a.most * thin + a.high1), 0) : 0), unit = homey.reduce((t, a) => Math.min(t, a.hs), p0 ? p0.size : 1);
      const step = (0.25 * unit) / Math.hypot(...dir), t0 = (top - from[2]) / dir[2], end = (bottom - from[2]) / dir[2];
      for (let t = t0, dt = Math.max(step, (end - t0) / 600); t <= end + dt; t += dt) {
        const x = from[0] + dir[0] * t, y = from[1] + dir[1] * t, z = Math.max(bottom, from[2] + dir[2] * t);
        for (const area of homey) {
          const q = area.taken.get(spotKey(Math.floor(x / area.hs), Math.floor(y / area.hs)));
          if (q == null) continue;
          const a = middle(area.homes[q], area), w = 0.46 * area.hs;
          if (Math.abs(x - a[0]) < w && Math.abs(y - a[1]) < w && Math.abs(z - a[2]) < 0.55 * area.hs) return { home: q, area };
        }
        const two = surface(x, y);
        if (!two[0] || z > heightOf(two, x, y)) continue;
        if (by) return by;
        return blockAt(x, y);
      }
      return null;
    }
    // Which municipality (or district) and which of its blocks is on a place.
    function blockAt(x, y) {
      let m = -1, b = null, fine = false;
      const p = stack.slice().reverse().find((q) => !q.leaving && within(q.rect, x, y)), i = p ? spotIn(p, x, y) : L.find(x, y);
      if (i < 0 || (p && p.V[i] < 0)) return null;
      if (p) (m = p.M[i]), (b = [0, 0, m, 0, priceOf(p, i)]), (fine = true);
      else (b = L.cells[i].b), (m = b[COL.m]);
      let code = D().munis[m].code;
      if (here) {
        const q = here.cells[here.find(x, y)];
        if (p && p.area === here.code && p.own[i] === 1) code = here.code;
        else if (q && q.own && (q.own > 1 || here.district)) code = here.near[q.own - 1];
      }
      return { code, muni: m, block: b, fine };
    }
    const priceOf = (p, i) => fine[p.kl].price[p.V[i]];
    // The municipality on a place, or the nearest one when that is the sea.
    function codeAt(x, y) {
      const q = blockAt(x, y);
      if (q) return q.code;
      let best = null, bd = 15;
      if (specks && specks.of.some((w) => Math.hypot(w.spot[0] - x, w.spot[1] - y) < 9)) return null;
      L.cells.forEach((c) => { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) (bd = d), (best = c.b[COL.m]); });
      return best == null ? null : D().munis[best].code;
    }

    /* ----- Moving ----- */

    const blendAll = (d) => (here ? clamp(blendAt(d) + bias.v, 0, 1) : 0);
    let raf = 0, tweens = [], dead = false, last = 0, moving = false;
    let anchor = null; // the spot that stays under the pointer while zooming
    let held = null; // the last one: zooming on there goes on with the same spot
    let glide = 45; // how softly the camera follows, in ms
    const near = (a, b, e) => Math.abs(a - b) < e;
    const still = () => near(cam.x, goal.x, cam.d * 2e-5) && near(cam.y, goal.y, cam.d * 2e-5) && near(cam.z, goal.z, cam.d * 2e-5) && near(cam.d / goal.d, 1, 2e-4) && near(cam.yaw, goal.yaw, 2e-4) && near(cam.tilt, goal.tilt, 2e-4);
    // The land opens around the spot you zoom at.
    function unfold(dt) {
      const at = anchor ? anchor.g : [cam.x, cam.y], by = blend > 0 ? 1 - Math.exp(-dt / 250) : 1;
      open3 = [mix(open3[0], at[0], by), mix(open3[1], at[1], by), cam.d * 0.55];
      blend = blendAll(cam.d);
    }
    function follow(dt) {
      const by = (ms) => 1 - Math.exp(-dt / ms), was = cam.d;
      cam.d *= Math.pow(goal.d / cam.d, by(85));
      cam.yaw += (goal.yaw - cam.yaw) * by(70);
      cam.tilt += (goal.tilt - cam.tilt) * by(70);
      if (anchor) {
        unfold(dt);
        cam.z = goal.z = standing(...anchor.g);
        const g = ground(anchor.x, anchor.y);
        cam.x += anchor.g[0] - g[0];
        cam.y += anchor.g[1] - g[1];
        if (specks) { if (cam.d < was) lure(); else aim = null; }
        limits(cam);
        if (near(cam.d / goal.d, 1, 2e-4)) (goal.x = cam.x), (goal.y = cam.y), (held = anchor), (anchor = null);
      } else {
        cam.x += (goal.x - cam.x) * by(glide);
        cam.y += (goal.y - cam.y) * by(glide);
      }
      if (still() && !anchor) cam = { ...goal };
    }
    // The specks lie in the corner of the picture, so zooming in on one would
    // let it grow over the edge. The one you aimed at while it was tiny drifts
    // to the middle on the way, until it is an island or you point elsewhere.
    let aim = null;
    function lure() {
      const part = (w) => (w.tall * F) / (2 * cam.d), way = (t) => clamp(Math.log(t / 0.08) / Math.log(7), 0, 1);
      if (!aim || Math.hypot(aim.x - anchor.x, aim.y - anchor.y) > 25) {
        const off = (w) => Math.hypot(anchor.g[0] - w.spot[0], anchor.g[1] - w.spot[1]), w = specks.of.reduce((a, b) => (off(b) < off(a) ? b : a));
        aim = { x: anchor.x, y: anchor.y, w: off(w) < 0.25 * cam.d && part(w) < 0.08 ? w : null };
      }
      const { w } = aim, t = w ? way(part(w)) : 0;
      if (!t) return;
      aim.at = aim.at || project([...w.spot, 0]);
      const k = 1 - 0.9 * t * t * (3 - 2 * t), g = ground(W / 2 + (aim.at[0] - W / 2) * k, H / 2 + (aim.at[1] - H / 2) * k);
      (cam.x += w.spot[0] - g[0]), (cam.y += w.spot[1] - g[1]);
      anchor.g = ground(anchor.x, anchor.y);
    }
    // The camera looks at the ground, and hills grow and shrink a little with
    // the distance: it goes along with the one it looks at.
    let rode = 0;
    function ride() {
      const k = grown && blend > 0 ? steep() * landed(cam.x, cam.y) : 0;
      if (k !== rode && !anchor && !flying()) { const up = hill(cam.x, cam.y) * (k - rode); (cam.z += up), (goal.z += up); }
      rode = k;
    }
    // The same picture, but looking at the hill that is really under this point
    // of it, not at the ground behind it: what you zoom or drag there stays put.
    function touch(px, py) {
      if (!grown || !(blend > 0)) return;
      let z = cam.z;
      for (let i = 0; i < 12; i++) { const g = ground(px, py, { ...cam, ...sameEye(cam, z) }); z = mix(z, standing(...g), 0.6); }
      const to = sameEye(cam, z), more = goal.d / cam.d;
      if (!(to.d > 0.3 * cam.d)) return;
      Object.assign(cam, to);
      Object.assign(goal, { x: cam.x, y: cam.y, z, d: cam.d * more });
    }
    function sameEye(c, z) { // the camera where it is, looking at the ground at height z
      const b = col(basis(c.yaw, c.tilt), 2), by = (z - c.z) / b[2];
      return { x: c.x + b[0] * by, y: c.y + b[1] * by, z, d: c.d - by };
    }
    const settled = () => !tweens.length && !anchor && !back.x && still();

    let slow = 0, sharp = 0;
    const frame = (now) => {
      raf = 0;
      if (dead || !W || asleep) return;
      const dt = moving ? clamp(now - last, 1, 50) : 16;
      // A slow computer: fewer pixels while things move, all of them at rest.
      if (moving) {
        slow = slow * 0.9 + (now - last) * 0.1;
        if (slow > 26 && quality > 0.5) (quality = Math.max(0.5, quality * 0.8)), (slow = 16), pixels();
      }
      last = now;
      moving = true;
      const ended = [];
      const running = tweens;
      tweens = [];
      running.forEach((w) => {
        if (w.start == null) w.start = now;
        const t = clamp((now - w.start - w.wait) / w.ms, 0, 1);
        if (now - w.start >= w.wait) w.step(t);
        if (t < 1) tweens.push(w);
        else if (w.done) ended.push(w.done);
      });
      ended.forEach((done) => done());
      const zooming = !flying() && !!anchor;
      const was = [cam.x, cam.y];
      if (!flying()) (ride(), follow(dt));
      for (let i = 0; i < 2; i++) pace[i] = mix(pace[i], anchor || flying() ? 0 : ((i ? cam.y : cam.x) - was[i]) / dt, 0.35);
      if (here && !here.hold && blend >= 1) here.hold = true;
      if (!zooming) unfold(dt);
      if (todo.length) (todo.shift()(), redraw());
      else detail();
      refine();
      tend(dt);
      if (settled()) {
        moving = false;
        slow = 0;
        // A moment later, so a wheel that goes on doesn't start all over.
        if (quality < 1) clearTimeout(sharp), (sharp = setTimeout(() => { if (settled() && document.visibilityState === "visible") (quality = 1), pixels(), redraw(); }, 450));
      }
      const own = cam; // the table turns: for this picture it stands further back
      spring(dt);
      cam = aside(own);
      hooks.frame(draw(W, H), settled());
      if (cam !== own) cam = own;
      if (!settled()) redraw();
    };
    let asleep = false; // another world is on show
    const redraw = () => { if (!raf && !dead && !asleep) raf = requestAnimationFrame(frame); };
    function stop(id) { tweens = tweens.filter((w) => w.id !== id); }
    function tween(id, ms, step, done, wait = 0) {
      stop(id);
      if (Dash.motion.reduced() || !ms) {
        step(1);
        if (done) done();
      } else tweens.push({ id, ms, step, done, wait });
      redraw();
    }
    // Moves a layer's blocks from where they are to t = to.
    function run(l, id, ms, to, done, wait) {
      const from = l.t;
      l.dt = 24 / ms;
      tween(id, ms * Math.max(0.3, Math.abs(to - from)), (t) => { l.t = from + (to - from) * t; stale = true; }, done, wait);
    }
    const flying = () => tweens.some((w) => w.id === "cam");
    // How far away the camera is, or on a flight in is about to be.
    // Zooming out, too: never further than it will go, so nothing has to come back.
    const soon = () => (flying() ? (goal.d < cam.d ? Math.max(goal.d, cam.d * 0.6) : cam.d) : goal.d > cam.d ? Math.min(goal.d, cam.d * 1.3) : cam.d);
    const pace = [0, 0]; // how fast it goes over the ground, per ms
    function pixels() {
      const dpr = Math.min(2, window.devicePixelRatio || 1) * quality;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    // A flight: out, across and in, along the smoothest way between two views
    // (van Wijk and Nuij 2003, the way street maps fly).
    function fly(to, { ms, done } = {}) {
      const a = { ...cam }, RHO = 1.35, u1 = Math.hypot(to.x - a.x, to.y - a.y) * F * 0.5, [w0, w1] = [a.d, to.d];
      const turn = ((((to.yaw - a.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      let S, at;
      const out = table.all && Math.min(w0, w1) > 0.9 * whole && Math.abs(w1 - w0) > 0.05 * whole; // to or from the whole table: straight, as way()
      if (out || u1 < 0.02 * Math.min(w0, w1)) {
        S = Math.abs(Math.log(w1 / w0)) / RHO;
        at = (s) => { const d = w0 * Math.pow(w1 / w0, S ? s / S : 1); return [out ? (d - w0) / (w1 - w0) : S ? s / S : 1, d]; };
      } else {
        const b = (i) => (w1 * w1 - w0 * w0 + (i ? -1 : 1) * RHO ** 4 * u1 * u1) / (2 * (i ? w1 : w0) * RHO * RHO * u1);
        const r0 = Math.log(Math.sqrt(b(0) ** 2 + 1) - b(0)), r1 = Math.log(Math.sqrt(b(1) ** 2 + 1) - b(1));
        S = (r1 - r0) / RHO;
        at = (s) => [(w0 * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))) / (RHO * RHO * u1), (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0)];
      }
      anchor = held = null;
      const land = () => (grown ? hill(to.x, to.y) * steep(to.d) * blendAll(to.d) : 0);
      goal = { ...to, z: land() };
      const time = ms ?? clamp(780 * S, 600, 3200);
      tween("cam", time, (t) => {
        const e = 0.5 - Math.cos(Math.PI * t) / 2, [m, d] = t === 1 ? [1, to.d] : at(e * S);
        cam = { x: mix(a.x, to.x, m), y: mix(a.y, to.y, m), z: mix(a.z, land(), e), d, yaw: a.yaw + turn * e, tilt: mix(a.tilt, to.tilt, e) };
        if (t === 1) (cam = { ...to, z: land() }), (goal = { ...cam });
      }, done);
      return time;
    }
    // The pointer takes over: the camera stops where it is, the light doesn't.
    function grab(px, py) {
      if (flying()) stop("cam");
      goal = { ...cam };
      anchor = held = null;
      if (px != null) touch(px, py);
    }

    // The rest of a zoom goes on without a spot to hold on to.
    function loose() {
      if (anchor) (goal.x = cam.x), (goal.y = cam.y);
      anchor = held = null;
    }

    /* ----- The map of Denmark ----- */

    const RISE_MS = 1200;
    let bag = []; // ways to go before "beam" again (for testing)
    // way: to the next map on the right (1) or the left (-1). The others look
    // different every time: from another side, or around another spot.
    function heading(move, way) {
      if (move.id === 7 && table.go) return { move: 7, dir: [way, 0], mid: [0, 0], run: 13 * (Math.abs(table.go.to - table.go.from) - 1) };
      if (move.id === 7) return { move: 7, dir: [way * Math.cos(cam.yaw), way * Math.sin(cam.yaw)], mid: [cam.x, cam.y], run: 2.6 * L.radius };
      const a = Math.random() * 2 * Math.PI;
      const q = L.cells[Math.floor(Math.random() * N)];
      return { move: move.id, dir: move.sweep ? [Math.cos(a), Math.sin(a)] : [a < Math.PI ? 1 : -1, 0], mid: move.spot ? [q.x, q.y] : [0, 0] };
    }
    // The table stands still with this number in front.
    function stand(i) {
      table.go = null;
      table.next = false; // true: another pick is waiting
      table.at = table.turn = round(i);
      stop("turn");
      if (table.ring) table.ring.forEach((l, j) => (stop("slide" + j), (l.t = 1)));
      stale = true;
    }
    const rest = () => both().forEach((l) => ((l.move = 0), (l.mid = [0, 0]), (l.rad = 1e6)));
    const both = () => [big, ...stack.map((p) => p.layer), ...(specks ? [specks] : [])];
    // Shows another number. ready() is called on the way, when the blocks are
    // changing colour, so the title and key change with them. side: 1 = on to
    // the numbers to the right, -1 = to the left; without it the shortest way.
    // turns: how many slides, when the table has been turned by hand.
    function show(next, { ready, landed, still, side, turns } = {}) {
      const to = numberOf(next), short = round(to - table.at), steps = turns || (side ? side * round((to - table.at) * side) : short > STATS.length / 2 ? short - STATS.length : short), way = steps < 0 ? -1 : 1;
      const put = (t) => {
        both().forEach((l) => (l.t = t));
        if (table.go) table.turn = mix(table.go.start, table.go.to, 0.5 - Math.cos(Math.PI * clamp((t - 0.02) / 0.94, 0, 1)) / 2);
        stale = true;
      };
      const swap = () => { stat = next; epoch++; };
      if (still || blend > 0.01 || Dash.motion.reduced() || (stat && P.table && !steps)) {
        const first = !stat;
        stop("fly");
        swap();
        if (first) (big.t = 1), big.set("b", denmark());
        else restyle(0);
        put(1);
        rest();
        stand(to);
        if (ready) ready();
        redraw();
        return landed && landed();
      }
      // Still on its way to another map? Then land quickly first.
      if (tweens.some((w) => w.id === "fly")) {
        const from = big.t;
        table.next = true;
        return tween("fly", 420 * (1 - from), (t) => put(from + (1 - from) * t * (2 - t)), () => { stand(table.go ? table.go.to : table.at); show(next, { ready, landed, side }); });
      }
      const first = !stat, move = first ? null : bag.shift() || MOVES[0];
      if (first) {
        // The first map rises from flat, pale land.
        swap();
        const to = denmark(), from = copy(to), none = pack(colour("--hb-none"));
        for (let o = 0; o < to.length; o += S8) (from[o + 3] = 1), (from.u[o + 6] = none);
        big.set("a", from);
        big.set("b", to);
        big.rad = L.radius;
      } else {
        restyle(0); // the small blocks first finish breaking up
        if (P.table && move.id === 7 && steps) {
          seats();
          stop("turn");
          table.go = { from: table.at, to: table.at + steps, start: table.turn, on: back.x > 0.3 }; // on: it was out there already
          // The slide they land on is blank until then; the one they left fills up again.
          table.ring.forEach((l, i) => {
            if (i === to) run(l, "slide" + i, 380, 0);
            if (i === table.at) (l.t = 0), run(l, "slide" + i, 700, 1, null, move.ms * 0.5);
          });
        }
        both().forEach((l) => l.set("a", l.b));
        swap();
        big.set("b", denmark());
        if (specks) specks.set("b", speckle());
        stack.forEach((p) => p.layer.set("b", looks(p)));
        const road = { rad: L.radius, ...heading(move, way) };
        both().forEach((l) => Object.assign(l, road));
      }
      put(0);
      let told = !ready;
      const tell = () => { if (!told) (told = true), ready(); };
      if (first) tell();
      const ms = first ? RISE_MS : move.ms + (table.go ? 220 * (Math.abs(steps) - 1) : 0);
      both().forEach((l) => (l.dt = 24 / ms));
      tween("fly", ms, (t) => {
        put(t);
        if (t > 0.35) tell();
      }, () => { rest(); stand(to); if (landed) landed(); });
    }

    /* ----- Into an area, and out of it ----- */

    // The area you are in from now on: its homes, its colours. The camera
    // doesn't move and nothing changes at once: how much of it shows only
    // follows from the distance (blendAt()).
    function enter(code, homes) {
      const known = around.find((a) => a.code === code), area = known || dress(code, homes);
      if (!area) return false;
      const was = blendAll(cam.d), old = here;
      around = around.filter((a) => a !== area && (!clash(a.code, code) || leave(a)));
      here = area;
      hot = hotHome = sel = -1;
      area.from = old && was > 0 ? old.from : enterAt(code);
      area.hold = !!old && old.hold && was >= 1;
      area.homes = homes;
      soften(was);
      // The homes you come from stay, as those of a neighbour.
      if (old && old.homesLayer && blend > 0.5 && !clash(old.code, code)) around.unshift(old);
      else if (old) leave(old);
      restyle(was > 0 || blend > 0 ? 450 : 0, true);
      if (!known) putHomes(area, was > 0);
      settle(450); // at once: they all need a place on the land as it is now
      return true;
    }
    // An area with its homes for sale, ready to be put on the map.
    function dress(code, homes) {
      const area = closeUp(code);
      if (!area) return null;
      area.district = code.includes("-");
      area.far = homeView(W, H, area).d;
      // A home is a little bigger than a block of the land, smaller where
      // there are so many that they would hide the town.
      const unit = area.far / whole, space = area.cells.reduce((t, q) => t + (q.own === 1 ? area.g ** 2 : 0), 0);
      area.hs0 = clamp(Math.sqrt((0.3 * space) / (homes.length || 1)) / unit, 1.25, 1.9);
      area.grids = [];
      area.level = levelAt(area, cam.d);
      area.homes = homes;
      return area;
    }
    function putHomes(area, soft) {
      if (!area.homes.length) return;
      const l = (area.homesLayer = layer(area.homes.length, () => 0, { homes: true }));
      l.set("b", lay(area));
      l.set("a", l.b);
      if (soft) (l.grow = 0), tween("grow" + area.code, 450, (t) => { l.grow = ease(t); stale = true; });
    }
    // A postcode and its whole city can't both show their homes.
    const clash = (a, b) => a !== b && a.split("-")[0] === b.split("-")[0] && !(a.includes("-") && b.includes("-"));
    // The neighbours in the picture: their homes come one place at a time, and
    // stay as long as they are near, so nothing goes away when you drag the
    // map across a border. From afar they are paler than those of the area itself.
    const ROUND = 8, calling = new Set();
    let beat = 0, seenTo = ""; // the view that was looked at last
    function tend(dt) {
      if (!here) return;
      const pale = sel >= 0 ? 0.5 : 0.5 * clamp((cam.d / here.far - 0.3) / 0.5, 0, 1), by = 1 - Math.exp(-dt / 200);
      [here, ...around].forEach((a) => { const l = a.homesLayer; if (!l) return; const to = a === here ? 0 : pale; l.pale = Math.abs(to - (l.pale || 0)) < 0.004 ? to : mix(l.pale || 0, to, by); });
      if (flying() || blend < 0.95) return;
      const key = [here.code, cam.x, cam.y, cam.d, around.length].join();
      if (key === seenTo) return;
      if (++beat % 8) return void (settled() && redraw());
      const wide = region(cam, 0.35, 0.001);
      around = around.filter((a) => meet(a.box, wide) || leave(a, true));
      if (making) return;
      seenTo = key;
      if (around.length >= ROUND) return;
      for (const [x, y] of [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.15], [0.5, 0.85], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
        const q = blockAt(...ground(x * W, y * H)), code = q && q.code;
        if (!code || code === here.code || clash(code, here.code) || calling.has(code) || around.some((a) => a.code === code || clash(a.code, code))) continue;
        if (!has(code)) { calling.add(code); fetchLand(code).catch(() => {}).then(() => setTimeout(() => { calling.delete(code); seenTo = ""; redraw(); }, has(code) ? 0 : 5000)); continue; }
        const area = dress(code, hooks.homes(code));
        if (!area) continue;
        seenTo = ""; // there may be more
        around.push(area);
        putHomes(area, true);
        if (area.homesLayer) area.homesLayer.pale = pale;
        return redraw();
      }
    }
    // The land goes on from where it was (0 to 1) and is where it should be a moment later.
    function soften(was) {
      stop("bias");
      const from = (bias.v = was - (here ? blendAt(cam.d) : 0));
      if (Math.abs(from) < 0.02) return void (bias.v = 0);
      tween("bias", 550, (t) => { bias.v = from * (1 - ease(t)); stale = true; });
    }
    function leave(area, now) { // its homes shrink away
      const l = area.homesLayer;
      stop("grow" + area.code);
      stop("homes" + area.code);
      if (hotArea === area) (hotArea = null), (hotHome = -1);
      area.homesLayer = null;
      if (!l) return;
      const from = l.grow, drop = () => { gone = gone.filter((x) => x !== l); l.drop(); stale = true; };
      if (now || blend <= 0 || Dash.motion.reduced()) return drop();
      gone.push(l);
      tween("gone" + ++count, 350, (t) => { l.grow = from * (1 - ease(t)); stale = true; }, drop);
    }
    // Back on the map of Denmark, where you are.
    function exit() {
      if (!here) return;
      const area = here;
      here = null;
      hot = hotHome = sel = -1;
      bias.v = 0;
      stop("bias");
      [area, ...around].forEach((a) => leave(a));
      around = [];
      restyle(0, true);
    }

    // A click or the list: into an area, all of it in the picture, in one flight.
    function open(code, homes, { instant } = {}) {
      if (here && here.code === code) recolour(homes);
      else if (!enter(code, homes)) return;
      here.hold = true;
      soften(blend);
      go(homeView(), instant);
    }
    // Back to all of Denmark.
    function close({ instant } = {}) {
      const area = here, still = instant || Dash.motion.reduced();
      if (still) exit();
      here = null;
      const view = homeView();
      here = still ? null : area;
      go(view, instant);
    }
    function go(view, instant) {
      if (!instant && !Dash.motion.reduced()) return warm(view), fly(view, { done: hooks.arrived });
      stop("cam");
      cam = { z: 0, ...view };
      goal = { ...cam };
      anchor = held = null;
      bias.v = 0;
      stop("bias");
      stale = true;
      redraw();
    }

    // Other homes, or other colours for the same ones.
    function recolour(homes) {
      if (!here || !here.homesLayer || homes.length !== here.homes.length) return;
      here.homes = homes;
      around.forEach((a) => (a.homes = hooks.homes(a.code)));
      settle(500);
    }
    // The homes glide to their new spots or colours.
    function settle(ms) { if (here) [here, ...around].forEach((a) => settleOne(a, ms)); }
    function settleOne(area, ms) {
      const l = area.homesLayer;
      if (!l) return;
      area.level = levelAt(area, soon());
      const old = l.b, b = lay(area);
      if (b.u.every((x, i) => x === old.u[i])) return;
      if (l.t < 1) l.set("a", halfway(l));
      else l.set("a", old);
      l.set("b", b);
      l.t = 0;
      run(l, "homes" + area.code, ms || 1, 1);
    }
    // Where the homes are at this moment, when they have to turn round on the way.
    function halfway(l) {
      const out = copy(l.b), a = l.a, t = clamp(l.t * 1.2, 0, 1), e = t * t * (3 - 2 * t);
      for (let o = 0; o < out.length; o += S8) for (let k = 0; k < 6; k++) out[o + k] = mix(a[o + k], out[o + k], e);
      return out;
    }
    // Close enough for a finer grid (or far enough for a coarser one)?
    function refine() {
      if (here) [here, ...around].forEach((a) => {
        const l = a.homesLayer;
        if (l && (l.t >= 0.6 || !(blend > 0)) && levelAt(a, soon()) !== a.level) settleOne(a, blend > 0 ? 380 : 0);
      });
    }

    setup();
    big = layer(N, (i) => L.cells[i].b[COL.m]);
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => {
      setup();
      [...both(), ...(table.ring || []), ...gone, ...around.map((a) => a.homesLayer), here && here.homesLayer].forEach((l) => l && l.make());
      stale = true;
      redraw();
    });

    const zoomBy = (k, px, py) => {
      if (flying()) grab();
      const by = anchor || held;
      let g = by && near(by.x, px, 2) && near(by.y, py, 2) ? by.g : null;
      if (!g) (loose(), touch(px, py), (g = ground(px, py)));
      const c = { ...cam, d: goal.d * k };
      limits(c);
      if (c.d > whole) seats();
      anchor = { x: px, y: py, g };
      goal = { ...goal, d: c.d, tilt: clamp(goal.tilt + lean(c.d) - lean(goal.d), 0, 62 * RAD) };
      redraw();
    };

    return {
      show, open, close, enter, exit, blockIn: (x, y) => !!blockAt(x, y), recolour, pick, codeAt, redraw, project, ground, zoomBy,
      world: P,
      sight, // the worlds in the corner: from now on they are there
      speck() { if (stat && specks) (specks.set("b", speckle()), (specks.t = 1), redraw()); }, // one has changed (w.hidden)
      // Another world takes over the picture, or gives it back. The camera, and
      // what it holds on to, goes from one to the other: k = how many blocks here are one there.
      state: () => ({ cam, goal, anchor, held, glide }),
      adopt(q, move) {
        const to = (c) => ({ ...c, ...move(c.x, c.y, c.z || 0, c.d) }), hold = (a) => a && { ...a, g: (({ x, y }) => [x, y])(move(...a.g, 0, 1)) };
        stop("cam");
        (cam = to(q.cam)), (goal = to(q.goal)), (anchor = hold(q.anchor)), (held = hold(q.held)), (glide = q.glide);
        rode = grown && blendAll(cam.d) > 0 ? steep() * landed(cam.x, cam.y) : 0;
      },
      // Only a picture from here: the camera belongs to the other one.
      mirror(q, move) {
        this.adopt({ ...q, goal: q.cam, anchor: null, held: null }, move);
        asleep = false;
        if (raf) cancelAnimationFrame(raf);
        frame(performance.now());
      },
      sleep() { asleep = true; if (raf) cancelAnimationFrame(raf), (raf = 0); hotT = 0; hot = hotHome = -1; tweens.splice(0).forEach((w) => { w.step(1); if (w.done) w.done(); }); },
      wake() { asleep = false; stale = true; redraw(); },
      clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
      cam: () => cam,
      whole: () => whole,
      // The round table: how much of it you see (0–1), and its slides.
      out: () => outward(cam.d),
      lay: () => seats(),
      seatAt,
      number: () => table.at,
      // Where a slide's name goes, in the picture, and how wide the slide is there.
      name(i, c = cam, w = W, h = H) {
        const face = faces(outward(c.d)), a = angleOf(i), [x0, y0, x1] = TABLE.SLIDE, at = (x, y) => project([...TABLE.seat([x, y], a, face), -1.4], c, w, h);
        const [l, r] = [at(x0, y0 + 9), at(x1, y0 + 9)];
        return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, Math.hypot(r[0] - l[0], r[1] - l[1])];
      },
      hotSeat(i) {
        if (i === table.hot) return;
        const from = table.hotT;
        if (i >= 0) (table.hot = i), tween("hotSeat", 140, (t) => (table.hotT = mix(from, 0.35, t)));
        else tween("hotSeat", 180, (t) => (table.hotT = from * (1 - t)), () => (table.hot = -1));
      },
      all() { if (table.all) seats(), fly({ ...table.all }, Dash.motion.reduced() ? { ms: 0 } : {}); },
      // Turned by hand: as many slides as it has gone since, and then let go.
      spin(by) { if (!table.go) stop("turn"), (table.turn = table.at - by), (stale = true), redraw(); },
      unspin() { const from = table.turn; tween("turn", 260, (t) => { table.turn = mix(from, table.at, t * (2 - t)); stale = true; }); },
      patch: finest,
      stack: () => stack,
      blend: () => blend,
      moves: (names) => { if (names) bag = names.map((n) => MOVES.find((m) => m.name === n)); return MOVES.map((m) => m.name); }, // what comes next (for testing)
      area: () => here,
      slab: () => slab(),
      middle,
      top: (x, y) => heightOf(surface(x, y), x, y), // the top of the block there
      high: standing, // how high the ground lies on a place, in the picture as it is now
      asking: () => !!ASK.wait,
      stat: () => stat,
      enterAt,
      flying,
      busy: () => tweens.some((w) => w.id === "fly" || w.id === "bias"),
      moving: () => !settled(),
      size(w, h) {
        const first = !W, atHome = first || (!flying() && nearHome());
        W = w;
        H = h;
        if (!w) return;
        mid = wholeView();
        whole = mid.d;
        const all = table.all && near(goal.d / table.all.d, 1, 0.02);
        if (P.table) table.all = { ...fit(TABLE.points, { yaw: 0, tilt: TABLE.TILT * RAD }, W, H, [12, 20, 12, 34]), z: 0 };
        if (all) (cam = { ...table.all, yaw: cam.yaw }), (goal = { ...cam });
        const v = homeView();
        if (here) (here.far = v.d), around.forEach((a) => (a.far = homeView(w, h, a).d));
        if (atHome) {
          cam = { z: 0, ...v };
          goal = { ...cam };
        }
        pixels();
        // Right away: changing the size empties the canvas.
        if (raf) cancelAnimationFrame(raf);
        frame(performance.now());
      },
      // Fades the other municipalities: a little under the pointer, so the map
      // still reads, and more from the list. Close by the one pointed at gets darker.
      hot(m, much = 0.3) {
        if (m === hot || (m < 0 && hot < 0)) return;
        const from = hotT;
        if (m >= 0) {
          hot = m;
          hotHome = -1;
          tween("hot", 140, (t) => (hotT = from + (much - from) * t));
        } else tween("hot", 200, (t) => (hotT = from * (1 - t)), () => (hot = -1));
      },
      hotHome(i, area = here) {
        if (i === hotHome && (i < 0 || area === hotArea)) return;
        hotHome = i;
        hotArea = i < 0 ? null : area;
        hot = -1;
        if (i >= 0) tween("hot", 140, (t) => (hotT = t));
        redraw();
      },
      around: () => around,
      choose(i) { sel = i; redraw(); },
      /* Dragging: the ground follows the pointer, and glides on when it lets go. */
      grab(px, py) { grab(px, py); glide = 28; },
      pan(from, px, py) {
        const g = ground(px, py, goal);
        goal.x += from[0] - g[0];
        goal.y += from[1] - g[1];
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
      goal: () => goal,
      turn(yaw, tilt) {
        if (flying()) grab();
        loose();
        goal.yaw = yaw;
        goal.tilt = tilt;
        limits(goal);
        redraw();
      },
      shift(dx, dy) { // by a share of the picture (the arrow keys)
        if (flying()) grab();
        loose();
        const s = (goal.d / F) * 2, [c, n] = [Math.cos(goal.yaw), Math.sin(goal.yaw)];
        glide = 90;
        goal.x += (dx * c - dy * n) * s;
        goal.y += (dx * n + dy * c) * s;
        limits(goal);
        redraw();
      },
      home() { fly(homeView()); },
      straight() { fly({ ...goal, yaw: 0, tilt: lean(goal.d) }, { ms: 500 }); },
      nearHome,
      // Flies to one home, in the part of the picture a panel of this width
      // leaves free. Without closer: only when the panel would hide it.
      visit(i, cover, closer) {
        const h = here && here.homes[i];
        if (!h || !h.at) return;
        const [px] = project(middle(h));
        if (!closer && px > 30 && px < W - cover - 30) return;
        const d = closer ? Math.min(cam.d, here.far * 0.2) : cam.d, c = { x: h.at[0], y: h.at[1], d, yaw: cam.yaw, tilt: cam.tilt };
        const s = ((cover / 2) * d) / ((F * H) / 2);
        c.x += Math.cos(c.yaw) * s;
        c.y += Math.sin(c.yaw) * s;
        fly(c, { ms: Dash.motion.reduced() ? 0 : 800 });
      },
      // Light or dark: the same picture in the other colours.
      repaint(homes) {
        ramps = {};
        grounds = null;
        epoch++;
        if (!stat) return;
        if (table.ring) table.ring.forEach((l, i) => { const [blank, full] = seated(STATS[i]); l.set("b", full); l.set("a", blank); });
        if (here && homes) (here.homes = homes), around.forEach((a) => (a.homes = hooks.homes(a.code)));
        restyle(0);
        settle(0);
        redraw();
      },
      // The map as it stands, drawn again in another shape (the download).
      picture(b, scale, write) {
        const keep = [canvas.width, canvas.height, sel];
        const out = document.createElement("canvas");
        out.width = canvas.width = Math.max(1, Math.round(b.w * scale));
        out.height = canvas.height = Math.max(1, Math.round(b.h * scale));
        sel = -1;
        const c = nearHome() ? (here ? homeView(b.w, b.h) : fit(L.points, HOME, b.w, b.h)) : { ...cam, d: cam.d * Math.max(1, W / H / (b.w / b.h)) };
        try {
          draw(b.w, b.h, c);
          const ctx = out.getContext("2d");
          ctx.drawImage(canvas, 0, 0);
          if (write) (ctx.scale(scale, scale), write(ctx, (p) => project(p, c, b.w, b.h), b, c));
        } finally {
          [canvas.width, canvas.height, sel] = keep;
          if (W) draw(W, H);
        }
        return { image: out, w: b.w, h: b.h };
      },
    };
    function nearHome() {
      const v = homeView();
      return near(goal.d / v.d, 1, 0.02) && Math.hypot(goal.x - v.x, goal.y - v.y) < v.d * 0.01 && near(goal.yaw, v.yaw, 0.01) && near(goal.tilt, v.tilt, 0.01);
    }
  }

  /* ---------- Words ---------- */

  function labels(s) {
    if (s.labels) return s.labels;
    const t = s.breaks.map(s.tick);
    // Whole numbers: 3, 6 -> "3–5"; others: "2 to 3".
    const mid = (x, i) => (s.whole ? x + "–" + s.tick(s.breaks[i + 1] - 1) : x + " to " + t[i + 1]);
    return ["Under " + t[0], ...t.slice(0, -1).map(mid), t.at(-1) + " or more"];
  }

  function sourceHtml(s) {
    const d = D();
    const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const link = (url, text) => '<a href="' + url + '" target="_blank" rel="noopener">' + text + "</a>", fd = (t) => "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=" + t;
    if (s.source === "pay")
      return (
        "<span><b>Source:</b> " + link(fd("BM010"), "Finans Danmark BM010") + " (sale prices), Statistics Denmark " + link("https://www.statbank.dk/BOL103", "BOL103") + " (home sizes) and " + link("https://www.statbank.dk/INDKF122", "INDKF122") + " (incomes). <b>Period:</b> Q3 2026, or the four quarters up to it where fewer than 50 homes were sold. " +
        "A typical home is the median size of the homes people live in there times the average sale price per m². The median couple is the one in the middle of all couples there, with or without children, by both incomes together before tax (2025, raised with average pay since); where that is over 1 million kr it is an estimate" +
        (s.id === "extra" ? ". Income needed: a 30-year fixed-rate loan for 80% of the price, and the taxes on the home, take 30% of it; the same sum as under Housing appreciation" : "") +
        ". Houses, but apartments in Copenhagen, Frederiksberg, Aarhus, Aalborg and Odense.</span>"
      );
    const [src, period] =
      s.source === "homes"
        ? ['<a href="https://www.boligsiden.dk" target="_blank" rel="noopener">Boligsiden</a> and the estate agents\' own sites', day(d.dates[0]).replace(/ \D+$/, "") + " to " + day(d.dates[1]) + " " + d.dates[1].slice(0, 4)]
        : [link(fd(s.id === "days" ? "BM030" : "BM010"), "Finans Danmark " + (s.id === "days" ? "BM030" : "BM010")), s.id === "since" ? "the four quarters up to Q2 2026 against the year 2000" : "Q3 2025 to Q2 2026"];
    return (
      "<span><b>Source:</b> " + src + ". <b>Period:</b> " + period + ". Villas and terraced houses, but apartments in Copenhagen, Frederiksberg, Aarhus, Aalborg and Odense." +
      (s.id === "since" ? " Ærø has no published price for 2000." : "") +
      "</span>"
    );
  }

  /* ---------- On the page ---------- */

  const SVG = (d) => '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '"/></svg>';

  // Puts the map into `stage`. js/housing.js tells it what to show and hears
  // what is picked through hooks:
  //   area(code, quiet)   a municipality or district was clicked; quiet: you
  //                are in it already, by scrolling
  //   out(quiet)   back on the map of Denmark
  //   homes(code)  its homes for sale: [{ id, lon, lat, color }]
  //   outline(code)   its outline: rings of [lon, lat]
  //   home(id)     a home was clicked
  //   world(w)     you are in Greenland or on the Faroe Islands now (js/housing-north.js); null: back in Denmark
  //   homeTip(id, code), areaTip(code)   HTML for the box at the pointer
  function mount(stage, hooks) {
    stage.classList.add("hb-stage");
    stage.insertAdjacentHTML(
      "afterbegin",
      `<canvas tabindex="0" role="application"></canvas>
      <div class="hb-names hb-streets" aria-hidden="true"></div>
      <div class="hb-names" aria-hidden="true"></div>
      <span class="hb-island" hidden>Bornholm</span>
      <span class="hb-pin" hidden></span>
      <button type="button" class="hb-back" hidden>← All of Denmark</button>
      <p class="hb-help"></p>
      <div class="hb-key"><p></p><div class="hb-ramp"></div></div>
      <div class="hb-buttons" role="group" aria-label="Move the map">
        <button type="button" data-do="in" aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" data-do="out" aria-label="Zoom out" title="Zoom out">−</button>
        <button type="button" data-do="fit" aria-label="Show the whole map" title="Show the whole map">${SVG("M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4")}</button>
        <button type="button" data-do="north" class="hb-north" aria-label="Turn north up" title="Turn north up"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="n" d="M8 1.5 11 8H5z"/><path d="M8 14.5 5 8h6z"/></svg></button>
      </div>
      <div class="hb-names hb-slides" aria-hidden="true">${STATS.map((s) => "<span>" + esc(s.label) + "</span>").join("")}</div>
      <div class="hb-turn" role="group" aria-label="Turn the round table with all the maps">
        <button type="button" data-way="-1">${SVG("M10 3 5 8l5 5")}</button>
        <button type="button" data-do="all" aria-pressed="false"><svg viewBox="0 0 16 16" aria-hidden="true">${STATS.map((_, i) => '<circle cx="' + (8 + 5.4 * Math.sin(i * Dash.housingTable.STEP)).toFixed(2) + '" cy="' + (8 + 5.4 * Math.cos(i * Dash.housingTable.STEP)).toFixed(2) + '" r="1.9"/>').join("")}</svg><span>All ${ALL} maps</span></button>
        <button type="button" data-way="1">${SVG("m6 3 5 5-5 5")}</button>
      </div>
      <div class="hb-tip" hidden></div>`
    );
    const $ = (q) => stage.querySelector(q);
    const canvas = $("canvas"), tip = $(".hb-tip"), island = $(".hb-island"), names = $(".hb-names:not(.hb-streets, .hb-slides)"), signs = $(".hb-streets"), needle = $(".hb-north svg");
    let view = null, stat = STATS[0].id, mouse = null, drag = null, spans = [], cover = 0;
    let begun = false, main = null, now = null; // Denmark's drawing, and the world in the corner you are in: one of eggs
    const eggs = []; // { w: the world, view: its drawing, canvas }

    /* ----- The round table: js/housing-table.js ----- */

    const turner = $(".hb-turn"), allMaps = $('[data-do="all"]'), slides = [...$(".hb-slides").children];
    const beside = (way) => STATS[(STATS.findIndex((s) => s.id === stat) + way + STATS.length) % STATS.length];
    turner.querySelectorAll("[data-way]").forEach((b) => b.addEventListener("click", () => { const way = +b.dataset.way; play(false); pick(beside(way).id, { side: way }); }));
    // The names on the slides, once you see them from far enough.
    function plaques() {
      const on = now ? 0 : clamp((view.out() - 0.55) / 0.35, 0, 1);
      $(".hb-slides").style.opacity = on.toFixed(2);
      if (on) slides.forEach((el, i) => {
        const [x, y, w] = view.name(i);
        el.style.transform = "translate(-50%,-50%) translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + clamp(w / 150, 0.6, 1.5).toFixed(3) + ")";
      });
    }

    // Everything on the map that belongs to only one end of the zoom fades with it.
    let shown = "";
    const key = $(".hb-key"), help = $(".hb-help"), back = $(".hb-back");
    function fade() {
      const area = view.area(), out = area ? view.blend() : 0, close = out > 0.5, far = !now && view.out() > 0.5, mark = String(close) + far + (now ? now.w.id : "");
      key.style.opacity = clamp(1 - out * 2, 0, 1).toFixed(2);
      turner.style.opacity = key.style.opacity;
      turner.hidden = close;
      back.style.opacity = now ? 1 : clamp(out * 2 - 1, 0, 1).toFixed(2);
      help.style.opacity = clamp(Math.abs(out - 0.5) * 4, 0, 1).toFixed(2);
      if (shown === mark) return;
      shown = mark;
      back.hidden = !close && !now;
      allMaps.hidden = !!now;
      allMaps.setAttribute("aria-pressed", String(far));
      allMaps.querySelector("span").textContent = far ? "Back to the map" : "All " + ALL + " maps";
      help.textContent = far ? "Click a map to go to it. Drag to turn the table, scroll to zoom in." : close ? "Click a home for the full calculation. Drag to move, scroll to zoom, right-drag to turn." : (SET ? SET.help : "Click or scroll into " + (now ? "an area" : "a municipality") + " to see its homes for sale.") + " " + (now ? "Drag to move, right-drag to turn." : "Scroll out for all " + ALL + " maps.");
      stage.classList.toggle("is-area", close);
    }
    const write = () => {
      const s = statOf(stat);
      $(".hb-key p").textContent = s.key;
      $(".hb-ramp").innerHTML = list("--hb-" + (s.ramp || s.id)).map((c, i) => '<span><i style="background:' + c + '"></i>' + (i ? esc(s.tick(s.breaks[i - 1])) : "") + "</span>").join("");
      shown = "";
      if (view) fade();
      else (key.hidden = true), (back.hidden = true), (turner.hidden = true);
      turner.querySelectorAll("[data-way]").forEach((b) => { b.title = (b.dataset.way > 0 ? "Next: " : "Back to ") + beside(+b.dataset.way).label; b.setAttribute("aria-label", b.title); });
    };

    // The names of an area's towns: the biggest five, and more as you come
    // closer, so they don't hide the homes.
    function towns() {
      const area = view.area();
      if (names.at !== area) {
        names.at = area;
        names.style.opacity = 0;
        names.innerHTML = area ? area.names.map((n) => "<span>" + esc(n.name) + "</span>").join("") : "";
        spans = area ? [...names.children].map((el, i) => ({ el, at: area.names[i].at, w: el.offsetWidth / 2 + 8 })) : [];
      }
      const W = stage.clientWidth - cover, H = stage.clientHeight, put = [], out = area ? view.blend() : 0;
      names.style.opacity = clamp((out - 0.6) / 0.4, 0, 1).toFixed(2);
      signs.style.opacity = names.style.opacity;
      const most = area ? Math.round(5 * (area.far / view.cam().d) ** 1.5) : 0;
      spans.forEach((s) => {
        const [x, y] = view.project([...s.at, 1.2 * view.slab() + view.high(...s.at)]);
        const free = put.length < most && x > s.w && x < W - s.w && y > 30 && y < H - 12 && !put.some((p) => Math.abs(p.x - x) < p.w + s.w && Math.abs(p.y - y) < 24);
        if (free) put.push({ x, y, w: s.w });
        s.el.classList.toggle("is-on", free);
        s.el.style.transform = "translate(-50%,-50%) translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      });
      streets(area, W, H, put);
    }
    // Street names along the streets and house numbers, close up: which fit in
    // the picture, the main streets first. put = the places taken already.
    const widths = new Map(), ruler = document.createElement("canvas").getContext("2d");
    function wide(t) {
      if (!widths.has(t)) (ruler.font = "500 11px " + getComputedStyle(names).fontFamily), widths.set(t, ruler.measureText(t).width);
      return widths.get(t);
    }
    function plates(area, project, W, H, put) {
      const f = area && (view.patch() || {}).signs, out = [];
      if (!f || !f.names || !(view.blend() > 0.6)) return out;
      const on = (x, y, k = 1) => [x, y, view.slab() * k + view.high(x, y)], taken = put.map((p) => [p.x, p.y, p.w, 12]), seen = {};
      // Never across a home.
      if (f.names.length) [area, ...view.around()].forEach((a) => a.hs && a.homes.forEach((h) => { if (!h.at) return; const m = view.middle(h, a), [x, y] = project(m); if (x > 0 && x < W && y > 0 && y < H) { const r = Math.abs(project([m[0] + a.hs / 2, m[1], m[2]])[0] - project([m[0] - a.hs / 2, m[1], m[2]])[0]) / 2; taken.push([x, y, r, r]); } }));
      const free = (x, y, a, b) => !taken.some((t) => Math.abs(t[0] - x) < t[2] + a && Math.abs(t[1] - y) < t[3] + b);
      for (const [name, x0, y0, x1, y1] of f.names) {
        if (out.length > 45) break;
        const [mx, my] = project(on((x0 + x1) / 2, (y0 + y1) / 2));
        if (!(mx > 20 && mx < W - 20 && my > 20 && my < H - 20)) continue;
        const [ax, ay] = project(on(x0, y0)), [bx, by] = project(on(x1, y1)), w = wide(name);
        if (Math.hypot(bx - ax, by - ay) < w * 0.8) continue;
        let turn = Math.atan2(by - ay, bx - ax);
        if (Math.cos(turn) < 0) turn += Math.PI;
        const a = (Math.abs(Math.cos(turn)) * w) / 2 + 6, b = (Math.abs(Math.sin(turn)) * w) / 2 + 8;
        if (mx < a || mx > W - a || my < b || my > H - b || (seen[name] || []).some((p) => Math.hypot(p[0] - mx, p[1] - my) < 260) || !free(mx, my, a, b)) continue;
        (seen[name] = seen[name] || []).push([mx, my]);
        taken.push([mx, my, a, b]);
        out.push({ t: name, x: mx, y: my, turn, g: [(x0 + x1) / 2, (y0 + y1) / 2], k: 1 });
      }
      for (const [t, x, y] of f.numbers) {
        if (out.length > 150) break;
        const [px, py] = project(on(x, y, 1.8)), w = wide(t) / 2;
        if (px < w || px > W - w || py < 8 || py > H - 8 || !free(px, py, w + 3, 7)) continue;
        taken.push([px, py, w + 3, 7]);
        out.push({ t, x: px, y: py, turn: 0, number: true, g: [x, y], k: 1.8 });
      }
      return out;
    }
    let laid = null;
    function streets(area, W, H, put) {
      const now = performance.now(), key = area && area.code + (view.patch() || {}).id + W;
      if (view.flying()) laid = null;
      else if (!laid || !view.moving() || now - laid.at > 140 || laid.key !== key) laid = { at: now, key, list: plates(area, view.project, W, H, put) };
      else laid.list.forEach((p) => ([p.x, p.y] = view.project([p.g[0], p.g[1], view.slab() * p.k + view.high(p.g[0], p.g[1])])));
      const list = laid ? laid.list : [];
      while (signs.children.length < list.length) signs.append(document.createElement("span"));
      [...signs.children].forEach((el, i) => {
        const p = list[i];
        el.hidden = !p;
        if (!p) return;
        if (el.textContent !== p.t) el.textContent = p.t;
        el.classList.toggle("is-number", !!p.number);
        el.style.transform = "translate(-50%,-50%) translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + p.turn.toFixed(3) + "rad)";
      });
    }

    try {
      view = main = scene(canvas, listener(() => main));
    } catch (e) {
      console.error(e);
      view = null;
    }
    // What a drawing tells the page, as long as it is the one on show.
    function listener(me) {
      return {
        outline: hooks.outline,
        homes: hooks.homes,
        frame(ink, settled) {
          if (me() !== view) return;
          const cam = view.cam(), c = layout().frame[0];
          island.hidden = ink < 0.3;
          if (!island.hidden) { const p = view.project([c[0], c[1], 0]); island.style.transform = "translate(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px)"; }
          needle.style.transform = "rotate(" + ((cam.yaw * 180) / Math.PI).toFixed(2) + "deg)";
          stage.classList.toggle("is-close", cam.d < view.whole() * 0.9 || view.out() > 0.15); // the words get paper behind them
          stage.classList.toggle("is-flying", view.flying());
          fade();
          plaques();
          towns();
          wave();
          follow(settled);
          if (settled && mouse && !drag) point();
          if (now) shore();
          else corner();
        },
        arrived() {},
      };
    }

    /* ----- The worlds in the corner (js/housing-north.js) ----- */

    // From afar they are specks on Denmark's own map. Come closer and each one
    // is drawn on a canvas of its own on top, by the same camera (mirror()), so
    // it slides and grows with everything else. Closer still, it takes over:
    // from then on you zoom, drag and click there, as in Denmark.
    const into = (w) => (x, y, z, d) => ({ x: (x - w.spot[0]) / w.scale, y: (y - w.spot[1]) / w.scale, z: z / w.scale, d: d / w.scale });
    const outOf = (w) => (x, y, z, d) => ({ x: w.spot[0] + x * w.scale, y: w.spot[1] + y * w.scale, z: z * w.scale, d: d * w.scale });
    function hatch() {
      script("js/data/housing-north.js?v=1").then(() => script("js/housing-north.js?v=2")).then(() => {
        Dash.housingNorth.worlds().forEach((w) => eggs.push({ w }));
        main.sight(eggs.map((e) => e.w));
      }).catch(() => {}); // then it stays Denmark alone
    }
    // The size, number and colours the page has now.
    function dress(v) {
      const is = (v.is = v.is || {}), W = stage.clientWidth, H = stage.clientHeight, mode = document.documentElement.dataset.mode;
      if (is.W !== W || is.H !== H) (is.W = W), (is.H = H), v.size(W, H);
      if (is.mode !== mode) { if (is.mode != null) v.repaint(null); is.mode = mode; }
      if (v !== main || begun) if (v.stat() !== statOf(stat)) v.show(statOf(stat), { still: true });
    }
    function lay(e) {
      if (e.view || e.failed) return;
      e.canvas = document.createElement("canvas");
      e.canvas.className = "hb-egg";
      e.canvas.setAttribute("aria-hidden", "true");
      e.canvas.style.opacity = 0;
      canvas.after(e.canvas);
      try { e.view = scene(e.canvas, listener(() => e.view), e.w); } catch (x) { console.error(x); }
      if (!e.view) return (e.failed = true), e.canvas.remove();
      e.view.sleep();
      dress(e.view);
    }
    // How much of the picture's height it fills.
    const share = (e, d) => (e.w.tall * F) / (2 * d);
    function corner() {
      const { cam, goal } = main.state(), W = stage.clientWidth, H = stage.clientHeight;
      for (const e of eggs) {
        const part = share(e, cam.d), [x, y] = part > 0.05 ? main.project([...e.w.spot, 0]) : [-1e4, 0], room = part * H;
        const near = part > 0.05 && x > -room && x < W + room && y > -room && y < H + room;
        if (near) lay(e);
        const on = near && e.view ? clamp((part - 0.14) / 0.12, 0, 1) : 0, hidden = on >= 1;
        if (e.view) {
          if (on > 0) (dress(e.view), e.view.mirror(main.state(), into(e.w)));
          else if (e.on) e.view.sleep();
          e.on = on;
          e.canvas.style.opacity = on.toFixed(3);
        }
        if (!!e.w.hidden !== hidden) (e.w.hidden = hidden), main.speck();
        if (hidden && !main.flying() && !asked) {
          const at = into(e.w), c = at(cam.x, cam.y, 0, cam.d), whole = e.view.whole();
          if (c.d < 1.25 * whole && goal.d / e.w.scale < 1.3 * whole && Math.hypot(c.x, c.y) < 150) return ashore(e);
        }
      }
    }
    // Into one of them.
    function ashore(e) {
      const from = main.state();
      hide();
      e.view.wake();
      e.view.adopt(from, into(e.w));
      eggs.forEach((o) => { if (o === e || !o.view) return; o.view.sleep(); o.on = 0; o.canvas.style.opacity = 0; });
      e.canvas.style.opacity = 1;
      main.exit();
      main.sleep();
      main.clear();
      change(e, into(e.w));
    }
    // Back on the map of Denmark, where they are only specks.
    function aboard() {
      const e = now, from = e.view.state();
      hide();
      e.view.exit();
      e.view.sleep();
      main.wake();
      main.adopt(from, outOf(e.w));
      e.on = 1;
      change(null, outOf(e.w));
      dress(main);
    }
    function change(e, move) {
      now = e;
      view = e ? e.view : main;
      page = coming = null;
      island.hidden = true;
      if (drag && drag.on) { const g = move(...drag.ground, 0, 1); drag.ground = [g.x, g.y]; drag.trail = []; }
      write();
      hooks.world(e ? e.w : null);
      view.redraw();
    }
    // Far enough out again?
    function shore() {
      const { cam, goal } = view.state(), whole = view.whole();
      if (!view.flying() && !asked && goal.d > 1.35 * whole && cam.d > 1.1 * whole) aboard();
    }
    if (!view) {
      stage.querySelectorAll("canvas, .hb-buttons, .hb-help, .hb-back").forEach((el) => el.remove());
      stage.insertAdjacentHTML("afterbegin", '<p class="hb-none">This browser can\'t draw the 3D blocks. Everything else on the page still works.</p>');
    }

    /* ----- The pointer ----- */

    // Pointed at for a moment: fetch its land, so a click goes straight in.
    let pointed = 0;
    const has = (code) => view.world.has(code), fetchLand = (code) => view.world.fetchLand(code);
    const soon = (code) => { if (NEAREST) return; clearTimeout(pointed); if (!has(code)) pointed = setTimeout(() => fetchLand(code).catch(() => {}), 90); };

    // A map without a close-up: the municipality you chose stays marked, with its name.
    let pinned = null;
    const flag = $(".hb-pin");
    function pin(code) {
      const M = D().munis, i = M.findIndex((m) => m.code === code);
      pinned = null;
      if (i >= 0) {
        const own = layout().cells.filter((q) => q.b[COL.m] === i), x = own.reduce((t, q) => t + q.x, 0) / own.length;
        // Over its northernmost block, so the name hides as little of it as can be.
        const north = (q) => q.y - 0.3 * Math.abs(q.x - x), q = own.reduce((a, b) => (north(b) > north(a) ? b : a));
        pinned = { code, i, at: [q.x, q.y] };
        flag.textContent = M[i].name;
      }
      flag.hidden = !pinned;
      if (!view) return;
      hide();
      view.redraw();
    }
    function wave() { // its name goes along with the map
      if (!pinned) return;
      const [x, y] = view.project([...pinned.at, view.top(...pinned.at)]), w = flag.offsetWidth / 2 + 4;
      flag.style.opacity = view.out() > 0.3 || view.busy() ? 0 : 1;
      flag.style.transform = "translate(-50%,-100%) translate(" + clamp(x, w, stage.clientWidth - w).toFixed(1) + "px," + (y - 10).toFixed(1) + "px)";
    }

    function hide() {
      tip.hidden = true;
      canvas.style.cursor = "";
      if (view) (view.hotHome(-1), view.hot(pinned ? pinned.i : -1, 0.45), view.hotSeat(-1));
    }
    function point() {
      const { x, y } = mouse;
      // From afar you point at whole maps.
      if (!now && view.out() > 0.25) {
        const i = view.busy() || view.flying() ? -1 : view.seatAt(x, y);
        if (i !== view.pointed) hide();
        if ((view.pointed = i) >= 0) (view.hotSeat(i), (canvas.style.cursor = "pointer"));
        return;
      }
      view.pointed = null;
      const over = view.busy() || view.flying() ? null : view.pick(x, y), area = view.blend() > 0.5 ? view.area() : null;
      if (!over) return hide();
      const own = area && over.code === area.code;
      if (over.home != null) {
        view.hotHome(over.home, over.area);
        tip.innerHTML = hooks.homeTip(over.area.homes[over.home].id, over.area.code);
      } else if (area) {
        view.hotHome(-1);
        if (own) return hide();
        view.hot(over.muni);
        soon(over.code);
        tip.innerHTML = hooks.areaTip(over.code);
      } else {
        const s = statOf(stat), { D, valueOf, total, unit } = view.world, m = D().munis[over.muni], v = valueOf(s, over.block), all = total(s, m);
        view.hot(over.muni);
        soon(over.code);
        tip.innerHTML =
          "<b>" + esc(m.name) + "</b><dl>" +
          (s.block ? "<dt>" + (over.fine ? "Around here" : "This block") + "</dt><dd>" + (v == null ? "No number" : esc(s.text(v))) + "</dd><dt>Whole " + unit + "</dt><dd>" + (all == null ? "No number" : esc(s.text(all))) + "</dd>" : "<dt>" + esc(s.label) + "</dt><dd>" + (all == null ? "No number" : esc(s.text(all))) + "</dd>" + (s.more && all != null ? s.more(m).map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") : "")) +
          "</dl><span>" + (SET ? esc(SET.foot(m, pinned && pinned.code === m.code)) : num(m.homes) + (m.any ? (m.homes === 1 ? " home" : " homes") : m.flat ? " apartments" : " houses") + " for sale. Click to go in.") + "</span>";
      }
      canvas.style.cursor = "pointer";
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight, W = stage.clientWidth, H = stage.clientHeight;
      tip.style.transform = "translate(" + Math.round(x + 18 + w > W - cover ? Math.max(4, x - w - 14) : x + 18) + "px," + Math.round(clamp(y - h / 2, 4, H - h - 4)) + "px)";
    }

    const spot = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // Zooms at a point. That is all: which municipality you are in follows from
    // where you are (follow()), and the page around the map catches up when the
    // map is at rest, so nothing gets in the way of the movement.
    let chosen = false; // on the way in from all the maps, to the one pointed at
    let inward = null, free = false; // zooming in: where the pointer is; may the next municipality take over? Not on the way out
    function zoom(k, x, y) {
      hide();
      // Out at sea next to an island that has just appeared: towards the island.
      if (now && k < 1 && view.cam().d > 0.1 * view.whole() && !view.codeAt(...view.ground(x, y))) {
        const W = stage.clientWidth, H = stage.clientHeight, p = view.project([0, 0, 0]);
        [x, y] = p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H ? p : [W / 2, H / 2];
      }
      // In from all of them: to the one you point at as you begin. The maps move
      // under the pointer after that, so it isn't asked again until the map rests.
      const fresh = k < 1 && !chosen;
      chosen = k < 1;
      if (fresh && !now && view.out() > 0.25 && !view.busy() && !asked) {
        const i = view.seatAt(x, y);
        if (i >= 0 && i !== view.number()) { play(false); pick(STATS[i].id); }
      }
      inward = k < 1 ? [x, y] : null;
      free = k < 1;
      view.zoomBy(k, x, y);
    }
    let coming = null, page = null, resting = 0;
    function follow(settled) {
      const area = view.area(), d = view.cam().d, whole = view.whole();
      clearTimeout(resting);
      if (NEAREST && settled) chosen = false;
      if (NEAREST || asked || view.flying()) return;
      if (area && !view.blend() && d > area.from * 1.03 && !(d < area.far * 1.9)) view.exit();
      else if (d < whole * view.world.gate && (free || !area) && !cover && !(drag && drag.on)) {
        const c = view.cam(), at = inward ? view.ground(...inward) : [c.x, c.y], code = view.codeAt(...at);
        // In a postcode the rest of its city counts as the same place, except another postcode.
        if (code && !(area && (area.code === code || area.code.split("-")[0] === code))) {
          if (d < view.enterAt(code) && (!area || !settled || view.blockIn(...at))) step(code);
          else if (!area && !has(code)) fetchLand(code).catch(() => {});
        }
      }
      if (settled) {
        inward = null;
        chosen = false;
        free = false; // at rest it stays the one it is
        resting = setTimeout(catchUp, 220);
      }
    }
    // Into the municipality under you, without a stop.
    function step(code) {
      const go = () => {
        if (coming !== code) return;
        coming = null;
        if (!view.flying() && !asked) view.enter(code, hooks.homes(code));
        view.redraw();
      };
      if (coming === code) return;
      coming = code;
      if (has(code)) return go();
      fetchLand(code).then(go, () => setTimeout(() => coming === code && (coming = null), 3000));
    }
    // The page's title, numbers and list follow the map.
    function catchUp() {
      const area = view.area(), code = area ? area.code : null;
      if (code === page || asked || view.moving() || (drag && drag.on) || playing) return; // asked: one is still on its way
      turnTo(code);
      if (mouse && !drag) point();
    }
    function turnTo(code) {
      page = code;
      if (code) hooks.area(code, true);
      else hooks.out(true);
    }
    const act = {
      in: () => zoom(0.6, (stage.clientWidth - cover) / 2, stage.clientHeight / 2),
      out: () => zoom(1 / 0.6, (stage.clientWidth - cover) / 2, stage.clientHeight / 2),
      fit: () => (page || view.blend() > 0.5 ? view.home() : now && view.nearHome() ? hooks.out() : view.close()),
      north: () => view.straight(),
      all: () => (view.out() > 0.5 ? view.close() : view.all()),
    };

    if (view) {
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button > 2 || drag) return;
        const turn = e.button > 0 || e.shiftKey || e.ctrlKey || e.metaKey, p = spot(e);
        drag = { id: e.pointerId, turn, ...p, x0: p.x, y0: p.y, trail: [] };
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        const p = spot(e);
        mouse = p;
        if (!drag) return view.moving() && view.busy() ? hide() : point();
        if (e.pointerId !== drag.id) return;
        if (!drag.on) {
          if (Math.hypot(p.x - drag.x0, p.y - drag.y0) < 4) return;
          drag.on = true;
          hide();
          free = true;
          stage.classList.add("is-moving");
          if (drag.turn) view.grab((stage.clientWidth - cover) / 2, stage.clientHeight / 2);
          else view.grab(drag.x0, drag.y0);
          drag.ground = view.ground(drag.x0, drag.y0);
          const g = view.goal();
          drag.at = [g.yaw, g.tilt];
          // From afar you turn the table.
          drag.table = !drag.turn && !now && view.out() > 0.25 && !view.busy() && { by: 0, was: around(p) };
        }
        if (drag.table) {
          const a = around(p), t = Dash.housingTable;
          drag.table.by += t.wrap(a - drag.table.was) / t.STEP;
          drag.table.was = a;
          return view.spin(drag.table.by);
        }
        if (drag.turn) return view.turn(drag.at[0] - (p.x - drag.x0) * 0.006, drag.at[1] - (p.y - drag.y0) * 0.005);
        view.pan(drag.ground, p.x, p.y);
        const g = view.goal();
        drag.trail.push([e.timeStamp, g.x, g.y]);
        while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
      });
      // At which angle around the middle of the table a point is.
      const around = ({ x, y }) => { const g = view.ground(x, y), [cx, cy] = Dash.housingTable.MID; return Math.atan2(g[0] - cx, cy - g[1]); };
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        stage.classList.remove("is-moving");
        if (!d.on) {
          if (e.type !== "pointerup" || d.turn) return;
          // A click.
          mouse = spot(e);
          if (!now && view.out() > 0.25) {
            const i = view.busy() ? -1 : view.seatAt(mouse.x, mouse.y);
            if (i < 0) return;
            hide();
            play(false);
            if (i !== view.number()) pick(STATS[i].id);
            view.close();
            return;
          }
          const over = view.pick(mouse.x, mouse.y), area = view.blend() > 0.5 ? view.area() : null;
          if (!over) return;
          if (over.home != null) {
            const id = over.area.homes[over.home].id, code = over.area.code;
            if (over.area !== view.area()) view.enter(code, hooks.homes(code)); // next door
            if (page !== code) turnTo(code);
            return hooks.home(id);
          }
          if (area && over.code === area.code) return;
          hide();
          if (NEAREST) return pinned && pinned.code === over.code ? hooks.out() : hooks.area(over.code);
          // Next door, close by: only the homes change. From afar: a flight to it.
          if (area && view.cam().d < view.enterAt(over.code) * 0.8) step(over.code);
          else if (page === over.code) view.home();
          else hooks.area(over.code);
          return;
        }
        if (d.table) {
          // Let go: on to the nearest slide, or the next one when it was nearly there.
          const by = -d.table.by, n = Math.abs(by) < 0.2 ? 0 : Math.sign(by) * Math.max(1, Math.round(Math.abs(by))), i = (((view.number() + n) % STATS.length) + STATS.length) % STATS.length;
          if (i === view.number()) return view.unspin();
          play(false);
          return pick(STATS[i].id, { turns: n });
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
      canvas.addEventListener("dblclick", (e) => {
        const p = spot(e), over = view.area() && view.pick(p.x, p.y);
        if (over && over.home == null) zoom(0.5, p.x, p.y);
      });
      canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), p = spot(e);
        zoom(clamp(Math.exp(by * (e.ctrlKey ? 0.01 : 0.0017)), 0.6, 1.7), p.x, p.y);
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
      });
      stage.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (b && b.dataset.do) act[b.dataset.do]();
        else if (b && b.matches(".hb-back")) hooks.out();
      });
    }

    /* ----- Playing all the numbers ----- */

    let timer = 0, playing = false;
    function pick(id, opts = {}) {
      clearTimeout(timer);
      hide();
      stat = id;
      const ready = () => {
        write();
        hooks.stat(statOf(id));
      };
      const landed = () => {
        if (!playing) return;
        timer = setTimeout(() => (stage.offsetParent ? pick(beside(1).id, { side: 1 }) : play(false)), Dash.motion.reduced() ? 4000 : 2400);
      };
      if (view) view.show(statOf(id), { ready, landed, side: opts.side, turns: opts.turns, still: opts.still });
      else {
        ready();
        landed();
      }
    }
    function play(on) {
      if (playing === on) return;
      playing = on;
      clearTimeout(timer);
      hooks.playing(on);
      if (on) pick(beside(1).id, { side: 1 });
    }

    let asked = null; // the area on its way: [code, homes]
    let waiting = null; // asked for before the page had a size
    const api = {
      ok: !!view,
      stat: () => stat,
      playing: () => playing,
      pick: (id) => { play(false); if (id !== stat) pick(id); },
      play,
      // Into an area with its homes for sale: [{ id, lon, lat, color }]. quiet:
      // the map is there already, only the page has caught up.
      open(code, homes, { quiet, ...opts } = {}) {
        if (NEAREST) return pin(code);
        play(false);
        if (!view) return;
        const e = eggs.find((x) => x.w.has(code)) || null;
        if (e !== now) {
          if (now) aboard();
          if (e) { lay(e); if (!e.view) return; dress(e.view); main.adopt(e.view.state(), outOf(e.w)); ashore(e); }
        }
        page = code;
        if (!stage.clientWidth || !view.stat()) return (waiting = [code, homes]);
        if (quiet && view.area() && view.area().code === code) return view.recolour(homes);
        hide();
        coming = null;
        const me = (asked = [code, homes]);
        const go = () => {
          if (asked !== me) return;
          asked = null;
          view.open(code, me[1], opts);
          write();
        };
        if (has(code)) return go();
        fetchLand(code).then(go, () => {
          if (asked !== me) return;
          asked = null;
          help.style.opacity = 1;
          help.textContent = "The close-up map couldn't load. Check your connection and try again.";
        });
      },
      close({ quiet, ...opts } = {}) {
        if (NEAREST) return pin(null);
        page = waiting = asked = coming = null;
        if (!view || quiet) return;
        hide();
        if (now) aboard();
        view.close(opts);
        write();
      },
      homes: (homes) => { if (waiting) waiting[1] = homes; if (asked) asked[1] = homes; else if (view) view.recolour(homes); },
      repaint(homes) { write(); if (view) (((view.is = view.is || {}).mode = document.documentElement.dataset.mode), view.repaint(homes)); },
      // Marks a home and leaves room for its panel; null = none.
      choose(id, opts = {}) {
        const area = view && view.area(), i = area && id != null ? area.homes.findIndex((h) => h.id === id) : -1;
        if (!view) return;
        view.choose(i);
        cover = i < 0 ? 0 : opts.cover || 0;
        stage.style.setProperty("--hb-cover", cover + "px");
        if (i >= 0) view.visit(i, cover, opts.fly);
        if (area) towns();
      },
      // From the list next to the map: the municipality alone.
      light(code) {
        if (!view || now || view.blend() > 0.5) return;
        view.hot(code ? D().munis.findIndex((m) => m.code === code) : -1, 0.72);
      },
      focus: () => view && canvas.focus({ preventScroll: true }),
      label: (text) => view && canvas.setAttribute("aria-label", text),
      picture(b, scale) {
        if (!view) return null;
        const area = view.area();
        if (!now && view.out() > 0.55) return view.picture(b, scale, (ctx, project, box, c) => {
          ctx.textAlign = "center";
          ctx.fillStyle = Dash.cssColor("--pj-ink");
          STATS.forEach((s, i) => {
            const [x, y, w] = view.name(i, c, box.w, box.h), size = 12 * clamp(w / 150, 0.6, 1.5);
            ctx.font = "500 " + size.toFixed(1) + "px " + getComputedStyle(names).fontFamily;
            ctx.fillText(s.label, x, y + size * 0.35);
          });
        });
        return view.picture(b, scale, area && ((ctx, project) => {
          const put = [];
          ctx.font = "500 12px " + getComputedStyle(names).fontFamily;
          ctx.textAlign = "center";
          ctx.lineJoin = "round";
          ctx.lineWidth = 4;
          ctx.strokeStyle = Dash.cssColor("--hb-paper");
          ctx.fillStyle = Dash.cssColor("--text");
          area.names.forEach((n) => {
            const [x, y] = project([...n.at, 1.2 * view.slab() + view.high(...n.at)]), w = ctx.measureText(n.name).width / 2 + 8;
            if (x < w || x > b.w - w || y < 16 || y > b.h - 8 || put.some((p) => Math.abs(p.x - x) < p.w + w && Math.abs(p.y - y) < 24)) return;
            put.push({ x, y, w });
            ctx.strokeText(n.name, x, y + 4);
            ctx.fillText(n.name, x, y + 4);
          });
          ctx.font = "500 11px " + getComputedStyle(names).fontFamily;
          ctx.lineWidth = 3;
          plates(area, project, b.w, b.h, put).forEach((p) => {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.turn);
            ctx.strokeText(p.t, 0, 4);
            ctx.fillText(p.t, 0, 4);
            ctx.restore();
          });
        }));
      },
      get view() { return view; }, // for tests
      world: () => (now ? now.w.id : "dk"),
    };

    write();
    new ResizeObserver(() => {
      if (!view) return;
      dress(view);
      if (!stage.clientWidth || begun) return;
      // Starts when the page first has a size (it can be drawn while hidden).
      begun = true;
      pick(stat, { still: !!waiting });
      if (!SET) setTimeout(hatch, 2500);
      (window.requestIdleCallback || setTimeout)(() => main.lay(), { timeout: 4000 }); // the other five maps, before they are needed
      if (waiting) {
        const [code, homes] = waiting;
        waiting = null;
        api.open(code, homes, { instant: true });
      }
    }).observe(stage);
    if (!view) pick(stat);
    return api;
  }

  return { mount, spot: (lon, lat, code = "") => layout().spot(lon, lat, code), STATS, labels, source: sourceHtml, ramp: (id) => list("--hb-" + (statOf(id).ramp || id)), munis: () => D().munis };
  };
  Dash.housingBlocks = make();
  Dash.housingBlocks.make = make;
})();
