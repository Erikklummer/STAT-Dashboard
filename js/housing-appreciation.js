/*
 * housing-appreciation.js — the experimental "Housing appreciation" page
 * (Economy, Erik's idea, Dec 2026).
 *
 * The question: a typical family buys a house at the typical first-time
 * buyer's age (32) and lives there until the state pension age. How big is the
 * house's gain in value next to everything the family earned in those years?
 * All money is in today's kroner (inflation taken out), and the real cost of
 * the mortgage (at the interest rate of the year they bought) is counted too.
 *
 *   3D       on top: the gain after taxes next to the income after tax for every
 *            year of buying and every length of owning, as a landscape you can
 *            turn (js/housing-surface.js)
 *   Chart 1  the gain as a share of income, one bar pair per purchase year
 *   Chart 2  (beside chart 1) the picked family year by year: income and the
 *            house's gain added up, before and after income tax and the taxes
 *            on the home
 *   Budgets  under each chart, the picked family as a budget: income and its
 *            tax; the house from price paid to its gain after taxes
 *   Chart 3  how the share grew year by year after buying, for a few years
 *   Chart 3  what goes in: house price vs income, mortgage rate vs inflation
 *   Text     how it is calculated, sources, what's left out
 *
 * Sums: js/housing-appreciation-model.js. Numbers: js/data/housing-appreciation.js.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_APPRECIATION_DATA;
  const M = () => Dash.housingAppreciationModel;

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const color = (name) => Dash.cssColor(name) || "#888";
  // 1,234,567 kr -> "1.23M kr"; 456,000 -> "456k kr"
  const kr = (v) => {
    const a = Math.abs(v);
    const s = a >= 1e6 ? num(a / 1e6, 2) + "M" : num(Math.round(a / 1000)) + "k";
    return (v < 0 ? "−" : "") + s + " kr";
  };
  const pct = (v, d = 0) => (v < 0 ? "−" : "") + num(Math.abs(v * 100), d) + "%";
  const signedPct = (v) => (v > 0 ? "+" : "") + pct(v);

  // Four single municipalities first (Erik, Dec 2026), then the wider areas.
  const AREAS = [
    { value: "gentofte", label: "Gentofte", long: "Gentofte Municipality", fd: true },
    { value: "herlev", label: "Herlev", long: "Herlev Municipality", fd: true },
    { value: "rodovre", label: "Rødovre", long: "Rødovre Municipality", fd: true },
    { value: "greve", label: "Greve", long: "Greve Municipality", fd: true },
    { value: "omegn", label: "Copenhagen suburbs", long: "the Copenhagen suburbs (Københavns omegn)" },
    { value: "kbh", label: "City of Copenhagen", long: "the City of Copenhagen (Byen København)" },
    { value: "dk", label: "All Denmark", long: "all of Denmark" },
  ];
  const AGES = [28, 30, 32, 34, 36];
  const PATH_YEARS = [1970, 1980, 1990, 2000, 2010];
  const MIN_YEARS = 5; // the bar chart shows families that have owned their house this long

  // What is picked, kept while the page is open.
  const state = { area: "gentofte", buyAge: 32, refinance: true, show: "share", pick: 1980, surface: Dash.housingSurface.start() };
  const options = () => ({ area: state.area, buyAge: state.buyAge, refinance: state.refinance });
  const areaInfo = () => AREAS.find((a) => a.value === state.area);

  function palette() {
    const t = Dash.chartTheme();
    return {
      ...t,
      gain: color("--c2"), // ochre: the price gain
      net: color("--c3"), // blue: after the mortgage
      income: color("--c5"), // purple: the family's income
      up: color("--up"),
      down: color("--down"),
      tint: color("--tint"),
      lines: [color("--c1"), color("--c2"), color("--c3"), color("--c5"), color("--series-6"), color("--series-7")],
      pick: color("--text"),
    };
  }

  /* ---------- Chart.js add-ons used here ---------- */

  // A pale band behind the picked purchase year, and a dashed line just after
  // it with the picked family's years written at its top (Erik, Dec 2026: the
  // line and the pale part follow the year you click): { band, text, color }.
  const marks = {
    id: "haMarks",
    beforeDatasetsDraw(chart, args, o) {
      if (!o) return;
      const { ctx, chartArea: a, scales } = chart;
      const x = scales.x;
      ctx.save();
      if (o.band != null) {
        const i = x.getLabels().indexOf(o.band);
        if (i >= 0) {
          const w = x.width / x.getLabels().length;
          ctx.fillStyle = o.bandColor;
          ctx.fillRect(x.getPixelForValue(i) - w / 2, a.top, w, a.bottom - a.top);
        }
      }
      if (o.band != null && o.text) {
        const labels = x.getLabels();
        const i = labels.indexOf(o.band);
        if (i >= 0) {
          const step = labels.length > 1 ? x.getPixelForValue(1) - x.getPixelForValue(0) : x.width;
          const px = x.getPixelForValue(i) + step / 2;
          ctx.strokeStyle = o.color;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(px, a.top);
          ctx.lineTo(px, a.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = o.color;
          ctx.font = "500 12px " + Dash.chartFont().family;
          ctx.textBaseline = "top";
          ctx.textAlign = "right";
          // The text sits left of the line, or right of it when there's more room
          // there; the short text when the long one fits on neither side.
          const room = Math.max(px - a.left, a.right - px);
          const text = ctx.measureText(o.text).width + 12 > room && o.short ? o.short : o.text;
          const w = ctx.measureText(text).width + 12;
          const left = px - a.left > w || px - a.left > a.right - px;
          ctx.textAlign = left ? "right" : "left";
          ctx.fillText(text, left ? px - 6 : px + 6, a.top + 4);
        }
      }
      ctx.restore();
    },
  };

  // Names written at the right end of each line (no legend box): { items: [{ text, color, y }] }.
  const endLabels = {
    id: "endLabels",
    afterDatasetsDraw(chart, args, o) {
      if (!o || o.display === false) return;
      const { ctx } = chart;
      const items = [];
      chart.data.datasets.forEach((ds, i) => {
        if (!ds.haName || !chart.isDatasetVisible(i)) return;
        const meta = chart.getDatasetMeta(i);
        const last = meta.data[meta.data.length - 1];
        if (!last) return;
        items.push({ text: ds.haName, color: ds.borderColor, x: last.x, y: last.y });
      });
      // Nudge names at least 15px apart, top to bottom.
      items.sort((a, b) => a.y - b.y);
      for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 15) items[i].y = items[i - 1].y + 15;
      ctx.save();
      ctx.font = "600 12px " + Dash.chartFont().family;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      items.forEach((l) => {
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x + 8, l.y);
      });
      ctx.restore();
    },
  };

  const axisTitle = (p, text) => ({ display: true, text, color: p.textSecondary, font: Dash.chartFont() });
  const yAxis = (p, title, format, extra) => ({
    grid: { color: (c) => (c.tick && c.tick.value === 0 ? p.textSecondary : p.grid), drawTicks: false },
    border: { display: false },
    title: axisTitle(p, title),
    ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), padding: 8, maxTicksLimit: 6, callback: format },
    ...(extra || {}),
  });
  const xAxis = (p, extra) => ({
    grid: { display: false },
    border: { color: p.border },
    ticks: { color: p.textSecondary, font: Dash.chartNumberFont(), maxRotation: 0, autoSkip: true, maxTicksLimit: 12 },
    ...(extra || {}),
  });

  /* ---------- The charts ---------- */

  function barChart(p, list, animate) {
    const labels = list.map((c) => String(c.buyYear));
    // Bars after the picked year are pale, so the picked family stands at the edge.
    const alpha = (c, col) => (c.buyYear <= state.pick ? col : Dash.withAlpha(col, 0.35));
    const picked = list.find((c) => c.buyYear === state.pick);
    const lineText = picked
      ? "Bought " + picked.buyYear + " · pension age " + picked.retireAge + " in " + picked.endYear
      : "";
    const firstOpen = list.find((c) => !c.complete);
    return {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "House gain", data: list.map((c) => c.share * 100), backgroundColor: list.map((c) => alpha(c, p.gain)), haKey: "share" },
          { label: "After the mortgage", data: list.map((c) => c.netShare * 100), backgroundColor: list.map((c) => alpha(c, p.net)), haKey: "netShare" },
        ],
      },
      plugins: [marks],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : { duration: 420, easing: "easeOutQuart" },
        layout: { padding: { top: 24, right: 8 } },
        datasets: { bar: { categoryPercentage: 0.82, barPercentage: 0.92 } },
        interaction: { mode: "index", intersect: false },
        onHover: (e, els, chart) => (chart.canvas.style.cursor = els.length ? "pointer" : "default"),
        onClick: (e, els) => {
          if (!els.length) return;
          state.pick = list[els[0].index].buyYear;
          // After Chart.js has finished handling the click.
          requestAnimationFrame(() => update(false));
        },
        scales: {
          x: xAxis(p, {
            title: axisTitle(p, "Year they bought (at " + state.buyAge + ")" + (firstOpen ? ". From " + firstOpen.buyYear + ": not at pension age yet" : "")),
          }),
          y: yAxis(p, "Gain as a share of their income", (v) => v + "%"),
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            footerFont: { ...Dash.chartFont(), weight: "400" },
            callbacks: {
              title: (items) => {
                const c = list[items[0].dataIndex];
                return "Bought in " + c.buyYear + (c.complete ? ", pension age in " + c.endYear : ", " + (c.lastYear - c.buyYear) + " years so far");
              },
              label: (item) => {
                const c = list[item.dataIndex];
                return item.datasetIndex === 0
                  ? " House gain: " + pct(c.share, 1) + " of income (" + kr(c.gain) + ")"
                  : " After the mortgage: " + pct(c.netShare, 1) + " (" + kr(c.netGain) + ")";
              },
              footer: () => "Click to follow this family",
            },
          },
          haMarks: { band: String(state.pick), bandColor: p.tint, text: lineText, short: picked ? picked.buyYear + " → " + picked.endYear : "", color: p.textSecondary },
        },
      },
    };
  }

  // The picked family, year by year (Erik, Dec 2026), beside the bar chart:
  // everything they earned and the house's gain, each added up since they
  // bought, before and after tax, on one scale so the two compare fairly. The
  // shaded gap between a pale line (before tax) and its solid line is the tax.
  // Selling a home you live in is tax-free in Denmark, so "after tax" is also
  // what the gain would be worth if they sold.
  function keptChart(p, animate) {
    const c = M().cohort(state.pick, options());
    const rows = [{ year: c.buyYear, income: 0, incomeAfterTax: 0, incomeTax: 0, gain: 0, gainAfterTax: 0, propertyTax: 0 }].concat(c.path);
    const line = (name, col, key, solid) => ({
      label: name,
      haName: solid ? name : "",
      data: rows.map((r) => ({ x: r.year, y: r[key] })),
      borderColor: solid ? col : Dash.withAlpha(col, 0.5),
      backgroundColor: solid ? Dash.withAlpha(col, 0.14) : col,
      fill: solid ? "-1" : false,
      borderWidth: solid ? 2.5 : 1.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBorderWidth: 2,
      pointHoverBorderColor: p.surface,
      cubicInterpolationMode: "monotone",
    });
    const mkr = (v) => (v === 0 ? "0" : (v < 0 ? "−" : "") + num(Math.abs(v) / 1e6, Math.abs(v) % 1e6 ? 1 : 0) + "M");
    const footer = (items) => {
      const i = items[0].dataIndex;
      if (!i) return "";
      const r = rows[i];
      const prev = rows[i - 1];
      const y = r.year - 1;
      const inc = r.income - prev.income;
      const t = r.taxYear;
      return (
        "In " + y + ": earned " + kr(inc) + ", " + pct((r.incomeTax - prev.incomeTax) / inc) + " in income tax" +
        "\nTaxes on the home in " + y + ": " + kr(t.land + t.valueTax) + " (land tax " + kr(t.land) + ", tax on its value " + kr(t.valueTax) + ")" +
        "\n  " + (y <= 1999 ? "imputed rent" : "property value tax") + " worked out on a valuation of " + num(Math.round(t.valuation / 1000) * 1000) + " kr (kr of that year)" +
        "\nSo far: " + kr(r.incomeTax) + " income tax, " + kr(r.propertyTax) + " taxes on the home"
      );
    };
    return {
      type: "line",
      data: {
        datasets: [
          line("Income before tax", p.income, "income", false),
          line("Income, after tax", p.income, "incomeAfterTax", true),
          line("House gain before tax", p.gain, "gain", false),
          line("House gain, after tax", p.gain, "gainAfterTax", true),
        ],
      },
      plugins: [endLabels],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : { duration: 420, easing: "easeOutQuart" },
        layout: { padding: { top: 8, right: 136 } },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: xAxis(p, { type: "linear", min: c.buyYear, max: c.lastYear, title: axisTitle(p, "Year (bought " + c.buyYear + ", " + (c.complete ? "pension age " + c.endYear : "counted to " + c.lastYear) + ")"), ticks: { ...xAxis(p).ticks, stepSize: 5, callback: (v) => String(v) } }),
          y: yAxis(p, "Added up since buying, today's kroner", mkr),
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            footerFont: { ...Dash.chartFont(), weight: "400" },
            callbacks: {
              title: (items) => (items.length ? "Start of " + items[0].raw.x + ", " + (items[0].raw.x - c.buyYear) + " years after buying" : ""),
              label: (item) => " " + item.dataset.label + ": " + kr(item.raw.y),
              footer,
            },
          },
          endLabels: {},
        },
      },
    };
  }

  function keptSub() {
    const c = M().cohort(state.pick, options());
    const land = c.path.reduce((s, r) => s + r.taxYear.land, 0);
    return (
      "The family that bought in " + c.buyYear + ". They earned <b>" + esc(kr(c.income)) + "</b> in " + c.buyYear + "–" + (c.lastYear - 1) +
      " and paid " + esc(kr(c.incomeTax)) + " (" + pct(c.incomeTax / c.income) + ") in income tax. The house gained <b>" + esc(kr(c.gain)) +
      "</b> after inflation; taxes on the home took " + esc(kr(c.propertyTax)) + " (land tax " + esc(kr(land)) + ", tax on its value " +
      esc(kr(c.propertyTax - land)) + "). Selling is tax-free, so if they sold they would keep <b>" + esc(kr(c.gainAfterTax)) +
      "</b>: " + pct(c.shareAfterTax, 1) + " of the income they kept (" + pct(c.share, 1) + " before tax)."
    );
  }

  function pathChart(p, animate) {
    const years = PATH_YEARS.slice();
    if (!years.includes(state.pick)) years.push(state.pick);
    const key = { share: "share", net: "netShare", tax: "shareAfterTax" }[state.show];
    const datasets = years
      .map((y, i) => {
        const c = M().cohort(y, options());
        if (!c) return null;
        const picked = y === state.pick;
        const col = picked ? p.pick : p.lines[i % p.lines.length];
        return {
          label: String(y),
          haName: String(y) + (picked ? " (picked)" : ""),
          data: [{ x: 0, y: 0 }].concat(c.path.map((r) => ({ x: r.owned, y: r[key] * 100 }))),
          borderColor: col,
          backgroundColor: col,
          borderWidth: picked ? 3 : 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBorderWidth: 2,
          pointHoverBorderColor: p.surface,
          tension: 0,
          cubicInterpolationMode: "monotone",
          haCohort: c,
        };
      })
      .filter(Boolean);
    return {
      type: "line",
      data: { datasets },
      plugins: [endLabels],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : { duration: 420, easing: "easeOutQuart" },
        layout: { padding: { top: 8, right: 96 } },
        interaction: { mode: "nearest", intersect: false },
        scales: {
          x: xAxis(p, { type: "linear", min: 0, title: axisTitle(p, "Years since they bought"), ticks: { ...xAxis(p).ticks, stepSize: 5 } }),
          y: yAxis(p, { share: "House gain as a share of income so far", net: "Gain after the mortgage as a share of income so far", tax: "Gain after property tax ÷ income after tax, so far" }[state.show], (v) => v + "%"),
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            footerFont: { ...Dash.chartFont(), weight: "400" },
            callbacks: {
              title: (items) => (items.length ? "Bought in " + items[0].dataset.label + ", after " + items[0].raw.x + " years" : ""),
              label: (item) => " " + pct(item.raw.y / 100, 1) + " of their income so far",
            },
          },
          endLabels: {},
        },
      },
    };
  }

  function inputChart(p, which, animate) {
    const d = D();
    const area = d.areas[state.area];
    const years = [];
    for (let y = 1970; y <= d.last; y++) years.push(y);
    const at = (arr, y) => arr[y - d.first];
    const line = (name, col, data, dash) => ({
      label: name,
      haName: name,
      data,
      borderColor: col,
      backgroundColor: col,
      borderWidth: 2,
      borderDash: dash || [],
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBorderWidth: 2,
      pointHoverBorderColor: p.surface,
      cubicInterpolationMode: "monotone",
    });
    let datasets;
    let y;
    let fmt;
    if (which === "prices") {
      datasets = [
        line("House", p.gain, years.map((t) => ({ x: t, y: M().real(at(area.price, t), t) }))),
        line("Couple's income", p.net, years.map((t) => ({ x: t, y: M().real(at(area.income["30-34"], t), t) }))),
      ];
      fmt = (v) => kr(v).replace(" kr", "");
      y = yAxis(p, "Today's kroner", fmt, { min: 0 });
    } else {
      datasets = [
        line("Mortgage rate", p.down, years.map((t) => ({ x: t, y: at(d.rate, t) }))),
        line("Inflation", p.textSecondary, years.map((t) => ({ x: t, y: (at(d.cpi, t) / at(d.cpi, t - 1) - 1) * 100 })), [6, 4]),
      ];
      fmt = (v) => v + "%";
      y = yAxis(p, "% a year", fmt);
    }
    return {
      type: "line",
      data: { datasets },
      plugins: [endLabels],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 700, easing: "easeOutQuart" } : { duration: 420, easing: "easeOutQuart" },
        layout: { padding: { top: 8, right: 110 } },
        interaction: { mode: "index", intersect: false },
        scales: { x: xAxis(p, { type: "linear", min: 1970, max: d.last, ticks: { ...xAxis(p).ticks, stepSize: 10, callback: (v) => String(v) } }), y },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            footerColor: p.textSecondary,
            footerFont: { ...Dash.chartFont(), weight: "400" },
            callbacks: {
              title: (items) => (items.length ? String(items[0].raw.x) : ""),
              label: (item) => " " + item.dataset.label + ": " + (which === "prices" ? kr(item.raw.y) : num(item.raw.y, 1) + "%"),
            },
          },
          endLabels: {},
        },
      },
    };
  }

  /* ---------- Page parts ---------- */

  function segmentedHtml(id, label, opts, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="ha-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="ha-' + id + '-label" id="ha-' + id + '">' +
      opts.map((o) => '<button type="button" data-value="' + esc(o.value) + '" aria-pressed="' + (String(o.value) === String(current)) + '">' + esc(o.label) + "</button>").join("") +
      "</div></div>"
    );
  }

  // Under each chart, the picked family's numbers as a budget (Erik, Dec 2026):
  // left their income and the tax on it, right the house from price paid to
  // what the gain is after taxes and how big it is next to their income.
  // A row: [label, kr, kind] with kind "" | "minus" | "total"; meta is small grey text.
  const rowHtml = (label, value, kind, meta) =>
    '<div class="ha-row' + (kind ? " is-" + kind : "") + '"><dt>' + label + (meta ? '<span class="ha-row-meta">' + meta + "</span>" : "") +
    "</dt><dd>" + (kind === "minus" ? "− " + kr(Math.abs(value)) : kind === "plus" ? "+ " + kr(Math.abs(value)) : kr(value)) + "</dd></div>";
  // A thin bar split in what was kept and what went in tax.
  const splitHtml = (kept, tax, cls, keptText, taxText) => {
    const k = Math.max(0, kept);
    const t = Math.max(0, tax);
    const w = (v) => (k + t > 0 ? (100 * v) / (k + t) : 0).toFixed(1) + "%";
    return (
      '<div class="ha-split ' + cls + '" role="img" aria-label="' + esc(keptText + ", " + taxText) + '">' +
      '<span class="is-kept" style="width:' + w(k) + '"></span><span class="is-tax" style="width:' + w(t) + '"></span></div>' +
      '<p class="ha-split-key"><span>' + esc(keptText) + "</span><span>" + esc(taxText) + "</span></p>"
    );
  };

  function budgets() {
    const c = M().cohort(state.pick, options());
    if (!c) return { income: "", house: "" };
    const span = c.buyYear + "–" + (c.lastYear - 1);
    const years = c.lastYear - c.buyYear;
    const who = "Bought in " + c.buyYear + " at " + c.buyAge + ", pension age " + c.retireAge + " in " + c.endYear +
      (c.complete ? "" : " (counted to " + c.lastYear + ")") + ". Today's kroner.";
    const land = c.path.reduce((t, r) => t + r.taxYear.land, 0);
    const valueTax = c.propertyTax - land;
    const rise = c.gain >= 0;
    const refi = c.refinances.length
      ? ", refinanced in " + c.refinances.map((r) => r.year + " (" + num(r.rate, 1) + "%)").join(", ")
      : "";
    const calcBtn =
      '<button type="button" class="ha-calc-btn" data-ha-calc>' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="1.5" width="10" height="13" rx="1"/><path d="M5.5 4.5h5M5.5 7.5h1M9.5 7.5h1M5.5 10h1M9.5 10h1M5.5 12.5h1M9.5 12.5h1"/></svg>' +
      "Show the full calculation, year by year</button>";
    // The mortgage's real cost: interest, minus what inflation took off the debt.
    const shrink = c.interest - c.mortgageCost;
    const paidOff = c.paidOff ? "paid off in " + c.paidOff : esc(kr(c.debtLeft)) + " still owed in " + c.lastYear;
    // Inflation, shown in both budgets (Erik, Dec 2026): each year's money is
    // turned into today's kroner with the consumer price index of that year,
    // then added up. The "not adjusted" sums show what that changes.
    const det = c.path.map((r) => r.detail);
    const incomeNominal = det.reduce((t, r) => t + r.income, 0);
    const buyFactor = det[0].toToday;
    const endFactor = c.toTodayEnd;
    const today = D().last;
    const valueNominal = c.value / endFactor;
    const x = (f) => "×" + num(f, 2);
    const income = `
      <h3 class="ha-budget-title">Their income, ${span}</h3>
      <p class="ha-budget-sub">${esc(who)}</p>
      <dl class="ha-rows">
        ${rowHtml("Income before tax", c.income, "", "The couple's median income, " + years + " years, each year in " + today + " kroner, then added up")}
        ${rowHtml("Income tax", c.incomeTax, "minus", pct(c.incomeTax / c.income) + " of it, incl. labour market contribution")}
        ${rowHtml("Kept after tax", c.incomeAfterTax, "total")}
      </dl>
      ${splitHtml(c.incomeAfterTax, c.incomeTax, "is-income", "Kept " + pct(c.incomeAfterTax / c.income), "Tax " + pct(c.incomeTax / c.income))}
      <p class="ha-budget-note"><b>Inflation:</b> prices rose ${x(buyFactor)} from ${c.buyYear} to ${today} (consumer price index).
        So each year's pay is multiplied by how much prices have risen since that year, from ${x(buyFactor)} for ${c.buyYear}
        down to ${x(det[det.length - 1].toToday)} for ${c.lastYear - 1}, before it is added up. Without that, in the kroner of each year,
        their income was ${esc(kr(incomeNominal))}.</p>
      ${calcBtn}`;
    const house = `
      <h3 class="ha-budget-title">Their house, ${c.buyYear}–${c.lastYear}</h3>
      <p class="ha-budget-sub">The same house all the way, in today's kroner. Selling a home you live in is tax-free.</p>
      <dl class="ha-rows">
        ${rowHtml("Paid for the house", c.price, "", esc(kr(c.pricePaid)) + " in " + c.buyYear + " kroner " + x(buyFactor) + " inflation to " + today)}
        ${rowHtml("Worth in " + c.lastYear, c.value, "", c.lastYear < today ? esc(kr(valueNominal)) + " in " + c.lastYear + " kroner " + x(endFactor) + " inflation to " + today : "In " + today + " kroner")}
        ${rowHtml(rise ? "Price increase" : "Price fall", c.gain, "total", "Worth − paid, both in " + today + " kroner. Without taking out inflation it would look like " + esc(kr(valueNominal - c.pricePaid)))}
        ${rowHtml("Land tax", land, "minus", "Grundskyld, all years")}
        ${rowHtml(c.buyYear < 2000 ? "Tax on its value" : "Property value tax", valueTax, "minus", c.buyYear < 2000 ? "Imputed rent tax to 1999, property value tax from 2000" : "Ejendomsværdiskat")}
        ${rowHtml("Gain after taxes", c.gainAfterTax, "total", rise && c.gain > 0 ? pct(c.propertyTax / c.gain) + " of the increase went in tax" : "")}
        ${rowHtml("Mortgage, real cost", c.mortgageCost, c.mortgageCost >= 0 ? "minus" : "plus",
          "80% loan at " + num(c.rate, 1) + "%" + esc(refi) + ", " + paidOff + ". Interest " + esc(kr(c.interest)) + ", minus " + esc(kr(shrink)) + " inflation took off the debt")}
        ${rowHtml("Total return on the house", c.totalReturn, "total", "Gain − taxes on the home − the mortgage's real cost")}
      </dl>
      ${c.gain > 0 ? splitHtml(c.gainAfterTax, Math.min(c.propertyTax, c.gain), "is-house", "Kept " + pct(Math.max(0, c.gainAfterTax) / c.gain), "Tax " + pct(c.propertyTax / c.gain)) : ""}
      <div class="ha-budget-big">
        <span class="ha-big-label">The house's increase ÷ their income</span>
        <span class="ha-big-value">${pct(c.share, 1)}</span>
        <span class="ha-big-meta">After taxes on both: <b>${pct(c.shareAfterTax, 1)}</b> (gain after taxes ÷ income after tax)</span>
        <span class="ha-big-meta">Total return ÷ income after tax: <b>${pct(c.totalReturn / c.incomeAfterTax, 1)}</b></span>
      </div>
      ${calcBtn}`;
    return { income, house };
  }

  /* ---------- "Show the full calculation" (Erik, Dec 2026) ----------
     Every year of the picked family in kroner of that year, then the totals
     added up again here from those rows, each next to the number the page
     shows, so anyone can check that they match. */
  function calcHtml() {
    const c = M().cohort(state.pick, options());
    if (!c) return "";
    const d = D();
    const area = d.areas[c.area];
    const rows = c.path.map((r) => r.detail);
    const k0 = (v) => num(Math.round(v));
    const sum = (f) => rows.reduce((t, r) => t + f(r), 0);
    const P = c.pricePaid;
    const r0 = d.rate[c.buyYear - d.first] / 100;
    const loan = 0.8 * P;
    const pay0 = rows[0].payment;
    const idxBuy = area.index[c.buyYear - d.first];
    const idxEnd = area.index[c.lastYear - d.first];
    const endFactor = c.toTodayEnd;
    const valueEndNom = (P * idxEnd) / idxBuy;
    const debtEndNom = rows[rows.length - 1].debtEnd;
    const f0 = rows[0].toToday;
    // The totals, worked out again from the rows.
    const t = {
      income: sum((r) => r.income * r.toToday),
      incomeTax: sum((r) => r.incomeTax * r.toToday),
      price: P * f0,
      value: valueEndNom * endFactor,
      land: sum((r) => r.land * r.toToday),
      valueTax: sum((r) => r.valueTax * r.toToday),
      paid: sum((r) => r.payment * r.toToday),
      interest: sum((r) => r.interest * r.toToday),
      paidOff: sum((r) => (r.payment - r.interest) * r.toToday),
      debtLeft: debtEndNom * endFactor,
      loan: loan * f0,
      down: (P - loan) * f0,
    };
    t.gain = t.value - t.price;
    t.taxes = t.land + t.valueTax;
    t.mortgage = t.paid + t.debtLeft - t.loan;
    t.total = t.gain - t.taxes - t.mortgage;
    // The same family counted as money out of their pocket and money back
    // when they sell (Erik, Dec 2026: "what did they actually pay?").
    t.out = t.down + t.interest + t.paidOff + t.taxes;
    t.back = t.value - t.debtLeft;
    t.shrink = t.loan - t.paidOff - t.debtLeft; // what inflation took off the debt
    const ok = (a, b) => (Math.abs(a - b) < 1 ? '<span class="ha-ok" title="Matches the page">✓</span>' : '<span class="ha-bad">≠ ' + k0(b) + "</span>");
    // A row in a totals box: label with how it is worked out under it, the amount, ✓.
    const line = (label, how, v, shown, kind) =>
      "<tr" + (kind ? ' class="is-' + kind + '"' : "") + "><th scope=\"row\">" + label + '<span class="ha-calc-how">' + how + "</span></th><td>" +
      (kind === "minus" ? "− " : "") + k0(kind === "minus" ? Math.abs(v) : v) + "</td><td>" + (shown == null ? "" : ok(v, shown)) + "</td></tr>";
    const group = (title, sub, body) =>
      '<section class="ha-calc-group"><h4>' + title + "</h4>" + (sub ? "<p>" + sub + "</p>" : "") + '<table class="ha-calc-sum"><tbody>' + body + "</tbody></table></section>";
    const yearRows = rows
      .map((r) =>
        "<tr" + (r.refinanced ? ' class="is-refi"' : "") + "><td>" + r.year + "</td><td>" + r.age + "</td><td>" + k0(r.income) + "</td><td>" + k0(r.incomeTax) +
        " <i>" + num(r.taxRate * 100, 1) + "%</i></td>" +
        '<td class="is-start">' + num(r.rate, 2) + "%" + (r.refinanced ? " ↻" : "") + "</td><td>" + k0(r.debtStart) + "</td><td>" + k0(r.interest) +
        "</td><td>" + k0(r.payment - r.interest) + "</td><td>" + k0(r.payment) + "</td><td>" + k0(r.debtEnd) + "</td>" +
        '<td class="is-start">' + k0(r.value) + "</td><td>" + k0(r.land) + " <i>" + num(r.landRate, 2) + "‰</i></td><td>" +
        k0(r.valueTax) + " <i>on " + num(r.valuation / 1e6, 2) + "M</i></td>" +
        '<td class="is-start is-paid">' + k0(r.payment + r.land + r.valueTax) + "</td><td>" + num(r.toToday, 3) + "</td></tr>")
      .join("");
    const sumRow =
      '<tr><th scope="row" colspan="2">Sum, today\'s kroner</th><td>' + k0(t.income) + "</td><td>" + k0(t.incomeTax) + '</td><td class="is-start"></td><td></td><td>' +
      k0(t.interest) + "</td><td>" + k0(t.paidOff) + "</td><td>" + k0(t.paid) + '</td><td></td><td class="is-start"></td><td>' + k0(t.land) + "</td><td>" + k0(t.valueTax) +
      '</td><td class="is-start is-paid">' + k0(t.paid + t.taxes) + "</td><td></td></tr>";
    const shrinkText = t.shrink >= 0
      ? "inflation took " + k0(t.shrink) + " kr off the debt"
      : "the debt grew " + k0(-t.shrink) + " kr in today's money, because prices fell";
    return `
      <div class="ha-calc-head">
        <h2 id="ha-calc-title">The full calculation: bought in ${c.buyYear}, ${esc(AREAS.find((a) => a.value === c.area).label)}</h2>
        <button type="button" class="ha-calc-close" data-ha-calc-close aria-label="Close">×</button>
      </div>
      <div class="ha-calc-body">
        <h3>What goes in</h3>
        <ul>
          <li><b>House:</b> ${k0(P)} kr, the area's average house price in ${c.buyYear}. Its value later = price × the area's price index
            (${num(idxBuy)} in ${c.buyYear} → ${num(idxEnd)} in ${c.lastYear}) = ${k0(valueEndNom)} kr in ${c.lastYear}.</li>
          <li><b>Loan:</b> 80% = ${k0(loan)} kr at ${num(r0 * 100, 2)}%, 30 years, one payment a year:
            loan × r ÷ (1 − (1 + r)<sup>−30</sup>) = ${k0(pay0)} kr a year. ${c.refinances.length ? "New loans (↻) at " + c.refinances.map((x) => num(x.rate, 2) + "% in " + x.year).join(", ") + ": same debt and years left, lower payment." : "No refinancing."}
            Each year: interest = debt × rate; the rest of the payment pays off debt; debt at end = debt at start − paid off. ${c.paidOff ? "Paid off in " + c.paidOff + "." : "Debt left in " + c.lastYear + ": " + k0(debtEndNom) + " kr."}</li>
          <li><b>Their own money:</b> the other 20% = ${k0(P - loan)} kr, paid when they bought.</li>
          <li><b>Years:</b> ${c.buyYear} to ${c.lastYear - 1} (${rows.length} years), age ${c.buyAge} to ${c.buyAge + rows.length - 1}; pension age ${c.retireAge} in ${c.endYear}${c.complete ? "" : ", counted to " + c.lastYear}.</li>
          <li><b>Today's kroner:</b> each year's kroner × consumer prices ${d.last} ÷ consumer prices that year (DST PRIS8), the last column.</li>
        </ul>
        <h3>Year by year (kroner of that year)</h3>
        <div class="ha-calc-scroll">
          <table class="ha-calc-table">
            <thead>
              <tr class="ha-calc-groups"><th colspan="2"></th><th colspan="2">Income</th><th colspan="6" class="is-start">Mortgage</th><th colspan="3" class="is-start">House</th><th class="is-start is-paid">Paid</th><th></th></tr>
              <tr><th>Year</th><th>Age</th><th>Income</th><th>Income tax</th><th class="is-start">Rate</th><th>Debt at start</th><th>Interest</th><th>Paid off debt</th><th>Payment</th><th>Debt at end</th><th class="is-start">Value</th><th>Land tax</th><th title="Imputed rent tax (lejeværdi) to 1999, property value tax (ejendomsværdiskat) from 2000, and the valuation it is paid on">Tax on its value</th><th class="is-start is-paid">Payment + taxes</th><th>× to today</th></tr>
            </thead>
            <tbody>${yearRows}</tbody>
            <tfoot>${sumRow}</tfoot>
          </table>
        </div>
        <h3>Adding it up (today's kroner, ✓ = the same as the page shows)</h3>
        <div class="ha-calc-groups-grid">
          ${group("1 · Their income", "", 
            line("Income before tax", "Σ income × to today", t.income, c.income) +
            line("Income tax", "Σ income tax × to today", -t.incomeTax, -c.incomeTax, "minus") +
            line("Kept after tax", "income − income tax", t.income - t.incomeTax, c.incomeAfterTax, "total"))}
          ${group("2 · What they paid for the home", "Everything that left their pocket, " + c.buyYear + "–" + (c.lastYear - 1) + ".",
            line("Their own money", "20% of the price, " + k0(P - loan) + " × " + num(f0, 3), t.down, null) +
            line("Interest", "Σ interest × to today", t.interest, c.interest) +
            line("Paid off the debt", "Σ (payment − interest) × to today. Comes back when they sell, see 3", t.paidOff, null) +
            line("Land tax", "Σ land tax × to today", t.land, null) +
            line("Tax on its value", "Σ tax on its value × to today", t.valueTax, null) +
            line("Paid in total", "the five above", t.out, null, "total") +
            line("Mortgage payments in it", "interest + paid off the debt", t.paid, c.paid, "aside"))}
          ${group("3 · What they get back if they sell in " + c.lastYear, "Selling a home you live in is tax-free. The bank gets what is still owed.",
            line("The house is worth", k0(valueEndNom) + " × " + num(endFactor, 3), t.value, c.value) +
            line("Debt still owed", k0(debtEndNom) + " × " + num(endFactor, 3), -t.debtLeft, -c.debtLeft, "minus") +
            line("Cash from the sale", "worth − debt still owed", t.back, null, "total"))}
        </div>
        <div class="ha-calc-result">
          <div>
            <span class="ha-calc-result-label">Total return on the house</span>
            <span class="ha-calc-result-value">${k0(t.back - t.out)} kr ${ok(t.back - t.out, c.totalReturn)}</span>
            <span class="ha-calc-result-how">= cash from the sale ${k0(t.back)} − paid in total ${k0(t.out)}</span>
          </div>
          <div>
            <span class="ha-calc-result-label">The same, the way the budget counts it</span>
            <span class="ha-calc-result-how">price increase ${k0(t.gain)} ${ok(t.gain, c.gain)}
              − taxes on the home ${k0(t.taxes)} ${ok(t.taxes, c.propertyTax)}
              − the mortgage's real cost ${k0(t.mortgage)} ${ok(t.mortgage, c.mortgageCost)}
              = ${k0(t.total)} ${ok(t.total, c.totalReturn)}</span>
            <span class="ha-calc-result-how">Increase ÷ income ${pct(t.gain / t.income, 1)} ${ok(t.gain / t.income * 1e6, c.share * 1e6)} ·
              after taxes ${pct((t.gain - t.taxes) / (t.income - t.incomeTax), 1)} ${ok(((t.gain - t.taxes) / (t.income - t.incomeTax)) * 1e6, c.shareAfterTax * 1e6)} ·
              total return ÷ income after tax ${pct(t.total / (t.income - t.incomeTax), 1)}</span>
          </div>
        </div>
        <h3>Where does the paid-off debt go?</h3>
        <p class="ha-calc-note">Paying off the debt is money out every year (${k0(t.paidOff)} kr in all), but it is not lost: every krone paid off
          is a krone less owed when they sell, so it comes back in "Cash from the sale". That is why it is in both places and cancels out.
          What it does cost is inflation's work on the loan, in the family's favour: they borrowed ${k0(t.loan)} kr in today's money,
          paid off ${k0(t.paidOff)} and still owe ${k0(t.debtLeft)}, so ${shrinkText}.
          That is why the mortgage's real cost (${k0(t.mortgage)}) is the interest (${k0(t.interest)}) ${t.shrink >= 0 ? "minus" : "plus"} ${k0(Math.abs(t.shrink))}.
          The income tax rate, land tax per 1,000 kr and the tax rules are explained under "How it is calculated" and "How taxes on the home have worked".</p>
      </div>`;
  }

  const SRC = {
    ej: { text: "DST EJEN88 + EJ67 (house sales, 1992–2025)", url: "https://www.statbank.dk/EJ67" },
    fd: { text: "Finans Danmark BM010 (house prices per m² by municipality, 1992–2025)", url: "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM010" },
    bis: { text: "BIS house prices for Denmark (1970–1992)", url: "https://fred.stlouisfed.org/series/QDKN628BIS" },
    nb: { text: "Danmarks Nationalbank, Abildgren (2005), mortgage bond yields 1960–2003", url: "https://www.nationalbanken.dk/da/publikationer/Documents/2005/02/WP_24.pdf" },
    rate: { text: "DST DNRENTA, MPK3, DNRNURI (2004–2025)", url: "https://www.statbank.dk/DNRNURI" },
    inc: { text: "DST INDKP105 + INDKP201 (income by age and sex, 1987–2025)", url: "https://www.statbank.dk/INDKP105" },
    na: { text: "DST NAHO3 + NABB10 (pay per employee, before 1987)", url: "https://www.statbank.dk/NAHO3" },
    cpi: { text: "DST PRIS8 (consumer prices)", url: "https://www.statbank.dk/PRIS8" },
    age: { text: "DST Analyse 2024:01, first-time buyers", url: "https://www.dst.dk/da/Statistik/udgivelser/analyser/52915-hver-anden-boligkoeber-er-foerstegangskoeber" },
    pension: { text: "Pensionsloven § 1 a (pension age)", url: "https://danskelove.dk/pensionsloven/1a" },
    tax: { text: "DST INDKP201 + INDKP101 (income tax by age, sex and area, 1987–2025), SKAT (tax revenue)", url: "https://www.statbank.dk/INDKP201" },
    land: { text: "DST INDKF111 (land tax paid by home-owning couples, 2010–2025)", url: "https://www.statbank.dk/INDKF111" },
    lv: { text: "Skatteministeriet, imputed rent rules 1970–1999", url: "https://svmn.dk/tal-og-metode/statistik/arkiv/lejevaerdiregler-en-historisk-oversigt" },
    evs: { text: "Skatteministeriet, property value tax rules from 2000", url: "https://svmn.dk/tal-og-metode/satser/skattehistorik/ejendomsvaerdiskatteregler-en-historisk-oversigt" },
    lvrev: { text: "Skatteministeriet, imputed rent tax revenue 1982–2011", url: "https://svmn.dk/tal-og-metode/statistik/arkiv/lejevaerdiskat-og-ejendomsvaerdiskat-1982-2011" },
    rabat: { text: "Skatteministeriet, tax rebate under the 2024 rules", url: "https://www.skm.dk/media/Skatteministeriet/Presse/Faktaark/BF17-lovforslag_januar_2023/skatterabat-forhindrer-stigninger-ved-overgang-til-nye-ejendomsskattereg-ler.pdf" },
  };
  function sourceHtml(keys, period) {
    return (
      '<p class="sg-source"><span class="sg-badge is-read" title="Experimental: the page joins several sources and makes assumptions (see below the charts)">Experimental</span><span><b>Source:</b> ' +
      keys.map((k) => '<a href="' + esc(SRC[k].url) + '" target="_blank" rel="noopener">' + esc(SRC[k].text) + "</a>").join(" · ") +
      ". <b>Period:</b> " + esc(period) + ".</span></p>"
    );
  }

  function card(id, title, sub, body, keys, period, h) {
    return `
      <div class="card sg-card" id="ha-card-${id}">
        <div class="card-head"><div class="card-title">
          <h2 id="ha-${id}-title">${esc(title)}</h2>
          <p class="card-sub" id="ha-${id}-sub">${sub}</p>
        </div></div>
        ${body || ""}
        <div class="sg-chart" style="--sg-h:${h || 440}px"><canvas id="ha-${id}-canvas" role="img" aria-label="${esc(title)}"></canvas></div>
        ${sourceHtml(keys, period)}
      </div>`;
  }

  const boxKey = (label, c) => '<span><i class="wt-swatch" style="background:' + c + '"></i>' + esc(label) + "</span>";

  function barSub() {
    return (
      "For each year a family bought a house in " + esc(areaInfo().long) + " at age " + state.buyAge +
      ": how much the house rose in value (after inflation) until they reached pension age, as a share of everything the couple earned in those years. Click a bar to follow that family in the chart beside it and the budgets below."
    );
  }

  function pageHtml() {
    const p = palette();
    return `
      <div class="sg-page ha-page">
        ${Dash.housingSurface.html({
          state,
          areaControl: segmentedHtml("area3d", "Area", AREAS, state.area),
          source: sourceHtml(["ej", "fd", "bis", "inc", "tax", "na", "land", "lv", "evs", "nb", "rate", "cpi"], "bought 1970–" + (D().last - MIN_YEARS) + ", followed to pension age or " + D().last),
        })}
        <div class="ha-experimental" role="note">
          <span class="sg-badge is-read">Experimental</span>
          <p><b>This is an experiment, not an official statistic.</b> It joins several sources and makes simple
          assumptions about a "typical" family (listed at the bottom). Read the numbers as rough sizes, not exact answers.</p>
        </div>
        <p class="metric-description sg-intro">Did owning a house make families rich, or did they mostly work for their money?
          Follow a typical family from the day they buy their first house to the day they reach the state pension age,
          and compare the house's gain in value with everything they earned in the meantime. All money is in today's
          kroner, so inflation doesn't flatter the old prices, and the mortgage is paid at the interest rate of the year they bought.</p>
        <div class="wt-controls ha-controls">
          ${segmentedHtml("area", "Area", AREAS, state.area)}
          ${segmentedHtml("age", "Age when buying", AGES.map((a) => ({ value: a, label: String(a) })), state.buyAge)}
          <div class="ha-refi">
            ${segmentedHtml("refi", "When rates fall", [{ value: "yes", label: "Refinance" }, { value: "no", label: "Keep the loan" }], state.refinance ? "yes" : "no")}
            <button type="button" class="ha-info-btn" id="ha-refi-info-btn" aria-expanded="false" aria-controls="ha-refi-info" title="How refinancing works">
              <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4"/><circle cx="8" cy="4.9" r=".6" class="dot"/></svg>
              How refinancing works
            </button>
          </div>
        </div>
        ${refiInfoHtml()}
        <div class="ha-pair">
        ${card(
          "bars",
          "The house's gain as a share of the family's income",
          barSub(),
          '<p class="chart-legend wt-legend">' +
            boxKey("House gain (price rise after inflation)", p.gain) +
            boxKey("After the real cost of the mortgage", p.net) +
            boxKey("Pale: bought after the year you picked", Dash.withAlpha(p.textSecondary, 0.35)) +
            "</p>",
          ["ej", "fd", "bis", "inc", "na", "nb", "rate", "cpi"],
          "bought 1970–" + (D().last - MIN_YEARS) + ", followed to " + D().last,
          460
        )}
        ${card(
          "kept",
          "What the family kept, before and after tax",
          keptSub(),
          '<p class="chart-legend wt-legend">' +
            boxKey("Income, added up (pale: before tax)", p.income) +
            boxKey("House gain, added up (pale: before tax)", p.gain) +
            boxKey("Shaded: the tax paid", Dash.withAlpha(p.textSecondary, 0.3)) +
            '</p><button type="button" class="ha-info-btn" id="ha-tax-info-btn" aria-expanded="false" aria-controls="ha-tax-info">' +
            '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4"/><circle cx="8" cy="4.9" r=".6" class="dot"/></svg>' +
            "How taxes on the home have worked</button>",
          ["inc", "tax", "na", "land", "lv", "evs", "lvrev", "rabat", "ej", "fd", "bis", "cpi"],
          "the picked year to pension age (at most " + D().last + ")",
          460
        )}
          <section class="ha-budget" id="ha-budget-income" aria-live="polite">${budgets().income}</section>
          <section class="ha-budget" id="ha-budget-house" aria-live="polite">${budgets().house}</section>
        </div>
        ${taxInfoHtml()}
        <dialog class="ha-calc" id="ha-calc" aria-labelledby="ha-calc-title"></dialog>
        ${card(
          "path",
          "How the share grew, year by year",
          "The same number for a few purchase years, counted after each year of owning the house: the gain so far divided by the income so far. The picked year is the thick line.",
          '<div class="wt-controls">' + segmentedHtml("show", "Show", [{ value: "share", label: "House gain" }, { value: "net", label: "After the mortgage" }, { value: "tax", label: "After taxes" }], state.show) + "</div>",
          ["ej", "fd", "bis", "inc", "nb", "rate", "cpi"],
          "1970–2025",
          420
        )}
        <div class="sg-charts">
          ${card("prices", "House price vs a couple's income", "The average house sold each year and a couple's yearly income (both 30–34, median, before tax), in today's kroner.", "", ["ej", "fd", "bis", "inc", "na", "cpi"], "1970–2025", 340)}
          ${card("rates", "Mortgage rate vs inflation", "The interest on a new fixed-rate mortgage and the rise in consumer prices. When inflation is close to the rate, the debt melts away in real terms.", "", ["nb", "rate", "cpi"], "1970–2025", 340)}
        </div>
        ${methodHtml()}
      </div>`;
  }

  // A small box that explains the Danish refinancing rules and what the
  // "Refinance" switch does (Erik, Dec 2026). Opened by the (i) button.
  function refiInfoHtml() {
    const link = (url, text) => '<a href="' + url + '" target="_blank" rel="noopener">' + text + "</a>";
    return `
      <aside class="ha-info" id="ha-refi-info" hidden aria-labelledby="ha-refi-info-title">
        <h2 id="ha-refi-info-title">How refinancing works in Denmark</h2>
        <dl>
          <dt>The rule</dt>
          <dd>A fixed-rate mortgage can always be paid off at price (kurs) 100, with two months' notice to the next
            quarterly payment day. So when rates fall, you take a new loan at the lower rate and use it to pay off the
            old one at 100. This is called <i>nedkonvertering</i>.</dd>
          <dt>When rates rise</dt>
          <dd>The opposite, <i>opkonvertering</i>: you buy back your loan's bonds below 100, so the debt shrinks, but
            the new loan has a higher rate.</dd>
          <dt>What it costs</dt>
          <dd>Typically 15,000–30,000 kr in fees plus registration tax (2024), and the new loan is often priced a little
            under 100, so the debt grows slightly. Banks' rule of thumb: worth it when the new rate is about 1–1.5 points
            lower and the loan has 10+ years left. An older rule said 2 points.</dd>
          <dt>On this page</dt>
          <dd><b>Refinance</b>: the family takes a new loan in any year when that year's rate is at least 2 points below
            theirs. The debt and the years left stay the same, the costs are not counted, and there is no
            <i>opkonvertering</i>. <b>Keep the loan</b>: they keep the rate from the year they bought for all 30 years.</dd>
        </dl>
        <p class="ha-info-src">Sources: ${link("https://www.bolius.dk/omlaegning-af-dit-realkreditlaan-17799", "Bolius, Omlægning af dit realkreditlån")} ·
          ${link("https://www.nordea.com/da/nyhed/nedkonvertering-den-nemme-guide", "Nordea, Nedkonvertering: den nemme guide")} ·
          ${link("https://www.nationalbanken.dk/media/zfancju4/nedkonvertering-af-fastforrentede-realkreditlaan-og-boligejernes-finansielle-robusthed.pdf", "Danmarks Nationalbank (2025)")}.
          Rules and costs change: check with a mortgage bank.</p>
      </aside>`;
  }

  // "How taxes on the home have worked" (Erik, Dec 2026): the valuation freeze
  // and the 2024 rules, opened by the (i) button in the house chart's card.
  function taxInfoHtml() {
    const link = (key) => '<a href="' + SRC[key].url + '" target="_blank" rel="noopener">' + esc(SRC[key].text) + "</a>";
    return `
      <aside class="ha-info" id="ha-tax-info" hidden aria-labelledby="ha-tax-info-title">
        <h2 id="ha-tax-info-title">How taxes on the home have worked</h2>
        <dl>
          <dt>Two taxes</dt>
          <dd><i>Land tax</i> (grundskyld) to the municipality, on the land's value, and a tax on the home's value:
            until 1999 the <i>imputed rent</i> (lejeværdi) added to taxable income, from 2000 the
            <i>property value tax</i> (ejendomsværdiskat).</dd>
          <dt>1970–1999</dt>
          <dd>Imputed rent of 2–4% of the official valuation (more above a limit), minus a small deduction, taxed as
            income: about 61% of it in tax until 1986, falling to 41% by 1999.</dd>
          <dt>2002–2023: frozen</dt>
          <dd>The <i>skattestop</i> froze the property value tax at the 2001 valuation + 5%: 1% of it (3% above
            3.04 mio. kr), 0.92% in 2021–2023. So for 22 years the tax stayed the same in kroner while prices rose. On top,
            new valuations stopped: the 2011 valuations were reused until new ones from 2020, and the land value used for
            land tax could rise at most about 7% a year.</dd>
          <dt>2024: new rules</dt>
          <dd>New valuations close to market prices, taxed on 80% of them: property value tax 0.51% (1.4% above
            9.2 mio. kr), and lower land tax rates (at most 30 per 1,000 kr). Owners who already owned the home keep a
            fixed <i>tax rebate</i> (skatterabat), so 2024 cost them no more than 2023, but later rises are paid, and land tax
            may rise up to 4.75% a year. New buyers pay the full new tax.</dd>
          <dt>On this page</dt>
          <dd>Land tax is what home-owning couples in the area actually paid (from 2010) per 1,000 kr of the average house
            price. The tax on the home's value follows the rules above for the family's own house, with the valuation taken as
            80% of its price before 2024. Hover the chart to see each year's taxes and the valuation they were worked out on.</dd>
        </dl>
        <p class="ha-info-src">Sources: ${link("lv")} · ${link("evs")} · ${link("rabat")} ·
          <a href="https://www.bolius.dk/saadan-beregnes-din-ejendomsvaerdiskat-12612" target="_blank" rel="noopener">Bolius, Sådan beregnes din ejendomsværdiskat</a> ·
          <a href="https://svmn.dk/media/Skatteministeriet/Dokumenter/PDF'er/Regnemetoder_-_kapitler_af_Skatte%C3%B8konomisk_Redeg%C3%B8relse/sr21-kap-6.pdf" target="_blank" rel="noopener">Skatteministeriet, Skatteøkonomisk Redegørelse 2021 kap. 6</a> ·
          ${link("land")}.</p>
      </aside>`;
  }

  function methodHtml() {
    return `
      <section class="ha-method" aria-labelledby="ha-method-title">
        <h2 id="ha-method-title">How it is calculated</h2>
        <ol>
          <li><b>The family.</b> A couple who buy their first house at ${state.buyAge}. 32 is the median age of Danish
            first-time buyers every year 2012–2022 (<a href="${SRC.age.url}" target="_blank" rel="noopener">DST Analyse 2024:01</a>).
            Both partners are the same age.</li>
          <li><b>The house.</b> The average price of a one-family house sold in the area that year. Its value later follows
            the area's house price index, so it is the same house, not a bigger one. Statistics Denmark has house prices
            only for wider areas, so for Gentofte, Herlev, Rødovre and Greve the house is the Copenhagen suburbs' average
            house at the municipality's own price per m² (Finans Danmark), and its value follows that price per m².</li>
          <li><b>The end.</b> The year they reach the state pension age, which depends on the year they were born
            (67 for those born before 1939, 65 for 1939–1953, rising to 70 for those born from 1971). Families that are
            not there yet are followed to ${D().last} and shown pale.</li>
          <li><b>Income.</b> The couple's income before tax in each year from buying to the year before pension age:
            the median man plus the median woman of their age, in their area.</li>
          <li><b>The mortgage.</b> 80% of the price is borrowed as a 30-year fixed-rate loan at that year's mortgage
            bond rate; 20% is their own money. With "Refinance" they take a new loan when rates fall 2 points below
            theirs, as Danish loans allow. The real cost of the mortgage = every payment plus the debt still left,
            each in today's kroner, minus the loan. High inflation makes it small, high interest makes it big.</li>
          <li><b>Inflation.</b> Every kroner is turned into ${D().last} kroner with the consumer price index (DST PRIS8)
            of the year it was paid or earned: kroner × prices in ${D().last} ÷ prices that year. That is done before
            anything is added up, for the income year by year, for the price paid in the year of buying and for the value
            in the last year. It is how real house prices are usually measured (the OECD and the Dallas Fed divide by
            consumer prices too). Adding up kroner from different years without it would count a 1980 krone the same
            as a ${D().last} krone and make every gain look several times bigger.</li>
          <li><b>The share.</b> House gain = value at the end − price paid, both in today's kroner.
            The main number is house gain ÷ income; "after the mortgage" subtracts the mortgage's real cost first.</li>
          <li><b>Income tax.</b> Each year the couple pays the share of income that the median man and woman of
            their age paid in tax (income tax and labour market contribution: median tax ÷ median income, DST INDKP201,
            from 1996), adjusted for the area's tax level next to Denmark's (INDKP101, from 1987). 1987–1995 follow
            Denmark's average tax rate, and before 1987 the tax revenue from people's income next to all pay in the
            national accounts. The property value tax, which is paid with income tax, is taken out and counted below.</li>
          <li><b>Taxes on the home.</b> Two taxes, each year, on the same house as above:
            <i>land tax</i> (grundskyld): what home-owning couples in the area paid on average from 2010 (DST INDKF111),
            per 1,000 kr of the area's average house price, so about 3–5 kr per 1,000 kr of the house's value a year;
            before 2010 this rate moves with Denmark's land tax revenue next to house prices.
            And the tax on the home's value, using the law of each year (Skatteministeriet): until 1999 the
            <i>imputed rent</i> (lejeværdi, e.g. 2.5% of the valuation in 1982–1993, more above a limit) was added to
            taxable income, taxed at the average rate the ministry reports on it (61% in 1982 falling to 41% in 1999);
            from 2000 the <i>property value tax</i> (ejendomsværdiskat), 1% of the valuation and 3% above a limit
            (3,040,000 kr from 2002; 0.92% in 2021–2023), with the valuation frozen from 2002 (skattestop) at the 2001 level + 5%.
            Before 2024 the valuation is taken as 80% of the house's price, as official valuations sat below market prices.
            From 2024 the new rules: 0.51% (1.4% above 9.2 mio. kr) of 80% of a new valuation close to the market price
            (the valuation of two years before); a family that owned the house in 2023 keeps a fixed rebate equal to the rise
            from 2023 to 2024, and pays later rises.</li>
          <li><b>After taxes.</b> House gain after property tax ÷ income after income tax.</li>
        </ol>
        <h2>Left out (so the real answer is different)</h2>
        <ul>
          <li>The rent they did not pay by owning, and the upkeep and insurance they did pay. Property taxes are
            counted only in "after taxes".</li>
          <li>The tax deduction on mortgage interest (rentefradrag). It was worth far more in the 1970s and 80s than
            today, so it would make the mortgage cheaper, most of all for the early years. The income tax uses the median
            person's tax rate, owner or not.</li>
          <li>Property tax details: the yearly limits on how fast the tax could rise, the discounts for pensioners and
            for homes bought before July 1998, and the exact land value of one house. A tax on the gain when selling is
            not counted: Danish homes are sold tax-free (parcelhusreglen).</li>
          <li>Moving to a bigger house, divorces, and the loans of the 1970s that were partly from banks or the seller.
            Mortgage administration fees (bidrag) are not counted.</li>
          <li>Before 1992 Statistics Denmark has no house prices by area, so the area's 1992 price is moved back with
            the price index for all of Denmark. Before 1987 incomes move with pay per employee in the national accounts,
            which does not see that fewer women worked in the 1970s, so early incomes are probably too high.</li>
          <li>Incomes and prices are averages turned into a typical family, not one real family's numbers.</li>
        </ul>
        <h2>Sources</h2>
        <ul class="ha-sources">
          ${Object.values(SRC).map((s) => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a></li>").join("")}
          <li>Mortgage rate: 1970–2003 the yield on 20–30 year mortgage bonds (Nationalbanken); 2004–2011 DST 20-year
            annuity bonds (the same series); 2012 DST ordinary mortgage bonds; 2013–2025 the rate on new fixed-rate loans
            to households, without the administration fee (DST DNRNURI).</li>
        </ul>
      </section>`;
  }

  /* ---------- Drawing ---------- */

  let root = null;
  let lastKey = "";
  let surface = null; // the 3D landscape (js/housing-surface.js)
  const charts = {};
  const $ = (id) => root.querySelector("#ha-" + id);

  // The first time a chart is made; after that it is updated in place, so its
  // bars and lines glide to their new values instead of being redrawn.
  function make(id, cfg) {
    const c = charts[id];
    if (c) {
      c.data = cfg.data;
      c.options = cfg.options;
      c.update();
      return;
    }
    charts[id] = new window.Chart($(id + "-canvas"), cfg);
  }

  // Draws every chart and number for the current picks.
  function update(animate) {
    const p = palette();
    // Families that have owned their house at least 5 years: after 1 or 2 years
    // the share swings wildly (a small income so far divides a year's price jump).
    const list = M().cohorts(options()).filter((c) => c.lastYear - c.buyYear >= MIN_YEARS);
    if (!list.some((c) => c.buyYear === state.pick)) state.pick = list[0].buyYear;
    if (surface) surface.update();
    make("bars", barChart(p, list, animate));
    make("kept", keptChart(p, animate));
    $("kept-sub").innerHTML = keptSub();
    make("path", pathChart(p, animate));
    make("prices", inputChart(p, "prices", animate));
    make("rates", inputChart(p, "rates", animate));
    const b = budgets();
    $("budget-income").innerHTML = b.income;
    $("budget-house").innerHTML = b.house;
    $("bars-sub").innerHTML = barSub();
  }

  function wireInfo() {
    ["refi", "tax"].forEach((id) => {
      const btn = $(id + "-info-btn");
      const box = $(id + "-info");
      if (!btn || !box) return;
      btn.addEventListener("click", () => {
        const open = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", String(open));
        box.hidden = !open;
        if (open && id === "tax") box.scrollIntoView({ behavior: Dash.motion.reduced() ? "auto" : "smooth", block: "nearest" });
      });
    });
  }

  // "Show the full calculation" buttons sit in the budgets, which are redrawn
  // on every pick, so one listener on the page opens the dialog.
  function wireCalc() {
    const dlg = $("calc");
    if (!dlg) return;
    root.querySelector(".ha-page").addEventListener("click", (e) => {
      if (!e.target.closest("[data-ha-calc]")) return;
      dlg.innerHTML = calcHtml();
      dlg.showModal();
    });
    dlg.addEventListener("click", (e) => {
      // A click on the close button or on the dark backdrop (the dialog itself) closes it.
      if (e.target.closest("[data-ha-calc-close]") || e.target === dlg) dlg.close();
    });
  }

  function wireControls() {
    const wire = (id, apply) => {
      const box = $(id);
      if (!box) return;
      box.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-value]");
        if (!b) return;
        // The area can be picked at the 3D landscape and above the charts below it: keep both the same.
        const twins = id.startsWith("area") ? [$("area3d"), $("area")] : [box];
        twins.forEach((t) => t.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.value === b.dataset.value))));
        apply(b.dataset.value);
        update(false);
      });
    };
    wire("area", (v) => (state.area = v));
    wire("area3d", (v) => (state.area = v));
    wire("age", (v) => (state.buyAge = Number(v)));
    wire("refi", (v) => (state.refinance = v === "yes"));
    wire("show", (v) => (state.show = v));
  }

  function render(container, topicId) {
    root = container;
    const mode = document.documentElement.dataset.mode || document.documentElement.dataset.theme || "";
    const key = "ha|" + mode;
    if (key === lastKey && charts.bars) return; // nothing changed
    const animate = !Dash.motion.reduced() && !lastKey;
    lastKey = key;
    Object.keys(charts).forEach((id) => {
      charts[id].destroy();
      delete charts[id];
    });
    if (surface) surface.destroy();
    root.innerHTML = pageHtml();
    surface = Dash.housingSurface.create({
      card: $("card-surface"),
      state,
      onPick: (year) => {
        state.pick = year;
        update(false);
      },
    });
    wireControls();
    wireInfo();
    wireCalc();
    update(animate);
    surface.open(animate);
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  // The small chart on the Economy start page: the completed families, every 5 years.
  function mini() {
    const list = M().cohorts({ area: "omegn" }).filter((c) => c.complete && c.buyYear % 5 === 0);
    return list.map((c) => ({ name: String(c.buyYear), value: c.share * 100 }));
  }

  Dash.housingAppreciation = { render, mini, state, surface: () => surface };
})();
