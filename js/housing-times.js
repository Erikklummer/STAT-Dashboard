/* The international Housing tab. The same drawing is used on screen and in the picture editor. */
(function () {
  const { countries } = Dash.HOUSING_TIMES;
  let mediansOnly = false;
  function figure(code, place, year) {
    const f = Dash.HOUSING_TIMES.figure(code, place, year);
    return mediansOnly && !f?.medians ? null : f;
  }
  const years = ["today", "2010", "2000", "1980", "1950"];
  const codes = Object.keys(countries);
  const title = y => y === "today" ? "Today" : y;
  const marker = f => !f ? "—" : (f.medians ? "" : "≈") + f.ratio.toFixed(1) + "×";
  const kind = f => !f ? "No data" : f.baseYear ? "National trend scenario" : f.medians ? "Median figures" : "Local estimate";
  const bands = ["Under 4×", "4–6×", "6–8×", "8–12×", "12× or more"];
  const colour = f => !f ? "--basemap-label" : "--price-" + (1 + [4, 6, 8, 12].filter(n => Number(f.ratio.toFixed(1)) >= n).length);
  const link = ([text, url]) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
  const oecd = ["OECD · Analytical house prices", "https://data-explorer.oecd.org/"];
  const jst = ["Jordà–Schularick–Taylor · Macrohistory Database", "https://www.macrohistory.net/database/"];
  let code = codes[0], place = countries[code].cities[0], year = years[0];
  let page, observer, paths, mapCode;
  let zoom = 1, dx = 0, dy = 0;
  const find = selector => page.querySelector(selector);
  const all = selector => page.querySelectorAll(selector);

  function chooseCity(id) {
    code = codes.find(k => countries[k].cities.some(p => p.id === id)) || codes[0];
    place = countries[code].cities.find(p => p.id === id) || countries[code].cities[0];
  }

  function mount(el, segmented) {
    page = el;
    const choices = codes.map(value => ({ value, label: countries[value].name }));
    const periods = years.map(value => ({ value, label: title(value) }));
    el.innerHTML = `
      <div class="sg-page hs-page ht-page">
        <div class="hs-area-row">
          ${segmented("ht-country", "Country", choices, code)}
          ${segmented("ht-year", "Year", periods, year)}
        </div>
        <div class="hs-layout">
          <section class="card sg-card hs-map-card">
            <div class="card-head"><div class="card-title">
              <h2 class="ht-heading"></h2>
              <p class="card-sub ht-sub"></p>
            </div>
            <label class="ht-filter"><input type="checkbox"> Medians only</label>
            </div>
            <p class="chart-legend wt-legend hs-legend">
              ${bands.map((b, i) => `<span><i class="wt-swatch" style="background:var(--price-${i + 1})"></i>${b}</span>`).join("")}
              <span>≈ Estimate</span>
            </p>
            <div class="hs-map-wrap ht-map" role="group" aria-label="Select a city on the map">
              <canvas aria-hidden="true"></canvas>
              ${[0, 1, 2].map(i => `<button class="ht-pin" type="button" data-pin="${i}"></button>`).join("")}
              <div class="hs-map-buttons" role="group" aria-label="Map zoom">
                <button type="button" data-map="in" aria-label="Zoom in">+</button>
                <button type="button" data-map="out" aria-label="Zoom out">−</button>
                <button type="button" data-map="fit" aria-label="Show all three cities"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button>
              </div>
            </div>
            <div class="ht-source sg-source"></div>
          </section>
          <aside class="card settings ht-detail">
            <div aria-live="polite" class="ht-sum"></div>
            <div class="ht-history"><h2>Years of income</h2>
              ${periods.slice().reverse().map(p => bar(p.label, "year", p.value)).join("")}
              <p class="sg-mini-foot">Striped bars show national trend scenarios.</p>
            </div>
          </aside>
        </div>
        <section class="card sg-card ht-comparison">
          <div class="card-title"><h2></h2>
            <p class="card-sub">Choose a city to see it on the map. Compare within each country first. The type of home and income measure vary by country.</p>
          </div>
          <p class="sg-mini-foot ht-coverage"></p>
          <div class="ht-grid">
            ${codes.map(k => `<div><h3>${countries[k].name}</h3>
              ${countries[k].cities.map(p => bar(p.name, "city", p.id)).join("")}
              <p class="sg-mini-foot">${countries[k].income}</p></div>`).join("")}
          </div>
          <details class="ht-method">
            <summary>How to read the figures</summary>
            <p>Divide a home’s price by one year of income. At 6×, the price equals six full years of income before any spending. Mortgage rates, taxes on purchase and savings are excluded.</p>
            <p>Each year shows today’s three largest cities by population. We count urban localities in Denmark and Sweden, Greater London and city districts in the UK, and municipalities elsewhere. Canadian data cover the wider markets. Today uses the latest prices and incomes in this snapshot. Their dates can differ.</p>
            <p>Where paired medians are missing, ≈ marks an alternative such as a mean price or a benchmark home. Odense and Spain use 75 m², the median size of the Aarhus listings. Denmark uses national family income. The 2000 Danish estimates use today’s median apartment size and an income interpolated from tax bands.</p>
            <p>Striped bars ask what the price would have been in years of income if a city had followed the national trend. These scenarios hold the city’s relative cost fixed and can miss large local changes. They cannot establish historical city medians.</p>
            <p>For each scenario we multiply a city ratio by the change in the national price-to-income index (${link(oecd)}). For earlier gaps we use the change in national house prices relative to wages (${link(jst)}, release 6). No 1950 price series was available here for Canada or Spain.</p>
          </details>
        </section>
      </div>`;
    find(".ht-filter input").onchange = e => {
      mediansOnly = e.target.checked;
      render();
      Dash.housingTimes.onChange();
    };
    el.addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button) return;
      const d = button.dataset;
      if (d.map) {
        const previous = zoom;
        zoom = d.map === "fit" ? 1 : Math.max(1, Math.min(4, zoom * (d.map === "in" ? 1.4 : 1 / 1.4)));
        if (zoom === 1) reset();
        else {
          // Keep the selected city in sight even when it is on the coast.
          const [x, y] = point(place, Dash.HOUSING_MAPS[code]);
          const unit = fitScale(canvas.clientWidth, canvas.clientHeight);
          dx -= (zoom - previous) * x * unit;
          dy -= (zoom - previous) * y * unit;
        }
        return draw();
      }
      const seg = button.parentElement.dataset.seg;
      if (seg === "ht-country") chooseCity(countries[d.value].cities[0].id);
      if (seg === "ht-year" || d.year) year = d.year || d.value;
      if (d.pin != null) place = countries[code].cities[+d.pin];
      if (d.city) {
        chooseCity(d.city);
        reset();
        find(".ht-page").scrollIntoView({ block: "start", behavior: Dash.motion.reduced() ? "instant" : "smooth" });
      }
      render();
      Dash.housingTimes.onChange();
    });
    const canvas = find("canvas");
    let start;
    canvas.onpointerdown = e => {
      if (zoom === 1 || e.button !== 0) return;
      start = [e.clientX, e.clientY, dx, dy];
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = e => {
      if (!start) return;
      dx = start[2] + e.clientX - start[0];
      dy = start[3] + e.clientY - start[1];
      draw();
    };
    canvas.onlostpointercapture = () => { start = null; };
    observer?.disconnect();
    observer = new ResizeObserver(draw);
    observer.observe(find(".ht-map"));
  }

  function bar(label, key, value) {
    return `<button type="button" class="ht-bar" data-${key}="${value}"><span>${label}</span><i></i><b></b></button>`;
  }

  function updateBar(b, f, selected, max) {
    b.setAttribute("aria-pressed", selected);
    b.title = kind(f);
    b.querySelector("b").textContent = marker(f);
    const line = b.querySelector("i");
    line.style.width = (f ? 100 * f.ratio / max : 0) + "%";
    line.style.setProperty("--bar", "var(" + colour(f) + ")");
    line.classList.toggle("is-model", !!f?.baseYear);
  }

  function detail(c, f) {
    if (!f && mediansOnly) return "<p>No paired medians for this city and year. Clear Medians only to include available estimates and scenarios.</p>";
    if (!f) return "<p>This series has no 1950 house prices. Select a later year to compare the cities.</p>";
    if (f.baseYear) {
      const base = f.baseYear === "today" ? "Latest ratio" : f.baseYear + " reference";
      return `<p>If ${place.name} followed the national trend, a home would cost about ${f.ratio.toFixed(1)} years of income.</p>
        <p class="sg-mini-foot">${base} of ${f.base.toFixed(2)}×, scaled by ${f.factor.toFixed(3)} for the change in national house prices relative to ${f.long ? "wages" : "disposable income per person"} from ${f.indexYear} to ${year}. No local median pair is available here.</p>`;
    }
    const money = n => new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(n) + " " + c.currency;
    return `<div class="ht-amount">${money(f.price)}<small>${f.label} · ${f.priceYear}</small></div>
      <div class="ht-amount">÷ ${money(f.income)}<small>${c.income} · ${f.incomeYear}</small></div>`;
  }

  function render() {
    const c = countries[code];
    if (mapCode !== code) {
      mapCode = code;
      reset();
      const m = Dash.HOUSING_MAPS[code];
      paths = [m.land, m.local, m.water].map(path => new Path2D(path));
    }
    all("[data-seg] button").forEach(b => b.setAttribute("aria-pressed", [code, year].includes(b.dataset.value)));
    const f = figure(code, place, year);
    const history = years.map(y => figure(code, place, y));
    const max = Math.max(1, ...history.map(item => item?.ratio || 0));
    find(".ht-filter input").checked = mediansOnly;
    const group = c.cities.map(p => figure(code, p, year));
    const sub = mediansOnly ? "Only median home prices divided by median income are shown. A dash means no pair."
      : !f ? "No figures available for this year."
      : group.some(item => item?.baseYear) && !group.every(item => item?.baseYear)
      ? "Odense follows a national trend scenario. Copenhagen and Aarhus use local sales."
      : f.baseYear
      ? "Scenario based on national trends. Select a city to see the calculation."
      : "Home price divided by annual income. Select a city to see the calculation.";
    find(".ht-heading").textContent = c.name + " · " + title(year);
    find(".ht-sub").textContent = sub;
    find(".ht-sum").innerHTML = `<h2>${place.name} · ${title(year)}</h2>
      <div class="ht-multiple">${marker(f)}</div>
      <span class="sg-badge ${f?.medians ? "is-exact" : "is-read"}">${kind(f)}</span>
      ${detail(c, f)}`;
    const sources = [...c.sources];
    if (group.some(item => item?.long)) sources.push(jst);
    if (group.some(item => item?.usesOECD)) sources.push(oecd);
    find(".ht-source").innerHTML = `<span>${sources.map(link).join(" · ")} · Map by Natural Earth</span>`;
    all("[data-year]").forEach(b => updateBar(b, history[years.indexOf(b.dataset.year)], year === b.dataset.year, max));
    find(".ht-comparison h2").textContent = "All 18 cities · " + title(year);
    const figures = new Map(codes.flatMap(k => countries[k].cities.map(p => [p.id, figure(k, p, year)])));
    const available = [...figures.values()].filter(Boolean);
    const paired = available.filter(item => item.medians).length;
    const scenarios = available.filter(item => item.baseYear).length;
    find(".ht-coverage").textContent = mediansOnly
      ? paired + " of 18 cities have paired medians."
      : paired + " median pairs · " + (available.length - paired - scenarios) + " local estimates · " +
        scenarios + " national trend scenarios (striped) · " + (18 - available.length) + " unavailable";
    const ceiling = Math.max(1, ...available.map(item => item.ratio));
    all("[data-city]").forEach(b => updateBar(b, figures.get(b.dataset.city), b.dataset.city === place.id, ceiling));
    draw();
  }

  function reset() {
    zoom = 1;
    dx = dy = 0;
  }

  // Mercator coordinates, matching the bundled Natural Earth paths.
  function point(p, m) {
    const rad = Math.PI / 180;
    const y = lat => Math.asinh(Math.tan(lat * rad));
    return [(p.lon - m.center[0]) * rad * m.scale, (y(m.center[1]) - y(p.lat)) * m.scale];
  }

  function fitScale(w, h) {
    const points = countries[code].cities.map(p => point(p, Dash.HOUSING_MAPS[code]));
    const extent = axis => Math.max(...points.map(p => Math.abs(p[axis])));
    const fit = Math.min((w / 2 - 64) / extent(0), (h / 2 - 84) / extent(1));
    return Math.max(w / 1280, h / 900, Math.min(fit, w / 660, h / 365));
  }

  function draw() {
    const canvas = find("canvas");
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !paths) return;
    const buttons = all(".ht-pin");
    canvas.classList.toggle("is-zoomed", zoom > 1);
    find('[data-map="out"]').disabled = zoom === 1;
    find('[data-map="in"]').disabled = zoom >= 4;
    paint(canvas, w, h, devicePixelRatio, buttons);
  }

  function paint(canvas, w, h, resolution, buttons) {
    canvas.width = Math.round(w * resolution);
    canvas.height = Math.round(h * resolution);
    const ctx = canvas.getContext("2d");
    ctx.scale(resolution, resolution);
    const color = Dash.cssColor;
    const m = Dash.HOUSING_MAPS[code];
    const cities = countries[code].cities;
    const points = cities.map(p => point(p, m));
    const scale = fitScale(w, h) * (buttons ? zoom : 1);
    if (buttons) {
      const limit = (v, max) => Math.min(max, Math.max(-max, v));
      dx = limit(dx, Math.min(w * (zoom - 1) / 2, 640 * scale - w / 2));
      dy = limit(dy, Math.min(h * (zoom - 1) / 2, 450 * scale - h / 2));
    }
    const x0 = w / 2 + (buttons ? dx : 0), y0 = h / 2 + (buttons ? dy : 0);
    ctx.fillStyle = color("--basemap-water");
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(x0, y0);
    ctx.scale(scale, scale);
    paths.forEach((path, i) => {
      ctx.fillStyle = color(["--basemap-building", "--basemap-land", "--basemap-water"][i]);
      ctx.fill(path, "evenodd");
      ctx.lineWidth = (i === 1 ? 1.2 : 0.5) / scale;
      ctx.strokeStyle = color(i === 1 ? "--basemap-label" : "--basemap-road-edge");
      ctx.stroke(path);
    });
    ctx.restore();
    const font = getComputedStyle(page).fontFamily;
    cities.forEach((p, i) => {
      const x = x0 + points[i][0] * scale, y = y0 + points[i][1] * scale;
      const f = figure(code, p, year);
      const text = p.name + "  " + marker(f);
      const active = p === place;
      ctx.font = "600 13px " + font;
      const width = Math.ceil(ctx.measureText(text).width) + 20;
      const left = Math.round(Math.max(4, Math.min(w - width - 4, x - width / 2)));
      // Neighbouring pairs on the Great Lakes need labels on opposite sides.
      const above = p.id === "montreal" || (p.id !== "new-york" && points[i][1] < 0);
      const top = Math.round(y + (above ? -47 : 17));
      if (buttons) {
        const b = buttons[i];
        b.hidden = x < 0 || x > w || y < 0 || y > h;
        b.setAttribute("aria-label", text + " · " + kind(f));
        b.setAttribute("aria-pressed", active);
        Object.assign(b.style, { left: left + "px", top: top + "px", width: width + "px" });
        b.style.setProperty("--dot-x", x - left + "px");
        b.style.setProperty("--dot-y", y - top + "px");
        if (b.hidden) return;
      }
      ctx.fillStyle = color(active ? "--fill" : "--surface");
      ctx.fillRect(left, top, width, 30);
      ctx.strokeStyle = color(active ? "--fill" : "--border");
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, width - 1, 29);
      ctx.fillStyle = color(active ? "--on-fill" : "--text");
      ctx.fillText(text, left + 10, top + 20);
      ctx.beginPath();
      ctx.arc(x, y, active ? 9 : 7, 0, 2 * Math.PI);
      ctx.fillStyle = color(colour(f));
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color(active ? "--text" : "--surface");
      ctx.stroke();
    });
  }

  function exportItems() {
    return [{ label: "Housing Times Income", build: () => ({
      title: "Housing Times Income · " + find(".ht-heading").textContent,
      subtitle: find(".ht-sub").textContent.replace(" Select a city to see the calculation.", "") + (mediansOnly ? "" : "  ≈ Estimate"),
      source: find(".ht-source").textContent,
      notes: [countries[code].income],
      parts: [{ picture: (box, resolution) => {
        const image = document.createElement("canvas");
        paint(image, box.w, box.h, resolution);
        return { image, w: box.w, h: box.h };
      } }],
    }) }];
  }

  Dash.housingTimes = {
    mount, render, exportItems,
    hash: () => "&city=" + place.id + "&period=" + year + (mediansOnly ? "&medians=1" : ""),
    restore(params) {
      chooseCity(params.get("city"));
      mediansOnly = params.get("medians") === "1";
      year = years.includes(params.get("period")) ? params.get("period") : "today";
      reset();
    },
  };
})();
