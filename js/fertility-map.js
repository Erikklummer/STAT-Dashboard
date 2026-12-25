/*
 * fertility-map.js — the "Fertility decline map" page.
 *
 * A world map where each country is coloured by how much its fertility rate
 * (births per woman) fell over ten years. Pick a starting year and the map
 * shows the fall from that year to ten years later (2010 shows 2010 → 2020).
 * Hover a country (or tap it on a touch screen) to see its numbers; click it to see
 * which countries have lower fertility (on a touch screen the tapped box stays).
 *
 * The "Above replacement level" button switches the map to show which
 * countries have 2.1 or more births per woman in the picked year (in "Latest":
 * their newest number), the level a population needs to replace itself.
 *
 * The numbers (js/data/fertility-un.js) and country outlines
 * (js/data/world-shapes.js) are stored with the dashboard, because the UN's
 * numbers go back to 1950 and the World Bank's only to 1960. To refresh
 * them, see tools/build-fertility-map.js.
 *
 * js/app.js shows this page for topics with view: "map" (see js/config.js).
 */
window.Dash = window.Dash || {};

(function () {
  const $ = (id) => document.getElementById(id);
  const SVG = "http://www.w3.org/2000/svg";

  /*
   * The starting years, in the groups they're shown in. Each shows the fall
   * over the ten years after it; when the numbers stop sooner (they end in
   * 2023), it shows the fall up to the last year there is.
   * "Latest" shows the fall from 2015 to each country's newest number: the
   * figure from its own statistics office where we have one
   * (Dash.LATEST_NATIONAL_FERTILITY in js/config.js), otherwise the UN's
   * last year.
   */
  const LATEST = "latest";
  const LATEST_FROM = 2015;
  const YEAR_GROUPS = [[LATEST], [2020, 2010, 2000, 1990], [1980, 1970, 1950]];
  const YEARS = YEAR_GROUPS.flat();
  const DEFAULT_YEAR = LATEST;
  const SPAN = 10;
  const isLatest = () => state.year === LATEST;
  const startOf = (year) => (year === LATEST ? LATEST_FROM : year);

  /*
   * The colour steps. Fixed for every year, so a colour means the same fall
   * whichever year you pick. `to` is the top of each step (a fall of up to
   * `to` percent); the colours are --map-1 … --map-5 in css/themes.css.
   */
  const STEPS = [
    { to: 5, label: "0–5%" },
    { to: 10, label: "5–10%" },
    { to: 20, label: "10–20%" },
    { to: 30, label: "20–30%" },
    { to: Infinity, label: "30% or more" },
  ];
  /*
   * Countries with fewer people than Luxembourg (Erik, Dec 2026) are left out:
   * drawn and counted as "No data" on the map, nothing when you point at them,
   * and not in any list or comparison. See js/data/population.js.
   */
  const isSmall = (code) => Boolean(Dash.isSmallCountry && Dash.isSmallCountry(code));
  const LEGEND = [
    { bin: "none", label: "No fall, or a rise", note: "Fertility stayed the same or went up" },
    ...STEPS.map((s, i) => ({ bin: String(i + 1), label: s.label, note: "Fertility fell by " + s.label })),
    { bin: "nodata", label: "No data", note: "No UN numbers for this place" },
  ];
  const fill = (bin) => (bin === "nodata" ? "url(#map-hatch)" : "var(--map-" + bin + ")");

  /*
   * Replacement level: about 2.1 births per woman keeps a population the same
   * size from one generation to the next (without people moving in or out).
   * The colours are --map-above and --map-below in css/style.css.
   */
  const REPLACEMENT = 2.1;
  const ABOVE_LEGEND = [
    { bin: "above", label: "2.1 or more births", note: "At or above replacement level" },
    { bin: "below", label: "Fewer than 2.1", note: "Below replacement level" },
    { bin: "nodata", label: "No data", note: "No numbers for this place" },
  ];

  const data = () => Dash.FERTILITY_UN;
  const shapes = () => Dash.WORLD_SHAPES;
  const births = (v) => v.toFixed(2);
  const percent = (v) => Math.abs(v).toFixed(1) + "%";

  const state = {
    year: DEFAULT_YEAR,
    rows: {}, // code -> { code, name, start, end, change, bin }
    hover: null, // the country under the pointer
    pinned: null, // the country you clicked (its numbers stay on screen)
    pinAt: null, // where the pinned box sits: { x, y } inside the map
    keepBox: false, // the pinned country's box stays on screen (touch screens only)
    rank: "fall", // the list under the map: "fall" (biggest falls) or "lowest" (lowest fertility)
    above: false, // showing which countries are above replacement level
    lastAt: null, // where the pointer last was over the map
    built: false,
  };

  // The end year for a starting year: ten years later, or the last year with numbers.
  // (For "Latest" the end year differs by country; this gives the UN's last year.)
  const endOf = (year) => (year === LATEST ? data().last : Math.min(year + SPAN, data().last));

  // The newest number from the country's own statistics, when we have one.
  const national = (code) => (Dash.LATEST_NATIONAL_FERTILITY || {})[code] || null;
  // National figures are often given with one decimal (1.2): show them as given.
  const nationalText = (n) => (Number.isInteger(Math.round(n.value * 100) / 10) ? n.value.toFixed(1) : births(n.value));

  function valueAt(code, year) {
    const c = data().countries[code];
    if (!c) return null;
    const v = c[1][year - data().first];
    return v == null ? null : v;
  }

  // Works out every country's fall for the picked years, and its colour step.
  function compute() {
    const start = startOf(state.year);
    const rows = {};
    const codes = new Set(Object.keys(shapes().shapes).concat(Object.keys(data().countries)));
    codes.forEach((code) => {
      let end = endOf(state.year);
      const a = valueAt(code, start);
      let b = valueAt(code, end);
      const n = isLatest() ? national(code) : null;
      if (n) {
        b = n.value;
        end = n.year;
      }
      const name = data().countries[code] ? data().countries[code][0] : shapes().names[code] || code;
      const base = { code, name, start: a, end: b, startYear: start, endYear: end, fromNational: Boolean(n), small: isSmall(code) };
      // The number for the replacement view: the picked year itself, or in
      // "Latest" the newest number (rounded as shown, so 2.10 counts as 2.1).
      const level = isLatest() ? b : a;
      base.level = level;
      base.levelYear = isLatest() ? end : start;
      base.aboveBin = level == null ? "nodata" : Math.round(level * 100) / 100 >= REPLACEMENT ? "above" : "below";
      if (a == null || b == null || a === 0) {
        rows[code] = Object.assign(base, { change: null, bin: "nodata" });
        return;
      }
      // A fall is a positive number here: 2.0 -> 1.5 births is a 25% fall.
      const fall = ((a - b) / a) * 100;
      const rounded = Math.round(fall * 10) / 10;
      let bin = "none";
      if (rounded > 0) bin = String(STEPS.findIndex((s) => rounded <= s.to) + 1);
      rows[code] = Object.assign(base, { change: fall, bin });
    });
    state.rows = rows;
  }

  // ---------- Building the page (once) ----------

  function build() {
    if (state.built) return;
    state.built = true;

    // Year buttons, in their groups.
    // One row of buttons (so the highlight can slide between them), with a
    // thin line between the groups.
    const years = $("map-years");
    YEAR_GROUPS.forEach((group, i) => {
      if (i > 0) {
        const line = document.createElement("span");
        line.className = "map-years-divider";
        line.setAttribute("aria-hidden", "true");
        years.appendChild(line);
      }
      group.forEach((year) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.year = year;
        b.textContent = year === LATEST ? "Latest" : year;
        b.title =
          year === LATEST
            ? "The fall from " + LATEST_FROM + " to each country's newest number"
            : "The fall from " + year + " to " + endOf(year);
        b.addEventListener("click", () => setYear(year, true));
        years.appendChild(b);
      });
    });

    // The map: one shape per country.
    const s = shapes();
    const svg = document.createElementNS(SVG, "svg");
    svg.id = "map-svg";
    // A little sea around the land.
    const view = [-10, -8, s.width + 20, s.height + 18];
    svg.setAttribute("viewBox", view.join(" "));
    svg.setAttribute("class", "map-svg");
    svg.setAttribute("role", "img");
    svg.innerHTML =
      '<defs><pattern id="map-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="5" height="5" style="fill: var(--map-nodata-bg)"/>' +
      '<line x1="0" y1="0" x2="0" y2="5" style="stroke: var(--map-nodata); stroke-width: 1.6"/></pattern></defs>' +
      Dash.mapSea(view, Object.values(s.shapes).join(""));
    const countries = document.createElementNS(SVG, "g");
    countries.setAttribute("class", "map-countries");
    Object.keys(s.shapes).forEach((code) => {
      const p = document.createElementNS(SVG, "path");
      p.setAttribute("d", s.shapes[code]);
      p.dataset.code = code;
      countries.appendChild(p);
    });
    const hover = document.createElementNS(SVG, "path");
    hover.setAttribute("class", "map-outline map-hover");
    const pin = document.createElementNS(SVG, "path");
    pin.setAttribute("class", "map-outline map-pin");
    svg.append(countries, pin, hover);
    $("map-box").prepend(svg);

    svg.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return; // on touch screens a tap picks the country instead
      const code = codeAt(e.target);
      state.hover = code;
      state.lastAt = pointIn(e);
      if (code) showTip(code, state.lastAt);
      else restoreTip();
      drawOutlines();
    });
    svg.addEventListener("pointerleave", () => {
      state.hover = null;
      restoreTip();
      drawOutlines();
    });
    svg.addEventListener("click", (e) => {
      const code = codeAt(e.target);
      if (code && code !== state.pinned) pinCountry(code, pointIn(e), e.pointerType === "touch");
      else unpin();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.pinned && !$("map-view").hidden) unpin();
    });
    $("map-tip-close").innerHTML = Dash.icon("close");
    $("map-tip-close").addEventListener("click", unpin);

    // The legend: hover a step to see only the countries in it.
    const legend = $("map-legend");
    LEGEND.forEach((item) => {
      const li = document.createElement("li");
      li.className = "map-legend-item";
      li.dataset.bin = item.bin;
      li.title = item.note;
      li.innerHTML = '<span class="map-key" aria-hidden="true"></span><span class="map-legend-label"></span><span class="map-legend-count"></span>';
      li.querySelector(".map-key").style.background = item.bin === "nodata" ? "" : fill(item.bin);
      li.querySelector(".map-legend-label").textContent = item.label;
      li.addEventListener("pointerenter", () => svg.setAttribute("data-only", item.bin));
      li.addEventListener("pointerleave", () => svg.removeAttribute("data-only"));
      legend.appendChild(li);
    });
    ABOVE_LEGEND.forEach((item) => {
      const li = document.createElement("li");
      li.className = "map-legend-item is-above-mode";
      li.dataset.bin = item.bin;
      li.title = item.note;
      li.innerHTML = '<span class="map-key" aria-hidden="true"></span><span class="map-legend-label"></span><span class="map-legend-count"></span>';
      li.querySelector(".map-key").style.background = item.bin === "nodata" ? "" : fill(item.bin);
      li.querySelector(".map-legend-label").textContent = item.label;
      li.addEventListener("pointerenter", () => svg.setAttribute("data-only", item.bin));
      li.addEventListener("pointerleave", () => svg.removeAttribute("data-only"));
      legend.appendChild(li);
    });

    $("map-above").addEventListener("click", () => setAbove(!state.above, true));
    document.querySelectorAll("#map-rank-mode button").forEach((b) =>
      b.addEventListener("click", () => setRank(b.dataset.rank, true))
    );
  }

  const codeAt = (el) => {
    const code = (el && el.dataset && el.dataset.code) || null;
    return code && !isSmall(code) ? code : null; // the left-out small countries can't be picked
  };

  // A point inside the map box, in screen pixels from its top left corner.
  function pointIn(e) {
    const box = $("map-box").getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  // The middle of a country on screen (for countries picked from the list).
  function centreOf(code) {
    const p = document.querySelector('#map-svg path[data-code="' + code + '"]');
    const box = $("map-box").getBoundingClientRect();
    if (!p) return { x: box.width / 2, y: 40 };
    const r = p.getBoundingClientRect();
    return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
  }

  // ---------- The box with a country's numbers ----------

  function showTip(code, at) {
    const row = state.rows[code];
    const tip = $("map-tip");
    if (!row) return hideTip();
    $("map-tip-name").textContent = row.name;
    $("map-tip-years").textContent =
      row.startYear + " → " + row.endYear + (isLatest() ? (row.fromNational ? " · national figure" : " · UN estimate") : "");
    $("map-tip-start-year").textContent = row.startYear;
    $("map-tip-end-year").textContent = row.endYear;
    $("map-tip-start").textContent = row.start == null ? "No data" : births(row.start) + " births";
    $("map-tip-end").textContent =
      row.end == null ? "No data" : (row.fromNational ? nationalText(national(code)) : births(row.end)) + " births";
    const change = $("map-tip-change");
    const label = $("map-tip-change-label");
    change.classList.remove("is-up", "is-down");
    if (row.change == null) {
      label.textContent = "Fall";
      change.textContent = "No data";
    } else if (row.change > 0.05) {
      label.textContent = "Fall";
      change.textContent = "−" + percent(row.change);
      change.classList.add("is-down");
    } else if (row.change < -0.05) {
      label.textContent = "Rise";
      change.textContent = "+" + percent(row.change);
      change.classList.add("is-up");
    } else {
      label.textContent = "Change";
      change.textContent = "No change";
    }
    const status = $("map-tip-status");
    status.hidden = !state.above;
    if (state.above) {
      status.dataset.bin = row.aboveBin;
      status.textContent =
        row.aboveBin === "nodata"
          ? "No number for " + row.levelYear
          : (row.aboveBin === "above" ? "Above" : "Below") +
            " replacement · " +
            (row.fromNational && isLatest() ? nationalText(national(code)) : births(row.level)) +
            " in " +
            row.levelYear;
    }
    $("map-tip-close").hidden = !(state.keepBox && state.pinned === code);
    drawSpark(code);
    showNational(code);
    tip.hidden = false;
    place(tip, at);
  }

  // Keeps the box inside the map, on the side of the pointer with room.
  function place(tip, at) {
    if (!at) return;
    const box = $("map-box");
    const w = box.clientWidth;
    const h = box.clientHeight;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = at.x + 16;
    if (x + tw > w) x = at.x - tw - 16;
    let y = at.y - th / 2;
    y = Math.max(0, Math.min(y, h - th));
    tip.style.left = Math.max(0, x) + "px";
    tip.style.top = y + "px";
  }

  function hideTip() {
    $("map-tip").hidden = true;
  }

  // When the pointer leaves a country: back to the pinned one (only after a
  // tap on a touch screen, where there is no pointing), or nothing.
  function restoreTip() {
    if (state.pinned && state.keepBox) showTip(state.pinned, state.pinAt);
    else hideTip();
  }

  // A click picks the country (outline + the lower-fertility colours). With a
  // mouse its box only shows while you point at a country (Erik, Dec 2026); a
  // tap on a touch screen keeps the box, since a finger can't point.
  function pinCountry(code, at, keepBox) {
    state.pinned = code;
    state.pinAt = at;
    state.keepBox = Boolean(keepBox);
    if (state.keepBox) showTip(code, at);
    else restoreTipOrHover();
    drawOutlines();
    renderRanks();
    paintLower();
  }

  function restoreTipOrHover() {
    if (state.hover) showTip(state.hover, state.lastAt);
    else restoreTip();
  }

  function unpin() {
    state.pinned = null;
    state.pinAt = null;
    state.keepBox = false;
    if (state.hover) showTip(state.hover, state.lastAt);
    else hideTip();
    drawOutlines();
    renderRanks();
    paintLower();
  }

  /*
   * Lower than the clicked country (Erik, Dec 2026): after a click, the
   * countries with fewer births per woman turn red and the rest grey (CSS);
   * a second click, a click on the sea, or Esc brings the colours back.
   * The number compared is the same one the replacement button uses: the
   * picked year itself, or in "Latest" each country's newest number.
   */
  const rounded = (v) => Math.round(v * 100) / 100;

  function paintLower() {
    const svg = $("map-svg");
    if (!svg) return;
    const pick = state.pinned && state.rows[state.pinned];
    const level = pick && pick.level != null ? rounded(pick.level) : null;
    let lower = 0;
    document.querySelectorAll("#map-svg .map-countries path").forEach((p) => {
      const row = state.rows[p.dataset.code];
      let mark = "";
      if (level != null) {
        if (p.dataset.code === state.pinned) mark = "self";
        else if (row && !row.small && row.level != null && rounded(row.level) < level) mark = "yes";
      }
      if (mark === "yes") lower++;
      if (mark) p.dataset.lower = mark;
      else delete p.dataset.lower;
    });
    svg.classList.toggle("is-lower", level != null);
    // How many, for screen readers (no visible line, so the map doesn't jump).
    svg.setAttribute("aria-description", level == null ? "" : lower + " countries have lower fertility than " + pick.name + ", shown in red.");
  }

  function showNational(code) {
    const n = national(code);
    $("map-tip-national").hidden = !n;
    if (!n) return;
    $("map-tip-national-year").textContent = n.year;
    $("map-tip-national-value").textContent = nationalText(n) + " births";
    $("map-tip-national-source").textContent = n.source;
  }

  // The country's whole story since 1950, with the picked years marked.
  function drawSpark(code) {
    const c = data().countries[code];
    const svg = $("map-tip-spark");
    $("map-tip-spark-wrap").hidden = !c;
    if (!c) return;
    const W = 220;
    const H = 52;
    const values = c[1];
    // A national figure newer than the UN's numbers is drawn after them, joined by a dashed line.
    const n = national(code);
    const lastIndex = values.length - 1;
    const nIndex = n ? n.year - data().first : null;
    const span = Math.max(lastIndex, nIndex || 0);
    const max = Math.max(...values.filter((v) => v != null), n ? n.value : 0);
    const x = (i) => (i / span) * W;
    const y = (v) => H - 2 - (v / max) * (H - 6);
    const line = (from, to) =>
      values
        .map((v, i) => (v == null || i < from || i > to ? null : x(i).toFixed(1) + "," + y(v).toFixed(1)))
        .filter(Boolean)
        .join(" ");
    const row = state.rows[code];
    const a = startOf(state.year) - data().first;
    const fromNational = Boolean(row && row.fromNational);
    const b = fromNational ? lastIndex : endOf(state.year) - data().first;
    const circle = (i, v, cls) =>
      v == null ? "" : '<circle class="' + cls + '" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3"/>';
    let nationalMarks = "";
    if (n && values[lastIndex] != null) {
      nationalMarks =
        '<line class="' + (fromNational ? "spark-national is-period" : "spark-national") + '" x1="' + x(lastIndex).toFixed(1) + '" y1="' +
        y(values[lastIndex]).toFixed(1) + '" x2="' + x(nIndex).toFixed(1) + '" y2="' + y(n.value).toFixed(1) + '"/>' +
        circle(nIndex, n.value, fromNational ? "spark-dot" : "spark-dot is-hollow");
    }
    svg.setAttribute("viewBox", "-4 -4 " + (W + 8) + " " + (H + 8));
    svg.innerHTML =
      '<line class="spark-base" x1="0" x2="' + W + '" y1="' + (H - 2) + '" y2="' + (H - 2) + '"/>' +
      '<polyline class="spark-line" points="' + line(0, lastIndex) + '"/>' +
      '<polyline class="spark-period" points="' + line(a, b) + '"/>' +
      nationalMarks +
      (state.above && max >= REPLACEMENT
        ? '<line class="spark-replacement" x1="0" x2="' + W + '" y1="' + y(REPLACEMENT).toFixed(1) + '" y2="' + y(REPLACEMENT).toFixed(1) + '"/>'
        : "") +
      circle(a, values[a], "spark-dot") +
      (fromNational ? "" : circle(b, values[b], "spark-dot"));
    $("map-tip-spark-max").textContent = "top " + births(max);
    $("map-tip-spark-first").textContent = data().first;
    $("map-tip-spark-last").textContent = data().first + span;
  }

  function drawOutlines() {
    const outline = (cls, code) => {
      const el = document.querySelector("#map-svg ." + cls);
      el.setAttribute("d", code && shapes().shapes[code] ? shapes().shapes[code] : "");
    };
    outline("map-hover", state.hover);
    outline("map-pin", state.pinned);
  }

  // ---------- Colours, legend and the list ----------

  // A country's colour: by its fall, or (with the button on) above or below 2.1.
  function binOf(code) {
    const row = state.rows[code];
    if (!row) return "nodata";
    if (row.small) return "nodata"; // shown like "No data" (Erik, Dec 2026)
    return state.above ? row.aboveBin : row.bin;
  }

  function paint() {
    paintLower();
    document.querySelectorAll("#map-svg .map-countries path").forEach((p) => {
      const bin = binOf(p.dataset.code);
      p.dataset.bin = bin;
      p.style.fill = fill(bin);
    });
    const counts = {};
    Object.keys(shapes().shapes).forEach((code) => {
      const bin = binOf(code);
      counts[bin] = (counts[bin] || 0) + 1;
    });
    document.querySelectorAll(".map-legend-item").forEach((li) => {
      li.hidden = li.classList.contains("is-above-mode") !== state.above;
      li.querySelector(".map-legend-count").textContent = counts[li.dataset.bin] || 0;
    });
    $("map-legend").setAttribute("aria-label", state.above ? "Colour key: above or below replacement level" : "Colour key: how much fertility fell");
  }

  // The ten biggest falls, as a list you can click to find the country on the map.
  function renderRanks() {
    $("map-ranks-table").classList.toggle("is-above", state.above);
    $("map-rank-mode").hidden = state.above;
    document.querySelectorAll("#map-rank-mode button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rank === state.rank)));
    if (state.above) return renderAbove();
    const end = isLatest() ? "latest" : endOf(state.year);
    const start = startOf(state.year);
    const lowest = state.rank === "lowest";
    const rows = Object.values(state.rows).filter((r) => (lowest ? r.end != null : r.change != null) && data().countries[r.code] && !r.small);
    const falls = rows.filter((r) => r.change > 0.05).length;
    const sorted = rows.map((r) => r.change).sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    $("map-ranks-title").textContent = lowest
      ? "Lowest fertility, " + (isLatest() ? "newest figure" : end)
      : "Biggest falls, " + start + " → " + end;
    $("map-ranks-sub").textContent = lowest
      ? "The ten countries and territories with the fewest births per woman " +
        (isLatest() ? "by their newest number" : "in " + end) +
        ", out of " + rows.length + ". Fall is the change since " + start + "."
      : "Fertility fell in " +
      falls +
      " of " +
      rows.length +
      " countries and territories. In the middle country it " +
      (median >= 0 ? "fell " : "rose ") +
      percent(median) +
      ".";
    $("map-ranks-start").textContent = start;
    $("map-ranks-end").textContent = isLatest() ? "Latest" : end;

    const body = $("map-ranks-body");
    body.innerHTML = "";
    rows
      .sort(lowest ? (a, b) => a.end - b.end : (a, b) => b.change - a.change)
      .slice(0, 10)
      .forEach((r, i) => {
        const tr = document.createElement("tr");
        if (r.code === state.pinned) tr.className = "is-picked";
        tr.innerHTML =
          '<td class="map-rank-n"></td><td><button type="button" class="map-rank-name"></button></td>' +
          '<td class="num"></td><td class="num"></td><td class="num map-rank-fall is-down"></td>';
        const cells = tr.children;
        cells[0].textContent = i + 1;
        const b = cells[1].firstChild;
        b.innerHTML = '<span class="map-key" aria-hidden="true"></span><span></span>';
        b.firstChild.style.background = fill(r.bin);
        b.lastChild.textContent = r.name;
        const n = national(r.code);
        if (n && !isLatest()) {
          const note = document.createElement("span");
          note.className = "map-rank-national";
          note.textContent = "Latest national figure: " + n.value + " in " + n.year;
          cells[1].appendChild(note);
        }
        b.setAttribute("aria-pressed", String(r.code === state.pinned));
        b.addEventListener("click", () => {
          if (state.pinned === r.code) return unpin();
          pinCountry(r.code, centreOf(r.code));
          $("map-box").scrollIntoView({ block: "nearest", behavior: Dash.motion && Dash.motion.reduced && Dash.motion.reduced() ? "auto" : "smooth" });
        });
        cells[2].textContent = births(r.start);
        cells[3].textContent = r.fromNational ? nationalText(national(r.code)) : births(r.end);
        if (isLatest()) {
          const year = document.createElement("span");
          year.className = "map-rank-year";
          year.textContent = " " + r.endYear + (r.fromNational ? " national" : " UN");
          cells[3].appendChild(year);
        }
        // The lowest countries may have risen, so the sign and colour follow the change.
        const fall = cells[4];
        if (r.change == null) {
          fall.textContent = "–";
          fall.classList.replace("is-down", "is-flat");
        } else if (Math.abs(r.change) < 0.05) {
          fall.textContent = "No change";
          fall.classList.replace("is-down", "is-flat");
        } else if (r.change > 0) fall.textContent = "−" + percent(r.change);
        else {
          fall.textContent = "+" + percent(-r.change);
          fall.classList.replace("is-down", "is-up");
        }
        body.appendChild(tr);
      });
  }

  // With the button on: every country at or above replacement level, highest first.
  function renderAbove() {
    const rows = Object.values(state.rows).filter((r) => r.level != null && data().countries[r.code] && !r.small);
    const above = rows.filter((r) => r.aboveBin === "above").sort((a, b) => b.level - a.level);
    const when = isLatest() ? "by their newest number" : "in " + state.year;
    $("map-ranks-title").textContent = "Above replacement level, " + (isLatest() ? "latest" : state.year);
    $("map-ranks-sub").textContent =
      above.length +
      " of " +
      rows.length +
      " countries and territories had " +
      REPLACEMENT +
      " or more births per woman " +
      when +
      ". That is roughly the number a population needs to replace itself.";
    $("map-ranks-start").textContent = "Births per woman";
    $("map-ranks-end").textContent = "";
    $("map-ranks-fall").textContent = "";

    const body = $("map-ranks-body");
    body.innerHTML = "";
    if (!above.length) {
      body.innerHTML = '<tr><td colspan="3" class="map-rank-empty">No country was at or above replacement level.</td></tr>';
      return;
    }
    above.forEach((r, i) => {
      const tr = document.createElement("tr");
      if (r.code === state.pinned) tr.className = "is-picked";
      tr.innerHTML = '<td class="map-rank-n"></td><td><button type="button" class="map-rank-name"></button></td><td class="num"></td>';
      const cells = tr.children;
      cells[0].textContent = i + 1;
      const b = cells[1].firstChild;
      b.innerHTML = '<span class="map-key" aria-hidden="true"></span><span></span>';
      b.firstChild.style.background = fill("above");
      b.lastChild.textContent = r.name;
      b.setAttribute("aria-pressed", String(r.code === state.pinned));
      b.addEventListener("click", () => {
        if (state.pinned === r.code) return unpin();
        pinCountry(r.code, centreOf(r.code));
        $("map-box").scrollIntoView({ block: "nearest", behavior: Dash.motion && Dash.motion.reduced && Dash.motion.reduced() ? "auto" : "smooth" });
      });
      cells[2].textContent = r.fromNational && isLatest() ? nationalText(national(r.code)) : births(r.level);
      if (isLatest()) {
        const year = document.createElement("span");
        year.className = "map-rank-year";
        year.textContent = " " + r.levelYear + (r.fromNational ? " national" : " UN");
        cells[2].appendChild(year);
      }
      body.appendChild(tr);
    });
  }

  // ---------- Picking a year ----------

  function setYear(year, fromClick) {
    if (!YEARS.includes(year)) return;
    const changed = year !== state.year;
    state.year = year;
    if (!state.built) return;
    render();
    if (changed && fromClick && Dash.fertilityMap.onChange) Dash.fertilityMap.onChange();
  }

  // The "Above replacement level" button.
  function setRank(rank, fromClick) {
    rank = rank === "lowest" ? "lowest" : "fall";
    if (rank === state.rank) return;
    state.rank = rank;
    const update = () => {
      if (state.built) renderRanks();
    };
    if (fromClick && Dash.motion && Dash.motion.viewTransition) Dash.motion.viewTransition(update, rank === "lowest" ? "forward" : "backward");
    else update();
    if (fromClick && Dash.fertilityMap.onChange) Dash.fertilityMap.onChange();
  }

  function setAbove(on, fromClick) {
    const changed = on !== state.above;
    state.above = on;
    if (!state.built || !changed) return;
    render();
    if (fromClick && Dash.fertilityMap.onChange) Dash.fertilityMap.onChange();
  }

  function render() {
    build();
    compute();
    const end = endOf(state.year);
    const start = startOf(state.year);
    const count = Object.keys(Dash.LATEST_NATIONAL_FERTILITY || {}).length;
    document.querySelectorAll("#map-years button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.year === String(state.year)));
    });
    $("map-above").setAttribute("aria-pressed", String(state.above));
    $("map-years-label").textContent = state.above ? "Year" : "Starting year";
    $("map-title").textContent = state.above
      ? "Countries above replacement level, " + (isLatest() ? "newest figure" : state.year)
      : isLatest()
      ? "Fall in births per woman, " + LATEST_FROM + " → newest figure"
      : "Fall in births per woman, " + state.year + " → " + end;
    $("map-sub").textContent = state.above
      ? "Green countries had " +
        REPLACEMENT +
        " or more births per woman " +
        (isLatest() ? "by their newest number (their own statistics office for " + count + " countries, otherwise the UN's " + data().last + " estimate)" : "in " + state.year) +
        ", enough for each generation to replace the one before. Grey countries had fewer. Turn the button off to see the fall again."
      : isLatest()
      ? "How much lower each country's fertility rate is now than in " +
        LATEST_FROM +
        ". For " +
        count +
        " countries the newest number comes from their own statistics office (2024 to 2026); for the rest it is the UN's " +
        data().last +
        " estimate. Point at a country to see which, or click it to see which countries have lower fertility (in red)."
      : end - state.year < SPAN
        ? "How much lower each country's fertility rate was in " +
          end +
          " than in " +
          state.year +
          ". The UN's numbers stop in " +
          data().last +
          ", so this shows " +
          (end - state.year) +
          " years, not ten."
        : "How much lower each country's fertility rate was ten years later. Point at a country to see its numbers; click it to see which countries have lower fertility (in red), and click again to go back.";
    $("map-svg").setAttribute(
      "aria-label",
      state.above
        ? "World map of the countries at or above replacement level (2.1 births per woman) " + (isLatest() ? "by their newest figure" : "in " + state.year) + ". They are listed below the map."
        : "World map of the fall in fertility rates from " + start + " to " + (isLatest() ? "the newest figure" : end) + ". The biggest falls are listed below the map.",
    );
    paint();
    renderRanks();
    if (state.pinned && state.keepBox) showTip(state.pinned, state.pinAt);
    else if (!state.hover) hideTip();
  }

  Dash.fertilityMap = {
    get year() {
      return state.year;
    },
    get above() {
      return state.above;
    },
    setYear: (year) => setYear(year, false),
    setAbove: (on) => setAbove(Boolean(on), false),
    get rank() {
      return state.rank;
    },
    setRank: (rank) => setRank(rank, false),
    render,
    onChange: null, // set by js/app.js to save the year in the page address
  };
})();
