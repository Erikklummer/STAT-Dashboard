/*
 * housing-immigration.js — Housing > Immigration location: where the
 * immigrants who come to Denmark for work settle, and if it is enough to push
 * home prices up (Erik, 1 January 2027: "if the majority of them are
 * establishing themselves in Copenhagen, that … would be enough to pressure
 * the housing market").
 *
 * First a 3D block map with five numbers of its own (js/housing-blocks.js,
 * make()). It has no close-up like Housing > Map's (Erik, the same night: "that
 * zoom in level is not necessary"): click a municipality and its graphs come up
 * beside the map, with who moves in and out, from the rest of Denmark and from
 * abroad (panelHtml(), drawPanel()). Under it four key numbers, the answer in
 * words, and three graphs. Numbers: js/data/housing-immigration.js, and
 * housing-immigration-moves.js for the municipalities' graphs
 * (tools/build-housing-immigration.js). The texts are written from them.
 *
 * "Came for work" = the first residence permit was for work. People from the
 * Nordic countries need no permit, so nobody knows why they came.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_IMMIGRATION;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const plus = (n, d = 0) => (n > 0 ? "+" : n < 0 ? "−" : "") + num(Math.abs(n), d);
  const pct = (part, all) => num((100 * part) / all) + "%";
  const color = (name) => Dash.cssColor(name) || "#888";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sum = (l) => l.reduce((a, b) => a + b, 0);

  /* ---------- The numbers ---------- */

  // In "work" and "all": 2021 is number 1, 2026 number 6; in "pop": 1 and 3.
  const fresh = (d) => d.work[6] - d.work[1]; // more of them than five years before
  const all5 = (d) => d.all[6] - d.all[1]; // the same, immigrants of every kind
  const grown = (d) => d.pop[3] - d.pop[1]; // more inhabitants
  const freshPer = (d) => (1000 * fresh(d)) / d.pop[1];
  const nowPer = (d) => (1000 * d.work[6]) / d.pop[3];
  const perHome = (d) => grown(d) / d.built;
  const of = (m) => D().munis[m.code];
  const FLATS = new Set(["kbh", "frederiksberg", "aarhus", "aalborg", "odense"]);
  const people = (n) => num(n) + (n === 1 ? " person" : " people");

  // The five maps. What each part means: STATS in js/housing-blocks.js.
  const STATS = [
    {
      id: "fresh",
      ramp: "price",
      label: "New since 2021",
      title: "New immigrants who came for work, in five years",
      sub: "How many more people who came to Denmark for work live in each municipality than on 1 January 2021",
      key: "More people who came for work, 2021 to 2026",
      breaks: [75, 150, 300, 600, 1200, 2500],
      muni: (m) => fresh(of(m)),
      tall: (v) => (0.95 * Math.max(0, v)) / 10120,
      text: (v) => plus(v),
      tick: (v) => num(v),
      more: (m) => [["Living there now", num(of(m).work[6])], ["Of all new ones in Denmark", num((100 * fresh(of(m))) / fresh(D().all), 1) + "%"]],
    },
    {
      id: "freshper",
      ramp: "ratio",
      label: "Per 1,000 residents",
      title: "New immigrants who came for work, per 1,000 residents",
      sub: "The same people, against how many lived in the municipality in 2021",
      key: "New work immigrants per 1,000 residents",
      breaks: [2, 4, 6, 10, 15, 25],
      muni: (m) => freshPer(of(m)),
      tall: (v) => (0.8 * Math.max(0, v)) / 43.7,
      text: (v) => num(v, 1),
      tick: (v) => num(v),
      more: (m) => [["New work immigrants", plus(fresh(of(m)))], ["Residents in 2021", num(of(m).pop[1])]],
    },
    {
      id: "nowper",
      ramp: "days",
      label: "Living there now",
      title: "Everyone who came for work, per 1,000 residents",
      sub: "Immigrants whose first residence permit was for work, 1 January 2026, whenever they came",
      key: "People who came for work, per 1,000 residents",
      breaks: [15, 20, 25, 35, 45, 60],
      muni: (m) => nowPer(of(m)),
      tall: (v) => (0.75 * v) / 83.3,
      text: (v) => num(v, 1),
      tick: (v) => num(v),
      more: (m) => [["People who came for work", num(of(m).work[6])], ["EU citizens of them", pct(of(m).eu[1], of(m).work[6])], ["Immigrants of every kind", num(of(m).all[6])]],
    },
    {
      id: "perhome",
      ramp: "extra",
      label: "Residents per new home",
      title: "New residents for every new home",
      sub: "Growth in all residents, 2021 to 2026, divided by homes completed. Red: more than the 2.1 people who live in a Danish home on average",
      key: "New residents per new home",
      breaks: [0, 1, 2.1, 2.25, 2.4, 2.6],
      labels: ["Fewer residents", "0 to 1", "1 to 2.1", "2.1 to 2.25", "2.25 to 2.4", "2.4 to 2.6", "2.6 or more"],
      muni: (m) => perHome(of(m)),
      tall: (v) => (0.75 * Math.max(0, v)) / 2.95,
      text: (v) => (v <= 0 ? "None, fewer residents" : num(v, 1)),
      tick: (v) => num(v, v % 1 ? (v * 10) % 1 ? 2 : 1 : 0),
      more: (m) => [["Residents since 2021", plus(grown(of(m)))], ["Homes completed", num(of(m).built)]],
    },
    {
      id: "rise",
      ramp: "since",
      label: "Home prices",
      title: "How much home prices have risen since 2020",
      sub: "Sale price per m², the four quarters up to Q3 2026 against 2020, not adjusted for inflation",
      key: "Rise in the sale price per m², %",
      breaks: [5, 10, 20, 30, 40, 50],
      muni: (m) => of(m).price,
      tall: (v) => (0.8 * Math.max(0, v)) / 70.1,
      text: (v) => plus(v) + "%",
      tick: (v) => num(v),
      more: (m) => [["Homes counted", m.flat ? "apartments" : "houses"], ["New work immigrants", plus(fresh(of(m)))]],
    },
  ];

  const TABLE = (id) => '<a href="https://www.statbank.dk/' + id + '" target="_blank" rel="noopener">' + id + "</a>";
  const FD = '<a href="https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM010" target="_blank" rel="noopener">Finans Danmark BM010</a>';
  const CAME = "Came for work means that the first residence permit was for work. People from the other Nordic countries need no permit, so they aren't in it, and neither are husbands, wives and children who came along.";
  const source = (html) => '<p class="sg-source"><span class="sg-badge is-exact" title="Worked out from the source\'s own numbers">Exact numbers</span><span>' + html + "</span></p>";
  const SOURCES = {
    fresh: "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + ". <b>Period:</b> 1 January 2021 to 1 January 2026. " + CAME + " It is the change in how many live there, so those who left again or moved within Denmark are taken off.",
    nowper: "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ". <b>Period:</b> 1 January 2026. " + CAME,
    perhome: "<b>Source:</b> Statistics Denmark " + TABLE("FOLK1E") + " (residents) and " + TABLE("BYGV33") + " (homes completed). <b>Period:</b> 1 January 2021 to 1 January 2026. Homes that were torn down or stand empty aren't counted, and the newest homes can be reported late.",
    rise: "<b>Source:</b> " + FD + ". <b>Period:</b> the average of 2020 against Q4 2025 to Q3 2026. Houses, but apartments in Copenhagen, Frederiksberg, Aarhus, Aalborg and Odense. On small islands a few sales move the number a lot.",
  };
  SOURCES.freshper = SOURCES.fresh.replace(TABLE("INDOPH1") + ".", TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ".");

  /* ---------- Page ---------- */

  const MOVES_V = 2; // raise it when js/data/housing-immigration-moves.js changes
  let root = null, map = null, engine = null, area = null, charts = [], own = [], lastMode = null;
  let since = false; // the panel's graphs: each year, or added up since 2019 (Erik, 2 January 2027)
  const $ = (q) => root.querySelector(q);
  const capital = () => Object.values(D().munis).filter((m) => m.capital);
  const nameOf = (code) => engine.munis().find((m) => m.code === code).name;
  const S = () => STATS.find((s) => s.id === (map ? map.stat() : STATS[0].id));

  const kpi = (label, value, meta) => '<div class="kpi"><span class="kpi-label">' + esc(label) + '</span><span class="kpi-value">' + esc(value) + '</span><p class="kpi-meta">' + esc(meta) + "</p></div>";
  function kpisHtml() {
    const A = D().all, K = D().munis.kbh, big = capital(), new5 = sum(big.map(fresh));
    return [
      kpi("New work immigrants in Denmark", plus(fresh(A)), "in five years. " + num(A.work[6]) + " people who came for work lived here on 1 January 2026"),
      kpi("Settled in the City of Copenhagen", pct(fresh(K), fresh(A)), num(fresh(K)) + " of them. The city has " + pct(K.pop[3], A.pop[3]) + " of Denmark's residents"),
      kpi("Settled in Greater Copenhagen", pct(new5, fresh(A)), num(new5) + " with the 16 municipalities around the city, which took more than the city itself"),
      kpi("Copenhagen's growth from abroad", plus(sum(K.abroad.slice(5))), "net moves from abroad, 2021 to 2025. The city grew by " + num(grown(K)) + " in all"),
    ].join("");
  }

  const card = (id, title, sub, legend, src) => `
    <section class="card sg-card" id="hi-${id}-card" aria-labelledby="hi-${id}-title">
      <div class="card-head"><div class="card-title"><h2 id="hi-${id}-title">${title}</h2><p class="card-sub">${sub}</p></div></div>
      ${legend ? '<p class="chart-legend wt-legend">' + legend.map(([c, t]) => '<span><i class="hs-key" style="background:' + (c[0] === "-" ? "var(" + c + ")" : c) + '"></i>' + t + "</span>").join("") + "</p>" : ""}
      <div class="sg-chart"><canvas id="hi-${id}" role="img"></canvas></div>
      ${source(src)}
    </section>`;

  function answerHtml() {
    const A = D().all, K = D().munis.kbh;
    const link = (url, t) => '<a href="' + url + '" target="_blank" rel="noopener">' + t + "</a>";
    const workPart = (100 * fresh(K)) / K.pop[1], allPart = (100 * all5(K)) / K.pop[1];
    return `
      <section class="card sg-card hi-answer" aria-labelledby="hi-answer-title">
        <h2 id="hi-answer-title">Is it enough to push Copenhagen's home prices up?</h2>
        <p class="hi-lead">Immigration pushes prices up, but it is far from enough to explain the whole rise.</p>
        <div class="hi-columns">
          <div><h3>Why it matters</h3>
            <p>The City of Copenhagen grew by ${num(grown(K))} people in five years. Immigrants of every kind, not only workers, were ${num(all5(K))} of them, or ${pct(all5(K), grown(K))}. More people move out to the rest of Denmark than in, so without net moves from abroad the city would hardly have grown.</p>
            <p>${link("https://www.nationalbanken.dk/da/viden-og-nyheder/publikationer-og-taler/analyse/2025/et-boligmarked-i-to-tempi", "Danmarks Nationalbank")} reached the same conclusion in November 2025: immigration has raised demand for homes in Copenhagen and helped push prices up.</p></div>
          <div><h3>Why it isn't the whole story</h3>
            <p>New work immigrants equal ${num(workPart, 1)}% of the city's residents in 2021, and all new immigrants ${num(allPart, 1)}%. ${link("https://repository.upenn.edu/real-estate_papers/69", "A study of American cities")} found that immigration of 1% of a city's population goes with about 1% higher rents and home prices. By that rule, all immigration would explain about ${num(allPart)} points of the ${num(K.price)}% rise in apartment prices.</p>
            <p>The timing doesn't fit either. Net moves from abroad peaked in 2022, the year apartment prices fell. Nationalbanken also points to higher incomes, lower interest rates and few homes for sale.</p></div>
          <div><h3>What about the last year?</h3>
            <p>In 2025, ${num(A.abroad)} more people moved to Denmark than left. ${num(K.abroad.at(-1))} of them, or ${pct(K.abroad.at(-1), A.abroad)}, were in the City of Copenhagen. Those who came for work rose by ${num(A.work[6] - A.work[5])} in the country and ${num(K.work[6] - K.work[5])} in the city.</p>
            <p>The pressure is highest in the suburbs. Vallensbæk, Glostrup and Ishøj got more than 2.6 new residents for every new home, against ${num(perHome(K), 1)} in the city.</p></div>
        </div>
      </section>`;
  }

  function pageHtml() {
    const munis = engine.munis().slice().sort((a, b) => a.name.localeCompare(b.name, "da"));
    return `
      <div class="sg-page hs-page hs-map-page hs-blocks-page hi-page">
        <div class="hs-layout">
          <section class="card sg-card hs-map-card" aria-labelledby="hi-map-title">
            <div class="hi-split">
              <div class="hs-map-wrap" id="hi-map"></div>
              <section class="hi-panel" id="hi-panel" aria-labelledby="hi-panel-title" hidden></section>
            </div>
            <div class="hs-map-foot">
              <div class="card-title" aria-live="polite"><h2 id="hi-map-title"></h2><p class="card-sub" id="hi-map-sub"></p></div>
              <div class="hs-map-tools">
                <div class="segmented hi-stats" role="group" aria-label="What the blocks show">${STATS.map((s) => '<button type="button" data-stat="' + s.id + '">' + esc(s.label) + "</button>").join("")}</div>
                <div class="segmented"><button type="button" data-do-play aria-pressed="false">Play all</button></div>
                <span class="select-button hs-area-select"><select id="hi-area" aria-label="Show a municipality's graphs"><option value="">All of Denmark</option>${munis.map((m) => '<option value="' + m.code + '">' + esc(m.name) + "</option>").join("")}</select>${Dash.icon("chevron")}</span>
                <div class="segmented"><button type="button" data-full aria-pressed="false">Full screen</button></div>
              </div>
            </div>
          </section>
        </div>
        <div id="hi-map-source"></div>
        <div class="kpis wt-kpis">${kpisHtml()}</div>
        ${answerHtml()}
        <div class="sg-charts hi-charts">
          ${card("share", "Nearly half settle in Greater Copenhagen, most of them outside the city", "Share of the new work immigrants, against the share of Denmark's residents", [["--accent", "New work immigrants, 2021 to 2026"], ["color-mix(in srgb, var(--series-8) 55%, transparent)", "All residents, 2026"]], "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ". <b>Period:</b> 1 January 2021 to 1 January 2026. Greater Copenhagen is the city and the 16 municipalities Statistics Denmark counts as its surroundings.")}
          ${card("grow", "Copenhagen grows from abroad and from births", "City of Copenhagen, people a year", [["--accent", "Net moves from abroad"], ["--series-3", "Net moves from the rest of Denmark"], ["color-mix(in srgb, var(--series-8) 55%, transparent)", "Births minus deaths"], ["--text", "Growth in all"]], "<b>Source:</b> Statistics Denmark " + TABLE("BEV107") + ". <b>Period:</b> 2016 to 2025. Moves from abroad count everyone, also students and Danes coming home.")}
          ${card("link", "Prices rise a little more where they settle", "", [["--accent", "Greater Copenhagen"], ["--series-8", "The rest of Denmark"]], "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ", " + FD + ". <b>Period:</b> immigrants 1 January 2021 to 2026, prices 2020 to the four quarters up to Q3 2026. Læsø is left out because too few homes are sold there. Two things that rise together don't have to cause each other: jobs attract both immigrants and Danish buyers.")}
        </div>
      </div>`;
  }

  /* ---------- The map ---------- */

  // The title and the line under it: the number on show.
  function write() {
    const s = S();
    $("#hi-map-title").textContent = s.title;
    $("#hi-map-sub").textContent = s.sub + ".";
    root.querySelectorAll("[data-stat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.stat === s.id)));
    $("#hi-area").value = area || "";
    $("#hi-map-source").innerHTML = source(SOURCES[s.id] + " Land: OpenStreetMap contributors, via OpenFreeMap.");
    if (map) map.label("Denmark in 3D blocks: " + s.title + ". Arrow keys move it, plus and minus zoom, Shift and arrow keys turn it. The list under it shows a municipality's graphs.");
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === "housing-immigration"));
  }
  // A municipality: marked on the map, its graphs beside it.
  function go(code) {
    if (code === area) return;
    area = code;
    fill(true);
    if (map) map.open(code, []);
    write();
  }
  function out() {
    area = null;
    fill();
    if (map) map.close();
    write();
  }
  function startMap() {
    const stage = $("#hi-map"), play = $("[data-do-play]"), full = $("[data-full]"), box = $(".hs-map-card");
    map = engine.mount(stage, {
      area: go,
      out,
      homes: () => [],
      home() {},
      homeTip: () => "",
      outline: () => [],
      areaTip: (code) => "<b>" + esc(nameOf(code)) + "</b>",
      world() {},
      stat: write,
      playing(on) {
        play.setAttribute("aria-pressed", String(on));
        play.textContent = on ? "Stop" : "Play all";
      },
    });
    root.querySelector(".hi-stats").addEventListener("click", (e) => {
      const b = e.target.closest("[data-stat]");
      if (b) map.pick(b.dataset.stat);
    });
    play.addEventListener("click", () => map.play(!map.playing()));
    $("#hi-area").addEventListener("change", (e) => (e.target.value ? go(e.target.value) : out()));
    $("#hi-panel").addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return (out(), map.focus());
      const b = e.target.closest("[data-since]"), panel = $("#hi-panel"), at = panel.scrollTop;
      if (!b || !!b.dataset.since === since) return;
      since = !since;
      fill(true);
      panel.scrollTop = at; // the same graph, the other way
      panel.querySelector('[data-since][aria-pressed="true"]').focus({ preventScroll: true });
      write();
    });
    full.addEventListener("click", () => {
      if (document.fullscreenElement === box) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    });
    box.addEventListener("fullscreenchange", () => {
      const on = document.fullscreenElement === box;
      box.classList.toggle("is-full", on);
      full.setAttribute("aria-pressed", String(on));
      full.textContent = on ? "Exit full screen" : "Full screen";
    });
    new MutationObserver(() => map.repaint(null)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
  }

  /* ---------- The graphs ---------- */

  const place = (label, list) => ({ label, fresh: (100 * sum(list.map(fresh))) / fresh(D().all), pop: (100 * sum(list.map((d) => d.pop[3]))) / D().all.pop[3], n: sum(list.map(fresh)) });
  function places() {
    const M = D().munis, big = new Set(["kbh", "aarhus", "odense", "aalborg"]);
    const rest = Object.entries(M).filter(([code, d]) => !d.capital && !big.has(code)).map(([, d]) => d);
    return [
      place("City of Copenhagen", [M.kbh]),
      place("16 municipalities around it", capital().filter((d) => d !== M.kbh)),
      place("Aarhus", [M.aarhus]),
      place("Odense", [M.odense]),
      place("Aalborg", [M.aalborg]),
      place("The other 78 municipalities", rest),
    ];
  }
  // Pearson's r: how well two lists follow each other, 0 = not at all, 1 = exactly.
  function follow(pairs) {
    const mean = (i) => sum(pairs.map((p) => p[i])) / pairs.length, a = mean(0), b = mean(1);
    return sum(pairs.map((p) => (p[0] - a) * (p[1] - b))) / Math.sqrt(sum(pairs.map((p) => (p[0] - a) ** 2)) * sum(pairs.map((p) => (p[1] - b) ** 2)));
  }

  // Writes the numbers at the end of bars, and names at some dots.
  const notes = {
    id: "hiNotes",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.write) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "500 12px " + Dash.chartFont().family;
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      o.write(chart, (t, x, y, colour, align = "left") => {
        ctx.textAlign = align;
        ctx.lineWidth = 4;
        ctx.strokeStyle = o.paper;
        ctx.strokeText(t, x, y);
        ctx.fillStyle = colour;
        ctx.fillText(t, x, y);
      });
      ctx.restore();
    },
  };

  // What every graph shares: the colours now, and how axes look.
  function style(animate) {
    const p = Dash.chartTheme(), ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    return {
      p, ticks, words: { ...ticks, font: Dash.chartFont() }, accent: color("--accent"), blue: color("--series-3"), grey: color("--series-8"), paper: color("--panel"), text: color("--text"),
      base: { responsive: true, maintainAspectRatio: false, animation: animate ? { duration: 700, easing: "easeOutQuart" } : false },
    };
  }
  const maker = (list) => (id, label, cfg) => {
    const el = $("#hi-" + id);
    el.setAttribute("aria-label", label);
    list.push(new window.Chart(el, cfg));
  };
  // Years along the bottom, people up (moving in) and down (moving out), and a line for the two together.
  // end: writes where the line ends.
  function byYear(years, bars, line, base, tip, end) {
    const { p, ticks, text, paper } = style();
    return {
      type: "bar",
      data: {
        labels: years,
        datasets: [
          ...bars.map(([label, data, c]) => ({ type: "bar", label, data, backgroundColor: c, stack: "a", order: 1, categoryPercentage: 0.82, barPercentage: 0.9 })),
          ...(line ? [{ type: "line", label: line[0], data: line[1], borderColor: text, backgroundColor: text, borderWidth: 2, pointRadius: years.length > 12 ? 2 : 3, order: 0 }] : []),
        ],
      },
      options: {
        ...base, interaction: { mode: "index", intersect: false }, layout: { padding: { right: end ? 58 : 0 } },
        scales: {
          x: { stacked: true, grid: { display: false }, border: { display: false }, ticks: { ...ticks, maxRotation: 0, autoSkipPadding: 12 } },
          y: { stacked: true, grid: { color: (c) => (c.tick.value === 0 ? p.textSecondary : p.grid), drawTicks: false }, border: { display: false }, ticks: { ...ticks, maxTicksLimit: 7, callback: (v) => (v % 1 ? "" : num(v)) } },
        },
        plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (i) => " " + i.dataset.label + ": " + (tip ? tip(i.raw) : plus(i.raw)) } },
          hiNotes: end ? { paper, write: (c, put) => { const dot = c.getDatasetMeta(bars.length).data.at(-1), bar = c.getDatasetMeta(0).data.at(-1); put(plus(line[1].at(-1)), bar.x + bar.width / 2 + 7, dot.y, text); } } : {},
        },
      },
      plugins: end ? [notes] : [],
    };
  }
  function growth(abroad, inside, births, from, base, end) {
    const { accent, blue, grey } = style(), years = abroad.map((_, i) => from + i), total = years.map((_, i) => abroad[i] + inside[i] + births[i]);
    return [
      (end ? "People, added up since 1 January 2019. " : "People a year. ") + years.map((y, i) => y + ": " + plus(abroad[i]) + " from abroad, " + plus(inside[i]) + " from the rest of Denmark, " + plus(births[i]) + " from births minus deaths").join(". "),
      byYear(years, [["Net moves from abroad", abroad, accent], ["Net moves from the rest of Denmark", inside, blue], ["Births minus deaths", births, Dash.withAlpha(grey, 0.55)]], ["In all", total], base, null, end),
    ];
  }

  /* ---------- A municipality's own graphs ---------- */

  const MV = () => Dash.HOUSING_IMMIGRATION_MOVES;
  const last5 = (l) => sum(l.slice(-5));
  const less = (a, b) => a.map((v, i) => v - b[i]);
  const NET = { inside: (o) => less(o.in, o.out), abroad: (o) => less(o.came, o.left) };
  const FROM19 = 13; // 2019 in the lists that begin in 2006
  const last = (l) => (since ? sum(l.slice(FROM19)) : last5(l)); // since 1 January 2019, or the last five years
  const added = (l) => l.slice(FROM19).reduce((to, v) => [...to, (to.at(-1) || 0) + v], []);
  const per1000 = (kind, o) => (1000 * last(NET[kind](o))) / o.pop[since ? FROM19 : 15]; // the residents when it begins
  function rank(kind, code) { // 1 = most people won for its size
    return 1 + Object.keys(MV()).filter((k) => per1000(kind, MV()[k]) > per1000(kind, MV()[code])).length;
  }
  const WHY19 = 11; // 2019 in the lists of permits, which begin in 2008
  const WHY = [["Work", "--accent"], ["Study", "--series-3"], ["Family", "--series-10"], ["Refugees and their families", "--series-7"], ["Nordic citizens (need no permit)", "--series-12"], ["Other", "--series-8"]];

  function panelHtml(code) {
    const o = MV()[code], d = D().munis[code], name = esc(nameOf(code)), span = since ? "2019 to 2025" : "2021 to 2025";
    const moved = (kind, into, from) => {
      const n = last(NET[kind](o)), more = n ? num(Math.abs(n)) + " more people moved " + (n > 0 ? "in than out" : "out than in") : "as many people moved in as out";
      return (since ? "Since 1 January 2019, " + num(last(into)) + " people moved in and " + num(last(from)) + " moved out: " + more.replace(/people moved /, "") : "From 2021 to 2025, " + more) + ". That is " + plus(per1000(kind, o), 1) + " per 1,000 residents, number " + rank(kind, code) + " of the 98 municipalities counted from the highest";
    };
    const pale = (c, n = 45) => "color-mix(in srgb, var(" + c + ") " + n + "%, transparent)", bev = "<b>Source:</b> Statistics Denmark " + TABLE("BEV107") + ". <b>Period:</b> " + (since ? "1 January 2019 to the end of 2025, each year added to the ones before." : "2006 to 2025.");
    const twice = since ? " Someone who moved twice counts twice." : "";
    const grew = grown(d), parts = [NET.abroad(o), NET.inside(o), o.births].map(last), all = sum(parts), why = o.why.map((w) => w[18] - w[WHY19]);
    const danes = since ? o.danes19 : o.danes, change = (n) => num(Math.abs(n)) + (n < 0 ? " fewer" : " more") + " than in " + (since ? 2019 : 2021);
    const off = d.pop[3] - o.pop[FROM19] - all; // Statistics Denmark corrects its registers a little
    const button = (on, t) => '<button type="button" data-since="' + (on ? 1 : "") + '" aria-pressed="' + (on === since) + '">' + t + "</button>";
    return `
      <header class="hi-panel-head">
        <div class="card-title"><h2 id="hi-panel-title" tabindex="-1">${name}</h2>
          <p class="card-sub">${people(d.pop[3])} live here, ${change(d.pop[3] - (since ? o.pop[FROM19] : d.pop[1]))}. ${num(d.work[6])} of them came to Denmark for work, ${change(since ? why[0] : fresh(d))}.</p></div>
        <button type="button" class="icon-button" data-close aria-label="Close ${name}'s graphs" title="Close">${Dash.icon("close")}</button>
        <div class="segmented" role="group" aria-label="What the graphs show">${button(false, "Each year")}${button(true, "Added up since 2019")}</div>
      </header>
      <div class="hi-own">
        ${card("m-grow", since ? "How much " + name + " has " + (all < 0 ? "shrunk" : "grown") + " since 2019" : grew > 0 ? "What makes " + name + " grow" : "Why " + name + " isn't growing", (since ? "Since 1 January 2019: " + plus(all) + " people in all, " : "From 2021 to 2025: ") + plus(parts[0]) + " from abroad, " + plus(parts[1]) + " from the rest of Denmark and " + plus(parts[2]) + " from births minus deaths", [["--accent", "Net moves from abroad"], ["--series-3", "Net moves from the rest of Denmark"], [pale("--series-8", 55), "Births minus deaths"], ["--text", since ? "Change in all" : "Growth in all"]], bev + (since && off ? " Statistics Denmark's own corrections, " + plus(off) + " here, are left out." : ""))}
        ${card("m-inside", (since ? "Everyone who moved between " : "Moves between ") + name + " and the rest of Denmark", moved("inside", o.in, o.out), [["--series-3", "Moved in"], [pale("--series-3"), "Moved out"], ["--text", "Difference"]], bev + " Only moves between municipalities, not within one." + twice)}
        ${card("m-abroad", (since ? "Everyone who moved between " : "Moves between ") + name + " and other countries", moved("abroad", o.came, o.left), [["--accent", "Moved in"], [pale("--accent"), "Moved out"], ["--text", "Difference"]], bev + " Everyone who moved, also students, refugees and Danes." + twice)}
        ${card("m-near", "Where in Denmark " + name + " wins and loses people", "Moved in minus moved out, " + span + ": the municipalities with the biggest differences", [["--series-3", "More moved in from there"], [pale("--series-3"), "More moved out to there"]], "<b>Source:</b> Statistics Denmark " + TABLE("FLY66") + ". <b>Period:</b> " + span + ".")}
        ${card("m-far", "Who moves to " + name + " from abroad", "By citizenship, " + span + ": the eight with most moving in. Danish citizens aren't in the graph: " + num(danes[0]) + " moved in and " + num(danes[1]) + " moved out", [["--accent", "Moved in"], [pale("--accent"), "Moved out"]], "<b>Source:</b> Statistics Denmark " + TABLE("VAN1AAR") + " and " + TABLE("VAN2AAR") + ". <b>Period:</b> " + span + ".")}
        ${card("m-why", since ? "More or fewer immigrants in " + name + " since 2019" : "Why immigrants in " + name + " came to Denmark", since ? "Change in how many live here since 1 January 2019, by their first residence permit: " + plus(sum(why)) + " in all, " + plus(why[0]) + " of them for work" : "Immigrants living here on 1 January, by their first residence permit", [...WHY.map(([t, c]) => [c, t]), ...(since ? [["--text", "Change in all"]] : [])], "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + ". <b>Period:</b> " + (since ? "1 January 2019 to 1 January 2026." : "2008 to 2026.") + " Family joined a Dane or an immigrant who isn't a refugee. Ukrainians count as refugees. Other is mostly EU citizens who came for another reason.")}
      </div>`;
  }
  // Shows the panel for the municipality you chose, or takes it away.
  let fetching = null;
  function fill(animate) {
    const panel = $("#hi-panel");
    own.forEach((c) => c.destroy());
    own = [];
    panel.hidden = !area;
    root.querySelector(".hi-split").classList.toggle("is-open", !!area);
    if (!area) return void (panel.innerHTML = "");
    if (!MV()) {
      panel.innerHTML = '<p class="hi-wait" role="status">Loading the graphs…</p>';
      load().then(() => { fill(true); write(); }, () => {
        fetching = null;
        if (area) panel.innerHTML = '<p class="hi-wait" role="status">The graphs couldn\'t load. Check your connection and choose the municipality again.</p>';
      });
      return;
    }
    panel.innerHTML = panelHtml(area);
    panel.scrollTop = 0;
    drawPanel(animate && !Dash.motion.reduced());
  }
  const load = () => (fetching = fetching || new Promise((done, fail) => {
    const el = document.createElement("script");
    el.src = "js/data/housing-immigration-moves.js?v=" + MOVES_V;
    el.onload = done;
    el.onerror = fail;
    document.head.append(el);
  }));
  function drawPanel(animate) {
    if (!area || !MV()) return;
    own.forEach((c) => c.destroy());
    own = [];
    const o = MV()[area], name = nameOf(area), { p, ticks, words, accent, blue, paper, text, base } = style(animate), make = maker(own);
    const years = (since ? o.in.slice(FROM19) : o.in).map((_, i) => (since ? 2019 : 2006) + i), over = since ? added : (l) => l, minus = (l) => l.map((v) => -v), pale = (c) => Dash.withAlpha(c, 0.45);
    make("m-grow", ...growth(over(NET.abroad(o)), over(NET.inside(o)), over(o.births), years[0], base, since));
    const flow = (id, into, from, c, where) =>
      make(id, "Moves between " + name + " and " + where + ". " + years.map((y, i) => y + ": " + num(into[i]) + " in, " + num(from[i]) + " out").join(". "), byYear(years, [["Moved in", into, c], ["Moved out", minus(from), pale(c)]], ["Difference", less(into, from)], base, null, since));
    flow("m-inside", over(o.in), over(o.out), blue, "the rest of Denmark");
    flow("m-abroad", over(o.came), over(o.left), accent, "other countries");

    const across = (labels, datasets, extra, tip, write) => ({
      type: "bar",
      data: { labels, datasets },
      options: {
        ...base, indexAxis: "y", layout: { padding: { right: 40, left: 4 } },
        scales: {
          x: { ...extra, grid: { color: (c) => (c.tick.value === 0 ? p.textSecondary : p.grid), drawTicks: false }, border: { display: false }, ticks: { ...ticks, maxTicksLimit: 6, callback: (v) => (v % 1 ? "" : num(v)) } },
          y: { grid: { display: false }, border: { display: false }, ticks: { ...words, autoSkip: false } },
        },
        plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: tip } }, hiNotes: { paper, write } },
      },
      plugins: [notes],
    });
    const near = (since ? o.near19 : o.near).map(([code, a, b]) => ({ name: nameOf(code), a, b, n: a - b }));
    make("m-near", near.map((q) => q.name + ": " + num(q.a) + " moved in from there, " + num(q.b) + " moved out to there").join(". "), across(
      near.map((q) => q.name),
      [{ label: "Difference", data: near.map((q) => q.n), backgroundColor: near.map((q) => (q.n > 0 ? blue : pale(blue))), barPercentage: 0.9, categoryPercentage: 0.8 }],
      { grace: "14%" },
      (i) => { const q = near[i.dataIndex]; return [" " + num(q.a) + " moved in from there", " " + num(q.b) + " moved out to there"]; },
      (c, put) => c.getDatasetMeta(0).data.forEach((b, i) => { const q = near[i]; put(plus(q.n), b.x + (q.n > 0 ? 6 : -6), b.y, text, q.n > 0 ? "left" : "right"); })
    ));
    const far = since ? o.far19 : o.far;
    make("m-far", far.map(([land, a, b]) => land + ": " + num(a) + " moved in, " + num(b) + " moved out").join(". "), across(
      far.map((q) => q[0]),
      [["Moved in", 1, accent], ["Moved out", 2, pale(accent)]].map(([label, k, c]) => ({ label, data: far.map((q) => q[k]), backgroundColor: c, barPercentage: 0.95, categoryPercentage: 0.78 })),
      { beginAtZero: true },
      (i) => " " + i.dataset.label + ": " + num(i.raw),
      (c, put) => c.getDatasetMeta(0).data.forEach((b, i) => put(num(far[i][1]), b.x + 6, b.y, text))
    ));
    const why = since ? o.why.map((w) => w.slice(WHY19 + 1).map((v) => v - w[WHY19])) : o.why, whyYears = why[0].map((_, i) => (since ? 2020 : 2008) + i);
    make("m-why", WHY.map(([t], k) => t + ": " + num(why[k][0]) + " in " + whyYears[0] + ", " + num(why[k].at(-1)) + " in 2026").join(". "), byYear(whyYears, WHY.map(([t, c], k) => [t, why[k], color(c)]), since ? ["In all", whyYears.map((_, i) => sum(why.map((w) => w[i])))] : null, base, since ? null : (v) => num(v), since));
  }

  function draw(animate) {
    const { p, ticks, words, accent, grey, paper, text, base } = style(animate), make = maker(charts);

    const P = places();
    make("share", P.map((x) => x.label + ": " + num(x.fresh) + "% of the new work immigrants, " + num(x.pop) + "% of all residents").join(". "), {
      type: "bar",
      data: {
        labels: P.map((x) => x.label),
        datasets: [
          { label: "New work immigrants", data: P.map((x) => x.fresh), backgroundColor: accent, barPercentage: 0.9, categoryPercentage: 0.72 },
          { label: "All residents", data: P.map((x) => x.pop), backgroundColor: Dash.withAlpha(grey, 0.55), barPercentage: 0.9, categoryPercentage: 0.72 },
        ],
      },
      options: {
        ...base, indexAxis: "y", layout: { padding: { right: 44 } },
        scales: {
          x: { beginAtZero: true, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: { ...ticks, callback: (v) => v + "%" } },
          y: { grid: { display: false }, border: { display: false }, ticks: words },
        },
        plugins: {
          legend: { display: false },
          tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (i) => " " + i.dataset.label + ": " + num(i.raw, 1) + "%" + (i.datasetIndex ? "" : " (" + num(P[i.dataIndex].n) + " people)") } },
          hiNotes: { paper, write: (c, put) => c.data.datasets.forEach((ds, k) => c.getDatasetMeta(k).data.forEach((b, i) => put(num(ds.data[i]) + "%", b.x + 6, b.y, k ? p.textSecondary : text))) },
        },
      },
      plugins: [notes],
    });

    const K = D().munis.kbh;
    make("grow", ...growth(K.abroad, K.moves, K.births, 2016, base));

    const dots = Object.entries(D().munis).filter(([code, d]) => code !== "laeso" && d.price != null).map(([code, d]) => ({ x: freshPer(d), y: d.price, r: clamp(Math.sqrt(d.pop[3]) / 45, 3, 19), name: nameOf(code), d, flat: FLATS.has(code) }));
    const r = follow(dots.map((q) => [q.x, q.y])), rIn = follow(dots.filter((q) => q.d.capital).map((q) => [q.x, q.y]));
    $("#hi-link-card .card-sub").textContent = "Each dot is a municipality, bigger with more residents. The link is weak (" + num(r, 1) + " on a scale from 0 to 1)" + (rIn < 0.1 ? ", and within Greater Copenhagen there is none" : "");
    const named = new Set(["Copenhagen", "Frederiksberg", "Aarhus", "Aalborg", "Odense", "Høje-Taastrup", "Billund", "Brøndby", "Kalundborg", "Vallensbæk"]);
    const group = (label, list, c) => ({ label, data: list, backgroundColor: Dash.withAlpha(c, 0.55), borderColor: c, borderWidth: 1 });
    make("link", "New work immigrants per 1,000 residents against the rise in home prices, by municipality", {
      type: "bubble",
      data: { datasets: [group("Greater Copenhagen", dots.filter((q) => q.d.capital), accent), group("The rest of Denmark", dots.filter((q) => !q.d.capital), grey)] },
      options: {
        ...base, layout: { padding: { right: 20, top: 16 } },
        scales: {
          x: { min: 0, title: { display: true, text: "New work immigrants per 1,000 residents, 2021 to 2026", color: p.textSecondary, font: Dash.chartFont() }, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks },
          y: { title: { display: true, text: "Rise in home prices since 2020", color: p.textSecondary, font: Dash.chartFont() }, grid: { color: p.grid, drawTicks: false }, border: { display: false }, ticks: { ...ticks, callback: (v) => v + "%" } },
        },
        plugins: {
          legend: { display: false },
          tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { title: (l) => l.map((i) => i.raw.name).join(", "), label: (i) => " " + num(i.raw.x, 1) + " new per 1,000 residents, " + (i.raw.flat ? "apartments " : "houses ") + plus(i.raw.y) + "%" } },
          hiNotes: { paper, write: (c, put) => c.data.datasets.forEach((ds, k) => c.getDatasetMeta(k).data.forEach((b, i) => { const q = ds.data[i]; if (!named.has(q.name)) return; const left = b.x > c.chartArea.right - 110; put(q.name, b.x + (left ? -1 : 1) * (q.r + 5), b.y, text, left ? "right" : "left"); })) },
        },
      },
      plugins: [notes],
    });
  }

  /* ---------- Drawing ---------- */

  function render(container) {
    const first = root !== container;
    root = container;
    const mode = document.documentElement.dataset.mode || "";
    if (first) {
      engine = engine || Dash.housingBlocks.make({
        stats: STATS,
        help: "Click a municipality to see who moves there.",
        foot: (m, on) => people(of(m).pop[3]) + " live there. " + (on ? "Click to close its graphs." : "Click to see who moves there."),
        nearest: 0.3,
      });
      area = null;
      root.innerHTML = pageHtml();
      startMap();
    }
    if (first || mode !== lastMode) {
      charts.forEach((c) => c.destroy());
      charts = [];
      draw(first && !Dash.motion.reduced());
      if (!first) drawPanel();
    }
    lastMode = mode;
    write();
  }

  // For the download button: the map as it is on the screen; the graphs are cards like any other.
  function exportItem() {
    if (!map || !map.ok) return null;
    const s = S();
    return {
      label: "Map",
      build: () => ({
        title: $("#hi-map-title").textContent,
        subtitle: $("#hi-map-sub").textContent,
        legend: engine.labels(s).map((label, i) => ({ kind: "box", color: engine.ramp(s.id)[i], label })),
        parts: [{ picture: map.picture }],
        source: $("#hi-map-source").textContent.replace(/^.*?Source:\s*/, "").split(" Period:")[0].replace(/\.$/, "") + "; land © OpenStreetMap contributors",
        background: getComputedStyle($(".hs-map-card")).backgroundColor,
      }),
    };
  }

  Dash.housingImmigration = { render, exportItem, blocks: () => map, go, out };
})();
