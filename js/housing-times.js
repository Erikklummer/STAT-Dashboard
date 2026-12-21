/*
 * Housing Times Income: home prices in years of income for 18 cities.
 * The map is the same street map as the Housing map (MapLibre with
 * OpenFreeMap tiles, styled by Dash.housing.mapKit.baseLayers): drag to pan,
 * scroll or use + / − to zoom, click a city to see its figures, click another
 * country to fly there. Country outlines: js/data/housing-countries.js.
 */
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
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const oecd = ["OECD · Analytical house prices", "https://data-explorer.oecd.org/"];
  const jst = ["Jordà–Schularick–Taylor · Macrohistory Database", "https://www.macrohistory.net/database/"];
  // The base map's own city names that the pins already show.
  const OSM_NAMES = ["København", "Aarhus", "Odense", "Stockholm", "Göteborg", "Malmö", "London", "Birmingham", "Leeds",
    "New York", "Los Angeles", "Chicago", "Toronto", "Montréal", "Calgary", "Madrid", "Barcelona", "València"];
  const SHORT = { DNK: "DK", SWE: "SE", GBR: "UK", USA: "US", CAN: "CA", ESP: "ES" };
  const ALL = codes.flatMap(k => countries[k].cities.map(p => ({ code: k, place: p })));

  let code = codes[0], place = countries[code].cities[0], year = years[0];
  let page;
  const find = selector => page.querySelector(selector);
  const all = selector => page.querySelectorAll(selector);
  const color = name => Dash.cssColor(name) || "#888";
  const reduced = () => !!(Dash.motion && Dash.motion.reduced());

  function chooseCity(id) {
    code = codes.find(k => countries[k].cities.some(p => p.id === id)) || codes[0];
    place = countries[code].cities.find(p => p.id === id) || countries[code].cities[0];
  }

  /* ---------- The page ---------- */

  function mount(el, segmented) {
    dropMap();
    page = el;
    const choices = codes.map(value => ({ value, label: countries[value].name }));
    const periods = years.map(value => ({ value, label: title(value) }));
    el.innerHTML = `
      <div class="sg-page hs-page hs-map-page ht-page">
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
            <div class="hs-map-wrap ht-map">
              <div class="hs-map ht-map-box" role="application" aria-label="Map of the 18 cities. Drag to move, scroll to zoom."></div>
              <svg class="hs-north" viewBox="0 0 42 56" aria-hidden="true">
                <text x="21" y="10" text-anchor="middle" fill="currentColor">N</text>
                <g stroke="currentColor" fill="none">
                  <circle cx="21" cy="34" r="15" opacity=".55"/>
                  <path d="M1 34h40M21 14v40" opacity=".55"/>
                  <path d="M21 15l6 29-6-5-6 5z"/>
                  <path d="M21 15l-6 29 6-5z" fill="currentColor"/>
                </g>
              </svg>
              <div class="hs-map-buttons" role="group" aria-label="Map zoom">
                <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
                <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
                <button type="button" data-zoom="fit" class="ht-fit"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button>
              </div>
              <div class="hs-stamp" aria-hidden="true"></div>
              <div class="hs-tip" hidden></div>
              <p class="hs-map-note" hidden></p>
            </div>
            <div class="ht-source sg-source"></div>
          </section>
          <div class="hs-side">
            <aside class="card settings ht-detail">
              <div aria-live="polite" class="ht-sum"></div>
              <div class="ht-history"><h2>Years of income</h2>
                ${periods.slice().reverse().map(p => bar(p.label, "year", p.value)).join("")}
                <p class="sg-mini-foot">Striped bars show national trend scenarios.</p>
              </div>
            </aside>
          </div>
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
            <p>Where paired medians are missing, ≈ marks an alternative such as a mean price or a benchmark home. Denmark uses the same yardstick every year: the city’s median listed apartment size (75 m² for Odense, which has no listings here) times the mean sale price per m² over four quarters, divided by the municipality’s median family income interpolated from income bands. Spain uses 75 m² at the mean appraised price and mean gross household income. Sweden compares houses with one adult’s earned income, so its multiples run high.</p>
            <p>Striped bars ask what the price would have been in years of income if a city had followed the national trend. These scenarios hold the city’s relative cost fixed and can miss large local changes. They cannot establish historical city medians, and the 1950 scenarios rest on long, thin series.</p>
            <p>For each scenario we multiply a city ratio by the change in the national price-to-income index (${link(oecd)}). For earlier gaps we use the change in national house prices relative to wages (${link(jst)}, release 6). No 1950 price series was available here for Canada or Spain.</p>
          </details>
        </section>
      </div>`;
    find(".ht-filter input").onchange = e => {
      mediansOnly = e.target.checked;
      render();
      Dash.housingTimes.onChange();
    };
    find(".hs-map-buttons").addEventListener("click", e => {
      const b = e.target.closest("button[data-zoom]");
      if (!b || !map) return;
      if (b.dataset.zoom === "in") map.zoomIn();
      else if (b.dataset.zoom === "out") map.zoomOut();
      else fitCountry(true);
    });
    el.addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button || button.dataset.zoom || button.closest(".ht-map")) return;
      const d = button.dataset;
      const seg = button.parentElement.dataset.seg;
      if (seg === "ht-country") chooseCity(countries[d.value].cities[0].id);
      if (seg === "ht-year" || d.year) year = d.year || d.value;
      if (d.city) {
        chooseCity(d.city);
        find(".ht-page").scrollIntoView({ block: "start", behavior: reduced() ? "instant" : "smooth" });
      }
      render();
      Dash.housingTimes.onChange();
    });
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
    if (!page) return;
    const c = countries[code];
    all("[data-seg] button").forEach(b => b.setAttribute("aria-pressed", [code, year].includes(b.dataset.value)));
    const f = figure(code, place, year);
    const history = years.map(y => figure(code, place, y));
    const max = Math.max(1, ...history.map(item => item?.ratio || 0));
    find(".ht-filter input").checked = mediansOnly;
    const group = c.cities.map(p => figure(code, p, year));
    const scenario = group.filter(item => item?.baseYear);
    const sub = mediansOnly ? "Only median home prices divided by median income are shown. A dash means no pair."
      : !f ? "No figures available for this year."
      : scenario.length && scenario.length < group.filter(Boolean).length
      ? "Some cities follow a national trend scenario. Select a city to see the calculation."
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
    find(".ht-source").innerHTML = `<span>${sources.map(link).join(" · ")} · Map © OpenFreeMap, OpenMapTiles, OpenStreetMap · Outlines by Natural Earth</span>`;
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
    const fit = find(".ht-fit");
    fit.setAttribute("aria-label", "Show " + c.name);
    fit.title = "Show " + c.name;
    syncMap();
  }

  /* ---------- The street map ---------- */

  let map = null, mapState = "idle", mapCode = null, mapMode = "", mapTouched = false;
  let flight = 0, markers = [], markerKey = "", hoverOther = null;

  // Rings are delta-encoded thousandths of a degree (see tools/build-housing-countries.js).
  const ringCache = {};
  function rings(k) {
    return ringCache[k] || (ringCache[k] = Dash.HOUSING_COUNTRIES[k].map(str => {
      const n = str.split(",").map(Number), out = [];
      let x = 0, y = 0;
      for (let i = 0; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; out.push([x / 1000, y / 1000]); }
      return out;
    }));
  }
  const WORLD = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  // The land outside all six countries, shaded like the land outside the Housing areas.
  const outsideGeo = () => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [WORLD, ...codes.flatMap(rings)] } });
  // The other five countries: a lighter shade, light up under the pointer, click to go there.
  const othersGeo = () => ({ type: "FeatureCollection", features: codes.map((k, i) => ({ k, i })).filter(({ k }) => k !== code).map(({ k, i }) => ({
    type: "Feature", id: i + 1, properties: { code: k }, geometry: { type: "MultiPolygon", coordinates: rings(k).map(r => [r]) },
  })) });
  const countryGeo = () => ({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: rings(code).map(r => [r]) } });

  function bounds(k) {
    const pts = countries[k].cities.map(p => [p.lon, p.lat]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
  }
  // Room for the name tags above the cities and the buttons on the left.
  const padding = () => ({ top: 110, bottom: 60, left: 90, right: 90 });
  const camera = k => map.cameraForBounds(bounds(k), { padding: padding(), bearing: 0, maxZoom: 7.6 });

  function mapStyle() {
    const kit = Dash.housing.mapKit;
    const c = n => color("--basemap-" + n);
    const alpha = parseFloat(color("--basemap-outside-alpha")) || 0.3;
    const hover = ["boolean", ["feature-state", "hover"], false];
    // The outlines are rough, so the shading fades out as you zoom in on a city.
    const byZoom = (value, from = 7.5, to = 10) => ["interpolate", ["linear"], ["zoom"], from, value, to, 0];
    const fade = ms => ({ duration: ms, delay: 0 });
    return {
      version: 8,
      glyphs: kit.GLYPHS,
      sources: {
        omt: { type: "vector", url: kit.TILES, attribution: kit.ATTRIBUTION },
        outside: { type: "geojson", data: outsideGeo() },
        others: { type: "geojson", data: othersGeo() },
        country: { type: "geojson", data: countryGeo() },
      },
      layers: [
        ...kit.baseLayers({ hide: OSM_NAMES, cityMinZoom: 4.5 }),
        { id: "outside", type: "fill", source: "outside", paint: { "fill-color": c("outside"), "fill-opacity": byZoom(alpha) } },
        { id: "others-fill", type: "fill", source: "others", paint: { "fill-color": c("outside"), "fill-opacity": byZoom(["*", alpha, ["case", hover, 0.25, 0.55]]), "fill-opacity-transition": fade(600) } },
        { id: "others-line", type: "line", source: "others", paint: { "line-color": color("--accent"), "line-width": 1, "line-opacity": byZoom(["case", hover, 0.9, 0.35]) } },
        { id: "country-line", type: "line", source: "country", paint: { "line-color": color("--accent"), "line-width": 1.8, "line-opacity": byZoom(0.85, 8, 10.5) } },
      ],
    };
  }

  function note(text) {
    const n = page && find(".hs-map-note");
    if (!n) return;
    n.hidden = !text;
    n.textContent = text || "";
  }

  function dropMap() {
    flight++;
    markers.forEach(m => m.remove());
    markers = [];
    markerKey = "";
    if (map) map.remove();
    map = null;
    mapState = "idle";
    mapCode = null;
  }

  function startMap() {
    if (mapState !== "idle" || !Dash.housing?.mapKit) return;
    const kit = Dash.housing.mapKit;
    if (!kit.hasWebGL()) {
      mapState = "failed";
      note("This browser can't draw the map (it needs WebGL). Try a browser with WebGL enabled.");
      return;
    }
    mapState = "loading";
    const gen = flight;
    kit.loadLib().then(() => {
      const box = page && find(".ht-map-box");
      if (!box || gen !== flight) return;
      mapCode = code;
      mapMode = document.documentElement.dataset.mode || "";
      map = new maplibregl.Map({
        container: box,
        style: mapStyle(),
        bounds: bounds(code),
        fitBoundsOptions: { padding: padding(), maxZoom: 7.6 },
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
        maxZoom: 16,
        minZoom: 1.2,
        // Lets the download button copy the map.
        canvasContextAttributes: { preserveDrawingBuffer: true },
        preserveDrawingBuffer: true,
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 90 }), "bottom-right");
      wireMap();
      map.on("load", () => syncMap());
      map.on("dragstart", () => (mapTouched = true));
      map.on("wheel", () => (mapTouched = true));
      map.on("zoomend", () => placeMarkers(true));
      new ResizeObserver(() => {
        if (!map || !box.isConnected) return;
        map.resize();
        if (!mapTouched && !map.isMoving()) fitCountry(false);
      }).observe(box);
      mapState = "ready";
      placeMarkers();
    }).catch(err => {
      if (gen !== flight) return;
      mapState = "failed";
      note("The map couldn't load (" + err.message + "). Try a browser with WebGL enabled.");
    });
  }

  function wireMap() {
    const tip = find(".hs-tip");
    const north = find(".hs-north");
    map.on("rotate", () => { north.style.transform = "rotate(" + -map.getBearing() + "deg)"; });
    const setHover = id => {
      if (hoverOther != null) map.setFeatureState({ source: "others", id: hoverOther }, { hover: false });
      hoverOther = id;
      if (id != null) map.setFeatureState({ source: "others", id }, { hover: true });
    };
    map.on("mousemove", "others-fill", e => {
      const f = e.features && e.features[0];
      if (!f || map.getZoom() > 9.5) return;
      map.getCanvas().style.cursor = "pointer";
      setHover(f.id);
      const c = countries[f.properties.code];
      tip.innerHTML = "<b>" + esc(c.name) + "</b><span>" + c.cities.map(p => esc(p.name)).join(", ") + " · click to open</span>";
      tip.hidden = false;
      const w = map.getContainer().clientWidth;
      tip.style.left = Math.min(Math.max(8, e.point.x - tip.offsetWidth / 2), w - tip.offsetWidth - 8) + "px";
      tip.style.top = (e.point.y - tip.offsetHeight - 16 < 4 ? e.point.y + 18 : e.point.y - tip.offsetHeight - 16) + "px";
    });
    map.on("mouseleave", "others-fill", () => {
      map.getCanvas().style.cursor = "";
      setHover(null);
      tip.hidden = true;
    });
    map.on("click", "others-fill", e => {
      const f = e.features && e.features[0];
      if (!f || map.getZoom() > 9.5) return;
      tip.hidden = true;
      setHover(null);
      chooseCity(countries[f.properties.code].cities[0].id);
      render();
      Dash.housingTimes.onChange();
    });
    map.on("error", e => {
      if (e && e.sourceId === "omt") note("The street map couldn't load right now; the cities are still shown.");
    });
  }

  // Keep the map in step with the page: country, year, filter and theme.
  function syncMap() {
    if (mapState === "idle") return startMap();
    if (!map || mapState !== "ready" || !map.getSource("others")) return placeMarkers();
    const mode = document.documentElement.dataset.mode || "";
    if (mode !== mapMode) {
      mapMode = mode;
      map.setStyle(mapStyle(), { diff: true });
    }
    if (mapCode !== code) {
      const from = mapCode;
      mapCode = code;
      map.getSource("others").setData(othersGeo());
      map.getSource("country").setData(countryGeo());
      flyToCountry(from);
    }
    placeMarkers();
  }

  function fitCountry(animate) {
    if (!map) return;
    const cam = camera(code);
    if (!cam) return;
    flight++;
    mapTouched = false;
    if (animate && !reduced()) map.easeTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0, duration: 600 });
    else map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0 });
  }

  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // Like going into an area on the Housing map: the camera swoops in at a tilt and straightens up.
  function flyToCountry(from) {
    const cam = camera(code);
    if (!cam) return;
    const token = ++flight;
    map.stop();
    mapTouched = false;
    if (reduced()) return map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0 });
    const far = from && Math.hypot(countries[from].cities[0].lon - place.lon, countries[from].cities[0].lat - place.lat) > 25;
    stamp();
    map.flyTo({ center: cam.center, zoom: cam.zoom - 0.5, pitch: 28, bearing: -14, duration: far ? 2400 : 1050, curve: 1.42, essential: true });
    map.once("moveend", () => {
      if (token !== flight) return;
      map.easeTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0, duration: 600, easing: easeInOut, essential: true });
      map.once("moveend", () => token === flight && (mapTouched = false));
    });
  }

  // The country's name, big over the map while it flies in.
  function stamp() {
    const el = find(".hs-stamp");
    if (!el || reduced()) return;
    el.innerHTML = "<b>" + SHORT[code] + "</b><span>" + esc(countries[code].name) + "</span>";
    el.getAnimations().forEach(a => a.cancel());
    el.animate([
      { opacity: 0, letterSpacing: "0.5em", transform: "translateY(10px)" },
      { opacity: 1, letterSpacing: "0.12em", transform: "none", offset: 0.25 },
      { opacity: 1, letterSpacing: "0.08em", transform: "none", offset: 0.7 },
      { opacity: 0, letterSpacing: "0.04em", transform: "translateY(-8px)" },
    ], { duration: 1150, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }

  /* The cities' name tags, as buttons on the map (the Housing map's pins).
     Cities of one country whose tags would overlap at this zoom share one
     stacked pin. Tags of other countries give way to the chosen country's. */
  function groups() {
    const pts = ALL.map(({ place: p }) => map.project([p.lon, p.lat]));
    const up = ALL.map((_, i) => i);
    const root = i => (up[i] === i ? i : (up[i] = root(up[i])));
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        if (ALL[i].code === ALL[j].code && Math.abs(pts[i].x - pts[j].x) < 170 && Math.abs(pts[i].y - pts[j].y) < 92) up[root(j)] = root(i);
    const byRoot = new Map();
    ALL.forEach((_, i) => {
      const r = root(i);
      if (!byRoot.has(r)) byRoot.set(r, []);
      byRoot.get(r).push(i);
    });
    const list = [...byRoot.values()].sort((a, b) => (ALL[b[0]].code === code) - (ALL[a[0]].code === code));
    const placed = [], boxes = [];
    for (const g of list) {
      const x = g.reduce((t, i) => t + pts[i].x, 0) / g.length, y = Math.min(...g.map(i => pts[i].y));
      const box = [x - 90, y - 20 - 32 * g.length, x + 90, y + 4];
      if (ALL[g[0]].code !== code && boxes.some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
      placed.push(g);
      boxes.push(box);
    }
    return placed;
  }

  function pinText(i) {
    const { code: k, place: p } = ALL[i];
    const f = figure(k, p, year);
    return { f, label: p.name + ", " + countries[k].name + ": " + (f ? f.ratio.toFixed(1) + " years of income, " + kind(f).toLowerCase() : "no figure") };
  }

  function placeMarkers(quiet) {
    if (!map || mapState !== "ready") return;
    const g = groups();
    const key = g.map(x => x.join("+")).join("|");
    if (key !== markerKey || !markers.length) {
      markers.forEach(m => m.remove());
      markerKey = key;
      markers = g.map((group, n) => {
        const el = document.createElement("div");
        el.className = "hs-pin ht-pin" + (quiet ? " is-quiet" : "");
        el.style.setProperty("--i", n);
        el.innerHTML = '<div class="hs-pin-stack">' + group.map(i => `<button type="button" class="hs-pin-btn" data-i="${i}">
          <i class="ht-pin-key"></i><b>${esc(ALL[i].place.name)}</b><span></span></button>`).join("") + "</div>";
        el.addEventListener("click", e => {
          const b = e.target.closest(".hs-pin-btn");
          if (!b) return;
          e.stopPropagation();
          const { place: p } = ALL[+b.dataset.i];
          if (p === place) return;
          chooseCity(p.id);
          render();
          Dash.housingTimes.onChange();
        });
        const pts = group.map(i => [ALL[i].place.lon, ALL[i].place.lat]);
        const at = group.length > 1 ? [pts.reduce((a, q) => a + q[0], 0) / pts.length, Math.max(...pts.map(q => q[1]))] : pts[0];
        return new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(at).addTo(map);
      });
    }
    // Text and colours follow the year, the filter and the picked city.
    markers.forEach(m => m.getElement().querySelectorAll(".hs-pin-btn").forEach(b => {
      const i = +b.dataset.i, { f, label } = pinText(i);
      b.querySelector("span").textContent = marker(f);
      b.querySelector(".ht-pin-key").style.background = "var(" + colour(f) + ")";
      b.setAttribute("aria-label", label);
      b.setAttribute("aria-pressed", String(ALL[i].place === place));
      b.classList.toggle("is-other", ALL[i].code !== code);
    }));
  }

  /* ---------- For the download button ---------- */

  // The street map as it is on screen, with the cities' tags painted on top.
  function picture(box, resolution) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(box.w * resolution));
    canvas.height = Math.max(1, Math.round(box.h * resolution));
    const ctx = canvas.getContext("2d");
    const src = map && map.getCanvas();
    if (!src) return { image: canvas, w: box.w, h: box.h };
    map.redraw && map.redraw();
    const want = box.w / box.h, have = src.width / src.height;
    let sw = src.width, sh = src.height;
    if (have > want) sw = sh * want;
    else sh = sw / want;
    const ox = (src.width - sw) / 2, oy = (src.height - sh) / 2;
    ctx.drawImage(src, ox, oy, sw, sh, 0, 0, canvas.width, canvas.height);
    const dpr = src.width / map.getContainer().clientWidth, k = canvas.width / sw;
    const at = (x, y) => [(x * dpr - ox) * k, (y * dpr - oy) * k];
    const u = dpr * k;
    const font = getComputedStyle(page).fontFamily;
    markers.forEach(m => {
      const el = m.getElement(), stack = el.querySelector(".hs-pin-stack");
      const p = map.project(m.getLngLat());
      if (p.x < 0 || p.y < 0 || p.x > map.getContainer().clientWidth || p.y > map.getContainer().clientHeight) return;
      const [x, y] = at(p.x, p.y);
      const rows = [...stack.querySelectorAll(".hs-pin-btn")];
      ctx.font = `600 ${13 * u}px ${font}`;
      const widths = rows.map(b => ctx.measureText(b.querySelector("b").textContent + "   " + b.querySelector("span").textContent).width);
      const w = Math.max(...widths) + 40 * u, h = 30 * u;
      const left = x - w / 2, top = y - 17 * u - h * rows.length;
      ctx.fillStyle = color("--fill");
      ctx.fillRect(x - u, y - 17 * u, 2 * u, 15 * u);
      ctx.beginPath();
      ctx.arc(x, y - 2 * u, 5 * u, 0, 2 * Math.PI);
      ctx.fill();
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = color("--surface");
      ctx.stroke();
      rows.forEach((b, r) => {
        const active = b.getAttribute("aria-pressed") === "true", other = b.classList.contains("is-other");
        const yy = top + r * h;
        ctx.globalAlpha = other ? 0.75 : 1;
        ctx.fillStyle = color(active ? "--fill" : "--surface");
        ctx.fillRect(left, yy, w, h);
        ctx.strokeStyle = color(active ? "--surface" : "--border");
        ctx.lineWidth = u;
        ctx.strokeRect(left, yy, w, h);
        ctx.fillStyle = color(colour(pinText(+b.dataset.i).f));
        ctx.fillRect(left + 9 * u, yy + 11 * u, 8 * u, 8 * u);
        ctx.fillStyle = color(active ? "--on-fill" : "--text");
        ctx.font = `600 ${13 * u}px ${font}`;
        ctx.textBaseline = "middle";
        ctx.fillText(b.querySelector("b").textContent, left + 24 * u, yy + h / 2);
        ctx.font = `500 ${12 * u}px ${font}`;
        ctx.textAlign = "right";
        ctx.fillText(b.querySelector("span").textContent, left + w - 10 * u, yy + h / 2);
        ctx.textAlign = "left";
        ctx.globalAlpha = 1;
      });
    });
    return { image: canvas, w: box.w, h: box.h };
  }

  function exportItems() {
    if (!map || mapState !== "ready") return [];
    return [{ label: "Housing Times Income", build: () => ({
      title: "Housing Times Income · " + find(".ht-heading").textContent,
      subtitle: find(".ht-sub").textContent.replace(" Select a city to see the calculation.", "") + (mediansOnly ? "" : "  ≈ Estimate"),
      source: find(".ht-source").textContent,
      notes: [countries[code].income],
      legend: bands.map((label, i) => ({ kind: "box", color: color("--price-" + (i + 1)), label })),
      parts: [{ picture }],
      background: getComputedStyle(find(".hs-map-card")).backgroundColor,
    }) }];
  }

  Dash.housingTimes = {
    mount, render, exportItems,
    hash: () => "&city=" + place.id + "&period=" + year + (mediansOnly ? "&medians=1" : ""),
    restore(params) {
      chooseCity(params.get("city"));
      mediansOnly = params.get("medians") === "1";
      year = years.includes(params.get("period")) ? params.get("period") : "today";
    },
  };
})();
