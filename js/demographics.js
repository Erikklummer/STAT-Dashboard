/*
 * demographics.js — the "Demographics" pages.
 *
 * Erik asked for this in December 2026: take many countries' population
 * pyramid from 2015 or 2019 and show how many immigrants they need to take in,
 * as an average over five years, to keep the pyramid the same. Tabs:
 *
 *   One country     the pyramid at the end of each five-year period with nobody
 *                   moving in, the gaps filled with immigrants, and how many a
 *                   year that takes next to how many come (the UN's numbers)
 *   All countries   the same number for the EU's members and North America side by
 *                   side, per 1,000 inhabitants (Erik, Jan 2027: only those)
 *
 * The numbers are in js/data/demographics.js, made by tools/build-demographics.py
 * (the method is explained at the top of that file). It loads the first time one
 * of these pages is opened. This file repeats the last step, filling the gaps.
 */
window.Dash = window.Dash || {};

(function () {
  const DATA = "js/data/demographics.js?v=1";
  const SENIOR = 65; // nobody is "needed" from this age
  const WORK = 20;
  const STEP = 5; // years in a period
  const LAST_COUNTED = 2023; // the UN's numbers are a forecast after this year

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/^-(?=[0.,]*$)/, "").replace(/^-/, "−");
  const color = (name) => Dash.cssColor(name) || "#888";
  const add = (list) => list.reduce((a, b) => a + b, 0);

  // 45,213 -> "45,000", 1,300,412 -> "1.3 million": as exact as such a sum can be.
  function round(n) {
    const a = Math.abs(n);
    if (a >= 1e6) return num(n / 1e6, a >= 1e7 ? 0 : 1) + " million";
    if (a >= 1e4) return num(Math.round(n / 1e3) * 1e3);
    if (a >= 1e3) return num(Math.round(n / 1e2) * 1e2);
    return num(Math.round(n / 10) * 10);
  }
  // The same, short: "45k", "1.3m".
  function short(n) {
    const a = Math.abs(n);
    if (a >= 999500) return num(n / 1e6, a >= 1e7 ? 0 : 1) + "m";
    if (a >= 9950) return num(n / 1e3) + "k";
    if (a >= 1e3) return num(n / 1e3, 1) + "k";
    return num(Math.round(n / 10) * 10);
  }
  const tick = (v) => {
    const a = Math.abs(v);
    return !a ? "0" : a >= 1e6 ? +(a / 1e6).toFixed(2) + "m" : a >= 1e3 ? +(a / 1e3).toFixed(1) + "k" : String(a);
  };

  /* ---------- Countries ---------- */

  const AREAS = {
    europe: { label: "Europe", codes: "DNK SWE NOR FIN ISL DEU NLD BEL LUX AUT CHE FRA GBR IRL ESP ITA PRT GRC POL CZE SVK HUN ROU BGR SVN HRV SRB EST LVA LTU RUS".split(" ") },
    asia: { label: "Asia", codes: "JPN KOR CHN TWN THA VNM IND TUR ISR".split(" ") },
    americas: { label: "The Americas", codes: "USA CAN MEX BRA ARG CHL COL".split(" ") },
    rest: { label: "Africa and Oceania", codes: "AUS NZL ZAF NGA".split(" ") },
  };
  const CODES = Object.values(AREAS).flatMap((a) => a.codes);
  // The All countries tab. Two EU members are missing: Cyprus (not in the numbers
  // fetched) and Malta (smaller than Luxembourg, see js/data/population.js).
  const RANKED = {
    eu: { label: "EU", codes: "DNK SWE FIN DEU NLD BEL LUX AUT FRA IRL ESP ITA PRT GRC POL CZE SVK HUN ROU BGR SVN HRV EST LVA LTU".split(" ") },
    namerica: { label: "North America", codes: ["USA", "CAN", "MEX"] },
  };
  const RANKED_CODES = Object.values(RANKED).flatMap((a) => a.codes);
  const nameOf = (code) => (code === "TWN" ? "Taiwan" : (Dash.COUNTRIES.find((c) => c.code === code) || { name: code }).name);
  // In a sentence: "the United States".
  const inText = (code) => (["GBR", "USA", "NLD"].includes(code) ? "the " : "") + nameOf(code);
  const capital = (s) => s[0].toUpperCase() + s.slice(1);

  /* ---------- What "the same" means ---------- */

  const GOALS = {
    pyramid: { label: "Every age", bar: "Every age under 65" },
    work: { label: "Number of workers", bar: "Number of workers" },
    ratio: { label: "Workers per retiree", bar: "Workers per retiree" },
  };
  const goalText = (s, start) =>
    ({
      pyramid: "at least as many people at every age under 65 as in " + start,
      work: "as many people aged 20 to 64 as in " + start,
      ratio: "the " + num(s.ratio, 1) + " people aged 20 to 64 for every person of 65 and over that it had in " + start,
    })[state.goal];

  /* ---------- The sum ---------- */

  let index = null; // character -> 0…89
  function unpack(text, scale) {
    if (!index) index = Object.fromEntries(Array.from(Dash.DEMOGRAPHICS.alphabet, (c, i) => [c, i]));
    const out = new Float64Array(text.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = ((index[text[2 * i]] * 90 + index[text[2 * i + 1]]) / 8099) * scale;
    return out;
  }

  const AGES = 101; // 0, 1, 2 … 99, 100 and over
  const sum = (p, from, to) => {
    let t = 0;
    for (let a = from; a < to; a++) t += p[0][a] + p[1][a];
    return t;
  };

  const cache = new Map();
  /*
   * One country from a starting year with one goal:
   *   { first, people, ratio, periods: [{ from, to, before, came, need, un }] }
   * first/before/came are [men, women], each a list of people by age. `before` is
   * everyone at the end of the period without that period's immigrants (`came`).
   * need and un are people a year.
   */
  function run(code, start, goal) {
    const key = [code, start, goal].join();
    if (cache.has(key)) return cache.get(key);
    const D = Dash.DEMOGRAPHICS;
    const s = D.countries[code].starts[start];
    const pair = (flat, at, n) => [flat.subarray(at, at + n), flat.subarray(at + n, at + 2 * n)];
    const first = pair(unpack(s.people, s.top), 0, AGES);
    const alive = unpack(s.alive, 1);
    const kids = unpack(s.kids[goal], s.top);
    const ratio = sum(first, WORK, SENIOR) / sum(first, SENIOR, AGES);
    const share = D.profile;
    const workShare = add(share[0].slice(WORK)) + add(share[1].slice(WORK));
    let now = first;
    const periods = s.un.map((un, k) => {
      const live = pair(alive, k * 2 * AGES, AGES);
      const born = pair(kids, k * 2 * STEP, STEP);
      const before = [0, 1].map((x) => {
        const p = new Float64Array(AGES);
        p.set(born[x]);
        for (let a = 0; a < AGES; a++) p[Math.min(a + STEP, AGES - 1)] += now[x][a] * live[x][a];
        return p;
      });
      let came;
      if (goal === "pyramid") {
        came = [0, 1].map((x) => before[x].map((v, a) => (a < SENIOR ? Math.max(0, first[x][a] - v) : 0)));
      } else {
        const want = goal === "work" ? sum(first, WORK, SENIOR) : ratio * sum(before, SENIOR, AGES);
        const total = Math.max(0, want - sum(before, WORK, SENIOR)) / workShare;
        came = [0, 1].map((x) => Float64Array.from({ length: AGES }, (_, a) => (a < SENIOR ? total * share[x][a] : 0)));
      }
      now = [0, 1].map((x) => before[x].map((v, a) => v + came[x][a]));
      const from = start + k * STEP;
      return { from, to: from + STEP, before, came, need: sum(came, 0, AGES) / STEP, children: sum(came, 0, WORK) / STEP, end: sum(now, 0, AGES), un };
    });
    const out = { first, people: sum(first, 0, AGES), ratio, periods };
    cache.set(key, out);
    return out;
  }

  /* ---------- State ---------- */

  const STARTS = [2015, 2019];
  const PERIODS = { 2015: 7, 2019: 6 };
  const state = { code: "DNK", start: 2019, goal: "pyramid", k: 0, area: "all" };
  const spans = () => Array.from({ length: PERIODS[state.start] }, (_, k) => state.start + k * STEP + "–" + String(state.start + (k + 1) * STEP).slice(2));
  const spanText = (p) => "from " + p.from + " to " + p.to;
  const now = () => run(state.code, state.start, state.goal);

  // #topic=demographics&land=DNK&pyramid=2019&keep=pyramid&period=2024
  function readParams(params) {
    if (CODES.includes(params.get("land"))) state.code = params.get("land");
    if (STARTS.includes(+params.get("pyramid"))) state.start = +params.get("pyramid");
    if (Object.keys(GOALS).includes(params.get("keep"))) state.goal = params.get("keep");
    const k = (+params.get("period") - state.start) / STEP;
    if (Number.isInteger(k) && k >= 0 && k < PERIODS[state.start]) state.k = k;
  }
  const hashOptions = () => "&land=" + state.code + "&pyramid=" + state.start + "&keep=" + state.goal + "&period=" + (state.start + state.k * STEP);

  /* ---------- Sources ---------- */

  const UN = '<a href="https://population.un.org/wpp/" target="_blank" rel="noopener">UN World Population Prospects 2024</a>';
  const sourceHtml = (note, eurostat) =>
    '<p class="sg-source"><span class="sg-badge is-read" title="Worked out here from the UN\'s numbers">Our estimate</span><span><b>Source:</b> own calculation from ' + UN +
    (eurostat && state.goal !== "pyramid" ? ' and <a href="https://ec.europa.eu/eurostat/databrowser/view/migr_imm8/default/table" target="_blank" rel="noopener">Eurostat (migr_imm8)</a>' : "") +
    ". <b>Period:</b> " + state.start + " to " + (state.start + PERIODS[state.start] * STEP) + "." + (note ? " " + note : "") + "</span></p>";
  const FORECAST = "The UN's numbers are counts and estimates up to 2023 and its forecast after that.";

  /* ---------- Bits of the page ---------- */

  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const lineKey = (label) => '<span><svg class="dm-line-key" width="18" height="10" aria-hidden="true"><line x1="0" y1="5" x2="18" y2="5"/></svg>' + esc(label) + "</span>";

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="dm-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="dm-' + id + '-label" data-seg="' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (String(o.value) === String(current)) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  const startSeg = () => segmentedHtml("start", "Pyramid from", STARTS.map((y) => ({ value: y, label: String(y) })), state.start);
  const goalSeg = () => segmentedHtml("goal", "Keep the same", Object.entries(GOALS).map(([value, g]) => ({ value, label: g.label })), state.goal);
  const periodSeg = () => segmentedHtml("k", "Period", spans().map((label, k) => ({ value: k, label })), state.k);

  function countryHtml() {
    const byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
    return (
      '<div class="wt-control"><label class="wt-control-label" for="dm-country">Country</label><span class="select-button dm-select"><select id="dm-country">' +
      Object.values(AREAS).map((g) => '<optgroup label="' + esc(g.label) + '">' + g.codes.slice().sort(byName).map((c) => '<option value="' + c + '"' + (c === state.code ? " selected" : "") + ">" + esc(nameOf(c)) + "</option>").join("") + "</optgroup>").join("") +
      "</select>" + Dash.icon("chevron") + "</span></div>"
    );
  }

  const cardHtml = (id, label, o = {}) => `
      <section class="card sg-card${o.wide ? " dm-wide" : ""}" aria-labelledby="dm-${id}-title">
        <div class="card-head"><div class="card-title">
          <h2 id="dm-${id}-title"></h2>
          <p class="card-sub" id="dm-${id}-sub"></p>
        </div></div>
        ${o.top || ""}
        <p class="chart-legend wt-legend" id="dm-${id}-legend"></p>
        <div class="sg-chart ${o.box || ""}" id="dm-${id}-box"><canvas id="dm-${id}-canvas" role="img" aria-label="${esc(label)}"></canvas></div>
        <span id="dm-${id}-source"></span>
      </section>`;

  function fillCard(id, o) {
    $(id + "-title").textContent = o.title;
    $(id + "-sub").textContent = o.sub;
    $(id + "-legend").innerHTML = o.legend || "";
    $(id + "-source").innerHTML = o.source;
  }

  const kpiHtml = (k) =>
    '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) + '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>";

  /* ---------- Charts ---------- */

  // The starting year's pyramid as a stepped line over the bars, and the headings.
  const outline = {
    id: "dmOutline",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.men) return;
      const { ctx, chartArea: a, scales: { x, y } } = chart;
      const family = Dash.chartFont().family;
      ctx.save();
      ctx.font = "700 14px " + family;
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "center";
      const mid = x.getPixelForValue(0);
      if (mid > a.left && mid < a.right) {
        ctx.fillStyle = o.menColor;
        ctx.fillText("Men", (a.left + mid) / 2, a.top - 8);
        ctx.fillStyle = o.womenColor;
        ctx.fillText("Women", (mid + a.right) / 2, a.top - 8);
      }
      ctx.beginPath();
      ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top);
      ctx.clip();
      ctx.strokeStyle = o.color;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = "miter";
      [[o.men, -1], [o.women, 1]].forEach(([list, side]) => {
        ctx.beginPath();
        for (let age = 0; age < list.length; age++) {
          const px = x.getPixelForValue(side * list[age]);
          if (age) ctx.lineTo(px, y.getPixelForValue(age - 0.5));
          else ctx.moveTo(px, y.getPixelForValue(-0.5));
          ctx.lineTo(px, y.getPixelForValue(age + 0.5));
        }
        ctx.stroke();
      });
      // The year, next to the line where the pyramid gets narrow.
      const age = 83;
      const edge = Math.max(...o.reach.slice(age, age + 5));
      ctx.fillStyle = o.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "700 13px " + family;
      ctx.fillText(o.label, x.getPixelForValue(edge) + 12, y.getPixelForValue(age + 2));
      ctx.restore();
    },
  };

  // A number over each upright bar.
  const tops = {
    id: "dmTops",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.color) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 11px " + Dash.chartNumberFont().family;
      ctx.textAlign = "center";
      ctx.fillStyle = o.color;
      chart.data.datasets.forEach((ds, i) => {
        chart.getDatasetMeta(i).data.forEach((bar, k) => {
          const v = ds.data[k];
          if (v == null || bar.width < 18) return;
          ctx.textBaseline = v < 0 ? "top" : "bottom";
          ctx.fillText(short(v), bar.x, bar.y + (v < 0 ? 4 : -4));
        });
      });
      ctx.restore();
    },
  };

  // Drawn once, then updated, so the bars glide to their new place.
  function upsert(key, cfg, animate) {
    const canvas = $(key + "-canvas");
    const old = charts.get(key);
    if (old && old.canvas === canvas) {
      if (cfg.data.labels) old.data.labels = cfg.data.labels;
      cfg.data.datasets.forEach((ds, i) => Object.assign(old.data.datasets[i], ds));
      old.options = cfg.options;
      old.update(Dash.motion.reduced() ? "none" : undefined);
      return;
    }
    if (old) old.destroy();
    if (!animate) cfg.options.animation = false;
    cfg.plugins = Dash.baumol.plugins.concat([outline, tops]);
    charts.set(key, new window.Chart(canvas, cfg));
    if (!animate) charts.get(key).options.animation = { duration: 700, easing: "easeOutQuart" };
  }

  const list = (typed) => Array.from(typed);

  function drawPyramid(animate) {
    const p = Dash.chartTheme();
    const s = now();
    const t = s.periods[state.k];
    const C = { men: color("--dm-men"), women: color("--dm-women"), came: color("--dm-new") };
    // One scale for all the periods, so the pyramids can be compared. The number who come
    // to keep the workers per retiree can grow without end, so there it follows the period.
    const shown = state.goal === "ratio" ? s.periods.slice(0, state.k + 1) : s.periods;
    let max = 0;
    [0, 1].forEach((x) => {
      s.first[x].forEach((v) => (max = Math.max(max, v)));
      shown.forEach((q) => q.before[x].forEach((v, a) => (max = Math.max(max, v + q.came[x][a]))));
    });
    max *= 1.04;
    const set = (label, values, side, c) => ({
      label,
      data: list(values).map((v, age) => ({ x: side * v, y: age })),
      backgroundColor: c,
      borderWidth: 0,
      stack: "people",
      barPercentage: 0.98,
      categoryPercentage: 0.86,
    });
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont() };
    upsert("pyramid", {
      type: "bar",
      data: {
        datasets: [
          set("Men", t.before[0], -1, C.men),
          set("Women", t.before[1], 1, C.women),
          set("Men who move in", t.came[0], -1, C.came),
          set("Women who move in", t.came[1], 1, C.came),
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: "easeOutQuart" },
        layout: { padding: { top: 26, right: 6 } },
        interaction: { mode: "index", axis: "y", intersect: false },
        scales: {
          x: {
            stacked: true,
            min: -max,
            max,
            grid: { color: p.grid, drawTicks: false, offset: false },
            border: { display: false },
            ticks: { ...ticks, padding: 6, maxTicksLimit: 7, includeBounds: false, callback: tick },
          },
          y: {
            type: "linear",
            stacked: true,
            offset: false,
            min: -0.5,
            max: 100.5,
            title: { display: true, text: "Age", color: p.textSecondary, font: Dash.chartFont() },
            grid: { color: p.grid, drawTicks: false, offset: false },
            border: { display: false },
            afterBuildTicks: (scale) => {
              const step = scale.max - scale.min > 45 ? 20 : scale.max - scale.min > 18 ? 10 : 5;
              scale.ticks = [];
              for (let v = Math.ceil(scale.min / step) * step; v <= scale.max; v += step) scale.ticks.push({ value: v });
            },
            ticks: { ...ticks, padding: 8, callback: (v) => (v === 100 ? "100+" : String(v)) },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            filter: (item) => item.datasetIndex < 2,
            callbacks: {
              title: (items) => (items.length ? "Age " + (items[0].raw.y === 100 ? "100 and over" : items[0].raw.y) + " in " + t.to : ""),
              label: (item) => {
                const x = item.datasetIndex;
                const came = t.came[x][item.raw.y];
                return " " + item.dataset.label + ": " + num(Math.round(t.before[x][item.raw.y])) + (came >= 1 ? " + " + num(Math.round(came)) + " immigrants needed" : "");
              },
              footer: (items) => (items.length ? "In " + state.start + ": " + num(Math.round(s.first[0][items[0].raw.y])) + " men, " + num(Math.round(s.first[1][items[0].raw.y])) + " women" : ""),
            },
          },
          dmOutline: {
            men: list(s.first[0]),
            women: list(s.first[1]),
            reach: list(s.first[1]).map((v, a) => Math.max(v, t.before[1][a] + t.came[1][a])),
            color: p.text,
            menColor: C.men,
            womenColor: C.women,
            label: String(state.start),
          },
        },
      },
    }, animate);
    const later = state.k > 0;
    fillCard("pyramid", {
      title: nameOf(state.code) + " in " + t.to,
      sub:
        (state.goal === "pyramid"
          ? "The line is the pyramid of " + state.start + ". Yellow is the gap immigrants would have to fill by " + t.to + "."
          : "The line is the pyramid of " + state.start + ". Yellow is the immigrants needed to keep " + goalText(s, state.start) + ".") +
        (later ? " Those who came earlier have grown older with everyone else." : ""),
      legend: boxKey("Men", C.men) + boxKey("Women", C.women) + boxKey("Immigrants needed " + spans()[state.k], C.came) + lineKey("Pyramid in " + state.start),
      source: sourceHtml("Everyone gets older, dies and has children at the UN's rates for each age and year.", true),
    });
  }

  // Upright bars: needed and actual, for each five years.
  function drawYears(animate) {
    const p = Dash.chartTheme();
    const s = now();
    const need = color("--dm-new");
    const grey = Dash.withAlpha(p.textSecondary, 0.6);
    const faded = (c) => s.periods.map((q, k) => (k === state.k ? c : Dash.withAlpha(c, 0.42)));
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont() };
    const values = s.periods.flatMap((q) => [q.need, q.un]);
    const top = Math.max(...values, 1);
    const low = Math.min(...values, 0);
    upsert("years", {
      type: "bar",
      data: {
        labels: spans(),
        datasets: [
          { label: "Needed", data: s.periods.map((q) => q.need), backgroundColor: faded(need), borderWidth: 0, barPercentage: 0.94, categoryPercentage: 0.78 },
          { label: "Net migration (UN)", data: s.periods.map((q) => q.un), backgroundColor: faded(grey), borderWidth: 0, barPercentage: 0.94, categoryPercentage: 0.78 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: "easeOutQuart" },
        layout: { padding: { top: 18 } },
        interaction: { mode: "index", intersect: false },
        onClick: (e, items) => items.length && pickPeriod(items[0].index),
        onHover: (e, items) => (e.native.target.style.cursor = items.length ? "pointer" : ""),
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { ...ticks, maxRotation: 0, autoSkip: false } },
          y: { max: top * 1.02, min: low < 0 ? low - top * 0.08 : 0, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: { ...ticks, padding: 8, maxTicksLimit: 6, includeBounds: false, callback: (v) => (v < 0 ? "−" : "") + tick(v) } },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            callbacks: {
              title: (items) => (items.length ? capital(spanText(s.periods[items[0].dataIndex])) : ""),
              label: (item) => " " + item.dataset.label + ": " + num(Math.round(item.raw)) + " a year",
            },
          },
          dmTops: { color: p.text },
        },
      },
    }, animate);
    fillCard("years", {
      title: "Immigrants needed a year",
      sub: "The average over each five years, next to the UN's net migration: people moving in minus people moving out. Click a period to see its pyramid.",
      legend: boxKey("Needed", need) + boxKey("Net migration, UN", grey),
      source: sourceHtml(FORECAST, true),
    });
  }

  // Sideways bars. rows: [{ name, v, color, label, note }].
  function drawBars(key, rows, o, animate) {
    const p = Dash.chartTheme();
    $(key + "-box").style.setProperty("--sg-h", rows.length * o.row + 40 + "px");
    const data = (field) => rows.map((r) => r[field]);
    const datasets = [{ label: o.name || "", data: data("v"), backgroundColor: data("color"), borderWidth: 0, minBarLength: 1, barPercentage: 0.86, categoryPercentage: 0.84 }];
    if (o.second) datasets.push({ label: o.second, data: data("v2"), backgroundColor: data("color2"), borderWidth: 0, barPercentage: 0.86, categoryPercentage: 0.84 });
    upsert(key, {
      type: "bar",
      data: { labels: data("name"), datasets },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: "easeOutQuart" },
        layout: { padding: { right: o.padRight || 64, left: 4 } },
        interaction: { mode: "index", axis: "y", intersect: false },
        onClick: o.click ? (e, items) => items.length && o.click(rows[items[0].index]) : undefined,
        onHover: o.click ? (e, items) => (e.native.target.style.cursor = items.length ? "pointer" : "") : undefined,
        scales: {
          x: { min: o.min, position: "top", grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 6, maxTicksLimit: 7, callback: o.tick } },
          y: { grid: { display: false }, border: { display: false }, ticks: { autoSkip: false, padding: 6, color: p.textSecondary, font: Dash.chartFont() } },
        },
        plugins: {
          legend: { display: false },
          tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (item) => " " + rows[item.dataIndex][item.datasetIndex ? "note2" : "note"] } },
          bmBarValues: o.second ? {} : { format: (v, i) => rows[i].label, color: p.text },
        },
      },
    }, animate);
  }

  function drawWays(animate) {
    const need = color("--dm-new");
    const p = Dash.chartTheme();
    const t = now().periods[state.k];
    const rows = Object.entries(GOALS).map(([goal, g]) => {
      const v = run(state.code, state.start, goal).periods[state.k].need;
      return { name: g.bar, v, color: goal === state.goal ? need : Dash.withAlpha(need, 0.42), label: short(v), note: num(Math.round(v)) + " a year" };
    });
    rows.push({ name: "Net migration, UN", v: t.un, color: Dash.withAlpha(p.textSecondary, 0.6), label: short(t.un), note: num(Math.round(t.un)) + " a year" });
    drawBars("ways", rows, { row: 38, tick: (v) => (v < 0 ? "−" : "") + tick(v) }, animate);
    fillCard("ways", {
      title: "It depends on what must stay the same",
      sub: "Immigrants needed a year " + spanText(t) + ", for the three goals. A worker is anyone aged 20 to 64, a retiree anyone of 65 and over.",
      source: sourceHtml("For workers per retiree the need can go on growing, because immigrants grow old too and then need workers of their own.", true),
    });
  }

  /* ---------- Page 1: one country ---------- */

  function answerHtml() {
    const s = now();
    const t = s.periods[state.k];
    const past = t.to <= 2026;
    const per = "<b>" + round(t.need) + " immigrants a year</b>";
    const goal = goalText(s, state.start);
    let text;
    if (t.need / s.people < 0.00005) {
      text = "To keep " + esc(goal) + ", " + esc(inText(state.code)) + " " + (past ? "needed" : "needs") + " <b>practically no immigrants</b> " + spanText(t) + ".";
    } else {
      text = "To keep " + esc(goal) + ", " + esc(inText(state.code)) + " " + (past ? "needed " : "needs ") + per + " " + spanText(t) + ".";
      if (state.goal === "pyramid") {
        const kids = t.children / t.need;
        text += kids > 0.995 ? " All of them would be under 20, because the gap is only children who are not being born." : kids < 0.005 ? "" : " About " + Math.round(kids * 100) + "% of them would be under 20, to stand in for children who are not born.";
      }
    }
    const count = Math.abs(t.un) < 50 ? "about zero" : "<b>" + round(Math.abs(t.un)) + " a year</b>";
    text +=
      t.from > LAST_COUNTED
        ? " The UN expects net migration of " + (t.un < 0 ? "minus " : "") + count + "."
        : " The UN puts net migration at " + (t.un < 0 ? "minus " : "") + count + (t.un < 0 ? ": more people left than came." : ".");
    return text;
  }

  function countryKpis() {
    const s = now();
    const t = s.periods[state.k];
    const last = s.periods[s.periods.length - 1];
    const change = (last.end / s.people - 1) * 100;
    const un = t.un / t.need;
    return [
      { label: "Needed a year " + spans()[state.k], value: short(t.need), meta: num(Math.round(t.need * STEP / 1000) * 1000) + " over the five years" },
      { label: "Per 1,000 inhabitants", value: num((t.need / s.people) * 1000, 1), meta: "a year, against " + num((t.un / s.people) * 1000, 1) + " in net migration" },
      {
        label: "Covered by net migration",
        value: t.need < 1 || t.need / s.people < 0.00005 ? "–" : t.un <= 0 ? "0%" : un >= 9.995 ? num(un) + "×" : num(un * 100) + "%",
        meta: t.need / s.people < 0.00005 ? "nobody is needed in these years" : t.un <= 0 ? "more people leave than come" : (t.from > LAST_COUNTED ? "by the UN's forecast" : "by the UN's numbers") + ": " + short(t.un) + " a year",
      },
      { label: "People in " + last.to, value: num(last.end / 1e6, last.end < 1e8 ? 1 : 0) + "m", meta: (change < 0 ? "−" : "+") + num(Math.abs(change)) + "% on " + state.start + " if the immigrants needed come every year" },
    ];
  }

  const methodHtml = () => `
      <section class="ha-method" aria-labelledby="dm-method-title">
        <h2 id="dm-method-title">How it is calculated</h2>
        <ol>
          <li>Start with everyone in the country on 1 January 2015 or 2019, by age and sex.</li>
          <li>Go one year at a time. Everyone gets a year older, some die and women have children, at the UN's rates for that country, age and year. Nobody moves in or out.</li>
          <li>Every fifth year, compare with the start and add the immigrants the goal needs. Divided by five, that is the number a year.</li>
          <li>From then on they grow older, die and have children like everyone else, so the next five years build on them.</li>
        </ol>
        <h2>The three goals</h2>
        <ul>
          <li><b>Every age.</b> No age under 65 has fewer people than at the start, men and women apart. An age with more people than before does not make up for a gap at another. Nobody is moved in at 65 or over.</li>
          <li><b>Number of workers.</b> As many people aged 20 to 64 as at the start. The immigrants get the ages of people who moved to nine European countries in 2015 to 2019, about half of them between 20 and 35.</li>
          <li><b>Workers per retiree.</b> As many people aged 20 to 64 for each person of 65 and over. The UN did the same sum in <a href="https://digitallibrary.un.org/record/412547" target="_blank" rel="noopener">Replacement Migration</a> in 2000.</li>
        </ul>
        <h2>Keep in mind</h2>
        <ul>
          <li>It is arithmetic, not advice: it says nothing about work, homes or cost, and a later retirement age or more births would change the need.</li>
          <li>After 2023 the birth and death rates are the UN's forecast. It expects birth rates to rise a little in countries where they are very low. If they don't, more immigrants are needed.</li>
          <li>The sum assumes nobody leaves. If people move out, as many more must move in, which is why the need is compared with net migration: people moving in minus people moving out.</li>
          <li>The UN's next numbers come in July 2027. Ukraine is left out because of the war.</li>
        </ul>
      </section>`;

  const countryPage = () => `<div class="sg-page wt-page bm-page dm-page">
      <div class="bm-toolbar">${countryHtml()}${startSeg()}${goalSeg()}</div>
      <p class="metric-description sg-intro dm-answer" id="dm-answer" aria-live="polite"></p>
      <div class="kpis wt-kpis" id="dm-kpis"></div>
      <div class="dm-grid">
        ${cardHtml("pyramid", "Population pyramid with the immigrants needed", {
          box: "dm-pyramid",
          top: '<div class="bm-toolbar" id="dm-periods"></div>',
        })}
        <div class="dm-side">
          ${cardHtml("years", "Immigrants needed a year in each five-year period, and net migration")}
          ${cardHtml("ways", "Immigrants needed a year for three different goals", { box: "bm-tall" })}
        </div>
      </div>
      ${methodHtml()}
    </div>`;

  function fillPeriods() {
    const box = root.querySelector("#dm-periods");
    if (!box) return;
    box.innerHTML = periodSeg() + (root.querySelector("#dm-pyramid-canvas") ? '<button type="button" class="icon-button dm-play" id="dm-play" aria-label="' + (timer ? "Pause" : "Play the periods one after the other") + '" title="' + (timer ? "Pause" : "Play") + '">' + Dash.icon(timer ? "pause" : "play") + "</button>" : "");
  }

  function drawCountry(animate) {
    $("answer").innerHTML = answerHtml();
    $("kpis").innerHTML = countryKpis().map(kpiHtml).join("");
    drawPyramid(animate);
    drawYears(animate);
    drawWays(animate);
  }

  /* ---------- Page 2: all countries ---------- */

  function ranking() {
    const codes = state.area === "all" ? RANKED_CODES : RANKED[state.area].codes;
    return codes
      .map((code) => {
        const s = run(code, state.start, state.goal);
        const t = s.periods[state.k];
        return { code, need: t.need, un: t.un, per: (t.need / s.people) * 1000, unPer: (t.un / s.people) * 1000 };
      })
      .sort((a, b) => b.per - a.per);
  }

  function drawAll(animate) {
    const p = Dash.chartTheme();
    const rows = ranking();
    const t = run(RANKED_CODES[0], state.start, state.goal).periods[state.k];
    const need = color("--dm-new");
    const grey = Dash.withAlpha(p.textSecondary, 0.6);
    const some = rows.filter((r) => r.per >= 0.05);
    const covered = some.filter((r) => r.un >= r.need);
    const names = (list) => (list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + " and " + list[list.length - 1]);
    const goal = { pyramid: "at least as many people at every age under 65", work: "as many people aged 20 to 64", ratio: "as many workers per retiree" }[state.goal];
    $("answer").innerHTML =
      "Immigrants needed a year " + spanText(t) + " to keep " + goal + " as in " + state.start + ". " +
      (some.length
        ? "<b>" + esc(capital(inText(some[0].code))) + "</b> " + (t.to <= 2026 ? "needed" : "needs") + " the most for its size: " + num(some[0].per, 1) + " for every 1,000 inhabitants. " +
          (covered.length
            ? "Net migration covers the need in " + covered.length + " of the " + some.length + " countries that need anyone" + (covered.length <= 6 ? ": " + esc(names(covered.map((r) => inText(r.code)))) : "") + "."
            : "Net migration covers the need in none of the " + some.length + " countries that need anyone.")
        : "None of these countries needs anyone.");
    // A chart keeps its bars while the list is as long as before; a new list starts afresh.
    const old = charts.get("all");
    if (old && old.data.labels.length !== rows.length) {
      old.destroy();
      charts.delete("all");
    }
    drawBars("all", rows.map((r) => ({
      code: r.code,
      name: nameOf(r.code),
      v: r.per,
      v2: r.unPer,
      color: need,
      color2: grey,
      note: "Needed: " + num(r.per, 1) + " per 1,000 (" + num(Math.round(r.need)) + " a year)",
      note2: "Net migration: " + num(r.unPer, 1) + " per 1,000 (" + num(Math.round(r.un)) + " a year)",
    })), {
      row: 25, padRight: 20, name: "Needed", second: "Net migration, UN", tick: (v) => num(v),
      click: (r) => {
        state.code = r.code;
        Dash.goToTopic("demographics");
      },
    }, animate);
    fillCard("all", {
      title: "Immigrants needed for every 1,000 inhabitants",
      sub: "A year, " + spanText(t) + ", next to the UN's net migration. Counted per 1,000 people in " + state.start + ". Click a country to see its pyramid.",
      legend: boxKey("Needed", need) + boxKey("Net migration, UN", grey),
      source: sourceHtml(FORECAST + " Of the EU's 27 members, Cyprus and Malta are not included.", true),
    });
  }

  const allPage = () => `<div class="sg-page wt-page bm-page dm-page">
      <div class="bm-toolbar">${startSeg()}${goalSeg()}${segmentedHtml("area", "Countries", [{ value: "all", label: "All " + RANKED_CODES.length }].concat(Object.entries(RANKED).map(([value, a]) => ({ value, label: a.label }))), state.area)}</div>
      <p class="metric-description sg-intro dm-answer" id="dm-answer" aria-live="polite"></p>
      ${cardHtml("all", "Immigrants needed per 1,000 inhabitants, by country", { box: "bm-tall", top: '<div class="bm-toolbar" id="dm-periods"></div>' })}
      ${methodHtml()}
    </div>`;

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  let page = null;
  let timer = null;
  const charts = new Map();
  const $ = (id) => root.querySelector("#dm-" + id);

  const PAGES = {
    demographics: { html: countryPage, draw: drawCountry },
    "demographics-countries": { html: allPage, draw: drawAll },
  };

  function redraw() {
    root.querySelectorAll("[data-seg]").forEach((seg) => {
      seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(state[seg.dataset.seg]))));
    });
    page.draw(true);
    if (Dash.demographics.onChange) Dash.demographics.onChange();
  }

  function pickPeriod(k, playing) {
    if (!playing) stop();
    if (k === state.k) return;
    state.k = k;
    redraw();
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    fillPeriods();
  }

  // Plays the periods one after the other, from the first if you're on the last.
  function play() {
    if (timer) return stop();
    const last = PERIODS[state.start] - 1;
    timer = setInterval(() => {
      if (!root.isConnected || !root.offsetParent || state.k >= last) return stop();
      pickPeriod(state.k + 1, true);
      if (state.k >= last) stop();
    }, 1700);
    pickPeriod(state.k >= last ? 0 : state.k + 1, true);
    fillPeriods();
    root.querySelector("#dm-play").focus({ preventScroll: true });
  }

  function onClick(e) {
    if (e.target.closest("#dm-play")) return play();
    const b = e.target.closest("[data-seg] button");
    if (!b) return;
    const id = b.parentNode.dataset.seg;
    const value = id === "start" || id === "k" ? +b.dataset.value : b.dataset.value;
    if (state[id] === value) return stop();
    stop();
    if (id === "k") return pickPeriod(value);
    state[id] = value;
    if (id === "start") {
      state.k = Math.min(state.k, PERIODS[value] - 1);
      fillPeriods();
    }
    redraw();
  }

  function onChange(e) {
    if (e.target.id !== "dm-country") return;
    stop();
    state.code = e.target.value;
    redraw();
  }

  // The numbers, fetched the first time they are needed.
  let loading = null;
  function ready() {
    if (Dash.DEMOGRAPHICS) return Promise.resolve();
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = DATA;
        s.onload = resolve;
        s.onerror = () => reject(new Error(DATA + " didn't load"));
        document.head.append(s);
      });
      loading.catch(() => (loading = null));
    }
    return loading;
  }

  let wanted = null;
  function render(container, topicId) {
    wanted = topicId;
    if (Dash.DEMOGRAPHICS) return show(container, topicId);
    const note = (text) => (container.innerHTML = '<p class="hs-loading" role="status">' + text + "</p>");
    note("Loading the population pyramids…");
    ready().then(
      () => wanted === topicId && show(container, topicId),
      () => note("The population numbers didn't load. Check your internet connection and open the page again.")
    );
  }

  function show(container, topicId) {
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = [topicId, mode, state.code, state.start, state.goal, state.k].join("|");
    if (container === root && key === lastKey && charts.size) return; // nothing changed
    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && topicId !== lastKey.split("|")[0];
    if (timer) clearInterval(timer);
    timer = null;
    if (root !== container) {
      container.addEventListener("click", onClick);
      container.addEventListener("change", onChange);
    }
    root = container;
    lastKey = key;
    charts.forEach((c) => c.destroy());
    charts.clear();
    page = PAGES[topicId] || PAGES.demographics;
    root.innerHTML = page.html();
    fillPeriods();
    page.draw(animate);
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // Draws the page for `topicId` into `container`. run and CODES are here for the tests.
  Dash.demographics = { render, readParams, hashOptions, onChange: null, ready, run, CODES };
})();
