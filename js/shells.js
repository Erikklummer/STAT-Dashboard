/*
 * shells.js — the "Artillery shell production" pages: how many shells the
 * countries of World War I made, next to Russia, North Korea, the US and the EU today.
 *
 * Erik asked for this in December 2026. The pages are tabs of the "Artillery
 * shell production" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Then and now   the busiest year of World War I next to a year today, and
 *                  how many days a World War I country needed to make what
 *                  the EU, Russia or the US makes in a year
 *   World War I    shells by country and side, and year by year
 *   Since 2022     how the EU's capacity grew after Russia's invasion of
 *                  Ukraine, with a switch that puts World War I on the chart,
 *                  and when the EU, Russia and the US would match France in 1917
 *
 * All numbers are stored in js/data/shells.js, each with its source.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.SHELLS_DATA;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  // 101.3 -> "101 million", 2 -> "2.0 million", 0.432 -> "432,000".
  const shells = (m) => (m < 1 ? num(Math.round(m * 1e6)) : num(m, m < 20 ? 1 : 0) + " million");
  const short = (m) => (m < 1 ? num(Math.round(m * 1000)) + "k" : num(m, m < 20 ? 1 : 0) + "m");
  // A number that is only known as a range: "1 to 2 million", "1–2m".
  const shellsOf = (c) => (c.range ? c.range[0] + " to " + c.range[1] + " million" : shells(c.v));
  const shortOf = (c) => (c.range ? c.range[0] + "–" + c.range[1] + "m" : short(c.v));
  const ww1 = (id) => D().ww1.find((c) => c.id === id);
  const now = (id) => D().today.find((c) => c.id === id);
  // What the five countries with numbers by year made (Germany: fired) in 1917.
  const all1917 = () => D().ww1.reduce((s, c) => s + (c.years ? c.years[3] : 0), 0);

  function palette() {
    return {
      ...Dash.chartTheme(),
      allies: color("--c3"),
      central: color("--c2"),
      eu: color("--c1"),
      today: color("--series-12"),
      russia: color("--c4"),
      us: color("--c2"),
      nk: color("--series-10"),
      country: { fra: color("--c3"), gbr: color("--series-6"), rus: color("--c4"), deu: color("--c2"), aut: color("--c5") },
      steps: [color("--series-8"), color("--series-12"), color("--c1")],
    };
  }

  /* ---------- Shared bits of the cards ---------- */

  const SRC = {
    fra: { text: "French artillery during World War I (Wikipedia)", url: "https://en.wikipedia.org/wiki/French_artillery_during_World_War_I" },
    fra155: { text: "French Arms Production (GlobalSecurity)", url: "https://www.globalsecurity.org/military/world/europe/fr-industry-2-production.htm" },
    gbr: { text: "British munitions production (StrategyPage)", url: "https://www.strategypage.com/cic/docs/cic55c.asp" },
    deu: { text: "Kirillov-Gubetskiy, Modern Artillery (Germany)", url: "https://statehistory.ru/books/I--M--Kirillov-Gubetskiy_Sovremennaya-artilleriya/19" },
    rus: { text: "Barabanov, after Barsukov (Russia)", url: "https://rostislavddd.livejournal.com/205301.html" },
    aut: { text: "1914-1918-online, after Wegs (Austria-Hungary)", url: "https://encyclopedia.1914-1918-online.net/article/organization-of-war-economies-austria-hungary/" },
    ita: { text: "Segreto 1982 (Italy)", url: "https://www.reteparri.it/wp-content/uploads/ic/RAV0053532_1982_146-149_03.pdf" },
    usa: { text: "Ayres 1919, The War with Germany (US)", url: "https://gutenberg.org/cache/epub/48428/pg48428.txt" },
    eu: { text: "Interfax-Ukraine, Feb 2026 (EU)", url: "https://en.interfax.com.ua/news/general/1147530.html" },
    ec: { text: "European Commission, Mar 2024", url: "https://defence-industry-space.ec.europa.eu/around-eu2-billion-strengthen-eus-defence-industry-readiness-including-ramp-ammunition-production-2-2024-03-15_en" },
    eu22: { text: "Defence24, Aug 2025 (EU in 2022, Poland)", url: "https://defence24.com/industry/europe-preparing-for-war" },
    osw: { text: "OSW", url: "https://osw.waw.pl/en/publikacje/osw-commentary/2023-09-06/asap-eu-support-ammunition-production-member-states" },
    rferl: { text: "RFE/RL, July 2024", url: "https://www.rferl.org/a/ukraine-weapons-shells-european-union-eu-war-russia-investigation/33025300.html" },
    ru: { text: "Estonian Foreign Intelligence Service 2026 (Russia)", url: "https://raport.valisluureamet.ee/2026/en/5-russian-armed-forces/5-2-russia-expands-large-calibre-ammunition-production-and-stockpiles-for-potential-future-conflicts/" },
    ruYears: { text: "Euromaidan Press, Feb 2026 (Russia by year)", url: "https://euromaidanpress.com/2026/02/11/russian-shell-production-reaches-7-million-annually-17-times-pre-invasion-levels-estonian-intelligence/" },
    ukr: { text: "Ukrainska Pravda, Oct 2025 (Ukraine)", url: "https://www.pravda.com.ua/eng/news/2025/10/09/8001941" },
    nk: { text: "Kyiv Post, July 2026 (North Korea)", url: "https://www.kyivpost.com/post/79862" },
    us: { text: "Pentagon inspector general, July 2026 (US)", url: "https://www.oversight.gov/sites/default/files/documents/reports/2026-07/DOWIG-2026-095%20155-mm_Redacted_Secure.pdf" },
    knds: { text: "Defense Express, Nov 2026 (KNDS)", url: "https://en.defence-ua.com/industries/france_will_make_fewer_155mm_shells_in_2029_than_a_single_german_rheinmetall_plant_produces_today_even_after_25_fold_increase-20504.html" },
    csg: { text: "Militarnyi, Aug 2026 (CSG)", url: "https://militarnyi.com/en/news/csg-850k-large-rounds-2026-some-to-ukraine/" },
    rhm: { text: "Rheinmetall, Sep 2025", url: "https://www.rheinmetall.com/en/media/news-watch/news/2025/09/2025-09-05-factory-opening-in-unterluess" },
  };
  const WW1_SOURCES = [SRC.fra, SRC.gbr, SRC.deu, SRC.rus, SRC.aut];

  function sourceHtml(parts, period, note) {
    return (
      '<p class="sg-source"><span class="sg-badge is-read" title="Historians\' counts and officials\' statements, not one common statistic">Estimates</span><span><b>Source:</b> ' +
      parts.map((s) => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="sh-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="sh-' + id + '-label" id="sh-' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (o.value === current) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  const kpiHtml = (k) =>
    '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value">' + esc(k.value) + '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>";
  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";
  const introHtml = (text) => '<p class="metric-description sg-intro">' + text + "</p>";

  function cardHtml(id, label, tall, inner) {
    return `
      <section class="card sg-card" aria-labelledby="sh-${id}-title">
        <div class="card-head"><div class="card-title">
          <h2 id="sh-${id}-title"></h2>
          <p class="card-sub" id="sh-${id}-sub"></p>
        </div></div>
        ${inner && inner.top ? inner.top : ""}
        <p class="chart-legend wt-legend" id="sh-${id}-legend"></p>
        ${inner && inner.body ? inner.body : `<div class="sg-chart${tall ? " bm-tall" : ""}" id="sh-${id}-box"><canvas id="sh-${id}-canvas" role="img" aria-label="${esc(label)}"></canvas></div>`}
        ${inner && inner.after ? inner.after : ""}
        <span id="sh-${id}-source"></span>
      </section>`;
  }

  const pageHtml = (inner) => '<div class="sg-page wt-page bm-page sh-page">' + inner + "</div>";

  function wireSegmented(id, key, redraw) {
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || state[key] === b.dataset.value) return;
      state[key] = b.dataset.value;
      $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      redraw();
    });
  }

  function wireTabLinks() {
    root.querySelectorAll("a[data-tab]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !Dash.goToTopic) return;
        e.preventDefault();
        Dash.goToTopic(a.dataset.tab);
      })
    );
  }

  /* ---------- Charts ---------- */

  // The headings above each group of bars, from the chart's left edge.
  const groupHeaders = {
    id: "shHeaders",
    afterDraw(chart, args, o) {
      if (!o || !o.rows) return;
      const { ctx, scales } = chart;
      ctx.save();
      ctx.font = "700 11px " + Dash.chartFont().family;
      ctx.fillStyle = o.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      o.rows.forEach((r, i) => r.header && ctx.fillText(Dash.deslop ? r.name : r.name.toUpperCase(), 2, scales.y.getPixelForValue(i)));
      ctx.restore();
    },
  };

  // The year each line reaches France in 1917, above the point where it does.
  // A line that never gets there on the chart has its name over its right end.
  const matchMarks = {
    id: "shMarks",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.on) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartNumberFont().family;
      chart.data.datasets.forEach((ds, i) => {
        const pts = chart.getDatasetMeta(i).data;
        const pt = pts[pts.length - 1];
        if (!pt || !ds.shMark) return;
        ctx.fillStyle = ds.borderColor;
        ctx.textAlign = ds.shLow ? "right" : "center";
        ctx.fillText(ds.shMark, pt.x, pt.y - 12);
      });
      ctx.restore();
    },
  };

  // Drawn once, then updated, so bars and lines glide to their new place.
  function upsert(key, canvas, cfg, animate) {
    const old = charts.get(key);
    if (old && old.canvas === canvas && old.data.datasets.length === cfg.data.datasets.length && old.data.labels.length === (cfg.data.labels || []).length) {
      old.data.labels = cfg.data.labels || [];
      cfg.data.datasets.forEach((ds, i) => Object.assign(old.data.datasets[i], ds));
      old.options = cfg.options;
      old.update(Dash.motion.reduced() ? "none" : undefined);
      return;
    }
    if (old) old.destroy();
    if (!animate) cfg.options.animation = false;
    cfg.plugins = Dash.baumol.plugins.concat([groupHeaders, matchMarks]);
    charts.set(key, new window.Chart(canvas, cfg));
  }

  // Sideways bars, one row per item. rows: [{ name, v } or { name, header }].
  function barOptions(p, rows, o) {
    const ticks = { color: p.textSecondary, font: Dash.chartFont(), padding: 6 };
    return {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700, easing: "easeOutQuart" },
      layout: { padding: { right: 64, left: 4, top: 4 } },
      scales: {
        x: {
          min: 0,
          max: o.max,
          grid: { color: p.grid, drawTicks: false },
          border: { display: false },
          ticks: { ...ticks, font: Dash.chartNumberFont(), maxTicksLimit: 8, callback: (v) => (v ? num(v, v % 1 ? 1 : 0) + "m" : "0") },
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            ...ticks,
            autoSkip: false,
            color: (c) => (rows[c.index] && rows[c.index].bold ? p.text : p.textSecondary),
            font: (c) => ({ ...Dash.chartFont(), weight: rows[c.index] && rows[c.index].bold ? "700" : "400" }),
            callback: (v, i) => (rows[i] && !rows[i].header ? rows[i].name : ""),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...Dash.chartTooltipStyle(p),
          footerColor: p.textSecondary,
          filter: (item) => item.raw != null,
          callbacks: o.tooltip,
        },
        shHeaders: { rows, color: p.text },
        bmBarValues: { format: (v, i) => (o.value ? o.value(v, i) : short(v)), color: p.text },
      },
    };
  }

  // A tooltip line of at most ~60 letters each, so long notes don't run off.
  function wrap(text) {
    const lines = [""];
    text.split(" ").forEach((w) => {
      const i = lines.length - 1;
      if ((lines[i] + " " + w).length > 60) lines.push(w);
      else lines[i] = (lines[i] + " " + w).trim();
    });
    return lines;
  }

  const rowTooltip = (rows) => ({
    title: (items) => (items.length ? rows[items[0].dataIndex].name : ""),
    label: (item) => " " + (rows[item.dataIndex].long || shells(item.raw) + " shells"),
    footer: (items) => (items.length && rows[items[0].dataIndex].note ? wrap(rows[items[0].dataIndex].note) : ""),
  });

  function drawBars(key, rows, o, animate) {
    const p = palette();
    $(key + "-box").style.setProperty("--sg-h", Math.max(o.minHeight || 260, rows.length * 30 + 50) + "px");
    upsert(key, $(key + "-canvas"), {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: [
          {
            label: "Shells",
            data: rows.map((r) => (r.header ? null : r.v)),
            backgroundColor: rows.map((r) => r.color || "transparent"),
            borderWidth: 0,
            minBarLength: 1,
            barPercentage: 0.72,
            categoryPercentage: 0.92,
          },
        ],
      },
      options: barOptions(p, rows, { max: o.max, value: o.value || ((v, i) => rows[i].text || short(v)), tooltip: rowTooltip(rows) }),
    }, animate);
  }

  // Lines over time with their own dates. series: [{ label, points: [[x, y, when, who]], color, dots? }].
  function lineConfig(p, series, o) {
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8 };
    return {
      type: "line",
      data: {
        datasets: series.map((s) => ({
          label: s.label,
          data: s.points.filter((q) => q[1] != null).map((q) => ({ x: q[0], y: q[1], when: q[2], who: q[3] })),
          borderColor: s.color,
          backgroundColor: s.dots ? p.surface : s.color,
          showLine: !s.dots,
          bmNoEnd: s.dots,
          borderWidth: 2,
          pointRadius: s.dots ? 5 : 3.5,
          pointHoverRadius: 6,
          pointHitRadius: 14,
          pointBorderWidth: 2,
          tension: 0,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: "easeInOutQuart" },
        clip: false,
        layout: { padding: { right: 126, top: 10 } },
        interaction: { mode: "nearest", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: o.xMin,
            max: o.xMax,
            grid: { display: false },
            border: { display: false },
            ticks: { ...ticks, stepSize: o.xStep || 1, maxRotation: 0, autoSkip: false, callback: (v) => (Number.isInteger(v) ? String(v) : "") },
          },
          y: {
            min: 0,
            max: o.yMax,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            ticks: { ...ticks, stepSize: o.yStep, callback: (v) => (v ? num(v) + "m" : "0") },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            callbacks: {
              title: (items) => (items.length ? items[0].dataset.label + ", " + (items[0].raw.when || items[0].raw.x) : ""),
              label: (item) => " " + shells(item.raw.y) + (o.unit || " shells"),
              footer: (items) => (items.length && items[0].raw.who ? wrap("Who says so: " + items[0].raw.who) : ""),
            },
          },
          bmEnd: { format: (pt, ds) => ds.endText || ds.endName + " " + short(pt.y) },
          bmRefs: { items: o.refs || [] },
        },
      },
    };
  }

  /* ---------- Page 1: then and now ---------- */

  function compareRows() {
    const p = palette();
    if (state.size === "big") {
      const f = D().france155;
      return [
        { header: true, name: "World War I" },
        { name: "France, 1918 (155 mm)", v: f.v, color: p.allies, note: num(f.perDay) + " shells of 155 mm a day in 1918, times 365. " + f.war + " million were made in the whole war" },
        { header: true, name: "Today, one year" },
        ...D().today.filter((c) => c.big).map((c) => ({ name: c.name + ", " + c.what, v: c.big, bold: c.id === "eu", color: c.id === "eu" ? p.eu : p.today, note: c.note })),
      ];
    }
    return [
      { header: true, name: "World War I, busiest year" },
      ...D()
        .ww1.filter((c) => c.best)
        .sort((a, b) => b.best[1] - a.best[1])
        .map((c) => ({ name: c.name + ", " + c.best[0] + (c.fired ? " (fired)" : ""), v: c.best[1], color: c.side === "allies" ? p.allies : p.central, note: c.note })),
      { header: true, name: "Today, one year" },
      ...D().today.map((c) => ({ name: c.name + ", " + c.what, v: c.v, text: shortOf(c), long: shellsOf(c) + " shells", bold: c.id === "eu", color: c.id === "eu" ? p.eu : p.today, note: c.note })),
    ];
  }

  function nowKpis() {
    const eu = now("eu").v;
    const fra = ww1("fra").years[3];
    return [
      { label: "EU today", value: shells(eu), meta: "shells of 155 mm its factories can make in a year (2026)" },
      { label: "France in 1917", value: shells(fra), meta: "shells of all sizes, " + num(fra / eu) + " times as many as the whole EU can make today" },
      { label: "France needed", value: num((eu / fra) * 365) + " days", meta: "in 1917 to make as many shells as the EU can make in a year" },
      { label: "EU next to 1917", value: num((eu / all1917()) * 100, 1) + "%", meta: "of what France, Britain, Germany, Russia and Austria-Hungary went through that year (" + shells(all1917()) + ")" },
    ];
  }

  function drawCompare(animate) {
    const p = palette();
    const big = state.size === "big";
    $("compare-title").textContent = big ? "Only the big shells: 155 mm" : "One year of shells, then and now";
    $("compare-sub").textContent = big
      ? "Millions of shells in a year. The 155 mm shell was a heavy shell in 1918 and is the standard one today. Russia's sizes are 122, 152 and 203 mm."
      : "Millions of artillery shells in a year. All sizes for World War I, mostly 155 mm for the EU and the US today.";
    $("compare-legend").innerHTML = big
      ? boxKey("World War I", p.allies) + boxKey("EU today", p.eu) + boxKey("Other countries today", p.today)
      : boxKey("Allies", p.allies) + boxKey("Germany and Austria-Hungary", p.central) + boxKey("EU today", p.eu) + boxKey("Other countries today", p.today);
    drawBars("compare", compareRows(), { max: big ? 20 : 120 }, animate);
    $("compare-source").innerHTML = sourceHtml(
      big ? [SRC.fra155, SRC.eu, SRC.ru, SRC.us, SRC.knds] : WW1_SOURCES.concat([SRC.usa, SRC.eu, SRC.ru, SRC.ukr, SRC.nk, SRC.us, SRC.knds]),
      big ? "1918 and 2025 to 2026" : "1914 to 1918 and 2024 to 2026",
      big
        ? "This is the fairest comparison of like with like. No matching number was found for the other World War I countries, and North Korea's estimate does not say which sizes it counts."
        : "Germany's bar is shells fired, because no production by year was found. Russia's and Ukraine's numbers today include mortar rounds. North Korea's bar is the middle of an estimate of 1 to 2 million. The EU's, France's and North Korea's are capacity, so the real output may be lower."
    );
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  // How long a World War I country needed for one year of shells today.
  function daysNeeded() {
    const maker = now(state.maker);
    const all = state.then === "all";
    const c = all ? null : ww1(state.then);
    const year = all ? 1917 : c.best[0];
    const made = all ? all1917() : c.best[1];
    return { maker, c, all, year, made, days: (maker.v / made) * 365 };
  }

  // "7 days", or "5 hours" when it is less than two days.
  const spell = (days) => (days < 2 ? num(Math.max(1, Math.round(days * 24))) + " hours" : num(days, days < 5 ? 1 : 0) + " days");

  function drawYear(animate) {
    const r = daysNeeded();
    const who = r.all ? "The five big powers" : r.c.name;
    const verb = r.c && r.c.fired ? "fired" : r.all ? "went through" : "made";
    const maker = r.maker.id === "eu" || r.maker.id === "usa" ? "the " + r.maker.name : r.maker.name;
    $("year-title").textContent = who + " needed " + spell(r.days) + " in " + r.year;
    $("year-sub").textContent = "Each square is a day of " + r.year + ". Green: the days it took to get through as many shells as " + maker + (r.maker.what.includes("capacity") ? " can make" : " makes") + " in a whole year today.";
    $("year-legend").innerHTML = boxKey("Days needed", "var(--c1)") + boxKey("The rest of the year", "var(--raised)");
    const size = 26;
    const gap = 5;
    const left = 44;
    let day = 0;
    let svg = "";
    MONTHS.forEach((m, i) => {
      const y = i * (size + gap);
      svg += '<text x="0" y="' + (y + size / 2 + 4) + '">' + m + "</text>";
      for (let d = 0; d < MONTH_DAYS[i]; d++, day++) {
        const x = left + d * (size + gap);
        svg += '<rect class="sh-day" x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '"/>';
        const part = Math.min(1, r.days - day);
        if (part > 0)
          svg += '<rect class="sh-day-done' + (animate ? " is-new" : "") + '" x="' + x + '" y="' + y + '" width="' + Math.max(1.5, size * part).toFixed(1) + '" height="' + size + '"' +
            (animate ? ' style="animation-delay:' + Math.round((day / Math.max(1, r.days)) * 700) + 'ms"' : "") + "/>";
      }
    });
    const w = left + 31 * (size + gap) - gap;
    const h = 12 * (size + gap) - gap;
    $("year-chart").innerHTML =
      '<svg class="sh-year" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc(who + " needed " + spell(r.days) + " in " + r.year) + '">' + svg + "</svg>";
    $("year-answer").innerHTML =
      esc(who) + " " + verb + " <b>" + shells(r.made) + "</b> shells in " + r.year + ", about <b>" + num(Math.round((r.made * 1e6) / 365 / 1000) * 1000) +
      "</b> a day. " + esc(maker.charAt(0).toUpperCase() + maker.slice(1)) + ": <b>" + shellsOf(r.maker) + "</b> a year (" + esc(r.maker.what) + ").";
    $("year-source").innerHTML = sourceHtml(
      [SRC.fra, SRC.gbr, SRC.deu, SRC.rus, SRC.aut, SRC.eu, SRC.ru, SRC.nk, SRC.us, SRC.knds],
      "1916 to 1918 and 2025 to 2026",
      "Counts an even pace through the year. Germany's number is shells fired." + (r.maker.range ? " North Korea is counted as 1.5 million, the middle of the estimate." : "") + (r.all ? " Russia's 1917 number is worked out from its war total." : "")
    );
  }

  function nowPage() {
    return pageHtml(
      introHtml(`In 1917 France alone made as many shells in about a week as the whole EU can make in a year today. The EU
        says its factories can make almost seven times as many as when Russia invaded Ukraine, and it is still a sliver of what France,
        Britain and Germany went through a century ago. One thing to keep in mind: most shells back then were small (75 to 77 mm, roughly 6 kg), while today's
        155 mm shell weighs roughly 45 kg. Press <b>Only 155 mm</b> to compare the same size. See
        <a href="#topic=shells-ww1" data-tab="shells-ww1">World War I</a> for each side, and
        <a href="#topic=shells-eu" data-tab="shells-eu">Since 2022</a> for how the EU has scaled up.`) +
        '<div class="kpis wt-kpis" id="sh-kpis"></div>' +
        cardHtml("compare", "Shells in one year, World War I and today", true, {
          top: '<div class="bm-toolbar">' + segmentedHtml("size", "Shells", [{ value: "all", label: "All sizes" }, { value: "big", label: "Only 155 mm" }], state.size) + "</div>",
        }) +
        cardHtml("year", "", false, {
          top:
            '<div class="bm-toolbar">' +
            segmentedHtml("then", "Then", [
              { value: "fra", label: "France" },
              { value: "gbr", label: "Britain" },
              { value: "deu", label: "Germany" },
              { value: "rus", label: "Russia" },
              { value: "aut", label: "Austria-Hungary" },
              { value: "all", label: "All five" },
            ], state.then) +
            segmentedHtml("maker", "A year of shells today from", [
              { value: "eu", label: "EU" },
              { value: "rus", label: "Russia" },
              { value: "prk", label: "North Korea" },
              { value: "usa", label: "US" },
              { value: "fra", label: "France" },
            ], state.maker) +
            "</div>",
          body: '<div id="sh-year-chart"></div><p class="sh-answer" id="sh-year-answer" aria-live="polite"></p>',
        })
    );
  }

  /* ---------- Page 2: World War I ---------- */

  const sideTotal = (side) => D().ww1.filter((c) => c.side === side).reduce((s, c) => s + c.total, 0);

  function warKpis() {
    const allies = sideTotal("allies");
    const central = sideTotal("central");
    const gbr = ww1("gbr");
    return [
      { label: "Whole war", value: "About " + num((allies + central) / 1000, 1) + " billion", meta: "shells from these seven countries, 1914 to 1918" },
      { label: "Allies", value: shells(allies), meta: "France, Britain, the Russian Empire, Italy and the US" },
      { label: "Germany and Austria-Hungary", value: shells(central), meta: "so the Allies had " + num(allies / central, 1) + " shells for each of theirs" },
      { label: "Britain scaled up", value: num(gbr.years[3] / gbr.years[1], 0) + "×", meta: "Britain from 1915 to 1917: " + shells(gbr.years[1]) + " to " + shells(gbr.years[3]) + " a year" },
    ];
  }

  function drawTotals(animate) {
    const p = palette();
    const rows = [];
    [["allies", "Allies"], ["central", "Germany's side"]].forEach(([side, name]) => {
      rows.push({ header: true, name: name + ": " + shells(sideTotal(side)) });
      D().ww1.filter((c) => c.side === side).sort((a, b) => b.total - a.total)
        .forEach((c) => rows.push({ name: c.name + (c.fired ? " (fired)" : ""), v: c.total, color: side === "allies" ? p.allies : p.central, note: c.note }));
    });
    rows.push({ header: true, name: "To compare" });
    rows.push({ name: "EU today, one year", v: now("eu").v, bold: true, color: p.eu, note: now("eu").note });
    $("totals-title").textContent = "Shells by country, the whole war";
    $("totals-sub").textContent = "Millions of artillery shells, all sizes, 1914 to 1918.";
    $("totals-legend").innerHTML = boxKey("Allies", p.allies) + boxKey("Germany and Austria-Hungary", p.central) + boxKey("EU today", p.eu);
    drawBars("totals", rows, { max: 350, value: (v, i) => (rows[i].name.startsWith("Germany") ? "300m+" : short(v)) }, animate);
    $("totals-source").innerHTML = sourceHtml(
      WW1_SOURCES.concat([SRC.ita, SRC.usa, SRC.eu]),
      "1914 to 1918",
      "The countries counted in different ways, so read these as rough sizes. Some books give higher totals for the sides: up to 790 million for the Allies and 680 million for Germany and Austria-Hungary. Turkey, Bulgaria and the smaller Allies are left out."
    );
  }

  function drawYears(animate) {
    const p = palette();
    const list = D().ww1.filter((c) => c.years);
    const series = list.map((c) => ({ label: c.name, color: p.country[c.id], points: c.years.map((v, i) => [1914 + i, v, String(1914 + i), null]) }));
    const eu = now("eu").v;
    $("years-title").textContent = "From a trickle to a flood";
    $("years-sub").textContent = "Millions of shells a year, 1914 to 1918. The war began in August 1914 and ended in November 1918, so both of those years are short.";
    $("years-legend").innerHTML = list.map((c) => boxKey(c.name + (c.fired ? " (shells fired)" : ""), p.country[c.id])).join("") + boxKey("Dashed: the EU's whole year today, " + shells(eu), p.eu);
    const cfg = lineConfig(p, series, {
      xMin: 1914, xMax: 1918, yMax: 120, yStep: 20,
      refs: [{ y: eu, color: p.eu }],
    });
    cfg.data.datasets.forEach((ds, i) => (ds.endName = { fra: "France", gbr: "Britain", rus: "Russia", deu: "Germany", aut: "Austria-H." }[list[i].id]));
    upsert("years", $("years-canvas"), cfg, animate);
    $("years-source").innerHTML = sourceHtml(
      WW1_SOURCES,
      "1914 to 1918",
      "Germany's line is shells fired (five main sizes): its factories are said to have gone from 343,000 a month in 1914 to 11 million a month in 1918. Russia's 1917 number is what is left of its war total. Italy and the US have no numbers by year."
    );
  }

  function warPage() {
    return pageHtml(
      introHtml(`World War I was an artillery war, and it ate shells faster than anyone had planned. Every army ran short within months, so
        whole economies were turned over to making more: France went from 3 million shells in 1914 to 101 million in 1917. The two sides
        together went through about a billion shells. Green shows what the EU can make in a year today.`) +
        '<div class="kpis wt-kpis" id="sh-kpis"></div>' +
        cardHtml("totals", "Shells by country in World War I", true) +
        cardHtml("years", "Shells per year, 1914 to 1918", false)
    );
  }

  /* ---------- Page 3: since 2022 ---------- */

  function euKpis() {
    const eu = D().euOfficial;
    const last = eu[eu.length - 1][1];
    const grow = matchYear(D().euOfficial, "percent");
    return [
      { label: "EU capacity", value: num(last / eu[0][1], 1) + "×", meta: "since the invasion: from " + shells(eu[0][1]) + " to " + shells(last) + " shells of 155 mm a year, says the EU" },
      { label: "Next to France in 1917", value: num((last / ww1("fra").years[3]) * 100, 1) + "%", meta: "what the whole EU can make today, as a share of what one country made in 1917" },
      { label: "EU matches France in 1917", value: String(Math.floor(grow.year)), meta: "if it keeps growing " + num((grow.rate - 1) * 100) + "% a year. If it adds the same number each year instead: " + Math.floor(matchYear(D().euOfficial, "steady").year) },
      { label: "Russia", value: shells(now("rus").v), meta: "shells, mortar rounds and rockets in 2025; " + shells(now("rus").big) + " of them howitzer shells" },
    ];
  }

  function drawScale(animate) {
    const p = palette();
    const war = state.war === "on";
    const series = [
      { label: "EU capacity, official", endName: "EU", color: p.eu, points: D().euOfficial },
      { label: "Russia, all types", endName: "Russia", color: p.russia, points: D().russia },
      { label: "United States, 155 mm", endName: "US", color: p.us, points: D().usa },
      { label: "EU, outside estimate", endName: "", color: p.eu, points: D().euOutside, dots: true },
      { label: "North Korea, estimate", endName: "N. Korea", color: p.nk, points: D().northKorea },
    ];
    $("scale-title").textContent = war ? "The same lines, with World War I on the chart" : "How shell production has grown since 2022";
    $("scale-sub").textContent = "Millions of shells a year, 2021 to 2026." + (war ? " Dashed: one year of World War I." : " Press the switch to add World War I.");
    $("scale-legend").innerHTML =
      boxKey("EU capacity, 155 mm (what the EU says)", p.eu) + '<span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="none" stroke="' + p.eu + '" stroke-width="2"/></svg>EU, outside estimates</span>' +
      boxKey("Russia: shells, mortar rounds and rockets made", p.russia) + boxKey("US, 155 mm made", p.us) + boxKey("North Korea, one estimate: 1 to 2 million", p.nk);
    const line = (id, label) => ({ y: ww1(id).best[1], color: p.textSecondary, label: label + ": " + shells(ww1(id).best[1]) });
    const cfg = lineConfig(p, series, {
      xMin: 2021,
      xMax: 2026.8,
      yMax: war ? 120 : 8,
      yStep: war ? 20 : 2,
      unit: " a year",
      refs: war ? [line("fra", "France in 1917 (Germany fired as many in 1918)"), line("gbr", "Britain in 1917"), line("rus", "Russian Empire in 1916"), line("usa", "United States in 1918")] : [],
    });
    cfg.data.datasets.forEach((ds, i) => (ds.endName = series[i].endName));
    // With World War I the lowest lines lie on top of each other: one shared name.
    // Without it the EU's name sits above its line, clear of North Korea's.
    cfg.data.datasets[0].bmNoEnd = true;
    cfg.data.datasets[0].shMark = "EU " + short(now("eu").v);
    cfg.data.datasets[2].bmNoEnd = war;
    cfg.options.plugins.shMarks = { on: !war };
    cfg.data.datasets[4].endText = war ? "EU, N. Korea, US" : "N. Korea " + shortOf(now("prk"));
    upsert("scale", $("scale-canvas"), cfg, animate);
    $("scale-source").innerHTML = sourceHtml(
      [SRC.eu22, SRC.ec, SRC.eu, SRC.osw, SRC.rferl, SRC.ruYears, SRC.us, SRC.nk].concat(war ? [SRC.fra, SRC.gbr, SRC.rus, SRC.usa] : []),
      "2021 to 2026" + (war ? " and 1916 to 1918" : ""),
      "The EU's line is capacity, what its factories could make, not a count of shells made. In 2024 outside estimates were about half of the EU's own number; no newer outside estimate was found. No 2022 number for Russia. The EU and US lines count 155 mm shells only, so Russia's line is not like for like. North Korea has only one estimate, a range, so its growth is not known."
    );
  }

  /* ---------- Matching France in 1917 ---------- */

  // When a line reaches France's 1917 output, going on as it has since its
  // first point: growing by the same percent each year ("percent") or adding
  // the same number of shells each year ("steady").
  function matchYear(points, how) {
    const a = points[0];
    const b = points[points.length - 1];
    const goal = ww1("fra").years[3];
    const span = b[0] - a[0];
    const rate = Math.pow(b[1] / a[1], 1 / span);
    const add = (b[1] - a[1]) / span;
    const years = how === "percent" ? Math.log(goal / b[1]) / Math.log(rate) : (goal - b[1]) / add;
    const at = (x) => (how === "percent" ? b[1] * Math.pow(rate, x - b[0]) : b[1] + add * (x - b[0]));
    return { year: b[0] + years, years, rate, add, at, last: b };
  }

  function drawMatch(animate) {
    const p = palette();
    const how = state.match;
    const percent = how === "percent";
    const goal = ww1("fra").years[3];
    const xMax = percent ? 2052 : 2300;
    const lines = [
      { name: "EU", color: p.eu, m: matchYear(D().euOfficial, how), points: D().euOfficial },
      { name: "Russia", color: p.russia, m: matchYear(D().russia, how), points: D().russia },
      { name: "US", color: p.us, m: matchYear(D().usa, how), points: D().usa },
    ];
    const say = (l) => (percent ? "+" + num((l.m.rate - 1) * 100) + "% a year" : "+" + num(Math.round(l.m.add * 1000) * 1000) + " a year");
    $("match-title").textContent = "When would they match France in 1917?";
    $("match-sub").textContent = percent
      ? "Millions of shells a year, if each keeps growing by the same percent a year as it has since about 2022. Dashed: the projection."
      : "Millions of shells a year, if each keeps adding the same number of shells a year as it has since about 2022. Dashed: the projection.";
    $("match-legend").innerHTML = lines.map((l) => boxKey(l.name + ": " + say(l), l.color)).join("");
    const cfg = lineConfig(
      p,
      lines.map((l) => {
        const end = Math.min(l.m.year, xMax);
        const pts = l.points.slice();
        for (let i = 0; i <= 60; i++) {
          const x = l.m.last[0] + ((end - l.m.last[0]) * i) / 60;
          pts.push([x, l.m.at(x), String(Math.floor(x)), null]);
        }
        return { label: l.name, color: l.color, points: pts };
      }),
      { xMin: percent ? 2020 : 2000, xMax, xStep: percent ? 4 : 50, yMax: 120, yStep: 20, unit: " a year", refs: [{ y: goal, color: p.textSecondary, label: "France in 1917: " + shells(goal) }] }
    );
    // Dots at today's number and where a line reaches France; dashed from today on.
    cfg.data.datasets.forEach((ds, i) => {
      const l = lines[i];
      const today = l.points.length - 1;
      ds.pointRadius = ds.data.map((d, k) => (k === today || k === ds.data.length - 1 ? 4 : 0));
      ds.segment = { borderDash: (c) => (c.p0DataIndex >= today ? [6, 4] : undefined) };
      ds.bmNoEnd = true;
      ds.shMark = l.m.year <= xMax ? l.name + ": " + Math.floor(l.m.year) : "US: the year " + num(Math.floor(l.m.year)).replace(",", "");
      ds.shLow = l.m.year > xMax;
    });
    cfg.options.layout.padding.right = 24;
    cfg.options.plugins.shMarks = { on: true };
    upsert("match", $("match-canvas"), cfg, animate);
    const eu = lines[0].m;
    $("match-answer").innerHTML =
      "The EU would get there in <b>" + Math.floor(eu.year) + "</b>, about <b>" + num(Math.round(eu.years)) + " years</b> after its newest number" +
      (percent ? ". That means growing " + num((eu.rate - 1) * 100) + "% every single year, which gets harder the bigger you are." : ", adding about " + num(Math.round(eu.add * 100) * 10000) + " shells a year.") ;
    $("match-source").innerHTML = sourceHtml(
      [SRC.eu22, SRC.eu, SRC.ruYears, SRC.us, SRC.fra],
      "2021 to 2026, then a projection",
      "A simple sum, not a forecast: it only carries the growth since about 2022 forward. North Korea is left out because there is only one estimate, so its growth is not known. Russia's number includes mortar rounds and rockets."
    );
  }

  function drawPace(animate) {
    const p = palette();
    const goal = ww1("fra").years[3];
    const span = (c) => (c.range ? num(goal / c.range[1]) + "–" + num(goal / c.range[0]) : num(goal / c.v));
    const rows = D()
      .today.filter((c) => c.id !== "fra")
      .map((c) => ({ name: c.name, v: goal / c.v, text: span(c) + " years", long: span(c) + " years at " + shellsOf(c) + " a year", bold: c.id === "eu", color: c.id === "eu" ? p.eu : p.today, note: c.note }));
    $("pace-title").textContent = "And if nobody grows?";
    $("pace-sub").textContent = "Years of today's production it takes to make the " + shells(goal) + " shells France made in 1917 alone.";
    $("pace-legend").innerHTML = boxKey("EU", p.eu) + boxKey("Other countries", p.today);
    drawBars("pace", rows, { max: 250, minHeight: 230 }, animate);
    charts.get("pace").options.scales.x.ticks.callback = (v) => num(v);
    charts.get("pace").update("none");
    $("pace-source").innerHTML = sourceHtml(
      [SRC.fra, SRC.eu, SRC.ru, SRC.ukr, SRC.nk, SRC.us],
      "1917 and 2024 to 2026",
      "France counts all sizes, most of them small; the EU and the US count big 155 mm shells only. North Korea's bar uses the middle of the 1 to 2 million estimate."
    );
  }

  function drawMakers(animate) {
    const p = palette();
    const rows = D().makers;
    const labels = ["2025", "2026", "Planned"];
    $("makers-title").textContent = "Who makes the EU's shells";
    $("makers-sub").textContent = "Shells a year for four EU makers with public numbers: made or planned in 2025 and 2026, and the target after that.";
    $("makers-legend").innerHTML = labels.map((l, i) => boxKey(l, p.steps[i])).join("");
    $("makers-box").style.setProperty("--sg-h", rows.length * 84 + 60 + "px");
    const value = (r, i) => (i === 0 ? r.y2025 : i === 1 ? r.y2026 : r.later[0]);
    const cfg = {
      type: "bar",
      data: {
        labels: rows.map((r) => r.name),
        datasets: labels.map((l, i) => ({ label: l, data: rows.map((r) => value(r, i)), backgroundColor: p.steps[i], borderWidth: 0, barPercentage: 0.86, categoryPercentage: 0.78 })),
      },
      options: barOptions(p, rows, {
        max: 1.2,
        tooltip: {
          title: (items) => (items.length ? rows[items[0].dataIndex].name : ""),
          label: (item) => " " + (item.datasetIndex === 2 ? "Planned for " + rows[item.dataIndex].later[1] : item.dataset.label) + ": " + shells(item.raw) + " a year",
          footer: (items) => (items.length ? wrap(rows[items[0].dataIndex].note) : ""),
        },
      }),
    };
    // Long names go on two lines.
    cfg.options.scales.y.ticks.callback = (v, i) => rows[i].name.replace(" (", "|(").replace(", new", ",|new").split("|");
    cfg.options.plugins.shHeaders = null;
    upsert("makers", $("makers-canvas"), cfg, animate);
    $("makers-source").innerHTML = sourceHtml(
      [SRC.csg, SRC.rhm, SRC.knds, SRC.eu22],
      "2025 to 2029",
      "Companies' and governments' own numbers. The targets are for 2027, and 2029 for KNDS. CSG counts all large sizes and also makes shells outside Czechia and Slovakia. These four do not add up to the EU's total."
    );
  }

  function euPage() {
    return pageHtml(
      introHtml(`When Russia invaded Ukraine in February 2022, the EU's factories could make about 300,000 big shells a year. The EU says that is
        now more than 2 million, after it paid makers to build new lines. Russia grew faster still. Then press <b>With World War I</b>: the whole
        race of the last four years shrinks to a flat line at the bottom.`) +
        '<div class="kpis wt-kpis" id="sh-kpis"></div>' +
        cardHtml("scale", "Shell production of the EU, Russia and the US since 2021", false, {
          top: '<div class="bm-toolbar">' + segmentedHtml("war", "Show", [{ value: "off", label: "Since 2022" }, { value: "on", label: "With World War I" }], state.war) + "</div>",
        }) +
        cardHtml("match", "When the EU, Russia and the US would make as many shells as France in 1917", false, {
          top: '<div class="bm-toolbar">' + segmentedHtml("match", "If they keep", [{ value: "percent", label: "Growing by the same percent" }, { value: "steady", label: "Adding the same number" }], state.match) + "</div>",
          after: '<p class="sh-answer" id="sh-match-answer" aria-live="polite"></p>',
        }) +
        cardHtml("pace", "Years of today's production to equal France in 1917", true) +
        cardHtml("makers", "Shells a year from four EU makers", true)
    );
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  const charts = new Map();
  const state = { size: "all", then: "fra", maker: "eu", war: "off", match: "percent" };
  const $ = (id) => root.querySelector("#sh-" + id);

  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = topicId + "|" + mode;
    if (key === lastKey && charts.size) return; // nothing changed
    // Animate the first time a page is shown, not when only the colours change.
    const animate = !Dash.motion.reduced() && topicId !== lastKey.split("|")[0];
    lastKey = key;
    charts.forEach((c) => c.destroy());
    charts.clear();
    let kpis;
    if (topicId === "shells-ww1") {
      root.innerHTML = warPage();
      kpis = warKpis();
      drawTotals(animate);
      drawYears(animate);
    } else if (topicId === "shells-eu") {
      root.innerHTML = euPage();
      kpis = euKpis();
      drawScale(animate);
      drawMatch(animate);
      drawPace(animate);
      drawMakers(animate);
      wireSegmented("match", "match", () => drawMatch(true));
      wireSegmented("war", "war", () => drawScale(true));
    } else {
      root.innerHTML = nowPage();
      kpis = nowKpis();
      drawCompare(animate);
      drawYear(animate);
      wireSegmented("size", "size", () => drawCompare(true));
      wireSegmented("then", "then", () => drawYear(!Dash.motion.reduced()));
      wireSegmented("maker", "maker", () => drawYear(!Dash.motion.reduced()));
    }
    $("kpis").innerHTML = kpis.map(kpiHtml).join("");
    wireTabLinks();
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // The small chart on the Niche start page: a year of shells, in millions.
  function mini() {
    return [
      { name: "France 1917", value: ww1("fra").years[3] },
      { name: "Britain 1917", value: ww1("gbr").years[3] },
      { name: "Russia 2025", value: now("rus").v },
      { name: "EU 2026", value: now("eu").v },
    ];
  }

  Dash.shells = {
    // Draws the page for `topicId` (one of the shell tabs) into `container`.
    render,
    mini,
  };
})();
