/*
 * app.js — connects the sidebar, the pickers, the data and the charts.
 * The current choices are also saved in the page address (after the #),
 * so you can bookmark or share a view.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const SINCE_OPTIONS = [1990, 2000, 2010, 2015];
  // The search box above the topics appears once there are more topics than this.
  const SEARCH_FROM = 7;

  const countryName = Object.fromEntries(Dash.COUNTRIES.map((c) => [c.code, c.name]));
  const validCodes = new Set(Dash.COUNTRIES.map((c) => c.code));
  const metricById = Object.fromEntries(Dash.METRICS.map((m) => [m.id, m]));
  const topicById = Object.fromEntries(Dash.TOPICS.map((t) => [t.id, t]));
  const topicOfMetric = {};
  Dash.TOPICS.forEach((t) => t.metrics.forEach((id) => (topicOfMetric[id] = t.id)));

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    topicId: Dash.TOPICS[0].id,
    metricId: Dash.TOPICS[0].metrics[0],
    countries: Dash.DEFAULT_COUNTRIES.slice(),
    since: 2000,
    year: null, // null = pick the latest year with enough data
    slots: {}, // country code -> colour number (1-8); a country keeps its colour while selected
    rows: [],
    loading: false,
    sort: { key: "end", dir: "desc" },
  };

  const topic = () => topicById[state.topicId];
  const metric = () => metricById[state.metricId];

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
    if (SINCE_OPTIONS.includes(since)) state.since = since;
    const year = Number(params.get("year"));
    state.year = year > 0 ? year : null;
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
    if (state.year) hash += "&year=" + state.year;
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
    state.topicId = id;
    state.metricId = topicById[id].metrics[0];
    state.year = null;
    state.sort = { key: "end", dir: "desc" };
    state.fadeOnLoad = true;
    load();
    $("main").focus({ preventScroll: true });
  }

  function selectMetric(id) {
    if (id === state.metricId) return;
    state.metricId = id;
    state.year = null;
    load();
  }

  // ---------- Metric tabs, countries, years ----------

  function buildSinceButtons() {
    const box = $("since-buttons");
    SINCE_OPTIONS.forEach((year) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = year;
      button.setAttribute("aria-label", "Since " + year);
      button.addEventListener("click", () => {
        state.since = year;
        render();
      });
      box.appendChild(button);
    });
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

  function renderCountries() {
    const list = $("country-chips");
    list.innerHTML = "";
    state.countries.forEach((code) => {
      const li = document.createElement("li");
      li.className = "chip";
      li.appendChild(swatch(code));
      li.appendChild(document.createTextNode(countryName[code]));
      if (state.countries.length > 1) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "chip-remove";
        remove.setAttribute("aria-label", "Remove " + countryName[code]);
        remove.innerHTML = Dash.icon("close");
        remove.addEventListener("click", () => {
          const index = state.countries.indexOf(code);
          state.countries = state.countries.filter((c) => c !== code);
          render();
          // Keep keyboard focus nearby instead of losing it with the removed chip.
          const buttons = list.querySelectorAll(".chip-remove");
          const next = buttons[Math.min(index, buttons.length - 1)];
          (next || $("add-country-select")).focus();
        });
        li.appendChild(remove);
      }
      list.appendChild(li);
    });

    const select = $("add-country-select");
    const full = state.countries.length >= Dash.MAX_COUNTRIES;
    select.innerHTML = "";
    const first = document.createElement("option");
    first.value = "";
    first.textContent = full ? "Max " + Dash.MAX_COUNTRIES + " countries" : "Add country";
    select.appendChild(first);
    Dash.COUNTRIES.filter((c) => !state.countries.includes(c.code)).forEach((c) => {
      const option = document.createElement("option");
      option.value = c.code;
      option.textContent = c.name;
      select.appendChild(option);
    });
    select.disabled = full;
    $("add-country").classList.toggle("is-disabled", full);
  }

  function addCountry(code) {
    if (!code || state.countries.includes(code) || state.countries.length >= Dash.MAX_COUNTRIES) return;
    state.countries = state.countries.concat(code);
    render();
    $("add-country-select").focus();
  }

  // ---------- Status line ----------

  function showStatus(text, isError) {
    const el = $("status");
    el.textContent = text || "";
    el.classList.toggle("error", Boolean(isError));
  }

  // ---------- Loading ----------

  async function load() {
    const m = metric();
    state.rows = [];
    state.loading = true;
    $("main").setAttribute("aria-busy", "true");
    render();
    showStatus("Loading " + m.label.toLowerCase() + " from the World Bank…");
    try {
      const rows = await Dash.loadMetric(m);
      if (m.id !== state.metricId) return; // the user switched metric while we waited
      state.rows = rows;
      showStatus("");
    } catch (err) {
      if (m.id !== state.metricId) return;
      console.error(err);
      state.rows = [];
      showStatus(
        "Couldn't load " +
          m.label.toLowerCase() +
          " from the World Bank. Check your internet connection and reload the page. (" +
          err.message +
          ")",
        true
      );
    }
    state.loading = false;
    $("main").removeAttribute("aria-busy");
    render();
    if (state.fadeOnLoad) {
      state.fadeOnLoad = false;
      fadeIn($("fade-group"));
    }
  }

  // A short fade when a new topic appears. Only opacity if the computer asks for less motion.
  function fadeIn(el) {
    if (!el.animate) return;
    const frames = reduceMotion.matches
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ];
    el.animate(frames, { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }

  // ---------- Drawing ----------

  function render() {
    const t = topic();
    const m = metric();
    assignSlots();
    updateSidebar();
    renderMetricTabs();
    renderCountries();

    document.title = t.label + " · STAT Dashboard";
    $("topic-title").textContent = t.label;
    $("topic-subtitle").textContent = t.description;
    $("metric-description").textContent = m.description;
    $("line-title").textContent = m.label + " over time";
    $("line-unit").textContent = m.unit;
    $("rank-unit").textContent = m.unit;
    $("download-csv").innerHTML = Dash.icon("download") + "<span>Download CSV</span>";
    document.querySelectorAll("#since-buttons button").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.textContent) === state.since));
    });

    const selected = state.rows.filter((r) => state.countries.includes(r.country));
    const inRange = selected.filter((r) => r.year >= state.since);

    // Line chart: one series per selected country, in the order they were picked.
    const series = state.countries.map((code) => ({
      code,
      name: countryName[code],
      color: colorOf(code),
      points: inRange.filter((r) => r.country === code).sort((a, b) => a.year - b.year),
    }));
    Dash.drawLineChart($("line-chart"), series, m.format, m.referenceLine);
    renderLegend(series);

    // Year picker: every year that has data for at least one selected country.
    const years = Array.from(new Set(selected.map((r) => r.year))).sort((a, b) => b - a);
    if (!state.year || !years.includes(state.year)) state.year = defaultYear(selected, years);
    renderYearSelect(years);
    writeHash();

    const ranked = selected
      .filter((r) => r.year === state.year)
      .sort((a, b) => b.value - a.value)
      .map((r) => ({ code: r.country, name: countryName[r.country], value: r.value }));
    $("rank-title").textContent = state.year ? "Ranking in " + state.year : "Ranking";
    renderRanking(ranked, m.format);

    const missing = state.countries.filter((c) => !ranked.some((r) => r.code === c)).map((c) => countryName[c]);
    $("rank-missing").textContent =
      state.rows.length && missing.length ? "No data for " + state.year + ": " + missing.join(", ") + "." : "";

    renderKpis(selected, ranked, m.format);
    renderTable(selected, m.format);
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
      option.textContent = state.loading ? "Loading…" : "No years";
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

  function renderLegend(series) {
    const ul = $("line-legend");
    ul.innerHTML = "";
    series.forEach((s) => {
      const li = document.createElement("li");
      li.appendChild(swatch(s.code));
      li.appendChild(document.createTextNode(s.name + (state.rows.length && !s.points.length ? " (no data)" : "")));
      ul.appendChild(li);
    });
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

  function renderKpis(selected, ranked, format) {
    const y = state.year;
    const tiles = [];
    const deltaVsLastYear = (code) =>
      Dash.formatChange(valueAt(selected, code, y - 1), valueAt(selected, code, y), format);

    if (ranked.length) {
      const top = ranked[0];
      const bottom = ranked[ranked.length - 1];
      tiles.push({ label: "Highest in " + y, value: top.value, code: top.code, delta: deltaVsLastYear(top.code), deltaNote: "vs " + (y - 1) });
      tiles.push({
        label: "Lowest in " + y,
        value: bottom.value,
        code: bottom.code,
        delta: deltaVsLastYear(bottom.code),
        deltaNote: "vs " + (y - 1),
      });

      const avg = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
      const now = ranked.map((r) => r.value);
      const before = ranked.map((r) => valueAt(selected, r.code, y - 1));
      const bothYears = before.every((v) => v != null);
      tiles.push({
        label: "Average in " + y,
        value: avg(now),
        meta: ranked.length + (ranked.length === 1 ? " country" : " countries"),
        delta: bothYears ? Dash.formatChange(avg(before), avg(now), format) : null,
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
        tiles.push({
          label: "Biggest change since " + best.start.year,
          text: (best.change.direction === "down" ? "−" : best.change.direction === "up" ? "+" : "") + best.change.text,
          code: best.code,
          deltaText:
            Dash.formatValue(best.start.value, format) + " in " + best.start.year + " → " + Dash.formatValue(valueAt(selected, best.code, y), format),
        });
      } else {
        tiles.push({ label: "Biggest change", text: "–", meta: "Not enough years" });
      }
    } else {
      const empty = state.loading ? "Loading…" : "No data";
      ["Highest", "Lowest", "Average", "Biggest change"].forEach((label) => tiles.push({ label, text: "–", meta: empty }));
    }

    const box = $("kpis");
    box.innerHTML = "";
    tiles.forEach((tile) => {
      const el = document.createElement("div");
      el.className = "kpi";
      const label = document.createElement("p");
      label.className = "kpi-label";
      label.textContent = tile.label;
      const value = document.createElement("p");
      value.className = "kpi-value";
      value.textContent = tile.text != null ? tile.text : Dash.formatValue(tile.value, format);
      if (tile.value != null) value.title = Dash.formatValue(tile.value, format, "long");
      const meta = document.createElement("p");
      meta.className = "kpi-meta";
      if (tile.code) {
        meta.appendChild(swatch(tile.code));
        meta.appendChild(document.createTextNode(countryName[tile.code]));
      } else {
        meta.textContent = tile.meta || "";
      }
      el.append(label, value, meta);

      if (tile.delta || tile.deltaText) {
        const delta = document.createElement("p");
        delta.className = "kpi-delta";
        if (tile.delta) {
          const d = tile.delta;
          const word = d.direction === "up" ? "Up " : d.direction === "down" ? "Down " : "Unchanged ";
          delta.innerHTML =
            Dash.icon(d.direction === "up" ? "arrowUp" : d.direction === "down" ? "arrowDown" : "flat") +
            '<span class="visually-hidden"></span><span class="delta-amount"></span> <span class="delta-note"></span>';
          delta.querySelector(".visually-hidden").textContent = word;
          delta.querySelector(".delta-amount").textContent = d.text;
          delta.querySelector(".delta-note").textContent = tile.deltaNote;
        } else {
          delta.textContent = tile.deltaText;
        }
        el.appendChild(delta);
      }
      box.appendChild(el);
    });
  }

  // ----- Ranking list (HTML bars, so they can glide when the year changes) -----

  const rankRows = {};

  function renderRanking(ranked, format) {
    const list = $("rank-list");
    const values = ranked.map((r) => r.value);
    const lo = Math.min(0, ...values);
    const hi = Math.max(0, ...values);
    const span = hi - lo || 1;

    // Remove rows for countries that are no longer in the list.
    Object.keys(rankRows).forEach((code) => {
      if (!ranked.some((r) => r.code === code)) {
        rankRows[code].remove();
        delete rankRows[code];
      }
    });

    ranked.forEach((r) => {
      let li = rankRows[r.code];
      if (!li) {
        li = document.createElement("li");
        li.className = "rank-row";
        li.innerHTML =
          '<div class="rank-top"><span class="rank-name"></span><span class="rank-value"></span></div>' +
          '<div class="rank-track" aria-hidden="true"><span class="rank-zero"></span><span class="rank-bar"></span></div>';
        rankRows[r.code] = li;
      }
      const name = li.querySelector(".rank-name");
      name.innerHTML = "";
      name.append(swatch(r.code), document.createTextNode(r.name));
      li.querySelector(".rank-value").textContent = Dash.formatValue(r.value, format, "long");
      const bar = li.querySelector(".rank-bar");
      bar.style.left = ((Math.min(r.value, 0) - lo) / span) * 100 + "%";
      bar.style.width = (Math.abs(r.value) / span) * 100 + "%";
      bar.style.background = colorVar(r.code);
      const zero = li.querySelector(".rank-zero");
      zero.hidden = lo === 0;
      zero.style.left = (-lo / span) * 100 + "%";
      list.appendChild(li); // appending an existing row moves it into ranked order
    });

    list.classList.toggle("is-empty", !ranked.length);
    list.dataset.empty = state.loading ? "Loading…" : "No data for this year.";
  }

  // ----- Table -----

  const COLUMNS = [
    { key: "name", label: "Country", sortable: true },
    { key: "start", label: "", numeric: true, sortable: true },
    { key: "end", label: "", numeric: true, sortable: true },
    { key: "change", label: "Change", numeric: true, sortable: true },
    { key: "trend", label: "Trend", sortable: false },
  ];

  function renderTable(selected, format) {
    const y = state.year;
    const rows = state.countries.map((code) => {
      const start = startOf(selected, code);
      const end = valueAt(selected, code, y);
      const change = start && start.year < y ? Dash.formatChange(start.value, end, format) : null;
      return {
        code,
        name: countryName[code],
        start,
        end,
        change,
        points: selected.filter((r) => r.country === code && r.year >= state.since && r.year <= (y || Infinity)).sort((a, b) => a.year - b.year),
      };
    });

    // Sort
    const { key, dir } = state.sort;
    const sign = dir === "asc" ? 1 : -1;
    const sortValue = (r) =>
      key === "name" ? r.name : key === "start" ? (r.start ? r.start.value : null) : key === "end" ? r.end : r.change ? r.change.amount : null;
    rows.sort((a, b) => {
      const va = sortValue(a);
      const vb = sortValue(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1; // missing numbers always go last
      if (vb == null) return -1;
      return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * sign;
    });

    // Header
    COLUMNS[1].label = "Since " + state.since;
    COLUMNS[2].label = y ? String(y) : "Latest";
    const head = $("table-head");
    head.innerHTML = "";
    const tr = document.createElement("tr");
    COLUMNS.forEach((col) => {
      const th = document.createElement("th");
      th.scope = "col";
      if (col.numeric) th.className = "num";
      if (col.sortable) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sort-button";
        button.innerHTML = "<span></span>" + Dash.icon(key === col.key ? (dir === "asc" ? "arrowUp" : "arrowDown") : "sort");
        button.querySelector("span").textContent = col.label;
        button.addEventListener("click", () => {
          if (state.sort.key === col.key) state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
          else state.sort = { key: col.key, dir: col.key === "name" ? "asc" : "desc" };
          render();
          head.querySelector('[data-key="' + col.key + '"] button').focus();
        });
        th.dataset.key = col.key;
        th.setAttribute("aria-sort", key === col.key ? (dir === "asc" ? "ascending" : "descending") : "none");
        th.appendChild(button);
      } else {
        th.textContent = col.label;
      }
      tr.appendChild(th);
    });
    head.appendChild(tr);

    // Body
    const body = $("table-body");
    body.innerHTML = "";
    rows.forEach((r) => {
      const row = document.createElement("tr");
      const name = document.createElement("th");
      name.scope = "row";
      name.append(swatch(r.code), document.createTextNode(r.name));
      row.appendChild(name);

      const startCell = cell(r.start ? Dash.formatValue(r.start.value, format, "long") : "No data", "num");
      if (r.start && r.start.year !== state.since) {
        const note = document.createElement("span");
        note.className = "cell-note";
        note.textContent = " (" + r.start.year + ")";
        startCell.appendChild(note);
      }
      row.appendChild(startCell);
      row.appendChild(cell(Dash.formatValue(r.end, format, "long"), "num"));

      const changeCell = cell("", "num change");
      if (r.change) {
        const c = r.change;
        changeCell.innerHTML =
          '<span class="pill ' + c.direction + '">' + Dash.icon(c.direction === "up" ? "arrowUp" : c.direction === "down" ? "arrowDown" : "flat") + "<span></span></span>";
        changeCell.querySelector(".pill > span").textContent = (c.direction === "down" ? "−" : c.direction === "up" ? "+" : "") + c.text;
      } else {
        changeCell.textContent = "–";
      }
      row.appendChild(changeCell);

      const trend = cell("", "trend");
      trend.innerHTML = sparkline(r.points, colorVar(r.code));
      row.appendChild(trend);
      body.appendChild(row);
    });

    $("table-sub").textContent = y
      ? "Change from " + state.since + " (or the first year with data) to " + y + ". Click a column name to sort."
      : "";
  }

  function cell(text, className) {
    const td = document.createElement("td");
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  // A tiny line chart for one country, drawn as SVG.
  function sparkline(points, color) {
    if (points.length < 2) return '<span class="cell-note">–</span>';
    const w = 96;
    const h = 28;
    const pad = 3;
    const xs = points.map((p) => p.year);
    const ys = points.map((p) => p.value);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const sx = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (w - pad * 2);
    const sy = (v) => h - pad - ((v - y0) / (y1 - y0 || 1)) * (h - pad * 2);
    const d = points.map((p, i) => (i ? "L" : "M") + sx(p.year).toFixed(1) + " " + sy(p.value).toFixed(1)).join(" ");
    const last = points[points.length - 1];
    return (
      '<svg class="sparkline" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false">' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + sx(last.year).toFixed(1) + '" cy="' + sy(last.value).toFixed(1) + '" r="2.5" fill="' + color + '"/>' +
      "</svg>"
    );
  }

  function downloadCSV() {
    const rows = state.rows
      .filter((r) => state.countries.includes(r.country))
      .sort((a, b) => a.country.localeCompare(b.country) || a.year - b.year);
    const blob = new Blob([Dash.toCSV(rows)], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "stat-dashboard-" + state.metricId + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // ---------- Start ----------

  readHash();
  buildSidebar();
  buildSinceButtons();
  $("add-icon").innerHTML = Dash.icon("plus");
  $("chevron-icon").innerHTML = Dash.icon("chevron");
  $("add-country-select").addEventListener("change", (e) => addCountry(e.target.value));
  $("year-select").addEventListener("change", (e) => {
    state.year = Number(e.target.value);
    render();
  });
  $("download-csv").addEventListener("click", downloadCSV);
  // Redraw when the computer switches between light and dark mode.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
  // If someone edits the address by hand (or pastes a shared link), follow it.
  window.addEventListener("hashchange", () => {
    const before = state.metricId;
    readHash();
    if (state.metricId !== before) load();
    else render();
  });

  load();
})();
