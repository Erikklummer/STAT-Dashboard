/*
 * housing-afford.js — part 2 of the Housing appreciation page: "Can a typical
 * household buy a home?" (Erik, January 2027, after an American chart he sent).
 *
 * One big chart for Denmark's largest cities: the yearly income you need to buy
 * a typical home there next to what the median household earns. One city: red
 * where pay is not enough, green where it is. Several cities: laid on top of
 * each other, each in its own colour (solid = needed, dashed = typical pay).
 *
 * Income needed = (the yearly payment on a 30-year fixed-rate loan for 80% of the
 * price + the taxes on the home) ÷ 30%.
 *
 * Numbers: js/data/housing-afford.js. Tax on the home's value:
 * js/housing-appreciation-model.js. Used by js/housing-appreciation.js.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_AFFORD_DATA;

  const LOAN = 0.8; // the most a mortgage bank may lend against a home
  const YEARS = 30;
  const SHARE = 0.3; // of income before tax, as in the American chart
  const RULES_END = 2025; // the last year in the tax rules of the page's data

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const color = (name) => Dash.cssColor(name) || "#888";
  const thousands = (v) => Math.round(v / 1000).toLocaleString("en-US") + ",000";
  const kr = (v) => thousands(v) + " kr";
  const pct = (v) => Math.round(v * 100) + "%";

  const HOMES = [
    { value: "flat", label: "Apartment", word: "apartment" },
    { value: "house", label: "House", word: "house" },
  ];
  const SHOWS = [
    { value: "kr", label: "Kroner" },
    { value: "share", label: "Pay ÷ income needed" },
  ];
  const DEFAULTS = { cities: ["kbh"], home: "flat", show: "kr" };
  const state = { ...DEFAULTS, cities: DEFAULTS.cities.slice() };

  /* ---------- Sums ---------- */

  const yearOf = (i) => D().first + Math.floor(i / 4);
  const quarterName = (i) => yearOf(i) + " Q" + ((i % 4) + 1);
  // The middle of the quarter on the year axis: 2006 Q1 = 2006.125.
  const xOf = (i) => D().first + (i + 0.5) / 4;
  const city = (id) => D().cities.find((c) => c.id === id);

  function yearlyPayment(loan, ratePct) {
    const r = ratePct / 100;
    return r ? (loan * r) / (1 - Math.pow(1 + r, -YEARS)) : loan / YEARS;
  }

  // The income it takes to buy a home for `price` in `year`: the yearly payment and
  // the taxes ÷ SHARE. rate: interest and fee, %. land: land tax, kr per 1,000 kr of
  // price. value(y): the price of the home in year y. tools/build-housing-blocks.js
  // uses it too, so the map and this page say the same.
  function sums({ price, year, rate, land, value }) {
    const payment = yearlyPayment(price * LOAN, rate);
    // The rules end in 2025: later years use 2025's, on the valuation two years before.
    const late = year - RULES_END;
    const valueTax = Dash.housingAppreciationModel.homeValueTax(Math.min(year, RULES_END), late > 0 ? (y) => value(y === 2022 ? 2024 : y) : value, year).tax;
    const tax = valueTax + (price * land) / 1000;
    return { payment, tax, need: (payment + tax) / SHARE };
  }

  // One row per quarter: what a typical home costs, the income it takes and the
  // median household's pay. null where a quarter has no price.
  const cache = {};
  function series(id, home) {
    const key = id + home;
    if (cache[key]) return cache[key];
    const d = D();
    const c = city(id);
    const h = c[home];
    const perYear = {};
    h.price.forEach((p, i) => p != null && (perYear[yearOf(i)] = perYear[yearOf(i)] || []).push(p));
    const value = (y) => {
      const list = perYear[Math.max(y, d.first)];
      return (h.sqm * list.reduce((a, b) => a + b, 0)) / list.length;
    };
    return (cache[key] = h.price.map((p, i) => {
      if (p == null) return null;
      const year = yearOf(i);
      const price = p * h.sqm;
      const rate = d.rate[i] + d.fee[i];
      const { payment, tax, need } = sums({ price, year, rate, land: c.land[Math.min(year, RULES_END) - d.first], value });
      const pay = c.income[i];
      return { i, x: xOf(i), price, rate, payment, tax, need, pay, share: pay / need };
    }));
  }
  const rowsOf = (id) => series(id, state.home).filter(Boolean);

  // What is worth a note on the chart of one city: the worst time before 2012, the
  // best time, and the last time pay went from enough to not enough.
  function notes(rows) {
    const out = [];
    const early = rows.filter((r) => r.x < 2012);
    const worst = early.reduce((a, b) => (b.need - b.pay > a.need - a.pay ? b : a));
    if (worst.need > worst.pay) out.push({ kind: "worst", row: worst, text: Math.floor(worst.x) + ": " + (worst.x >= 2005 && worst.x < 2008 ? "housing bubble" : worst.x >= 2008 && worst.x < 2010 ? "high prices and rates" : "short by " + pct(1 - worst.share)) });
    const best = rows.reduce((a, b) => (b.share > a.share ? b : a));
    out.push({ kind: best.share >= 1 ? "best" : "closest", row: best, text: Math.floor(best.x) + (best.share >= 1 ? ": pay was enough" : ": pay came closest") });
    let crossing = null;
    for (let k = 1; k < rows.length; k++) if (rows[k - 1].share >= 1 && rows[k].share < 1) crossing = rows[k];
    if (crossing && rows[rows.length - 1].share < 1) out.push({ kind: "stop", row: crossing, text: Math.floor(crossing.x) + ": pay stops being enough" });
    return out;
  }

  /* ---------- Words ---------- */

  const homeWord = () => HOMES.find((h) => h.value === state.home).word;
  const names = () => state.cities.map((id) => city(id).name);
  const listText = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const inCity = (id) => (id === "dk" ? "Denmark" : city(id).name);

  function title() {
    if (state.cities.length > 1) return "Can a typical household buy " + (state.home === "flat" ? "an " : "a ") + homeWord() + "? " + listText(state.cities.map(inCity));
    const last = rowsOf(state.cities[0]).slice(-1)[0];
    return "You need to make " + kr(last.need) + " a year to buy a typical " + homeWord() + " in " + inCity(state.cities[0]);
  }

  function sub() {
    if (state.show === "share") return "What the median household makes as a share of the yearly income needed to buy a typical " + homeWord() + ". Below 100%, pay is not enough.";
    const base = "Yearly income needed to buy a typical " + homeWord() + " vs what the median household makes, before tax.";
    return state.cities.length > 1 ? base + " Solid line: income needed. Dashed line: typical pay." : base;
  }

  /* ---------- The chart ---------- */

  // Each city keeps its own colour, in the order of the data file.
  const CITY_COLORS = ["--c3", "--c2", "--c5", "--series-6", "--series-7", "--series-10", "--text"];
  const cityColor = (id) => color(CITY_COLORS[D().cities.findIndex((c) => c.id === id) % CITY_COLORS.length]);

  // The names and numbers at the right end. One city in kroner gets the big
  // version: what you need, typical pay and the gap between them.
  const ends = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.items) return;
      const { ctx, chartArea: a, scales } = chart;
      const big = Dash.cssColor("--font-number") || "serif";
      const body = Dash.chartFont().family;
      const items = o.items.map((it) => ({ ...it, y0: scales.y.getPixelForValue(it.value), x0: scales.x.getPixelForValue(it.x) }));
      ctx.save();
      items.forEach((it) => {
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(it.x0, it.y0, 5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const left = a.right + 16;
      const step = 38;
      const sorted = items.slice().sort((p, q) => p.y0 - q.y0);
      sorted.forEach((it, k) => (it.y = k ? Math.max(it.y0, sorted[k - 1].y + (o.gap ? 112 : step)) : it.y0)); // 112: room for the gap between the two
      // Push the stack up again when it runs out below the chart.
      for (let k = sorted.length - 1, floor = a.bottom - 14; k >= 0; k--, floor = sorted[k + 1].y - (o.gap ? 112 : step)) sorted[k].y = Math.min(sorted[k].y, floor);
      sorted.forEach((it) => {
        ctx.fillStyle = it.color;
        ctx.font = (o.gap ? "600 24px " : "600 15px ") + big;
        ctx.fillText(it.number, left, it.y + (o.gap ? 6 : 2));
        ctx.fillStyle = o.text;
        ctx.font = "600 " + (o.gap ? 13 : 12) + "px " + body;
        ctx.fillText(it.name, left, it.y + (o.gap ? 24 : 17));
      });
      if (o.gap && sorted.length === 2) {
        const top = sorted[0].y + 34;
        const bottom = sorted[1].y - 24;
        if (bottom - top > 46) {
          const mid = (top + bottom) / 2;
          const x = left + 8;
          ctx.strokeStyle = ctx.fillStyle = o.gap.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, bottom);
          [[top, 1], [bottom, -1]].forEach(([y, dir]) => {
            ctx.moveTo(x - 5, y + 6 * dir);
            ctx.lineTo(x, y);
            ctx.lineTo(x + 5, y + 6 * dir);
          });
          ctx.stroke();
          ctx.font = "600 18px " + big;
          ctx.fillText(o.gap.number, x + 16, mid);
          ctx.font = "600 13px " + body;
          ctx.fillText(o.gap.text, x + 16, mid + 17);
        }
      }
      ctx.restore();
    },
  };

  // Short notes on the lines of one city, and the 100% line of the share view.
  const marks = {
    id: "haAffordNotes",
    afterDatasetsDraw(chart, args, o) {
      if (!o) return;
      const { ctx, chartArea: a, scales } = chart;
      ctx.save();
      // Text with a rim of the card's paper, so a line behind it doesn't cut through the letters.
      const write = (text, x, y) => {
        ctx.save();
        ctx.strokeStyle = o.paper;
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.strokeText(text, x, y);
        ctx.restore();
        ctx.fillText(text, x, y);
      };
      if (o.line != null) {
        const y = scales.y.getPixelForValue(o.line);
        if (y > a.top && y < a.bottom) {
          ctx.strokeStyle = ctx.fillStyle = o.lineColor;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(a.left, y);
          ctx.lineTo(a.right, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = "600 12px " + Dash.chartFont().family;
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          write(o.lineText, a.left + 6, y - 5);
        }
      }
      ctx.font = "600 14px " + Dash.chartFont().family;
      ctx.textAlign = "center";
      const texts = []; // written last, so no mark crosses another note's words
      const below = []; // notes under the lines so far: { left, right, y }
      (o.items || []).forEach((n) => {
        const x = scales.x.getPixelForValue(n.row.x);
        const need = scales.y.getPixelForValue(n.row.need);
        const pay = scales.y.getPixelForValue(n.row.pay);
        const above = n.kind === "worst";
        const from = above ? Math.min(need, pay) : Math.max(need, pay);
        let y = above ? Math.max(a.top + 12, from - 26) : Math.min(a.bottom - 12, from + 40);
        const w = ctx.measureText(n.text).width / 2 + 4;
        // "Stops being enough" starts at its mark: the lines climb there, so there is room to its right.
        const tx = Math.min(Math.max(n.kind === "stop" ? x + w - 12 : x, a.left + w), a.right - w);
        if (!above) {
          // Under every line in the stretch the text covers.
          const spot = (r) => Math.max(scales.y.getPixelForValue(r.need), scales.y.getPixelForValue(r.pay));
          const lowest = Math.max(...o.rows.filter((r) => Math.abs(scales.x.getPixelForValue(r.x) - tx) < w).map(spot));
          y = Math.min(a.bottom - 12, Math.max(y, lowest + 18));
          // Two notes side by side would run into each other: the later one goes a line lower.
          const hit = below.find((b) => tx - w < b.right && tx + w > b.left && Math.abs(y - b.y) < 22);
          if (hit) y = hit.y + 24 < a.bottom - 8 ? hit.y + 24 : hit.y - 24;
          below.push({ left: tx - w, right: tx + w, y });
        }
        ctx.strokeStyle = n.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, from + (above ? -5 : 5));
        ctx.lineTo(x, y + (above ? 9 : -9));
        ctx.stroke();
        texts.push([n.text, tx, y, n.color]);
      });
      ctx.textBaseline = "middle";
      texts.forEach(([text, x, y, ink]) => { ctx.fillStyle = ink; write(text, x, y); });
      ctx.restore();
    },
  };

  function chartConfig(animate) {
    const t = Dash.chartTheme();
    const need = color("--down");
    const enough = color("--up");
    const amber = color("--c2");
    const single = state.cities.length === 1;
    const share = state.show === "share";
    const datasets = [];
    const items = [];
    let gap = null;
    let marked = [];
    const line = (label, col, rows, key, extra) => ({
      label,
      data: rows.map((r) => ({ x: r.x, y: share ? r.share * 100 : r[key], row: r })),
      borderColor: col,
      backgroundColor: col,
      borderWidth: 2.5,
      borderJoinStyle: "round",
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBorderWidth: 2,
      pointHoverBorderColor: t.surface,
      tension: 0,
      ...(extra || {}),
    });
    state.cities.forEach((id) => {
      const rows = rowsOf(id);
      const last = rows[rows.length - 1];
      const col = cityColor(id);
      const name = city(id).name;
      if (share) {
        datasets.push(line(name, col, rows, "share"));
        items.push({ x: last.x, value: last.share * 100, number: pct(last.share), name, color: col });
      } else if (single) {
        const wash = (c) => Dash.withAlpha(c, 0.16);
        datasets.push(line("Income needed", need, rows, "need", { borderWidth: 3, fill: { target: "+1", above: wash(need), below: wash(enough) } }));
        datasets.push(line("Typical pay", enough, rows, "pay", { borderWidth: 3 }));
        items.push({ x: last.x, value: last.need, number: kr(last.need), name: "what you need", color: need });
        items.push({ x: last.x, value: last.pay, number: kr(last.pay), name: "typical pay", color: enough });
        gap = { number: kr(Math.abs(last.need - last.pay)), text: last.need > last.pay ? "short" : "to spare", color: last.need > last.pay ? amber : enough };
        marked = notes(rows).map((n) => ({ ...n, color: { worst: need, best: enough, closest: amber, stop: amber }[n.kind] }));
      } else {
        datasets.push(line(name + ", income needed", col, rows, "need", { fill: { target: "+1", above: Dash.withAlpha(col, 0.09), below: Dash.withAlpha(col, 0.03) } }));
        datasets.push(line(name + ", typical pay", col, rows, "pay", { borderWidth: 2, borderDash: [6, 4] }));
        items.push({ x: last.x, value: last.need, number: kr(last.need), name: name + ", needed", color: col });
      }
    });
    // Pay is close to the same in every city, so all of them share one label.
    if (!share && !single) {
      const pays = state.cities.map((id) => rowsOf(id).slice(-1)[0]);
      const low = Math.min(...pays.map((r) => r.pay));
      const high = Math.max(...pays.map((r) => r.pay));
      items.push({ x: pays[0].x, value: (low + high) / 2, number: Math.round(low / 1000) + "k–" + Math.round(high / 1000) + "k kr", name: "typical pay", color: t.textSecondary });
    }
    return {
      type: "line",
      data: { datasets },
      plugins: [marks, ends],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : Dash.motion.reduced() ? false : { duration: 420, easing: "easeOutQuart" },
        layout: { padding: { top: 24, right: single && !share ? 176 : 170 } },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: D().first,
            max: datasets[0].data[datasets[0].data.length - 1].x,
            grid: { display: false },
            border: { color: t.border },
            ticks: { color: t.textSecondary, font: Dash.chartNumberFont(), stepSize: 2, maxRotation: 0, autoSkip: true, includeBounds: false, callback: (v) => String(v) },
          },
          y: {
            beginAtZero: true,
            grace: "6%",
            grid: { color: t.grid, drawTicks: false },
            border: { display: false },
            ticks: { color: t.textSecondary, font: Dash.chartNumberFont(), padding: 8, maxTicksLimit: 9, callback: (v) => (share ? v + "%" : v ? (v / 1000).toLocaleString("en-US") + "k" : "0") },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(t),
            footerColor: t.textSecondary,
            footerFont: { ...Dash.chartFont(), weight: "400" },
            callbacks: {
              title: (list) => (list.length ? quarterName(list[0].raw.row.i) : ""),
              label: (item) => " " + item.dataset.label + ": " + (share ? pct(item.raw.row.share) + " of what you need" : kr(item.raw.y)),
              footer: (list) => {
                if (!single || !list.length) return "";
                const r = list[0].raw.row;
                return [
                  (r.need > r.pay ? "Short by " : "To spare: ") + kr(Math.abs(r.need - r.pay)),
                  "Home " + kr(r.price) + ", loan at " + r.rate.toFixed(1) + "%",
                  "A month: " + kr(r.payment / 12) + " to the loan, " + Math.round(r.tax / 12).toLocaleString("en-US") + " kr in home taxes",
                ];
              },
            },
          },
          endLabels: { items, gap, text: t.text },
          haAffordNotes: share ? { line: 100, lineColor: t.textSecondary, lineText: "100%: pay is enough", paper: t.surface } : { items: marked, rows: single ? rowsOf(state.cities[0]) : [], paper: t.surface },
        },
      },
    };
  }

  /* ---------- The section ---------- */

  const SOURCES = [
    ["Finans Danmark BM010 (sale prices per m², 1992–2026)", "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM010"],
    ["DST INDKF122 (household income, 1987–2025)", "https://www.statbank.dk/INDKF122"],
    ["DST BOL103 (size of homes, 2026)", "https://www.statbank.dk/BOL103"],
    ["DST SBLON2 (earnings after mid 2025)", "https://www.statbank.dk/SBLON2"],
    ["DST DNRENTA, MPK3 and DNRNURI (mortgage rates)", "https://www.statbank.dk/DNRNURI"],
    ["Skatteministeriet (tax on the home's value)", "https://svmn.dk/tal-og-metode/satser/skattehistorik/ejendomsvaerdiskatteregler-en-historisk-oversigt"],
    ["DST INDKF111 (land tax)", "https://www.statbank.dk/INDKF111"],
  ];

  function segmented(id, label, opts, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="ha-af-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="ha-af-' + id + '-label" data-af="' + id + '">' +
      opts.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (o.value === current) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  function html() {
    return `
      <section class="ha-part" aria-labelledby="ha-part-title">
        <header class="ha-part-head">
          <p class="ha-part-eyebrow">Part 2 · The big cities</p>
          <h2 id="ha-part-title">Can a typical household buy a home?</h2>
          <p class="ha-part-lead">Above, one family owned a house for a lifetime. Here the question is getting in:
            how much you must earn to buy a home in Denmark's largest cities, and how much people there do earn.</p>
        </header>
        <div class="card sg-card ha-afford" id="ha-card-afford">
          <div class="ha-afford-controls">
            <div class="wt-control"><span class="wt-control-label" id="ha-af-cities-label">Cities (pick several)</span>
              <div class="ha-cities" role="group" aria-labelledby="ha-af-cities-label" data-af="cities">
                ${D().cities.map((c) => '<button type="button" data-value="' + c.id + '" aria-pressed="' + state.cities.includes(c.id) + '"><i style="background:' + cityColor(c.id) + '"></i>' + esc(c.name) + "</button>").join("")}
              </div>
            </div>
            ${segmented("home", "Home", HOMES, state.home)}
            ${segmented("show", "Show", SHOWS, state.show)}
          </div>
          <div class="card-head"><div class="card-title">
            <h2 id="ha-afford-title"></h2>
            <p class="card-sub" id="ha-afford-sub"></p>
          </div></div>
          <div class="sg-chart ha-afford-chart"><canvas id="ha-afford-canvas" role="img" aria-labelledby="ha-afford-title"></canvas></div>
          <details class="sg-source ha-source"><summary><span class="sg-badge is-read" title="Experimental: the page joins several sources and makes assumptions">Experimental</span> <span class="ha-source-word">Sources</span></summary><span><b>Source:</b> ${SOURCES.map(([s, url]) => '<a href="' + url + '" target="_blank" rel="noopener">' + esc(s) + "</a>").join(" · ")}. <b>Period:</b> ${D().first}–${esc(D().last)}.</span></details>
        </div>
        ${methodHtml()}
        ${Dash.housingBuyerAge.html()}
      </section>`;
  }

  function methodHtml() {
    const sizes = (home) => D().cities.map((c) => esc(c.name) + " " + c[home].sqm).join(", ");
    return `
      <details class="ha-method ha-fold">
        <summary>How this graph is calculated</summary>
        <ol>
          <li><b>The home.</b> The median size of the homes people live in there (2026, rented ones included), times the average
            price per m² of homes sold that quarter. These two sources have no median sale price by city, so this stands in for it.
            The size is the same in every year. Apartments, m²: ${sizes("flat")}. Detached houses, m²: ${sizes("house")}.
            Apartments for sale are often bigger: the median in Copenhagen was 84 m² in December 2026, which takes about 13% more income.</li>
          <li><b>The loan.</b> 80% of the price on a 30-year fixed-rate mortgage at that quarter's rate, including the
            bank's yearly fee (bidrag; 0.5–0.6% before late 2013 is our estimate). The other 20% is the buyer's own money.</li>
          <li><b>The taxes.</b> The tax on the home's value by the law of each year, for someone who buys that year, and the land
            tax home-owning couples in the city paid per krone of house price (before 2010 it follows Denmark's). Apartments use the
            same rate. New buyers can pay more land tax than this since 2024, because earlier owners have a rebate.</li>
          <li><b>Income needed.</b> The loan payment and the taxes may take 30% of income before tax, the rule the American
            chart behind this one uses.</li>
          <li><b>Typical pay.</b> The median income before tax of all households in the municipality, singles included, worked out from
            Statistics Denmark's income bands. Yearly numbers, joined by a straight line; after mid 2025 they
            follow Denmark's average earnings, because the income statistics stop there.</li>
        </ol>
        <p><b>Left out:</b> insurance, upkeep and the owners' association fee, which make the real bar higher, and the tax you
          get back on mortgage interest, which makes it lower. Two people with pay will often earn more than the median household,
          because many households are one person.</p>
      </details>`;
  }

  let chart = null;
  let root = null;

  function update(animate) {
    root.querySelector("#ha-afford-title").textContent = title();
    root.querySelector("#ha-afford-sub").textContent = sub();
    const cfg = chartConfig(animate);
    // A new number of lines, or other ones: start again, so lines don't glide into other cities.
    if (chart) chart.destroy();
    chart = new window.Chart(root.querySelector("#ha-afford-canvas"), cfg);
  }

  function wire(onChange) {
    root.querySelector("#ha-card-afford").addEventListener("click", (e) => {
      const b = e.target.closest("[data-af] button[data-value]");
      if (!b) return;
      const box = b.closest("[data-af]");
      const v = b.dataset.value;
      if (box.dataset.af === "cities") {
        const on = state.cities.includes(v);
        if (on && state.cities.length === 1) return; // one city always stays
        const picked = on ? state.cities.filter((id) => id !== v) : state.cities.concat(v);
        state.cities = D().cities.map((c) => c.id).filter((id) => picked.includes(id));
        box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(state.cities.includes(x.dataset.value))));
      } else {
        state[box.dataset.af] = v;
        box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      }
      update(false);
      onChange();
    });
  }

  function create(container, onChange, animate) {
    root = container;
    wire(onChange);
    update(animate);
    Dash.housingBuyerAge.create(container, animate);
  }

  function destroy() {
    Dash.housingBuyerAge.destroy();
    if (chart) chart.destroy();
    chart = null;
  }

  // The picks travel in the link: &cities=kbh,aarhus&home=house&pay=share
  function readParams(params) {
    const ids = (params.get("cities") || "").split(",").filter((id) => city(id));
    state.cities = ids.length ? D().cities.map((c) => c.id).filter((id) => ids.includes(id)) : DEFAULTS.cities.slice();
    state.home = params.get("home") === "house" ? "house" : DEFAULTS.home;
    state.show = params.get("pay") === "share" ? "share" : DEFAULTS.show;
  }

  function writeParams(params) {
    if (state.cities.join() !== DEFAULTS.cities.join()) params.set("cities", state.cities.join(","));
    if (state.home !== DEFAULTS.home) params.set("home", state.home);
    if (state.show !== DEFAULTS.show) params.set("pay", state.show);
  }

  Dash.housingAfford = { html, create, destroy, readParams, writeParams, series, sums, notes, state };
})();
