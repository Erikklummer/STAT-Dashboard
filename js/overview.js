/*
 * overview.js — a category's start page (Economy, Population, Technology).
 *
 * Clicking a category in the sidebar opens this page: one card per page in
 * the category, each with a small chart of that page's numbers, a line on
 * where they come from and links to the page's tabs. A category with only
 * one page (Technology: Singularity) gets one card per tab instead.
 *
 * The small charts are drawn here as plain SVG lines (no Chart.js), from the
 * numbers each page already has: most are stored with the dashboard
 * (js/data/), so they show at once. GDP per person comes live from the
 * World Bank, like on the GDP page.
 *
 * To give a new page a small chart, add an entry to MINI below with its
 * topic id. A page without one still gets a card, just without a chart.
 */
window.Dash = window.Dash || {};

(function () {
  // ---------- Formatting ----------

  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const fixed = (digits) => (v) => v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const F = {
    dollars: (v) => "$" + compact.format(v),
    plain: (v) => (Math.abs(v) >= 1000 ? compact.format(v) : fixed(0)(v)),
    one: fixed(1),
    two: fixed(2),
    whole: fixed(0),
    pct: (v) => fixed(0)(v) + "%",
    pct1: (v) => fixed(1)(v) + "%",
    minutes: (v) => fixed(v < 10 ? 1 : 0)(v) + " min",
    cm: (v) => fixed(0)(v) + " cm",
  };

  // The series colours (the same as the big charts): --c1 … --c5, then --series-6 … --series-12.
  const colour = (i) => (i < 5 ? "var(--c" + (i + 1) + ")" : "var(--series-" + (i + 1) + ")");

  // Rows of [x, y] from a { year: value } table.
  const fromTable = (table, map) =>
    Object.keys(table)
      .map(Number)
      .sort((a, b) => a - b)
      .map((y) => [y, map ? map(table[y], y) : table[y]]);
  // Rows of [year, value] from a list of yearly values that starts in `first`.
  const fromList = (first, values, map) =>
    values.map((v, i) => [first + i, v == null ? null : map ? map(v) : v]).filter((p) => p[1] != null);
  const yearOf = (x) => Math.floor(x + 1e-6);
  const firstX = (series) => Math.min(...series.map((s) => s.points[0][0]));
  const lastX = (series) => Math.max(...series.map((s) => s.points[s.points.length - 1][0]));
  const countryName = (code) => {
    const c = (Dash.COUNTRIES || []).find((x) => x.code === code);
    return c ? c.name : code;
  };

  /*
   * MINI: the small chart for each page, by topic id. Each returns
   *   { kind: "lines", series: [{ name, points: [[x, y], ...] }], format, caption, zero }
 *     (format: the numbers in the legend; tickFormat, optional: the axis numbers;
 *     zero: the axis starts at 0; area: shaded under the lines; hideY: no axis numbers)
   *   { kind: "bars", bars: [{ name, value }], format, caption }
   *   { kind: "dots", ring, bounds, houses: [{ x, y, ok, price }], legend, caption }
   * or a Promise of one (numbers that load live). caption says what the
   * chart shows and where the numbers come from.
   */
  const MINI = {
    gdp() {
      const m = Dash.METRICS.find((x) => x.id === "gdp_per_capita_ppp");
      const codes = Dash.DEFAULT_COUNTRIES;
      return Dash.loadMetric(m).then((rows) => {
        const series = codes
          .map((code) => ({
            name: countryName(code),
            points: rows
              .filter((r) => r.country === code)
              .sort((a, b) => a.year - b.year)
              .map((r) => [r.year, r.value]),
          }))
          .filter((s) => s.points.length > 1);
        return {
          kind: "lines",
          series,
          format: F.dollars,
          zero: true,
          caption: "GDP per person, purchasing power, " + firstX(series) + " to " + lastX(series) + ". World Bank.",
        };
      });
    },

    worktime() {
      const d = Dash.WORKTIME_DATA;
      const ids = ["coffee", "groundChuck", "eggs"];
      const series = ids
        .map((id) => d.items.find((i) => i.id === id))
        .filter(Boolean)
        .map((item) => ({ name: item.name, points: item.rows.map((r) => [r[0], r[1]]) }));
      return {
        kind: "lines",
        series,
        format: F.minutes,
        tickFormat: (v) => (v ? v + " min" : "0"),
        zero: true,
        caption: "Minutes an average US worker works to buy each item, " + firstX(series) + " to " + lastX(series) + ". BLS.",
      };
    },

    baumol() {
      const cpi = Dash.BAUMOL_DATA.cpi;
      const index = (code) => {
        const base = cpi[code].rows[1947];
        return fromTable(cpi[code].rows, (v) => (v / base) * 100);
      };
      const series = [
        { name: "Services", points: index("SAS") },
        { name: "Goods", points: index("SAC") },
      ];
      return {
        kind: "lines",
        series,
        format: F.plain,
        zero: true,
        caption: "US prices of services and of goods, 1947 = 100, to " + lastX(series) + ". BLS.",
      };
    },

    // Housing: the houses for sale as dots inside the outline of the area on show,
    // green where the household on the Housing page could buy, red where not.
    housing() {
      const m = Dash.housing.mini();
      return {
        kind: "dots",
        ...m,
        legend: [
          { name: "You could buy", value: m.can.toLocaleString("en-US") + " " + (m.thing || "house") + "s", colour: "var(--up)" },
          { name: "You couldn't", value: (m.total - m.can).toLocaleString("en-US") + " " + (m.thing || "house") + "s", colour: "var(--down)" },
        ],
        caption: m.total.toLocaleString("en-US") + " " + (m.thing || "house") + "s for sale in " + m.full + ", " + (m.date ? new Date(m.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "9 Dec 2026") + ", for the household typed on the page. Estate agents' listings.",
      };
    },

    // Housing appreciation (experimental): the house's real gain as a share of
    // the family's income, for the families that have reached pension age.
    "housing-appreciation"() {
      return {
        kind: "bars",
        bars: Dash.housingAppreciation.mini(),
        format: (v) => Math.round(v) + "%",
        caption: "House gain from buying at 32 to pension age, as a share of the couple's income, Copenhagen suburbs, by year bought. Experimental. DST, Nationalbanken.",
      };
    },

    // US Healthcare: health spending as a share of GDP, the US and some of Europe.
    "us-health"() {
      return {
        kind: "bars",
        bars: Dash.usHealth.mini(),
        format: (v) => v.toFixed(1) + "%",
        caption: "Health spending, % of GDP, " + Dash.US_HEALTH_DATA.spendingYear + ". OECD.",
      };
    },

    "oil-africa"() {
      const series = [{ name: "Brent crude", points: fromTable(Dash.OIL_DATA.brent) }];
      return {
        kind: "lines",
        series,
        format: (v) => "$" + fixed(0)(v),
        zero: true,
        caption: "Oil price, US dollars a barrel, " + firstX(series) + " to " + lastX(series) + ". EIA.",
      };
    },

    bls() {
      const chart = Dash.BLS_DATA.charts.find((c) => c.chart === 1);
      const s = chart.series[0];
      const series = [{ name: "Wages, 3-month change", points: chart.x.map((x, i) => [x, s.values[i]]).filter((p) => p[1] != null) }];
      return {
        kind: "lines",
        series,
        format: F.pct1,
        tickFormat: (v) => fixed(v % 1 ? 1 : 0)(v) + "%",
        zero: true,
        caption: "US private industry wages, % change over 3 months, " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ". BLS ECI.",
      };
    },

    spain() {
      const d = Dash.spain && Dash.spain.data;
      if (!d) return null;
      const start = d.youthStart[0] + d.youthStart[1] / 12;
      const monthly = (values) => values.map((v, i) => [start + i / 12, v]);
      const series = [
        { name: "Under 25", points: monthly(d.youth) },
        { name: "Everyone", points: monthly(d.allUnemp) },
      ];
      return {
        kind: "lines",
        series,
        format: F.pct1,
        tickFormat: F.pct,
        zero: true,
        caption: "Unemployment in Spain, % by month, " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ". Eurostat.",
      };
    },

    "fertility-map"() {
      const d = Dash.FERTILITY_UN;
      const codes = ["NGA", "IND", "USA", "DNK", "KOR"];
      const series = codes
        .filter((c) => d.countries[c])
        .map((c) => ({ name: d.countries[c][0], points: fromList(d.first, d.countries[c][1]) }));
      return {
        kind: "lines",
        series,
        format: F.one,
        zero: true,
        caption: "Births per woman, " + d.first + " to " + d.last + ". UN World Population Prospects.",
      };
    },

    dependency() {
      const d = Dash.DEPENDENCY;
      const groups = [
        ["LIC", "Low income"],
        ["WLD", "World"],
        ["EUU", "European Union"],
        ["HIC", "High income"],
      ];
      const series = groups
        .filter(([code]) => d.young[code] && d.old[code])
        .map(([code, name]) => ({
          name,
          points: d.young[code].map((y, i) => [d.first + i, (y + d.old[code][i]) / 10]),
        }));
      return {
        kind: "lines",
        series,
        format: F.whole,
        zero: true,
        caption: "Children and over-65s per 100 people aged 18 to 64, " + d.first + " to " + d.last + ". UN.",
      };
    },

    immigration() {
      const all = Dash.IMMIGRATION.countries;
      const bars = Object.keys(all)
        .filter((code) => all[code].immigrants && all[code].immigrants.total)
        .map((code) => ({ name: countryName(code), value: all[code].immigrants.total }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);
      return {
        kind: "bars",
        bars,
        format: F.plain,
        caption: "People who moved to each country since 2020, the six biggest. National statistics and Eurostat.",
      };
    },

    // International Housing: homes completed in 2025 against 2007.
    "intl-housing"() {
      return {
        kind: "bars",
        bars: Dash.intlHousing.mini(),
        format: (v) => v + "%",
        caption: "Homes completed in 2025 as a share of 2007. National statistics offices; Spain partly read from a chart.",
      };
    },

    // Subcontinent immigration: growth since 2019, subcontinent vs everyone else.
    subcontinent() {
      const p = Dash.SUBCONTINENT_DATA.population;
      const from = p.quarters.indexOf("2017 Q1");
      const b = p.quarters.indexOf(p.base);
      const x = (q) => Number(q.slice(0, 4)) + (Number(q.slice(-1)) - 1) / 4;
      const line = (name, s) => ({
        name,
        points: p.quarters.slice(from).map((q, i) => [x(q), Math.round((s[from + i] / s[b]) * 1000) / 10]),
      });
      const series = [line("Subcontinent", p.all.SUB), line("All other origins", p.all.REST)];
      series.forEach((s) => (s.value = "+" + Math.round(s.points[s.points.length - 1][1] - 100) + "%"));
      return {
        kind: "lines",
        series,
        format: F.whole,
        caption: "People of each origin in Denmark, 1 January 2019 = 100. Statistics Denmark.",
      };
    },

    "europe-great-powers"() {
      const d = Dash.EUROPE_POPULATION;
      const codes = ["RUS", "DEU", "GBR", "FRA", "ITA", "ESP"];
      const series = codes
        .map((code) => d.countries.find((c) => c.code === code))
        .filter(Boolean)
        .map((c) => ({ name: c.name, points: d.years.map((y, i) => [y, (c.values[i] / d.total[i]) * 100]) }));
      return {
        kind: "lines",
        series,
        format: F.pct,
        zero: true,
        caption: "Share of Europe's population, " + d.years[0] + " to " + d.years[d.years.length - 1] + ". The video plays it as a time lapse.",
      };
    },

    normal() {
      const dk = Dash.normal && Dash.normal.heights && Dash.normal.heights.find((c) => c.code === "DNK");
      if (!dk) return null;
      const set = dk.sets[0];
      const bell = (mu, sd) => {
        const pts = [];
        for (let x = 140; x <= 210; x += 1) pts.push([x, Math.exp(-0.5 * ((x - mu) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI)) * 100]);
        return pts;
      };
      return {
        kind: "lines",
        area: true,
        hideY: true,
        series: [
          { name: "Women", points: bell(set.w.mu, set.w.sd), value: F.cm(set.w.mu) },
          { name: "Men", points: bell(set.m.mu, set.m.sd), value: F.cm(set.m.mu) },
        ],
        format: F.one,
        xFormat: F.cm,
        zero: true,
        caption: "Heights of Danish adults on bell curves, average shown. SIF, University of Southern Denmark.",
      };
    },

    // Tinder Inequality: the Lorenz curves of Tinder "likes" and US income.
    tinder() {
      const d = Dash.TINDER_DATA;
      return {
        kind: "lines",
        series: [
          { name: 'Tinder "likes"', points: d.lorenz.tinder.map((y, i) => [i * 5, y]), value: "Gini " + d.facts.gini.toFixed(2) },
          { name: "US income", points: d.lorenz.usQuintiles.map((y, i) => [i * 20, y]), value: "Gini " + d.facts.giniUS.toFixed(2) },
        ],
        format: F.pct,
        xFormat: F.pct,
        zero: true,
        caption: "Share of all likes (or income) the bottom x% of men (or households) get. A 2015 blog experiment.",
      };
    },

    // Technology has one page, Singularity, so its start page shows each tab.
    singularity() {
      const g = Dash.SINGULARITY_DATA.graphite;
      const series = [
        { name: "Written by AI", points: g.ai },
        { name: "Written by people", points: g.human },
      ];
      return {
        kind: "lines",
        series,
        format: F.pct,
        zero: true,
        caption: "Share of new English articles on the web, " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ". Graphite.",
      };
    },
    "singularity-web"() {
      const p = Dash.SINGULARITY_DATA.pew;
      const names = { com: ".com", org: ".org", gov: ".gov", edu: ".edu" };
      const series = Object.keys(names)
        .filter((k) => p[k])
        .map((k) => ({ name: names[k], points: p[k] }));
      return {
        kind: "lines",
        series,
        format: F.pct,
        zero: true,
        caption: "Share of new webpages written with AI, by kind of site, " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ".",
      };
    },
    "singularity-games"() {
      const series = [{ name: "New Steam games", points: Dash.SINGULARITY_DATA.steamAll }];
      return {
        kind: "lines",
        series,
        format: F.plain,
        zero: true,
        caption: "New games on Steam per month, " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ".",
      };
    },
    "singularity-math"() {
      const series = [{ name: "Problems solved", points: Dash.SINGULARITY_DATA.math }];
      return {
        kind: "lines",
        series,
        format: F.whole,
        zero: true,
        caption: "Famous math problems solved since 2000, added up, to " + yearOf(lastX(series)) + ".",
      };
    },
    "singularity-agents"() {
      const series = [{ name: "Cyber incidents", points: Dash.SINGULARITY_DATA.cyber }];
      return {
        kind: "lines",
        series,
        format: F.plain,
        zero: true,
        caption: "Cyber incidents a year (estimated), " + yearOf(firstX(series)) + " to " + yearOf(lastX(series)) + ".",
      };
    },
  };

  // ---------- Drawing ----------

  const el = (tag, className, text) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  };
  const SVG = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs) => {
    const e = document.createElementNS(SVG, tag);
    Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k]));
    return e;
  };

  // Round numbers for the axis: about `count` steps from lo to hi.
  function niceTicks(lo, hi, count) {
    const span = hi - lo || Math.abs(hi) || 1;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) || 10 * mag;
    const start = Math.floor(lo / step) * step;
    const end = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v / step) * step);
    return ticks;
  }

  // A small line chart: thin lines on a few grey rules, the first and last
  // year under it and each line's newest number in the legend.
  function drawLines(box, spec) {
    const series = spec.series;
    const xs = series.flatMap((s) => s.points.map((p) => p[0]));
    const ys = series.flatMap((s) => s.points.map((p) => p[1]));
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const ticks = niceTicks(spec.zero ? Math.min(0, ...ys) : Math.min(...ys), Math.max(...ys), 3);
    const y0 = ticks[0];
    const y1 = ticks[ticks.length - 1];
    const X = (x) => ((x - x0) / (x1 - x0 || 1)) * 100;
    const Y = (y) => 100 - ((y - y0) / (y1 - y0 || 1)) * 100;

    const plot = el("div", "ov-plot");
    const svg = svgEl("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    if (!spec.hideY) {
      ticks.forEach((t) => {
        svg.append(svgEl("line", { x1: 0, x2: 100, y1: Y(t), y2: Y(t), class: "ov-rule" + (t === 0 ? " is-zero" : "") }));
        const label = el("span", "ov-tick", (spec.tickFormat || spec.format)(t));
        label.style.top = Y(t) + "%";
        plot.append(label);
      });
    } else {
      svg.append(svgEl("line", { x1: 0, x2: 100, y1: 100, y2: 100, class: "ov-rule is-zero" }));
    }
    series.forEach((s, i) => {
      const d = s.points.map((p, j) => (j ? "L" : "M") + X(p[0]).toFixed(2) + " " + Y(p[1]).toFixed(2)).join("");
      if (spec.area) {
        const first = s.points[0];
        const last = s.points[s.points.length - 1];
        const fill = d + "L" + X(last[0]).toFixed(2) + " 100L" + X(first[0]).toFixed(2) + " 100Z";
        svg.append(svgEl("path", { d: fill, class: "ov-area", style: "fill:" + colour(i) }));
      }
      svg.append(svgEl("path", { d, class: "ov-line", style: "stroke:" + colour(i) }));
    });
    plot.append(svg);
    // A dot on each line's newest number (HTML, so it stays round when the chart stretches).
    if (!spec.area) {
      series.forEach((s, i) => {
        const last = s.points[s.points.length - 1];
        const dot = el("span", "ov-dot");
        dot.style.left = X(last[0]) + "%";
        dot.style.top = Y(last[1]) + "%";
        dot.style.background = colour(i);
        plot.append(dot);
      });
    }

    const axis = el("div", "ov-axis");
    const xf = spec.xFormat || ((x) => String(yearOf(x)));
    axis.append(el("span", "", xf(x0)), el("span", "", xf(x1)));

    const legend = el("ul", "ov-legend");
    series.forEach((s, i) => {
      const li = el("li");
      const key = el("i");
      key.style.background = colour(i);
      const last = s.points[s.points.length - 1][1];
      li.append(key, el("span", "", s.name), el("b", "", s.value || spec.format(last)));
      legend.append(li);
    });
    box.append(plot, axis, legend);
  }

  // A small bar chart: one row per item, the longest bar fills the row.
  function drawBars(box, spec) {
    const max = Math.max(...spec.bars.map((b) => b.value));
    const list = el("ul", "ov-bars");
    spec.bars.forEach((b) => {
      const li = el("li");
      const bar = el("span", "ov-bar");
      const fill = el("i");
      fill.style.width = (b.value / max) * 100 + "%";
      bar.append(fill);
      li.append(el("span", "ov-bar-name", b.name), bar, el("b", "", spec.format(b.value)));
      list.append(li);
    });
    box.append(list);
  }

  // A small map: the outline of an area and a dot per house, sized by price.
  function drawDots(box, spec) {
    const { x0, y0, x1, y1, k } = spec.bounds;
    const w = (x1 - x0) * k,
      h = y1 - y0;
    const W = 100,
      H = (h / w) * 100;
    const X = (x) => ((x - x0) * k / w) * W;
    const Y = (y) => H - ((y - y0) / h) * H;
    const plot = el("div", "ov-plot ov-dots");
    const svg = svgEl("svg", { viewBox: "-3 -3 " + (W + 6) + " " + (H + 6), "aria-hidden": "true", focusable: "false" });
    const ringPath = (ring) => ring.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(2) + " " + Y(p[1]).toFixed(2)).join("") + "Z";
    svg.append(svgEl("path", { d: [spec.ring].concat(spec.holes || []).map(ringPath).join(""), class: "ov-area-shape", "fill-rule": "evenodd" }));
    // Every house is the same size of dot, as on the Housing map.
    // Smaller dots when there are many (Copenhagen's apartments).
    const dotR = spec.houses.length > 400 ? "1.1" : "2";
    spec.houses.forEach((d) => {
      svg.append(svgEl("circle", { cx: X(d.x).toFixed(2), cy: Y(d.y).toFixed(2), r: dotR, class: "ov-house", style: "fill:" + (d.ok ? "var(--up)" : "var(--down)") }));
    });
    plot.append(svg);
    const legend = el("ul", "ov-legend");
    spec.legend.forEach((x) => {
      const li = el("li");
      const key = el("i");
      key.style.background = x.colour;
      li.append(key, el("span", "", x.name), el("b", "", x.value));
      legend.append(li);
    });
    box.append(plot, legend);
  }

  function fillChart(box, caption, spec) {
    box.innerHTML = "";
    box.classList.remove("is-loading");
    if (!spec) {
      box.hidden = true;
      return;
    }
    if (spec.kind === "bars") drawBars(box, spec);
    else if (spec.kind === "dots") drawDots(box, spec);
    else drawLines(box, spec);
    caption.textContent = spec.caption || "";
  }

  // ---------- The page ----------

  const roots = {};

  /*
   * Draws the start page of the category whose start page is `topicId`.
   *   topics:  every topic (Dash.TOPICS)
   *   go(id):  opens a page with the same slide as the sidebar (from js/app.js)
   *   href(id): the page's address, so Ctrl/Cmd-click opens it in a new tab
   */
  function render(container, topicId, opts) {
    const topics = Dash.TOPICS;
    const head = topics.find((t) => t.id === topicId);
    const family = (t) => (t.family && topics.some((x) => x.id === t.family) ? t.family : t.id);
    const inCategory = topics.filter((t) => t.group === head.group && t.id !== head.id);
    const entries = inCategory.filter((t) => family(t) === t.id);
    // One page in the category: show each of its tabs instead.
    const singlePage = entries.length === 1;
    const cards = singlePage ? inCategory.filter((t) => family(t) === entries[0].id) : entries;

    if (!roots[topicId]) {
      const root = el("div", "ov");
      const intro = el("p", "ov-intro");
      intro.textContent = singlePage
        ? "Every tab of " + entries[0].label + " at a glance. Click a chart to open it."
        : cards.length + " pages under " + head.label + ". Click a chart to open its page, or pick one under " + head.label + " in the sidebar.";
      const grid = el("div", "ov-grid");
      cards.forEach((t, i) => grid.append(card(t, singlePage, family, opts)));
      root.append(intro, grid);
      roots[topicId] = root;
    }
    container.innerHTML = "";
    container.append(roots[topicId]);
    // Keep the links' addresses up to date (they carry the picked countries).
    roots[topicId].querySelectorAll("a[data-topic]").forEach((a) => (a.href = opts.href(a.dataset.topic)));
  }

  function card(t, isTab, family, opts) {
    const art = el("article", "ov-card");
    const headRow = el("div", "ov-card-head");
    const icon = el("span", "ov-card-icon");
    icon.innerHTML = Dash.icon(t.icon);
    const title = el("h2", "ov-card-title");
    const link = el("a", "ov-card-link", isTab ? t.tab || t.label : t.label);
    link.dataset.topic = t.id;
    title.append(link);
    const go = el("span", "ov-card-go");
    go.innerHTML = Dash.icon("arrowRight");
    headRow.append(icon, title, go);

    const desc = el("p", "ov-card-desc", isTab ? t.description : t.sidebarDescription || t.description);
    const chart = el("div", "ov-chart is-loading");
    const caption = el("p", "ov-caption");
    art.append(headRow, desc, chart, caption);

    // A page with tabs lists them under its card, to jump straight to one.
    const tabs = isTab ? [] : Dash.TOPICS.filter((x) => family(x) === t.id && x.id !== t.id);
    if (tabs.length) {
      const nav = el("nav", "ov-tabs");
      nav.setAttribute("aria-label", t.label + " pages");
      [t].concat(tabs).forEach((x) => {
        const a = el("a", "", x.tab || x.label);
        a.dataset.topic = x.id;
        nav.append(a);
      });
      art.append(nav);
    }

    art.querySelectorAll("a[data-topic]").forEach((a) => {
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        opts.go(a.dataset.topic);
      });
    });

    // The small chart. Stored numbers draw at once; live ones when they arrive.
    const make = MINI[t.id];
    let spec = null;
    try {
      spec = make ? make() : null;
    } catch (err) {
      spec = null;
    }
    if (spec && typeof spec.then === "function") {
      chart.append(el("span", "ov-wait", "Loading…"));
      spec.then(
        (s) => fillChart(chart, caption, s),
        () => {
          chart.innerHTML = "";
          chart.classList.remove("is-loading");
          chart.append(el("span", "ov-wait", "The numbers couldn't load right now. Open the page to try again."));
        },
      );
    } else fillChart(chart, caption, spec);
    return art;
  }

  Dash.overview = { render };
})();
