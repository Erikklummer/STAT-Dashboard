/*
 * build-housing-blocks.js — makes js/data/housing-blocks.js and
 * js/data/housing-fine.js, the numbers behind Housing > Map (js/housing-blocks.js).
 *
 *   node tools/build-housing-blocks.js
 *
 * Denmark is cut into squares of CELL metres. Everything comes from the files
 * the Housing pages already use (js/data/housing-<code>.js): the outlines, the
 * homes for sale and Finans Danmark's quarterly tables. Run it again whenever
 * those files change. Writes, per block, its municipality, how many homes for
 * sale stand in it, and the middle asking price per m² and building year of
 * the NEAR homes for sale nearest to it; per municipality, the same numbers
 * for the whole municipality and Finans Danmark's.
 * housing-fine.js has the same in blocks a half, a quarter and (around small
 * municipalities) an eighth as wide, for when you zoom in. Raise FINE_V in
 * js/housing-blocks.js when it changes.
 */
const { fs, path, ROOT, CELL, codes, dataOf, xy, shapes, inside, x0, y1 } = require("./housing-grid.js");
const NEAR = 15; // homes

const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b), n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
};
const mean = (xs) => {
  const s = xs.filter((x) => x != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
};

/* ---------- Municipalities and homes ---------- */

const NAMES = { "København": "Copenhagen" };
const APARTMENTS = new Set(["kbh", "frederiksberg", "aarhus", "aalborg", "odense"]);
const homes = [];
const munis = codes.map((code, i) => {
  const d = dataOf(code);
  const a = d.area;
  const list = d.listings.listings.filter((h) => h.lat && h.lon);
  list.forEach((h) => {
    const [x, y] = xy(h.lon, h.lat);
    homes.push({ x, y, i, price: h.udbudspris && h.m2 ? h.udbudspris / h.m2 : null, year: h.byggeaar || null });
  });
  if (a.kvartaler.at(-1) !== "2026K2") throw new Error(code + ": last quarter is " + a.kvartaler.at(-1));
  const now = mean(a.pris_kr_m2.realiseret_handelspris.slice(-4));
  const then = mean(a.pris_2000_kr_m2.vaerdier);
  const all = d.listings.listings;
  return {
    code, polys: shapes[i].polys, bb: shapes[i].bb,
    name: NAMES[d.navn] || d.navn,
    flat: APARTMENTS.has(code),
    homes: all.length,
    price: Math.round(median(all.filter((h) => h.udbudspris && h.m2).map((h) => h.udbudspris / h.m2))),
    built: Math.round(median(all.filter((h) => h.byggeaar).map((h) => h.byggeaar))),
    // The last four quarters together: one quarter is a handful of sales on a small island.
    days: Math.round(mean(a.salgstid_dage.vaerdier.slice(-4))),
    cut: d.afslag.median_pct,
    since: then && now ? Math.round((now / then) * 100) / 100 : null,
  };
});

/* ---------- The squares ---------- */

const cols = Math.ceil((Math.max(...munis.map((m) => m.bb[2])) - x0) / CELL), rows = Math.ceil((y1 - Math.min(...munis.map((m) => m.bb[1]))) / CELL);
const S = 6; // S × S test points in each square
const share = new Map(); // "col,row" -> Map(muni -> points)
munis.forEach((m, i) => {
  const at = (v) => Math.floor(v / CELL);
  for (let r = at(y1 - m.bb[3]); r <= at(y1 - m.bb[1]); r++)
    for (let c = at(m.bb[0] - x0); c <= at(m.bb[2] - x0); c++) {
      let n = 0;
      for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) if (inside(m, x0 + (c + (a + 0.5) / S) * CELL, y1 - (r + (b + 0.5) / S) * CELL)) n++;
      if (n) {
        const k = c + "," + r;
        if (!share.has(k)) share.set(k, new Map());
        share.get(k).set(i, n);
      }
    }
});
const owner = new Map();
share.forEach((by, k) => {
  const land = [...by.values()].reduce((a, b) => a + b, 0);
  if (land >= (S * S) * 0.45) owner.set(k, [...by].sort((a, b) => b[1] - a[1])[0][0]);
});
// Every municipality gets at least one square: the one it fills the most.
munis.forEach((m, i) => {
  if ([...owner.values()].includes(i)) return;
  const best = [...share].filter(([, by]) => by.has(i)).sort((a, b) => b[1].get(i) - a[1].get(i))[0];
  console.log("own square for", m.name, best[0], "taken from", owner.has(best[0]) ? munis[owner.get(best[0])].name : "the sea");
  owner.set(best[0], i);
});

const cells = [...owner].map(([k, i]) => {
  const [c, r] = k.split(",").map(Number);
  return { c, r, i, n: 0, x: x0 + (c + 0.5) * CELL, y: y1 - (r + 0.5) * CELL };
});
// Homes: counted in the nearest square of their own municipality, so each block adds up.
const byMuni = munis.map((_, i) => cells.filter((q) => q.i === i));
homes.forEach((h) => {
  let best = null, bd = Infinity;
  byMuni[h.i].forEach((q) => {
    const d = Math.max(Math.abs(q.x - h.x), Math.abs(q.y - h.y));
    if (d < bd) (bd = d), (best = q);
  });
  best.n++;
});
// The middle value of the NEAR homes nearest to a square: one pass, keeping the best NEAR.
const nearest = (q, key) => {
  const ds = new Array(NEAR).fill(Infinity), vs = new Array(NEAR).fill(null);
  for (const h of homes) {
    if (h[key] == null) continue;
    const d = (h.x - q.x) ** 2 + (h.y - q.y) ** 2;
    if (d >= ds[NEAR - 1]) continue;
    let j = NEAR - 1;
    for (; j > 0 && ds[j - 1] > d; j--) (ds[j] = ds[j - 1]), (vs[j] = vs[j - 1]);
    ds[j] = d;
    vs[j] = h[key];
  }
  return median(vs);
};
cells.forEach((q) => {
  q.price = Math.round(nearest(q, "price") / 100);
  q.built = Math.round(nearest(q, "year"));
});
cells.sort((a, b) => a.r - b.r || a.c - b.c);
if (homes.length !== cells.reduce((s, q) => s + q.n, 0)) throw new Error("homes lost");

const dates = codes.map((c) => dataOf(c).listings.meta?.hentet).filter(Boolean).sort();
const out = {
  cell: CELL / 1000, origin: [Math.round(x0), Math.round(y1)], near: NEAR, cols, rows, dates: [dates[0], dates.at(-1)], homes: munis.reduce((s, m) => s + m.homes, 0),
  munis: munis.map(({ polys, bb, ...m }) => m),
  // [column, row, municipality, homes for sale, asking price per m² in 100 kr, building year]
  blocks: cells.map((q) => [q.c, q.r, q.i, q.n, q.price, q.built]),
};
const head = `/*
 * housing-blocks.js (data) — the numbers behind Housing > Map
 * (js/housing-blocks.js). Made by tools/build-housing-blocks.js from the
 * homes for sale and Finans Danmark's tables in js/data/housing-<code>.js;
 * don't edit it by hand.
 *   munis   one per municipality: homes for sale, middle asking price per m²
 *           (kr) and building year of those homes; days to sell and the
 *           discount off the asking price (%), last four quarters; since =
 *           sale price per m² now ÷ in 2000. flat: the homes are apartments.
 *   origin  the squares' top left corner, in metres (see xy in the page)
 *   blocks  one per ${CELL / 1000} × ${CELL / 1000} km: [column, row, municipality, homes for
 *           sale in it, middle asking price per m² (100 kr) and building
 *           year of the ${NEAR} nearest homes for sale]
 */
window.Dash = window.Dash || {};
Dash.HOUSING_BLOCKS = `;
fs.writeFileSync(path.join(ROOT, "js/data/housing-blocks.js"), head + JSON.stringify(out) + ";\n");
const range = (k, l = munis) => { const v = l.map((m) => m[k]).filter((x) => x != null).sort((a, b) => a - b); return [0, .1, .25, .5, .75, .9, .97, 1].map((p) => v[Math.floor(p * (v.length - 1))]); };
console.log(cells.length, "blocks", cols, "x", rows, homes.length, "homes with a place of", out.homes, out.dates);
["homes", "price", "built", "days", "cut", "since"].forEach((k) => console.log(k, range(k).join(" "), "missing:", munis.filter((m) => m[k] == null).map((m) => m.name).join()));
["n", "price", "built"].forEach((k) => console.log("block", k, range(k, cells).join(" ")));

/* ---------- Smaller squares, for when you zoom in ---------- */

const FINEST = 8, SUB = 2, SMALL = 110e6; // squares along a big one; test points along a small one; m²: up to this size a municipality gets the finest
const area2 = (m) => Math.abs(m.polys.reduce((t, p) => t + p.reduce((u, ring, i) => { let a = 0; for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) a += ring[j][0] * ring[k][1] - ring[k][0] * ring[j][1]; return u + (i ? -1 : 1) * Math.abs(a / 2); }, 0), 0));
const small = munis.map((m) => area2(m) < SMALL);
// Whose land it is, on a grid of test points: line by line through the outlines.
const n0 = FINEST * SUB, w0 = cols * n0, h0 = rows * n0, step = CELL / n0, dots = new Uint8Array(w0 * h0);
munis.forEach((m, i) => {
  const edges = m.polys.flat().flatMap((ring) => ring.map((a, k) => [a, ring[(k + 1) % ring.length]]));
  const cuts = new Map();
  edges.forEach(([a, b]) => {
    if (a[1] === b[1]) return;
    const [lo, hi] = a[1] < b[1] ? [a, b] : [b, a];
    for (let r = Math.max(0, Math.ceil((y1 - hi[1]) / step - 0.5)); r < h0; r++) {
      const y = y1 - (r + 0.5) * step;
      if (y < lo[1]) break;
      if (y >= hi[1]) continue;
      if (!cuts.has(r)) cuts.set(r, []);
      cuts.get(r).push(lo[0] + ((hi[0] - lo[0]) * (y - lo[1])) / (hi[1] - lo[1]));
    }
  });
  cuts.forEach((xs, r) => {
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil((xs[k] - x0) / step - 0.5)); c < w0 && x0 + (c + 0.5) * step < xs[k + 1]; c++) dots[r * w0 + c] = i + 1;
  });
});
// The homes in buckets of one big square, to find the nearest ones quickly.
const bucket = new Map(), at = (x, y) => Math.floor((x - x0) / CELL) + "," + Math.floor((y1 - y) / CELL);
homes.forEach((h) => { const k = at(h.x, h.y); if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push(h); });
function numbers(x, y) {
  const c = Math.floor((x - x0) / CELL), r = Math.floor((y1 - y) / CELL);
  let n = 0;
  const near = { price: [], year: [] };
  for (let ring = 0; ring < 60; ring++) {
    for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue;
      for (const h of bucket.get(c + a + "," + (r + b)) || []) {
        if (Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) <= CELL / 2) n++;
        const d = (h.x - x) ** 2 + (h.y - y) ** 2;
        for (const k of ["price", "year"]) if (h[k] != null) near[k].push([d, h[k]]);
      }
    }
    // Everything within ring × CELL has been seen.
    const sure = (l) => l.filter((q) => q[0] <= (ring * CELL) ** 2).length >= NEAR;
    if (ring && sure(near.price) && sure(near.year)) break;
  }
  const mid = (l) => median(l.sort((a, b) => a[0] - b[0]).slice(0, NEAR).map((q) => q[1]));
  return [n, Math.round(mid(near.price) / 100), Math.round(mid(near.year))];
}
const DIGITS = [...Array(91)].map((_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "\\").join(""), two = (v) => DIGITS[Math.floor(v / 90)] + DIGITS[v % 90];
const NONE = munis.length + 1; // no square here: the one twice as wide stays
const majority = (k) => {
  const s = n0 / k, W = cols * k, H = rows * k, own = new Uint8Array(W * H);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const by = new Map();
    let land = 0;
    for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) { const o = dots[(r * s + a) * w0 + c * s + b]; if (o) land++, by.set(o, (by.get(o) || 0) + 1); }
    if (land >= s * s * 0.45) own[r * W + c] = [...by].sort((a, b) => b[1] - a[1])[0][0];
  }
  return own;
};
const levels = [2, 4, 8].map((k) => {
  const W = cols * k, H = rows * k, own = majority(k);
  if (k === FINEST) for (let r = 0; r < H; r += 2) for (let c = 0; c < W; c += 2) {
    const four = [r * W + c, r * W + c + 1, (r + 1) * W + c, (r + 1) * W + c + 1];
    if (!four.some((i) => own[i] && small[own[i] - 1])) four.forEach((i) => (own[i] = NONE));
  }
  const runs = [], out = ["", "", ""];
  let count = 0;
  own.forEach((o, i) => {
    if (i && o === own[i - 1]) runs[runs.length - 1]++;
    else runs.push(o, 1);
    if (!o || o === NONE) return;
    count++;
    numbers(x0 + (((i % W) + 0.5) * CELL) / k, y1 - ((Math.floor(i / W) + 0.5) * CELL) / k).forEach((v, j) => (out[j] += two(v)));
  });
  console.log("fine", CELL / k, "m:", count, "blocks;", new Set(own).size, "owners");
  return { k, own: runs, homes: out[0], price: out[1], built: out[2] };
});
fs.writeFileSync(path.join(ROOT, "js/data/housing-fine.js"), `/*
 * housing-fine.js (data) — the map of Denmark on Housing > Map in smaller
 * blocks, for when you zoom in (js/housing-blocks.js fetches it then). Made
 * by tools/build-housing-blocks.js; don't edit it by hand.
 *   k      blocks along one of ${CELL / 1000} km
 *   own    row by row, in runs: whose land, how many. 0 = sea, 1 = the first
 *          municipality in housing-blocks.js …, ${NONE} = not cut this small
 *   homes  per block of land: homes for sale in the ${CELL / 1000} × ${CELL / 1000} km around it
 *   price  … middle asking price per m² (100 kr) of the ${NEAR} nearest
 *   built  … and their middle building year. Two characters a number, in base
 *          90 with the characters from # on, without the backslash
 */
window.Dash = window.Dash || {};
Dash.HOUSING_FINE = ` + JSON.stringify(levels) + ";\n");
