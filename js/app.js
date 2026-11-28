/*
 * app.js — connects the pickers to the data and the charts.
 * The current choices are also saved in the page address (after the #),
 * so you can bookmark or share a view.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const SINCE_OPTIONS = [1990, 2000, 2010, 2015];
  const countryName = Object.fromEntries(Dash.COUNTRIES.map((c) => [c.code, c.name]));
  const validCodes = new Set(Dash.COUNTRIES.map((c) => c.code));

  const state = {
    metricId: Dash.METRICS[0].id,
    countries: Dash.DEFAULT_COUNTRIES.slice(),
    since: 2000,
    year: null, // null = pick the latest year with enough data
    slots: {}, // country code -> colour number (1-8); a country keeps its colour while selected
    rows: [],
  };

  // ---------- Address bar (#metric=...&countries=...) ----------

  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const metric = params.get("metric");
    if (metric && Dash.METRICS.some((m) => m.id === metric)) state.metricId = metric;
    const countries = (params.get("countries") || "")
      .split(",")
      .filter((c) => validCodes.has(c))
      .slice(0, Dash.MAX_COUNTRIES);
    if (countries.length) state.countries = countries;
    const since = Number(params.get("since"));
    if (SINCE_OPTIONS.includes(since)) state.since = since;
    const year = Number(params.get("year"));
    state.year = year > 0 ? year : null;
  }

  function writeHash() {
    const params = new URLSearchParams();
    params.set("metric", state.metricId);
    params.set("countries", state.countries.join(","));
    params.set("since", state.since);
    if (state.year) params.set("year", state.year);
    history.replaceState(null, "", "#" + params.toString());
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

  // ---------- Building the pickers ----------

  function buildMetricSelect() {
    const select = $("metric-select");
    select.innerHTML = "";
    Dash.METRICS.forEach((m) => {
      const option = document.createElement("option");
      option.value = m.id;
      option.textContent = m.label;
      select.appendChild(option);
    });
    select.value = state.metricId;
    select.addEventListener("change", () => {
      state.metricId = select.value;
      state.year = null;
      load();
    });
  }

  function buildSinceButtons() {
    const box = $("since-buttons");
    SINCE_OPTIONS.forEach((year) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = year;
      button.addEventListener("click", () => {
        state.since = year;
        render();
      });
      box.appendChild(button);
    });
  }

  function buildCountryChips() {
    const box = $("country-chips");
    Dash.COUNTRIES.forEach((c) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.dataset.code = c.code;
      button.innerHTML = '<span class="swatch" aria-hidden="true"></span>';
      button.appendChild(document.createTextNode(c.name));
      button.addEventListener("click", () => toggleCountry(c.code));
      box.appendChild(button);
    });
  }

  function toggleCountry(code) {
    if (state.countries.includes(code)) {
      if (state.countries.length === 1) return; // keep at least one
      state.countries = state.countries.filter((c) => c !== code);
    } else if (state.countries.length < Dash.MAX_COUNTRIES) {
      state.countries = state.countries.concat(code);
    }
    render();
  }

  function updatePickers() {
    $("metric-select").value = state.metricId;
    document.querySelectorAll("#since-buttons button").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.textContent) === state.since));
    });
    const full = state.countries.length >= Dash.MAX_COUNTRIES;
    document.querySelectorAll("#country-chips .chip").forEach((chip) => {
      const on = state.countries.includes(chip.dataset.code);
      chip.setAttribute("aria-pressed", String(on));
      chip.disabled = !on && full;
      chip.querySelector(".swatch").style.background = on ? colorVar(chip.dataset.code) : "transparent";
    });
    $("country-count").textContent =
      "(" + state.countries.length + " of max " + Dash.MAX_COUNTRIES + " selected)";
  }

  // ---------- Status line ----------

  function showStatus(text, isError) {
    const el = $("status");
    el.hidden = !text;
    el.textContent = text || "";
    el.classList.toggle("error", Boolean(isError));
  }

  // ---------- Loading and drawing ----------

  const metric = () => Dash.METRICS.find((m) => m.id === state.metricId);

  async function load() {
    const m = metric();
    showStatus("Loading " + m.label + " from the World Bank…");
    try {
      const rows = await Dash.loadMetric(m);
      if (m.id !== state.metricId) return; // the user switched metric while we waited
      state.rows = rows;
      showStatus("");
      render();
    } catch (err) {
      console.error(err);
      state.rows = [];
      render();
      showStatus(
        "Couldn't load " + m.label + " from the World Bank. Check your internet connection and reload the page. (" +
          err.message +
          ")",
        true
      );
    }
  }

  function render() {
    const m = metric();
    assignSlots();
    updatePickers();
    writeHash();

    $("metric-description").textContent = m.description;
    $("line-title").textContent = m.label + " over time";
    $("line-unit").textContent = m.unit;
    $("bar-unit").textContent = m.unit;

    const selected = state.rows.filter((r) => state.countries.includes(r.country));

    // Line chart: one series per selected country, in the order they were picked.
    const series = state.countries.map((code) => ({
      code,
      name: countryName[code],
      color: colorOf(code),
      points: selected
        .filter((r) => r.country === code && r.year >= state.since)
        .sort((a, b) => a.year - b.year),
    }));
    Dash.drawLineChart($("line-chart"), series, m.format);
    renderLegend(series);

    // Year picker: every year that has data for at least one selected country.
    const years = Array.from(new Set(selected.map((r) => r.year))).sort((a, b) => b - a);
    if (!state.year || !years.includes(state.year)) state.year = defaultYear(selected, years);
    const yearSelect = $("year-select");
    yearSelect.innerHTML = "";
    years.forEach((y) => {
      const option = document.createElement("option");
      option.value = y;
      option.textContent = y;
      yearSelect.appendChild(option);
    });
    if (state.year) yearSelect.value = state.year;
    writeHash();

    // Bar chart: the selected countries for that year, highest first.
    const ranked = selected
      .filter((r) => r.year === state.year)
      .sort((a, b) => b.value - a.value)
      .map((r) => ({ code: r.country, name: countryName[r.country], color: colorOf(r.country), value: r.value }));
    $("bar-title").textContent = state.year ? "Ranking in " + state.year : "Ranking";
    Dash.drawBarChart($("bar-chart"), ranked, m.format);

    const missing = state.countries.filter((c) => !ranked.some((r) => r.code === c)).map((c) => countryName[c]);
    $("bar-missing").textContent =
      state.rows.length && missing.length ? "No data for " + state.year + ": " + missing.join(", ") + "." : "";

    renderTable(ranked, m.format);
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

  function renderLegend(series) {
    const ul = $("line-legend");
    ul.innerHTML = "";
    series.forEach((s) => {
      const li = document.createElement("li");
      li.innerHTML = '<span class="swatch" aria-hidden="true"></span>';
      li.querySelector(".swatch").style.background = colorVar(s.code);
      li.appendChild(document.createTextNode(s.name + (s.points.length ? "" : " (no data)")));
      ul.appendChild(li);
    });
  }

  function renderTable(ranked, format) {
    const tbody = $("rank-table");
    tbody.innerHTML = "";
    ranked.forEach((r, i) => {
      const tr = document.createElement("tr");
      [String(i + 1), r.name, Dash.formatValue(r.value, format, "long")].forEach((text, col) => {
        const td = document.createElement("td");
        td.textContent = text;
        if (col === 2) td.className = "num";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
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
  buildMetricSelect();
  buildSinceButtons();
  buildCountryChips();
  $("year-select").addEventListener("change", (e) => {
    state.year = Number(e.target.value);
    render();
  });
  $("download-csv").addEventListener("click", downloadCSV);
  // Redraw when the computer switches between light and dark mode.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);

  render();
  load();
})();
