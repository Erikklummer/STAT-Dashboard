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
 *
 * The chart can be one of several types (CHART_TYPES below). "Lines" shows
 * one statistic over time; the others show two statistics together, picked
 * with the two menus above the chart. Those charts are drawn in js/compare.js.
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
   *   types: the chart types (see CHART_TYPES) the switch is shown for
   *   only:  (optional) show this switch only for some metrics
   *   load:  (optional) true when switching it needs new numbers (population)
   * label and only get (metric, chart type, second metric or null).
   */
  const LINE_TYPES = ["lines", "split"];
  const refOf = (m, m2) => m.referenceLine || (m2 && m2.referenceLine) || null;
  const CHART_OPTIONS = [
    { key: "avg", label: () => "Average line", on: false, types: LINE_TYPES },
    { key: "dots", label: () => "Dots on each year", on: false, types: LINE_TYPES },
    {
      key: "labels",
      label: (m, type) => (LINE_TYPES.includes(type) ? "Names at line ends" : "Country names"),
      on: true,
      types: ["lines", "split", "bubbles", "trails"],
    },
    {
      key: "ref",
      label: (m, type, m2) => (refOf(m, m2) ? refOf(m, m2).label : ""),
      on: true,
      only: (m, type, m2) => Boolean(refOf(m, m2)),
      types: ["lines", "split", "bubbles", "trails"],
    },
    { key: "log", label: () => "Log scale", on: false, types: ["lines", "split", "bubbles", "trails", "dumbbell"] },
    {
      key: "zero",
      label: () => "Start axis at zero",
      on: false,
      types: ["lines", "split", "dumbbell"],
      // Topics with zoomOut always start the line chart at zero, so the switch isn't needed there.
      only: (m, type) => !(topic().zoomOut && LINE_TYPES.includes(type)),
    },
    { key: "size", label: () => "Size by population", on: true, types: ["bubbles"], load: true },
    { key: "others", label: () => "Other countries in grey", on: true, types: ["bubbles", "trails", "dumbbell", "ranks"] },
  ];

  /*
   * The chart types in the row of buttons above the chart.
   *   two:   true when the chart shows two statistics (the two menus appear)
   *   roles: what the two menus are called for this chart
   *   hint:  shown when you hover the button
   * The key goes in the page address (#chart=bubbles).
   */
  const CHART_TYPES = [
    { key: "lines", label: "Lines", two: false, hint: "One statistic over time" },
    { key: "bubbles", label: "Bubbles", two: true, roles: ["Left to right", "Bottom to top"], hint: "Two statistics, one bubble per country" },
    { key: "trails", label: "Trails", two: true, roles: ["Left to right", "Bottom to top"], hint: "Each country's path through the years" },
    { key: "dumbbell", label: "Dumbbell", two: true, roles: ["Statistic", "Compared with"], hint: "The gap between two numbers" },
    { key: "ranks", label: "Ranks", two: true, roles: ["Left ranking", "Right ranking"], hint: "Two rankings side by side" },
    { key: "split", label: "Two charts", two: true, roles: ["Top chart", "Bottom chart"], hint: "Two line charts with the years lined up" },
  ];
  const typeOf = (key) => CHART_TYPES.find((t) => t.key === key) || CHART_TYPES[0];
  // How long each year lasts when you press Play (milliseconds).
  const PLAY_STEP = 650;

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
  // Topics in a family (family: in js/config.js) are tabs of one sidebar entry.
  const familyOf = (t) => (t.family && topicById[t.family] ? t.family : t.id);
  const familyTabs = (t) => Dash.TOPICS.filter((x) => familyOf(x) === familyOf(t));
  const topicOfMetric = {};
  // Each metric's home topic: the first normal topic that lists it (pre-made views reuse metrics).
  Dash.TOPICS.forEach((t) => !t.preset && !t.view && t.metrics.forEach((id) => (topicOfMetric[id] = topicOfMetric[id] || t.id)));

  // The first page you see: the first topic (Work time). The
  // statistic starts on the first one any topic has (GDP), for when you go there.
  const firstMetricTopic = topicById.gdp || Dash.TOPICS.find((t) => t.metrics.length);
  const state = {
    topicId: Dash.TOPICS[0].id,
    metricId: firstMetricTopic.metrics[0],
    countries: Dash.DEFAULT_COUNTRIES.slice(),
    group: "countries", // "countries" or "regions" (on topics with regions: true)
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
    chartType: "lines", // see CHART_TYPES
    vs: null, // the second statistic you picked (null = a sensible default)
    dvs: "then", // the dumbbell's second dots: "then" (an earlier year) or a metric id
    rowsById: {}, // metric id -> rows, for every metric on screen
    viewType: "lines", // the chart type on screen
    viewSecond: null, // the second statistic on screen: a metric id, "then" or null
    playYears: [], // the years the Play button steps through
    playing: false,
  };

  // Topics with a page of their own and no World Bank statistics (see view: in js/config.js).
  const OWN_PAGE_VIEWS = ["normal", "spain", "milestones", "immigration", "singularity", "worktime", "baumol", "oil", "bls", "tinder", "subcontinent", "us-health", "shells", "new-economy", "france-fertility", "demographics", "videos", "housing", "housing-parents", "housing-immigration", "housing-appreciation", "intl-housing", "denmark", "overview"];
  const topic = () => topicById[state.topicId];
  // Old topic ids that now open another page (Dash.TOPIC_ALIASES in js/config.js).
  const aliasOf = (id) => (Dash.TOPIC_ALIASES && Dash.TOPIC_ALIASES[id]) || id;
  const metric = () => metricById[state.metricId];
  const viewMetric = () => metricById[state.viewMetricId] || metric();
  // A topic can have its own "Years from" buttons and first year (e.g. the
  // UN's population numbers go back to 1950; see sinceOptions in js/config.js).
  const sinceOptionsOf = (t) => (t && t.sinceOptions) || SINCE_OPTIONS;
  const firstYear = () => topic().firstYear || Dash.FIRST_YEAR;
  // Who publishes a statistic, for the loading and error messages.
  const sourceName = (m) => (Dash.sources[m.source] ? Dash.sources[m.source].name : "the World Bank").replace(/^World Bank$/, "the World Bank");

  // ---------- Address bar (#topic=...&metric=...&countries=...) ----------

  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    // An old link to a page that moved (e.g. Fertility's removed "Over time" tab) opens its new page.
    const topicParam = aliasOf(params.get("topic"));
    let metricParam = params.get("metric");
    if (topicById[topicParam] && OWN_PAGE_VIEWS.includes(topicById[topicParam].view)) {
      // A topic with a page of its own (no World Bank statistics): keep the last statistic for later.
      state.topicId = topicParam;
      if (!topicOfMetric[metricParam]) metricParam = null;
      if (metricParam) state.metricId = metricParam;
    } else if (topicById[topicParam] && topicById[topicParam].metrics.includes(metricParam)) {
      // A metric can be in more than one topic (a pre-made view reuses one), so the topic comes first.
      state.topicId = topicParam;
      state.metricId = metricParam;
    } else if (metricParam && topicOfMetric[metricParam]) {
      state.metricId = metricParam;
      state.topicId = topicOfMetric[metricParam];
    } else if (topicParam && topicById[topicParam]) {
      state.topicId = topicParam;
      state.metricId = topicById[topicParam].metrics[0];
    }
    const group = params.get("group") === "regions" && topic().regions ? "regions" : "countries";
    if (group !== state.group) {
      setGroupPicks(group);
    }
    const countries = (params.get("countries") || "")
      .split(",")
      .filter((c) => validCodes.has(c) && inGroup(c))
      .slice(0, Dash.MAX_COUNTRIES);
    if (countries.length) state.countries = Array.from(new Set(countries));
    const since = Number(params.get("since"));
    const preset = topic().preset;
    if (sinceOptionsOf(topic()).includes(since) || (preset && since === preset.since)) state.since = since;
    else if (!sinceOptionsOf(topic()).includes(state.since) && !preset) state.since = topic().defaultSince || DEFAULT_SINCE;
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
    state.chartType = typeOf(params.get("chart")).key;
    const vs = params.get("vs");
    state.vs = metricById[vs] ? vs : null;
    const dvs = params.get("dvs");
    state.dvs = metricById[dvs] ? dvs : "then";
    // The starting year on the fertility decline map (#from=2010).
    if (params.has("from")) {
      const from = params.get("from");
      Dash.fertilityMap.setYear(from === "latest" ? "latest" : Number(from));
    }
    // The GDP amount on the "Standardised reference point" fertility page (#passed=10000).
    if (params.has("passed")) Dash.milestones.setThreshold(Number(params.get("passed")));
    if (params.has("center")) Dash.milestones.setThreshold(Number(params.get("center")));
    // The "Above replacement level" button on the map (#above=1).
    Dash.fertilityMap.setAbove(params.get("above") === "1");
    // The list under the map: biggest falls or lowest fertility (#list=lowest).
    Dash.fertilityMap.setRank(params.get("list") === "lowest" ? "lowest" : "fall");
    // The Immigration page's view and country (#kind=asylum&dest=DEU).
    if (topicParam === "housing-times-income") Dash.housingTimes.restore(params);
    if (params.has("kind")) Dash.immigration.setKind(params.get("kind"));
    if (params.has("dest")) Dash.immigration.setDest(params.get("dest"));
    if (topic().view === "housing-appreciation") Dash.housingAppreciation.readParams(params);
    if (state.topicId === "denmark") Dash.denmarkMaps.readParams(params);
    // Demographics: country, starting year, goal and five years (#land=DNK&pyramid=2019&keep=pyramid&period=2024).
    if (topic().view === "demographics") Dash.demographics.readParams(params);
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
    if (state.chartType !== "lines") hash += "&chart=" + state.chartType;
    if (state.vs) hash += "&vs=" + state.vs;
    if (state.dvs !== "then") hash += "&dvs=" + state.dvs;
    if (state.group === "regions") hash += "&group=regions";
    if (topic().view === "milestones") hash += (Dash.milestones.yearMode ? "&center=" : "&passed=") + Dash.milestones.threshold;
    if (topic().view === "map") hash += "&from=" + Dash.fertilityMap.year + (Dash.fertilityMap.above ? "&above=1" : "") + (Dash.fertilityMap.rank === "lowest" ? "&list=lowest" : "");
    // The Immigration page: which view and which country (#kind=asylum&dest=DEU).
    if (topic().view === "immigration") hash += "&kind=" + Dash.immigration.kind + "&dest=" + Dash.immigration.dest;
    if (topic().view === "housing-appreciation") hash += Dash.housingAppreciation.hashOptions();
    if (state.topicId === "housing-times-income") hash += Dash.housingTimes.hash();
    // Denmark maps: a map from the collection (#map=forest) or an earlier day (#day=2026-12-25).
    if (state.topicId === "denmark") hash += Dash.denmarkMaps.hashOptions();
    if (topic().view === "demographics") hash += Dash.demographics.hashOptions();
    // Retain links to individual charts while on their Singularity tab.
    const before = new URLSearchParams(location.hash.slice(1));
    if (topic().view === "singularity" && before.get("topic") === state.topicId && before.has("focus")) {
      hash += "&focus=" + encodeURIComponent(before.get("focus"));
    }
    if (location.hash === hash) return;
    // A new page (another topic, tab or statistic) gets its own step in the
    // browser's history, so the Back button (or the mouse's back button)
    // goes to the page before instead of leaving the dashboard. Smaller
    // changes (countries, years, settings) just update the current step.
    const after = new URLSearchParams(hash.slice(1));
    const newPage =
      before.has("topic") &&
      (aliasOf(before.get("topic")) !== after.get("topic") || (before.has("metric") && before.get("metric") !== after.get("metric")));
    if (newPage) history.pushState(null, "", hash);
    else history.replaceState(null, "", hash);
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

  // ---------- Countries or regions ----------
  // On a topic with regions: true, the country card has a Countries / Regions
  // switch. Each side remembers its own picks while you look at the other.
  const regionCodes = new Set(Dash.REGIONS.map((r) => r.code));
  const inGroup = (code) => (state.group === "regions") === regionCodes.has(code);
  const otherPicks = { countries: null, regions: null };

  function setGroupPicks(group) {
    if (group === state.group) return;
    otherPicks[state.group] = state.countries;
    state.group = group;
    state.countries = otherPicks[group] || (group === "regions" ? Dash.DEFAULT_REGIONS : Dash.DEFAULT_COUNTRIES).slice();
    otherPicks[group] = null;
  }

  function setGroup(group) {
    if (group === state.group) return;
    setGroupPicks(group);
    closeOptions();
    load();
  }

  // Leaving for a topic without regions brings your countries back.
  function leaveRegionsFor(topicId) {
    if (state.group === "regions" && !topicById[topicId].regions) setGroupPicks("countries");
  }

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
    // A topic with its own "Years from" buttons (Dependency ratio) starts on
    // its own year; leaving it gives back the year you had before.
    const fromOwn = Boolean(from && from.sinceOptions);
    if (to.sinceOptions && !to.preset) {
      if (!fromOwn) ownSince = state.since;
      if (!fromOwn || !to.sinceOptions.includes(state.since)) state.since = to.defaultSince || to.sinceOptions[0];
    } else if (fromOwn && !to.preset) {
      state.since = ownSince || DEFAULT_SINCE;
      ownSince = null;
    }
  }
  let ownSince = null;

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

  // The sidebar's categories (Economy, Population, Niche): the group: of
  // each topic in js/config.js. A category's start page (only Niche has one) is
  // its topic with view: "overview"; it is the first item ("Overview") in the
  // category's list, and the rest are its pages. A standalone: true topic (the Singularity
  // index) is one link of its own, with no category to fold.
  // Clicking a category's name only shows or hides its list (one click, one
  // job: see NN/g "Don't use split buttons for navigation"). Categories are
  // open at first; one you close stays closed (remembered in this browser)
  // until you open it again or go to one of its pages. Those in
  // Dash.CLOSED_AT_START (Niche) are folded at every visit until you click
  // them, unless the page you open is one of theirs.
  const categoryOf = (t) => t.group || "Topics";
  const CLOSED_KEY = "stat-sidebar-closed";
  const closedCategories = new Set();
  try {
    JSON.parse(localStorage.getItem(CLOSED_KEY) || "[]").forEach((name) => closedCategories.add(name));
  } catch (e) {
    /* private mode or bad value: start with everything open */
  }
  (Dash.CLOSED_AT_START || []).forEach((name) => closedCategories.add(name));

  function topicLink(t, isHead) {
    const link = document.createElement("a");
    link.className = "topic-link" + (isHead ? " is-overview" : "");
    link.dataset.topic = t.id;
    link.href = hashFor(t.id);
    link.innerHTML =
      '<span class="topic-icon">' +
      Dash.icon(t.icon) +
      '</span><span class="topic-text"><span class="topic-label"></span><span class="topic-desc"></span></span>';
    link.querySelector(".topic-label").textContent = isHead ? "Overview" : t.label;
    link.querySelector(".topic-desc").textContent = t.sidebarDescription || t.description;
    // Searching finds the family by any of its tabs too, and by an older name (aka:).
    const words = familyTabs(t).map((x) => x.label + " " + (x.tab || "") + " " + x.description + " " + (x.aka || ""));
    link.dataset.search = ((isHead ? "overview " : "") + words.join(" ") + " " + categoryOf(t)).toLowerCase();
    link.addEventListener("click", (e) => {
      // Let Ctrl/Cmd/middle-click open the topic in a new tab as usual.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      selectTopic(t.id);
    });
    return link;
  }

  function buildSidebar() {
    $("search-icon").innerHTML = Dash.icon("search");

    const nav = $("topic-nav");
    nav.innerHTML = "";
    const groups = [];
    // Only a family's first topic gets a sidebar entry; the rest are its tabs.
    Dash.TOPICS.filter((t) => familyOf(t) === t.id).forEach((t) => {
      const name = categoryOf(t);
      let group = groups.find((g) => g.name === name);
      if (!group) groups.push((group = { name, head: null, topics: [] }));
      if (t.view === "overview" && !group.head) group.head = t;
      else group.topics.push(t);
    });

    groups.forEach((g, i) => {
      const section = document.createElement("div");
      section.className = "nav-group nav-cat";
      section.dataset.category = g.name;
      const only = g.topics[0];
      if (!g.head && g.topics.length === 1 && only.standalone) {
        const link = topicLink(only);
        link.classList.add("is-standalone");
        const li = document.createElement("li");
        li.appendChild(link);
        const list = document.createElement("ul");
        list.appendChild(li);
        section.classList.add("is-open");
        section.appendChild(list);
        nav.appendChild(section);
        return;
      }
      const listId = "cat-list-" + i;
      // The category's name: a button that shows or hides its list.
      const heading = document.createElement("button");
      heading.type = "button";
      heading.className = "cat-heading";
      heading.setAttribute("aria-controls", listId);
      heading.innerHTML =
        '<span class="topic-icon">' +
        Dash.icon(g.head ? g.head.icon : (Dash.CATEGORY_ICONS || {})[g.name]) +
        '</span><span class="cat-name"></span><span class="cat-chevron">' +
        Dash.icon("chevron") +
        "</span>";
      heading.querySelector(".cat-name").textContent = g.name;
      heading.addEventListener("click", () => setCategoryOpen(g.name, closedCategories.has(g.name)));

      const body = document.createElement("div");
      body.className = "cat-body";
      const list = document.createElement("ul");
      list.className = "cat-list";
      list.id = listId;
      list.setAttribute("aria-label", g.name + " pages");
      (g.head ? [g.head] : []).concat(g.topics).forEach((t) => {
        const li = document.createElement("li");
        li.appendChild(topicLink(t, t === g.head));
        list.appendChild(li);
      });
      body.appendChild(list);
      section.append(heading, body);
      nav.appendChild(section);
    });
    markCategories();

    // Search box, only once the list gets long.
    if (Dash.TOPICS.length >= SEARCH_FROM) {
      $("topic-search").hidden = false;
      $("topic-search-input").addEventListener("input", (e) => filterTopics(e.target.value));
    }
  }

  // Shows or hides a category's pages in the sidebar, and remembers it.
  function setCategoryOpen(name, open) {
    if (open) closedCategories.delete(name);
    else closedCategories.add(name);
    try {
      localStorage.setItem(CLOSED_KEY, JSON.stringify([...closedCategories]));
    } catch (e) {
      /* ignore */
    }
    markCategories();
  }

  function markCategories() {
    const searching = $("topic-search-input") && $("topic-search-input").value.trim() !== "";
    document.querySelectorAll(".nav-cat").forEach((section) => {
      const name = section.dataset.category;
      // While searching, every category with a match shows its pages.
      const open = searching || !closedCategories.has(name);
      section.classList.toggle("is-open", open);
      section.classList.toggle("has-current", name === categoryOf(topic()));
      const heading = section.querySelector(".cat-heading");
      if (!heading) {
        section.classList.add("is-open"); // a standalone page: nothing to fold
        return;
      }
      heading.setAttribute("aria-expanded", String(open));
      heading.title = (open ? "Hide " : "Show ") + name + " pages";
      // Hidden pages can't be reached with the Tab key.
      section.querySelector(".cat-body").inert = !open;
    });
  }

  function filterTopics(query) {
    const q = query.trim().toLowerCase();
    document.querySelectorAll(".nav-cat").forEach((group) => {
      // A category whose name matches shows all its pages.
      const headMatch = !q || group.dataset.category.toLowerCase().includes(q);
      let any = Boolean(headMatch);
      group.querySelectorAll("li .topic-link").forEach((link) => {
        const match = headMatch || link.dataset.search.includes(q);
        link.parentElement.hidden = !match;
        if (match) any = true;
      });
      group.hidden = !any;
    });
    markCategories();
  }

  function updateSidebar() {
    renderFamilyTabs();
    // Going to a page in a closed category opens it, so you can see where you
    // are. Other categories stay as they were.
    const category = categoryOf(topic());
    if (closedCategories.has(category)) setCategoryOpen(category, true);
    else markCategories();
    const here = familyOf(topic());
    document.querySelectorAll(".topic-link").forEach((link) => {
      const active = link.dataset.topic === here;
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      link.href = hashFor(link.dataset.topic);
    });
  }

  // The tabs under the page title, for a topic in a family (e.g. Fertility).
  function renderFamilyTabs() {
    const nav = $("family-tabs");
    const t = topic();
    const tabs = familyTabs(t);
    nav.hidden = tabs.length < 2;
    if (nav.hidden) return;
    const family = familyOf(t);
    if (nav.dataset.family !== family) {
      nav.dataset.family = family;
      nav.setAttribute("aria-label", topicById[family].label + " pages");
      nav.innerHTML = "";
      tabs.forEach((x) => {
        const a = document.createElement("a");
        a.className = "family-tab";
        a.dataset.topic = x.id;
        a.textContent = x.tab || x.label;
        a.title = x.description;
        a.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          selectTopic(x.id);
        });
        nav.appendChild(a);
      });
    }
    nav.querySelectorAll(".family-tab").forEach((a) => {
      a.href = hashFor(a.dataset.topic);
      if (a.dataset.topic === t.id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    // When the tabs are wider than the page (families with many tabs),
    // scroll the open one into the middle so it can be seen.
    const open = nav.querySelector(".family-tab[aria-current]");
    if (open && nav.scrollWidth > nav.clientWidth + 1) {
      const n = nav.getBoundingClientRect();
      const o = open.getBoundingClientRect();
      nav.scrollLeft += o.left - n.left - (n.width - o.width) / 2;
    }
  }

  // A family's pages are titled by the family ("Fertility"), with the tab's own line under it.
  const titleOf = (t) => topicById[familyOf(t)].label;

  function selectTopic(id) {
    if (id === state.topicId) return;
    const direction = topicIndex[id] > topicIndex[state.topicId] ? "forward" : "backward";
    const previous = state.topicId;
    leaveRegionsFor(id);
    state.topicId = id;
    state.metricId = topicById[id].metrics[0] || state.metricId;
    switchPicks(previous, id);
    load({ topicChange: true, direction });
  }

  // A statistic's tab (e.g. GDP metrics' "GDP per person") swaps the page
  // with the same "flow" slide as a topic change; a tab further right flows
  // forward. Keyboard focus stays on the tab that was pressed.
  function selectMetric(id) {
    if (id === state.metricId) return;
    const order = topic().metrics;
    const direction = order.indexOf(id) > order.indexOf(state.metricId) ? "forward" : "backward";
    state.metricId = id;
    load({ topicChange: true, direction, keepFocus: true });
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

  function buildGroupButtons() {
    const box = $("group-buttons");
    [
      { key: "countries", label: "Countries" },
      { key: "regions", label: "Regions" },
    ].forEach((o) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = o.label;
      button.dataset.key = o.key;
      button.addEventListener("click", () => setGroup(o.key));
      box.appendChild(button);
    });
  }

  // The "Years from" buttons, rebuilt when a topic has other years than the last one.
  function renderSinceButtons() {
    const options = sinceOptionsOf(topic());
    const box = $("since-buttons");
    if (box.dataset.years === options.join()) return;
    box.dataset.years = options.join();
    box.innerHTML = "";
    const years = options.map((y) => ({ key: String(y), label: String(y), ariaLabel: "Since " + y }));
    buildSegmented("since-buttons", years, (key) => (state.since = Number(key)));
  }

  function buildSegmentedRows() {
    renderSinceButtons();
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

  const groupWord = () => (state.group === "regions" ? { one: "region", many: "Regions" } : { one: "country", many: "Countries" });

  function renderCountryBar() {
    const word = groupWord();
    $("group-buttons").hidden = !topic().regions;
    markSegmented("group-buttons", state.group);
    $("countries-word").textContent = word.many;
    $("country-search").placeholder = "Add a " + word.one;
    $("country-search-label").textContent = "Add a " + word.one;
    $("country-options").setAttribute("aria-label", word.many);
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
        remove.title = onlyOne ? "One " + groupWord().one + " always stays on the chart" : "";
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

  // Countries smaller than Luxembourg aren't offered (js/data/population.js).
  const tooSmall = (code) => Boolean(Dash.isSmallCountry && Dash.isSmallCountry(code));
  const matchingCodes = () =>
    Dash.COUNTRIES.map((c) => c.code).filter((c) => inGroup(c) && !tooSmall(c) && countryMatches(c, fold(state.countryQuery)));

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
      ? "No " + groupWord().one + " matches \u201c" + state.countryQuery.trim() + "\u201d."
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
        if (o.load) load();
        else render();
      });
      box.appendChild(label);
    });
  }

  function renderChartOptions(m, logPossible, type, m2) {
    document.querySelectorAll("#chart-options .switch-row").forEach((row) => {
      const o = CHART_OPTIONS.find((x) => x.key === row.dataset.key);
      const input = row.querySelector("input");
      row.hidden = !o.types.includes(type) || (o.only ? !o.only(m, type, m2) : false);
      row.querySelector(".switch-text").textContent = o.label(m, type, m2);
      input.checked = state.chart[o.key];
      if (o.key === "log") {
        input.disabled = !logPossible;
        row.title = logPossible ? "" : "Not possible when a number is zero or below";
        if (!logPossible) input.checked = false;
      }
      if (o.key === "zero") input.disabled = state.chart.log && logPossible;
      row.classList.toggle("is-disabled", input.disabled);
    });
    // Line shape and thickness only matter for the line charts.
    document.querySelector(".setting-lines").hidden = !LINE_TYPES.includes(type);
  }

  // ---------- Two statistics: chart type, the two menus, Play ----------

  // Two statistics can share a dumbbell when they have the same unit (or compareGroup).
  const sameUnit = (m1, m2) =>
    m1.id !== m2.id && (m1.unit === m2.unit || Boolean(m1.compareGroup && m1.compareGroup === m2.compareGroup));

  // The second statistic: the one you picked, or a sensible partner for the first.
  function secondId(firstId) {
    if (state.vs && state.vs !== firstId && metricById[state.vs]) return state.vs;
    const ownTopic = topicOfMetric[firstId];
    const partner = ["gdp_per_capita_ppp", "fertility_rate"].find((id) => metricById[id] && topicOfMetric[id] !== ownTopic);
    if (partner) return partner;
    const other = Dash.METRICS.find((x) => x.id !== firstId);
    return other ? other.id : firstId;
  }

  // The dumbbell's second dots: "then" (the same statistic in the "Years from" year)
  // or a statistic with the same unit.
  function dumbbellWith(firstId) {
    const m2 = metricById[state.dvs];
    return m2 && sameUnit(metricById[firstId], m2) ? m2.id : "then";
  }

  // What the second menu means for a chart type: a metric id, "then", or null (one statistic).
  function secondFor(type, firstId) {
    if (!typeOf(type).two) return null;
    return type === "dumbbell" ? dumbbellWith(firstId) : secondId(firstId);
  }

  // Rows -> Map: country -> Map: year -> value.
  function valuesOf(rows) {
    const map = new Map();
    rows.forEach((r) => {
      let byYear = map.get(r.country);
      if (!byYear) map.set(r.country, (byYear = new Map()));
      byYear.set(r.year, r.value);
    });
    return map;
  }

  // Jumps to any statistic, changing topic if it lives in another one.
  function goToMetric(id) {
    if (id === state.metricId) return;
    const topicId = topicOfMetric[id];
    if (!topicId) return;
    if (topicId === state.topicId) return selectMetric(id);
    const direction = topicIndex[topicId] > topicIndex[state.topicId] ? "forward" : "backward";
    const previous = state.topicId;
    leaveRegionsFor(topicId);
    state.topicId = topicId;
    state.metricId = id;
    switchPicks(previous, topicId);
    load({ topicChange: true, direction });
  }

  function addOption(parent, value, text) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    parent.appendChild(option);
    return option;
  }

  // Fills a menu only when its choices change, so an open menu isn't rebuilt under you.
  function fillSelect(select, groups, value) {
    const signature = JSON.stringify(groups);
    if (select.dataset.signature !== signature) {
      select.dataset.signature = signature;
      select.innerHTML = "";
      groups.forEach((g) => {
        const parent = g.label ? document.createElement("optgroup") : select;
        if (g.label) {
          parent.label = g.label;
          select.appendChild(parent);
        }
        g.options.forEach((o) => (addOption(parent, o.value, o.text).disabled = Boolean(o.disabled)));
      });
    }
    select.value = value;
  }

  // The statistics, grouped by topic. Statistics that aren't in a topic (Population)
  // come last, and only in the second menu.
  function statisticGroups(withLoose, isDisabled) {
    const groups = Dash.TOPICS.filter((t) => !t.preset && !t.view).map((t) => ({
      label: t.label,
      options: t.metrics.map((id) => ({ value: id, text: metricById[id].label, disabled: isDisabled(id) })),
    }));
    const loose = Dash.METRICS.filter((x) => !topicOfMetric[x.id]);
    if (withLoose && loose.length) {
      groups.push({ label: "More", options: loose.map((x) => ({ value: x.id, text: x.label, disabled: isDisabled(x.id) })) });
    }
    return groups;
  }

  function renderStatPickers() {
    const type = typeOf(state.chartType);
    $("compare-bar").hidden = !type.two;
    if (!type.two) return;
    const a = state.metricId;
    $("stat-a-role").textContent = type.roles[0];
    $("stat-b-role").textContent = type.roles[1];
    fillSelect($("stat-a"), statisticGroups(false, () => false), a);

    if (type.key === "dumbbell") {
      // A dumbbell needs two numbers in the same unit: the same statistic in an
      // earlier year, or another statistic measured the same way.
      const same = Dash.METRICS.filter((x) => sameUnit(metricById[a], x));
      const groups = [{ options: [{ value: "then", text: "Itself, in " + state.since }] }];
      if (same.length) groups.push({ label: "Same unit", options: same.map((x) => ({ value: x.id, text: x.label })) });
      fillSelect($("stat-b"), groups, dumbbellWith(a));
      $("swap-stats").hidden = true;
    } else {
      const b = secondId(a);
      fillSelect($("stat-b"), statisticGroups(true, (id) => id === a), b);
      $("swap-stats").hidden = false;
      // Only statistics in a topic can be the first one.
      $("swap-stats").disabled = !topicOfMetric[b];
    }
  }

  function buildCompareControls() {
    // Chart type buttons.
    const box = $("chart-types");
    CHART_TYPES.forEach((t) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = t.label;
      button.dataset.key = t.key;
      button.title = t.hint;
      button.addEventListener("click", () => {
        if (state.chartType === t.key) return;
        state.chartType = t.key;
        load();
      });
      box.appendChild(button);
    });

    document.querySelectorAll("#compare-bar .chevron-slot").forEach((el) => (el.innerHTML = Dash.icon("chevron")));
    $("swap-stats").innerHTML = Dash.icon("swap");

    $("stat-a").addEventListener("change", (e) => {
      const id = e.target.value;
      // Picking the second statistic as the first swaps them round.
      if (state.chartType !== "dumbbell" && id === secondId(state.metricId)) state.vs = state.metricId;
      goToMetric(id);
    });
    $("stat-b").addEventListener("change", (e) => {
      if (state.chartType === "dumbbell") state.dvs = e.target.value;
      else state.vs = e.target.value;
      load();
    });
    $("swap-stats").addEventListener("click", () => {
      const a = state.metricId;
      const b = secondId(a);
      if (!topicOfMetric[b]) return;
      state.vs = a;
      goToMetric(b);
    });

    // Play button and year slider.
    $("play-button").addEventListener("click", () => (state.playing ? stopPlay() : startPlay()));
    $("year-range").addEventListener("input", (e) => {
      stopPlay();
      const wanted = Number(e.target.value);
      // Snap to the nearest year that has numbers.
      const year = state.playYears.reduce((best, y) => (Math.abs(y - wanted) < Math.abs(best - wanted) ? y : best), state.playYears[0]);
      if (year == null || year === state.year) return;
      state.year = year;
      state.userYear = true;
      render({ duration: 300 });
    });

    // "Two charts": moving the mouse off one chart hides the tooltip on the other too.
    $("line-chart").addEventListener("mouseleave", () => Dash.hoverLineChart("line-chart-2", null));
    $("line-chart-2").addEventListener("mouseleave", () => Dash.hoverLineChart("line-chart", null));
  }

  // Shows the right canvas (and the bits that go with it) for the chart type on screen.
  let shownType = null;
  function showChartType(type) {
    const isLine = LINE_TYPES.includes(type);
    $("box-main").hidden = !isLine;
    $("box-second").hidden = type !== "split";
    $("split-label-1").hidden = type !== "split";
    $("split-label-2").hidden = type !== "split";
    $("box-compare").hidden = isLine;
    $("chart-legend").hidden = type !== "dumbbell";
    $("line-card").classList.toggle("is-split", type === "split");
    if (isLine) {
      Dash.clearCompareChart();
      $("box-compare").style.minHeight = "";
    }
    if (shownType && shownType !== type && !Dash.motion.reduced()) {
      // A short fade, so a new chart type arrives softly.
      $("chart-stack").animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
    shownType = type;
  }

  function drawCompare(type, m, second, m2, opts) {
    const stat = (x) => ({
      label: x.label,
      shortLabel: x.shortLabel || x.label,
      unit: x.unit,
      format: x.format,
      reference: x.referenceLine || null,
      values: valuesOf(state.rowsById[x.id] || []),
    });
    const a = stat(m);
    const b = second === "then" ? Object.assign({}, a, { then: true }) : stat(m2 || m);
    const lastYear = [m, m2].reduce(
      (max, x) => (x ? (state.rowsById[x.id] || []).reduce((mx, r) => Math.max(mx, r.year), max) : max),
      firstYear()
    );
    const year = state.year || lastYear;

    // Grey countries first (drawn underneath), then yours in the order you picked them.
    const countries = [];
    if (state.chart.others) {
      Dash.COUNTRIES.filter((c) => !c.aggregate && !tooSmall(c.code) && !state.countries.includes(c.code)).forEach((c) =>
        countries.push({ code: c.code, name: c.name, color: null })
      );
    }
    state.countries.forEach((code) => countries.push({ code, name: countryName[code], color: colorOf(code) }));

    // Titles.
    const pair = m.label + " and " + lower(m2 ? m2.label : "");
    const titles = {
      bubbles: [pair + ", " + year, "Each bubble is a country" + (state.chart.size ? ", sized by population" : "") + ". Press Play to watch the years go by."],
      trails: [pair + ", " + Math.min(state.since, year) + "–" + year, "Each line is a country's path. The ring marks where it started, the dot where it is in " + year + "."],
      dumbbell:
        second === "then"
          ? [m.label + ", " + state.since + " and " + year, m.unit]
          : [pair + ", " + year, m.unit],
      ranks: ["Ranked by " + lower(m.label) + " and by " + lower(m2 ? m2.label : ""), year + ". 1 is the highest. Lines that cross show where the two rankings disagree."],
    };
    $("line-title").textContent = titles[type][0];
    $("line-unit").textContent = titles[type][1];
    $("compare-chart").setAttribute("aria-label", titles[type][0]);

    // The dumbbell's key: a ring for the first number, a dot for the second.
    if (type === "dumbbell") {
      const ring = '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
      const dot = '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="currentColor"/></svg>';
      const first = second === "then" ? String(state.since) : m.label;
      const last = second === "then" ? String(year) : m2.label;
      $("chart-legend").innerHTML = "<span>" + ring + "<span></span></span><span>" + dot + "<span></span></span>";
      const texts = $("chart-legend").querySelectorAll("span > span");
      texts[0].textContent = first;
      texts[1].textContent = last;
    }

    const result = Dash.drawCompareChart(
      $("compare-chart"),
      {
        kind: type,
        year,
        since: state.since,
        lastYear,
        a,
        b,
        pop: type === "bubbles" && state.chart.size ? valuesOf(state.rowsById.population || []) : null,
        countries,
        show: { labels: state.chart.labels, ref: state.chart.ref, log: state.chart.log, zero: state.chart.zero },
        onPick: (code) => toggleCountry(code, true),
      },
      opts
    );
    // Dumbbells and rankings get taller when there are many rows.
    const tall = type === "dumbbell" || type === "ranks";
    $("box-compare").style.minHeight = tall ? Math.max(320, result.rows * 26 + 80) + "px" : "";
  }

  function renderPlayBar() {
    const bar = $("play-bar");
    const years = state.playYears;
    bar.hidden = LINE_TYPES.includes(state.loaded ? state.viewType : "lines") || years.length < 2;
    if (bar.hidden) return;
    const range = $("year-range");
    range.min = years[0];
    range.max = years[years.length - 1];
    range.value = state.year;
    $("year-range-value").textContent = state.year;
    const button = $("play-button");
    button.innerHTML = Dash.icon(state.playing ? "pause" : "play") + "<span>" + (state.playing ? "Pause" : "Play") + "</span>";
    button.setAttribute("aria-label", state.playing ? "Pause" : "Play through the years");
  }

  let playTimer = 0;

  // Steps through the years, one every PLAY_STEP, gliding from each to the next.
  function startPlay() {
    const years = state.playYears;
    if (years.length < 2) return;
    state.playing = true;
    state.userYear = true;
    if (state.year >= years[years.length - 1] || !years.includes(state.year)) {
      state.year = years[0];
      render({ duration: 400 });
    } else {
      renderPlayBar();
    }
    playTimer = setInterval(() => {
      const list = state.playYears;
      const i = list.indexOf(state.year);
      if (i < 0 || i >= list.length - 1) return stopPlay();
      state.year = list[i + 1];
      render({ duration: PLAY_STEP, linear: true });
      if (i + 1 >= list.length - 1) stopPlay();
    }, PLAY_STEP);
  }

  function stopPlay() {
    if (!state.playing && !playTimer) return;
    clearInterval(playTimer);
    playTimer = 0;
    state.playing = false;
    renderPlayBar();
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
    if (OWN_PAGE_VIEWS.includes(topic().view)) return showView(opts);
    if (topic().view === "map") return showMap(opts);
    const m = metric();
    const token = ++loadToken;
    stopPlay();
    // The numbers this view needs: the main statistic, the second one, and
    // population when bubbles are sized by it. Each is only downloaded once.
    const type = state.chartType;
    const second = secondFor(type, m.id);
    const needed = [m];
    if (second && second !== "then") needed.push(metricById[second]);
    if (type === "bubbles" && state.chart.size && metricById.population) needed.push(metricById.population);
    const metrics = needed.filter((x, i) => needed.findIndex((y) => y.id === x.id) === i);
    if (opts.topicChange) {
      // Only the sidebar changes now; the page swaps in one go when the numbers are here.
      updateSidebar();
      writeHash();
    } else {
      render(); // the tabs show your choice right away
    }

    // In the Regions view each statistic also needs its region numbers.
    const withRegions = state.group === "regions";
    const fadeGroup = $("fade-group");
    const slow = setTimeout(() => {
      if (token !== loadToken) return;
      fadeGroup.classList.add("is-loading");
      $("main").setAttribute("aria-busy", "true");
      showStatus(
        withRegions
          ? "Loading " + m.label.toLowerCase() + " for every country in the regions from " + sourceName(m) + "…"
          : "Loading " + m.label.toLowerCase() + " from " + sourceName(m) + "…",
      );
    }, 150);

    const results = await Promise.allSettled(
      metrics.map((x) =>
        withRegions ? Promise.all([Dash.loadMetric(x), Dash.loadRegions(x)]).then(([a, b]) => a.concat(b)) : Dash.loadMetric(x),
      ),
    );
    const rowsById = {};
    let error = null;
    let failed = m;
    results.forEach((result, i) => {
      rowsById[metrics[i].id] = result.status === "fulfilled" ? result.value : [];
      if (result.status === "rejected" && !error) {
        console.error(result.reason);
        error = result.reason;
        failed = metrics[i];
      }
    });
    const rows = rowsById[m.id];
    clearTimeout(slow);
    if (token !== loadToken) return; // you picked something else while we waited

    const apply = () => {
      state.rows = rows;
      state.rowsById = rowsById;
      state.viewMetricId = m.id;
      state.viewType = type;
      state.viewSecond = second;
      state.loaded = true;
      if (!state.userYear) state.year = null;
      fadeGroup.classList.remove("is-loading");
      $("main").removeAttribute("aria-busy");
      showStatus(
        error
          ? "Couldn't load " +
              failed.label.toLowerCase() +
              " from " +
              sourceName(failed) +
              ". Check your internet connection and reload the page. (" +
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
        if (!opts.keepFocus) $("main").focus({ preventScroll: true });
      });
    } else {
      apply();
    }
  }

  // The fertility decline map needs nothing from the internet: its numbers
  // come with the page (js/data/), so it just swaps onto the screen.
  function showMap(opts) {
    ++loadToken; // a chart still loading won't jump in on top
    stopPlay();
    showStatus("");
    if (opts.topicChange) {
      updateSidebar();
      Dash.motion.viewTransition(
        () => render({ instant: true }),
        opts.direction,
        () => $("main").focus({ preventScroll: true }),
      );
    } else render();
  }

  // ---------- Drawing ----------

  // Picked things: sidebar, tabs, title. Cheap, and shown immediately.
  // The line under the panel: where the numbers come from.
  const chartFoot = $("panel-foot").innerHTML;
  const MAP_FOOT =
    'Data from the <a href="https://population.un.org/wpp/" target="_blank" rel="noopener">UN World Population Prospects 2024</a>, ' +
    'via <a href="https://ourworldindata.org/grapher/children-per-woman-un" target="_blank" rel="noopener">Our World in Data</a>. ' +
    "Latest national figures from each country's statistics office (listed in js/config.js). " +
    "Country outlines from Natural Earth.";

  function renderChrome() {
    const t = topic();
    assignSlots();
    updateSidebar();
    renderMetricTabs();
    document.title = t.label + " · Statisticus";
    $("topic-title").textContent = titleOf(t);
    $("topic-subtitle").textContent = t.description;
    $("metric-description").textContent = metric().description;
    Dash.chartExport.sync(t); // the download button in the top right corner
    renderStory();
    // The map page swaps the metric tabs and charts for the map.
    const isMap = t.view === "map";
    $("map-view").hidden = !isMap;
    $("metric-controls").hidden = isMap;
    $("fade-group").hidden = isMap;
    $("panel-foot").innerHTML = isMap ? MAP_FOOT : t.foot || chartFoot;
    renderSinceButtons();
    markSegmented("since-buttons", state.since);
    markSegmented("line-shape", state.lineShape);
    markSegmented("line-width", state.lineWidth);
    markSegmented("chart-types", state.chartType);
    renderStatPickers();
  }

  function render(options) {
    const opts = options || {};
    if (OWN_PAGE_VIEWS.includes(topic().view)) return renderView();
    setViewShown(false);
    renderChrome();
    if (topic().view === "map") {
      Dash.fertilityMap.render();
      writeHash();
      return;
    }

    const m = viewMetric();
    const type = state.loaded ? state.viewType : "lines";
    const second = state.loaded ? state.viewSecond : null;
    const m2 = second && second !== "then" ? metricById[second] : null;
    const rowsB = m2 ? (state.rowsById[m2.id] || []).filter((r) => state.countries.includes(r.country)) : [];

    const selected = state.rows.filter((r) => state.countries.includes(r.country));

    // Year picker: every year that has data for at least one selected country.
    // Charts of two statistics need both numbers (or one from a year or two before).
    let years = Array.from(new Set(selected.map((r) => r.year))).sort((a, b) => b - a);
    if (m2 && type !== "split") {
      const valuesB = valuesOf(rowsB);
      years = years.filter((y) => state.countries.some((code) => Dash.compareNear(valuesB, code, y)));
    }
    // (Before the first numbers arrive, keep a year from the address.)
    if (state.loaded && (!state.year || !years.includes(state.year))) state.year = defaultYear(selected, years);
    renderYearSelect(years);
    state.playYears = years.filter((y) => y >= state.since).sort((a, b) => a - b);

    showChartType(type);
    let logPossible = true;
    if (type === "lines") {
      $("line-title").textContent = m.label + " over time";
      $("line-unit").textContent = m.unit;
      logPossible = drawLines("line-chart", m, state.rows, null, opts);
    } else if (type === "split") {
      $("line-title").textContent = m.label + " and " + lower(m2 ? m2.label : "") + " over time";
      $("line-unit").textContent = "Two charts with the years lined up. Hover one to see the same year in both.";
      $("split-label-1").textContent = m.label + " · " + m.unit;
      $("split-label-2").textContent = m2 ? m2.label + " · " + m2.unit : "";
      // Both charts show the same years, so a year sits at the same place in each.
      const rowsA = state.rows;
      const rowsOther = m2 ? state.rowsById[m2.id] || [] : [];
      const shared = sharedYears([selected, rowsB]);
      logPossible = drawLines("line-chart", m, rowsA, shared, opts, (year) => Dash.hoverLineChart("line-chart-2", year));
      if (m2) logPossible = drawLines("line-chart-2", m2, rowsOther, shared, opts, (year) => Dash.hoverLineChart("line-chart", year)) && logPossible;
    } else {
      drawCompare(type, m, second, m2, opts);
    }
    $("line-chart").setAttribute("aria-label", $("line-title").textContent);
    renderPlayBar();

    renderCountryBar();
    renderChartOptions(m, logPossible, type, m2);
    writeHash();

    const ranked = selected
      .filter((r) => r.year === state.year)
      .sort((a, b) => b.value - a.value)
      .map((r) => ({ code: r.country, name: countryName[r.country], value: r.value }));
    renderKpis(selected, ranked, m.format, opts);
  }

  // ---------- Topics with a page of their own (view: in js/config.js) ----------

  // Shows the topic's own page in place of the charts (or puts the charts back).
  function setViewShown(shown) {
    $("main").classList.toggle("is-custom", shown);
    $("custom-view").hidden = !shown;
    // Leaving the Spain slide show stops its video and animations.
    if (Dash.spain && topic().view !== "spain") Dash.spain.leave();
  }

  // Each page keeps its own box inside #custom-view, so going from one to
  // another and back keeps what you did there. Only the topic's box shows.
  function viewBox(name) {
    const container = $("custom-view");
    let box = container.querySelector(':scope > [data-view="' + name + '"]');
    if (!box) {
      box = document.createElement("div");
      box.className = "custom-view-page";
      box.dataset.view = name;
      container.append(box);
    }
    container.querySelectorAll(":scope > [data-view]").forEach((b) => (b.hidden = b !== box));
    return box;
  }

  function renderView() {
    const t = topic();
    updateSidebar();
    writeHash();
    document.title = t.label + " · Statisticus";
    $("topic-title").textContent = titleOf(t);
    $("topic-subtitle").textContent = t.description;
    setViewShown(true);
    Dash.chartExport.sync(t);
    if (t.view === "normal") Dash.normal.render(viewBox("normal"));
    if (t.view === "spain") Dash.spain.render(viewBox("spain"));
    if (t.view === "milestones") Dash.milestones.render(viewBox("milestones"));
    if (t.view === "immigration") Dash.immigration.render(viewBox("immigration"));
    if (t.view === "singularity") Dash.singularity.render(viewBox("singularity"), t.id, new URLSearchParams(location.hash.slice(1)).get("focus"));
    if (t.view === "worktime") Dash.worktime.render(viewBox("worktime"), t.id);
    if (t.view === "baumol") Dash.baumol.render(viewBox("baumol"), t.id);
    if (t.view === "oil") Dash.oil.render(viewBox("oil"), t.id);
    if (t.view === "bls") Dash.bls.render(viewBox("bls"), t.id);
    if (t.view === "tinder") Dash.tinder.render(viewBox("tinder"), t.id);
    if (t.view === "subcontinent") Dash.subcontinent.render(viewBox("subcontinent"), t.id);
    if (t.view === "us-health") Dash.usHealth.render(viewBox("us-health"), t.id);
    if (t.view === "shells") Dash.shells.render(viewBox("shells"), t.id);
    if (t.view === "new-economy") Dash.newEconomy.render(viewBox("new-economy"), t.id);
    if (t.view === "france-fertility") Dash.franceFertility.render(viewBox("france-fertility"), t.id);
    if (t.view === "demographics") Dash.demographics.render(viewBox("demographics"), t.id);
    if (t.view === "videos") Dash.videos.render(viewBox("videos"), t.id);
    if (t.view === "housing") Dash.housing.render(viewBox("housing"), t.id);
    if (t.view === "housing-parents") Dash.housingParents.render(viewBox("housing-parents"));
    if (t.view === "housing-immigration") Dash.housingImmigration.render(viewBox("housing-immigration"));
    if (t.view === "housing-appreciation") Dash.housingAppreciation.render(viewBox("housing-appreciation"), t.id);
    if (t.view === "intl-housing") Dash.intlHousing.render(viewBox("intl-housing"));
    if (t.view === "denmark") Dash.denmarkMaps.render(viewBox(t.id), t.id);
    if (t.view === "overview") Dash.overview.render(viewBox("overview-" + t.id), t.id, { go: selectTopic, href: (id) => hashFor(id) });
  }

  function showView(opts) {
    loadToken++; // forget any statistic still loading
    stopPlay();
    if (!opts.topicChange) return renderView();
    updateSidebar();
    Dash.motion.viewTransition(renderView, opts.direction, () => $("main").focus({ preventScroll: true }));
  }

  // "Fertility rate" -> "fertility rate", but "GDP per person" stays as it is.
  const lower = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

  // The first and last year with numbers (from "since" on) across some lists of rows.
  function sharedYears(lists) {
    const years = [];
    lists.forEach((rows) => rows.forEach((r) => r.year >= state.since && years.push(r.year)));
    return years.length ? { min: Math.min(...years), max: Math.max(...years) } : null;
  }

  /*
   * Draws one line chart: one line per selected country.
   * Every series has one point per year from the first year (Dash.FIRST_YEAR, or
   * the topic's own firstYear), with null where there's no number,
   * so the same point always means the same year and can glide to its new value.
   * Returns whether a log scale is possible (no zero or negative numbers).
   */
  function drawLines(canvasId, m, allRows, yearRange, opts, onHover) {
    const selected = allRows.filter((r) => state.countries.includes(r.country));
    const lastYear = allRows.reduce((max, r) => Math.max(max, r.year), firstYear());
    const allYears = [];
    for (let y = firstYear(); y <= Math.max(lastYear, yearRange ? yearRange.max : 0); y++) allYears.push(y);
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
    const view = yearRange
      ? { min: yearRange.min, max: yearRange.max }
      : shownYears.length
        ? { min: Math.min(...shownYears), max: Math.max(...shownYears) }
        : { min: state.since, max: lastYear > state.since ? lastYear : undefined };
    Object.assign(view, {
      focusYear: state.year,
      dots: state.chart.dots,
      labels: state.chart.labels,
      log: state.chart.log && logPossible,
      zero: state.chart.zero || Boolean(topic().zoomOut),
      roomy: Boolean(topic().zoomOut), // extra room above the highest line
      smooth: state.lineShape === "smooth",
      lineWidth: LINE_WIDTHS.find((o) => o.key === state.lineWidth).px,
      onHover,
      yWidth: yearRange ? 64 : undefined, // "Two charts": same axis width, so the years line up
    });
    const reference = state.chart.ref ? m.referenceLine : null;
    Dash.drawLineChart($(canvasId), series, m.format, reference, view, opts);
    return logPossible;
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
    // Every tile compares the focus year with the "Years from" year (or a
    // country's first year after it, when that year has no number).
    const base = state.since;
    const startValue = (code) => {
      const start = startOf(selected, code);
      return start && start.year < y ? start : null;
    };
    const deltaSinceStart = (code) => {
      const start = startValue(code);
      return start ? Dash.formatChange(start.value, valueAt(selected, code, y), format) : null;
    };
    const noteFor = (code) => {
      const start = startValue(code);
      return "since " + (start ? start.year : base);
    };

    if (ranked.length) {
      const top = ranked[0];
      const bottom = ranked[ranked.length - 1];
      tiles.push({ label: "Highest in " + y, num: top.value, fmt: value, code: top.code, delta: deltaSinceStart(top.code), deltaNote: noteFor(top.code) });
      tiles.push({ label: "Lowest in " + y, num: bottom.value, fmt: value, code: bottom.code, delta: deltaSinceStart(bottom.code), deltaNote: noteFor(bottom.code) });

      const avg = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
      const now = ranked.map((r) => r.value);
      const before = ranked.map((r) => (y > base ? valueAt(selected, r.code, base) : null));
      tiles.push({
        label: "Average in " + y,
        num: avg(now),
        fmt: value,
        meta: ranked.length + (ranked.length === 1 ? " country" : " countries"),
        delta: before.every((v) => v != null) ? Dash.formatChange(avg(before), avg(now), format) : null,
        deltaNote: "since " + base,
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
        const unit = format === "percent" ? " pts" : format === "per100" ? " per 100" : "%";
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

      // Rises are green and falls red (the colours come from --up and --down).
      const direction = tile.delta ? tile.delta.direction : tile.kind && tile.num > 0.05 ? "up" : tile.kind && tile.num < -0.05 ? "down" : null;
      valueEl.classList.toggle("is-up", Boolean(tile.kind) && direction === "up");
      valueEl.classList.toggle("is-down", Boolean(tile.kind) && direction === "down");

      const delta = el.querySelector(".kpi-delta");
      delta.classList.toggle("is-up", Boolean(tile.delta) && direction === "up");
      delta.classList.toggle("is-down", Boolean(tile.delta) && direction === "down");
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
    // Both statistics when the chart shows two.
    const second = state.viewSecond && state.viewSecond !== "then" ? state.viewSecond : null;
    const rows = state.rows
      .concat(second ? state.rowsById[second] || [] : [])
      .filter((r) => state.countries.includes(r.country))
      .sort((a, b) => a.metric.localeCompare(b.metric) || a.country.localeCompare(b.country) || a.year - b.year);
    const blob = new Blob([Dash.toCSV(rows)], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "statisticus-" + state.viewMetricId + (second ? "-" + second : "") + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // ---------- Download the chart as a picture (js/export.js) ----------

  // What the picture of the chart shows: title, subtitle, key, the chart
  // itself, and the source and notes for the footer.
  Dash.chartExportSpec = function () {
    const m = viewMetric();
    const type = state.viewType;
    const second = state.viewSecond;
    const m2 = second && second !== "then" ? metricById[second] : null;
    const shown = (id) => !$(id).hidden;

    // Title and subtitle: the chart card's own, without the "Hover…" hints.
    // A line chart also says which years it shows.
    const title = $("line-title").textContent;
    let subtitle = $("line-unit").textContent;
    if (type === "lines") {
      const years = state.rows.filter((r) => state.countries.includes(r.country) && r.year >= state.since).map((r) => r.year);
      if (years.length) subtitle += ", " + Math.min(...years) + "–" + Math.max(...years);
    }
    if (type === "split") subtitle = m.label + " (top) and " + lower(m2 ? m2.label : "") + " (bottom)";

    // A key with each country's colour, unless the names are on the chart already.
    const namesOnChart =
      (state.chart.labels && ["lines", "split", "bubbles", "trails"].includes(type)) || type === "ranks" || type === "dumbbell";
    const legend = namesOnChart
      ? []
      : state.countries.map((code) => ({ kind: LINE_TYPES.includes(type) ? "line" : "dot", color: colorOf(code), label: countryName[code] }));
    if (LINE_TYPES.includes(type) && state.chart.avg && state.countries.length > 1)
      legend.push({ kind: "line", dash: true, color: Dash.cssColor("--text-secondary"), label: "Average" });
    if (type === "dumbbell") {
      const ink = Dash.cssColor("--text-secondary");
      const keys = $("chart-legend").querySelectorAll(":scope > span > span");
      legend.push({ kind: "ring", color: ink, label: keys[0] ? keys[0].textContent : "" }, { kind: "dot", color: ink, label: keys[1] ? keys[1].textContent : "" });
    }

    const parts =
      type === "split"
        ? [
            { el: $("line-chart"), label: $("split-label-1").textContent },
            { el: $("line-chart-2"), label: $("split-label-2").textContent },
          ]
        : shown("box-compare")
          ? [{ el: $("compare-chart") }]
          : [{ el: $("line-chart") }];

    // Where the numbers come from: every statistic on the chart.
    const metrics = [m];
    if (m2 && m2 !== m) metrics.push(m2);
    if (type === "bubbles" && state.chart.size && !metrics.includes(metricById.population)) metrics.push(metricById.population);
    const fromBank = metrics.filter((x) => x.source === "worldbank");
    const fromUN = metrics.filter((x) => x.source === "unwpp");
    const source =
      [
        fromBank.length ? "World Bank, World Development Indicators (" + fromBank.map((x) => x.label + ": " + x.sourceId).join("; ") + ")" : "",
        fromUN.length ? "UN World Population Prospects 2024 (population by single year of age)" : "",
      ]
        .filter(Boolean)
        .join("; ") +
      (metrics.some((x) => x.latest) ? "; fertility from 2024 on from each country's statistics office, collected by @BirthGauge" : "");

    const notes = [];
    if (metrics.some((x) => x.latest)) notes.push("2026 counts only the first months of the year.");
    if (fromUN.length) notes.push("Working age is 18 to 64.");
    if (state.group === "regions")
      notes.push(
        "Regions are UN sub-regions" +
          (metrics.every((x) => x.source === "unwpp")
            ? ": all the people in their countries added up."
            : metrics.some((x) => x.regionTotal)
              ? "; totals add up their countries, other numbers are population-weighted averages."
              : ": population-weighted averages of their countries."),
      );
    const logRow = $("chart-options").querySelector('[data-key="log"]');
    if (logRow && !logRow.hidden && logRow.querySelector("input").checked) notes.push("Log scale.");
    if (["bubbles", "trails", "dumbbell", "ranks"].includes(type) && state.chart.others) notes.push("Grey: other countries.");
    if (type === "bubbles" && state.chart.size) notes.push("Bubble size: population.");

    return {
      title,
      subtitle,
      legend,
      parts,
      source,
      notes: notes.length ? [notes.join(" ")] : [],
      background: getComputedStyle($("line-card")).backgroundColor,
    };
  };

  // ---------- Start ----------

  readHash();
  if (topic().preset) {
    // Opened straight on a pre-made view: use its picks unless the address has its own.
    const params = new URLSearchParams(location.hash.slice(1));
    ownPicks = defaultPicks();
    if (!params.has("countries")) state.countries = presetCountries(topic());
    if (!params.has("since")) state.since = topic().preset.since || state.since;
  } else if (topic().sinceOptions && !new URLSearchParams(location.hash.slice(1)).has("since")) {
    // Opened straight on a topic with its own years (Dependency ratio): start on its year.
    state.since = topic().defaultSince || topic().sinceOptions[0];
  }
  buildSidebar();
  buildSegmentedRows();
  buildChartOptions();
  buildCountryBar();
  buildGroupButtons();
  $("chevron-icon").innerHTML = Dash.icon("chevron");
  $("download-csv").innerHTML = Dash.icon("download") + "<span>Download data (CSV)</span>";
  $("year-select").addEventListener("change", (e) => {
    stopPlay();
    state.year = Number(e.target.value);
    state.userYear = true;
    render();
  });
  buildCompareControls();
  $("download-csv").addEventListener("click", downloadCSV);
  // Redraw in the new colours when the page switches between light and dark
  // (the switch in the top right corner, or the computer's own setting).
  Dash.theme.onChange(() => render({ instant: true }));
  // Picking a year on the fertility decline map saves it in the page address.
  Dash.fertilityMap.onChange = writeHash;
  Dash.milestones.onChange = writeHash;
  Dash.immigration.onChange = writeHash;
  Dash.housingAppreciation.onChange = writeHash;
  Dash.housingTimes.onChange = writeHash;
  Dash.demographics.onChange = writeHash;
  // The Singularity overview's cards open their tab with the same slide as the tabs.
  Dash.goToTopic = selectTopic;
  // Follow the address when it changes under us: the Back and Forward
  // buttons (each page you open is a step in the browser's history), or
  // someone editing the address by hand or pasting a shared link.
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
    if (state.topicId !== beforeTopic) {
      // Another topic or tab: the same slide as clicking it, so going back
      // slides the opposite way of how you came.
      const direction = topicIndex[state.topicId] > topicIndex[beforeTopic] ? "forward" : "backward";
      load({ topicChange: true, direction });
    } else if (state.metricId !== beforeMetric && !OWN_PAGE_VIEWS.includes(topic().view)) {
      // Another statistic's tab in the same topic (e.g. GDP per person).
      const order = topic().metrics;
      const direction = order.indexOf(state.metricId) > order.indexOf(beforeMetric) ? "forward" : "backward";
      load({ topicChange: true, direction, keepFocus: true });
    } else load();
  });

  load();
})();
