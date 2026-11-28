/*
 * app.js — connects the sidebar, the pickers, the data and the charts.
 * The current choices are also saved in the page address (after the #),
 * so you can bookmark or share a view.
 *
 * Two kinds of state:
 *   - what you picked (topic, metric, countries, years), shown at once in the
 *     sidebar and the tabs;
 *   - what's on screen (viewMetricId + rows). That only changes when the new
 *     numbers have arrived, so the charts can glide from the old numbers to
 *     the new ones instead of going blank while loading.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const SINCE_OPTIONS = [1990, 2000, 2010, 2015];
  const DEFAULT_SINCE = 2000;
  // The search box above the topics appears once there are more topics than this.
  const SEARCH_FROM = 7;

  /*
   * The switches under "Show" in the chart settings panel.
   *   key:   short name, also used in the page address (#show=avg,dots)
   *   label: the text next to the switch (can depend on the metric)
   *   on:    whether it starts switched on
   *   only:  (optional) show this switch only for some metrics
   */
  const CHART_OPTIONS = [
    { key: "avg", label: () => "Average line", on: false },
    { key: "dots", label: () => "Dots on each year", on: false },
    { key: "labels", label: () => "Names at line ends", on: true },
    { key: "ref", label: (m) => (m.referenceLine ? m.referenceLine.label : ""), on: true, only: (m) => Boolean(m.referenceLine) },
    { key: "log", label: () => "Log scale", on: false },
    { key: "zero", label: () => "Start axis at zero", on: false },
  ];

  /*
   * The "Lines" choices in the chart settings panel. The first of each is
   * the default; the key goes in the page address (#line=straight&width=bold).
   */
  const LINE_SHAPES = [
    { key: "smooth", label: "Smooth" }, // gentle curves through every number
    { key: "straight", label: "Straight" }, // straight lines from year to year
  ];
  const LINE_WIDTHS = [
    { key: "thin", label: "Thin", px: 1.5 },
    { key: "normal", label: "Normal", px: 2 },
    { key: "bold", label: "Bold", px: 3 },
  ];
  const DEFAULT_SHAPE = "smooth";
  const DEFAULT_WIDTH = "normal";

  const countryName = Object.fromEntries(Dash.COUNTRIES.map((c) => [c.code, c.name]));
  const validCodes = new Set(Dash.COUNTRIES.map((c) => c.code));
  const metricById = Object.fromEntries(Dash.METRICS.map((m) => [m.id, m]));
  const topicById = Object.fromEntries(Dash.TOPICS.map((t) => [t.id, t]));
  const topicIndex = Object.fromEntries(Dash.TOPICS.map((t, i) => [t.id, i]));
  const topicOfMetric = {};
  Dash.TOPICS.forEach((t) => t.metrics.forEach((id) => (topicOfMetric[id] = t.id)));

  const state = {
    topicId: Dash.TOPICS[0].id,
    metricId: Dash.TOPICS[0].metrics[0],
    countries: Dash.DEFAULT_COUNTRIES.slice(),
    since: DEFAULT_SINCE,
    year: null, // null = pick the latest year with enough data
    userYear: false, // true once you pick a year yourself; then it's kept when you switch metric
    slots: {}, // country code -> colour number (1-8); a country keeps its colour while selected
    viewMetricId: null, // the metric whose numbers are on screen
    rows: [],
    loaded: false,
    // Chart settings from the panel, e.g. { avg: false, dots: false, labels: true, ... }
    chart: Object.fromEntries(CHART_OPTIONS.map((o) => [o.key, o.on])),
    lineShape: DEFAULT_SHAPE,
    lineWidth: DEFAULT_WIDTH,
    countryQuery: "", // what's typed in the country search box
  };

  const topic = () => topicById[state.topicId];
  const metric = () => metricById[state.metricId];
  const viewMetric = () => metricById[state.viewMetricId] || metric();

  // ---------- Address bar (#topic=...&metric=...&countries=...) ----------

  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const topicParam = params.get("topic");
    const metricParam = params.get("metric");
    if (metricParam && topicOfMetric[metricParam]) {
      state.metricId = metricParam;
      state.topicId = topicOfMetric[metricParam];
    } else if (topicParam && topicById[topicParam]) {
      state.topicId = topicParam;
      state.metricId = topicById[topicParam].metrics[0];
    }
    const countries = (params.get("countries") || "")
      .split(",")
      .filter((c) => validCodes.has(c))
      .slice(0, Dash.MAX_COUNTRIES);
    if (countries.length) state.countries = Array.from(new Set(countries));
    const since = Number(params.get("since"));
    const preset = topic().preset;
    if (SINCE_OPTIONS.includes(since) || (preset && since === preset.since)) state.since = since;
    const year = Number(params.get("year"));
    state.year = year > 0 ? year : null;
    state.userYear = year > 0;
    if (params.has("show")) {
      const on = params.get("show").split(",");
      CHART_OPTIONS.forEach((o) => (state.chart[o.key] = on.includes(o.key)));
    }
    const shape = params.get("line");
    state.lineShape = LINE_SHAPES.some((o) => o.key === shape) ? shape : DEFAULT_SHAPE;
    const width = params.get("width");
    state.lineWidth = LINE_WIDTHS.some((o) => o.key === width) ? width : DEFAULT_WIDTH;
  }

  function hashFor(topicId, metricId) {
    const params = new URLSearchParams();
    params.set("topic", topicId);
    if (metricId) params.set("metric", metricId);
    params.set("countries", state.countries.join(","));
    params.set("since", state.since);
    return "#" + params.toString();
  }

  function writeHash() {
    let hash = hashFor(state.topicId, state.metricId);
    if (state.userYear && state.year) hash += "&year=" + state.year;
    // Chart settings go in the address only when they differ from the defaults.
    if (CHART_OPTIONS.some((o) => state.chart[o.key] !== o.on)) {
      hash += "&show=" + CHART_OPTIONS.filter((o) => state.chart[o.key]).map((o) => o.key).join(",");
    }
    if (state.lineShape !== DEFAULT_SHAPE) hash += "&line=" + state.lineShape;
    if (state.lineWidth !== DEFAULT_WIDTH) hash += "&width=" + state.lineWidth;
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }

  // ---------- Colours ----------

  function assignSlots() {
    // Drop countries that were removed, then give new ones the lowest free colour.
    Object.keys(state.slots).forEach((code) => {
      if (!state.countries.includes(code)) delete state.slots[code];
    });
    state.countries.forEach((code) => {
      if (state.slots[code]) return;
      const used = new Set(Object.values(state.slots));
      for (let n = 1; n <= Dash.MAX_COUNTRIES; n++) {
        if (!used.has(n)) {
          state.slots[code] = n;
          break;
        }
      }
    });
  }

  const colorVar = (code) => "var(--series-" + state.slots[code] + ")";
  const colorOf = (code) => Dash.cssColor("--series-" + state.slots[code]);

  // ---------- Pre-made views ----------
  // A pre-made view (see js/config.js) brings its own countries and years.
  // Your own picks are put aside while you look at one, and come back when
  // you go to a normal topic again.
  let ownPicks = null;
  const defaultPicks = () => ({ countries: Dash.DEFAULT_COUNTRIES.slice(), since: DEFAULT_SINCE, year: null, userYear: false });

  function presetCountries(t) {
    const fromExamples = ((t.story && t.story.examples) || []).map((e) => e.country);
    return Array.from(new Set(t.preset.countries.concat(fromExamples)))
      .filter((c) => validCodes.has(c))
      .slice(0, Dash.MAX_COUNTRIES);
  }

  function switchPicks(fromId, toId) {
    const from = topicById[fromId];
    const to = topicById[toId];
    const fromPreset = Boolean(from && from.preset);
    if (to.preset) {
      if (!fromPreset) ownPicks = { countries: state.countries, since: state.since, year: state.year, userYear: state.userYear };
      state.countries = presetCountries(to);
      state.since = to.preset.since || state.since;
      state.year = to.preset.year || null;
      state.userYear = Boolean(to.preset.year);
    } else if (fromPreset) {
      Object.assign(state, ownPicks || defaultPicks());
      ownPicks = null;
    }
  }

  // The short story above the numbers on a pre-made view.
  function renderStory() {
    const t = topic();
    const box = $("story");
    box.hidden = !t.story;
    if (!t.story) return;
    $("story-intro").textContent = t.story.intro || "";
    const list = $("story-examples");
    list.innerHTML = "";
    const examples = t.story.examples || [];
    if (!examples.length) {
      const note = document.createElement("p");
      note.className = "story-empty";
      note.textContent = t.story.emptyNote || "";
      list.appendChild(note);
      return;
    }
    examples.forEach((ex) => {
      const card = document.createElement("article");
      card.className = "story-example";
      const name = document.createElement("h3");
      name.textContent = countryName[ex.country] || ex.country;
      if (state.slots[ex.country]) name.prepend(swatch(ex.country)); // the same colour as its line
      const title = document.createElement("p");
      title.className = "story-example-title";
      title.textContent = ex.title || "";
      const text = document.createElement("p");
      text.textContent = ex.text || "";
      card.append(name, title, text);
      list.appendChild(card);
    });
  }

  function swatch(code) {
    const el = document.createElement("span");
    el.className = "swatch";
    el.setAttribute("aria-hidden", "true");
    el.style.background = colorVar(code);
    return el;
  }

  // ---------- Sidebar ----------

  function buildSidebar() {
    $("brand-icon").innerHTML = Dash.icon("logo", "brand-icon");
    $("search-icon").innerHTML = Dash.icon("search");
    $("collapse-button").innerHTML = Dash.icon("collapse");

    const nav = $("topic-nav");
    nav.innerHTML = "";
    const groups = [];
    Dash.TOPICS.forEach((t) => {
      const name = t.group || "Topics";
      let group = groups.find((g) => g.name === name);
      if (!group) groups.push((group = { name, topics: [] }));
      group.topics.push(t);
    });

    groups.forEach((g, i) => {
      const section = document.createElement("div");
      section.className = "nav-group";
      // The pre-made views sit at the bottom of the sidebar.
      section.classList.toggle("is-premade", g.topics.every((t) => t.preset));
      const heading = document.createElement("p");
      heading.className = "nav-group-label";
      heading.id = "nav-group-" + i;
      heading.textContent = g.name;
      const list = document.createElement("ul");
      list.setAttribute("aria-labelledby", heading.id);
      g.topics.forEach((t) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "topic-link";
        link.dataset.topic = t.id;
        link.href = hashFor(t.id);
        link.innerHTML =
          '<span class="topic-icon">' +
          Dash.icon(t.icon) +
          '</span><span class="topic-text"><span class="topic-label"></span><span class="topic-desc"></span></span>';
        link.querySelector(".topic-label").textContent = t.label;
        link.querySelector(".topic-desc").textContent = t.description;
        link.dataset.search = (t.label + " " + t.description + " " + (t.group || "")).toLowerCase();
        link.addEventListener("click", (e) => {
          // Let Ctrl/Cmd/middle-click open the topic in a new tab as usual.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          selectTopic(t.id);
        });
        li.appendChild(link);
        list.appendChild(li);
      });
      section.append(heading, list);
      nav.appendChild(section);
    });

    // Search box, only once the list gets long.
    if (Dash.TOPICS.length >= SEARCH_FROM) {
      $("topic-search").hidden = false;
      $("topic-search-input").addEventListener("input", (e) => filterTopics(e.target.value));
    }

    // Collapse / expand (remembered in this browser).
    let collapsed = false;
    try {
      collapsed = localStorage.getItem("stat-sidebar-collapsed") === "1";
    } catch (e) {
      /* private mode: just don't remember */
    }
    setCollapsed(collapsed);
    $("collapse-button").addEventListener("click", () => {
      const next = !$("app").classList.contains("is-collapsed");
      setCollapsed(next);
      try {
        localStorage.setItem("stat-sidebar-collapsed", next ? "1" : "0");
      } catch (e) {
        /* ignore */
      }
    });
  }

  function setCollapsed(collapsed) {
    $("app").classList.toggle("is-collapsed", collapsed);
    const button = $("collapse-button");
    button.setAttribute("aria-expanded", String(!collapsed));
    button.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    button.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
    // When only icons show, hovering an icon shows the topic's name.
    document.querySelectorAll(".topic-link").forEach((link) => {
      if (collapsed) link.title = topicById[link.dataset.topic].label;
      else link.removeAttribute("title");
    });
  }

  function filterTopics(query) {
    const q = query.trim().toLowerCase();
    document.querySelectorAll(".nav-group").forEach((group) => {
      let any = false;
      group.querySelectorAll(".topic-link").forEach((link) => {
        const match = !q || link.dataset.search.includes(q);
        link.parentElement.hidden = !match;
        if (match) any = true;
      });
      group.hidden = !any;
    });
  }

  function updateSidebar() {
    document.querySelectorAll(".topic-link").forEach((link) => {
      const active = link.dataset.topic === state.topicId;
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      link.href = hashFor(link.dataset.topic);
    });
  }

  function selectTopic(id) {
    if (id === state.topicId) return;
    const direction = topicIndex[id] > topicIndex[state.topicId] ? "forward" : "backward";
    const previous = state.topicId;
    state.topicId = id;
    state.metricId = topicById[id].metrics[0];
    switchPicks(previous, id);
    load({ topicChange: true, direction });
  }

  function selectMetric(id) {
    if (id === state.metricId) return;
    state.metricId = id;
    load();
  }

  // ---------- Metric tabs, countries, years ----------

  // A row of glued-together buttons where one is picked ("1990 | 2000 | ...").
  function buildSegmented(boxId, options, pick) {
    const box = $(boxId);
    options.forEach((o) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = o.label;
      button.dataset.key = o.key;
      if (o.ariaLabel) button.setAttribute("aria-label", o.ariaLabel);
      button.addEventListener("click", () => {
        pick(o.key);
        render();
      });
      box.appendChild(button);
    });
  }

  function markSegmented(boxId, picked) {
    $(boxId)
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === String(picked))));
  }

  function buildSegmentedRows() {
    const years = SINCE_OPTIONS.map((y) => ({ key: String(y), label: String(y), ariaLabel: "Since " + y }));
    buildSegmented("since-buttons", years, (key) => (state.since = Number(key)));
    buildSegmented("line-shape", LINE_SHAPES, (key) => (state.lineShape = key));
    buildSegmented("line-width", LINE_WIDTHS, (key) => (state.lineWidth = key));
  }

  function renderMetricTabs() {
    const box = $("metric-tabs");
    const t = topic();
    box.hidden = t.metrics.length < 2;
    if (box.dataset.topic !== t.id) {
      box.dataset.topic = t.id;
      box.innerHTML = "";
      t.metrics.forEach((id) => {
        const m = metricById[id];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tab";
        button.dataset.metric = id;
        button.textContent = m.shortLabel || m.label;
        if (m.shortLabel && m.shortLabel !== m.label) button.title = m.label;
        button.addEventListener("click", () => selectMetric(id));
        box.appendChild(button);
      });
    }
    box.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.metric === state.metricId)));
  }

  // ----- Chart settings panel -----

  // One row per country, made once and reused, so a ticked country can slide
  // up to join the others.
  // ---------- Country bar (above the chart) ----------
  // The picked countries are chips in their line colour, each with its number
  // in the focus year and a × to take it off. "Add a country" opens a list you
  // can search; picking from it adds a country (or takes it off again).

  const chipEls = {};
  let activeOption = null; // the country the arrow keys are on in the open list

  // Matches the start of any word ("king" finds United Kingdom), the code
  // ("usa") or the initials ("uk", "eu"). Accents don't matter.
  const fold = (text) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const countryWords = Object.fromEntries(
    Dash.COUNTRIES.map((c) => {
      const name = fold(c.name);
      const words = name.split(/[\s-]+/);
      return [c.code, { name, words, code: c.code.toLowerCase(), initials: words.map((w) => w[0]).join("") }];
    }),
  );

  function countryMatches(code, query) {
    if (!query) return true;
    const w = countryWords[code];
    return (
      w.name.startsWith(query) ||
      w.words.some((word) => word.startsWith(query)) ||
      w.code.startsWith(query) ||
      (query.length > 1 && w.initials.startsWith(query))
    );
  }

  // A country's number in the focus year, as text ("" before the numbers arrive).
  function valueText(code) {
    if (!state.loaded) return "";
    const v = valueAt(state.rows, code, state.year);
    return v == null ? "No data" : Dash.formatValue(v, viewMetric().format);
  }

  function renderCountryBar() {
    const list = $("country-chips");
    const onlyOne = state.countries.length === 1;
    $("country-count").textContent = state.countries.length + " of " + Dash.MAX_COUNTRIES;
    const focused = document.activeElement && list.contains(document.activeElement) ? document.activeElement : null;

    Dash.motion.flip(list, () => {
      // Chips of countries that were taken off go away; the rest slide together.
      Object.keys(chipEls).forEach((code) => {
        if (state.countries.includes(code)) return;
        chipEls[code].remove();
        delete chipEls[code];
      });
      state.countries.forEach((code) => {
        let li = chipEls[code];
        if (!li) {
          li = document.createElement("li");
          li.className = "country-chip";
          li.innerHTML =
            '<span class="swatch" aria-hidden="true"></span><span class="chip-name"></span>' +
            '<span class="chip-value"></span><button type="button" class="chip-remove"></button>';
          li.querySelector(".chip-name").textContent = countryName[code];
          const remove = li.querySelector(".chip-remove");
          remove.innerHTML = Dash.icon("close");
          remove.setAttribute("aria-label", "Remove " + countryName[code]);
          remove.addEventListener("click", () => removeCountry(code));
          chipEls[code] = li;
        }
        li.querySelector(".swatch").style.background = colorVar(code);
        li.querySelector(".chip-value").textContent = valueText(code);
        // The last country can't be taken off.
        const remove = li.querySelector(".chip-remove");
        remove.disabled = onlyOne;
        remove.title = onlyOne ? "One country always stays on the chart" : "";
        // In the order you picked them. moveBefore keeps keyboard focus where supported.
        if (list.moveBefore && li.parentNode === list) list.moveBefore(li, null);
        else list.appendChild(li);
      });
    });
    if (focused && focused.isConnected && document.activeElement !== focused) focused.focus();
    if (!$("country-options").hidden) renderOptions();
  }

  // × on a chip. Keyboard focus moves to the next chip's ×, or to the search box.
  function removeCountry(code) {
    const i = state.countries.indexOf(code);
    const neighbour = state.countries[i + 1] || state.countries[i - 1];
    const hadFocus = chipEls[code] && chipEls[code].contains(document.activeElement);
    toggleCountry(code, false);
    if (!hadFocus) return;
    const next = neighbour && chipEls[neighbour] && chipEls[neighbour].querySelector(".chip-remove");
    (next && !next.disabled ? next : $("country-search")).focus();
  }

  // ----- The "Add a country" list -----

  const matchingCodes = () => Dash.COUNTRIES.map((c) => c.code).filter((c) => countryMatches(c, fold(state.countryQuery)));

  // Can this country be picked (or unpicked) right now?
  function selectable(code) {
    const on = state.countries.includes(code);
    return on ? state.countries.length > 1 : state.countries.length < Dash.MAX_COUNTRIES;
  }

  function renderOptions() {
    const box = $("country-options");
    const input = $("country-search");
    const codes = matchingCodes();
    const full = state.countries.length >= Dash.MAX_COUNTRIES;
    if (activeOption && !codes.includes(activeOption)) activeOption = null;
    // While you type, Enter picks the first match you can pick.
    if (!activeOption && state.countryQuery.trim()) activeOption = codes.find(selectable) || null;

    box.innerHTML = "";
    codes.forEach((code) => {
      const on = state.countries.includes(code);
      const li = document.createElement("li");
      li.id = "country-option-" + code;
      li.className = "country-opt";
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(on));
      if (!selectable(code)) li.setAttribute("aria-disabled", "true");
      li.classList.toggle("is-active", code === activeOption);
      li.innerHTML = '<span class="opt-check" aria-hidden="true"></span><span class="opt-name"></span><span class="opt-value"></span>';
      if (on) {
        const check = li.querySelector(".opt-check");
        check.innerHTML = Dash.icon("check");
        check.style.color = colorVar(code);
      }
      li.querySelector(".opt-name").textContent = countryName[code];
      li.querySelector(".opt-value").textContent = valueText(code);
      li.addEventListener("pointerdown", (e) => e.preventDefault()); // keep the typing cursor in the box
      li.addEventListener("click", () => pickOption(code));
      box.appendChild(li);
    });

    if (activeOption) {
      input.setAttribute("aria-activedescendant", "country-option-" + activeOption);
      $("country-option-" + activeOption).scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
    $("country-empty").textContent = !codes.length
      ? "No country matches \u201c" + state.countryQuery.trim() + "\u201d."
      : full
        ? "That's " + Dash.MAX_COUNTRIES + ", the most the chart can show. Remove one to add another."
        : "";
  }

  function openOptions() {
    const box = $("country-options");
    if (!box.hidden) return;
    box.hidden = false;
    $("country-search").setAttribute("aria-expanded", "true");
    renderOptions();
  }

  function closeOptions() {
    $("country-options").hidden = true;
    const input = $("country-search");
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeOption = null;
    $("country-empty").textContent = "";
  }

  function pickOption(code) {
    if (!selectable(code)) return;
    activeOption = code;
    // Empty the box, so the next country can be typed straight away.
    $("country-search").value = "";
    state.countryQuery = "";
    toggleCountry(code, !state.countries.includes(code)); // redraws the chips and the list
  }

  function buildCountryBar() {
    $("country-search-icon").innerHTML = Dash.icon("plus");
    const input = $("country-search");
    input.addEventListener("focus", openOptions);
    input.addEventListener("click", openOptions);
    input.addEventListener("blur", closeOptions);
    input.addEventListener("input", () => {
      state.countryQuery = input.value;
      activeOption = null;
      openOptions();
      renderOptions();
      $("country-options").scrollTop = 0;
    });
    input.addEventListener("keydown", (e) => {
      const open = !$("country-options").hidden;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openOptions();
        const codes = matchingCodes();
        if (!codes.length) return;
        const i = codes.indexOf(activeOption);
        const step = e.key === "ArrowDown" ? 1 : -1;
        activeOption = i === -1 ? codes[step > 0 ? 0 : codes.length - 1] : codes[(i + step + codes.length) % codes.length];
        renderOptions();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (open && activeOption) pickOption(activeOption);
      } else if (e.key === "Escape" && open) {
        // Escape empties the box first, then closes the list.
        e.preventDefault();
        e.stopPropagation();
        if (input.value) {
          input.value = "";
          state.countryQuery = "";
          activeOption = null;
          renderOptions();
        } else {
          closeOptions();
        }
      }
    });
  }

  function toggleCountry(code, on) {
    if (on && !state.countries.includes(code) && state.countries.length < Dash.MAX_COUNTRIES) {
      state.countries = state.countries.concat(code);
    } else if (!on && state.countries.length > 1) {
      state.countries = state.countries.filter((c) => c !== code);
    }
    render();
  }

  // The "Show" switches. Built once; render() keeps them in step.
  function buildChartOptions() {
    const box = $("chart-options");
    CHART_OPTIONS.forEach((o) => {
      const label = document.createElement("label");
      label.className = "switch-row";
      label.dataset.key = o.key;
      label.innerHTML = '<span class="switch-text"></span><input type="checkbox" switch role="switch" />';
      const input = label.querySelector("input");
      input.addEventListener("change", () => {
        state.chart[o.key] = input.checked;
        render();
      });
      box.appendChild(label);
    });
  }

  function renderChartOptions(m, logPossible) {
    document.querySelectorAll("#chart-options .switch-row").forEach((row) => {
      const o = CHART_OPTIONS.find((x) => x.key === row.dataset.key);
      const input = row.querySelector("input");
      row.hidden = o.only ? !o.only(m) : false;
      row.querySelector(".switch-text").textContent = o.label(m);
      input.checked = state.chart[o.key];
      if (o.key === "log") {
        input.disabled = !logPossible;
        row.title = logPossible ? "" : "Not possible when a number is zero or below";
        if (!logPossible) input.checked = false;
      }
      if (o.key === "zero") input.disabled = state.chart.log && logPossible;
      row.classList.toggle("is-disabled", input.disabled);
    });
  }

  // ---------- Status line ----------

  function showStatus(text, isError) {
    const el = $("status");
    el.textContent = text || "";
    el.classList.toggle("error", Boolean(isError));
  }

  // ---------- Loading ----------

  let loadToken = 0;

  /*
   * Fetches the selected metric, then swaps it onto the screen.
   * While it loads, the old numbers stay put (slightly faded if it takes a
   * moment), so the charts can glide from old to new when the data arrives.
   * A topic change swaps everything with a soft slide (a view transition).
   */
  async function load(options) {
    const opts = options || {};
    const m = metric();
    const token = ++loadToken;
    if (opts.topicChange) {
      // Only the sidebar changes now; the page swaps in one go when the numbers are here.
      updateSidebar();
      writeHash();
    } else {
      render(); // the tabs show your choice right away
    }

    const fadeGroup = $("fade-group");
    const slow = setTimeout(() => {
      if (token !== loadToken) return;
      fadeGroup.classList.add("is-loading");
      $("main").setAttribute("aria-busy", "true");
      showStatus("Loading " + m.label.toLowerCase() + " from the World Bank…");
    }, 150);

    let rows = [];
    let error = null;
    try {
      rows = await Dash.loadMetric(m);
    } catch (err) {
      console.error(err);
      error = err;
    }
    clearTimeout(slow);
    if (token !== loadToken) return; // you picked something else while we waited

    const apply = () => {
      state.rows = rows;
      state.viewMetricId = m.id;
      state.loaded = true;
      if (!state.userYear) state.year = null;
      fadeGroup.classList.remove("is-loading");
      $("main").removeAttribute("aria-busy");
      showStatus(
        error
          ? "Couldn't load " +
              m.label.toLowerCase() +
              " from the World Bank. Check your internet connection and reload the page. (" +
              error.message +
              ")"
          : "",
        Boolean(error)
      );
      render({ instant: opts.topicChange });
    };

    if (opts.topicChange) {
      Dash.motion.viewTransition(apply, opts.direction, () => {
        // Move keyboard focus to the new content, as a page change would.
        $("main").focus({ preventScroll: true });
      });
    } else {
      apply();
    }
  }

  // ---------- Drawing ----------

  // Picked things: sidebar, tabs, title. Cheap, and shown immediately.
  function renderChrome() {
    const t = topic();
    assignSlots();
    updateSidebar();
    renderMetricTabs();
    document.title = t.label + " · STAT Dashboard";
    $("topic-title").textContent = t.label;
    $("topic-subtitle").textContent = t.description;
    $("metric-description").textContent = metric().description;
    renderStory();
    markSegmented("since-buttons", state.since);
    markSegmented("line-shape", state.lineShape);
    markSegmented("line-width", state.lineWidth);
  }

  function render(options) {
    const opts = options || {};
    renderChrome();

    const m = viewMetric();
    $("line-title").textContent = m.label + " over time";
    $("line-unit").textContent = m.unit;

    const selected = state.rows.filter((r) => state.countries.includes(r.country));

    // Year picker: every year that has data for at least one selected country.
    const years = Array.from(new Set(selected.map((r) => r.year))).sort((a, b) => b - a);
    if (!state.year || !years.includes(state.year)) state.year = defaultYear(selected, years);
    renderYearSelect(years);

    // Line chart: one series per selected country, in the order they were picked.
    // Every series has one point per year from FIRST_YEAR, with null where there's no number,
    // so the same point always means the same year and can glide to its new value.
    const lastYear = state.rows.reduce((max, r) => Math.max(max, r.year), Dash.FIRST_YEAR);
    const allYears = [];
    for (let y = Dash.FIRST_YEAR; y <= lastYear; y++) allYears.push(y);
    const byKey = new Map(selected.map((r) => [r.country + r.year, r.value]));
    const series = state.countries.map((code) => ({
      code,
      name: countryName[code],
      color: colorOf(code),
      data: allYears.map((y) => ({ x: y, y: byKey.has(code + y) ? byKey.get(code + y) : null })),
    }));

    // Optional dashed average of the countries that have a number that year.
    if (state.chart.avg && state.countries.length > 1) {
      series.push({
        code: "__average",
        name: "Average",
        color: Dash.cssColor("--text-secondary"),
        dashed: true,
        data: allYears.map((y) => {
          const values = state.countries.filter((c) => byKey.has(c + y)).map((c) => byKey.get(c + y));
          return { x: y, y: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
        }),
      });
    }

    const inRange = selected.filter((r) => r.year >= state.since);
    const shownYears = inRange.map((r) => r.year);
    // A log scale can't show zero or negative numbers (e.g. deflation).
    const logPossible = !inRange.some((r) => r.value <= 0);
    const view = shownYears.length
      ? { min: Math.min(...shownYears), max: Math.max(...shownYears) }
      : { min: state.since, max: lastYear > state.since ? lastYear : undefined };
    Object.assign(view, {
      focusYear: state.year,
      dots: state.chart.dots,
      labels: state.chart.labels,
      log: state.chart.log && logPossible,
      zero: state.chart.zero,
      smooth: state.lineShape === "smooth",
      lineWidth: LINE_WIDTHS.find((o) => o.key === state.lineWidth).px,
    });
    const reference = state.chart.ref ? m.referenceLine : null;
    Dash.drawLineChart($("line-chart"), series, m.format, reference, view, opts);

    renderCountryBar();
    renderChartOptions(m, logPossible);
    writeHash();

    const ranked = selected
      .filter((r) => r.year === state.year)
      .sort((a, b) => b.value - a.value)
      .map((r) => ({ code: r.country, name: countryName[r.country], value: r.value }));
    renderKpis(selected, ranked, m.format, opts);
  }

  // The latest year where most selected countries have a number.
  function defaultYear(rows, yearsDesc) {
    const need = Math.ceil(state.countries.length / 2);
    for (const y of yearsDesc) {
      const count = new Set(rows.filter((r) => r.year === y).map((r) => r.country)).size;
      if (count >= need) return y;
    }
    return yearsDesc[0] || null;
  }

  function renderYearSelect(years) {
    const select = $("year-select");
    select.innerHTML = "";
    if (!years.length) {
      const option = document.createElement("option");
      option.textContent = state.loaded ? "No years" : "Loading…";
      select.appendChild(option);
      select.disabled = true;
      return;
    }
    select.disabled = false;
    years.forEach((y) => {
      const option = document.createElement("option");
      option.value = y;
      option.textContent = y;
      select.appendChild(option);
    });
    select.value = state.year;
  }

  // ----- Headline numbers (the four tiles at the top) -----

  function valueAt(rows, code, year) {
    const row = rows.find((r) => r.country === code && r.year === year);
    return row ? row.value : null;
  }

  // First year at or after "since" that has a number for this country.
  function startOf(rows, code) {
    const own = rows.filter((r) => r.country === code && r.year >= state.since).sort((a, b) => a.year - b.year);
    return own.length ? own[0] : null;
  }

  // The four tiles are made once and then updated, so their numbers can count to the new value.
  function kpiTiles() {
    const box = $("kpis");
    if (box.children.length !== 4) {
      box.innerHTML = "";
      for (let i = 0; i < 4; i++) {
        const el = document.createElement("div");
        el.className = "kpi";
        el.innerHTML =
          '<p class="kpi-label"></p><p class="kpi-value"></p><p class="kpi-meta"></p><p class="kpi-delta"></p>';
        box.appendChild(el);
      }
    }
    return Array.from(box.children);
  }

  function renderKpis(selected, ranked, format, opts) {
    const y = state.year;
    const tiles = [];
    const value = (v) => Dash.formatValue(v, format);
    const deltaVsLastYear = (code) =>
      Dash.formatChange(valueAt(selected, code, y - 1), valueAt(selected, code, y), format);

    if (ranked.length) {
      const top = ranked[0];
      const bottom = ranked[ranked.length - 1];
      tiles.push({ label: "Highest in " + y, num: top.value, fmt: value, code: top.code, delta: deltaVsLastYear(top.code), deltaNote: "vs " + (y - 1) });
      tiles.push({ label: "Lowest in " + y, num: bottom.value, fmt: value, code: bottom.code, delta: deltaVsLastYear(bottom.code), deltaNote: "vs " + (y - 1) });

      const avg = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
      const now = ranked.map((r) => r.value);
      const before = ranked.map((r) => valueAt(selected, r.code, y - 1));
      tiles.push({
        label: "Average in " + y,
        num: avg(now),
        fmt: value,
        meta: ranked.length + (ranked.length === 1 ? " country" : " countries"),
        delta: before.every((v) => v != null) ? Dash.formatChange(avg(before), avg(now), format) : null,
        deltaNote: "vs " + (y - 1),
      });

      // Which country changed the most between its first shown year and the chosen year?
      let best = null;
      ranked.forEach((r) => {
        const start = startOf(selected, r.code);
        if (!start || start.year >= y) return;
        const change = Dash.formatChange(start.value, r.value, format);
        if (change && (!best || Math.abs(change.amount) > Math.abs(best.change.amount))) best = { code: r.code, start, change };
      });
      if (best) {
        const unit = format === "percent" ? " pts" : "%";
        tiles.push({
          label: "Biggest change since " + best.start.year,
          num: best.change.amount,
          kind: "change-" + format,
          // Counts with a sign, e.g. "+183.5%" or "−3.5 pts".
          fmt: (n) => {
            const rounded = Number(n.toFixed(1));
            const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
            return sign + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + unit;
          },
          code: best.code,
          deltaText: value(best.start.value) + " in " + best.start.year + " → " + value(valueAt(selected, best.code, y)),
        });
      } else {
        tiles.push({ label: "Biggest change", text: "–", meta: "Not enough years" });
      }
    } else {
      const empty = state.loaded ? "No data" : "Loading…";
      ["Highest", "Lowest", "Average", "Biggest change"].forEach((label) => tiles.push({ label, text: "–", meta: empty }));
    }

    kpiTiles().forEach((el, i) => {
      const tile = tiles[i];
      el.querySelector(".kpi-label").textContent = tile.label;

      const valueEl = el.querySelector(".kpi-value");
      if (tile.text != null) {
        Dash.motion.tween(valueEl, NaN, () => tile.text, "text");
        valueEl.removeAttribute("title");
      } else {
        Dash.motion.tween(valueEl, tile.num, tile.fmt, tile.kind || format, opts);
        if (tile.kind) valueEl.removeAttribute("title");
        else valueEl.title = Dash.formatValue(tile.num, format, "long");
      }

      const meta = el.querySelector(".kpi-meta");
      meta.innerHTML = "";
      if (tile.code) meta.append(swatch(tile.code), document.createTextNode(countryName[tile.code]));
      else meta.textContent = tile.meta || "";

      const delta = el.querySelector(".kpi-delta");
      delta.innerHTML = "";
      if (tile.delta) {
        const d = tile.delta;
        const word = d.direction === "up" ? "Up " : d.direction === "down" ? "Down " : "Unchanged ";
        delta.innerHTML =
          Dash.icon(d.direction === "up" ? "arrowUp" : d.direction === "down" ? "arrowDown" : "flat") +
          '<span class="visually-hidden"></span><span class="delta-amount"></span> <span class="delta-note"></span>';
        delta.querySelector(".visually-hidden").textContent = word;
        delta.querySelector(".delta-amount").textContent = d.text;
        delta.querySelector(".delta-note").textContent = tile.deltaNote;
      } else if (tile.deltaText) {
        delta.textContent = tile.deltaText;
      }
    });
  }

  function downloadCSV() {
    const rows = state.rows
      .filter((r) => state.countries.includes(r.country))
      .sort((a, b) => a.country.localeCompare(b.country) || a.year - b.year);
    const blob = new Blob([Dash.toCSV(rows)], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "stat-dashboard-" + state.viewMetricId + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // ---------- Start ----------

  readHash();
  if (topic().preset) {
    // Opened straight on a pre-made view: use its picks unless the address has its own.
    const params = new URLSearchParams(location.hash.slice(1));
    ownPicks = defaultPicks();
    if (!params.has("countries")) state.countries = presetCountries(topic());
    if (!params.has("since")) state.since = topic().preset.since || state.since;
  }
  buildSidebar();
  buildSegmentedRows();
  buildChartOptions();
  buildCountryBar();
  $("chevron-icon").innerHTML = Dash.icon("chevron");
  $("download-csv").innerHTML = Dash.icon("download") + "<span>Download data (CSV)</span>";
  $("year-select").addEventListener("change", (e) => {
    state.year = Number(e.target.value);
    state.userYear = true;
    render();
  });
  $("download-csv").addEventListener("click", downloadCSV);
  // Redraw in the new colours when the page switches between light and dark
  // (the switch in the top right corner, or the computer's own setting).
  Dash.theme.onChange(() => render({ instant: true }));
  // If someone edits the address by hand (or pastes a shared link), follow it.
  window.addEventListener("hashchange", () => {
    const beforeTopic = state.topicId;
    const beforeMetric = state.metricId;
    const beforePicks = { countries: state.countries, since: state.since, year: state.year, userYear: state.userYear };
    readHash();
    if (state.topicId !== beforeTopic && (topic().preset || topicById[beforeTopic].preset)) {
      // Into or out of a pre-made view: it brings (or gives back) its own picks.
      Object.assign(state, beforePicks);
      switchPicks(beforeTopic, state.topicId);
    }
    if (state.metricId === beforeMetric) render();
    else if (state.topicId !== beforeTopic) {
      const direction = topicIndex[state.topicId] > topicIndex[beforeTopic] ? "forward" : "backward";
      load({ topicChange: true, direction });
    } else load();
  });

  load();
})();
