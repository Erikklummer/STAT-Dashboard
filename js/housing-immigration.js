/*
 * housing-immigration.js — Housing > Immigration location: where the
 * immigrants who come to Denmark for work settle, and if it is enough to push
 * home prices up (Erik, 1 January 2027: "if the majority of them are
 * establishing themselves in Copenhagen, that … would be enough to pressure
 * the housing market").
 *
 * First the same 3D block map as Housing > Map, with five numbers of its own
 * (js/housing-blocks.js, make()); under it four key numbers, the answer in
 * words, and three graphs. Numbers: js/data/housing-immigration.js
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

  let root = null, map = null, engine = null, area = null, charts = [], lastMode = null;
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
      ${legend ? '<p class="chart-legend wt-legend">' + legend.map(([c, t]) => '<span><i class="hs-key" style="background:var(' + c + ')"></i>' + t + "</span>").join("") + "</p>" : ""}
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
            <div class="hs-map-wrap" id="hi-map"></div>
            <div class="hs-map-foot">
              <div class="card-title" aria-live="polite"><h2 id="hi-map-title"></h2><p class="card-sub" id="hi-map-sub"></p></div>
              <div class="hs-map-tools">
                <div class="segmented hi-stats" role="group" aria-label="What the blocks show">${STATS.map((s) => '<button type="button" data-stat="' + s.id + '">' + esc(s.label) + "</button>").join("")}</div>
                <div class="segmented"><button type="button" data-do-play aria-pressed="false">Play all</button></div>
                <span class="select-button hs-area-select"><select id="hi-area" aria-label="Go to a municipality"><option value="">All of Denmark</option>${munis.map((m) => '<option value="' + m.code + '">' + esc(m.name) + "</option>").join("")}</select>${Dash.icon("chevron")}</span>
                <div class="segmented"><button type="button" data-full aria-pressed="false">Full screen</button></div>
              </div>
            </div>
          </section>
        </div>
        <div id="hi-map-source"></div>
        <div class="kpis wt-kpis">${kpisHtml()}</div>
        ${answerHtml()}
        <div class="sg-charts hi-charts">
          ${card("share", "Nearly half settle in Greater Copenhagen, most of them outside the city", "Share of the new work immigrants, against the share of Denmark's residents who live there, %", [["--accent", "New work immigrants, 2021 to 2026"], ["--series-8", "All residents, 2026"]], "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ". <b>Period:</b> 1 January 2021 to 1 January 2026. Greater Copenhagen is the city and the 16 municipalities Statistics Denmark counts as its surroundings.")}
          ${card("grow", "Copenhagen grows from abroad and from births", "City of Copenhagen, people a year", [["--accent", "Net moves from abroad"], ["--series-3", "Births minus deaths"], ["--series-8", "Net moves from the rest of Denmark"], ["--text", "Growth in all"]], "<b>Source:</b> Statistics Denmark " + TABLE("BEV107") + ". <b>Period:</b> 2016 to 2025. Moves from abroad count everyone, also students and Danes coming home.")}
          ${card("link", "Prices rise a little more where they settle", "", [["--accent", "Greater Copenhagen"], ["--series-8", "The rest of Denmark"]], "<b>Source:</b> Statistics Denmark " + TABLE("INDOPH1") + " and " + TABLE("FOLK1E") + ", " + FD + ". <b>Period:</b> immigrants 1 January 2021 to 2026, prices 2020 to the four quarters up to Q3 2026. Læsø is left out because too few homes are sold there. Two things that rise together don't have to cause each other: jobs attract both immigrants and Danish buyers.")}
        </div>
      </div>`;
  }

  /* ---------- The map ---------- */

  // The title and the line under it: Denmark by the number on show, or the municipality you are in.
  function write() {
    const s = S(), m = area && engine.munis().find((x) => x.code === area), d = m && of(m);
    $("#hi-map-title").textContent = m ? m.name : s.title;
    $("#hi-map-sub").textContent = m
      ? people(d.work[6]) + " who came for work, " + plus(fresh(d)) + " in five years. That is " + num(nowPer(d)) + " per 1,000 residents. " + (grown(d) > 0 ? num(perHome(d), 1) + " new residents per new home. " : "Fewer residents than in 2021. ") + (m.flat ? "Apartment" : "House") + " prices " + plus(d.price) + "% since 2020."
      : s.sub + ".";
    root.querySelectorAll("[data-stat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.stat === s.id)));
    $("#hi-area").value = area || "";
    $("#hi-map-source").innerHTML = source(SOURCES[s.id] + " Land: OpenStreetMap contributors, via OpenFreeMap. Hills: Copernicus DEM GLO-30 (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA).");
    if (map) map.label("Denmark in 3D blocks: " + s.title + ". Arrow keys move it, plus and minus zoom, Shift and arrow keys turn it. The list under it goes to a municipality.");
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === "housing-immigration"));
  }
  function go(code, quiet = false) {
    if (code === area) return;
    area = code;
    write();
    if (map) map.open(code, [], { quiet });
  }
  function out(quiet = false) {
    area = null;
    write();
    if (map) map.close({ quiet: quiet === true });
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
      areaTip: (code) => "<b>" + esc(nameOf(code)) + "</b><span>" + plus(fresh(D().munis[code])) + " new work immigrants in five years. Click to go there.</span>",
      world() {},
      stat: write,
      playing(on) {
        play.setAttribute("aria-pressed", String(on));
        play.textContent = on ? "Stop" : "Play all";
      },
    });
    root.querySelector(".hi-stats").addEventListener("click", (e) => {
      const b = e.target.closest("[data-stat]");
      if (!b) return;
      if (area) out();
      map.pick(b.dataset.stat);
    });
    play.addEventListener("click", () => { if (area) out(); map.play(!map.playing()); });
    $("#hi-area").addEventListener("change", (e) => (e.target.value ? go(e.target.value) : out()));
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
    new MutationObserver(() => map.repaint(area ? [] : null)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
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

  function draw(animate) {
    const p = Dash.chartTheme(), accent = color("--accent"), grey = color("--series-8"), green = color("--series-3"), paper = color("--panel"), text = color("--text");
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 }, words = { ...ticks, font: Dash.chartFont() };
    const base = { responsive: true, maintainAspectRatio: false, animation: animate ? { duration: 700, easing: "easeOutQuart" } : false };
    const make = (id, label, cfg) => {
      const el = $("#hi-" + id);
      el.setAttribute("aria-label", label);
      charts.push(new window.Chart(el, cfg));
    };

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

    const K = D().munis.kbh, years = K.abroad.map((_, i) => 2016 + i), total = years.map((_, i) => K.abroad[i] + K.births[i] + K.moves[i]);
    const bar = (label, data, c) => ({ type: "bar", label, data, backgroundColor: c, stack: "a", order: 1, categoryPercentage: 0.78, barPercentage: 0.9 });
    make("grow", "Growth of the City of Copenhagen: " + years.map((y, i) => y + ": " + num(K.abroad[i]) + " from abroad, " + num(K.births[i]) + " from births, " + num(K.moves[i]) + " from the rest of Denmark").join(". "), {
      type: "bar",
      data: {
        labels: years,
        datasets: [
          bar("Net moves from abroad", K.abroad, accent),
          bar("Births minus deaths", K.births, green),
          bar("Net moves from the rest of Denmark", K.moves, Dash.withAlpha(grey, 0.55)),
          { type: "line", label: "In all", data: total, borderColor: text, backgroundColor: text, borderWidth: 2, pointRadius: 3, order: 0 },
        ],
      },
      options: {
        ...base, interaction: { mode: "index", intersect: false },
        scales: {
          x: { stacked: true, grid: { display: false }, border: { display: false }, ticks },
          y: { stacked: true, grid: { color: (c) => (c.tick.value === 0 ? p.textSecondary : p.grid), drawTicks: false }, border: { display: false }, ticks: { ...ticks, callback: (v) => num(v) } },
        },
        plugins: { legend: { display: false }, tooltip: { ...Dash.chartTooltipStyle(p), callbacks: { label: (i) => " " + i.dataset.label + ": " + plus(i.raw) } } },
      },
    });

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
        help: "it close up",
        foot: (m) => people(of(m).pop[3]) + " live there.",
      });
      area = null;
      root.innerHTML = pageHtml();
      startMap();
    }
    if (first || mode !== lastMode) {
      charts.forEach((c) => c.destroy());
      charts = [];
      draw(first && !Dash.motion.reduced());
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
        legend: area ? [] : engine.labels(s).map((label, i) => ({ kind: "box", color: engine.ramp(s.id)[i], label })),
        parts: [{ picture: map.picture }],
        source: $("#hi-map-source").textContent.replace(/^.*?Source:\s*/, "").split(" Period:")[0].replace(/\.$/, "") + "; land © OpenStreetMap contributors",
        background: getComputedStyle($(".hs-map-card")).backgroundColor,
      }),
    };
  }

  Dash.housingImmigration = { render, exportItem, blocks: () => map, go, out };
})();
