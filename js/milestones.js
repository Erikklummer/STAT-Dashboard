/*
 * milestones.js — the "Fertility as countries get richer" page.
 *
 * What happened to births per woman after a country's GDP per person first
 * passed $5,000, $10,000 or $15,000? The x axis counts the years after it
 * passed (year 0 is the year it passed), so countries that got there in very
 * different decades sit side by side. The list on the right gives each
 * country's year and its fertility then, 10 years later and 20 years later.
 *
 * The numbers:
 *   GDP per person: the World Bank's "GDP per capita (constant 2015 US$)"
 *     (NY.GDP.PCAP.KD), loaded live from 1960. Constant dollars take out
 *     inflation, so $10,000 means the same in 1975 as in 2020.
 *   Births per woman: the UN's estimates stored with the dashboard
 *     (js/data/fertility-un.js, 1950 to 2023, the same as the map).
 * A country that was already above the amount when its World Bank numbers
 * start can't show when it passed, so it is left out.
 *
 * Your countries are remembered in this browser only. The amount is in the
 * page address (#...&passed=10000).
 */
window.Dash = window.Dash || {};

(function () {
  const $ = (id) => document.getElementById(id);

  const THRESHOLDS = [5000, 10000, 15000];
  const DEFAULT_THRESHOLD = 10000;
  const YEARS_AFTER = 30; // how far the x axis goes
  const GDP_FROM = 1960; // the World Bank's numbers start here
  const MAX_PICKS = 8; // one colour each (--series-1 … --series-8)
  const MIN_FOR_TYPICAL = 8; // the typical line needs at least this many countries
  const DEFAULT_PICKS = ["KOR", "CHN", "BRA", "THA", "TUR", "CHL"];
  const STORE = "dash.milestones";
  const REPLACEMENT = { value: 2.1, label: "Replacement level 2.1" };
  const GDP_INDICATOR = "NY.GDP.PCAP.KD";

  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const births = (v) => v.toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const state = {
    threshold: DEFAULT_THRESHOLD,
    picks: DEFAULT_PICKS.slice(),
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
    } catch (e) {
      /* nothing saved, or a private window */
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ picks: state.picks }));
    } catch (e) {
      /* private window: just don't remember */
    }
  }

  // ---------- The numbers ----------

  const un = () => Dash.FERTILITY_UN;
  const nameOf = (code) => (un().countries[code] ? un().countries[code][0] : code);

  function fertilityAt(code, year) {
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
      if (r.value == null || !un().countries[code]) return;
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

  // Births per woman at year 0, 1, 2 … after passing (null where there's no number yet).
  function pointsAfter(code, year) {
    const out = [];
    for (let k = 0; k <= YEARS_AFTER; k++) out.push({ x: k, y: fertilityAt(code, year + k), year: year + k });
    return out;
  }

  // The middle value of every country that passed, for each year after.
  function typicalLine(list) {
    const out = [];
    const counts = [];
    for (let k = 0; k <= YEARS_AFTER; k++) {
      const values = list
        .map((p) => fertilityAt(p.code, p.cross.year + k))
        .filter((v) => v != null)
        .sort((a, b) => a - b);
      counts.push(values.length);
      let y = null;
      if (values.length >= MIN_FOR_TYPICAL) {
        const mid = Math.floor(values.length / 2);
        y = values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
      }
      out.push({ x: k, y });
    }
    return { points: out, counts };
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
      <p class="metric-description">When a country's GDP per person first passed $5,000, $10,000 or $15,000, what happened to the
      number of children women have in the years after? Year 0 is the year each country passed the amount, so countries that got
      there in different decades line up side by side.</p>

      <div class="ms-amount-row">
        <span class="setting-label" id="ms-amount-label">GDP per person passed</span>
        <div class="segmented" id="ms-amount" role="group" aria-labelledby="ms-amount-label"></div>
      </div>

      <div class="ms-grid">
        <section class="card line-card ms-chart" aria-labelledby="ms-chart-title">
          <div class="card-title">
            <h2 id="ms-chart-title">Births per woman after passing</h2>
            <p class="card-sub" id="ms-chart-sub"></p>
          </div>
          <p class="ms-status" id="ms-status" role="status"></p>
          <div class="chart-box ms-chart-box" id="ms-box"><canvas id="ms-canvas" role="img"></canvas></div>
          <p class="card-note" id="ms-note"></p>
        </section>

        <aside class="card ms-side" aria-labelledby="ms-side-title">
          <div class="country-bar-head">
            <h2 class="country-bar-title" id="ms-side-title">Years after <span class="setting-count" id="ms-count"></span></h2>
          </div>
          <p class="setting-hint" id="ms-side-hint"></p>
          <ul class="ms-list" id="ms-list"></ul>
          <label class="ms-add">
            <span class="setting-hint">Add a country</span>
            <span class="select-button"><select id="ms-add"></select><span class="chevron-slot"></span></span>
          </label>
        </aside>
      </div>`;

    const amount = $("ms-amount");
    THRESHOLDS.forEach((t) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.amount = t;
      b.textContent = money(t);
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

    Dash.theme.onChange(() => root && !root.hidden && drawChart({ instant: true }));
  }

  // ---------- Drawing ----------

  function drawChart(opts) {
    const canvas = $("ms-canvas");
    const list = passers(state.threshold);
    const series = [];
    state.picks.forEach((code) => {
      const cross = crossing(code, state.threshold);
      if (!cross || cross.kind !== "passed") return;
      series.push({ code, name: nameOf(code), color: Dash.cssColor("--series-" + state.slots[code]), data: pointsAfter(code, cross.year) });
    });
    const typical = typicalLine(list);
    if (typical.points.some((p) => p.y != null)) {
      series.push({ code: "typical", name: "Typical country", color: Dash.cssColor("--text-secondary"), dashed: true, data: typical.points });
    }
    Dash.drawLineChart(
      canvas,
      series,
      "decimal2",
      REPLACEMENT,
      {
        min: 0,
        max: YEARS_AFTER,
        labels: true,
        smooth: true,
        lineWidth: 2,
        zero: true,
        roomy: true,
        xText: (v, where) => (where === "title" ? (v === 0 ? "The year it passed " + money(state.threshold) : v + (v === 1 ? " year" : " years") + " after") : v === 0 ? "Year 0" : "+" + v),
      },
      opts,
    );
    canvas.setAttribute(
      "aria-label",
      "Line chart of births per woman in the " + YEARS_AFTER + " years after GDP per person passed " + money(state.threshold) + ". The numbers are in the list next to it.",
    );
  }

  // The list on the right: each country's year, and births then, 10 and 20 years later.
  function renderList() {
    const t = state.threshold;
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
    const all = passers(t);
    const typical = typicalLine(all);
    if (all.length) {
      const p = typical.points;
      rows.push(
        '<li class="ms-item is-typical">' +
          '<div class="ms-item-head"><span class="ms-dash" aria-hidden="true"></span><span class="ms-name">Typical country</span></div>' +
          '<p class="ms-when">The middle of the ' + all.length + " countries that passed " + money(t) + " since " + GDP_FROM + "</p>" +
          '<dl class="ms-numbers">' + cell("Year 0", p[0].y) + cell("+10 years", p[10].y, p[0].y) + cell("+20 years", p[20].y, p[0].y) + "</dl></li>",
      );
    }

    state.picks.forEach((code) => {
      const cross = crossing(code, t);
      let when = "";
      let numbers = "";
      if (!cross) when = "No GDP numbers from the World Bank";
      else if (cross.kind === "before") when = "Already above " + money(t) + " in " + cross.year + ", when its numbers start";
      else if (cross.kind === "not-yet") when = "Not there yet: " + money(cross.value) + " in " + cross.year;
      else {
        const y0 = fertilityAt(code, cross.year);
        when = "Passed " + money(t) + " in " + cross.year;
        numbers =
          '<dl class="ms-numbers">' +
          cell("Year 0", y0) +
          cell("+10 years", fertilityAt(code, cross.year + 10), y0) +
          cell("+20 years", fertilityAt(code, cross.year + 20), y0) +
          "</dl>";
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
    $("ms-side-hint").textContent =
      "Births per woman in the year each country passed " + money(t) + ", and 10 and 20 years later. A dash means that year hasn't come yet, or the UN's numbers (which stop in " + un().last + ") don't reach it.";

    // The countries you can add: those that passed this amount, A to Z.
    const select = $("ms-add");
    const full = state.picks.length >= MAX_PICKS;
    const options = all
      .filter((p) => !state.picks.includes(p.code))
      .sort((a, b) => nameOf(a.code).localeCompare(nameOf(b.code)))
      .map((p) => '<option value="' + p.code + '">' + esc(nameOf(p.code)) + " (" + p.cross.year + ")</option>")
      .join("");
    select.innerHTML =
      '<option value="">' + (full ? "Up to " + MAX_PICKS + " countries: remove one first" : "Pick a country that passed " + money(t)) + "</option>" + (full ? "" : options);
    select.value = "";
    select.disabled = full || !state.gdp;
  }

  function renderNote() {
    const t = state.threshold;
    const before = Object.keys(state.gdp || {}).filter((code) => {
      const c = crossing(code, t);
      return c && c.kind === "before";
    }).length;
    $("ms-note").innerHTML =
      "GDP per person is in 2015 US dollars, so inflation is taken out (World Bank, " +
      '<a href="https://data.worldbank.org/indicator/' + GDP_INDICATOR + '" target="_blank" rel="noopener">GDP per capita, constant 2015 US$</a>, from ' + GDP_FROM + "). " +
      "Births per woman are the UN's estimates up to " + un().last + ". " +
      (before
        ? before + (before === 1 ? " country was" : " countries were") + " already above " + money(t) + " when the World Bank's numbers start, so we can't see when they passed it and they are left out. "
        : "") +
      "The typical country is the middle value of every country with a number for that year (at least " + MIN_FOR_TYPICAL + "), so its later years only include countries that passed early.";
  }

  function update(opts) {
    if (!root) return;
    $("ms-amount")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.amount) === state.threshold)));
    $("ms-chart-title").textContent = "Births per woman after GDP per person passed " + money(state.threshold);
    $("ms-chart-sub").textContent =
      "Year 0 is the year each country first reached " + money(state.threshold) + " per person. Point at the chart to see the calendar year.";

    const status = $("ms-status");
    status.classList.toggle("is-error", Boolean(state.error));
    if (state.error) {
      status.innerHTML = "Couldn't load GDP per person from the World Bank. Check your internet connection and reload the page. (" + esc(state.error.message) + ")";
    } else status.textContent = state.gdp ? "" : "Loading GDP per person from the World Bank…";
    $("ms-box").classList.toggle("is-loading", !state.gdp);

    assignSlots();
    if (!state.gdp) {
      $("ms-list").innerHTML = "";
      $("ms-add").disabled = true;
      return;
    }
    drawChart(opts);
    renderList();
    renderNote();
  }

  function setThreshold(amount, fromClick) {
    if (!THRESHOLDS.includes(amount)) return;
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
    setThreshold: (amount) => setThreshold(amount, false),
    // Draws the topic into `container` (builds it the first time).
    render(container, opts) {
      if (!root) build(container);
      load();
      update(opts);
    },
    onChange: null, // set by js/app.js to save the amount in the page address
  };
})();
