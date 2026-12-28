/*
 * housing-north.js — the Easter egg on Housing > Map (Erik, 28 December
 * 2026): Greenland and the Faroe Islands lie in the top left corner, as two
 * specks. Zoom all the way in on one and it opens up into a map of its own,
 * with the same blocks, numbers, land and homes for sale as Denmark.
 * It isn't in the search list or the help text: you have to find it.
 *
 * js/housing-blocks.js fetches this file (and js/data/housing-north.js) a
 * moment after the map is there, and draws what it describes:
 *
 *   Dash.housingNorth.worlds()   the two places. Each has the same parts as
 *        Denmark in js/housing-blocks.js: its numbers (D), its flat map (xy,
 *        layout), smaller blocks (fine), one area close up (closeUp), and
 *        spot + tall: where on Denmark's map it lies, in blocks of 2.5 km
 *   Dash.housingNorth.area(code) one municipality or island for js/housing.js:
 *        its name and homes for sale, in the shape of the other areas
 */
window.Dash = window.Dash || {};

(function () {
  const RAD = Math.PI / 180, R = 6371000, ICE = 8000; // ICE: a "price" that says there is only ice
  const WHERE = {
    gl: { spot: [-86, 56], tall: 2.4, steep: 7, hills: { level: 4, step: 14 } },
    fo: { spot: [-80, 51.5], tall: 0.8, steep: 3, hills: { level: 3, step: 3.5 } },
  };
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length ? (s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2) : null; };
  function unpack(s, n) { // "A12B3" -> 0 × 12, 1 × 3
    const out = new Uint8Array(n);
    let i = 0;
    for (const m of s.matchAll(/([A-Z])(\d*)/g)) { const k = m[2] ? +m[2] : 1; out.fill(m[1].charCodeAt(0) - 65, i, i + k); i += k; }
    return out;
  }

  let made = null;
  function worlds() {
    return (made = made || Object.entries(Dash.HOUSING_NORTH).map(([id, d]) => make(id, d)));
  }

  function make(id, d) {
    const K = d.k, W = d.cols * K, H = d.rows * K, own8 = unpack(d.own, W * H), land8 = unpack(d.land, W * H), meters = d.cell * 1000;
    // Transverse Mercator around its own middle line, as Denmark's.
    const xy = (lon, lat) => { const l = (lon - d.lon0) * RAD, p = lat * RAD, b = Math.cos(p) * Math.sin(l); return [(R / 2) * Math.log((1 + b) / (1 - b)), R * Math.atan2(Math.tan(p), Math.cos(l))]; };
    const square = (lon, lat) => { const [x, y] = xy(lon, lat); return [(x - d.origin[0]) / meters, (d.origin[1] - y) / meters]; }; // in blocks from the top left

    /* ----- The homes for sale ----- */

    const homes = d.homes.map(([adresse, postnr, by, lat, lon, udbudspris, m2, grund_m2, byggeaar, vaerelser, ejerudgift_md, type, url], i) => {
      const [c, r] = square(lon, lat);
      let part = 0;
      for (let n = 0; n < 12 && !part; n++) for (let a = -n; a <= n && !part; a++) for (let b = -n; b <= n && !part; b++) part = own8[(Math.floor(r * K) + a) * W + Math.floor(c * K) + b] || 0;
      return {
        id: id + "-" + (i + 1), adresse, postnr: String(postnr), by, lat, lon, udbudspris, m2, grund_m2, byggeaar, vaerelser, ejerudgift_md, url,
        energimaerke: null, oprettet: null, liggetid_dage: null, billede: null,
        type: { v: "Villa", t: "Rækkehus", a: "Ejerlejlighed" }[type], north: true, kilde: id === "gl" ? "Netbolig" : "Skyn", c, r, part,
      };
    });
    const perM2 = (l) => l.udbudspris / l.m2;
    const parts = d.parts.map((p, m) => ({ ...p, homes: homes.filter((h) => h.part === m + 1) }));
    const munis = parts.map((p) => ({ code: p.code, name: p.name, any: true, homes: p.homes.length, price: p.homes.length ? median(p.homes.map(perM2)) : null, built: p.homes.length ? Math.round(median(p.homes.map((h) => h.byggeaar))) : null, days: null, cut: null, since: null }));
    // The middle one of the five homes nearest to a block, in the same part and
    // no more than 300 km away (East Greenland says nothing about Nuuk).
    const reach = 300 / d.cell;
    const known = new Map();
    function around(part, c, r) {
      const key = part * 1e6 + r * 1000 + c;
      if (known.has(key)) return known.get(key);
      const l = parts[part - 1].homes.map((h) => [(h.c - c - 0.5) ** 2 + (h.r - r - 0.5) ** 2, h]).filter((x) => x[0] < reach ** 2).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]);
      const v = l.length ? [Math.round(median(l.map(perM2)) / 100), Math.round(median(l.map((h) => h.byggeaar)))] : [0, 0];
      known.set(key, v);
      return v;
    }

    /* ----- The land in blocks: k along one big block ----- */

    function level(k) {
      const w = d.cols * k, h = d.rows * k, n = K / k, own = new Uint8Array(w * h), at = new Int32Array(w * h), land = new Uint8Array(w * h), votes = new Uint16Array(16), whose = new Uint16Array(8), list = [];
      for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
        if (n === 1) {
          if (!own8[i]) continue;
          (own[i] = own8[i]), (land[i] = land8[i]), (at[i] = list.length), list.push(i);
          continue;
        }
        votes.fill(0);
        whose.fill(0);
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const j = (r * n + a) * W + c * n + b; if (own8[j]) whose[own8[j]]++, votes[land8[j]]++; }
        const all = whose.reduce((t, x) => t + x, 0);
        if (all < 0.4 * n * n) continue;
        own[i] = whose.indexOf(Math.max(...whose));
        land[i] = votes.indexOf(Math.max(...votes));
        at[i] = list.length;
        list.push(i);
      }
      const N = list.length, out = { k, W: w, H: h, own, at, land, homes: new Uint16Array(N), price: new Uint16Array(N), built: new Uint16Array(N) };
      list.forEach((i, j) => {
        const c = i % w, r = (i - c) / w, v = around(own[i], Math.floor(c / k), Math.floor(r / k));
        (out.price[j] = land[i] === 9 ? ICE : v[0]), (out.built[j] = v[1]);
      });
      homes.forEach((q) => {
        // In the block it stands in, or the nearest one with land.
        const c = Math.floor(q.c * k), r = Math.floor(q.r * k);
        let best = -1, bd = Infinity;
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = (r + a) * w + c + b, e = a * a + b * b; if (own[i] === q.part && e < bd) (best = i), (bd = e); }
        if (best < 0) return;
        out.homes[at[best]]++;
        const v = around(q.part, Math.floor(q.c), Math.floor(q.r));
        (out.price[at[best]] = v[0]), (out.built[at[best]] = v[1]); // never ice where a home is
      });
      return out;
    }
    const big = level(1), blocks = [];
    big.own.forEach((o, i) => o && blocks.push([i % big.W, Math.floor(i / big.W), o - 1, big.homes[big.at[i]], big.price[big.at[i]], big.built[big.at[i]], big.land[i]]));
    const data = { cell: d.cell, origin: d.origin, cols: d.cols, rows: d.rows, blocks, munis };
    const fine = [];
    let coming = null;
    const fineNow = () => [2, 4, 8].forEach((k, i) => (fine[i] = fine[i] || level(k)));

    const cx = (d.cols - 1) / 2, cy = (d.rows - 1) / 2;
    const place = (c, r) => [c - cx, cy - r];
    let flat = null;
    function layout() {
      if (flat) return flat;
      const cells = blocks.map((b) => { const [x, y] = place(b[0], b[1]); return { x, y, b, t: b[6] }; }), at = new Map(cells.map((q, i) => [q.b[1] * d.cols + q.b[0], i]));
      return (flat = {
        cells, place, isle: -1, frame: [[0, 0], [0, 0], [0, 0], [0, 0]],
        radius: Math.max(...cells.map((q) => Math.hypot(q.x, q.y))),
        find: (x, y) => { const c = Math.round(x + cx), r = Math.round(cy - y); return c < 0 || c >= d.cols ? -1 : at.get(r * d.cols + c) ?? -1; },
        spot: (lon, lat) => { const [c, r] = square(lon, lat); return place(c - 0.5, r - 0.5); },
        column: (x) => x + cx + 0.5,
        row: (y) => cy - y + 0.5,
        boxed: () => false,
        points: cells.map((q) => [q.x, q.y]),
      });
    }

    // One part with some land around it, as closeUp() in js/housing-blocks.js.
    const seen = {};
    function closeUp(code) {
      const me = parts.findIndex((p) => p.code === code) + 1;
      if (!me) return null;
      if (!seen[code]) {
        fineNow();
        let b = [1e9, 1e9, -1, -1];
        big.own.forEach((o, i) => { if (o === me) { const c = i % big.W, r = Math.floor(i / big.W); b = [Math.min(b[0], c), Math.min(b[1], r), Math.max(b[2], c), Math.max(b[3], r)]; } });
        const more = Math.ceil(0.15 * Math.max(b[2] - b[0], b[3] - b[1])) + 1, c0 = Math.max(0, b[0] - more), r0 = Math.max(0, b[1] - more), w = Math.min(d.cols, b[2] + more + 1) - c0, h = Math.min(d.rows, b[3] + more + 1) - r0;
        const k = [8, 4, 2].find((x) => w * h * x * x < 110000) || 2, l = fine[Math.log2(k) - 1], W = w * k, H = h * k, g = 1 / k;
        const [ox, oy] = [c0 - cx - 0.5, cy - r0 + 0.5], cells = [], points = [], index = new Int32Array(W * H).fill(-1);
        let frame = points;
        const mine = (c, r) => c >= 0 && r >= 0 && c < l.W && r < l.H && l.own[r * l.W + c] === me;
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
          const C = c0 * k + c, Q = r0 * k + r, i = Q * l.W + C, o = l.own[i];
          if (!o) continue;
          const x = ox + (c + 0.5) * g, y = oy - (r + 0.5) * g;
          index[r * W + c] = cells.length;
          cells.push({ x, y, own: o === me ? 1 : o < me ? o + 1 : o, land: l.land[i], from: 0 });
          if (o === me && !(mine(C - 1, Q) && mine(C + 1, Q) && mine(C, Q - 1) && mine(C, Q + 1))) points.push([x, y]);
        }
        // The squares are far bigger than a town, and towns lie by the water:
        // where homes stand there is always room for them.
        parts[me - 1].homes.forEach((q) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          const c = Math.floor((q.c - c0) * k) + a, r = Math.floor((q.r - r0) * k) + b, i = r * W + c;
          if (c < 0 || r < 0 || c >= W || r >= H || (index[i] >= 0 && (a || b))) continue;
          if (index[i] >= 0) cells[index[i]].own = 1;
          else (index[i] = cells.length), cells.push({ x: ox + (c + 0.5) * g, y: oy - (r + 0.5) * g, own: 1, land: d.base, from: 0 });
        } });
        // Greenland's municipalities are as long as countries: the camera goes to the homes.
        if (d.cell > 1 && parts[me - 1].homes.length) {
          const at = parts[me - 1].homes.map((q) => place(q.c - 0.5, q.r - 0.5)), lo = [0, 1].map((i) => Math.min(...at.map((p) => p[i]))), hi = [0, 1].map((i) => Math.max(...at.map((p) => p[i])));
          const half = Math.max(1.5, 0.65 * (hi[0] - lo[0]), 0.65 * (hi[1] - lo[1])), mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
          frame = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p) => [mid[0] + p[0] * half, mid[1] + p[1] * half]);
        }
        const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        const names = d.names.filter(([, c, r]) => { for (let a = -2; a < 3; a++) for (let q = -2; q < 3; q++) if (own8[(Math.floor(r) + a) * (d.cols * K) + Math.floor(c) + q] === me) return true; return false; }).slice(0, 40);
        seen[code] = {
          code, g, cells, points: frame, box,
          near: [code, ...parts.filter((p) => p.code !== code).map((p) => p.code)],
          mid: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], size: Math.hypot(w, h) / 2, rect: [ox, oy - h, ox + w, oy],
          covers: (x, y) => x > ox && y < oy && x < ox + w && y > oy - h,
          find: (x, y) => { const c = Math.floor((x - ox) * k), r = Math.floor((oy - y) * k); return c < 0 || r < 0 || c >= W || r >= H ? -1 : index[r * W + c]; },
          names: names.map(([name, c, r]) => ({ name, at: [c / K - cx - 0.5, cy - r / K + 0.5] })),
        };
      }
      return { ...seen[code] };
    }

    // The speck on Denmark's map: its land in few blocks, [x, y, width, land, number].
    const N = 6, dots = new Map(), scale = WHERE[id].tall / d.rows;
    blocks.forEach((b) => { const key = Math.floor(b[1] / N) * 1000 + Math.floor(b[0] / N); if (!dots.has(key)) dots.set(key, []); dots.get(key).push(b); });
    const speck = [...dots].filter(([, l]) => l.length > 0.3 * N * N).map(([key, l]) => {
      const c = key % 1000, r = Math.floor(key / 1000), [x, y] = place((c + 0.5) * N - 0.5, (r + 0.5) * N - 0.5), ice = l.filter((b) => b[4] === ICE).length > l.length / 2;
      return { x: WHERE[id].spot[0] + x * scale, y: WHERE[id].spot[1] + y * scale, size: N * scale, b: ice ? l.find((b) => b[4] === ICE) : l.find((b) => b[3]) || l.find((b) => b[4] !== ICE) };
    });

    const none = (v) => (v ? v : null);
    return {
      id, name: d.name, D: () => data, xy, layout, fine, ice: ICE, base: d.base, lon0: d.lon0, spot: WHERE[id].spot, scale, speck,
      each: d.cell < 1 ? meters + " × " + meters + " m" : d.cell + " × " + d.cell + " km",
      fetchFine: () => (coming = coming || [2, 4, 8].reduce((p, k, i) => p.then(() => new Promise((go) => setTimeout(() => { fine[i] = fine[i] || level(k); go(); }, 0))), Promise.resolve())),
      fetched: () => !!coming,
      has: (code) => parts.some((p) => p.code === code),
      fetchLand: () => Promise.resolve(),
      closeUp,
      top: Math.round(Math.log2(meters / 1.2)), lowest: 0.4 / d.cell, reach: [0.055, 0.45], stay: [0.75, 1.35], gate: 0.5, out: 2.2, loose: 170, tilt: 42, steep: WHERE[id].steep, tall: WHERE[id].tall,
      hills: { ...WHERE[id].hills, file: "js/data/housing-north-" + id + ".bin?v=1" },
      edge: [-d.cols / 2 - 45, -d.rows / 2 - 45, d.cols / 2 + 45, d.rows / 2 + 45],
      // A number of a block, or null: no homes for sale there, or only ice.
      valueOf: (s, b) => (s.block ? (s.id === "homes" ? b[3] : b[4] === ICE || !none(b[4]) ? null : s.block(b)) : s.muni(munis[b[2]])),
      unit: id === "gl" ? "municipality" : "area",
      total: (s, m) => (m.homes ? s.muni(m) : s.id === "homes" ? 0 : null),
      parts, homes,
    };
  }

  // For js/housing.js.
  function area(code) {
    if (!/^(gl|fo)[a-z]+$/.test(code || "") || !Dash.HOUSING_NORTH) return null;
    const w = worlds().find((x) => x.has(code)), p = w && w.parts.find((x) => x.code === code);
    return p ? { world: w, part: p } : null;
  }
  Dash.housingNorth = { worlds, area };
})();
