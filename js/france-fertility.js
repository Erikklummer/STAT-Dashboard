/*
 * france-fertility.js — the "France's early decline" page under Fertility.
 *
 * Erik asked for this in December 2026: how French families got smaller about
 * a century before those in Germany and Britain, what that did to the number
 * of men of military age in 1939, and how fertility held up after the war.
 * It was three tabs of its own; since January 2027 (Erik) it is one page to
 * scroll, a tab of Fertility (see Dash.TOPICS in js/config.js), in three parts:
 *
 *   A century early   children per woman since 1800, how many years later the
 *                     other countries followed, and what it did to population
 *   Men in 1939       men by birth year in France and Germany, births since
 *                     1880, and men aged 20 to 39 before each world war
 *   After 1945        children per woman, finished family size and births
 *                     since the war, and the laws France made
 *
 * The numbers are in js/data/france-fertility.js (made by
 * tools/build-france-fertility.py; sources in
 * tools/data/france-fertility/SOURCES.md).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.FRANCE_FERTILITY;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  const mil = (n, d = 1) => num(n / 1e6, d) + " million";
  const add = (list) => list.reduce((a, b) => a + b, 0);
  // [[year, value], ...] -> the value in a year, or the average over some years.
  const at = (rows, year) => (rows.find((r) => r[0] === year) || [])[1];
  const between = (rows, a, b) => rows.filter((r) => r[0] >= a && r[0] <= b);
  const average = (rows, a, b) => add(between(rows, a, b).map((r) => r[1])) / between(rows, a, b).length;
  const total = (rows, a, b) => add(between(rows, a, b).map((r) => r[1]));

  // The same colours as in the Europe's Great Powers video (js/videos.js).
  const COUNTRIES = {
    fra: { name: "France", color: "--c3" },
    deu: { name: "Germany", color: "--c2" },
    gbr: { name: "UK", color: "--c4" },
    ita: { name: "Italy", color: "--c1" },
    esp: { name: "Spain", color: "--series-10" },
  };
  const colorOf = (id) => color(COUNTRIES[id].color);
  const WARS = [
    { from: 1914, to: 1918, label: "WWI" },
    { from: 1939, to: 1945, label: "WWII" },
  ];

  /* ---------- Sources ---------- */

  const SRC = {
    insee: { text: "INSEE (France)", url: "https://www.insee.fr/fr/statistiques/8999017" },
    pyramid: { text: "INSEE population pyramid (France)", url: "https://www.insee.fr/fr/outil-interactif/5014911/pyramide.htm" },
    census: { text: "German census of 17 May 1939, Statistisches Jahrbuch 1941/42, p. 24", url: "https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514401303_1941/pdf/514401303_0076.pdf" },
    census2: { text: "Statistisches Jahrbuch 1941/42, p. 25 (Germany)", url: "https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514401303_1941/pdf/514401303_0077.pdf" },
    bib: { text: "BiB (Germany)", url: "https://www.bib.bund.de/DE/Fakten/Fakt/F08-Zusammengefasste-Geburtenziffer-ab-1871.html" },
    destatis: { text: "Destatis (Germany)", url: "https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/07/PD26_230_12.html" },
    hfd: { text: "Human Fertility Database and UN, via Our World in Data", url: "https://ourworldindata.org/grapher/children-born-per-woman" },
    cohort: { text: "Human Fertility Database 2026, via Our World in Data", url: "https://ourworldindata.org/grapher/cohort-fertility-rate" },
    hmd: { text: "Human Mortality Database and UN, via Our World in Data", url: "https://ourworldindata.org/grapher/long-run-birth-rate" },
    wfr: { text: "France's population (Wikipedia)", url: "https://en.wikipedia.org/wiki/Demographics_of_France" },
    wde: { text: "Germany's population (Wikipedia)", url: "https://en.wikipedia.org/wiki/Demographics_of_Germany" },
    wuk: { text: "UK population (Wikipedia)", url: "https://en.wikipedia.org/wiki/Demographics_of_the_United_Kingdom" },
    dates: { text: "Sánchez-Barricarte 2018, Demographic Research, table 2", url: "https://www.demographic-research.org/volumes/vol38/2/38-2.pdf" },
    pop: { text: "Our World in Data (UK)", url: "https://ourworldindata.org/grapher/population" },
    policy: { text: "Obinger and Schmitt 2024, Journal of Public Policy", url: "https://doi.org/10.1017/S0143814X24000035" },
    chen: { text: "Chen 2011, International Tax and Public Finance", url: "https://users.nber.org/~dlchen/papers/Can_Countries_Reverse_Fertility_Decline_IntlTaxPF.pdf" },
  };

  // exact: copied from official counts; otherwise partly historians' estimates.
  function sourceHtml(parts, period, note, exact) {
    return (
      '<p class="sg-source">' +
      (exact
        ? '<span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span>'
        : '<span class="sg-badge is-read" title="Older years are estimates by historians and demographers">Partly estimates</span>') +
      "<span><b>Source:</b> " +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  /* ---------- Shared bits of the cards ---------- */

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="bm-toolbar"><div class="wt-control"><span class="wt-control-label" id="ff-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="ff-' + id + '-label" id="ff-' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (o.value === current) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div></div>"
    );
  }

  const kpiHtml = (k) =>
    '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) + '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>";
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const introHtml = (text) => '<p class="metric-description sg-intro">' + text + "</p>";
  const kpisHtml = (part) => '<div class="kpis wt-kpis" id="ff-kpis-' + part + '"></div>';

  function cardHtml(id, label, o = {}) {
    return `
      <section class="card sg-card" aria-labelledby="ff-${id}-title">
        <div class="card-head"><div class="card-title">
          <h2 id="ff-${id}-title"></h2>
          <p class="card-sub" id="ff-${id}-sub"></p>
        </div></div>
        ${o.top || ""}
        <p class="chart-legend wt-legend" id="ff-${id}-legend"></p>
        <div class="sg-chart${o.tall ? " bm-tall" : ""}" id="ff-${id}-box"><canvas id="ff-${id}-canvas" role="img" aria-label="${esc(label)}"></canvas></div>
        ${o.after || ""}
        <span id="ff-${id}-source"></span>
      </section>`;
  }

  function fillCard(id, o) {
    $(id + "-title").textContent = o.title;
    $(id + "-sub").textContent = o.sub;
    $(id + "-legend").innerHTML = o.legend || "";
    $(id + "-source").innerHTML = o.source;
  }

  function wireSegmented(id, redraw) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || state[id] === b.dataset.value) return;
      state[id] = b.dataset.value;
      $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      redraw(true);
    });
  }

  /* ---------- Charts ---------- */

  // The two world wars as pale bands behind a chart over time.
  const warBands = {
    id: "ffWars",
    beforeDatasetsDraw(chart, args, o) {
      if (!o || !o.color) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      ctx.font = "500 11px " + Dash.chartFont().family;
      ctx.textAlign = "center";
      WARS.forEach((w) => {
        const x1 = scales.x.getPixelForValue(w.from);
        const x2 = scales.x.getPixelForValue(w.to);
        if (x1 < a.left - 1 || x2 > a.right + 1) return;
        ctx.fillStyle = o.color;
        ctx.fillRect(x1, a.top, x2 - x1, a.bottom - a.top);
        ctx.fillStyle = o.text;
        ctx.fillText(w.label, (x1 + x2) / 2, a.top - 5);
      });
      ctx.restore();
    },
  };

  // Drawn once, then updated, so bars and lines glide to their new place.
  function upsert(key, cfg, animate) {
    const canvas = $(key + "-canvas");
    const old = charts.get(key);
    if (old && old.canvas === canvas && old.data.datasets.length === cfg.data.datasets.length) {
      old.data.labels = cfg.data.labels || [];
      cfg.data.datasets.forEach((ds, i) => Object.assign(old.data.datasets[i], ds));
      old.options = cfg.options;
      old.update(Dash.motion.reduced() ? "none" : undefined);
      return;
    }
    if (old) old.destroy();
    if (!animate) cfg.options.animation = false;
    cfg.plugins = Dash.baumol.plugins.concat([warBands]);
    charts.set(key, new window.Chart(canvas, cfg));
  }

  // Lines over the years. ids: countries; rowsOf(id) -> [[year, value], ...].
  function drawLines(key, ids, rowsOf, o, animate) {
    const p = Dash.chartTheme();
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    const nameOf = (id) => (o.names && o.names[id]) || COUNTRIES[id].name;
    upsert(key, {
      type: "line",
      data: {
        datasets: ids.map((id) => ({
          label: nameOf(id),
          data: rowsOf(id).filter((r) => r[0] >= o.xMin && r[0] <= o.xMax).map((r) => ({ x: r[0], y: r[1] })),
          borderColor: colorOf(id),
          backgroundColor: colorOf(id),
          borderWidth: id === "fra" ? 2.75 : 1.75,
          order: id === "fra" ? 0 : 1,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHitRadius: 10,
          tension: 0,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: "easeOutQuart" },
        layout: { padding: { right: o.padRight || 104, top: 18 } },
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: o.xMin,
            max: o.xMax,
            grid: { display: false },
            border: { display: false },
            afterBuildTicks: (scale) => {
              const t = [];
              for (let v = Math.ceil(scale.min / o.xStep) * o.xStep; v <= scale.max; v += o.xStep) t.push({ value: v });
              scale.ticks = t;
            },
            ticks: { ...ticks, maxRotation: 0, callback: (v) => String(v) },
          },
          y: {
            min: o.yMin || 0,
            max: o.yMax,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            // Only whole steps, not an extra line at the top of the scale.
            afterBuildTicks: (scale) => {
              scale.ticks = scale.ticks.filter((t) => Math.abs(t.value / o.yStep - Math.round(t.value / o.yStep)) < 1e-6);
            },
            ticks: { ...ticks, stepSize: o.yStep, callback: o.yTick || ((v) => num(v)) },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            itemSort: (a, b) => b.raw.y - a.raw.y,
            callbacks: {
              title: (items) => (items.length ? (o.when ? o.when(items[0].raw.x) : String(items[0].raw.x)) : ""),
              label: (item) => " " + item.dataset.label + ": " + o.format(item.raw.y),
              footer: o.footer || (() => ""),
            },
          },
          bmEnd: { align: true, format: (pt, ds) => ds.label + " " + o.short(pt.y) },
          bmRefs: { items: o.refs || [] },
          ffWars: o.wars === false ? {} : { color: Dash.withAlpha(p.textSecondary, 0.12), text: p.textSecondary },
        },
      },
    }, animate);
  }

  // Sideways bars. rows: [{ name, v, color, label, note }].
  function drawBars(key, rows, o, animate) {
    const p = Dash.chartTheme();
    $(key + "-box").style.setProperty("--sg-h", rows.length * (o.row || 26) + 48 + "px");
    upsert(key, {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [{ data: rows.map((r) => r.v), backgroundColor: rows.map((r) => r.color), borderWidth: 0, minBarLength: 2, barPercentage: 0.74, categoryPercentage: 0.94 }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 700, easing: "easeOutQuart" },
        layout: { padding: { right: o.padRight || 96, left: 4, top: 4 } },
        scales: {
          x: {
            min: 0,
            max: o.max,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 6, stepSize: o.step, callback: o.tick },
          },
          y: { grid: { display: false }, border: { display: false }, ticks: { autoSkip: false, padding: 6, color: p.textSecondary, font: Dash.chartFont(), callback: (v, i) => String(rows[i].name).split("|") } },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            callbacks: { title: (items) => (items.length ? rows[items[0].dataIndex].name.replace("|", " ") : ""), label: (item) => rows[item.dataIndex].note },
          },
          bmBarValues: { format: (v, i) => rows[i].label, color: p.text },
        },
      },
    }, animate);
  }

  const lineKeys = (ids, names) => ids.map((id) => boxKey((names && names[id]) || COUNTRIES[id].name, colorOf(id))).join("");

  /* ---------- Part 1: a century early ---------- */

  const BIG3 = ["fra", "deu", "gbr"];
  const TFR_NOTE =
    "Germany is drawn as ten-year averages from 1871 to 1910, and its older years are rougher estimates, so the step around 1870 is the change of source, not a sudden fall. The UK is England and Wales in some older years.";

  function drawFert(animate) {
    const rate = state.fert === "rate";
    const names = rate ? { gbr: "UK" } : null;
    drawLines("fert", BIG3, (id) => (rate ? D().birthRate[id] : D().tfr[id]), {
      xMin: 1800, xMax: 2025, xStep: 25,
      yMax: rate ? 45 : 6.5, yStep: rate ? 5 : 1,
      format: rate ? (v) => num(v, 1) + " births per 1,000 people" : (v) => num(v, 2),
      short: (v) => num(v, rate ? 1 : 2),
      when: (x) => (!rate && x > 1870 && x < 1911 ? x + " (Germany: ten-year average)" : String(x)),
      refs: rate ? [] : [{ y: 2.1, label: "2.1: each generation replaces itself", color: Dash.chartTheme().textSecondary }],
    }, animate);
    fillCard("fert", {
      title: rate ? "Births per 1,000 people since 1816" : "Children per woman since 1800",
      sub: rate
        ? "Counted births divided by the number of people. The simplest measure, and the best recorded one."
        : "How many children a woman would have at that year's birth rates.",
      legend: lineKeys(BIG3, names),
      source: rate
        ? sourceHtml([SRC.hmd, SRC.wde], "France 1816 to 2023, Germany 1817 to 2023, England and Wales 1841 to 1921, then the UK", "Germany in its borders at the time.")
        : sourceHtml([SRC.insee, SRC.bib, SRC.destatis, SRC.hfd, SRC.wfr, SRC.wde, SRC.wuk], "1800 to 2025 (UK to 2024)", "Before 1900 the numbers are Gapminder's estimates, as listed on Wikipedia. " + TFR_NOTE),
    });
  }

  function drawStart(animate) {
    const p = Dash.chartTheme();
    const first = D().transition[0][1];
    const rows = D().transition.map(([name, year]) => ({
      name,
      v: year - first,
      label: year === first ? String(year) : "+" + (year - first) + " (" + year + ")",
      color: name === "Germany" ? colorOf("deu") : name.startsWith("England") ? colorOf("gbr") : name === "France" ? colorOf("fra") : Dash.withAlpha(p.textSecondary, 0.45),
      note: year === first ? " Births within marriage were down 10% by " + year : " Down 10% by " + year + ", " + (year - first) + " years after France",
    }));
    drawBars("start", rows, { max: 140, step: 20, tick: (v) => (v ? "+" + v : "0") }, animate);
    fillCard("start", {
      title: "How many years after France the others followed",
      sub: "The year births within marriage had dropped 10% for good, counted in years after France.",
      source: sourceHtml([SRC.dates], first + " to 1922", "The 10% rule is the usual way historians date the start. The years are worked out between censuses, so a few years either way is possible."),
    });
  }

  function popRows(id) {
    const rows = D().population[id];
    return state.pop === "index" ? rows.map((r) => [r[0], r[1] / rows[0][1]]) : rows;
  }

  function drawPop(animate) {
    const index = state.pop === "index";
    drawLines("pop", BIG3, popRows, {
      xMin: 1820, xMax: 1940, xStep: 20, wars: false,
      yMax: index ? 4 : 80, yStep: index ? 1 : 20,
      yTick: index ? (v) => v + "×" : (v) => (v ? v + "m" : "0"),
      format: index ? (v) => num(v, 2) + " times 1820" : (v) => num(v, 1) + " million",
      short: index ? (v) => num(v, 1) + "×" : (v) => num(v) + "m",
    }, animate);
    fillCard("pop", {
      title: index ? "Population compared with 1820" : "Population, 1820 to 1940",
      sub: index ? "How many times as many people as in 1820." : "Millions of people.",
      legend: lineKeys(BIG3),
      source: sourceHtml([SRC.wfr, SRC.wde, SRC.pop], "1820 to 1940", "France and the UK in today's borders. Germany in its borders at the time, without Austria; it lost land and about 6 million people after World War I."),
    });
  }

  function earlyKpis() {
    const t = D().tfr;
    const start = Object.fromEntries(D().transition);
    const growth = (id) => {
      const r = D().population[id];
      return r[r.length - 1][1] / r[0][1];
    };
    return [
      { label: "The fall began in France", value: String(start.France), meta: "Germany " + start.Germany + ", England and Wales " + start["England and Wales"] + ": " + (start.Germany - start.France) + " and " + (start["England and Wales"] - start.France) + " years later" },
      { label: "France in 1850", value: num(at(t.fra, 1850), 1), meta: "children per woman, against " + num(at(t.deu, 1850), 1) + " in Germany and " + num(at(t.gbr, 1850), 1) + " in Britain" },
      { label: "Population 1820 to 1940", value: num(growth("fra"), 1) + "×", meta: "in France, against " + num(growth("deu"), 1) + "× in Germany and " + num(growth("gbr"), 1) + "× in the UK" },
      { label: "Babies 1900 to 1913", value: num(total(D().births.deu, 1900, 1913) / total(D().births.fra, 1900, 1913), 1) + " to 1", meta: "German babies for every French one: the men who would be 26 to 39 in 1939" },
    ];
  }

  function earlyPage() {
    return (
      introHtml(`French couples began having fewer children around 1800. Germany and England did not follow until about 1890, almost a century later.
        France went from the largest of the three to the smallest: from 1820 to 1940 its population grew by about a third, while Germany's and the UK's roughly tripled. Why France went first is
        still debated. <a href="https://hummedia.manchester.ac.uk/schools/soss/economics/discussionpapers/EDP-2309.pdf" target="_blank" rel="noopener">A 2023 study by Guillaume Blanc</a>
        points to the Church losing its hold on people in the 1700s.`) +
        kpisHtml("early") +
        cardHtml("fert", "Fertility in France, Germany and the UK since 1800", {
          top: segmentedHtml("fert", "Show", [{ value: "tfr", label: "Children per woman" }, { value: "rate", label: "Births per 1,000 people" }], state.fert),
        }) +
        '<div class="sg-charts">' +
        cardHtml("start", "Years after France that fertility began to fall, by country", { tall: true }) +
        cardHtml("pop", "Population of France, Germany and the UK, 1820 to 1940", {
          top: segmentedHtml("pop", "Show", [{ value: "people", label: "Millions" }, { value: "index", label: "Growth since 1820" }], state.pop),
        }) +
        "</div>"
    );
  }

  /* ---------- Part 2: men in 1939 ---------- */

  // Birth years of the age groups in 1939.
  const AGES = {
    all: { label: "18 to 45", from: 1894, to: 1921 },
    old: { label: "30 to 39", from: 1900, to: 1909 },
    young: { label: "20 to 29", from: 1910, to: 1919 },
    war: { label: "Born 1915 to 1919", from: 1915, to: 1919 },
  };
  const menOf = (id, g) => add(D().men[id].slice(g.from - D().men.from, g.to - D().men.from + 1));

  function drawMen(animate) {
    const p = Dash.chartTheme();
    const g = AGES[state.men];
    const m = D().men;
    const years = m.fra.map((v, i) => m.from + i);
    const set = (id) => ({
      label: COUNTRIES[id].name,
      data: m[id].map((v) => v / 1000),
      backgroundColor: years.map((y) => (y >= g.from && y <= g.to ? colorOf(id) : Dash.withAlpha(colorOf(id), 0.22))),
      borderWidth: 0,
      barPercentage: 0.92,
      categoryPercentage: 0.8,
    });
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont() };
    upsert("men", {
      type: "bar",
      data: { labels: years.map(String), datasets: [set("fra"), set("deu")] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: "easeOutQuart" },
        layout: { padding: { top: 8 } },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { ...ticks, autoSkip: false, maxRotation: 0, callback: (v, i) => (years[i] % 5 === 0 ? String(years[i]) : "") } },
          y: { min: 0, max: 800, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: { ...ticks, padding: 8, stepSize: 200, callback: (v) => (v ? v + "k" : "0") } },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            callbacks: {
              title: (items) => (items.length ? "Born in " + years[items[0].dataIndex] + ", turning " + (1939 - years[items[0].dataIndex]) + " in 1939" : ""),
              label: (item) => " " + item.dataset.label + ": " + num(m[item.datasetIndex ? "deu" : "fra"][item.dataIndex]) + " men",
              footer: (items) => (items.length ? num(m.deu[items[0].dataIndex] / m.fra[items[0].dataIndex], 1) + " Germans for every Frenchman" : ""),
            },
          },
        },
      },
    }, animate);
    fillCard("men", {
      title: "Men alive on the eve of war, by year of birth",
      sub: "Thousands of men born each year from 1890 to 1925. The dip is the babies not born during World War I.",
      legend: boxKey("France", colorOf("fra")) + boxKey("Germany, with Austria and the Sudetenland", colorOf("deu")),
      source: sourceHtml([SRC.pyramid, SRC.census], "France 1 January 1938, Germany 17 May 1939",
        "France is a year earlier because INSEE's 1939 numbers leave out Alsace and Moselle; the deaths of young men in that year would make France's bars slightly smaller. These are all men living in each country, not only those fit to serve.", true),
    });
    const f = menOf("fra", g);
    const d = menOf("deu", g);
    $("men-answer").innerHTML =
      (state.men === "war" ? "Men born from 1915 to 1919, 20 to 24 years old in 1939" : "Men turning " + g.label + " in 1939") +
      ": <b>" + mil(f, 2) + "</b> in France and <b>" + mil(d, 2) + "</b> in Germany. That is <b>" + num(d / f, 1) + " Germans for every Frenchman</b>.";
  }

  function drawBirths(animate) {
    const rate = state.births === "tfr";
    drawLines("births", BIG3, (id) => (rate ? D().tfr[id] : D().births[id].map((r) => [r[0], r[1] / 1e6])), {
      xMin: rate ? 1911 : 1880, xMax: 1944, xStep: rate ? 5 : 10,
      yMax: rate ? 4 : 2.5, yStep: rate ? 1 : 0.5,
      yTick: rate ? (v) => String(v) : (v) => (v ? num(v, 1) + "m" : "0"),
      format: rate ? (v) => num(v, 2) : (v) => num(v * 1e6) + " births",
      short: rate ? (v) => num(v, 2) : (v) => num(v, 2) + "m",
      footer: rate ? null : (items) => {
        const v = Object.fromEntries(items.map((i) => [i.dataset.label, i.raw.y]));
        return v.France && v.Germany ? num(v.Germany / v.France, 1) + " German births for every French one" : "";
      },
    }, animate);
    fillCard("births", {
      title: rate ? "Children per woman, 1911 to 1944" : "Births each year, 1880 to 1944",
      sub: rate
        ? "From 1923 to 1934 French women had more children than German women, and more than British women for the rest of the 1930s too."
        : "Millions of babies. The gap was widest before 1914 and shrank between the wars.",
      legend: lineKeys(BIG3),
      source: rate
        ? sourceHtml([SRC.insee, SRC.bib, SRC.wuk], "1911 to 1944", "INSEE filled in France's war years between the years around them.")
        : sourceHtml([SRC.insee, SRC.wfr, SRC.wde, SRC.wuk], "1880 to 1944 (UK from 1887)", "Germany in its borders at the time (smaller after 1919); 1944 is an estimate. France from 1901 in today's borders."),
    });
  }

  function drawGap(animate) {
    const p = Dash.chartTheme();
    const m = D().men2039;
    const row = (name, v, c, note) => ({ name, v: v / 1000, color: c, label: num(v / 1000, 1) + "m", note: " " + note });
    const de = colorOf("deu");
    drawBars("gap", [
      row("France, 1911", m.fra1911, colorOf("fra"), "5.9 million men aged 20 to 39, without Alsace and Moselle"),
      row("Germany, 1910", m.deu1910, de, "8.9 million, in the borders Germany had in January 1938"),
      row("France, 1938", m.fra1938, colorOf("fra"), "6.2 million"),
      row("Germany, 1939,|borders of January 1938", m.deu1939, de, "11.2 million, in the same borders as the 1910 bar"),
      row("Germany, 1939,|with Austria and Sudetenland", m.reich1939, de, "12.7 million"),
      row("What if: France, 1938, with|Germany's birth rate", m.whatIf, Dash.withAlpha(p.textSecondary, 0.45), "Our estimate: about 9.6 million if births per 1,000 people in 1898 to 1917 had matched Germany's"),
    ], { max: 14, step: 2, row: 44, padRight: 56, tick: (v) => (v ? v + "m" : "0") }, animate);
    fillCard("gap", {
      title: "Men aged 20 to 39 before each world war",
      sub: "Millions. Germany went from one and a half times France's number to about twice.",
      source: sourceHtml([SRC.pyramid, SRC.census2, SRC.wde], "1910 to 1939",
        "The grey bar is our own sum: France's men scaled up by the extra births at Germany's rate (" + num(m.moreBirths * 100) + "% more). It leaves out everything else that would have changed."),
    });
  }

  function menKpis() {
    const g = AGES.all;
    const m = D().men;
    const i = 1916 - m.from;
    return [
      { label: "Men aged 18 to 45", value: num(menOf("deu", g) / menOf("fra", g), 1) + " to 1", meta: mil(menOf("deu", g)) + " in Germany and " + mil(menOf("fra", g)) + " in France on the eve of war" },
      { label: "Frenchmen born in 1916", value: num(m.fra[i]), meta: "still alive in 1938, against " + num(m.deu[i]) + " Germans: the smallest French class of its time" },
      { label: "Called up in 1937", value: "121,000", meta: "expected by a French general in 1936, half the usual 240,000. He put Germany's yearly classes at 400,000 or more" },
      { label: "Children per woman 1921 to 1938", value: num(average(D().tfr.fra, 1921, 1938), 2), meta: "in France, more than in Germany (" + num(average(D().tfr.deu, 1921, 1938), 2) + ") or the UK (" + num(average(D().tfr.gbr, 1921, 1938), 2) + ")" },
    ];
  }

  function menPage() {
    return (
      introHtml(`When war came in 1939 Germany had about two men of military age for every Frenchman. The main cause was not the years between the wars:
        from 1923 to 1934 French women had slightly <b>more</b> children than German women. It was decided earlier. The men who fought in 1939 and 1940 were mostly born
        before 1920, when Germany had more than twice as many babies as France. Then World War I halved French births, and those missing babies were the missing
        20 to 24 year olds of 1939. The army called them the lean years, and <a href="https://www.foreignaffairs.com/articles/france/1936-04-01/french-army-1936" target="_blank" rel="noopener">went
        back to two years of military service</a> to fill the gap.`) +
        kpisHtml("men") +
        cardHtml("men", "Men in France and Germany by year of birth, 1890 to 1925", {
          top: segmentedHtml("men", "Highlight men aged", Object.entries(AGES).map(([value, a]) => ({ value, label: a.label })), state.men),
          after: '<p class="ff-answer" id="ff-men-answer" aria-live="polite"></p>',
        }) +
        '<div class="sg-charts">' +
        cardHtml("births", "Births in France, Germany and the UK, 1880 to 1944", {
          top: segmentedHtml("births", "Show", [{ value: "births", label: "Births a year" }, { value: "tfr", label: "Children per woman" }], state.births),
        }) +
        cardHtml("gap", "Men aged 20 to 39 in France and Germany before each world war", { tall: true }) +
        "</div>"
    );
  }

  /* ---------- Part 3: after 1945 ---------- */

  const BIG5 = ["fra", "deu", "gbr", "ita", "esp"];

  function drawAfter(animate) {
    drawLines("after", BIG5, (id) => D().tfr[id], {
      xMin: 1946, xMax: 2025, xStep: 10, wars: false,
      yMin: 1, yMax: 3.25, yStep: 0.5,
      yTick: (v) => num(v, 1),
      format: (v) => num(v, 2),
      short: (v) => num(v, 2),
      refs: [{ y: 2.1, color: Dash.chartTheme().textSecondary }],
    }, animate);
    fillCard("after", {
      title: "Children per woman since 1946",
      sub: "France and the four other big countries of Western Europe. Dashed: 2.1, enough for each generation to replace itself. The scale starts at 1.",
      legend: lineKeys(BIG5),
      source: sourceHtml([SRC.insee, SRC.bib, SRC.destatis, SRC.hfd, SRC.wuk], "1946 to 2025 (UK to 2024, Italy and Spain to 2023)", "Germany is East and West together. The UK is England and Wales before 1950, and Italy starts in 1950. The latest French years are provisional.", true),
    });
  }

  function drawFamily(animate) {
    const names = { gbr: "England" };
    drawLines("family", BIG5, (id) => D().completed[id], {
      names, xMin: 1931, xMax: 1975, xStep: 10, wars: false,
      yMin: 1, yMax: 3, yStep: 0.5,
      yTick: (v) => num(v, 1),
      format: (v) => num(v, 2) + " children",
      short: (v) => num(v, 2),
      when: (x) => "Women born in " + x,
      refs: [{ y: 2.1, color: Dash.chartTheme().textSecondary }],
    }, animate);
    fillCard("family", {
      title: "How many children women ended up having",
      sub: "By the year the mother was born. This is the real family size, once her childbearing years are over. Dashed: 2.1.",
      legend: lineKeys(BIG5, { gbr: "England and Wales" }),
      source: sourceHtml([SRC.cohort], "women born 1931 to 1974", "Each line covers the years the database has for that country.", true),
    });
  }

  function drawSwap(animate) {
    drawLines("swap", ["fra", "deu"], (id) => D().births[id].map((r) => [r[0], r[1] / 1e6]), {
      xMin: 1946, xMax: 2025, xStep: 10, wars: false,
      yMax: 1.5, yStep: 0.25,
      yTick: (v) => (v ? num(v, 2) + "m" : "0"),
      format: (v) => num(v * 1e6) + " births",
      short: (v) => num(v, 2) + "m",
    }, animate);
    fillCard("swap", {
      title: "Births each year, France and Germany",
      sub: "Millions of babies. France had more than Germany every year from 2000 to 2015, with about 20 million fewer people.",
      legend: lineKeys(["fra", "deu"]),
      source: sourceHtml([SRC.insee, SRC.destatis, SRC.wde], "1946 to 2025", "France without its overseas departments. Germany is East and West together.", true),
    });
  }

  function afterKpis() {
    const t = D().tfr;
    const c = D().completed;
    const avg = (id) => num(average(t[id], 1950, 2023), 2);
    return [
      { label: "Average 1950 to 2023", value: avg("fra"), meta: "children per woman in France. UK " + avg("gbr") + ", Spain " + avg("esp") + ", Italy " + avg("ita") + ", Germany " + avg("deu") },
      { label: "Women born in 1965", value: num(at(c.fra, 1965), 2), meta: "children each in France, against " + num(at(c.gbr, 1965), 2) + " in England and Wales, " + num(at(c.ita, 1965), 2) + " in Italy and " + num(at(c.deu, 1965), 2) + " in Germany" },
      { label: "Baby boom peak", value: num(at(t.fra, 1947), 2), meta: "children per woman in 1947, up from " + num(at(t.fra, 1938), 2) + " in 1938" },
      { label: "France in 2025", value: num(at(t.fra, 2025), 2), meta: "the lowest since 1917, and still above Germany's " + num(at(t.deu, 2025), 2) },
    ];
  }

  const LAWS = [
    ["1920", "Higher income tax for unmarried and childless people, and a ban on contraception."],
    ["1932", "The Landry law: employers in industry and trade must pay family allowances to workers with at least two young children."],
    ["1938", "The allowances are extended to farming."],
    ["1939", "The Family Code: a bonus for the first child, and allowances for workers with two or more. Two years earlier the politician Paul Reynaud had warned: “As far as numbers are concerned we are beaten.”"],
    ["1945", "The family quotient: income tax is worked out per family member, so each child cuts the bill."],
  ];

  const lawsHtml = () => `
      <section class="card sg-card" aria-labelledby="ff-laws-title">
        <div class="card-head"><div class="card-title">
          <h2 id="ff-laws-title">What France did about it</h2>
          <p class="card-sub">Laws meant to raise births. Researchers tie the ones before the war to fear of a more populous Germany.</p>
        </div></div>
        <dl class="ff-laws">${LAWS.map(([y, text]) => "<dt>" + y + "</dt><dd>" + esc(text) + "</dd>").join("")}</dl>
        <p class="sg-source"><span><b>Source:</b> <a href="${SRC.policy.url}" target="_blank" rel="noopener">${esc(SRC.policy.text)}</a> · <a href="${SRC.chen.url}" target="_blank" rel="noopener">${esc(SRC.chen.text)}</a>.
          How much the laws helped is not settled: Chen calls the evidence on the tax breaks mixed, and the UK had a baby boom too.</span></p>
      </section>`;

  function afterPage() {
    return (
      introHtml(`After the war the roles were swapped. French births jumped in 1946 and stayed high for almost thirty years. Like everywhere else they fell after 1964, but in France the
        fall stopped at about 1.8 children per woman in the mid-1970s, while Germany, and later Italy and Spain, dropped to 1.5 or less. France has had the
        most children per woman of these five countries every year since 1998. It was not always on top: Spain was ahead from 1964 to 1983, and the UK in much of the 1960s and early 1990s. Since 2014 France
        has been falling again too.`) +
        kpisHtml("after") +
        cardHtml("after", "Children per woman in five European countries since 1946") +
        '<div class="sg-charts">' +
        cardHtml("family", "Completed family size by the mother's year of birth") +
        cardHtml("swap", "Births each year in France and Germany since 1946") +
        "</div>" +
        lawsHtml()
    );
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastMode = null;
  const charts = new Map();
  const state = { fert: "tfr", pop: "people", men: "all", births: "births" };
  const $ = (id) => root.querySelector("#ff-" + id);

  // The parts of the page, top to bottom.
  const PARTS = [
    { id: "early", name: "A century early", html: earlyPage, kpis: earlyKpis, draw: [drawFert, drawStart, drawPop], wire: { fert: drawFert, pop: drawPop } },
    { id: "men", name: "Men in 1939", html: menPage, kpis: menKpis, draw: [drawMen, drawBirths, drawGap], wire: { men: drawMen, births: drawBirths } },
    { id: "after", name: "After 1945", html: afterPage, kpis: afterKpis, draw: [drawAfter, drawFamily, drawSwap], wire: {} },
  ];

  const partHtml = (part, i) => `
      <section class="td-section" id="ff-sec-${part.id}" aria-labelledby="ff-sec-${part.id}-name">
        <p class="td-step wt-control-label" id="ff-sec-${part.id}-name">${i + 1} · ${esc(part.name)}</p>
        ${part.html()}
      </section>`;

  const pageHtml = () => `
      <div class="sg-page wt-page bm-page td-page ff-page">
        ${introHtml(`France was the first big country in Europe where families got smaller. How early was it, what did it mean when war came in 1939,
          and how did France end up with more children per woman than its neighbours?`)}
        <nav class="td-toc" aria-label="On this page">
          <span class="wt-control-label">On this page</span>
          ${PARTS.map((part, i) => '<a href="#" data-jump="' + part.id + '">' + (i + 1) + " · " + esc(part.name) + "</a>").join("")}
        </nav>
        ${PARTS.map(partHtml).join("")}
      </div>`;

  // "On this page" links scroll to their part. The address bar's # is used for
  // the page itself, so the links don't change it.
  function wireJumps() {
    root.querySelectorAll("a[data-jump]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        $("sec-" + a.dataset.jump).scrollIntoView({ behavior: Dash.motion.reduced() ? "auto" : "smooth", block: "start" });
      })
    );
  }

  // `topicId` is "france-fertility"; old links to the former tabs
  // (#topic=france-fertility-men …) are sent here by Dash.TOPIC_ALIASES.
  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    if (mode === lastMode && charts.size) return; // nothing changed
    // Animate the first time the page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && lastMode === null;
    lastMode = mode;
    charts.forEach((c) => c.destroy());
    charts.clear();
    root.innerHTML = pageHtml();
    PARTS.forEach((part) => {
      $("kpis-" + part.id).innerHTML = part.kpis().map(kpiHtml).join("");
      part.draw.forEach((draw) => draw(animate));
      Object.entries(part.wire).forEach(([id, draw]) => wireSegmented(id, draw));
    });
    wireJumps();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // Draws the page into `container`.
  Dash.franceFertility = { render };
})();
