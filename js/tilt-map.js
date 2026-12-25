/*
 * tilt-map.js — the look of the dashboard's street maps (Housing and Housing
 * Times Income): sky-blue water, green countryside, grey streets and small 3D
 * buildings with a soft shadow, seen a little from the side.
 *
 * Erik asked for the look of https://tiltshiftmaps.com (25 December 2026). The
 * colours, layer order, building groups, camera tilt and land-cover settings
 * are ported from its open source code, src/world.ts, src/cover.ts,
 * src/cover-index.ts and src/camera/perspective.ts in
 * https://github.com/tiltshift-maps/tiltshift, © 2026 Tiltshift contributors,
 * MIT licence (lib/tiltshift-maps-LICENSE.txt). The colours themselves are the
 * --basemap-* names in css/themes.css, a day and a night set.
 *
 * What the maps load while you look at them:
 *   streets, buildings, names   OpenFreeMap (OpenStreetMap data)
 *   the green of the land       cover.tiltshiftmaps.com, Tiltshift's public
 *                               tiles of ESA WorldCover 2021 (CC BY 4.0). If
 *                               they don't load, OpenStreetMap's own fields,
 *                               woods and parks underneath still show.
 *
 *   Dash.tiltMap.sources()          the two map sources, for a style's sources
 *   Dash.tiltMap.baseLayers(opts)   everything under a page's own layers
 *   Dash.tiltMap.light()            the light on the buildings
 *   Dash.tiltMap.camera(box)        the Map options that tilt the map as you zoom in
 *   Dash.tiltMap.frame(map, bounds, opts)  the camera that shows an area, tilt included
 *   Dash.tiltMap.swoop(map, ms)     lean over more during a flight
 *   Dash.tiltMap.attach(map)        call once after making the map
 *   Dash.mapSea(view, land, …)      the same sea for the drawn maps (SVG)
 */
window.Dash = window.Dash || {};

(function () {
  const TILES = "https://tiles.openfreemap.org/planet";
  const GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
  const COVER = "https://cover.tiltshiftmaps.com/";
  const link = (url, text) => '<a href="' + url + '" target="_blank" rel="noopener">' + text + "</a>";
  const ATTRIBUTION = [
    link("https://openfreemap.org", "OpenFreeMap"),
    link("https://www.openmaptiles.org/", "© OpenMapTiles"),
    link("https://www.openstreetmap.org/copyright", "© OpenStreetMap"),
    link("https://github.com/tiltshift-maps/tiltshift", "Style: Tiltshift"),
  ].join(" · ");

  const color = (name) => Dash.cssColor("--basemap-" + name) || "#888";
  const night = () => document.documentElement.dataset.mode === "dark";

  /* ---------- Sources ---------- */

  const land = (tileSize, maxzoom) => ({
    type: "raster",
    tiles: [COVER + "{z}/{x}/{y}.png"],
    tileSize,
    minzoom: 4,
    maxzoom,
    attribution: link(COVER + "credits.txt", "© ESA WorldCover 2021"),
  });
  const sources = () => ({
    omt: { type: "vector", url: TILES, attribution: ATTRIBUTION },
    cover: land(1024, 12),
    // The widest tiles, drawn small, for a whole continent.
    "cover-far": land(256, 4),
  });

  // Which land-cover tiles exist, so empty sea is never asked for. The list
  // has one bit per 3 × 3 degree square, from 84° north and 180° west.
  let coverRows = null;
  function hasCover({ z, x, y }) {
    if (!coverRows) return true;
    const n = 2 ** z;
    if (x < 0 || y < 0 || x >= n || y >= n) return false;
    const south = (j) => (84 - (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI) / 3;
    const last = (v) => Math.ceil(v) - 1; // a shared edge doesn't reach into the next square
    for (let r = Math.max(0, Math.floor(south(y))); r <= Math.min(coverRows.length - 1, last(south(y + 1))); r++)
      for (let c = Math.floor((x * 120) / n); c <= last(((x + 1) * 120) / n); c++)
        if ((parseInt(coverRows[r][c >> 2], 16) >> (3 - (c & 3))) & 1) return true;
    return false;
  }
  let coverList = null;
  const loadCoverList = () =>
    (coverList =
      coverList ||
      fetch(COVER + "index.json", { credentials: "omit" })
        .then((r) => (r.ok ? r.json() : null))
        .then((i) => {
          if (i && i.grid) coverRows = i.grid.rows;
        })
        .catch(() => {}));

  /* ---------- Layers ---------- */

  const line = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
  const poly = ["match", ["geometry-type"], ["MultiPolygon", "Polygon"], true, false];
  const types = (...names) => ["match", ["get", "class"], names, true, false];
  const zoom = (...stops) => ["interpolate", ["linear"], ["zoom"], ...stops];
  const grow = (base, ...stops) => ["interpolate", ["exponential", base], ["zoom"], ...stops];
  const REGULAR = ["Noto Sans Regular"];
  const BOLD = ["Noto Sans Bold"];

  // OpenStreetMap knows the colour of some buildings, from a careful hex value
  // to plain "yellow". They are sorted into nine calm groups; the rest are plaster.
  const PAINTS = ["white", "dark", "brick", "clay", "sand", "cream", "yellow", "green", "blue"];
  const v = (name) => ["var", name];
  const paintOf = [
    "case", ["!", ["has", "colour"]], "",
    ["let", "c", ["to-rgba", ["to-color", ["get", "colour"], "#d2d0ce"]],
      ["let", "r", ["at", 0, v("c")], "g", ["at", 1, v("c")], "b", ["at", 2, v("c")],
        ["let", "hi", ["max", v("r"), v("g"), v("b")], "lo", ["min", v("r"), v("g"), v("b")],
          ["let", "chroma", ["-", v("hi"), v("lo")], "warm", ["/", ["-", v("g"), v("b")], ["max", 1, ["-", v("hi"), v("lo")]]],
            ["case",
              ["<", v("chroma"), 14], ["case", [">=", v("hi"), 228], "white", ["<", v("hi"), 115], "dark", ""],
              [">", v("b"), v("r")], ["case", [">", v("g"), ["+", v("b"), 6]], "green", "blue"],
              [">", v("g"), ["+", v("r"), 6]], "green",
              ["<", v("warm"), 0.42], ["case", ["<", v("hi"), 205], "brick", "clay"],
              [">=", v("chroma"), 105], ["case", ["<", v("hi"), 180], "brick", "yellow"],
              [">=", v("hi"), 222], "cream", "sand",
            ]]]]],
  ];

  /* Everything under a page's own layers. opts.hide = city names the page draws
     itself; opts.cityMinZoom = where city names begin; opts.extra = layers to
     put right after the city names (Housing's region names). */
  function baseLayers(opts) {
    opts = opts || {};
    const c = color;
    const dark = night();
    const name = ["coalesce", ["get", "name:latin"], ["get", "name"]];
    const omt = (layer) => ({ source: "omt", "source-layer": layer });
    const rank = ["coalesce", ["get", "rank"], 19];
    const water = zoom(7, c("ocean"), 10, c("water"));
    const pond = zoom(7, c("ocean"), 10, c("pond"));
    const greens = ["park", "cemetery", "grass", "garden", "recreation_ground", "pitch", "stadium", "golf_course"];
    const lakes = ["lake", "pond", "reservoir"];
    const cover = (kind) => ({ id: kind, type: "fill", ...omt("landcover"), filter: types(kind), paint: { "fill-color": c(kind), "fill-opacity": 0.94 } });
    const text = (ink) => ({ "text-color": c(ink), "text-halo-color": c("halo"), "text-halo-width": 1.6, "text-halo-blur": 0.4 });

    const ground = [
      { id: "land", type: "background", paint: { "background-color": zoom(7, c("plain"), 10, c("land")) } },
      { id: "district", type: "fill", ...omt("landuse"), minzoom: 5,
        filter: ["all", ["!", types(...greens)], ["!", types("quarter", "neighbourhood", "suburb", "city", "town", "village")]],
        paint: { "fill-color": c("district"), "fill-opacity": ["match", ["get", "class"], ["industrial", "railway", "military"], 1, ["hospital", "university", "school", "college", "kindergarten"], 0.45, 0.7] } },
      { id: "fields", type: "fill", ...omt("landuse"), minzoom: 5, filter: types(...greens), paint: { "fill-color": c("park") } },
      { id: "park", type: "fill", ...omt("park"), minzoom: 5, filter: ["all", poly, ["!", types("marine")]],
        paint: { "fill-color": c("park"), "fill-opacity": zoom(5, 0.2, 10, 0.63, 14, 0.42) } },
      { id: "wood", type: "fill", ...omt("landcover"), filter: types("wood"), paint: { "fill-color": zoom(13, c("wood"), 14.5, c("wood-near")), "fill-opacity": 0.97 } },
      { id: "meadow", type: "fill", ...omt("landcover"), filter: ["!", types("wood", "ice", "sand", "farmland", "wetland")], paint: { "fill-color": c("park") } },
      cover("ice"), cover("sand"), cover("farmland"), cover("wetland"),
      // The satellite's fields, woods and heaths, over the plain fills above.
      ...["cover-far", "cover"].map((id) => ({ id, type: "raster", source: id, ...(id === "cover" ? { minzoom: 5 } : { maxzoom: 5 }),
        paint: {
          "raster-fade-duration": 180,
          "raster-opacity": zoom(5, 0.72, 6.5, 0.78, 10, 0.92),
          "raster-brightness-max": dark ? zoom(13, 0.4, 14.5, 0.38) : zoom(13, 1, 14.5, 0.89),
          "raster-hue-rotate": dark ? 72 : 0,
          "raster-saturation": dark ? 0.53 : 0,
        } })),
      { id: "waterway", type: "line", ...omt("waterway"), minzoom: 7, filter: line, paint: { "line-color": water, "line-width": grow(1.55, 7, 0.9, 13, 2.4, 18, 17) } },
      { id: "bank", type: "line", ...omt("water"), minzoom: 7, filter: ["!", types(...lakes)],
        paint: { "line-color": water, "line-opacity": 0.65, "line-width": grow(1.45, 7, 1, 14, 2.2, 19, 12) } },
      { id: "water", type: "fill", ...omt("water"), filter: ["all", poly, ["!", types(...lakes)], ["!=", ["get", "brunnel"], "tunnel"]], paint: { "fill-color": water } },
      { id: "ponds", type: "fill", ...omt("water"), filter: ["all", poly, types(...lakes), ["!=", ["get", "brunnel"], "tunnel"]], paint: { "fill-color": pond } },
      { id: "border", type: "line", ...omt("boundary"), filter: ["all", ["<=", ["coalesce", ["get", "admin_level"], 10], 2], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": c("border"), "line-dasharray": [3, 2], "line-width": 1.1, "line-opacity": 0.57 } },
      { id: "runway", type: "line", ...omt("aeroway"), minzoom: 10, filter: types("runway", "taxiway"), paint: { "line-color": c("runway"), "line-width": grow(2, 10, 1, 17, 33) } },
      { id: "wharf", type: "fill", ...omt("transportation"), minzoom: 11, filter: ["all", poly, types("pier", "bridge")], paint: { "fill-color": c("wharf") } },
      { id: "rail", type: "line", ...omt("transportation"), minzoom: 11.8, filter: ["all", line, types("rail", "transit"), ["!=", ["get", "brunnel"], "tunnel"]],
        paint: { "line-color": c("rail"), "line-width": 1.2, "line-dasharray": [3, 1.6] } },
    ];

    // Every street has an edge (drawn first, so crossings stay open) and a surface.
    const edges = [];
    const streets = [];
    const road = (id, minzoom, classes, size, small) => {
      const major = size >= 8;
      [true, false].forEach((edge) => {
        if (small && edge) return;
        const width = size + (edge ? (major ? 2.3 : 1.5) : 0);
        (edge ? edges : streets).push({
          id: "road-" + id + (edge ? "-edge" : ""), type: "line", ...omt("transportation"), minzoom,
          filter: ["all", line, types(...classes)],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": edge ? c(major ? "road-edge" : "lane-edge") : small ? c("path") : zoom(13, c("road-" + id), 16, c("road-near")),
            "line-blur": edge && major ? (dark ? 2 : 0.4) : 0,
            "line-opacity": ["case", ["==", ["get", "brunnel"], "tunnel"], 0.29, edge ? 0.66 : small ? 0.88 : 1],
            "line-width": grow(1.47, 5, major ? (edge ? 1.04 : 0.72) : 0.28, 9, width * 0.115, 12, width * 0.12, 15, width * 0.77, 19, width * 7.48, 22, width * 53),
          },
        });
      });
    };
    road("path", 13, ["track", "path", "pedestrian", "footway", "cycleway"], 1.6, true);
    road("lane", 11, ["service", "minor", "unclassified", "living_street", "residential"], 4.9);
    road("secondary", 8.25, ["secondary", "tertiary"], 6.7);
    road("primary", 6.4, ["primary"], 8.2);
    road("express", 5, ["motorway", "trunk"], 10.7);

    const solid = ["!=", ["get", "hide_3d"], true];
    const buildings = [
      { id: "ferry", type: "line", ...omt("transportation"), minzoom: 10, filter: ["all", line, types("ferry")],
        paint: { "line-dasharray": [3, 3], "line-width": 1.65, "line-opacity": 0.76, "line-color": c("ferry") } },
      { id: "building-shadow", type: "fill", ...omt("building"), minzoom: 12, filter: solid,
        paint: { "fill-color": c("shadow"), "fill-opacity": 0.36, "fill-translate-anchor": "map",
          "fill-translate": grow(1.85, 12, ["literal", [0.55, 0.8]], 16, ["literal", [2.6, 3.4]], 20, ["literal", [21, 25]]) } },
      { id: "building", type: "fill-extrusion", ...omt("building"), minzoom: 12, filter: solid,
        paint: {
          "fill-extrusion-color": ["match", paintOf, ...PAINTS.flatMap((p) => [p, c("house-" + p)]), c("house")],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 7],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-vertical-gradient": true,
        } },
    ];

    const streetClasses = ["motorway", "trunk", "primary", "secondary"];
    const names = [
      { id: "street-names", type: "symbol", ...omt("transportation_name"), minzoom: 13,
        filter: ["all", line, ["has", "name"], ["step", ["zoom"], types(...streetClasses), 15, types(...streetClasses, "tertiary"), 16.5, types(...streetClasses, "tertiary", "minor", "residential", "unclassified", "living_street")]],
        layout: { "text-field": name, "text-font": BOLD, "text-size": zoom(12, 10, 14, 10.8, 16, 12, 18, 14.4), "text-letter-spacing": 0.012, "text-pitch-alignment": "viewport", "text-max-angle": 22,
          "symbol-placement": "line", "symbol-spacing": zoom(12, 760, 16, 540, 19, 420), "text-padding": 14 },
        paint: { "text-color": c("street-ink"), "text-halo-color": c("street-halo"), "text-halo-width": 1.25, "text-opacity": 0.96 } },
      { id: "park-names", type: "symbol", ...omt("poi"), minzoom: 14, filter: ["all", ["has", "name"], types("park", "national_park", "nature_reserve")],
        layout: { "text-field": name, "text-font": BOLD, "text-size": 12, "text-max-width": 12, "text-padding": 22, "symbol-sort-key": rank }, paint: text("park-ink") },
      { id: "cities", type: "symbol", ...omt("place"), minzoom: opts.cityMinZoom || 6, maxzoom: 13,
        filter: ["all", types("city"), ["!", ["in", ["get", "name"], ["literal", opts.hide || []]]]],
        layout: { "text-field": name, "text-font": BOLD, "text-size": zoom(5, 11.5, 10, 15, 13, 17), "text-letter-spacing": 0.01, "text-padding": 15, "symbol-sort-key": rank }, paint: text("label") },
    ].concat(opts.extra || [], [
      { id: "places", type: "symbol", ...omt("place"), minzoom: 9.5, maxzoom: 15,
        filter: ["step", ["zoom"], types("town"), 11, types("town", "village", "suburb"), 12.5, types("town", "village", "suburb", "hamlet", "quarter", "neighbourhood")],
        layout: { "text-field": name, "text-font": REGULAR, "text-size": ["match", ["get", "class"], "town", 13.4, 12], "text-padding": 19, "text-max-width": 8, "symbol-sort-key": rank },
        paint: text("place") },
    ]);
    return [].concat(ground, edges, streets, buildings, names);
  }

  const light = () => ({ anchor: "map", position: [1.3, 308, 39], color: "#ffffff", intensity: 0.31 });

  /* ---------- The tilt ---------- */

  const ramp = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // Almost flat from far away (10° over a whole city, as in Erik's link) and
  // more from the side the closer you get (a third less than Tiltshift, so an
  // area still fits its frame).
  function pitchAt(z, w, h, lat) {
    const span = (Math.sqrt(Math.max(1, w) * Math.max(1, h)) * Math.cos((lat * Math.PI) / 180)) / (700 * Math.cos((40 * Math.PI) / 180));
    z -= Math.min(1, Math.max(-1, Math.log2(span))) * 0.65;
    return 10 * ramp(6.6, 11.7, z) + 32 * ramp(9.5, 17.45, z);
  }
  // The map itself always decides the tilt; a pitch in easeTo or flyTo is ignored.
  const swoops = new WeakMap(); // map box -> the swoop it is in: { t0, ms }
  const camera = (box) => ({
    pitchWithRotate: false,
    transformCameraUpdate: ({ zoom: z, center }) => {
      const s = swoops.get(box);
      const t = s ? Math.min(1, (performance.now() - s.t0) / s.ms) : 1;
      const extra = 24 * (t < 0.55 ? ramp(0, 0.55, t) : 1 - ramp(0.55, 1, t));
      return { pitch: pitchAt(z, box.clientWidth, box.clientHeight, center.lat) + extra };
    },
  });
  // The camera that shows `bounds`, a little further out to make up for the tilt
  // (what is nearest the viewer is drawn bigger).
  function frame(map, bounds, options) {
    const cam = map.cameraForBounds(bounds, Object.assign({ bearing: 0 }, options));
    if (!cam) return cam;
    const box = map.getContainer();
    const lat = map.getCenter().lat;
    const pitch = pitchAt(cam.zoom, box.clientWidth, box.clientHeight, lat);
    cam.zoom += Math.log2(1 - Math.sin((pitch * Math.PI) / 180) / 3);
    return cam;
  }
  // Lean over during a flight of `ms` milliseconds and straighten up at its end.
  const swoop = (map, ms) => swoops.set(map.getContainer(), { t0: performance.now(), ms });

  function attach(map) {
    const watch = () => {
      ["cover", "cover-far"].forEach((id) => {
        const s = map.getSource(id);
        if (s) s.hasTile = (tile) => hasCover(tile.canonical);
      });
    };
    map.on("styledata", watch);
    loadCoverList().then(watch);
  }

  /* ---------- The drawn maps ---------- */

  /* The sea under an SVG map, as markup to put before its shapes. view = the
     viewBox [x, y, w, h]; land = every outline in one path; abroad = land next
     to the map that isn't part of it (js/data/map-neighbours.js);
     box = a frame round areas that are moved from where they really are. */
  Dash.mapSea = ([x, y, w, h], land, abroad, box) =>
    '<rect class="map-sea" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/>' +
    (abroad ? '<path class="map-shore" d="' + abroad + '"/>' : "") +
    (abroad ? '<path class="map-abroad" d="' + abroad + '"/>' : "") +
    (box ? '<path class="map-inset" d="' + box + '"/>' : "") +
    '<path class="map-shore" d="' + land + '"/>' +
    '<path class="map-shade" transform="translate(1.1 1.5)" d="' + land + '"/>';

  Dash.tiltMap = { TILES, GLYPHS, ATTRIBUTION, sources, baseLayers, light, camera, frame, swoop, attach };
})();
