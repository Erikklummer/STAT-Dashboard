/*
 * milestones.js — the "Standardised reference point" fertility page.
 *
 * What happened to births per woman before and after a country's GDP per
 * person first passed $5,000, $10,000 or $15,000? The x axis counts the years
 * from the year it passed (year 0, the dark line): 15 years before to 30
 * after, so countries that got there in very different decades sit side by
 * side. Each line shows the change in percent from year 0, so every line
 * goes through the same point there (Erik's sketch); the years before are
 * grey. The list on the right gives each country's year and its fertility
 * 10 years before, then, 10 years later and 20 years later.
 *
 * The numbers:
 *   GDP per person: the World Bank's "GDP per capita (constant 2015 US$)"
 *     (NY.GDP.PCAP.KD), loaded live from 1960. Constant dollars take out
 *     inflation, so $10,000 means the same in 1975 as in 2020.
 *   Births per woman: the UN's estimates stored with the dashboard
 *     (js/data/fertility-un.js, 1950 to 2023, the same as the map), then
 *     2024 to 2026 from js/data/fertility-latest.js where it has a number.
 * A country that was already above the amount when its World Bank numbers
 * start can't show when it passed, so it is left out.
 *
 * Or pick a calendar year (2000, 2010 or 2019, Erik's addition): then every
 * country is lined up at that same year instead, still all from one point.
 *
 * Your countries are remembered in this browser only. The amount is in the
 * page address (#...&passed=10000), or the year (#...&center=2010).
 */
window.Dash = window.Dash || {};

(function () {
  const $ = (id) => document.getElementById(id);

  const THRESHOLDS = [5000, 10000, 15000];
  const CENTER_YEARS = [2000, 2010, 2019]; // or line everyone up at one calendar year
  const DEFAULT_THRESHOLD = 10000;
  // state.threshold is a GDP amount or one of CENTER_YEARS.
  const isYearMode = () => CENTER_YEARS.includes(state.threshold);
  const YEARS_BEFORE = 15; // how far the x axis goes to the left of year 0
  const YEARS_AFTER = 30; // and to the right
  const GDP_FROM = 1960; // the World Bank's numbers start here
  const MAX_PICKS = 12; // one colour each (--series-1 … --series-12)
  const MIN_FOR_TYPICAL = 8; // the typical line needs at least this many countries
  const DEFAULT_PICKS = ["KOR", "CHN", "BRA", "THA", "TUR", "CHL", "MEX", "IND", "IRN", "COL", "VNM", "POL"];
  const STORE = "dash.milestones";
  const GDP_INDICATOR = "NY.GDP.PCAP.KD";

  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const births = (v) => v.toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const state = {
    threshold: DEFAULT_THRESHOLD,
    picks: DEFAULT_PICKS.slice(),
    showAll: true, // every other country as a faint line behind yours
    slots: {}, // country code -> colour number (1-8), kept while picked
    gdp: null, // code -> { first: year, values: Map(year -> dollars) }
    loading: null, // the download, while it runs
    error: null,
  };
  let root = null;

  // ---------- Remembering your countries ----------

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (saved && Array.isArray(saved.picks)) state.picks = saved.picks.filter((c) => typeof c === "string").slice(0, MAX_PICKS);
      if (saved && typeof saved.showAll === "boolean") state.showAll = saved.showAll;
    } catch (e) {
      /* nothing saved, or a private window */
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ picks: state.picks, showAll: state.showAll }));
    } catch (e) {
      /* private window: just don't remember */
    }
  }

  // ---------- The numbers ----------

  const un = () => Dash.FERTILITY_UN;
  // Countries with fewer people than Luxembourg are left out (js/data/population.js).
  const isSmall = (code) => Boolean(Dash.isSmallCountry && Dash.isSmallCountry(code));
  const nameOf = (code) => (un().countries[code] ? un().countries[code][0] : code);

  // 2024 and later: the countries' own statistics (js/data/fertility-latest.js),
  // where the table has a number; every earlier year is the UN's.
  const latest = () => Dash.FERTILITY_LATEST;
  const lastYear = () => Math.max(un().last, ...(latest() ? latest().years : []));
  const SOURCE_TEXT = () =>
    "Births per woman are the UN's estimates up to " + un().last +
    (latest() ? ", then each country's own statistics office (collected by @BirthGauge; " + lastYear() + " is only the first months of the year)" : "");

  function fertilityAt(code, year) {
    const t = latest();
    if (t && year >= t.years[0]) {
      const row = t.values[code];
      const v = row ? row[t.years.indexOf(year)] : null;
      return v == null ? null : v;
    }
    const c = un().countries[code];
    if (!c) return null;
    const v = c[1][year - un().first];
    return v == null ? null : v;
  }

  // GDP per person for every country, 1960 to now, in as many pages as the World Bank needs.
  async function fetchGdp() {
    const last = new Date().getFullYear();
    const base =
      "https://api.worldbank.org/v2/country/all/indicator/" + GDP_INDICATOR + "?format=json&per_page=20000&date=" + GDP_FROM + ":" + last;
    const rows = [];
    let page = 1;
    let pages = 1;
    do {
      const response = await fetch(base + "&page=" + page);
      if (!response.ok) throw new Error("World Bank answered with status " + response.status);
      const body = await response.json();
      if (!Array.isArray(body) || !Array.isArray(body[1])) throw new Error("World Bank: unexpected answer");
      pages = body[0].pages || 1;
      rows.push(...body[1]);
      page++;
    } while (page <= pages);

    // Only real countries (the ones the UN has fertility numbers for), not groups like "World".
    const gdp = {};
    rows.forEach((r) => {
      const code = r.countryiso3code;
      if (r.value == null || !un().countries[code] || isSmall(code)) return;
      const year = Number(r.date);
      const c = gdp[code] || (gdp[code] = { first: year, values: new Map() });
      c.values.set(year, Number(r.value));
      c.first = Math.min(c.first, year);
    });
    return gdp;
  }

  function load() {
    if (state.gdp || state.loading) return;
    state.error = null;
    state.loading = fetchGdp()
      .then((gdp) => (state.gdp = gdp))
      .catch((err) => {
        console.error(err);
        state.error = err;
      })
      .finally(() => {
        state.loading = null;
        update();
      });
    update();
  }

  /*
   * When a country first reached the amount:
   *   { kind: "passed", year }   the first year at or above it
   *   { kind: "before", year }   already above it when its numbers start (left out)
   *   { kind: "not-yet", year, value }   never reached it; its newest number
   *   null                       no GDP numbers at all
   */
  function crossing(code, amount) {
    const c = state.gdp && state.gdp[code];
    if (!c) return null;
    const years = Array.from(c.values.keys()).sort((a, b) => a - b);
    if (!years.length) return null;
    if (c.values.get(years[0]) >= amount) return { kind: "before", year: years[0] };
    const year = years.find((y) => c.values.get(y) >= amount);
    if (year) return { kind: "passed", year };
    const newest = years[years.length - 1];
    return { kind: "not-yet", year: newest, value: c.values.get(newest) };
  }

  // Every country that passed the amount (and has fertility numbers), with its year.
  function passers(amount) {
    return Object.keys(state.gdp || {})
      .map((code) => ({ code, cross: crossing(code, amount) }))
      .filter((p) => p.cross && p.cross.kind === "passed");
  }

  // Where a country's line is centred: the year it passed the amount, or the picked year.
  function anchorOf(code) {
    if (!isYearMode()) return crossing(code, state.threshold);
    return fertilityAt(code, state.threshold) == null ? null : { kind: "passed", year: state.threshold };
  }

  // The countries the typical line is made of.
  function members() {
    if (!isYearMode()) return passers(state.threshold);
    return Object.keys(un().countries)
      .filter((code) => !isSmall(code))
      .map((code) => ({ code, cross: anchorOf(code) }))
      .filter((p) => p.cross);
  }

  // The up-and-down range that fits the coloured lines (not the faint ones)
  // between x = from and x = to, with a little room, in steps of 10%.
  function fitRange(series, from, to) {
    let lo = 0;
    let hi = 0;
    series.forEach((s) =>
      s.data.forEach((p) => {
        if (p.y == null || p.x < from || p.x > to) return;
        lo = Math.min(lo, p.y);
        hi = Math.max(hi, p.y);
      })
    );
    const pad = Math.max(5, (hi - lo) * 0.08);
    // A round step, so the axis ends on a labelled line (e.g. −60% to +100% in 20s).
    const span = hi - lo + 2 * pad;
    const step = span <= 60 ? 10 : span <= 200 ? 20 : span <= 400 ? 50 : 100;
    return { min: Math.floor((lo - pad) / step) * step, max: Math.ceil((hi + pad) / step) * step, step };
  }

  // The change in births per woman from the year it passed (year 0), in percent.
  function changeFrom(code, year, k) {
    const base = fertilityAt(code, year);
    const v = fertilityAt(code, year + k);
    return base == null || v == null || base === 0 ? null : ((v - base) / base) * 100;
  }

  // One point per year from 15 before to 30 after (null where there's no number).
  function pointsAround(code, year) {
    const out = [];
    for (let k = -YEARS_BEFORE; k <= YEARS_AFTER; k++) {
      const v = fertilityAt(code, year + k);
      // (The calendar year goes in the tooltip only when the x axis doesn't already show it.)
      out.push({ x: k, y: changeFrom(code, year, k), year: isYearMode() ? null : year + k, note: v == null ? "" : births(v) + " births" });
    }
    return out;
  }

  const median = (values) => {
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  // The middle change of every country that passed, for each year (and the middle births per woman).
  function typicalLine(list) {
    const out = [];
    const level = {};
    for (let k = -YEARS_BEFORE; k <= YEARS_AFTER; k++) {
      const changes = list.map((p) => changeFrom(p.code, p.cross.year, k)).filter((v) => v != null);
      const values = list.map((p) => fertilityAt(p.code, p.cross.year + k)).filter((v) => v != null);
      const enough = changes.length >= MIN_FOR_TYPICAL;
      out.push({ x: k, y: enough ? median(changes) : null });
      level[k] = values.length >= MIN_FOR_TYPICAL ? median(values) : null;
    }
    return { points: out, level };
  }

  // ---------- Colours ----------

  function assignSlots() {
    Object.keys(state.slots).forEach((code) => {
      if (!state.picks.includes(code)) delete state.slots[code];
    });
    state.picks.forEach((code) => {
      if (state.slots[code]) return;
      const used = new Set(Object.values(state.slots));
      let n = 1;
      while (used.has(n)) n++;
      state.slots[code] = n;
    });
  }
  const colorVar = (code) => "var(--series-" + state.slots[code] + ")";

  // ---------- Building the page (once) ----------

  function build(container) {
    root = container;
    root.innerHTML = `
      <p class="metric-description">When a country's GDP per person first passed $5,000, $10,000 or $15,000, how did the number of
      children women have change in the years before and after? Year 0 is the year each country passed the amount, so countries that
      got there in different decades line up side by side, all starting from the same point. Or pick 2000, 2010 or 2019 to start
      every country from that same year.</p>

      <div class="ms-amount-row">
        <span class="setting-label" id="ms-amount-label">Line up at</span>
        <div class="segmented" id="ms-amount" role="group" aria-labelledby="ms-amount-label"></div>
      </div>

      <div class="ms-grid">
        <section class="card line-card ms-chart" aria-labelledby="ms-chart-title">
          <div class="card-title">
            <h2 id="ms-chart-title">Births per woman after passing</h2>
            <p class="card-sub" id="ms-chart-sub"></p>
          </div>
          <label class="switch-row ms-all"><span class="switch-text">Show every other country as a faint line (point at any line to highlight it)</span><input type="checkbox" switch role="switch" id="ms-all" /></label>
          <p class="ms-status" id="ms-status" role="status"></p>
          <div class="chart-box ms-chart-box" id="ms-box"><canvas id="ms-canvas" role="img"></canvas></div>
          <p class="card-note" id="ms-note"></p>
        </section>

        <div class="ms-side-col">
        <!-- The average change for every country, for the picked amount or year (Erik's ask). -->
        <section class="card ms-stats" aria-labelledby="ms-stats-title">
          <h2 class="country-bar-title" id="ms-stats-title">Average change</h2>
          <p class="setting-hint" id="ms-stats-hint"></p>
          <div class="ms-stat-tiles" id="ms-stats"></div>
        </section>

        <aside class="card ms-side" aria-labelledby="ms-side-title">
          <div class="country-bar-head">
            <h2 class="country-bar-title" id="ms-side-title">Before and after <span class="setting-count" id="ms-count"></span></h2>
          </div>
          <p class="setting-hint" id="ms-side-hint"></p>
          <ul class="ms-list" id="ms-list"></ul>
          <label class="ms-add">
            <span class="setting-hint">Add a country</span>
            <span class="select-button"><select id="ms-add"></select><span class="chevron-slot"></span></span>
          </label>
        </aside>
        </div>
      </div>`;

    // The amounts, a thin line, then the years.
    const amount = $("ms-amount");
    THRESHOLDS.concat(["|"], CENTER_YEARS).forEach((t) => {
      if (t === "|") {
        const line = document.createElement("span");
        line.className = "map-years-divider";
        line.setAttribute("aria-hidden", "true");
        amount.appendChild(line);
        return;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.amount = t;
      b.textContent = CENTER_YEARS.includes(t) ? String(t) : money(t);
      b.title = CENTER_YEARS.includes(t) ? "Line every country up at " + t : "Line countries up at the year GDP per person passed " + money(t);
      b.addEventListener("click", () => setThreshold(t, true));
      amount.appendChild(b);
    });
    root.querySelector(".chevron-slot").innerHTML = Dash.icon("chevron");

    $("ms-list").addEventListener("click", (e) => {
      const remove = e.target.closest("[data-remove]");
      if (!remove) return;
      state.picks = state.picks.filter((c) => c !== remove.dataset.remove);
      save();
      update();
      $("ms-add").focus();
    });
    $("ms-add").addEventListener("change", (e) => {
      const code = e.target.value;
      if (code && !state.picks.includes(code) && state.picks.length < MAX_PICKS) {
        state.picks.push(code);
        save();
      }
      update();
    });

    $("ms-all").checked = state.showAll;
    $("ms-all").addEventListener("change", (e) => {
      state.showAll = e.target.checked;
      save();
      update();
    });

    Dash.theme.onChange(() => root && !root.hidden && drawChart({ instant: true }));
  }

  // ---------- Drawing ----------

  function drawChart(opts) {
    const canvas = $("ms-canvas");
    const list = members();
    const series = [];
    // Every other country, as faint background lines (highlighted when you point at one).
    if (state.showAll) {
      const faint = Dash.cssColor("--text-secondary");
      list
        .filter((p) => !state.picks.includes(p.code))
        .forEach((p) => series.push({ code: "bg-" + p.code, name: nameOf(p.code), color: faint, context: true, data: pointsAround(p.code, p.cross.year) }));
    }
    state.picks.forEach((code) => {
      const cross = anchorOf(code);
      if (!cross || cross.kind !== "passed") return;
      series.push({ code, name: nameOf(code), color: Dash.cssColor("--series-" + state.slots[code]), data: pointsAround(code, cross.year) });
    });
    const typical = typicalLine(list);
    if (typical.points.some((p) => p.y != null)) {
      series.push({ code: "typical", name: "Typical country", color: Dash.cssColor("--text-secondary"), dashed: true, data: typical.points });
    }
    const yearMode = isYearMode();
    const center = state.threshold;
    const t = yearMode ? String(center) : money(center);
    const xMax = yearMode ? Math.min(YEARS_AFTER, lastYear() - center) : YEARS_AFTER;
    const yRange = fitRange(series.filter((s) => !s.context), -YEARS_BEFORE, xMax);
    const yearsText = (n) => n + (n === 1 ? " year" : " years");
    Dash.drawLineChart(
      canvas,
      series,
      "change",
      null,
      {
        min: -YEARS_BEFORE,
        // A year: up to the last year with numbers.
        max: xMax,
        // Up and down: just the picked lines and the typical one, so they fill
        // the chart; the faint background lines that go further are cut off.
        yMin: yRange.min,
        yMax: yRange.max,
        yStep: yRange.step,
        labels: true,
        smooth: true,
        lineWidth: 2,
        // Year 0: a dark line where every line meets; grey before it.
        focusYear: 0,
        focusLabel: yearMode ? t : "Passed " + t,
        focusStrong: true,
        greyBefore: 0,
        highlight: true,
        xText: (v, where) =>
          yearMode
            ? String(center + v)
            : where === "title"
            ? v === 0
              ? "The year it passed " + t
              : v < 0
                ? yearsText(-v) + " before passing " + t
                : yearsText(v) + " after"
            : v === 0
              ? "0"
              : v > 0
                ? "+" + v
                : "−" + -v,
      },
      opts,
    );
    canvas.setAttribute(
      "aria-label",
      "Line chart of the change in births per woman from " +
        YEARS_BEFORE +
        " years before to " +
        YEARS_AFTER +
        (yearMode ? " years after " : " years after GDP per person passed ") +
        t +
        ". The numbers are in the list next to it.",
    );
  }

  // The list on the right: each country's year, and births then, 10 and 20 years later.
  function renderList() {
    const t = state.threshold;
    const yearMode = isYearMode();
    // The four boxes: 10 years before, the year itself, 10 and 20 years after.
    // For a picked year they are named by year, and stop at the last year with numbers.
    let offsets = [-10, 0, 10, 20];
    if (yearMode) {
      const late = offsets.findIndex((k) => t + k > lastYear());
      if (late >= 0) offsets = offsets.slice(0, late).concat(lastYear() - t > 0 ? [lastYear() - t] : []);
    }
    const labelOf = (k) => (yearMode ? String(t + k) : k === 0 ? "Year 0" : (k > 0 ? "+" : "−") + Math.abs(k) + " years");
    const cells = (at) => offsets.map((k) => cell(labelOf(k), at(k), k > 0 ? at(0) : null)).join("");
    const list = $("ms-list");
    const rows = [];
    const cell = (label, v, from) => {
      let change = "";
      if (v != null && from != null && from > 0) {
        const pct = ((v - from) / from) * 100;
        const cls = pct < -0.05 ? "is-down" : pct > 0.05 ? "is-up" : "";
        change = '<span class="ms-change ' + cls + '">' + (pct > 0 ? "+" : pct < 0 ? "−" : "") + Math.abs(pct).toFixed(0) + "%</span>";
      }
      return (
        '<div><dt>' + label + "</dt><dd>" + (v == null ? '<span class="ms-none">–</span>' : births(v)) + change + "</dd></div>"
      );
    };

    // The typical country first.
    const all = members();
    const typical = typicalLine(all);
    if (all.length) {
      const p = typical.level;
      rows.push(
        '<li class="ms-item is-typical">' +
          '<div class="ms-item-head"><span class="ms-dash" aria-hidden="true"></span><span class="ms-name">Typical country</span></div>' +
          '<p class="ms-when">' +
          (yearMode
            ? "The middle of all " + all.length + " countries and territories"
            : "The middle of the " + all.length + " countries that passed " + money(t) + " since " + GDP_FROM) +
          "</p>" +
          '<dl class="ms-numbers">' + cells((k) => p[k]) + "</dl></li>",
      );
    }

    state.picks.forEach((code) => {
      const cross = anchorOf(code);
      let when = "";
      let numbers = "";
      if (yearMode) {
        if (cross) {
          when = births(fertilityAt(code, t)) + " births per woman in " + t;
          numbers = '<dl class="ms-numbers">' + cells((k) => fertilityAt(code, t + k)) + "</dl>";
        } else when = "No numbers for " + t;
      } else if (!cross) when = "No GDP numbers from the World Bank";
      else if (cross.kind === "before") when = "Already above " + money(t) + " in " + cross.year + ", when its numbers start";
      else if (cross.kind === "not-yet") when = "Not there yet: " + money(cross.value) + " in " + cross.year;
      else {
        when = "Passed " + money(t) + " in " + cross.year;
        numbers = '<dl class="ms-numbers">' + cells((k) => fertilityAt(code, cross.year + k)) + "</dl>";
      }
      const off = !cross || cross.kind !== "passed";
      rows.push(
        '<li class="ms-item' + (off ? " is-off" : "") + '">' +
          '<div class="ms-item-head"><span class="swatch" aria-hidden="true" style="background:' + colorVar(code) + '"></span>' +
          '<span class="ms-name">' + esc(nameOf(code)) + "</span>" +
          '<button type="button" class="chip-remove" data-remove="' + code + '" aria-label="Remove ' + esc(nameOf(code)) + '">' + Dash.icon("close") + "</button></div>" +
          '<p class="ms-when">' + esc(when) + "</p>" + numbers + "</li>",
      );
    });
    list.innerHTML = rows.join("");
    $("ms-count").textContent = state.picks.length ? String(state.picks.length) : "";
    $("ms-side-hint").textContent = yearMode
      ? "Births per woman in each year, with the change since " + t + ". The numbers stop in " + lastYear() + "."
      : "Births per woman 10 years before each country passed " + money(t) + ", in that year, and 10 and 20 years later, with the change since that year. A dash means that year hasn't come yet, or the numbers (which stop in " + lastYear() + ") don't reach it.";

    // The countries you can add: those that passed this amount, A to Z.
    const select = $("ms-add");
    const full = state.picks.length >= MAX_PICKS;
    const options = all
      .filter((p) => !state.picks.includes(p.code))
      .sort((a, b) => nameOf(a.code).localeCompare(nameOf(b.code)))
      .map((p) => '<option value="' + p.code + '">' + esc(nameOf(p.code)) + (yearMode ? "" : " (" + p.cross.year + ")") + "</option>")
      .join("");
    select.innerHTML =
      '<option value="">' + (full ? "Up to " + MAX_PICKS + " countries: remove one first" : yearMode ? "Pick a country" : "Pick a country that passed " + money(t)) + "</option>" + (full ? "" : options);
    select.value = "";
    select.disabled = full || (!yearMode && !state.gdp);
  }

  function renderNote() {
    const t = state.threshold;
    if (isYearMode()) {
      $("ms-note").textContent =
        SOURCE_TEXT() +
        ". Each line is the change since " +
        t +
        " in that country. The typical country is the middle change of every country and territory with numbers for that year.";
      return;
    }
    const before = Object.keys(state.gdp || {}).filter((code) => {
      const c = crossing(code, t);
      return c && c.kind === "before";
    }).length;
    $("ms-note").innerHTML =
      "GDP per person is in 2015 US dollars, so inflation is taken out (World Bank, " +
      '<a href="https://data.worldbank.org/indicator/' + GDP_INDICATOR + '" target="_blank" rel="noopener">GDP per capita, constant 2015 US$</a>, from ' + GDP_FROM + "). " +
      SOURCE_TEXT() + ". " +
      (before
        ? before + (before === 1 ? " country was" : " countries were") + " already above " + money(t) + " when the World Bank's numbers start, so we can't see when they passed it and they are left out. "
        : "") +
      "The typical country is the middle change of every country with numbers for that year (at least " + MIN_FOR_TYPICAL + "), so its later years only include countries that passed early.";
  }

  function update(opts) {
    if (!root) return;
    const yearMode = isYearMode();
    $("ms-amount")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.amount) === state.threshold)));
    $("ms-chart-title").textContent = yearMode
      ? "Births per woman before and after " + state.threshold
      : "Births per woman before and after GDP per person passed " + money(state.threshold);
    $("ms-chart-sub").textContent = yearMode
      ? "Change since " +
        state.threshold +
        " in each country, so every line starts from the same point. Grey is the years before. Point at the chart to see the year and births per woman."
      : "Change since the year each country first reached " +
        money(state.threshold) +
        " per person (year 0), so every line starts from the same point. Grey is the years before. Point at the chart to see the year and births per woman.";

    // A picked year needs only the UN's numbers, which come with the page.
    const waiting = !yearMode && !state.gdp;
    const status = $("ms-status");
    status.classList.toggle("is-error", Boolean(state.error) && !yearMode);
    if (yearMode) status.textContent = "";
    else if (state.error) {
      status.innerHTML = "Couldn't load GDP per person from the World Bank. Check your internet connection and reload the page. (" + esc(state.error.message) + ")";
    } else status.textContent = state.gdp ? "" : "Loading GDP per person from the World Bank…";
    $("ms-box").classList.toggle("is-loading", waiting);

    assignSlots();
    if (waiting) {
      $("ms-list").innerHTML = "";
      $("ms-stats").innerHTML = "";
      $("ms-add").disabled = true;
      return;
    }
    drawChart(opts);
    renderStats();
    renderList();
    renderNote();
  }

  /*
   * The average change in births per woman, over all the countries the
   * typical line is made of: 10 and 20 years after (for a picked year, as far
   * as the UN's numbers go). The average of each country's own change in
   * percent, plus how many countries fell and the average births before and after.
   */
  function renderStats() {
    const yearMode = isYearMode();
    const t = state.threshold;
    const all = members();
    const room = yearMode ? lastYear() - t : YEARS_AFTER;
    let horizons = [10, 20].filter((k) => k <= room);
    if (yearMode && horizons.length < 2 && room > (horizons[horizons.length - 1] || 0)) horizons.push(room);
    const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

    $("ms-stats-title").textContent = yearMode ? "How fertility changed after " + t : "After passing " + money(t);
    $("ms-stats-hint").textContent = yearMode
      ? "The average change in births per woman across all countries and territories, from " + t + "."
      : "The average change in births per woman across every country that passed " + money(t) + " since " + GDP_FROM + ", from the year it passed.";

    $("ms-stats").innerHTML = horizons
      .map((k) => {
        const rows = all
          .map((p) => ({ a: fertilityAt(p.code, p.cross.year), b: fertilityAt(p.code, p.cross.year + k) }))
          .filter((r) => r.a != null && r.b != null && r.a > 0);
        const label = yearMode ? "In the " + k + " years after " + t + " (to " + (t + k) + ")" : "In the " + k + " years after";
        if (rows.length < MIN_FOR_TYPICAL) {
          return '<div class="ms-stat"><p class="ms-stat-label">' + esc(label) + '</p><p class="ms-stat-value ms-none">Too few countries yet</p></div>';
        }
        const change = mean(rows.map((r) => ((r.b - r.a) / r.a) * 100));
        const fell = rows.filter((r) => r.b < r.a).length;
        const cls = change < -0.05 ? "is-down" : change > 0.05 ? "is-up" : "";
        return (
          '<div class="ms-stat">' +
          '<p class="ms-stat-label">' + esc(label) + "</p>" +
          '<p class="ms-stat-value ' + cls + '">' + Dash.formatValue(change, "change", "long") + "</p>" +
          '<p class="ms-stat-meta">' +
          births(mean(rows.map((r) => r.a))) + " → " + births(mean(rows.map((r) => r.b))) + " births per woman on average. " +
          "Fell in " + fell + " of " + rows.length + " countries." +
          "</p></div>"
        );
      })
      .join("");
  }

  function setThreshold(amount, fromClick) {
    if (!THRESHOLDS.includes(amount) && !CENTER_YEARS.includes(amount)) return;
    const changed = amount !== state.threshold;
    state.threshold = amount;
    if (!root || !changed) return;
    update();
    if (fromClick && Dash.milestones.onChange) Dash.milestones.onChange();
  }

  restore();

  Dash.milestones = {
    get threshold() {
      return state.threshold;
    },
    get yearMode() {
      return isYearMode();
    },
    setThreshold: (amount) => setThreshold(amount, false),
    // Draws the topic into `container` (builds it the first time).
    render(container, opts) {
      if (!root) build(container);
      load();
      update(opts);
    },
    onChange: null, // set by js/app.js to save the amount in the page address
    // The source and notes under the chart when it is saved as a picture (js/export.js).
    exportInfo() {
      const yearMode = isYearMode();
      const source =
        "UN World Population Prospects 2024 (births per woman up to " + un().last + ")" +
        (latest() ? "; each country's statistics office from " + latest().years[0] + ", collected by @BirthGauge" : "") +
        (yearMode ? "" : "; World Bank, GDP per capita (constant 2015 US$, " + GDP_INDICATOR + ")");
      const notes = [
        (latest() ? lastYear() + " counts only the first months of the year. " : "") +
          (yearMode
            ? "Each line is the change since " + state.threshold + " in that country."
            : "GDP per person is in 2015 US dollars, so inflation is taken out.") +
          " The typical country is the middle change of every country with numbers for that year.",
      ];
      return { source, notes };
    },
  };
})();
