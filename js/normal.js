/*
 * normal.js — the "Normal distributions" topic: how tall are you compared
 * with men and women in Denmark, the Netherlands, the United States and Japan?
 * (A second tab does the same for grip strength, and both tabs show the
 * sex composition along the curve: the share of men and women at each point.)
 *
 * Type in one or more heights. Each one is placed on the bell curves
 * (normal distributions) of the countries you pick, with how far it is from
 * the average, its z-score and its percentile (the share of people who are
 * shorter).
 *
 * The page doesn't load anything: the averages (μ) and spreads (σ) are
 * written below in HEIGHT_DATA, each with its source. To add a country, add
 * an entry there (slot = which chart colour it gets, 1–8).
 *
 * Your heights and picks are remembered in this browser only.
 */
window.Dash = window.Dash || {};

(function () {
  /* ---------- The numbers ---------- */

  // m = men, w = women. mu = average height in cm, sd = spread (standard deviation) in cm.
  const HEIGHT_DATA = [
    {
      code: "DNK",
      name: "Denmark",
      adjective: "Danish",
      slot: 1,
      sets: [
        {
          id: "sif",
          label: "SIF 2021 · all adults",
          who: "Adults of all ages, 2021 (self-reported)",
          m: { mu: 180.2, sd: 7.0 },
          w: { mu: 166.7, sd: 6.5 },
          sdNote: "σ isn't published; set to 7.0 cm (men) and 6.5 cm (women), typical for Northern European adults.",
          source: { text: "SIF (University of Southern Denmark), Ugens tal 35/2022", url: "https://www.sdu.dk/da/sif/ugens_tal/35_2022" },
        },
        {
          id: "ncd",
          label: "NCD-RisC · 18-year-olds",
          who: "18-year-olds born in 1996 (NCD-RisC estimate)",
          m: { mu: 181.4, sd: 7.0 },
          w: { mu: 167.2, sd: 6.5 },
          sdNote: "σ isn't published; set to 7.0 cm (men) and 6.5 cm (women), typical for Northern European adults.",
          source: {
            text: "NCD-RisC, via University of Southern Denmark, Ask the expert",
            url: "https://www.sdu.dk/da/nyheder/spoerg_eksperten/spoerg_eksperten/spoerg_eksperten_september18",
          },
        },
      ],
    },
    {
      code: "NLD",
      name: "Netherlands",
      inName: "the Netherlands", // how it reads in a sentence
      adjective: "Dutch",
      slot: 2,
      sets: [
        {
          id: "dgs",
          label: "Dutch Growth Study 2009, age 21",
          who: "21-year-olds, measured, 2009",
          m: { mu: 183.8, sd: 7.1 },
          w: { mu: 170.7, sd: 6.3 },
          sdNote: "σ as reported by the study.",
          source: {
            text: "Schönbeck et al., “The world's tallest nation has stopped growing taller”, Pediatric Research 2013",
            url: "https://doi.org/10.1038/pr.2012.189",
          },
        },
      ],
    },
    {
      code: "USA",
      name: "United States",
      inName: "the United States",
      adjective: "American",
      slot: 3,
      sets: [
        {
          id: "nhanes",
          label: "CDC NHANES 2015–2018, adults 20+",
          who: "Adults aged 20 and over, measured, 2015–2018",
          m: { mu: 175.3, sd: 7.5 },
          w: { mu: 161.3, sd: 6.9 },
          sdNote:
            "Women's σ worked out from the CDC's 5th and 95th percentiles (149.8 and 172.5 cm); men's σ set to 7.5 cm.",
          source: {
            text: "CDC / NCHS, Anthropometric Reference Data for Children and Adults: United States, 2015–2018 (2021)",
            url: "https://stacks.cdc.gov/view/cdc/100478",
          },
        },
      ],
    },
    {
      code: "JPN",
      name: "Japan",
      adjective: "Japanese",
      slot: 4,
      sets: [
        {
          id: "mext",
          label: "School Health Statistics 2018, age 17",
          who: "17-year-olds, measured, 2018",
          m: { mu: 170.6, sd: 5.9 },
          w: { mu: 157.8, sd: 5.3 },
          sdNote: "σ set to 5.9 cm (men) and 5.3 cm (women), close to the spread the survey reports for 17-year-olds.",
          source: {
            text: "Ministry of Education (MEXT), School Health Statistics Survey 2018",
            url: "https://www.mext.go.jp/b_menu/toukei/chousa05/hoken/1268826.htm",
          },
        },
      ],
    },
  ];

  /*
   * Grip strength (kg) for men and women by age group, from two studies.
   * "uk": Dodds et al. 2014, "Grip Strength across the Life Course: Normative
   * Data from Twelve British Studies", PLOS ONE 9(12):e113637, Table 2: mean
   * (SD) at exact ages 25, 35 … 75 (the best of several squeezes). The page's
   * age group "20–29" shows age 25, and so on; "70+" shows age 75.
   * "au": Massy-Westropp et al. 2011, "Hand Grip Strength: age and gender
   * stratified normative data in a population-based study", BMC Research Notes
   * 4:127 (adults in South Australia), Table 1: right hand, mean (SD).
   */
  const grips = (rows) =>
    ["20–29", "30–39", "40–49", "50–59", "60–69", "70+"].map((age, i) => {
      const [mm, ms, wm, ws] = rows[i];
      return { age, m: { mu: mm, sd: ms }, w: { mu: wm, sd: ws } };
    });
  const GRIP_STUDIES = {
    uk: {
      label: "Britain",
      text: "Dodds et al., “Grip Strength across the Life Course: Normative Data from Twelve British Studies”, PLOS ONE 2014",
      url: "https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0113637",
      where: "Table 2 (Great Britain, ages 25, 35 … 75, best of several squeezes)",
      who: (age) => "Britain, age " + (age === "70+" ? 75 : Number(age.slice(0, 2)) + 5),
      data: grips([
        [48.8, 8.7, 30.6, 5.6],
        [51.6, 10.1, 31.3, 6.2],
        [48.8, 10.3, 29.9, 6.4],
        [46.2, 9.8, 27.5, 6.4],
        [42.3, 8.6, 25.3, 6.0],
        [35.6, 7.6, 21.4, 5.4],
      ]),
    },
    au: {
      label: "Australia",
      text: "Massy-Westropp et al., “Hand Grip Strength: age and gender stratified normative data in a population-based study”, BMC Research Notes 2011",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3101655/",
      where: "Table 1 (South Australia, right hand, average of three squeezes)",
      who: (age) => "South Australia, ages " + age + ", right hand",
      data: grips([
        [47, 9.5, 30, 7.0],
        [47, 9.7, 31, 6.4],
        [47, 9.5, 29, 5.7],
        [45, 8.4, 28, 6.3],
        [40, 8.3, 24, 5.3],
        [33, 7.8, 20, 5.8],
      ]),
    },
  };
  const GRIP_AGES = GRIP_STUDIES.uk.data.map((g) => g.age);
  const MEASURES = [
    { key: "height", label: "Height" },
    { key: "grip", label: "Grip strength" },
    { key: "iq", label: "IQ" },
  ];
  // The IQ tab's model and zoom levels (see "The IQ model" further down).
  const IQ_DEFAULT = { ratio: 1.08, gap: 0 };
  const IQ_ZOOMS = [
    { key: "all", label: "Whole curve" },
    { key: "0.1", label: "10%", t: 0.1 },
    { key: "0.01", label: "1%", t: 0.01 },
    { key: "0.001", label: "0.1%", t: 0.001 },
    { key: "0.0001", label: "0.01%", t: 0.0001 },
    { key: "0.00001", label: "0.001%", t: 0.00001 },
    { key: "0.000001", label: "0.0001%", t: 0.000001 },
  ];
  const IQ_ENDS = [
    { key: "top", label: "Top" },
    { key: "bottom", label: "Bottom" },
  ];

  const SEXES = [
    { key: "m", label: "Men", lower: "men" },
    { key: "w", label: "Women", lower: "women" },
  ];
  const SEX_OPTIONS = [
    { key: "m", label: "Men" },
    { key: "w", label: "Women" },
    { key: "both", label: "Both" },
  ];

  const byCode = Object.fromEntries(HEIGHT_DATA.map((c) => [c.code, c]));
  const STORE = "stat-normal-v1";

  /* ---------- What you picked (remembered in this browser) ---------- */

  const copy = (x) => JSON.parse(JSON.stringify(x));
  const freshParams = (c, setId) => {
    const set = c.sets.find((s) => s.id === setId) || c.sets[0];
    return { m: copy(set.m), w: copy(set.w) };
  };

  const state = {
    countries: HEIGHT_DATA.map((c) => c.code),
    sex: "m",
    measure: "height", // "height" or "grip"
    gripAge: "20–29", // the age group on the grip-strength page
    gripStudy: "uk", // ... and whose numbers: "uk" or "au"
    grip: null, // your own grip in kg (optional)
    home: "DNK", // "Where you'd stand": the country you compare from
    mixCountry: "DNK", // "Men and women along the curve": the country on the height page
    iqRatio: 1.08, // IQ tab: men's spread / women's spread
    iqGap: 0, // ... men's average minus women's
    iqZoom: "all", // ... "all" or the share at the end to zoom into ("0.00001" = 0.001%)
    iqEnd: "top", // ... which end
    rankSex: "m", // ... and whether you compare with men or women
    sets: Object.fromEntries(HEIGHT_DATA.map((c) => [c.code, c.sets[0].id])), // or "custom"
    params: Object.fromEntries(HEIGHT_DATA.map((c) => [c.code, freshParams(c, c.sets[0].id)])),
    people: [{ id: 1, name: "Example", h: 185 }],
    selected: 1,
    next: 2,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (saved && Array.isArray(saved.people)) {
      state.people = saved.people.filter((p) => p && typeof p.h === "number");
      state.selected = saved.selected;
      state.next = saved.next || state.people.reduce((n, p) => Math.max(n, p.id + 1), 1);
      if (SEX_OPTIONS.some((o) => o.key === saved.sex)) state.sex = saved.sex;
      if (byCode[saved.home]) state.home = saved.home;
      if (byCode[saved.mixCountry]) state.mixCountry = saved.mixCountry;
      if (saved.iqRatio >= 1 && saved.iqRatio <= 1.2) state.iqRatio = saved.iqRatio;
      if (saved.iqGap >= -6 && saved.iqGap <= 6) state.iqGap = saved.iqGap;
      if (IQ_ZOOMS.some((z) => z.key === saved.iqZoom)) state.iqZoom = saved.iqZoom;
      if (IQ_ENDS.some((z) => z.key === saved.iqEnd)) state.iqEnd = saved.iqEnd;
      if (MEASURES.some((x) => x.key === saved.measure)) state.measure = saved.measure;
      if (GRIP_AGES.includes(saved.gripAge)) state.gripAge = saved.gripAge;
      if (GRIP_STUDIES[saved.gripStudy]) state.gripStudy = saved.gripStudy;
      if (typeof saved.grip === "number") state.grip = saved.grip;
      if (SEXES.some((s) => s.key === saved.rankSex)) state.rankSex = saved.rankSex;
      const countries = (saved.countries || []).filter((c) => byCode[c]);
      if (countries.length) state.countries = HEIGHT_DATA.map((c) => c.code).filter((c) => countries.includes(c));
      HEIGHT_DATA.forEach((c) => {
        const set = saved.sets && saved.sets[c.code];
        if (set === "custom" && saved.params && saved.params[c.code]) {
          state.sets[c.code] = "custom";
          state.params[c.code] = saved.params[c.code];
        } else if (c.sets.some((s) => s.id === set)) {
          state.sets[c.code] = set;
          state.params[c.code] = freshParams(c, set);
        }
      });
    }
  } catch (e) {
    /* nothing saved, or the browser blocks saving: start fresh */
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) {
      /* private window: just don't remember */
    }
  }

  /* ---------- Maths ---------- */

  function pdf(x, mu, sd) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }
  // The error function (Abramowitz & Stegun 7.1.26), good to about 1e-7.
  function erf(x) {
    const s = Math.sign(x);
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  // The share of people shorter than x (the area under the curve to the left of x).
  const cdf = (x, mu, sd) => 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));

  /* ---------- Text ---------- */

  const fmt = (n, d = 1) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const signed = (n, d = 1) => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n), d);
  function pct(p) {
    const v = p * 100;
    if (v < 0.1) return "< 0.1%";
    if (v > 99.9) return "> 99.9%";
    return fmt(v, v < 1 || v > 99 ? 1 : 0) + "%";
  }
  // Accepts "183", "183.5" and "183,5".
  function parseNum(s) {
    if (s == null) return NaN;
    s = String(s).trim().replace(/\s/g, "").replace(",", ".");
    return s === "" ? NaN : Number(s);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const color = (code) => "var(--series-" + byCode[code].slot + ")";
  const mix = (code, amount) => "color-mix(in srgb, " + color(code) + " " + amount + "%, transparent)";
  const swatch = (code) => '<span class="swatch" aria-hidden="true" style="background:' + color(code) + '"></span>';
  // A short line sample: solid for men, dashed for women (as on the chart).
  const lineKey = (code, sex) =>
    '<svg class="nd-line-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' +
    color(code) +
    '" stroke-width="2.25" stroke-linecap="round"' +
    (sex === "w" ? ' stroke-dasharray="5 3.5"' : "") +
    "/></svg>";

  const sexes = () => SEXES.filter((s) => state.sex === "both" || state.sex === s.key);
  // Every curve on screen: one per picked country and sex.
  const curves = () => {
    const list = [];
    state.countries.forEach((code) => sexes().forEach((s) => list.push({ code, sex: s.key, ...state.params[code][s.key] })));
    return list;
  };
  const groupName = (code, sex) => byCode[code].adjective + " " + SEXES.find((s) => s.key === sex).lower;

  /* ---------- Building the page (once) ---------- */

  let root = null;
  const $ = (id) => root.querySelector("#" + id);

  function build(container) {
    root = container;
    root.innerHTML = `
      <div class="nd-measure-bar">
        <div class="segmented nd-measure" id="nd-measure" role="group" aria-label="What to measure"></div>
      </div>
      <div class="nd-view" id="nd-grip-view" hidden></div>
      <div class="nd-view" id="nd-iq-view" hidden></div>
      <div class="nd-view" id="nd-height-view">
      <p class="metric-description">Type in a height and see where it falls on the bell curve of men and women in four countries:
      how far it is from the average, its z-score, and the share of people who are shorter.</p>

      <div class="nd-grid">
        <section class="card nd-people" aria-labelledby="nd-people-title">
          <div class="country-bar-head">
            <h2 class="country-bar-title" id="nd-people-title">Heights <span class="setting-count" id="nd-count"></span></h2>
            <button type="button" class="nd-clear" id="nd-clear">Clear all</button>
          </div>
          <ul class="nd-chips" id="nd-chips" aria-label="Heights on the chart"></ul>
          <form class="nd-form" id="nd-form" autocomplete="off" novalidate>
            <label class="nd-field">
              <span class="setting-hint">Name (optional)</span>
              <input class="nd-input" type="text" id="nd-name" placeholder="e.g. Erik" maxlength="24" />
            </label>
            <label class="nd-field nd-field-h">
              <span class="setting-hint">Height (cm)</span>
              <input class="nd-input" type="text" id="nd-height" inputmode="decimal" placeholder="e.g. 183.5" aria-describedby="nd-error" />
            </label>
            <button class="button nd-add" type="submit" id="nd-add"></button>
          </form>
          <p class="nd-error" id="nd-error" role="status"></p>
        </section>

        <section class="card nd-chart" aria-labelledby="nd-chart-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="nd-chart-title">Height distribution</h2>
              <p class="card-sub">Centimetres. Hover or tap the chart to read off any height.</p>
            </div>
            <div class="segmented" id="nd-sex" role="group" aria-label="Men or women"></div>
          </div>
          <p class="chart-legend nd-legend" id="nd-legend"></p>
          <div class="nd-chart-wrap" id="nd-wrap">
            <svg id="nd-svg" role="img" aria-label="Normal distributions of height"></svg>
            <div class="nd-tip" id="nd-tip" hidden></div>
          </div>
        </section>

        <aside class="card settings nd-settings" aria-labelledby="nd-settings-title">
          <h2 id="nd-settings-title">Compare with</h2>
          <fieldset class="setting-group">
            <legend class="setting-label">Countries</legend>
            <div class="switches" id="nd-countries"></div>
          </fieldset>
          <div class="setting-group" id="nd-sets"></div>
        </aside>
      </div>

      <section class="card nd-chart nd-mix" aria-labelledby="nd-mix-height-title">
        <div class="card-head">
          <div class="card-title">
            <h2 id="nd-mix-height-title">Sex composition across the height distribution</h2>
            <p class="card-sub" id="nd-mix-height-sub"></p>
          </div>
          <div class="segmented nd-mix-countries" id="nd-mix-country" role="group" aria-label="Country"></div>
        </div>
        <p class="chart-legend nd-legend" id="nd-mix-height-legend"></p>
        <p class="nd-mix-headline" id="nd-mix-height-headline"></p>
        <div class="nd-chart-wrap" id="nd-mix-height-wrap">
          <svg id="nd-mix-height-svg" role="img"></svg>
          <div class="nd-tip" id="nd-mix-height-tip" hidden></div>
        </div>
        <p class="setting-hint nd-mix-note" id="nd-mix-height-note"></p>
      </section>

      <section class="card nd-rank" aria-labelledby="nd-rank-title">
        <div class="card-head">
          <div class="card-title">
            <h2 id="nd-rank-title">Where you'd stand</h2>
            <p class="card-sub">The same height, ranked in each country.</p>
          </div>
          <div class="nd-rank-controls">
            <div class="segmented" id="nd-rank-sex" role="group" aria-label="Compare with men or women"></div>
            <label class="nd-rank-home">
              <span class="setting-label">Your country</span>
              <span class="select-button"><select id="nd-home"></select><span id="nd-home-chevron"></span></span>
            </label>
          </div>
        </div>
        <p class="nd-rank-headline" id="nd-rank-headline"></p>
        <ol class="nd-rank-list" id="nd-rank-list"></ol>
        <p class="setting-hint" id="nd-rank-hint"></p>
      </section>

      <section class="nd-result" aria-labelledby="nd-result-title">
        <h2 class="setting-label nd-result-title" id="nd-result-title"></h2>
        <div class="kpis nd-kpis" id="nd-kpis"></div>
      </section>

      <section class="card nd-table-card" aria-labelledby="nd-table-title">
        <div class="card-title">
          <h2 id="nd-table-title">The distributions</h2>
          <p class="card-sub">On a normal distribution the average and the median are the same.</p>
        </div>
        <div class="nd-table-wrap"><table class="nd-table" id="nd-table"></table></div>
        <details class="nd-own">
          <summary>Use your own numbers (μ and σ)</summary>
          <div class="nd-own-grid" id="nd-own"></div>
          <p class="setting-hint">Changing a number switches that country to “Your own numbers”. Pick its data set again to go back.</p>
        </details>
      </section>

      <section class="card nd-explain" aria-labelledby="nd-explain-title">
        <h2 id="nd-explain-title">How to read it</h2>
        <p>A normal distribution is symmetric around its average μ, so <b>average = median = mode</b>: exactly half
        of people are shorter than the average. Real heights are close to normally distributed, so in practice the median
        sits very close to the average.</p>
        <p><code>z = (x − μ) / σ</code> says how many spreads (standard deviations, σ) a height x is from the average.
        <code>Percentile = Φ(z) × 100</code> is the share of people shorter than x: the shaded area on the chart.
        About 68% of people are within 1σ of the average, and 95% within 1.96σ.</p>
        <p>The four surveys measured different ages and years (see “Measured” in the table), so a difference of a
        centimetre or two between countries shouldn't be over-read. Younger groups are usually a little taller than all adults together.</p>
        <ul class="nd-sources" id="nd-sources"></ul>
      </section>
      </div>`;

    // Height / Grip strength
    MEASURES.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.dataset.key = o.key;
      b.addEventListener("click", () => {
        if (state.measure === o.key) return;
        // Height <-> Grip strength swaps the page with the "flow" slide
        // (js/motion.js); Grip strength is to the right, so it flows forward.
        const order = MEASURES.map((x) => x.key);
        const direction = order.indexOf(o.key) > order.indexOf(state.measure) ? "forward" : "backward";
        state.measure = o.key;
        if (Dash.motion && Dash.motion.viewTransition) Dash.motion.viewTransition(update, direction);
        else update();
      });
      $("nd-measure").appendChild(b);
    });
    buildGrip();
    buildMix("height");
    buildMix("grip");
    buildIq();

    // The country on the height page's "sex composition" chart
    HEIGHT_DATA.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = c.name;
      b.dataset.key = c.code;
      b.addEventListener("click", () => {
        state.mixCountry = c.code;
        update();
      });
      $("nd-mix-country").appendChild(b);
    });

    // Men / Women / Both
    const sexBox = $("nd-sex");
    SEX_OPTIONS.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.dataset.key = o.key;
      b.addEventListener("click", () => {
        state.sex = o.key;
        // "Where you'd stand" follows Men or Women on the chart.
        if (o.key !== "both") state.rankSex = o.key;
        update();
      });
      sexBox.appendChild(b);
    });

    // "Where you'd stand": men or women, and your own country
    const rankSex = $("nd-rank-sex");
    SEXES.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.dataset.key = o.key;
      b.addEventListener("click", () => {
        state.rankSex = o.key;
        update();
      });
      rankSex.appendChild(b);
    });
    const home = $("nd-home");
    HEIGHT_DATA.forEach((c) => home.add(new Option(c.name, c.code)));
    $("nd-home-chevron").replaceWith(document.createRange().createContextualFragment(Dash.icon("chevron")));
    home.addEventListener("change", () => {
      state.home = home.value;
      update();
    });

    // Country switches
    const list = $("nd-countries");
    HEIGHT_DATA.forEach((c) => {
      const label = document.createElement("label");
      label.className = "switch-row";
      label.innerHTML = '<span class="switch-text">' + swatch(c.code) + esc(c.name) + '</span><input type="checkbox" switch role="switch" />';
      const input = label.querySelector("input");
      input.dataset.code = c.code;
      input.addEventListener("change", () => {
        const on = input.checked;
        state.countries = HEIGHT_DATA.map((x) => x.code).filter((x) => (x === c.code ? on : state.countries.includes(x)));
        update();
      });
      list.appendChild(label);
    });

    // A data-set menu for each country that has more than one.
    const sets = $("nd-sets");
    HEIGHT_DATA.filter((c) => c.sets.length > 1).forEach((c) => {
      const id = "nd-set-" + c.code;
      const wrap = document.createElement("div");
      wrap.className = "setting-group";
      wrap.innerHTML =
        '<label class="setting-label" for="' + id + '">' + esc(c.adjective) + ' numbers</label>' +
        '<span class="select-button nd-select"><select id="' + id + '"></select>' + Dash.icon("chevron") + "</span>";
      const select = wrap.querySelector("select");
      c.sets.forEach((s) => select.add(new Option(s.label, s.id)));
      select.add(new Option("Your own numbers", "custom"));
      select.addEventListener("change", () => pickSet(c.code, select.value));
      sets.appendChild(wrap);
    });
    if (!sets.children.length) sets.remove();
    else sets.replaceWith(...sets.children);

    // Your own μ and σ
    const own = $("nd-own");
    own.innerHTML =
      '<span></span><span class="setting-hint">Men μ</span><span class="setting-hint">Men σ</span><span class="setting-hint">Women μ</span><span class="setting-hint">Women σ</span>' +
      HEIGHT_DATA.map(
        (c) =>
          '<span class="nd-own-name">' + swatch(c.code) + esc(c.name) + "</span>" +
          ["m", "w"]
            .map((sex) =>
              ["mu", "sd"]
                .map(
                  (k) =>
                    '<input class="nd-input" type="text" inputmode="decimal" data-code="' + c.code + '" data-sex="' + sex + '" data-k="' + k +
                    '" aria-label="' + esc(c.name) + " " + (sex === "m" ? "men" : "women") + " " + (k === "mu" ? "average μ" : "spread σ") + '" />',
                )
                .join(""),
            )
            .join(""),
      ).join("");
    own.querySelectorAll("input").forEach((input) =>
      input.addEventListener("input", () => {
        const { code, sex, k } = input.dataset;
        const v = parseNum(input.value);
        const ok = k === "mu" ? v >= 100 && v <= 230 : v >= 1 && v <= 25;
        input.classList.toggle("is-bad", !ok);
        if (!ok) return;
        state.params[code][sex][k] = v;
        state.sets[code] = "custom";
        update({ keepInputs: true });
      }),
    );

    // Sources
    $("nd-sources").innerHTML = HEIGHT_DATA.map((c) =>
      c.sets
        .map(
          (s) =>
            "<li>" + swatch(c.code) + "<span><b>" + esc(c.name) + ":</b> " + '<a href="' + esc(s.source.url) + '" target="_blank" rel="noopener">' +
            esc(s.source.text) + "</a>. " + esc(s.sdNote) + "</span></li>",
        )
        .join(""),
    ).join("");

    // Adding and removing heights
    $("nd-add").innerHTML = Dash.icon("plus") + "<span>Add</span>";
    $("nd-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const hIn = $("nd-height");
      const nIn = $("nd-name");
      const h = parseNum(hIn.value);
      if (!(h >= 100 && h <= 250)) {
        $("nd-error").textContent = "Type a height between 100 and 250 cm (for example 183 or 183.5).";
        hIn.classList.add("is-bad");
        hIn.focus();
        return;
      }
      $("nd-error").textContent = "";
      hIn.classList.remove("is-bad");
      const id = state.next++;
      state.people.push({ id, name: nIn.value.trim(), h: Math.round(h * 10) / 10 });
      state.selected = id;
      hIn.value = "";
      nIn.value = "";
      update();
    });
    $("nd-height").addEventListener("input", () => {
      $("nd-height").classList.remove("is-bad");
      $("nd-error").textContent = "";
    });
    $("nd-clear").addEventListener("click", () => {
      state.people = [];
      state.selected = null;
      update();
    });
    $("nd-chips").addEventListener("click", (e) => {
      const remove = e.target.closest("[data-remove]");
      const pick = e.target.closest("[data-pick]");
      if (remove) {
        const id = Number(remove.dataset.remove);
        state.people = state.people.filter((p) => p.id !== id);
        if (state.selected === id) state.selected = state.people.length ? state.people[state.people.length - 1].id : null;
        update();
      } else if (pick) {
        state.selected = Number(pick.dataset.pick);
        update();
      }
    });

    // The chart
    const svg = $("nd-svg");
    svg.addEventListener("pointermove", hover);
    svg.addEventListener("pointerdown", hover);
    svg.addEventListener("pointerleave", hideHover);
    svg.addEventListener("click", (e) => {
      const marker = e.target.closest("[data-id]");
      if (marker) {
        state.selected = Number(marker.dataset.id);
        update();
      }
    });
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => root.offsetParent && drawChart(), 60);
    }).observe($("nd-wrap"));
  }

  function pickSet(code, setId) {
    state.sets[code] = setId;
    if (setId !== "custom") state.params[code] = freshParams(byCode[code], setId);
    update();
  }

  /* ---------- Drawing ---------- */

  let geo = null;

  // Ultrawide screens (the same query as the "Ultrawide screens" part of css/juice.css):
  // the chart is very wide there, so it gets taller too instead of a flat strip.
  const ULTRAWIDE = "(min-width: 2000px) and (min-aspect-ratio: 2/1)";
  function chartHeight(W) {
    if (W < 560) return 260;
    if (!window.matchMedia(ULTRAWIDE).matches) return 340;
    return Math.round(Math.max(340, Math.min(W * 0.45, window.innerHeight - 420, 640)));
  }

  function drawChart() {
    const wrap = $("nd-wrap");
    const svg = $("nd-svg");
    const list = curves();
    const W = Math.max(280, wrap.clientWidth);
    const H = chartHeight(W) + Math.min(state.people.length, 5) * 6;
    const m = { t: 40, r: 12, b: 34, l: 12 };
    const iw = W - m.l - m.r;
    const hs = state.people.map((p) => p.h);
    const xmin = Math.floor(Math.min(140, ...hs.map((h) => h - 6)) / 5) * 5;
    const xmax = Math.ceil(Math.max(210, ...hs.map((h) => h + 6)) / 5) * 5;
    let ymax = 0;
    list.forEach((c) => (ymax = Math.max(ymax, pdf(c.mu, c.mu, c.sd))));
    ymax = (ymax || 0.07) * 1.1;
    const X = (v) => m.l + ((v - xmin) / (xmax - xmin)) * iw;
    const clampX = (h) => Math.min(Math.max(h, xmin), xmax);

    // Name labels at the top, in as many rows as needed so they don't overlap.
    const styles = getComputedStyle(document.documentElement);
    const bodyFont = styles.getPropertyValue("--font-body").trim() || "sans-serif";
    const numberFont = styles.getPropertyValue("--font-axis").trim() || styles.getPropertyValue("--font-number").trim() || bodyFont;
    const ctx = drawChart.ctx || (drawChart.ctx = document.createElement("canvas").getContext("2d"));
    ctx.font = "600 12px " + bodyFont;
    const sorted = [...state.people].sort((a, b) => a.h - b.h);
    const rowsEnd = [];
    sorted.forEach((p) => {
      const cx = X(clampX(p.h));
      const options = [(p.name ? p.name.slice(0, 14) + " · " : "") + fmt(p.h) + " cm", fmt(p.h)];
      let pick = null;
      for (const label of options) {
        const w = ctx.measureText(label).width + 4;
        const x0 = Math.min(Math.max(cx - w / 2, 2), W - w - 2);
        let row = rowsEnd.findIndex((end) => end < x0);
        if (row < 0 && rowsEnd.length < 5) row = rowsEnd.length;
        if (row >= 0) {
          pick = { label, w, x0, row };
          break;
        }
      }
      if (!pick) {
        const label = options[1];
        const w = ctx.measureText(label).width + 4;
        const x0 = Math.min(Math.max(cx - w / 2, 2), W - w - 2);
        pick = { label, w, x0, row: rowsEnd.indexOf(Math.min(...rowsEnd)) };
      }
      rowsEnd[pick.row] = pick.x0 + pick.w + 8;
      p._label = { text: pick.label, x: pick.x0 + pick.w / 2, row: pick.row, cx };
    });
    m.t = Math.max(24, 14 + rowsEnd.length * 17 + 14);
    const ih = H - m.t - m.b;
    const Y = (v) => m.t + ih - (v / ymax) * ih;
    geo = { X, xmin, xmax, m, iw, W };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("height", H);

    let o = "";
    // Grid and the centimetre scale
    const step = xmax - xmin > 90 ? 20 : 10;
    for (let t = Math.ceil(xmin / step) * step; t <= xmax; t += step) {
      o += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${m.t + ih}" style="stroke:var(--grid)" stroke-width="1"/>`;
      o += `<text x="${X(t)}" y="${m.t + ih + 22}" text-anchor="middle" font-size="12" style="fill:var(--muted);font-family:${numberFont}">${t}</text>`;
    }

    const selected = state.people.find((p) => p.id === state.selected);
    const path = (c, from, to) => {
      let d = "";
      const n = Math.max(2, Math.round((to - from) * 4));
      for (let i = 0; i <= n; i++) {
        const x = from + ((to - from) * i) / n;
        d += (i ? "L" : "M") + X(x).toFixed(1) + "," + Y(pdf(x, c.mu, c.sd)).toFixed(1);
      }
      return d;
    };
    const close = (to, from) => `L${X(to)},${Y(0)}L${X(from)},${Y(0)}Z`;
    // With one or two curves, colour them in, and shade the share shorter than the picked height.
    // With more, that would turn into a muddle, so only the lines show.
    const fill = list.length <= 2;
    if (fill) {
      list.forEach((c) => {
        o += `<path d="${path(c, xmin, xmax)}${close(xmax, xmin)}" style="fill:${mix(c.code, 7)}"/>`;
        if (selected) {
          const cx = clampX(selected.h);
          o += `<path d="${path(c, xmin, cx)}${close(cx, xmin)}" style="fill:${mix(c.code, 22)}"/>`;
        }
      });
    }
    // The average (= median) of each curve
    list.forEach((c) => {
      o += `<line x1="${X(c.mu)}" x2="${X(c.mu)}" y1="${Y(0)}" y2="${Y(pdf(c.mu, c.mu, c.sd))}" style="stroke:${color(c.code)}" stroke-width="1.25" stroke-dasharray="2 3" opacity="0.7"/>`;
    });
    list.forEach((c) => {
      o += `<path d="${path(c, xmin, xmax)}" fill="none" style="stroke:${color(c.code)}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"${
        c.sex === "w" ? ' stroke-dasharray="7 4.5"' : ""
      }/>`;
    });
    if (fill) {
      list.forEach((c) => {
        o += `<text x="${X(c.mu)}" y="${Y(pdf(c.mu, c.mu, c.sd)) - 8}" text-anchor="middle" font-size="12" font-weight="500" style="fill:var(--muted);stroke:var(--panel);font-family:${numberFont}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">μ = ${fmt(c.mu)}</text>`;
      });
    }
    o += `<line x1="${m.l}" x2="${m.l + iw}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--border-strong)" stroke-width="1"/>`;

    // Each height: a line down to the scale, dots where it meets each curve, a label on top.
    let labels = "";
    const rowY = (row) => 14 + row * 17;
    sorted.forEach((p) => {
      const isSel = p.id === state.selected;
      const L = p._label;
      o += `<g class="nd-marker" data-id="${p.id}" opacity="${isSel ? 1 : 0.6}">`;
      o += `<line x1="${L.cx}" x2="${L.cx}" y1="${rowY(L.row) + 5}" y2="${Y(0)}" style="stroke:var(--text)" stroke-width="${isSel ? 1.75 : 1.25}"/>`;
      list.forEach((c) => {
        o += `<circle cx="${L.cx}" cy="${Y(pdf(clampX(p.h), c.mu, c.sd))}" r="4.5" style="fill:${color(c.code)};stroke:var(--panel)" stroke-width="2"/>`;
      });
      o += `<rect x="${L.cx - 10}" y="${rowY(L.row) - 14}" width="20" height="${Y(0) - rowY(L.row) + 14}" fill="transparent"/>`;
      o += "</g>";
      labels += `<text class="nd-marker" data-id="${p.id}" x="${L.x}" y="${rowY(L.row)}" text-anchor="middle" font-size="12" font-weight="${
        isSel ? 600 : 500
      }" style="fill:var(--text);stroke:var(--panel);font-family:${bodyFont}" opacity="${isSel ? 1 : 0.75}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${esc(L.text)}</text>`;
    });
    o += labels;
    o += `<line id="nd-hover" x1="0" x2="0" y1="${m.t}" y2="${Y(0)}" style="stroke:var(--muted);display:none;pointer-events:none" stroke-width="1"/>`;
    svg.innerHTML = o;

    const names = list.map((c) => groupName(c.code, c.sex)).join(", ");
    svg.setAttribute("aria-label", "Bell curves of height for " + names + ".");
  }

  function hover(e) {
    if (!geo) return;
    const svg = $("nd-svg");
    const tip = $("nd-tip");
    const r = svg.getBoundingClientRect();
    const sx = (e.clientX - r.left) * (geo.W / r.width);
    if (sx < geo.m.l || sx > geo.m.l + geo.iw) return hideHover();
    const x = geo.xmin + ((sx - geo.m.l) / geo.iw) * (geo.xmax - geo.xmin);
    const line = svg.querySelector("#nd-hover");
    line.setAttribute("x1", sx);
    line.setAttribute("x2", sx);
    line.style.display = "";
    let html = '<p class="nd-tip-title">' + fmt(x) + " cm</p><ul>";
    curves().forEach((c) => {
      html += "<li>" + lineKey(c.code, c.sex) + "<span>" + esc(groupName(c.code, c.sex)) + '</span><b>' + pct(cdf(x, c.mu, c.sd)) + "</b></li>";
    });
    html += '</ul><p class="nd-tip-note">share who are shorter</p>';
    tip.innerHTML = html;
    tip.hidden = false;
    const px = (sx / geo.W) * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, px + 14 + tw > r.width ? px - 14 - tw : px + 14) + "px";
    tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 12) + "px";
  }

  function hideHover() {
    $("nd-tip").hidden = true;
    const line = $("nd-svg").querySelector("#nd-hover");
    if (line) line.style.display = "none";
  }

  function renderChips() {
    $("nd-count").textContent = state.people.length ? String(state.people.length) : "";
    $("nd-clear").hidden = !state.people.length;
    $("nd-chips").innerHTML = state.people
      .map((p) => {
        const sel = p.id === state.selected;
        return (
          '<li class="country-chip nd-chip' + (sel ? " is-selected" : "") + '">' +
          '<button type="button" class="nd-chip-pick" data-pick="' + p.id + '" aria-pressed="' + sel + '">' +
          '<span class="nd-chip-name">' + esc(p.name || "No name") + '</span><span class="chip-value">' + fmt(p.h) + " cm</span></button>" +
          '<button type="button" class="chip-remove" data-remove="' + p.id + '" aria-label="Remove ' + esc(p.name || fmt(p.h) + " cm") + '">' +
          Dash.icon("close") + "</button></li>"
        );
      })
      .join("");
    if (!state.people.length) $("nd-chips").innerHTML = '<li class="setting-hint nd-empty">No heights yet. Add one below.</li>';
  }

  function renderLegend() {
    const items = [];
    state.countries.forEach((code) => items.push("<span>" + swatch(code) + esc(byCode[code].name) + "</span>"));
    if (state.sex === "both") {
      items.push('<span class="nd-legend-key">' + lineKeyMono("m") + "Men</span>");
      items.push('<span class="nd-legend-key">' + lineKeyMono("w") + "Women</span>");
    }
    $("nd-legend").innerHTML = items.join("");
  }
  const lineKeyMono = (sex) =>
    '<svg class="nd-line-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:var(--text)" stroke-width="2" stroke-linecap="round"' +
    (sex === "w" ? ' stroke-dasharray="5 3.5"' : "") +
    "/></svg>";

  /* ---------- Where you'd stand: the same height ranked in every country ---------- */

  // "the top 10%" / "the bottom 30%" for the share of people shorter (p, 0–1).
  function rankText(p) {
    const above = p >= 0.5;
    const share = (above ? 1 - p : p) * 100;
    let n;
    if (share < 0.1) n = "0.1";
    else if (share < 1) n = fmt(Math.ceil(share * 10) / 10, 1);
    else n = String(Math.min(50, Math.ceil(share)));
    return (above ? "Top " : "Bottom ") + n + "%";
  }

  function renderRank() {
    const p = state.people.find((x) => x.id === state.selected);
    const sex = SEXES.find((s) => s.key === state.rankSex);
    const homeCode = state.home;
    const home = byCode[homeCode];
    $("nd-home").value = homeCode;
    $("nd-rank-sex")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === state.rankSex)));
    const list = $("nd-rank-list");
    if (!p) {
      $("nd-rank-headline").textContent = "Add a height above to see where it would rank in each country.";
      list.innerHTML = "";
      $("nd-rank-hint").textContent = "";
      return;
    }

    // Where the height sits in your own country (as a z-score), and the
    // height that would sit at the same place in each of the other countries.
    const hp = state.params[homeCode][sex.key];
    const zHome = (p.h - hp.mu) / hp.sd;
    const rows = HEIGHT_DATA.map((c) => {
      const { mu, sd } = state.params[c.code][sex.key];
      return { c, P: cdf(p.h, mu, sd), same: mu + zHome * sd, isHome: c.code === homeCode };
    }).sort((a, b) => b.P - a.P);

    // The headline: your own country, and the country where you'd stand out the most
    // (or, if that's your own country, the one where you'd stand out the least).
    const homeRow = rows.find((r) => r.isHome);
    const others = rows.filter((r) => !r.isHome);
    const best = others[0];
    const worst = others[others.length - 1];
    const who = p.name ? esc(p.name) + " is" : "this height is";
    const group = (c) => esc(c.adjective) + " " + sex.lower;
    let line =
      "At <b>" + fmt(p.h) + " cm</b>, " + who + " in the <b>" + rankText(homeRow.P).toLowerCase() + "</b> of " + group(home);
    if (best && best.P > homeRow.P) {
      line += ", and would be in the <b>" + rankText(best.P).toLowerCase() + "</b> in " + esc(best.c.inName || best.c.name) + ".";
    } else if (worst) {
      line += ", but only in the <b>" + rankText(worst.P).toLowerCase() + "</b> in " + esc(worst.c.inName || worst.c.name) + ".";
    }
    $("nd-rank-headline").innerHTML = line;

    // A ruler above the bars: shortest on the left, tallest on the right.
    let html =
      '<li class="nd-rank-row nd-rank-scale" aria-hidden="true"><span></span><span></span><span class="nd-strip-scale">' +
      '<span style="left:0">Shortest</span><span style="left:50%">Median</span><span style="left:90%">Top 10%</span>' +
      "</span><span></span></li>";
    rows.forEach((r) => {
      const pctShorter = Math.min(100, Math.max(0, r.P * 100));
      const sameText = r.isHome ? "your own height" : "same rank: " + fmt(r.same) + " cm";
      html +=
        '<li class="nd-rank-row' + (r.isHome ? " is-home" : "") + '">' +
        '<span class="nd-rank-country">' + swatch(r.c.code) + esc(r.c.name) + (r.isHome ? '<span class="nd-home-tag">You</span>' : "") + "</span>" +
        '<span class="nd-rank-badge">' + rankText(r.P) + "</span>" +
        '<span class="nd-strip" role="img" aria-label="Taller than ' + pct(r.P) + " of " + group(r.c) + '">' +
        '<span class="nd-strip-fill" style="width:' + pctShorter.toFixed(2) + "%;background:" + mix(r.c.code, 30) + '"></span>' +
        '<span class="nd-strip-tick" style="left:50%"></span><span class="nd-strip-tick" style="left:90%"></span>' +
        '<span class="nd-strip-dot" style="left:' + pctShorter.toFixed(2) + "%;background:" + color(r.c.code) + '"></span></span>' +
        '<span class="nd-rank-meta">Taller than ' + pct(r.P) + " · " + sameText + "</span></li>";
    });
    list.innerHTML = html;
    $("nd-rank-hint").textContent =
      "“Same rank” is the height that would put someone at the same place among " + sex.lower + " in that country as " +
      fmt(p.h) + " cm does in " + (home.inName || home.name) + ".";
  }

  function renderKpis() {
    const p = state.people.find((x) => x.id === state.selected);
    const title = $("nd-result-title");
    const box = $("nd-kpis");
    if (!p) {
      title.textContent = "How a height compares";
      box.innerHTML = '<p class="kpi nd-kpi-empty">Add a height above to see how it compares.</p>';
      return;
    }
    title.textContent = (p.name ? p.name + ", " : "") + fmt(p.h) + " cm, is taller than";
    box.classList.toggle("is-few", state.countries.length < 4);
    box.innerHTML = state.countries
      .map((code) => {
        let tile = '<div class="kpi nd-kpi"><span class="kpi-label">' + swatch(code) + esc(byCode[code].name) + "</span>";
        sexes().forEach((s) => {
          const { mu, sd } = state.params[code][s.key];
          const d = p.h - mu;
          const z = d / sd;
          const dir = Math.abs(d) < 0.05 ? "" : d > 0 ? " is-up" : " is-down";
          tile +=
            '<div class="nd-kpi-row"><span class="kpi-value">' + pct(cdf(p.h, mu, sd)) + '</span><span class="nd-kpi-of">of ' + s.lower + "</span></div>" +
            '<p class="kpi-delta' + dir + '">' + (dir ? Dash.icon(d > 0 ? "arrowUp" : "arrowDown") : Dash.icon("flat")) +
            '<span class="delta-amount">' + signed(d) + " cm</span>" + '<span class="delta-note">vs average · z = ' + signed(z, 2) + "</span></p>";
        });
        return tile + "</div>";
      })
      .join("");
  }

  function renderTable() {
    const head =
      "<thead><tr><th scope=\"col\">Group</th><th scope=\"col\" class=\"num\">Average</th><th scope=\"col\" class=\"num nd-sigma\">σ</th>" +
      '<th scope="col" class="num">Middle 68%</th><th scope="col" class="num">Middle 95%</th><th scope="col" class="num">Top 10% from</th>' +
      '<th scope="col">Measured</th></tr></thead>';
    let body = "<tbody>";
    state.countries.forEach((code) => {
      const set = byCode[code].sets.find((s) => s.id === state.sets[code]);
      sexes().forEach((s) => {
        const { mu, sd } = state.params[code][s.key];
        body +=
          "<tr><th scope=\"row\">" + lineKey(code, s.key) + esc(byCode[code].name) + ", " + s.lower + "</th>" +
          '<td class="num"><b>' + fmt(mu) + " cm</b></td>" +
          '<td class="num">' + fmt(sd) + " cm</td>" +
          '<td class="num">' + fmt(mu - sd) + "–" + fmt(mu + sd) + "</td>" +
          '<td class="num">' + fmt(mu - 1.96 * sd) + "–" + fmt(mu + 1.96 * sd) + "</td>" +
          '<td class="num">' + fmt(mu + 1.2816 * sd) + " cm</td>" +
          '<td class="nd-who">' + esc(set ? set.who : "Your own numbers") + "</td></tr>";
      });
    });
    $("nd-table").innerHTML = head + body + "</tbody>";
  }

  function renderControls(opts) {
    $("nd-sex")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === state.sex)));
    root.querySelectorAll("#nd-countries input").forEach((input) => {
      input.checked = state.countries.includes(input.dataset.code);
      // Keep at least one country on the chart.
      input.disabled = input.checked && state.countries.length === 1;
      input.closest(".switch-row").classList.toggle("is-disabled", input.disabled);
    });
    HEIGHT_DATA.forEach((c) => {
      const select = root.querySelector("#nd-set-" + c.code);
      if (select) select.value = state.sets[c.code];
    });
    if (!(opts && opts.keepInputs)) {
      root.querySelectorAll("#nd-own input").forEach((input) => {
        const { code, sex, k } = input.dataset;
        input.value = fmt(state.params[code][sex][k]);
        input.classList.remove("is-bad");
      });
    }
  }

  /* ---------- Grip strength: men and women, and how much they overlap ---------- */

  let gripGeo = null;
  const GRIP_COLORS = { m: "var(--series-1)", w: "var(--series-2)" };
  const gripStudy = () => GRIP_STUDIES[state.gripStudy] || GRIP_STUDIES.uk;
  const gripGroup = () => gripStudy().data.find((g) => g.age === state.gripAge) || gripStudy().data[0];

  // The share of the two curves that lies on top of each other (the overlapping
  // coefficient): the area under the lower of the two curves, added up.
  function overlapOf(a, b) {
    const from = Math.min(a.mu - 6 * a.sd, b.mu - 6 * b.sd);
    const to = Math.max(a.mu + 6 * a.sd, b.mu + 6 * b.sd);
    const n = 2000;
    const dx = (to - from) / n;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = from + (i + 0.5) * dx;
      sum += Math.min(pdf(x, a.mu, a.sd), pdf(x, b.mu, b.sd)) * dx;
    }
    return sum;
  }

  // Everything the page says about one age group.
  function gripStats(g) {
    const { m, w } = g;
    const pooled = Math.sqrt((m.sd * m.sd + w.sd * w.sd) / 2);
    return {
      overlap: overlapOf(m, w),
      // A woman picked at random is stronger than a man picked at random.
      womanBeatsMan: cdf(0, m.mu - w.mu, Math.sqrt(m.sd * m.sd + w.sd * w.sd)),
      // Women stronger than the average man, and men weaker than the average woman.
      womenAboveMenAvg: 1 - cdf(m.mu, w.mu, w.sd),
      menBelowWomenAvg: cdf(w.mu, m.mu, m.sd),
      d: (m.mu - w.mu) / pooled,
    };
  }

  function buildGrip() {
    const box = $("nd-grip-view");
    box.innerHTML = `
      <p class="metric-description">How hard men and women can squeeze with one hand, measured in kilograms with a
      grip meter. The two bell curves show how far apart men and women are, and the shaded part is where they overlap.</p>

      <div class="nd-grid nd-grip-grid">
        <section class="card nd-chart nd-grip-chart" aria-labelledby="nd-grip-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="nd-grip-title">Grip strength, men and women</h2>
              <p class="card-sub" id="nd-grip-sub"></p>
            </div>
          </div>
          <p class="chart-legend nd-legend" id="nd-grip-legend"></p>
          <div class="nd-chart-wrap" id="nd-grip-wrap">
            <svg id="nd-grip-svg" role="img"></svg>
            <div class="nd-tip" id="nd-grip-tip" hidden></div>
          </div>
        </section>

        <aside class="card settings nd-settings" aria-labelledby="nd-grip-settings-title">
          <h2 id="nd-grip-settings-title">Settings</h2>
          <div class="setting-group">
            <label class="setting-label" for="nd-grip-age">Age group</label>
            <span class="select-button nd-select"><select id="nd-grip-age"></select><span id="nd-grip-chevron"></span></span>
          </div>
          <div class="setting-group">
            <span class="setting-label" id="nd-grip-study-label">Numbers from</span>
            <div class="segmented nd-iq-seg" id="nd-grip-study" role="group" aria-labelledby="nd-grip-study-label"></div>
          </div>
          <div class="setting-group">
            <label class="setting-label" for="nd-grip-in">Your grip (kg)</label>
            <input class="nd-input" type="text" id="nd-grip-in" inputmode="decimal" placeholder="e.g. 52" aria-describedby="nd-grip-you" />
            <p class="setting-hint" id="nd-grip-you">Optional. Shows where your grip falls among men and women.</p>
          </div>
        </aside>
      </div>

      <section class="card nd-chart nd-mix" aria-labelledby="nd-mix-grip-title">
        <div class="card-head">
          <div class="card-title">
            <h2 id="nd-mix-grip-title">Sex composition across the grip strength distribution</h2>
            <p class="card-sub" id="nd-mix-grip-sub"></p>
          </div>
        </div>
        <p class="chart-legend nd-legend" id="nd-mix-grip-legend"></p>
        <p class="nd-mix-headline" id="nd-mix-grip-headline"></p>
        <p class="nd-play-hint">Drag across the chart to set a squeeze strength, and meet the 100 people who squeeze exactly that hard.</p>
        <div class="nd-chart-wrap nd-probe-wrap" id="nd-mix-grip-wrap">
          <svg id="nd-mix-grip-svg" role="img"></svg>
          <div class="nd-tip" id="nd-mix-grip-tip" hidden></div>
        </div>
        <div class="nd-probe-controls">
          <button type="button" class="button nd-play" id="nd-probe-play">Play</button>
          <input type="range" id="nd-probe-range" min="0" max="1000" step="1" aria-label="Squeeze strength" />
        </div>
        <div class="nd-probe-chips" id="nd-probe-chips" role="group" aria-label="Jump to"></div>
        <div class="nd-crowd-box">
          <p class="nd-crowd-kg"><b id="nd-crowd-kg"></b> <span>kg</span></p>
          <p class="nd-crowd-text" id="nd-crowd-text"></p>
          <div class="nd-crowd" id="nd-crowd" aria-hidden="true"></div>
        </div>
        <p class="setting-hint nd-mix-note" id="nd-mix-grip-note"></p>
      </section>

      <section class="card nd-duel" aria-labelledby="nd-duel-title">
        <div class="card-head">
          <div class="card-title">
            <h2 id="nd-duel-title">Squeeze-off</h2>
            <p class="card-sub">One woman and one man, picked at random. Who grips harder?</p>
          </div>
          <div class="nd-duel-buttons">
            <button type="button" class="button nd-duel-go" id="nd-duel-one">Squeeze!</button>
            <button type="button" class="button" id="nd-duel-hundred">Run 100</button>
            <button type="button" class="nd-clear" id="nd-duel-reset" hidden>Start over</button>
          </div>
        </div>
        <div class="nd-duel-arena">
          <div class="nd-duel-row"><span class="nd-duel-who">Woman</span><span class="nd-duel-track"><span class="nd-duel-bar is-w" id="nd-duel-w"></span></span><span class="nd-duel-kg" id="nd-duel-wkg">– kg</span></div>
          <div class="nd-duel-row"><span class="nd-duel-who">Man</span><span class="nd-duel-track"><span class="nd-duel-bar is-m" id="nd-duel-m"></span></span><span class="nd-duel-kg" id="nd-duel-mkg">– kg</span></div>
        </div>
        <p class="nd-duel-verdict" id="nd-duel-verdict" role="status"></p>
        <div class="nd-duel-dots" id="nd-duel-dots" aria-hidden="true"></div>
        <p class="setting-hint" id="nd-duel-tally"></p>
      </section>

      <section class="nd-result" aria-labelledby="nd-grip-kpi-title">
        <h2 class="setting-label nd-result-title" id="nd-grip-kpi-title"></h2>
        <div class="kpis" id="nd-grip-kpis"></div>
      </section>

      <section class="card nd-table-card" aria-labelledby="nd-grip-table-title">
        <div class="card-title">
          <h2 id="nd-grip-table-title">By age group</h2>
          <p class="card-sub">Kilograms. Click a row to show that age group on the chart.</p>
        </div>
        <div class="nd-table-wrap"><table class="nd-table nd-grip-table" id="nd-grip-table"></table></div>
      </section>

      <section class="card nd-explain" aria-labelledby="nd-grip-explain-title">
        <h2 id="nd-grip-explain-title">How to read it</h2>
        <p><b>Overlap</b> is the share of the two curves that lies on top of each other: the shaded area. 100% would mean men and
        women are spread out exactly the same; 0% that every man is stronger than every woman.</p>
        <p><b>A random woman vs a random man</b>: pick one woman and one man at random. This is the chance the woman has the stronger grip.
        It uses the difference between the two, which is also normally distributed: average μ<sub>men</sub> − μ<sub>women</sub>, spread
        <code>√(σ<sub>men</sub>² + σ<sub>women</sub>²)</code>.</p>
        <p><b>Cohen's d</b> is the gap between the averages measured in spreads (σ). About 0.2 counts as small, 0.5 medium and 0.8 large;
        grip strength is usually 2 or more, one of the biggest differences between men and women.</p>
        <p><b>Why two studies?</b> The same measurement gives somewhat different numbers in different places. The British numbers
        pool twelve studies and count the best squeeze; the Australian ones are one survey and average three squeezes, and show
        more overlap: at ages 30–39 a random woman out-grips a random man about 8% of the time there, against 4% in Britain.</p>
        <ul class="nd-sources"><li><span class="swatch" aria-hidden="true" style="background:var(--muted)"></span><span><b>Source:</b>
        <a id="nd-grip-source" href="" target="_blank" rel="noopener"></a>, <span id="nd-grip-where"></span>.
        The curves assume grip strength is normally distributed with that average and spread.</span></li></ul>
      </section>`;

    const select = $("nd-grip-age");
    GRIP_AGES.forEach((age) => select.add(new Option(age + " years", age)));
    Object.entries(GRIP_STUDIES).forEach(([key, study]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = study.label;
      b.dataset.key = key;
      b.addEventListener("click", () => {
        state.gripStudy = key;
        update();
      });
      $("nd-grip-study").appendChild(b);
    });
    buildPlayground();
    $("nd-grip-chevron").replaceWith(document.createRange().createContextualFragment(Dash.icon("chevron")));
    select.addEventListener("change", () => {
      state.gripAge = select.value;
      update();
    });
    const input = $("nd-grip-in");
    if (state.grip) input.value = fmt(state.grip, state.grip % 1 ? 1 : 0);
    input.addEventListener("input", () => {
      const v = parseNum(input.value);
      const ok = input.value.trim() === "" || (v >= 1 && v <= 150);
      input.classList.toggle("is-bad", !ok);
      if (!ok) return;
      state.grip = input.value.trim() === "" ? null : Math.round(v * 10) / 10;
      update();
    });
    $("nd-grip-table").addEventListener("click", (e) => {
      const row = e.target.closest("[data-age]");
      if (!row) return;
      state.gripAge = row.dataset.age;
      update();
    });
    $("nd-grip-table").addEventListener("keydown", (e) => {
      const row = e.target.closest("[data-age]");
      if (!row || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      state.gripAge = row.dataset.age;
      update();
      const again = root.querySelector('#nd-grip-table [data-age="' + row.dataset.age + '"]');
      if (again) again.focus();
    });

    const svg = $("nd-grip-svg");
    svg.addEventListener("pointermove", gripHover);
    svg.addEventListener("pointerdown", gripHover);
    svg.addEventListener("pointerleave", () => {
      $("nd-grip-tip").hidden = true;
      const line = svg.querySelector("#nd-grip-hover");
      if (line) line.style.display = "none";
    });
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => state.measure === "grip" && root.offsetParent && drawGrip(), 60);
    }).observe($("nd-grip-wrap"));
  }

  function drawGrip() {
    const g = gripGroup();
    const wrap = $("nd-grip-wrap");
    const svg = $("nd-grip-svg");
    const W = Math.max(280, wrap.clientWidth);
    const H = chartHeight(W);
    const m = { t: state.grip ? 34 : 24, r: 12, b: 34, l: 12 };
    const iw = W - m.l - m.r;
    const ih = H - m.t - m.b;
    const xmin = 0;
    const xmax = Math.max(80, Math.ceil(((state.grip || 0) + 6) / 10) * 10);
    const ymax = Math.max(pdf(g.m.mu, g.m.mu, g.m.sd), pdf(g.w.mu, g.w.mu, g.w.sd)) * 1.12;
    const X = (v) => m.l + ((v - xmin) / (xmax - xmin)) * iw;
    const Y = (v) => m.t + ih - (v / ymax) * ih;
    gripGeo = { X, xmin, xmax, m, iw, W };
    const styles = getComputedStyle(document.documentElement);
    const bodyFont = styles.getPropertyValue("--font-body").trim() || "sans-serif";
    const numberFont = styles.getPropertyValue("--font-axis").trim() || styles.getPropertyValue("--font-number").trim() || bodyFont;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("height", H);

    const curve = (f) => {
      let d = "";
      const n = 240;
      for (let i = 0; i <= n; i++) {
        const x = xmin + ((xmax - xmin) * i) / n;
        d += (i ? "L" : "M") + X(x).toFixed(1) + "," + Y(f(x)).toFixed(1);
      }
      return d;
    };
    const close = `L${X(xmax)},${Y(0)}L${X(xmin)},${Y(0)}Z`;
    const fm = (x) => pdf(x, g.m.mu, g.m.sd);
    const fw = (x) => pdf(x, g.w.mu, g.w.sd);

    let o = "";
    for (let t = 0; t <= xmax; t += 10) {
      o += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${m.t + ih}" style="stroke:var(--grid)" stroke-width="1"/>`;
      o += `<text x="${X(t)}" y="${m.t + ih + 22}" text-anchor="middle" font-size="12" style="fill:var(--muted);font-family:${numberFont}">${t}</text>`;
    }
    o += `<path d="${curve(fm)}${close}" style="fill:color-mix(in srgb, ${GRIP_COLORS.m} 8%, transparent)"/>`;
    o += `<path d="${curve(fw)}${close}" style="fill:color-mix(in srgb, ${GRIP_COLORS.w} 8%, transparent)"/>`;
    // The overlap: the area under the lower curve.
    o += `<path d="${curve((x) => Math.min(fm(x), fw(x)))}${close}" style="fill:color-mix(in srgb, var(--text) 16%, transparent)"/>`;
    [["m", fm], ["w", fw]].forEach(([k, f]) => {
      const { mu } = g[k];
      o += `<line x1="${X(mu)}" x2="${X(mu)}" y1="${Y(0)}" y2="${Y(f(mu))}" style="stroke:${GRIP_COLORS[k]}" stroke-width="1.25" stroke-dasharray="2 3"/>`;
      o += `<path d="${curve(f)}" fill="none" style="stroke:${GRIP_COLORS[k]}" stroke-width="2.25" stroke-linejoin="round"${k === "w" ? ' stroke-dasharray="7 4.5"' : ""}/>`;
      o += `<text x="${X(mu)}" y="${Y(f(mu)) - 8}" text-anchor="middle" font-size="12" font-weight="500" style="fill:var(--muted);stroke:var(--panel);font-family:${numberFont}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">μ = ${fmt(mu, 0)} kg</text>`;
    });
    // The overlap label, where the two curves cross.
    let cross = (g.m.mu + g.w.mu) / 2;
    for (let x = g.w.mu; x <= g.m.mu; x += 0.1) {
      if (fm(x) >= fw(x)) {
        cross = x;
        break;
      }
    }
    const st = gripStats(g);
    // Inside the shaded part, a little below where the curves cross.
    o += `<text x="${X(cross)}" y="${Y(fm(cross) * 0.42) + 4}" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--text);stroke:color-mix(in srgb, var(--panel) 70%, transparent);font-family:${bodyFont}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">Overlap ${pct(st.overlap)}</text>`;
    o += `<line x1="${m.l}" x2="${m.l + iw}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--border-strong)" stroke-width="1"/>`;
    if (state.grip) {
      const cx = X(Math.min(state.grip, xmax));
      o += `<line x1="${cx}" x2="${cx}" y1="${m.t - 12}" y2="${Y(0)}" style="stroke:var(--text)" stroke-width="1.75"/>`;
      o += `<circle cx="${cx}" cy="${Y(fm(state.grip))}" r="4.5" style="fill:${GRIP_COLORS.m};stroke:var(--panel)" stroke-width="2"/>`;
      o += `<circle cx="${cx}" cy="${Y(fw(state.grip))}" r="4.5" style="fill:${GRIP_COLORS.w};stroke:var(--panel)" stroke-width="2"/>`;
      o += `<text x="${Math.min(Math.max(cx, 40), W - 40)}" y="${m.t - 18}" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--text);stroke:var(--panel);font-family:${bodyFont}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">You · ${fmt(state.grip, state.grip % 1 ? 1 : 0)} kg</text>`;
    }
    o += `<line id="nd-grip-hover" x1="0" x2="0" y1="${m.t}" y2="${Y(0)}" style="stroke:var(--muted);display:none;pointer-events:none" stroke-width="1"/>`;
    svg.innerHTML = o;
    svg.setAttribute(
      "aria-label",
      "Bell curves of grip strength, ages " + g.age + ": men average " + g.m.mu + " kg, women " + g.w.mu + " kg, overlap " + pct(st.overlap) + ".",
    );
  }

  function gripHover(e) {
    if (!gripGeo) return;
    const g = gripGroup();
    const svg = $("nd-grip-svg");
    const tip = $("nd-grip-tip");
    const r = svg.getBoundingClientRect();
    const sx = (e.clientX - r.left) * (gripGeo.W / r.width);
    if (sx < gripGeo.m.l || sx > gripGeo.m.l + gripGeo.iw) return;
    const x = gripGeo.xmin + ((sx - gripGeo.m.l) / gripGeo.iw) * (gripGeo.xmax - gripGeo.xmin);
    const line = svg.querySelector("#nd-grip-hover");
    line.setAttribute("x1", sx);
    line.setAttribute("x2", sx);
    line.style.display = "";
    const key = (k) =>
      '<svg class="nd-line-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + GRIP_COLORS[k] +
      '" stroke-width="2.25" stroke-linecap="round"' + (k === "w" ? ' stroke-dasharray="5 3.5"' : "") + "/></svg>";
    tip.innerHTML =
      '<p class="nd-tip-title">' + fmt(x) + " kg</p><ul>" +
      "<li>" + key("m") + "<span>Men</span><b>" + pct(cdf(x, g.m.mu, g.m.sd)) + "</b></li>" +
      "<li>" + key("w") + "<span>Women</span><b>" + pct(cdf(x, g.w.mu, g.w.sd)) + "</b></li>" +
      '</ul><p class="nd-tip-note">share with a weaker grip</p>';
    tip.hidden = false;
    const px = (sx / gripGeo.W) * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, px + 14 + tw > r.width ? px - 14 - tw : px + 14) + "px";
    tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 12) + "px";
  }

  function renderGrip() {
    const g = gripGroup();
    const st = gripStats(g);
    $("nd-grip-age").value = g.age;
    const study = gripStudy();
    $("nd-grip-sub").textContent = study.who(g.age) + ". Kilograms. Hover or tap the chart to read off any grip.";
    $("nd-grip-study")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === state.gripStudy)));
    $("nd-grip-source").href = study.url;
    $("nd-grip-source").textContent = study.text;
    $("nd-grip-where").textContent = study.where;
    const key = (k, label) =>
      '<span class="nd-legend-key"><svg class="nd-line-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' +
      GRIP_COLORS[k] + '" stroke-width="2" stroke-linecap="round"' + (k === "w" ? ' stroke-dasharray="5 3.5"' : "") + "/></svg>" + label + "</span>";
    $("nd-grip-legend").innerHTML =
      key("m", "Men") + key("w", "Women") +
      '<span><span class="swatch nd-overlap-swatch" aria-hidden="true"></span>Overlap</span>';
    drawGrip();

    // The headline numbers
    const tile = (label, value, note) =>
      '<div class="kpi"><span class="kpi-label">' + label + '</span><span class="kpi-value">' + value + '</span><p class="kpi-meta nd-kpi-note">' + note + "</p></div>";
    let tiles;
    if (state.grip) {
      $("nd-grip-kpi-title").textContent = "Your grip, " + fmt(state.grip, state.grip % 1 ? 1 : 0) + " kg, ages " + g.age;
      const pm = cdf(state.grip, g.m.mu, g.m.sd);
      const pw = cdf(state.grip, g.w.mu, g.w.sd);
      tiles =
        tile("Stronger than", pct(pm), "of men, ages " + g.age + " · z = " + signed((state.grip - g.m.mu) / g.m.sd, 2)) +
        tile("Stronger than", pct(pw), "of women, ages " + g.age + " · z = " + signed((state.grip - g.w.mu) / g.w.sd, 2)) +
        tile("Overlap", pct(st.overlap), "of the two curves lie on top of each other") +
        tile("A random woman vs a random man", pct(st.womanBeatsMan), "chance the woman has the stronger grip");
    } else {
      $("nd-grip-kpi-title").textContent = "How much men and women overlap, ages " + g.age;
      tiles =
        tile("Overlap", pct(st.overlap), "of the two curves lie on top of each other") +
        tile("A random woman vs a random man", pct(st.womanBeatsMan), "chance the woman has the stronger grip") +
        tile("Women above the average man", pct(st.womenAboveMenAvg), "grip harder than " + fmt(g.m.mu, 0) + " kg") +
        tile("Gap in spreads (Cohen's d)", fmt(st.d, 1), "the averages are " + fmt(g.m.mu - g.w.mu, 0) + " kg apart");
    }
    $("nd-grip-kpis").innerHTML = tiles;

    // The table, one row per age group
    $("nd-grip-table").innerHTML =
      '<thead><tr><th scope="col">Age</th><th scope="col" class="num">Men μ</th><th scope="col" class="num nd-sigma">Men σ</th>' +
      '<th scope="col" class="num">Women μ</th><th scope="col" class="num nd-sigma">Women σ</th><th scope="col" class="num">Overlap</th>' +
      '<th scope="col" class="num">Woman stronger</th><th scope="col" class="num">Cohen\'s d</th></tr></thead><tbody>' +
      gripStudy().data.map((x) => {
        const s2 = gripStats(x);
        return (
          '<tr data-age="' + x.age + '" class="nd-grip-row' + (x.age === g.age ? " is-selected" : "") + '" tabindex="0">' +
          '<th scope="row">' + x.age + "</th>" +
          '<td class="num"><b>' + fmt(x.m.mu, 0) + " kg</b></td>" + '<td class="num">' + fmt(x.m.sd) + "</td>" +
          '<td class="num"><b>' + fmt(x.w.mu, 0) + " kg</b></td>" + '<td class="num">' + fmt(x.w.sd) + "</td>" +
          '<td class="num">' + pct(s2.overlap) + "</td>" + '<td class="num">' + pct(s2.womanBeatsMan) + "</td>" +
          '<td class="num">' + fmt(s2.d, 1) + "</td></tr>"
        );
      }).join("") +
      "</tbody>";
  }

  /*
   * Sex composition along the distribution (Erik's chart, Dec 2026).
   * Everyone (equal numbers of men and women) is lined up from the lowest
   * value to the highest. Left to right is the share of everyone below that
   * point (the percentile), so each slice of the width is the same number of
   * people. The height of the two coloured bands is the share of men and of
   * women among the people right there. In the middle the two are close to
   * 50/50; at the ends small differences in the average or the spread add up.
   *
   * The IQ tab can zoom into one end: "top 0.001%" lines up only the top
   * 0.001% of everyone, from the top 0.001% to the top 0.000001%. Those tails
   * are far too small for the rough cdf() above, so this part uses tail
   * functions that stay accurate (relative error ~1e-7) however far out.
   */
  const MIX_P0 = 0.001; // the whole curve runs from the 0.1st to the 99.9th percentile
  const MIX_P1 = 0.999;
  const MIX_COLORS = { m: "var(--series-1)", w: "var(--series-2)" };
  const mixGeo = {};

  // The complementary error function (Numerical Recipes erfcc): relative error
  // under 1.2e-7 everywhere, so it works deep in the tails.
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r =
      t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 +
      t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  const below = (x, n) => 0.5 * erfc((n.mu - x) / (n.sd * Math.SQRT2)); // share of one sex below x
  const above = (x, n) => 0.5 * erfc((x - n.mu) / (n.sd * Math.SQRT2)); // ... and above x
  // The share of everyone (half men, half women) below x, and above x.
  const mixCdf = (x, m, w) => (below(x, m) + below(x, w)) / 2;
  const mixAbove = (x, m, w) => (above(x, m) + above(x, w)) / 2;
  // The value where f(x) (rising with x) reaches target.
  function solve(f, target, m, w) {
    let lo = Math.min(m.mu - 12 * m.sd, w.mu - 12 * w.sd);
    let hi = Math.max(m.mu + 12 * m.sd, w.mu + 12 * w.sd);
    for (let i = 0; i < 90; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // The value with a share p of everyone below it ...
  const mixQuantile = (p, m, w) => solve((x) => mixCdf(x, m, w), p, m, w);
  // ... or a share t of everyone above it.
  const mixTopCut = (t, m, w) => solve((x) => -mixAbove(x, m, w), -t, m, w);
  // The share of men among the people at exactly x.
  function menShare(x, m, w) {
    const fm = pdf(x, m.mu, m.sd);
    const fw = pdf(x, w.mu, w.sd);
    return fm + fw > 0 ? fm / (fm + fw) : x > (m.mu + w.mu) / 2 ? 1 : 0;
  }
  // The share of men among everyone above x, or below x.
  const menAbove = (x, m, w) => above(x, m) / (above(x, m) + above(x, w));
  const menBelow = (x, m, w) => below(x, m) / (below(x, m) + below(x, w));

  // "0.0042%": a small share with two significant digits.
  function tiny(t) {
    const v = t * 100;
    if (v >= 10) return fmt(v, 0) + "%";
    const d = Math.min(12, Math.max(1, 1 - Math.floor(Math.log10(v))));
    return v.toFixed(d).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "") + "%";
  }
  // "1 in 24,000"
  function oneIn(t) {
    const n = 1 / t;
    const digits = Math.max(0, Math.floor(Math.log10(n)) - 1);
    const r = Math.round(n / 10 ** digits) * 10 ** digits;
    return "1 in " + r.toLocaleString("en-US");
  }
  const perWoman = (s) => (s >= 0.5 ? fmt(s / (1 - s), s / (1 - s) < 10 ? 1 : 0) + " men per woman" : fmt((1 - s) / s, (1 - s) / s < 10 ? 1 : 0) + " women per man");
  // A round step for about `n` ticks across the range.
  function niceStep(range, n) {
    const raw = range / n;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const f = raw / mag;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 3.5 ? 2.5 : f < 7.5 ? 5 : 10) * mag;
  }

  /* ---------- The IQ model (Erik's chart) ---------- */

  // Equal numbers of men and women, average 100, pooled spread (SD) 15, men's
  // spread 8% larger than women's: the numbers in Erik's picture. The sliders
  // change the ratio and the gap between the averages.
  function iqModel() {
    const r = state.iqRatio;
    const sw = Math.sqrt(450 / (1 + r * r)); // (σm² + σw²) / 2 = 15²
    return { m: { mu: 100 + state.iqGap / 2, sd: sw * r }, w: { mu: 100 - state.iqGap / 2, sd: sw } };
  }

  // What the chart shows on each tab. `side` is how the width is laid out:
  // "all" = percentile from p0 to p1; "top" = the share above, from t0 down
  // to t1; "bottom" = the share below, from t1 up to t0.
  function mixSpec(k) {
    if (k === "iq") {
      const { m, w } = iqModel();
      const z = IQ_ZOOMS.find((x) => x.key === state.iqZoom) || IQ_ZOOMS[0];
      const base = {
        m, w, unit: "IQ", step: 15, tickBase: 100, digits: 0, axis: "IQ score",
        noun: "IQ", top: "smartest", bottom: "lowest-scoring", you: null,
        who: "Illustrative model",
      };
      if (!z.t) return Object.assign(base, { side: "all", p0: mixCdf(55, m, w), p1: mixCdf(145, m, w) });
      return Object.assign(base, { side: state.iqEnd, t0: z.t, t1: z.t / 1000, step: 0 });
    }
    if (k === "grip") {
      const g = gripGroup();
      return {
        m: g.m, w: g.w, unit: "kg", step: 10, digits: 0, axis: "Grip strength (kg)",
        noun: "grip", top: "strongest", bottom: "weakest", side: "all", p0: MIX_P0, p1: MIX_P1,
        you: state.grip, youName: "You",
        who: gripStudy().who(g.age),
      };
    }
    const code = byCode[state.mixCountry] ? state.mixCountry : "DNK";
    const c = byCode[code];
    const p = state.params[code];
    const person = state.people.find((x) => x.id === state.selected);
    const set = c.sets.find((s) => s.id === state.sets[code]);
    return {
      m: p.m, w: p.w, unit: "cm", step: 10, digits: 0, axis: "Height (cm)",
      noun: "height", top: "tallest", bottom: "shortest", side: "all", p0: MIX_P0, p1: MIX_P1,
      you: person ? person.h : null, youName: person ? person.name || "Height" : "",
      who: c.name + (set ? ", " + set.who.charAt(0).toLowerCase() + set.who.slice(1) : ", your own numbers"),
    };
  }

  // Where a value sits across the width (0 = left edge, 1 = right edge), and back.
  function mixFrac(sp, x) {
    const { m, w } = sp;
    if (sp.side === "top") return (sp.t0 - mixAbove(x, m, w)) / (sp.t0 - sp.t1);
    if (sp.side === "bottom") return (mixCdf(x, m, w) - sp.t1) / (sp.t0 - sp.t1);
    return (mixCdf(x, m, w) - sp.p0) / (sp.p1 - sp.p0);
  }
  function mixValueAt(sp, f) {
    const { m, w } = sp;
    if (sp.side === "top") return mixTopCut(sp.t0 - f * (sp.t0 - sp.t1), m, w);
    if (sp.side === "bottom") return mixQuantile(sp.t1 + f * (sp.t0 - sp.t1), m, w);
    return mixQuantile(sp.p0 + f * (sp.p1 - sp.p0), m, w);
  }
  // The grey label under a value: its percentile, or "top 0.004%" when zoomed in.
  function mixWhere(sp, x) {
    const { m, w } = sp;
    if (sp.side === "top") return "top " + tiny(mixAbove(x, m, w));
    if (sp.side === "bottom") return "bottom " + tiny(mixCdf(x, m, w));
    const p = mixCdf(x, m, w);
    return sp.noun === "IQ" ? fmt(p * 100, 1) + "%" : pct(p);
  }

  function buildMix(k) {
    const svg = $("nd-mix-" + k + "-svg");
    const tip = $("nd-mix-" + k + "-tip");
    if (k === "grip") {
      // Grip: the pointer moves the probe line (and the crowd below it).
      // A mouse just has to move across; a finger has to press and drag.
      svg.addEventListener("pointerdown", (e) => {
        if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
        probeFromPointer(e);
      });
      svg.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse" || e.buttons) probeFromPointer(e);
      });
    } else {
      svg.addEventListener("pointermove", (e) => mixHover(k, e));
      svg.addEventListener("pointerdown", (e) => mixHover(k, e));
    }
    svg.addEventListener("pointerleave", () => {
      tip.hidden = true;
      const line = svg.querySelector(".nd-mix-hover");
      if (line) line.style.display = "none";
    });
    let timer;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => state.measure === k && root.offsetParent && drawMix(k), 60);
    }).observe($("nd-mix-" + k + "-wrap"));
  }

  function renderMix(k) {
    const sp = mixSpec(k);
    const { m, w } = sp;
    const box = (key, label) => '<span><span class="swatch" aria-hidden="true" style="background:' + MIX_COLORS[key] + '"></span>' + label + "</span>";
    $("nd-mix-" + k + "-legend").innerHTML = box("m", "Men") + box("w", "Women");
    if (k === "iq") {
      renderIq(sp);
      drawMix(k);
      return;
    }
    if (k === "height") {
      $("nd-mix-country")
        .querySelectorAll("button")
        .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === state.mixCountry)));
    }
    $("nd-mix-" + k + "-sub").textContent =
      sp.who + ". Everyone lined up from " + (k === "grip" ? "weakest to strongest" : "shortest to tallest") +
      ", so each slice of the width is the same number of people.";
    // The ends: who the top and bottom 1% are.
    const top = menAbove(mixTopCut(0.01, m, w), m, w);
    const bottom = 1 - menBelow(mixQuantile(0.01, m, w), m, w);
    $("nd-mix-" + k + "-headline").innerHTML =
      "Among the " + sp.top + " 1%, <b>" + pct(top) + " are men</b>. Among the " + sp.bottom + " 1%, <b>" + pct(bottom) + " are women</b>.";
    $("nd-mix-" + k + "-note").textContent =
      "Model: equal numbers of men and women, each on a normal curve: men μ " + fmt(m.mu, 1) + " " + sp.unit + ", σ " + fmt(m.sd, 1) +
      "; women μ " + fmt(w.mu, 1) + " " + sp.unit + ", σ " + fmt(w.sd, 1) + ". The chart runs from the 0.1st to the 99.9th percentile.";
    drawMix(k);
  }

  function drawMix(k) {
    const sp = mixSpec(k);
    const { m, w } = sp;
    const wrap = $("nd-mix-" + k + "-wrap");
    const svg = $("nd-mix-" + k + "-svg");
    const W = Math.max(280, wrap.clientWidth);
    const H = chartHeight(W) + 40;
    // Room above the chart for your own grip, and on the grip tab for the probe's bubble.
    const mg = { t: (sp.you != null ? 30 : 12) + (k === "grip" ? 30 : 0), r: 14, b: 74, l: 46 };
    const iw = W - mg.l - mg.r;
    const ih = H - mg.t - mg.b;
    const X = (f) => mg.l + f * iw;
    const XV = (v) => X(mixFrac(sp, v));
    const Y = (s) => mg.t + ih * (1 - s);
    mixGeo[k] = { mg, iw, ih, W };
    const styles = getComputedStyle(document.documentElement);
    const bodyFont = styles.getPropertyValue("--font-body").trim() || "sans-serif";
    const numberFont = styles.getPropertyValue("--font-axis").trim() || styles.getPropertyValue("--font-number").trim() || bodyFont;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("height", H);

    // The boundary between men (below) and women (above), one point per pixel or so.
    const n = Math.max(200, Math.round(iw));
    let edge = "";
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      edge += "L" + X(f).toFixed(1) + "," + Y(menShare(mixValueAt(sp, f), m, w)).toFixed(1);
    }
    const x0 = X(0);
    const x1 = X(1);
    let o = "";
    o += `<path d="M${x0},${Y(0)}${edge}L${x1},${Y(0)}Z" style="fill:${MIX_COLORS.m}"/>`;
    o += `<path d="M${x0},${Y(1)}${edge}L${x1},${Y(1)}Z" style="fill:${MIX_COLORS.w}"/>`;

    // Value ticks, placed at their percentile: dotted lines across the bands.
    const tickY = mg.t + ih + 18;
    const lo = mixValueAt(sp, 0);
    const hi = mixValueAt(sp, 1);
    const step = sp.step || niceStep(hi - lo, Math.max(3, Math.round(iw / 160)));
    const stepDigits = step % 1 ? 1 : 0;
    let last = -Infinity;
    const base = sp.tickBase || 0;
    for (let v = base + Math.ceil((lo - base) / step - 1e-9) * step; v <= hi; v += step) {
      const px = XV(v);
      if (px - last < 64 || px - x0 < 14 || x1 - px < 14) continue;
      last = px;
      o += `<line x1="${px}" x2="${px}" y1="${mg.t}" y2="${mg.t + ih + 4}" style="stroke:var(--panel);opacity:.55" stroke-width="1" stroke-dasharray="2 3"/>`;
      o += `<text x="${px}" y="${tickY}" text-anchor="middle" font-size="13" font-weight="600" style="fill:var(--text);font-family:${numberFont}">${fmt(v, stepDigits)}</text>`;
      o += `<text x="${px}" y="${tickY + 15}" text-anchor="middle" font-size="11" style="fill:var(--muted);font-family:${numberFont}">${mixWhere(sp, v)}</text>`;
    }
    // The two ends, on a lower row.
    [[x0, lo, "start"], [x1, hi, "end"]].forEach(([px, v, anchor]) => {
      o += `<line x1="${px}" x2="${px}" y1="${mg.t + ih}" y2="${tickY + 22}" style="stroke:var(--muted)" stroke-width="1" stroke-dasharray="1.5 2.5"/>`;
      o += `<text x="${px}" y="${tickY + 37}" text-anchor="${anchor}" font-size="13" font-weight="600" style="fill:var(--text);font-family:${numberFont}">${fmt(v, sp.side === "all" ? sp.digits : 1)}</text>`;
      o += `<text x="${px}" y="${tickY + 52}" text-anchor="${anchor}" font-size="11" style="fill:var(--muted);font-family:${numberFont}">${mixWhere(sp, v).replace(/[<>] /, "")}</text>`;
    });
    const grey = sp.side === "top" ? "grey = share of everyone above" : sp.side === "bottom" ? "grey = share of everyone below" : "grey = population percentile";
    const slice = sp.side === "all" ? "1% of people = 1% of the width" : "each slice of the width is the same number of people";
    o += `<text x="${(x0 + x1) / 2}" y="${tickY + 46}" text-anchor="middle" font-size="12" style="fill:var(--muted);font-family:${bodyFont}">${sp.axis} · ${grey} · ${slice}</text>`;

    // The share axis on the left, with the 50% line dashed.
    [0, 0.25, 0.5, 0.75, 1].forEach((s) => {
      o += `<text x="${mg.l - 8}" y="${Y(s) + 4}" text-anchor="end" font-size="12" style="fill:var(--muted);font-family:${numberFont}">${s * 100}%</text>`;
    });
    o += `<line x1="${x0}" x2="${x1}" y1="${Y(0.5)}" y2="${Y(0.5)}" style="stroke:var(--panel)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    o += `<line x1="${x0}" x2="${x1}" y1="${Y(0)}" y2="${Y(0)}" style="stroke:var(--border-strong)" stroke-width="1"/>`;

    // "Men" and "Women" inside their bands, where each band is thick enough,
    // kept off the dashed 50% line (men below it, women above it).
    const label = (f, key) => {
      const s = menShare(mixValueAt(sp, f), m, w);
      const band = key === "m" ? s : 1 - s;
      if (band * ih < 28) return "";
      const y = key === "m" ? Y(Math.min(s, 0.5) / 2) : Y((1 + Math.max(s, 0.5)) / 2);
      return `<text x="${X(f)}" y="${y + 6}" text-anchor="middle" font-size="16" font-weight="700" style="fill:var(--panel);font-family:${bodyFont};pointer-events:none">${key === "m" ? "Men" : "Women"}</text>`;
    };
    // Each label where its own band is widest, but not at the very edge
    // and not on the line of the picked height. Ties go to the middle.
    const youX = sp.you != null ? X(Math.min(Math.max(mixFrac(sp, sp.you), 0), 1)) : -1e9;
    const best = { m: 0.5, w: 0.5 };
    const bandMax = { m: -1, w: -1 };
    [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8, 0.15, 0.85].forEach((f) => {
      if (Math.abs(X(f) - youX) < 50) return;
      const s = menShare(mixValueAt(sp, f), m, w);
      if (s > bandMax.m + 0.02) (bandMax.m = s), (best.m = f);
      if (1 - s > bandMax.w + 0.02) (bandMax.w = 1 - s), (best.w = f);
    });
    o += label(best.m, "m") + label(best.w, "w");

    // The picked height (or your grip).
    if (sp.you != null) {
      const px = X(Math.min(Math.max(mixFrac(sp, sp.you), 0), 1));
      const s = menShare(sp.you, m, w);
      o += `<line x1="${px}" x2="${px}" y1="${mg.t - 8}" y2="${Y(0)}" style="stroke:var(--text)" stroke-width="1.75"/>`;
      o += `<circle cx="${px}" cy="${Y(s)}" r="4.5" style="fill:var(--text);stroke:var(--panel)" stroke-width="2"/>`;
      const text = esc(sp.youName.slice(0, 14)) + " · " + fmt(sp.you, sp.you % 1 ? 1 : 0) + " " + sp.unit + " · " + pct(s) + " men here";
      o += `<text x="${Math.min(Math.max(px, mg.l + 90), W - 90)}" y="${mg.t - 14}" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--text);stroke:var(--panel);font-family:${bodyFont}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
    }
    o += `<line class="nd-mix-hover" x1="0" x2="0" y1="${mg.t}" y2="${Y(0)}" style="stroke:var(--text);display:none;pointer-events:none" stroke-width="1"/>`;
    if (k === "grip") {
      // The probe: a line with a knob to drag, and a bubble with the numbers.
      o += `<g class="nd-probe" style="pointer-events:none">` +
        `<line class="nd-probe-line" y1="${mg.t - 6}" y2="${Y(0)}" style="stroke:var(--text)" stroke-width="2.5"/>` +
        `<g class="nd-probe-knob"><circle r="13" style="fill:var(--text);stroke:var(--panel)" stroke-width="3"/>` +
        `<path d="M-3,-4.5L-7.5,0L-3,4.5M3,-4.5L7.5,0L3,4.5" fill="none" style="stroke:var(--panel)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>` +
        `<g class="nd-probe-bubble"><rect x="-74" y="-12" width="148" height="24" rx="12" style="fill:var(--text)"/>` +
        `<text y="4.5" text-anchor="middle" font-size="12.5" font-weight="600" style="fill:var(--panel);font-family:${bodyFont}"></text></g></g>`;
    }
    svg.innerHTML = o;
    if (k === "grip") placeProbe();
    svg.setAttribute(
      "aria-label",
      "Share of men and women at each point of the " + sp.noun + " distribution, " + sp.who + ". Among the " + sp.top + " 1%, " +
        pct(menAbove(mixTopCut(0.01, m, w), m, w)) + " are men.",
    );
  }

  /* ---------- Grip strength playground: probe, crowd and squeeze-off ---------- */

  let probeKg = null; // the squeeze strength picked on the chart
  let playing = 0; // the animation frame of "Play"
  const duel = { key: "", total: 0, women: 0, results: [] };

  // The strength where men and women are exactly 50/50.
  function evenPoint(m, w) {
    let lo = w.mu;
    let hi = m.mu;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (menShare(mid, m, w) < 0.5) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  const PROBE_SPOTS = [
    { label: "Weakest 1%", at: (m, w) => mixQuantile(0.01, m, w) },
    { label: "Average woman", at: (m, w) => w.mu },
    { label: "50 / 50", at: evenPoint },
    { label: "Average man", at: (m) => m.mu },
    { label: "Strongest 1%", at: (m, w) => mixTopCut(0.01, m, w) },
  ];

  function stopPlay() {
    if (!playing) return;
    cancelAnimationFrame(playing);
    playing = 0;
    const b = $("nd-probe-play");
    if (b) b.textContent = "Play";
  }

  function setProbe(kg) {
    probeKg = kg;
    placeProbe();
  }

  function probeFromPointer(e) {
    const geo = mixGeo.grip;
    if (!geo) return;
    const r = $("nd-mix-grip-svg").getBoundingClientRect();
    const sx = (e.clientX - r.left) * (geo.W / r.width);
    const f = Math.min(Math.max((sx - geo.mg.l) / geo.iw, 0), 1);
    stopPlay();
    setProbe(mixValueAt(mixSpec("grip"), f));
  }

  // Move the line, the slider and the crowd to the picked strength (without
  // drawing the whole chart again, so dragging stays smooth).
  function placeProbe() {
    const geo = mixGeo.grip;
    if (!geo) return;
    const sp = mixSpec("grip");
    const { m, w } = sp;
    if (probeKg == null) probeKg = evenPoint(m, w);
    const kg = Math.min(Math.max(probeKg, mixValueAt(sp, 0)), mixValueAt(sp, 1));
    const f = Math.min(Math.max(mixFrac(sp, kg), 0), 1);
    const share = menShare(kg, m, w);
    const men = Math.round(share * 100);
    const g = $("nd-mix-grip-svg").querySelector(".nd-probe");
    if (g) {
      const px = geo.mg.l + f * geo.iw;
      const line = g.querySelector(".nd-probe-line");
      line.setAttribute("x1", px);
      line.setAttribute("x2", px);
      g.querySelector(".nd-probe-knob").setAttribute("transform", "translate(" + px + "," + (geo.mg.t + geo.ih * (1 - share)) + ")");
      const bx = Math.min(Math.max(px, 76), geo.W - 76);
      g.querySelector(".nd-probe-bubble").setAttribute("transform", "translate(" + bx + "," + (geo.mg.t - (sp.you != null ? 44 : 20)) + ")");
      g.querySelector(".nd-probe-bubble text").textContent = fmt(kg) + " kg · " + pct(share) + " men";
    }
    const range = $("nd-probe-range");
    range.value = Math.round(f * 1000);
    range.setAttribute("aria-valuetext", fmt(kg) + " kilograms, " + pct(share) + " men");

    $("nd-crowd-kg").textContent = fmt(kg);
    const people = (n, one, many) => n + " " + (n === 1 ? one : many);
    let text;
    if (men >= 100) text = "Meet 100 people who squeeze exactly this hard: <b>all men</b>. A woman here is rarer than " + oneIn(Math.max(1 - share, 1e-9)) + ".";
    else if (men <= 0) text = "Meet 100 people who squeeze exactly this hard: <b>all women</b>. A man here is rarer than " + oneIn(Math.max(share, 1e-9)) + ".";
    else text = "Meet 100 people who squeeze exactly this hard: <b>" + people(men, "man", "men") + "</b> and <b>" + people(100 - men, "woman", "women") + "</b>.";
    $("nd-crowd-text").innerHTML = text + " <span>" + pct(mixCdf(kg, m, w)) + " of everyone squeezes less.</span>";
    const figures = $("nd-crowd").children;
    for (let i = 0; i < figures.length; i++) figures[i].classList.toggle("is-m", i < men);
    $("nd-probe-chips")
      .querySelectorAll("button")
      .forEach((b, i) => b.setAttribute("aria-pressed", String(Math.abs(PROBE_SPOTS[i].at(m, w) - kg) < 0.05)));
  }

  // One random number from a normal curve (Box–Muller), never below 1 kg.
  function randomGrip(n) {
    const z = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    return Math.max(1, n.mu + n.sd * z);
  }

  function squeeze(times) {
    const g = gripGroup();
    let woman;
    let man;
    for (let i = 0; i < times; i++) {
      woman = randomGrip(g.w);
      man = randomGrip(g.m);
      const herWin = woman > man;
      duel.total++;
      if (herWin) duel.women++;
      duel.results.push(herWin);
    }
    duel.results = duel.results.slice(-100);
    renderDuel(woman, man);
  }

  function renderDuel(woman, man) {
    const g = gripGroup();
    const full = Math.ceil((g.m.mu + 3.5 * g.m.sd) / 10) * 10; // the length of a full bar, in kg
    [["w", woman], ["m", man]].forEach(([k, kg]) => {
      $("nd-duel-" + k).style.width = kg ? Math.min(100, (kg / full) * 100) + "%" : "0";
      $("nd-duel-" + k + "kg").textContent = kg ? fmt(kg) + " kg" : "– kg";
    });
    const gap = woman && Math.abs(woman - man);
    $("nd-duel-verdict").textContent = !woman
      ? "Press Squeeze! to pick a pair."
      : woman > man
        ? "The woman wins by " + fmt(gap) + " kg!"
        : "The man wins by " + fmt(gap) + " kg.";
    $("nd-duel-dots").innerHTML = duel.results.map((herWin) => '<i class="' + (herWin ? "is-w" : "is-m") + '"></i>').join("");
    $("nd-duel-tally").textContent = duel.total
      ? "The woman has won " + duel.women + " of " + duel.total + " (" + pct(duel.women / duel.total) + "). In the long run the model says " +
        pct(gripStats(g).womanBeatsMan) + "."
      : "";
    $("nd-duel-reset").hidden = !duel.total;
  }

  // Called each time the grip tab is drawn: a new study or age group starts the squeeze-off again.
  function renderPlayground() {
    const key = state.gripStudy + "|" + state.gripAge;
    if (duel.key !== key) {
      Object.assign(duel, { key, total: 0, women: 0, results: [] });
      renderDuel();
    }
  }

  function buildPlayground() {
    const figure = '<svg viewBox="0 0 12 20"><circle cx="6" cy="4" r="3.6"/><path d="M1 20v-7a5 5 0 0 1 10 0v7z"/></svg>';
    $("nd-crowd").innerHTML = figure.repeat(100);
    Array.from($("nd-crowd").children).forEach((el, i) => (el.style.transitionDelay = (i % 25) * 6 + "ms"));
    PROBE_SPOTS.forEach((spot) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "button";
      b.textContent = spot.label;
      b.addEventListener("click", () => {
        stopPlay();
        const { m, w } = gripGroup();
        setProbe(spot.at(m, w));
      });
      $("nd-probe-chips").appendChild(b);
    });
    const range = $("nd-probe-range");
    range.addEventListener("input", () => {
      stopPlay();
      setProbe(mixValueAt(mixSpec("grip"), range.value / 1000));
    });
    $("nd-probe-play").addEventListener("click", () => {
      if (playing) return stopPlay();
      $("nd-probe-play").textContent = "Stop";
      const sp = mixSpec("grip");
      let start;
      const step = (now) => {
        if (start === undefined) start = now;
        const f = Math.min((now - start) / 8000, 1); // weakest to strongest in 8 seconds
        setProbe(mixValueAt(sp, f));
        if (f < 1 && state.measure === "grip" && root.offsetParent) playing = requestAnimationFrame(step);
        else stopPlay();
      };
      playing = requestAnimationFrame(step);
    });
    $("nd-duel-one").addEventListener("click", () => squeeze(1));
    $("nd-duel-hundred").addEventListener("click", () => squeeze(100));
    $("nd-duel-reset").addEventListener("click", () => {
      Object.assign(duel, { total: 0, women: 0, results: [] });
      renderDuel();
    });
  }

  function mixHover(k, e) {
    const geo = mixGeo[k];
    if (!geo) return;
    const sp = mixSpec(k);
    const svg = $("nd-mix-" + k + "-svg");
    const tip = $("nd-mix-" + k + "-tip");
    const r = svg.getBoundingClientRect();
    const sx = (e.clientX - r.left) * (geo.W / r.width);
    if (sx < geo.mg.l || sx > geo.mg.l + geo.iw) return;
    const x = mixValueAt(sp, (sx - geo.mg.l) / geo.iw);
    const s = menShare(x, sp.m, sp.w);
    const line = svg.querySelector(".nd-mix-hover");
    line.setAttribute("x1", sx);
    line.setAttribute("x2", sx);
    line.style.display = "";
    const key = (c) => '<span class="swatch" aria-hidden="true" style="background:' + MIX_COLORS[c] + '"></span>';
    let where;
    if (sp.side === "all" && sp.noun !== "IQ") where = pct(mixCdf(x, sp.m, sp.w)) + " of everyone are below";
    else {
      const up = mixAbove(x, sp.m, sp.w);
      const down = mixCdf(x, sp.m, sp.w);
      where = up < down ? oneIn(up) + " score higher (top " + tiny(up) + ")" : oneIn(down) + " score lower (bottom " + tiny(down) + ")";
    }
    tip.innerHTML =
      '<p class="nd-tip-title">' + (sp.unit === "IQ" ? "IQ " + fmt(x) : fmt(x) + " " + sp.unit) + "</p><ul>" +
      "<li>" + key("m") + "<span>Men</span><b>" + pct(s) + "</b></li>" +
      "<li>" + key("w") + "<span>Women</span><b>" + pct(1 - s) + "</b></li>" +
      '</ul><p class="nd-tip-note">of the people at this ' + sp.noun + " · " + where + "</p>";
    tip.hidden = false;
    const px = (sx / geo.W) * r.width;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, px + 14 + tw > r.width ? px - 14 - tw : px + 14) + "px";
    tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 12) + "px";
  }

  /* ---------- The IQ tab ---------- */

  function buildIq() {
    const box = $("nd-iq-view");
    box.innerHTML = `
      <p class="metric-description">The same average for men and women, but a slightly wider spread for men. In the middle the
      two are almost 50/50; at both ends men become the majority, and the further out you go, the bigger it gets. Zoom in to see
      who is at the very top (or bottom).</p>

      <div class="nd-grid nd-grip-grid">
        <section class="card nd-chart nd-mix" aria-labelledby="nd-mix-iq-title">
          <div class="card-head">
            <div class="card-title">
              <h2 id="nd-mix-iq-title">Sex composition across the IQ distribution</h2>
              <p class="card-sub" id="nd-mix-iq-sub"></p>
            </div>
          </div>
          <p class="chart-legend nd-legend" id="nd-mix-iq-legend"></p>
          <p class="nd-mix-headline" id="nd-mix-iq-headline"></p>
          <div class="nd-chart-wrap" id="nd-mix-iq-wrap">
            <svg id="nd-mix-iq-svg" role="img"></svg>
            <div class="nd-tip" id="nd-mix-iq-tip" hidden></div>
          </div>
          <p class="setting-hint nd-mix-note" id="nd-mix-iq-note"></p>
        </section>

        <aside class="card settings nd-settings" aria-labelledby="nd-iq-settings-title">
          <h2 id="nd-iq-settings-title">Settings</h2>
          <div class="setting-group">
            <span class="setting-label" id="nd-iq-zoom-label">Zoom into the</span>
            <div class="segmented nd-iq-seg" id="nd-iq-end" role="group" aria-label="Which end"></div>
            <div class="segmented nd-iq-zooms" id="nd-iq-zoom" role="group" aria-labelledby="nd-iq-zoom-label"></div>
          </div>
          <div class="setting-group">
            <label class="setting-label" for="nd-iq-ratio">Men's spread vs women's</label>
            <div class="nd-iq-range"><input type="range" id="nd-iq-ratio" min="1" max="1.2" step="0.01" /><output id="nd-iq-ratio-out"></output></div>
          </div>
          <div class="setting-group">
            <label class="setting-label" for="nd-iq-gap">Men's average minus women's</label>
            <div class="nd-iq-range"><input type="range" id="nd-iq-gap" min="-6" max="6" step="0.5" /><output id="nd-iq-gap-out"></output></div>
          </div>
          <button type="button" class="nd-clear nd-iq-reset" id="nd-iq-reset">Back to the chart's model</button>
          <p class="setting-hint">The model in the picture: average 100 for both, spread (SD) 15 overall, men's spread 8% wider.</p>
        </aside>
      </div>

      <section class="card nd-table-card" aria-labelledby="nd-iq-table-title">
        <div class="card-title">
          <h2 id="nd-iq-table-title">Share of men at each end</h2>
          <p class="card-sub">With the model above. Click a row to zoom into that slice.</p>
        </div>
        <div class="nd-table-wrap"><table class="nd-table nd-grip-table nd-iq-table" id="nd-iq-table"></table></div>
      </section>

      <section class="card nd-explain" aria-labelledby="nd-iq-evidence-title">
        <h2 id="nd-iq-evidence-title">What the evidence says</h2>
        <p><b>Wider spread for men is well documented.</b> The Scottish Mental Survey of 1932 tested almost every 11-year-old in
        Scotland (over 80,000 children). Boys and girls had the same average, but boys were more spread out, and boys were
        over-represented at both the low and the high extreme.</p>
        <p><b>The top can be very lopsided, and it can change.</b> Among 12–13-year-olds scoring 700+ on the SAT math test (about the top
        0.01% for their age), there were about 13 boys per girl in the early 1980s. That fell during the 1980s and has stayed at about
        4 to 1 since 1995, which is too fast to be only biology. On verbal tests girls slightly outnumber boys at the top.</p>
        <p><b>Who plays matters as much as how good they are.</b> In German chess (about 16 men for every woman), the gap between the
        top 100 men and the top 100 women is 96% what you would expect from the number of players alone. In Scrabble, roughly half of
        the players at the US national championship were women, but 86% of the top division was male; a study found the gap was fully
        explained by how much the players practised.</p>
        <p><b>Far out, the model is a guess.</b> IQ tests aren't normed beyond about 4 SD (IQ 40–160), so numbers for the top 0.001% come
        from the bell curve, not from people who were measured. A small change in the spread changes the far tail a lot: try the slider.</p>
        <ul class="nd-sources">
          <li><span class="swatch" aria-hidden="true" style="background:var(--muted)"></span><span><b>Source:</b>
          <a href="https://eprints.gla.ac.uk/35350" target="_blank" rel="noopener">Illustrative model; wider male spread as in Deary et al., Intelligence 2003 (Scottish Mental Survey 1932)</a>.</span></li>
          <li><span class="swatch" aria-hidden="true" style="background:var(--muted)"></span><span><b>SAT math at 12–13:</b>
          <a href="https://today.duke.edu/2010/07/TIPability.html" target="_blank" rel="noopener">Wai, Cacchio, Putallaz & Makel, Intelligence 2010 (Duke TIP)</a>.</span></li>
          <li><span class="swatch" aria-hidden="true" style="background:var(--muted)"></span><span><b>Chess:</b>
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2679077/" target="_blank" rel="noopener">Bilalić, Smallbone, McLeod & Gobet, Proceedings of the Royal Society B 2009</a>.</span></li>
          <li><span class="swatch" aria-hidden="true" style="background:var(--muted)"></span><span><b>Scrabble:</b>
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6647249/" target="_blank" rel="noopener">Moxley, Ericsson & Tuffiash, Psychological Research 2017</a>.</span></li>
        </ul>
      </section>`;

    IQ_ENDS.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.dataset.key = o.key;
      b.addEventListener("click", () => {
        state.iqEnd = o.key;
        if (state.iqZoom === "all") state.iqZoom = "0.00001";
        update();
      });
      $("nd-iq-end").appendChild(b);
    });
    IQ_ZOOMS.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nd-iq-zoom";
      b.textContent = o.label;
      b.dataset.key = o.key;
      b.addEventListener("click", () => {
        state.iqZoom = o.key;
        update();
      });
      $("nd-iq-zoom").appendChild(b);
    });
    const ratio = $("nd-iq-ratio");
    const gap = $("nd-iq-gap");
    ratio.addEventListener("input", () => {
      state.iqRatio = Number(ratio.value);
      update();
    });
    gap.addEventListener("input", () => {
      state.iqGap = Number(gap.value);
      update();
    });
    $("nd-iq-reset").addEventListener("click", () => {
      state.iqRatio = IQ_DEFAULT.ratio;
      state.iqGap = IQ_DEFAULT.gap;
      update();
    });
    const pick = (e) => {
      const row = e.target.closest("[data-zoom]");
      if (!row) return;
      const cell = e.target.closest("[data-end]");
      state.iqZoom = row.dataset.zoom;
      if (cell) state.iqEnd = cell.dataset.end;
      update();
    };
    $("nd-iq-table").addEventListener("click", pick);
    $("nd-iq-table").addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      pick(e);
    });
    buildMix("iq");
  }

  function renderIq(sp) {
    const { m, w } = sp;
    const z = IQ_ZOOMS.find((x) => x.key === state.iqZoom) || IQ_ZOOMS[0];
    $("nd-iq-end")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(z.t ? b.dataset.key === state.iqEnd : false)));
    $("nd-iq-zoom")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === z.key)));
    $("nd-iq-ratio").value = state.iqRatio;
    $("nd-iq-gap").value = state.iqGap;
    $("nd-iq-ratio-out").textContent = "+" + fmt((state.iqRatio - 1) * 100, 0) + "%";
    $("nd-iq-gap-out").textContent = signed(state.iqGap, state.iqGap % 1 ? 1 : 0);
    $("nd-iq-reset").hidden = state.iqRatio === IQ_DEFAULT.ratio && state.iqGap === IQ_DEFAULT.gap;

    const end = state.iqEnd === "bottom" ? "bottom" : "top";
    if (!z.t) {
      $("nd-mix-iq-sub").textContent = "Horizontal position = population percentile, so each slice is proportional to headcount (IQ 55–145).";
      const top = menAbove(mixTopCut(0.01, m, w), m, w);
      const bottom = menBelow(mixQuantile(0.01, m, w), m, w);
      $("nd-mix-iq-headline").innerHTML =
        "Among the top 1%, <b>" + pct(top) + " are men</b>. Among the bottom 1%, <b>" + pct(bottom) + " are men</b>. In the middle it's close to 50/50.";
    } else {
      const cut = end === "top" ? mixTopCut(z.t, m, w) : mixQuantile(z.t, m, w);
      const s = end === "top" ? menAbove(cut, m, w) : menBelow(cut, m, w);
      $("nd-mix-iq-sub").textContent =
        "Zoomed into the " + end + " " + tiny(z.t) + " (" + oneIn(z.t) + " people, IQ " + (end === "top" ? "above " : "below ") + fmt(cut, 0) +
        "), lined up so each slice of the width is the same number of people.";
      $("nd-mix-iq-headline").innerHTML =
        "Among the " + end + " " + tiny(z.t) + ", <b>" + pct(s) + " are men</b>: " + perWoman(s) + ".";
    }
    $("nd-mix-iq-note").textContent =
      "Illustrative model: equal numbers of men and women, men μ " + fmt(m.mu, 1) + ", σ " + fmt(m.sd, 1) + "; women μ " + fmt(w.mu, 1) +
      ", σ " + fmt(w.sd, 1) + " (pooled SD 15). " + (z.t ? "The chart runs from the " + end + " " + tiny(z.t) + " to the " + end + " " + tiny(z.t / 1000) + "." : "");

    // The table: share of men in each slice at both ends.
    const rows = IQ_ZOOMS.filter((x) => x.t);
    $("nd-iq-table").innerHTML =
      '<thead><tr><th scope="col">Slice</th><th scope="col" class="num">Top: IQ above</th><th scope="col" class="num">Men</th>' +
      '<th scope="col" class="num">Men per woman</th><th scope="col" class="num">Bottom: IQ below</th><th scope="col" class="num">Men</th>' +
      '<th scope="col" class="num">Men per woman</th></tr></thead><tbody>' +
      rows
        .map((x) => {
          const top = mixTopCut(x.t, m, w);
          const bot = mixQuantile(x.t, m, w);
          const st = menAbove(top, m, w);
          const sb = menBelow(bot, m, w);
          const ratioTxt = (s) => fmt(s / (1 - s), 2);
          const zoomable = IQ_ZOOMS.some((y) => y.key === x.key);
          const sel = zoomable && x.key === z.key;
          return (
            '<tr class="nd-grip-row' + (sel ? " is-selected" : "") + '"' + (zoomable ? ' data-zoom="' + x.key + '" tabindex="0"' : "") + ">" +
            '<th scope="row">' + x.label + " <span class=\"nd-iq-onein\">" + oneIn(x.t) + "</span></th>" +
            '<td class="num" data-end="top">' + fmt(top, 0) + '</td><td class="num" data-end="top"><b>' + pct(st) + "</b></td>" +
            '<td class="num" data-end="top">' + ratioTxt(st) + "</td>" +
            '<td class="num" data-end="bottom">' + fmt(bot, 0) + '</td><td class="num" data-end="bottom"><b>' + pct(sb) + "</b></td>" +
            '<td class="num" data-end="bottom">' + ratioTxt(sb) + "</td></tr>"
          );
        })
        .join("") +
      "</tbody>";
  }

  function update(opts) {
    if (!root) return;
    const isGrip = state.measure === "grip";
    $("nd-measure")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === state.measure)));
    $("nd-height-view").hidden = state.measure !== "height";
    $("nd-grip-view").hidden = !isGrip;
    $("nd-iq-view").hidden = state.measure !== "iq";
    stopPlay();
    if (isGrip) {
      renderGrip();
      renderPlayground();
    }
    renderMix(state.measure);
    renderControls(opts);
    renderChips();
    renderLegend();
    drawChart();
    renderRank();
    renderKpis();
    renderTable();
    save();
  }

  Dash.normal = {
    // The heights, for the small chart on the Population start page (js/overview.js).
    heights: HEIGHT_DATA,
    // Draws the topic into `container` (builds it the first time).
    render(container) {
      if (!root) build(container);
      update();
    },
  };
})();
