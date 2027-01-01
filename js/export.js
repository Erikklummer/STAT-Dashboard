/*
 * export.js — the download button in the top right corner of a chart page,
 * and the download editor it opens.
 *
 * The editor shows a live preview of the picture and lets you change it
 * before you download it. The chart on the page is never changed.
 *
 *        Bold title
 *        Grey subtitle
 *        (key, when the chart has no names on it)
 *        the chart
 *        Chart by @Statisticus_eng
 *        Source: where the numbers come from
 *        Note: anything worth knowing (if there is something)
 *
 * In the editor: the shape (16:9 by default, square, portrait…), the size in
 * pixels, PNG / JPEG / WebP, every piece of text (click it in the preview to
 * change, move or remove it; add your own), colours (background, text, each
 * line), text size, line thickness and gridlines. Undo, redo and "Reset" go
 * back step by step or all the way. The shape, size, format and style you
 * download with are remembered for next time (in this browser only).
 *
 * The picture is laid out again for each shape (not stretched or cropped):
 * the text wraps to the new width, the key gets more rows, and the chart is
 * drawn again to fill the space that is left.
 *
 * What each page saves is in PAGES below. A page with several charts (the
 * Singularity and Work time tabs) gets a small menu to pick one. The Spain
 * slide show and the Singularity overview have no button.
 */
window.Dash = window.Dash || {};

(function () {
  const $ = (id) => document.getElementById(id);
  // The creator line under every chart (Erik, Dec 2026: always this handle).
  const CREATOR = "Chart by @Statisticus_eng";
  // Layout: every picture is laid out on a page whose short side is 720
  // units (1280 × 720 for 16:9), then drawn at the size you pick: 1080 pixels
  // on the short side is 1.5 times. The chart's own 12px text then reads well.
  const UNIT = 720;
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Topics without a button: a slide show.
  const NO_BUTTON = new Set(["spain", "denmark-all"]);

  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const visible = (el) => Boolean(el && !el.closest("[hidden]") && el.getClientRects().length);

  // Drops the sentences that only make sense on the page ("Hover the chart…",
  // "Click a country…", "Press Play…"), since a picture can't be clicked.
  function forPicture(sentences) {
    return (sentences || "")
      .split(/(?<=[.!?])\s+/)
      .filter((s) => !/\b(hover|point at|click|tap|press play|turn the button|pick a|scroll)\b/i.test(s))
      .join(" ")
      .trim();
  }

  // A file name from the title: "GDP over time" -> "statisticus-gdp-over-time.png".
  function fileName(title) {
    const slug = title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70);
    return "statisticus-" + (slug || "chart") + ".png";
  }

  // ---------- The key above the chart, read from the page ----------

  // Reads a key like the ones above the Singularity and bell-curve charts:
  // a little SVG line or box, then a name.
  function legendFrom(box) {
    if (!visible(box)) return [];
    return Array.from(box.children)
      .map((item) => {
        const label = text(item);
        const line = item.querySelector("line");
        const rect = item.querySelector("rect");
        const circle = item.querySelector("circle");
        const swatch = item.querySelector(".swatch, .wt-swatch");
        if (swatch) return { label, kind: "box", color: getComputedStyle(swatch).backgroundColor };
        if (line) {
          const cs = getComputedStyle(line);
          return { label, kind: "line", color: cs.stroke, dash: cs.strokeDasharray !== "none" };
        }
        if (rect) return { label, kind: "box", color: getComputedStyle(rect).fill };
        if (circle) {
          const cs = getComputedStyle(circle);
          const ring = cs.fill === "none" || circle.getAttribute("fill") === "none";
          return { label, kind: ring ? "ring" : "dot", color: ring ? cs.stroke : cs.fill };
        }
        return null;
      })
      .filter((it) => it && it.label);
  }

  // ---------- What each page saves ----------

  // A Singularity or bell-curve card: its title, subtitle, key and chart.
  function cardItem(card, extra) {
    const chart = card.querySelector("canvas, svg[role='img']");
    if (!chart || !visible(chart)) return null;
    const title = text(card.querySelector("h2"));
    return {
      label: title,
      build: () =>
        Object.assign(
          {
            title,
            subtitle: forPicture(text(card.querySelector(".card-sub"))),
            legend: legendFrom(card.querySelector(".chart-legend")),
            parts: [{ el: chart }],
            background: getComputedStyle(card).backgroundColor,
          },
          extra ? extra(card) : {},
        ),
    };
  }

  const PAGES = {
    // GDP and other chart topics: the chart on the page (js/app.js).
    charts: () => [{ label: "Chart", build: () => Dash.chartExportSpec() }],

    // The fertility decline map.
    map: () => [
      {
        label: "Map",
        build: () => {
          const latest = !Number.isFinite(Number(Dash.fertilityMap.year));
          return {
            title: text($("map-title")),
            subtitle: forPicture(text($("map-sub"))),
            legend: Array.from($("map-legend").children)
              .filter(visible)
              .map((li) => ({
                kind: "box",
                color: getComputedStyle(li.querySelector(".map-key")).backgroundColor,
                label: text(li.querySelector(".map-legend-label")),
              })),
            // js/fertility-blocks.js draws the map again in the picture's own shape.
            parts: [{ el: $("map-blocks"), picture: Dash.fertilityMap.picture }],
            source:
              "UN World Population Prospects 2024 (via Our World in Data)" +
              (latest ? "; newest figures from each country's statistics office, mostly collected by @BirthGauge" : "") +
              "; land from Natural Earth, Terrain Tiles on AWS and ESA WorldCover 2021",
            notes: latest
              ? ["The newest national figures (2024 to 2026) are not measured in exactly the same way as the UN's estimates; 2026 covers only the first months of the year."]
              : [],
            background: getComputedStyle(document.querySelector(".map-card")).backgroundColor,
          };
        },
      },
    ],

    // Fertility from a standardised reference point (js/milestones.js).
    milestones: () => [
      {
        label: "Chart",
        build: () => {
          const info = Dash.milestones.exportInfo();
          return {
            title: text($("ms-chart-title")),
            subtitle: forPicture(text($("ms-chart-sub"))),
            legend: [],
            parts: [{ el: $("ms-canvas") }],
            source: info.source,
            notes: info.notes,
            background: getComputedStyle(document.querySelector(".ms-chart")).backgroundColor,
          };
        },
      },
    ],

    // The immigration flow map (js/immigration.js).
    immigration: () => [
      {
        label: "Map",
        build: () => {
          const key = $("im-key");
          const legend = Array.from(key.querySelectorAll("li")).map((li) => {
            const line = li.querySelector("line");
            return {
              kind: "line",
              color: getComputedStyle(line).stroke,
              width: parseFloat(getComputedStyle(line).strokeWidth) || 2,
              label: text(li),
            };
          });
          if (legend.length) legend.unshift({ kind: "text", label: "Line thickness:" });
          return {
            title: text($("im-map-title")),
            subtitle: forPicture(text($("im-map-sub"))),
            legend,
            parts: [{ el: $("im-map") }],
            // "Net immigration: Eurostat, …" (the long explanations are in the note).
            source: Array.from($("im-src").querySelectorAll("li"))
              .map((li) => {
                const link = li.querySelector("a");
                return link ? text(li.querySelector("b")) + ": " + text(link) : text(li).replace(/\s*\.$/, "");
              })
              .join("; "),
            notes: [forPicture(text($("im-map-note")))].filter(Boolean),
            background: getComputedStyle(document.querySelector(".im-map-card")).backgroundColor,
          };
        },
      },
    ],

    // Height and grip strength bell curves (js/normal.js).
    normal: () =>
      Array.from(document.querySelectorAll("#custom-view [data-view='normal'] .nd-chart"))
        .map((card) =>
          cardItem(card, (c) => {
            // The sources of the countries on the chart: "Denmark: SIF (…)".
            const shown = new Set(legendFrom(c.querySelector(".chart-legend")).map((it) => it.label));
            return {
              source: Array.from(c.closest("[data-view='normal']").querySelectorAll(".nd-sources li"))
                .filter(visible)
                .map((li) => {
                  const who = text(li.querySelector("b")).replace(/:$/, "");
                  const link = text(li.querySelector("a"));
                  if (who === "Source") return link;
                  return shown.has(who) ? who + ": " + link : null;
                })
                .filter(Boolean)
                .join("; "),
            };
          }),
        )
        .filter(Boolean),

    // The Singularity tabs: one item per chart card.
    singularity: () =>
      Array.from(document.querySelectorAll("#custom-view [data-view='singularity'] .sg-card"))
        .map((card) => cardItem(card, sgSource))
        .filter(Boolean),

    // The Work time tabs (js/worktime.js): the same cards as Singularity's.
    // The chart over time has no legend under its title: its picked items
    // (the pressed buttons) become the legend. The rows of bars are HTML, so
    // js/worktime.js draws them on a canvas for the picture.
    worktime: () =>
      Array.from(document.querySelectorAll("#custom-view [data-view='worktime'] .sg-card"))
        .map((card) =>
          card.querySelector(".wt-rows") ? worktimeRowsItem(card) : cardItem(card, (c) => {
            const picks = Array.from(c.querySelectorAll(".wt-pick[aria-pressed='true']"));
            const extra = sgSource(c);
            if (picks.length) extra.legend = picks.map((b) => ({ label: text(b), kind: "line", color: getComputedStyle(b).getPropertyValue("--pick").trim() }));
            return extra;
          }),
        )
        .filter(Boolean),
  };

  // Baumol's cost disease tabs (js/baumol.js): the same cards again. On the
  // chart over time the picked goods and services (the pressed buttons) and
  // the dashed "All prices" / "Hourly pay" lines make the legend.
  // The "Price changes" chart (.bm-named) writes each line's name at its end,
  // so its key is only the colour groups and dashed lines under its title.
  PAGES.baumol = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='baumol'] .sg-card"))
      .map((card) =>
        cardItem(card, (c) => {
          const extra = sgSource(c);
          const picks = Array.from(c.querySelectorAll(".wt-pick[aria-pressed='true']"));
          if (c.classList.contains("bm-named")) extra.legend = legendFrom(c.querySelector(".chart-legend"));
          else if (picks.length)
            extra.legend = picks
              .map((b) => ({ label: text(b), kind: "line", color: getComputedStyle(b).getPropertyValue("--pick").trim() }))
              .concat(legendFrom(c.querySelector(".chart-legend")));
          return extra;
        }),
      )
      .filter(Boolean);

  // Oil and Africa tabs (js/oil.js): the same cards. On the chart over time
  // the picked countries and groups (the pressed buttons) and the oil price
  // area make the legend.
  PAGES.oil = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='oil'] .sg-card"))
      .map((card) =>
        cardItem(card, (c) => {
          const extra = sgSource(c);
          const picks = Array.from(c.querySelectorAll(".wt-pick[aria-pressed='true']"));
          if (picks.length)
            extra.legend = picks
              .map((b) => ({ label: text(b), kind: "line", color: getComputedStyle(b).getPropertyValue("--pick").trim() }))
              .concat(legendFrom(c.querySelector(".chart-legend")));
          return extra;
        }),
      )
      .filter(Boolean);

  // BLS tabs (js/bls.js): one card per tab. The lines switched on (the
  // pressed buttons) and the chart's key make the legend.
  PAGES.bls = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='bls'] .sg-card"))
      .map((card) =>
        cardItem(card, (c) => {
          const extra = sgSource(c);
          const picks = Array.from(c.querySelectorAll(".wt-pick[aria-pressed='true']"));
          if (picks.length)
            extra.legend = picks
              .map((b) => ({ label: text(b), kind: "line", color: getComputedStyle(b).getPropertyValue("--pick").trim() }))
              .concat(legendFrom(c.querySelector(".chart-legend")));
          return extra;
        }),
      )
      .filter(Boolean);

  // Tinder Inequality tabs (js/tinder.js): one card per tab; the chart's key
  // makes the legend.
  PAGES.tinder = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='tinder'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // Subcontinent immigration (js/subcontinent.js): one item per chart card.
  PAGES.subcontinent = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='subcontinent'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // US Healthcare tabs (js/us-health.js): one item per chart card.
  PAGES["us-health"] = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='us-health'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // Artillery shell production tabs (js/shells.js): one item per chart card.
  PAGES.shells = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='shells'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // The new economy (js/new-economy.js): one item per chart card.
  PAGES["new-economy"] = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='new-economy'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // France's early fertility decline (js/france-fertility.js): one item per chart card.
  PAGES["france-fertility"] = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='france-fertility'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // Demographics tabs (js/demographics.js): one item per chart card.
  PAGES.demographics = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='demographics'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // International Housing (js/intl-housing.js): one item per chart card.
  PAGES["intl-housing"] = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='intl-housing'] .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);

  // Denmark maps (js/denmark-maps.js): the map on show (the gallery has no button).
  PAGES.denmark = () => [Dash.denmarkMaps.exportItem()].filter(Boolean);

  // Housing appreciation (js/housing-appreciation.js): one item per chart card.
  PAGES["housing-appreciation"] = () =>
    Array.from(document.querySelectorAll("#custom-view [data-view='housing-appreciation'] .sg-card"))
      .map((card) =>
        cardItem(card, (c) => {
          const extra = sgSource(c);
          // The 3D landscape draws itself again in the picture's own shape (js/housing-surface.js).
          const surface = c.id === "ha-card-surface" && Dash.housingAppreciation.surface();
          if (surface) Object.assign(extra, { parts: [{ el: c.querySelector("canvas"), picture: surface.picture }], legend: surface.legend() });
          return extra;
        }),
      )
      .filter(Boolean);

  // Housing tabs (js/housing.js): on the Map tab the map as it is on
  // screen (js/housing-blocks.js draws it again in the picture's shape); on the other tabs
  // the cards with a chart, like Singularity's.
  PAGES.housing = () => {
    const items = Dash.housing && Dash.housing.exportItems();
    if (items) return items;
    return Array.from(document.querySelectorAll("#custom-view [data-view='housing'] .hs-tab:not([hidden]) .sg-card"))
      .map((card) => cardItem(card, sgSource))
      .filter(Boolean);
  };

  // Housing > Immigration location (js/housing-immigration.js): the map as it is on
  // screen, and one item per graph.
  PAGES["housing-immigration"] = () =>
    [Dash.housingImmigration.exportItem()]
      .concat(Array.from(document.querySelectorAll("#custom-view [data-view='housing-immigration'] .sg-card:not(.hs-map-card)")).map((card) => cardItem(card, sgSource)))
      .filter(Boolean);

  // Videos (js/videos.js): the frame on screen (the year the video is at),
  // without the video's own title and footer.
  PAGES.videos = () => {
    const card = document.querySelector("#custom-view [data-view='videos'] .vd-card");
    if (!card || !visible(card)) return [];
    return [
      {
        label: "This frame",
        build: () => {
          const year = Math.floor(Dash.videos.year());
          return {
            title: Dash.videos.title() + ", " + year,
            subtitle: "Each country's share of Europe's population in " + year + ", in today's borders",
            legend: [],
            parts: [{ picture: (box, scale) => Dash.videos.picture(box, scale) }],
            source: "Our World in Data (HYDE 3.3, Gapminder v7, UN World Population Prospects 2024)",
            notes: ["Today's borders; Europe includes all of Russia, not Turkey. UK adjusted to today's borders for 1800–1925 with Irish census counts."],
            background: getComputedStyle(card).backgroundColor,
          };
        },
      },
    ];
  };

  // The Work time item rows: HTML bars, drawn on a canvas by js/worktime.js.
  function worktimeRowsItem(card) {
    const list = card.querySelector(".wt-rows");
    if (!visible(list)) return null;
    return {
      label: text(card.querySelector("h2")),
      build: () => {
        const extra = sgSource(card);
        const missing = text(card.querySelector(".wt-note"));
        if (missing) extra.notes.unshift(missing);
        return Object.assign(
          {
            title: text(card.querySelector("h2")),
            subtitle: forPicture(text(card.querySelector(".card-sub"))),
            legend: legendFrom(card.querySelector(".chart-legend")),
            parts: [{ el: list, picture: (box, scale) => Dash.worktime.comparePicture(box, scale) }],
            background: getComputedStyle(card).backgroundColor,
          },
          extra,
        );
      },
    };
  }

  // Source and notes from a Singularity-style card's footer line.
  function sgSource(c) {
    const foot = c.querySelector(".sg-source > span:last-child");
    const badge = text(c.querySelector(".sg-badge"));
    // "Source: X. Period: Y. More." -> source "X", notes "Period: Y. More."
    const all = text(foot);
    const m = all.match(/^Source:\s*(.*?)\.\s*(Period:.*)$/);
    const notes = [m ? m[2] : ""];
    if (badge && badge !== "Exact numbers") notes.push("Numbers " + badge.toLowerCase() + ".");
    return { source: m ? m[1] : all.replace(/^Source:\s*/, ""), notes: notes.filter(Boolean) };
  }

  function pageOf(topic) {
    if (!topic || NO_BUTTON.has(topic.id) || topic.view === "spain") return null;
    if (!topic.view) return "charts";
    return PAGES[topic.view] ? topic.view : null;
  }

  // ---------- Colours ----------

  // Any CSS colour -> [r, g, b, alpha], read by painting it on a 1×1 canvas.
  const CTX = CanvasRenderingContext2D.prototype;
  const FILL = Object.getOwnPropertyDescriptor(CTX, "fillStyle");
  const STROKE = Object.getOwnPropertyDescriptor(CTX, "strokeStyle");
  const STOP = CanvasGradient.prototype.addColorStop;
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgbaCache = new Map();
  function rgba(color) {
    if (typeof color !== "string" || !color.trim()) return null;
    if (rgbaCache.has(color)) return rgbaCache.get(color);
    let out = null;
    const m = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      const a = m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      out = [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3]), a];
    } else if (color.trim() === "transparent") {
      out = [0, 0, 0, 0];
    } else {
      // The real setter, so a colour change running at the time can't loop back here.
      probe.clearRect(0, 0, 1, 1);
      FILL.set.call(probe, "#000");
      FILL.set.call(probe, color);
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      out = d[3] ? [d[0], d[1], d[2], d[3] / 255] : [0, 0, 0, 0];
    }
    if (rgbaCache.size > 2000) rgbaCache.clear();
    rgbaCache.set(color, out);
    return out;
  }
  const keyOf = (c) => c[0] + "," + c[1] + "," + c[2];
  const cssOf = (c) => "rgba(" + c[0] + ", " + c[1] + ", " + c[2] + ", " + Math.round(c[3] * 1000) / 1000 + ")";
  const hexOf = (color) => {
    const c = rgba(color) || [0, 0, 0, 1];
    return "#" + c.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const withAlpha = (color, a) => {
    const c = rgba(color);
    return c ? cssOf([c[0], c[1], c[2], c[3] * a]) : color;
  };

  // A colour swap: "this colour (in any see-through amount) becomes that one".
  function remapValue(map, v) {
    if (!map || !map.size || typeof v !== "string") return v;
    const c = rgba(v);
    if (!c) return v;
    const to = map.get(keyOf(c));
    return to ? cssOf([to[0], to[1], to[2], c[3] * to[3]]) : v;
  }

  // Runs fn while every colour a canvas paints with goes through the swap.
  // Charts are drawn in one go, so the page never shows the swapped colours.
  function withRemap(map, fn) {
    if (!map || !map.size) return fn();
    const wrap = (d) => ({
      configurable: true,
      enumerable: d.enumerable,
      get: d.get,
      set(v) {
        d.set.call(this, remapValue(map, v));
      },
    });
    Object.defineProperty(CTX, "fillStyle", wrap(FILL));
    Object.defineProperty(CTX, "strokeStyle", wrap(STROKE));
    CanvasGradient.prototype.addColorStop = function (offset, color) {
      return STOP.call(this, offset, remapValue(map, color));
    };
    try {
      return fn();
    } finally {
      Object.defineProperty(CTX, "fillStyle", FILL);
      Object.defineProperty(CTX, "strokeStyle", STROKE);
      CanvasGradient.prototype.addColorStop = STOP;
    }
  }

  // The swaps the editor's colour settings make inside the chart.
  function buildRemap(edit) {
    const map = new Map();
    const set = (from, to, alpha) => {
      const f = rgba(from);
      const t = rgba(to);
      if (f && t && f[3] > 0) map.set(keyOf(f), [t[0], t[1], t[2], t[3] * (alpha == null ? 1 : alpha)]);
    };
    const paper = ["--plot", "--surface", "--panel", "--bg"];
    if (edit.transparent) paper.forEach((n) => set(token(n), "rgba(0,0,0,0)"));
    else if (edit.bg) paper.forEach((n) => set(token(n), edit.bg));
    if (!edit.grid) ["--grid", "--rule"].forEach((n) => set(token(n), "rgba(0,0,0,0)"));
    else if (edit.gridColor) ["--grid", "--rule", "--border"].forEach((n) => set(token(n), edit.gridColor));
    if (edit.chartText) {
      set(token("--text"), edit.chartText);
      ["--text-secondary", "--muted"].forEach((n) => set(token(n), edit.chartText, 0.72));
    }
    // Each line's own colour last, so it wins.
    Object.entries(edit.series).forEach(([key, s]) => {
      const t = s.color && rgba(s.color);
      if (t) map.set(key, [t[0], t[1], t[2], 1]);
    });
    return map;
  }

  // ---------- Turning a chart on the page into a picture ----------

  // Waits (up to a second and a half) for a chart that is still gliding.
  function settled(chart) {
    return new Promise((resolve) => {
      const start = performance.now();
      const check = () => {
        const busy = Chart.animator && Chart.animator.running(chart);
        if (!busy || performance.now() - start > 1500) resolve();
        else requestAnimationFrame(check);
      };
      check();
    });
  }

  /*
   * A Chart.js chart, drawn again to fill `box` (in layout units) at `o.scale`
   * pixels per unit, then put back exactly as it was. o.zoom makes its text
   * bigger (it's drawn smaller, with more pixels); o.lineScale thickens the
   * lines; o.remap swaps colours; o.renames renames lines; o.labels false
   * hides the names at the line ends. All of it happens before the screen
   * repaints, so nothing on the page flickers or changes.
   */
  async function chartPicture(canvas, box, o) {
    const chart = Chart.getChart(canvas);
    if (!chart) return { image: canvas, w: box.w, h: box.h };
    await settled(chart);
    const before = { w: canvas.clientWidth, h: canvas.clientHeight };
    const zoom = o.zoom || 1;
    const undo = [];
    const set = (obj, key, value) => {
      undo.push([obj, key, obj[key], Object.prototype.hasOwnProperty.call(obj, key)]);
      obj[key] = value;
    };
    const highlight = chart.$highlight;
    try {
      chart.setActiveElements([]);
      if (chart.tooltip) chart.tooltip.setActiveElements([], { x: 0, y: 0 });
      chart.$highlight = null;
      chart.data.datasets.forEach((ds) => {
        const widen = (o.lineScale || 1) / zoom;
        if (typeof ds.borderWidth === "number" && ds.borderWidth > 0 && widen !== 1) set(ds, "borderWidth", ds.borderWidth * widen);
        if (o.renames && typeof ds.label === "string" && o.renames.has(ds.label)) {
          const name = o.renames.get(ds.label);
          if (ds._label === ds.label) set(ds, "_label", name);
          set(ds, "label", name);
        }
      });
      const plugins = (chart.config.options && chart.config.options.plugins) || {};
      if (o.labels === false && plugins.endLabels && plugins.endLabels.enabled) set(plugins.endLabels, "enabled", false);
      chart.platform.getDevicePixelRatio = () => o.scale * zoom;
      return withRemap(o.remap, () => {
        chart.resize(Math.max(40, Math.round(box.w / zoom)), Math.max(40, Math.round(box.h / zoom)));
        chart.update("none");
        const copy = document.createElement("canvas");
        copy.width = canvas.width;
        copy.height = canvas.height;
        copy.getContext("2d").drawImage(canvas, 0, 0);
        return { image: copy, w: box.w, h: box.h };
      });
    } finally {
      undo.reverse().forEach(([obj, key, value, own]) => (own ? (obj[key] = value) : delete obj[key]));
      delete chart.platform.getDevicePixelRatio;
      chart.$highlight = highlight;
      // Back to the size it had on the page (asking its box could get the
      // box's stretched size while the bigger chart was in it).
      chart.resize(before.w, before.h);
      chart.update("none");
      if (o.restore) o.restore(); // the full screen graph puts its own size back
    }
  }

  // The styles an SVG needs to look the same outside the page (its colours
  // come from the page's CSS, which a picture of it doesn't have).
  const SVG_STYLES = [
    "display", "visibility", "opacity", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width",
    "stroke-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin",
    "paint-order", "vector-effect", "font-family", "font-size", "font-weight", "font-style",
    "text-anchor", "dominant-baseline", "letter-spacing", "mix-blend-mode", "filter", "stop-color", "stop-opacity",
  ];
  const SVG_COLOURS = new Set(["fill", "stroke", "stop-color"]);

  // An SVG (the maps, the bell curves): copied with its styles, keeping its
  // shape, as big as fits in `box`. Colours, line thickness and text size
  // follow the editor too.
  async function svgPicture(svg, box, o) {
    const rect = svg.getBoundingClientRect();
    const fit = Math.min(box.w / rect.width, box.h / rect.height);
    const size = { w: rect.width * fit, h: rect.height * fit };
    const clone = svg.cloneNode(true);
    const from = [svg, ...svg.querySelectorAll("*")];
    const to = [clone, ...clone.querySelectorAll("*")];
    const gone = [];
    from.forEach((el, i) => {
      const cs = getComputedStyle(el);
      if (i > 0 && cs.display === "none") return gone.push(to[i]);
      SVG_STYLES.forEach((p) => {
        let v = cs.getPropertyValue(p);
        if (!v || (p === "filter" && v.startsWith("url"))) return;
        if (SVG_COLOURS.has(p)) v = remapValue(o.remap, v);
        // Lines (a stroke and no fill) get the editor's line thickness.
        if (p === "stroke-width" && o.lineScale !== 1 && cs.fill === "none" && cs.stroke !== "none") v = parseFloat(v) * o.lineScale + "px";
        if (p === "font-size" && o.zoom !== 1) v = parseFloat(v) * o.zoom + "px";
        to[i].style.setProperty(p, v);
      });
      to[i].removeAttribute("class");
    });
    gone.forEach((el) => el.remove());
    if (o.renames) clone.querySelectorAll("text").forEach((t) => o.renames.has(t.textContent) && (t.textContent = o.renames.get(t.textContent)));
    clone.setAttribute("xmlns", SVG_NS);
    if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", "0 0 " + rect.width + " " + rect.height);
    clone.setAttribute("width", Math.max(1, Math.round(size.w * o.scale)));
    clone.setAttribute("height", Math.max(1, Math.round(size.h * o.scale)));
    clone.style.removeProperty("display");
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { image: img, w: size.w, h: size.h };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function partPicture(part, box, o) {
    if (part.picture) return withRemap(o.remap, () => part.picture(box, o.scale));
    return part.el instanceof HTMLCanvasElement ? chartPicture(part.el, box, part.restore ? Object.assign({}, o, { restore: part.restore }) : o) : svgPicture(part.el, box, o);
  }

  // The lines (or colours) in the chart that can get a colour of their own:
  // one row per colour, named after what uses it.
  function seriesOf(spec) {
    const groups = new Map();
    const paper = new Set(["--plot", "--surface", "--panel", "--bg"].map((n) => rgba(token(n))).filter(Boolean).map(keyOf));
    const add = (color, label) => {
      const c = rgba(color);
      if (!c || c[3] < 0.15 || paper.has(keyOf(c))) return;
      const key = keyOf(c);
      if (!groups.has(key)) groups.set(key, { key, color: cssOf([c[0], c[1], c[2], 1]), labels: [] });
      const g = groups.get(key);
      if (label && !g.labels.includes(label)) g.labels.push(label);
    };
    spec.parts.forEach((p) => {
      const chart = p.el instanceof HTMLCanvasElement ? Chart.getChart(p.el) : null;
      if (!chart) return;
      chart.data.datasets.forEach((ds, i) => {
        if (ds.$noLabel || !ds.label || !chart.isDatasetVisible(i)) return;
        const colours = [ds.borderColor, ds.backgroundColor].filter((c) => typeof c === "string");
        const line = chart.config.type === "line" || ds.type === "line";
        const pick = colours.find((c) => {
          const v = rgba(c);
          return v && v[3] >= 0.15 && !paper.has(keyOf(v));
        });
        if (pick) add(line ? pick : colours.find((c) => c === ds.backgroundColor) || pick, ds.label);
      });
    });
    (spec.legend || []).forEach((it) => it.color && add(it.color, it.label));
    return Array.from(groups.values()).map((g) => {
      const n = g.labels.length;
      const name = n === 0 ? "Colour" : n <= 2 ? g.labels.join(", ") : g.labels[0] + " and " + (n - 1) + " more";
      return Object.assign(g, { name, single: n === 1 ? g.labels[0] : null });
    });
  }

  // ---------- Laying out the picture ----------

  // The shapes on offer: [width, height] for a short side of 720 units.
  const RATIOS = [
    { key: "16:9", label: "16:9", hint: "Widescreen, X / Twitter, YouTube", w: 16, h: 9 },
    { key: "4:3", label: "4:3", hint: "Slides, classic", w: 4, h: 3 },
    { key: "1:1", label: "1:1", hint: "Square, Instagram, LinkedIn", w: 1, h: 1 },
    { key: "4:5", label: "4:5", hint: "Portrait, Instagram feed", w: 4, h: 5 },
    { key: "3:4", label: "3:4", hint: "Portrait", w: 3, h: 4 },
    { key: "9:16", label: "9:16", hint: "Stories, Reels, TikTok", w: 9, h: 16 },
    { key: "1.91:1", label: "1.91:1", hint: "Link previews", w: 1.91, h: 1 },
  ];
  const SIZES = [
    { short: 720, label: "Small" },
    { short: 1080, label: "Full HD" },
    { short: 1440, label: "2K" },
    { short: 2160, label: "4K" },
  ];
  const FORMATS = [
    { key: "png", label: "PNG", type: "image/png", hint: "Sharp lines and text" },
    { key: "jpeg", label: "JPEG", type: "image/jpeg", hint: "Smaller file" },
    { key: "webp", label: "WebP", type: "image/webp", hint: "Smallest file" },
  ];
  const ratioOf = (key) => RATIOS.find((r) => r.key === key) || RATIOS[0];

  // The page in layout units: the short side is UNIT.
  function pageSize(ratioKey) {
    const r = ratioOf(ratioKey);
    return r.w >= r.h ? { W: Math.round((UNIT * r.w) / r.h), H: UNIT } : { W: UNIT, H: Math.round((UNIT * r.h) / r.w) };
  }
  // Pixel size of the download.
  function pixelsOf(edit) {
    const { W, H } = pageSize(edit.ratio);
    const s = edit.size / UNIT;
    return { w: Math.round(W * s), h: Math.round(H * s) };
  }

  // Splits text into lines that fit `width`.
  function wrap(ctx, words, width) {
    const lines = [];
    String(words || "")
      .split(/\n/)
      .forEach((para) => {
        let line = "";
        para.split(/\s+/).filter(Boolean).forEach((word) => {
          const next = line ? line + " " + word : word;
          if (line && ctx.measureText(next).width > width) {
            lines.push(line);
            line = word;
          } else line = next;
        });
        if (line) lines.push(line);
      });
    return lines;
  }

  function legendRows(ctx, items, width, font) {
    ctx.font = font;
    const rows = [[]];
    let x = 0;
    items.forEach((it) => {
      const keyW = it.kind === "text" ? 0 : it.kind === "line" ? 26 : 14;
      const w = keyW + (keyW ? 8 : 0) + ctx.measureText(it.label).width;
      if (x && x + 22 + w > width) {
        rows.push([]);
        x = 0;
      }
      rows[rows.length - 1].push(Object.assign({ w, keyW }, it));
      x += (x ? 22 : 0) + w;
    });
    return rows.filter((r) => r.length);
  }

  function drawKey(ctx, it, x, y) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = it.color;
    if (it.kind === "line") {
      ctx.lineWidth = Math.min(it.width || 3, 12);
      ctx.lineCap = it.width ? "butt" : "round";
      if (it.dash) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + 25, y);
      ctx.stroke();
    } else if (it.kind === "box") {
      ctx.fillRect(x, y - 6, 14, 12);
    } else if (it.kind === "dot" || it.kind === "ring") {
      ctx.beginPath();
      ctx.arc(x + 7, y, 5, 0, Math.PI * 2);
      if (it.kind === "dot") ctx.fill();
      else {
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // The editor's settings. STYLE_KEYS are remembered for next time.
  const DEFAULTS = {
    ratio: "16:9",
    size: 1080,
    format: "png",
    quality: 0.92,
    align: "center",
    fontScale: 1,
    chartScale: 1,
    lineScale: 1,
    grid: true,
    labels: true,
    bg: null,
    text: null,
    chartText: null,
    gridColor: null,
    transparent: false,
    blocks: {}, // per text block: { text, hidden, dx, dy, scale } (dx, dy: share of the width / height)
    custom: [], // your own text boxes: { id, text, x, y, scale } (x, y: centre, share of width / height)
    series: {}, // per colour key: { color, name }
  };
  const STYLE_KEYS = ["ratio", "size", "format", "quality", "align", "fontScale", "chartScale", "lineScale", "grid", "labels", "bg", "text", "chartText", "gridColor", "transparent"];
  const STORE = "stat-export-style";
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function remembered() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
      const out = {};
      STYLE_KEYS.forEach((k) => k in saved && (out[k] = saved[k]));
      if (!RATIOS.some((r) => r.key === out.ratio)) delete out.ratio;
      if (!SIZES.some((s) => s.short === out.size)) delete out.size;
      if (!FORMATS.some((f) => f.key === out.format)) delete out.format;
      return out;
    } catch (e) {
      return {};
    }
  }
  function remember(edit) {
    try {
      const out = {};
      STYLE_KEYS.forEach((k) => (out[k] = edit[k]));
      localStorage.setItem(STORE, JSON.stringify(out));
    } catch (e) {
      /* private mode: nothing is remembered */
    }
  }

  // The text blocks of a picture, in reading order, from the chart's spec.
  function baseTexts(spec) {
    const notes = (spec.notes || []).filter(Boolean);
    const out = [
      { id: "title", name: "Title", text: spec.title || "" },
      { id: "subtitle", name: "Subtitle", text: forPicture(spec.subtitle) },
      { id: "legend", name: "Key", text: null },
    ];
    spec.parts.forEach((p, i) => p.label && out.push({ id: "part" + i, name: "Chart label " + (i + 1), text: p.label }));
    out.push(
      { id: "creator", name: "Chart by", text: CREATOR },
      { id: "source", name: "Source", text: spec.source ? "Source: " + spec.source.replace(/\.$/, "") : "" },
      { id: "note", name: "Note", text: notes.length ? "Note: " + notes.join(" ") : "" },
    );
    return out.filter((b) => b.id === "legend" ? (spec.legend || []).length : b.text);
  }

  // Text sizes and line heights in layout units (short side = 720), as
  // [font size, line height]. Erik's blueprint (2026-12-07): the subtitle is as
  // small as the source line and "Chart by" a little bigger than it, so the
  // text takes less room and the chart more.
  const TEXT = {
    subtitle: [13.4, 18.2],
    creator: [15.1, 21.3],
    source: [13.5, 19],
    note: [13.5, 19],
  };

  /*
   * Draws the picture. `scale` is pixels per layout unit (small for the
   * preview, edit.size / 720 for the download). Returns the canvas and where
   * each piece of text landed (for clicking and dragging in the preview).
   * `pictureOf(i, box, o)` gives each chart part's picture.
   */
  async function compose(spec, edit, scale, pictureOf) {
    const fonts = getComputedStyle(document.documentElement);
    const bodyFont = fonts.getPropertyValue("--font-body").trim() || getComputedStyle(document.body).fontFamily;
    await Promise.all(["700 30px", "400 17px", "500 14px", "600 14px", "400 14px"].map((f) => document.fonts.load(f + " " + bodyFont).catch(() => null)));
    const { W, H } = pageSize(edit.ratio);
    const PAD = Math.round(Math.min(W, H) * 0.055);
    const inner = W - PAD * 2;
    const remap = buildRemap(edit);
    const renames = new Map();
    seriesOf(spec).forEach((g) => {
      const s = edit.series[g.key];
      if (g.single && s && s.name && s.name !== g.single) renames.set(g.single, s.name);
    });

    const theme = { text: fonts.getPropertyValue("--text").trim(), muted: fonts.getPropertyValue("--text-secondary").trim() || fonts.getPropertyValue("--muted").trim() };
    const color = {
      bg: edit.transparent ? null : edit.bg || (spec.background && spec.background !== "rgba(0, 0, 0, 0)" ? spec.background : fonts.getPropertyValue("--bg").trim()),
      text: edit.text || theme.text,
      muted: edit.text ? withAlpha(edit.text, 0.68) : theme.muted,
    };

    const blocks = baseTexts(spec).map((b) => {
      const own = edit.blocks[b.id] || {};
      return Object.assign({}, b, { text: own.text != null ? own.text : b.text, hidden: Boolean(own.hidden), dx: own.dx || 0, dy: own.dy || 0, scale: own.scale || 1 });
    });
    const shown = (id) => blocks.find((b) => b.id === id && !b.hidden && (b.id === "legend" || b.text.trim()));
    const legendItems = (spec.legend || []).map((it) =>
      Object.assign({}, it, { label: renames.get(it.label) || it.label, color: it.color ? remapValue(remap, it.color) : it.color }),
    );
    const parts = spec.parts.filter((p) => p.picture || (p.el && visible(p.el)));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const align = edit.align === "left" ? "left" : "center";

    // Measure the text; when it leaves the chart too little room (long
    // notes, a narrow shape), make the text a little smaller and measure again.
    let k, F, LH, lines, legend, chartH;
    const minChart = H * (W >= H ? 0.5 : 0.4);
    for (k = edit.fontScale; ; k -= 0.05) {
      const f = (b, size) => size * k * (b ? b.scale : 1);
      F = (id, weight, size) => weight + " " + f(blocks.find((b) => b.id === id), size) + "px " + bodyFont;
      LH = (id, size) => f(blocks.find((b) => b.id === id), size);
      lines = {};
      const measure = (id, weight, size) => {
        const b = shown(id);
        if (!b) return;
        ctx.font = F(id, weight, size);
        lines[id] = wrap(ctx, b.text, inner);
      };
      measure("title", "700", 30);
      measure("subtitle", "400", TEXT.subtitle[0]);
      parts.forEach((p, i) => measure("part" + i, "600", 14));
      ["creator", "source", "note"].forEach((id) => measure(id, "400", TEXT[id][0]));
      legend = shown("legend") ? legendRows(ctx, legendItems, inner, F("legend", "500", 14)) : [];
      const head =
        (lines.title ? lines.title.length * LH("title", 38) : 0) +
        (lines.subtitle ? 4 * k + lines.subtitle.length * LH("subtitle", TEXT.subtitle[1]) : 0) +
        (legend.length ? 10 * k + legend.length * LH("legend", 22) : 0);
      const foot = ["creator", "source", "note"].reduce((s, id) => s + (lines[id] ? lines[id].length * LH(id, TEXT[id][1]) : 0), 0);
      const partLabels = parts.reduce((s, p, i) => s + (lines["part" + i] ? lines["part" + i].length * LH("part" + i, 22) : 0) + 8 * k, 0);
      chartH = H - PAD * 0.8 - head - 16 * k - partLabels - 18 * k - foot - PAD * 0.6;
      if (chartH >= minChart || k <= edit.fontScale * 0.7) break;
    }

    // Each chart part's space. A tall, narrow page doesn't make the chart
    // taller than it is wide (it would look stretched); the spare room goes
    // round it, so the chart sits in the middle between the title and footer.
    const each = Math.max(100, chartH / Math.max(1, parts.length));
    const box = { w: inner, h: W < H ? Math.min(each, inner * 1.05) : each };
    const spare = Math.max(0, chartH - box.h * parts.length);
    const o = { scale, zoom: edit.chartScale, lineScale: edit.lineScale, remap, renames, labels: edit.labels };
    const pictures = [];
    for (let i = 0; i < parts.length; i++) pictures.push(await pictureOf(spec.parts.indexOf(parts[i]), box, o));

    canvas.width = Math.max(1, Math.round(W * scale));
    canvas.height = Math.max(1, Math.round(H * scale));
    ctx.scale(scale, scale);
    if (color.bg) {
      ctx.fillStyle = color.bg;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.textBaseline = "middle";

    const placed = []; // { id, name, x, y, w, h } in layout units, for clicking in the preview
    const shift = (b) => ({ x: (b.dx || 0) * W, y: (b.dy || 0) * H });
    // Draws a block's lines from y; returns the height used.
    const drawLines = (id, weight, size, lh, fill, y) => {
      const b = shown(id);
      if (!b || !lines[id]) return 0;
      const s = shift(b);
      ctx.font = F(id, weight, size);
      ctx.fillStyle = fill;
      ctx.textAlign = align;
      const x = align === "center" ? W / 2 : PAD;
      let widest = 0;
      lines[id].forEach((l, n) => {
        ctx.fillText(l, x + s.x, y + s.y + LH(id, lh) * (n + 0.5));
        widest = Math.max(widest, ctx.measureText(l).width);
      });
      const h = lines[id].length * LH(id, lh);
      placed.push({ id, name: b.name, x: (align === "center" ? W / 2 - widest / 2 : PAD) + s.x, y: y + s.y, w: widest, h });
      return h;
    };

    let y = PAD * 0.8;
    y += drawLines("title", "700", 30, 38, color.text, y);
    if (lines.subtitle) y += 4 * k + drawLines("subtitle", "400", TEXT.subtitle[0], TEXT.subtitle[1], color.muted, y + 4 * k);
    if (legend.length) {
      y += 10 * k;
      const b = shown("legend");
      const s = shift(b);
      const lh = LH("legend", 22);
      ctx.font = F("legend", "500", 14);
      ctx.textAlign = "left";
      let minX = Infinity;
      let maxX = -Infinity;
      legend.forEach((row, r) => {
        const rowW = row.reduce((sum, it) => sum + it.w, 0) + 22 * (row.length - 1);
        let x = (align === "center" ? (W - rowW) / 2 : PAD) + s.x;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x + rowW);
        row.forEach((it) => {
          const cy = y + s.y + lh * (r + 0.5);
          if (it.keyW) drawKey(ctx, it, x, cy);
          ctx.fillStyle = it.kind === "text" ? color.muted : color.text;
          ctx.fillText(it.label, x + it.keyW + (it.keyW ? 8 : 0), cy);
          x += it.w + 22;
        });
      });
      placed.push({ id: "legend", name: b.name, x: minX, y: y + s.y, w: maxX - minX, h: legend.length * lh });
      y += legend.length * lh;
    }
    y += 16 * k + spare / 2;
    const chartAreas = [];
    parts.forEach((p, i) => {
      const id = "part" + spec.parts.indexOf(p);
      if (lines[id]) y += drawLines(id, "600", 14, 22, color.muted, y);
      const pic = pictures[i];
      if (pic && pic.image) {
        const x = PAD + (inner - pic.w) / 2;
        const top = y + Math.max(0, (box.h - pic.h) / 2);
        ctx.drawImage(pic.image, x, top, pic.w, pic.h);
        chartAreas.push({ x, y: top, w: pic.w, h: pic.h });
      }
      y += box.h + 8 * k;
    });

    // The footer sits at the bottom of the picture.
    const footH = ["creator", "source", "note"].reduce((s, id) => s + (lines[id] ? lines[id].length * LH(id, TEXT[id][1]) : 0), 0);
    y = H - PAD * 0.6 - footH;
    ["creator", "source", "note"].forEach((id) => (y += drawLines(id, "400", TEXT[id][0], TEXT[id][1], color.text, y)));

    // Your own text boxes, on top of everything.
    edit.custom.forEach((c) => {
      if (!c.text.trim()) return;
      ctx.font = "600 " + 16 * edit.fontScale * (c.scale || 1) + "px " + bodyFont;
      const lh = 22 * edit.fontScale * (c.scale || 1);
      const ls = wrap(ctx, c.text, inner * 0.8);
      const widest = Math.max(...ls.map((l) => ctx.measureText(l).width));
      const cx = c.x * W;
      const top = c.y * H - (ls.length * lh) / 2;
      ctx.fillStyle = c.color || color.text;
      ctx.textAlign = "center";
      ls.forEach((l, n) => ctx.fillText(l, cx, top + lh * (n + 0.5)));
      placed.push({ id: c.id, name: "Your text", custom: true, x: cx - widest / 2, y: top, w: widest, h: ls.length * lh });
    });

    return { canvas, placed, W, H, chartAreas };
  }

  // ---------- The editor ----------

  let current = null; // the page name, e.g. "charts" or "singularity"
  let lastTopic = null;
  const ed = {
    spec: null, // what the chart puts in the picture (from PAGES)
    edit: null, // the editor's settings
    series: [], // the colours that can be changed
    history: [],
    future: [],
    lastKey: null,
    lastTime: 0,
    selected: null,
    layout: null, // the last preview's placed text
    cache: new Map(), // chart pictures for the preview, so text changes are quick
    drawing: 0,
  };

  const icon = (name) => (Dash.icon ? Dash.icon(name) : "");
  const SVG_ICON = (d) => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  const ICONS = {
    close: SVG_ICON('<path d="M6 6l12 12M18 6 6 18"/>'),
    undo: SVG_ICON('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    redo: SVG_ICON('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
    reset: SVG_ICON('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
    copy: SVG_ICON('<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
    plus: SVG_ICON('<path d="M12 5v14M5 12h14"/>'),
  };

  function buildEditor() {
    if ($("export-editor")) return;
    const d = document.createElement("dialog");
    d.className = "xe";
    d.id = "export-editor";
    d.setAttribute("aria-labelledby", "xe-title");
    d.innerHTML = `
      <div class="xe-shell">
        <header class="xe-head">
          <h2 id="xe-title">Download chart</h2>
          <span class="xe-pixels" id="xe-pixels"></span>
          <button type="button" class="icon-button xe-close" id="xe-close" aria-label="Close the editor">${ICONS.close}</button>
        </header>
        <div class="xe-body">
          <div class="xe-stage" id="xe-stage">
            <div class="xe-frame" id="xe-frame"><canvas id="xe-preview" role="img" aria-label="Preview of the picture"></canvas></div>
            <p class="xe-hint">Click any text in the preview to change, move or remove it. Drag it to move it.</p>
          </div>
          <div class="xe-panel" id="xe-panel">
            <section class="xe-sec xe-selected" id="xe-selected" hidden aria-labelledby="xe-sel-title">
              <h3 id="xe-sel-title">Selected text</h3>
              <textarea id="xe-sel-text" rows="3" aria-labelledby="xe-sel-title"></textarea>
              <div class="xe-row">
                <span class="xe-label">Size</span>
                <div class="segmented xe-seg" role="group" aria-label="Text size">
                  <button type="button" id="xe-sel-smaller" aria-label="Smaller">A−</button>
                  <button type="button" id="xe-sel-bigger" aria-label="Bigger">A+</button>
                </div>
              </div>
              <div class="xe-actions">
                <button type="button" class="button" id="xe-sel-home">Back to its place</button>
                <button type="button" class="button xe-danger" id="xe-sel-remove">Remove</button>
              </div>
            </section>

            <section class="xe-sec" aria-labelledby="xe-shape-title">
              <h3 id="xe-shape-title">Shape</h3>
              <div class="xe-ratios" id="xe-ratios" role="group" aria-labelledby="xe-shape-title"></div>
              <label class="xe-row"><span class="xe-label">Size</span><span class="select-button"><select id="xe-size"></select><span class="chevron-slot"></span></span></label>
            </section>

            <section class="xe-sec" aria-labelledby="xe-format-title">
              <h3 id="xe-format-title">File</h3>
              <div class="segmented xe-seg" id="xe-formats" role="group" aria-labelledby="xe-format-title"></div>
              <label class="xe-row" id="xe-quality-row"><span class="xe-label">Quality</span><input type="range" id="xe-quality" min="0.6" max="1" step="0.02" /><output id="xe-quality-out"></output></label>
              <label class="xe-check" id="xe-transparent-row"><input type="checkbox" id="xe-transparent" /> See-through background</label>
              <label class="xe-row xe-stack"><span class="xe-label">File name</span><input type="text" id="xe-file" spellcheck="false" /></label>
            </section>

            <section class="xe-sec" aria-labelledby="xe-text-title">
              <h3 id="xe-text-title">Text</h3>
              <div class="xe-checks" id="xe-blocks"></div>
              <div class="xe-row"><span class="xe-label">Line up</span><div class="segmented xe-seg" id="xe-align" role="group" aria-label="Line up text"></div></div>
              <label class="xe-row"><span class="xe-label">Text size</span><input type="range" id="xe-font" min="0.7" max="1.6" step="0.05" /><output id="xe-font-out"></output></label>
              <button type="button" class="button xe-add" id="xe-add">${ICONS.plus}<span>Add a text box</span></button>
            </section>

            <section class="xe-sec" aria-labelledby="xe-colour-title">
              <h3 id="xe-colour-title">Colours</h3>
              <div class="xe-presets" id="xe-presets" role="group" aria-label="Colour presets"></div>
              <div class="xe-colours">
                <label class="xe-colour"><input type="color" id="xe-bg" /><span>Background</span><button type="button" class="xe-auto" data-auto="bg">Auto</button></label>
                <label class="xe-colour"><input type="color" id="xe-text" /><span>Title and footer text</span><button type="button" class="xe-auto" data-auto="text">Auto</button></label>
                <label class="xe-colour"><input type="color" id="xe-chart-text" /><span>Chart text</span><button type="button" class="xe-auto" data-auto="chartText">Auto</button></label>
                <label class="xe-colour"><input type="color" id="xe-grid-colour" /><span>Gridlines</span><button type="button" class="xe-auto" data-auto="gridColor">Auto</button></label>
              </div>
              <label class="xe-check"><input type="checkbox" id="xe-grid" /> Show gridlines</label>
            </section>

            <section class="xe-sec" aria-labelledby="xe-chart-title">
              <h3 id="xe-chart-title">Chart</h3>
              <label class="xe-row"><span class="xe-label">Chart text</span><input type="range" id="xe-zoom" min="0.7" max="2" step="0.05" /><output id="xe-zoom-out"></output></label>
              <label class="xe-row"><span class="xe-label">Lines</span><input type="range" id="xe-lines" min="0.5" max="3" step="0.1" /><output id="xe-lines-out"></output></label>
              <label class="xe-check" id="xe-labels-row"><input type="checkbox" id="xe-labels" /> Names at the line ends</label>
              <p class="xe-label" id="xe-series-title">Colours of the lines</p>
              <ul class="xe-series" id="xe-series" aria-labelledby="xe-series-title"></ul>
            </section>
          </div>
        </div>
        <footer class="xe-foot">
          <div class="xe-history">
            <button type="button" class="icon-button" id="xe-undo" aria-label="Undo" title="Undo (Ctrl+Z)">${ICONS.undo}</button>
            <button type="button" class="icon-button" id="xe-redo" aria-label="Redo" title="Redo (Ctrl+Shift+Z)">${ICONS.redo}</button>
            <button type="button" class="button" id="xe-reset" title="Back to the chart as it was">${ICONS.reset}<span>Reset</span></button>
          </div>
          <span class="xe-status" id="xe-status" role="status"></span>
          <div class="xe-go">
            <button type="button" class="button" id="xe-copy">${ICONS.copy}<span>Copy</span></button>
            <button type="button" class="button xe-download" id="xe-download">${icon("download")}<span>Download</span></button>
          </div>
        </footer>
      </div>`;
    document.body.append(d);
    d.querySelectorAll(".chevron-slot").forEach((slot) => (slot.innerHTML = Dash.icon("chevron")));

    // Shapes
    RATIOS.forEach((r) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.ratio = r.key;
      b.title = r.hint;
      const box = r.w >= r.h ? { w: 26, h: (26 * r.h) / r.w } : { w: (26 * r.w) / r.h, h: 26 };
      b.innerHTML = '<span class="xe-ratio-box" style="width:' + box.w + "px;height:" + box.h + 'px"></span><span>' + r.label + "</span>";
      b.addEventListener("click", () => change("ratio", (e) => (e.ratio = r.key)));
      $("xe-ratios").append(b);
    });
    $("xe-size").addEventListener("change", (e) => change("size", (x) => (x.size = Number(e.target.value))));
    FORMATS.forEach((f) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.format = f.key;
      b.textContent = f.label;
      b.title = f.hint;
      b.addEventListener("click", () => change("format", (e) => (e.format = f.key)));
      $("xe-formats").append(b);
    });
    $("xe-quality").addEventListener("input", (e) => change("quality", (x) => (x.quality = Number(e.target.value)), true));
    $("xe-transparent").addEventListener("change", (e) => change("transparent", (x) => (x.transparent = e.target.checked)));
    $("xe-file").addEventListener("input", (e) => (ed.fileName = e.target.value));
    [
      { key: "center", label: "Centre" },
      { key: "left", label: "Left" },
    ].forEach((a) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.align = a.key;
      b.textContent = a.label;
      b.addEventListener("click", () => change("align", (e) => (e.align = a.key)));
      $("xe-align").append(b);
    });
    $("xe-font").addEventListener("input", (e) => change("fontScale", (x) => (x.fontScale = Number(e.target.value)), true));
    $("xe-zoom").addEventListener("input", (e) => change("chartScale", (x) => (x.chartScale = Number(e.target.value)), true));
    $("xe-lines").addEventListener("input", (e) => change("lineScale", (x) => (x.lineScale = Number(e.target.value)), true));
    $("xe-grid").addEventListener("change", (e) => change("grid", (x) => (x.grid = e.target.checked)));
    $("xe-labels").addEventListener("change", (e) => change("labels", (x) => (x.labels = e.target.checked)));
    [
      ["xe-bg", "bg"],
      ["xe-text", "text"],
      ["xe-chart-text", "chartText"],
      ["xe-grid-colour", "gridColor"],
    ].forEach(([id, key]) => $(id).addEventListener("input", (e) => change(key, (x) => (x[key] = e.target.value), true)));
    d.querySelectorAll(".xe-auto").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.preventDefault();
        change(b.dataset.auto, (x) => (x[b.dataset.auto] = null));
      }),
    );
    // Colour presets: quick looks that set the colours together.
    const PRESETS = [
      { label: "Page", set: { bg: null, text: null, chartText: null, gridColor: null } },
      { label: "White", set: { bg: "#ffffff", text: "#1a1a1a", chartText: "#3a3a3a", gridColor: "#e6e6e6" } },
      { label: "Paper", set: { bg: "#f4f1ea", text: "#2a2620", chartText: "#4a443a", gridColor: "#e2ddd2" } },
      { label: "Dark", set: { bg: "#17191b", text: "#eceeec", chartText: "#b8bdb8", gridColor: "#2c3030" } },
      { label: "Black", set: { bg: "#000000", text: "#ffffff", chartText: "#cfcfcf", gridColor: "#262626" } },
    ];
    PRESETS.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "xe-preset";
      b.innerHTML = '<span class="xe-preset-swatch" style="background:' + (p.set.bg || "var(--panel)") + ";color:" + (p.set.text || "var(--text)") + '">Aa</span><span>' + p.label + "</span>";
      b.addEventListener("click", () => change("preset", (e) => Object.assign(e, p.set, { transparent: false })));
      $("xe-presets").append(b);
    });

    // Selected text
    $("xe-sel-text").addEventListener("input", (e) => {
      const id = ed.selected;
      if (!id) return;
      change("text:" + id, (x) => {
        const c = x.custom.find((c) => c.id === id);
        if (c) c.text = e.target.value;
        else blockOf(x, id).text = e.target.value;
      }, true);
    });
    const resize = (f) => {
      const id = ed.selected;
      if (!id) return;
      change("size:" + id, (x) => {
        const c = x.custom.find((c) => c.id === id) || blockOf(x, id);
        c.scale = Math.max(0.5, Math.min(3, Math.round((c.scale || 1) * f * 100) / 100));
      });
    };
    $("xe-sel-smaller").addEventListener("click", () => resize(1 / 1.12));
    $("xe-sel-bigger").addEventListener("click", () => resize(1.12));
    $("xe-sel-home").addEventListener("click", () => {
      const id = ed.selected;
      if (!id) return;
      change("home", (x) => {
        const c = x.custom.find((c) => c.id === id);
        if (c) Object.assign(c, { x: 0.5, y: 0.5 });
        else Object.assign(blockOf(x, id), { dx: 0, dy: 0 });
      });
    });
    $("xe-sel-remove").addEventListener("click", () => removeSelected());
    $("xe-add").addEventListener("click", () => {
      const id = "c" + Date.now().toString(36);
      change("add", (x) => x.custom.push({ id, text: "Your text", x: 0.5, y: 0.5, scale: 1 }));
      select(id);
      $("xe-sel-text").focus();
      $("xe-sel-text").select();
    });

    // Footer
    $("xe-close").addEventListener("click", () => d.close());
    $("xe-undo").addEventListener("click", undo);
    $("xe-redo").addEventListener("click", redo);
    $("xe-reset").addEventListener("click", () => {
      change("reset", (x) => Object.assign(x, clone(DEFAULTS)));
      select(null);
      say("Back to the chart as it is on the page.");
    });
    $("xe-download").addEventListener("click", downloadNow);
    $("xe-copy").addEventListener("click", copyNow);

    // Click, drag and keys in the preview
    const preview = $("xe-preview");
    let drag = null;
    const toLayout = (e) => {
      const r = preview.getBoundingClientRect();
      const L = ed.layout;
      return { x: ((e.clientX - r.left) / r.width) * L.W, y: ((e.clientY - r.top) / r.height) * L.H };
    };
    preview.addEventListener("pointerdown", (e) => {
      if (!ed.layout) return;
      const p = toLayout(e);
      const hit = ed.layout.placed
        .slice()
        .reverse()
        .find((b) => p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4);
      select(hit ? hit.id : null);
      if (!hit) return;
      const L = ed.layout;
      const c = ed.edit.custom.find((c) => c.id === hit.id);
      const own = c ? { x: c.x, y: c.y } : { x: blockOf(ed.edit, hit.id).dx || 0, y: blockOf(ed.edit, hit.id).dy || 0 };
      drag = { id: hit.id, start: p, own, box: hit, moved: false, W: L.W, H: L.H };
      preview.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    preview.addEventListener("pointermove", (e) => {
      if (!drag || !ed.layout) {
        if (ed.layout) {
          const p = toLayout(e);
          const over = ed.layout.placed.some((b) => p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4);
          preview.style.cursor = over ? "move" : "default";
        }
        return;
      }
      const p = toLayout(e);
      let dx = (p.x - drag.start.x) / drag.W;
      const dy = (p.y - drag.start.y) / drag.H;
      if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 3) return;
      // Snap to the middle of the picture.
      const centre = drag.box.x + drag.box.w / 2 + dx * drag.W;
      if (Math.abs(centre - drag.W / 2) < 8) dx += (drag.W / 2 - centre) / drag.W;
      change(drag.moved ? "drag:" + drag.id : "dragstart:" + drag.id, (x) => {
        const c = x.custom.find((c) => c.id === drag.id);
        if (c) Object.assign(c, { x: drag.own.x + dx, y: drag.own.y + dy });
        else Object.assign(blockOf(x, drag.id), { dx: drag.own.x + dx, dy: drag.own.y + dy });
      }, drag.moved);
      drag.moved = true;
    });
    const end = () => (drag = null);
    preview.addEventListener("pointerup", end);
    preview.addEventListener("pointercancel", end);
    preview.addEventListener("dblclick", () => ed.selected && $("xe-sel-text").focus());

    d.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "checkbox";
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if (mod && e.key.toLowerCase() === "y" && !typing) {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && ed.selected && !typing) {
        e.preventDefault();
        removeSelected();
      } else if (ed.selected && !typing && /^Arrow/.test(e.key) && ed.layout) {
        e.preventDefault();
        const step = (e.shiftKey ? 10 : 1);
        const mx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const my = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const id = ed.selected;
        change("nudge:" + id, (x) => {
          const c = x.custom.find((c) => c.id === id);
          const L = ed.layout;
          if (c) Object.assign(c, { x: c.x + mx / L.W, y: c.y + my / L.H });
          else {
            const b = blockOf(x, id);
            Object.assign(b, { dx: (b.dx || 0) + mx / L.W, dy: (b.dy || 0) + my / L.H });
          }
        }, true);
      } else if (e.key === "Escape" && ed.selected && !typing) {
        e.preventDefault();
        select(null);
      }
    });
    d.addEventListener("close", () => {
      ed.cache.clear();
      ed.selected = null;
      $("export-button").focus();
    });
    window.addEventListener("resize", () => d.open && schedule());
  }

  const blockOf = (edit, id) => edit.blocks[id] || (edit.blocks[id] = {});

  function say(message) {
    const el = $("xe-status");
    el.textContent = message;
    clearTimeout(say.timer);
    say.timer = setTimeout(() => (el.textContent = ""), 5000);
  }

  // Every change goes through here: it saves a step for Undo (changes of the
  // same thing close together, like dragging a slider, are one step).
  function change(key, mutate, coalesce) {
    const now = performance.now();
    const same = coalesce && ed.lastKey === key && now - ed.lastTime < 1200;
    if (!same) {
      ed.history.push(clone(ed.edit));
      if (ed.history.length > 120) ed.history.shift();
      ed.future = [];
    }
    ed.lastKey = key.replace(/^dragstart:/, "drag:");
    ed.lastTime = now;
    mutate(ed.edit);
    refresh();
  }
  function undo() {
    if (!ed.history.length) return;
    ed.future.push(clone(ed.edit));
    ed.edit = ed.history.pop();
    ed.lastKey = null;
    refresh();
  }
  function redo() {
    if (!ed.future.length) return;
    ed.history.push(clone(ed.edit));
    ed.edit = ed.future.pop();
    ed.lastKey = null;
    refresh();
  }

  function select(id) {
    ed.selected = id;
    syncSelected();
    schedule();
  }
  function removeSelected() {
    const id = ed.selected;
    if (!id) return;
    change("remove", (x) => {
      const i = x.custom.findIndex((c) => c.id === id);
      if (i >= 0) x.custom.splice(i, 1);
      else blockOf(x, id).hidden = true;
    });
    select(null);
    say("Removed. Undo or tick it under Text to bring it back.");
  }

  function textOf(id) {
    const c = ed.edit.custom.find((c) => c.id === id);
    if (c) return c.text;
    const own = ed.edit.blocks[id];
    if (own && own.text != null) return own.text;
    const base = baseTexts(ed.spec).find((b) => b.id === id);
    return base ? base.text || "" : "";
  }

  function syncSelected() {
    const id = ed.selected;
    const sec = $("xe-selected");
    sec.hidden = !id;
    if (!id) return;
    const isKey = id === "legend";
    $("xe-sel-text").hidden = isKey;
    $("xe-sel-title").textContent = isKey ? "Selected: the key" : ed.edit.custom.some((c) => c.id === id) ? "Selected: your text" : "Selected: " + ((baseTexts(ed.spec).find((b) => b.id === id) || {}).name || "text").toLowerCase();
    if (!isKey && document.activeElement !== $("xe-sel-text")) $("xe-sel-text").value = textOf(id);
  }

  // Puts the settings into the controls, then redraws the preview.
  function refresh() {
    const e = ed.edit;
    const px = pixelsOf(e);
    $("xe-pixels").textContent = px.w + " × " + px.h + " px · " + FORMATS.find((f) => f.key === e.format).label;
    document.querySelectorAll("#xe-ratios button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ratio === e.ratio)));
    const size = $("xe-size");
    size.innerHTML = SIZES.map((s) => {
      const p = pixelsOf(Object.assign({}, e, { size: s.short }));
      return '<option value="' + s.short + '">' + s.label + " · " + p.w + " × " + p.h + "</option>";
    }).join("");
    size.value = String(e.size);
    document.querySelectorAll("#xe-formats button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.format === e.format)));
    $("xe-quality-row").hidden = e.format === "png";
    $("xe-quality").value = e.quality;
    $("xe-quality-out").textContent = Math.round(e.quality * 100) + "%";
    $("xe-transparent-row").hidden = e.format === "jpeg";
    $("xe-transparent").checked = e.transparent && e.format !== "jpeg";
    const file = $("xe-file");
    const ext = e.format === "jpeg" ? ".jpg" : "." + e.format;
    const name = (ed.fileName || fileName(ed.spec.title)).replace(/\.(png|jpe?g|webp)$/i, "") + ext;
    if (document.activeElement !== file) file.value = name;
    document.querySelectorAll("#xe-align button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.align === e.align)));
    $("xe-font").value = e.fontScale;
    $("xe-font-out").textContent = Math.round(e.fontScale * 100) + "%";
    $("xe-zoom").value = e.chartScale;
    $("xe-zoom-out").textContent = Math.round(e.chartScale * 100) + "%";
    $("xe-lines").value = e.lineScale;
    $("xe-lines-out").textContent = Math.round(e.lineScale * 100) + "%";
    $("xe-grid").checked = e.grid;
    $("xe-labels").checked = e.labels;
    $("xe-labels-row").hidden = !ed.hasEndLabels;
    const fonts = getComputedStyle(document.documentElement);
    $("xe-bg").value = hexOf(e.bg || ed.spec.background || fonts.getPropertyValue("--bg").trim());
    $("xe-text").value = hexOf(e.text || fonts.getPropertyValue("--text").trim());
    $("xe-chart-text").value = hexOf(e.chartText || fonts.getPropertyValue("--text-secondary").trim());
    $("xe-grid-colour").value = hexOf(e.gridColor || fonts.getPropertyValue("--grid").trim() || fonts.getPropertyValue("--rule").trim());
    $("xe-grid-colour").closest(".xe-colour").classList.toggle("is-off", !e.grid);
    document.querySelectorAll(".xe-auto").forEach((b) => (b.hidden = e[b.dataset.auto] == null));

    // Which text is shown
    const checks = $("xe-blocks");
    checks.innerHTML = "";
    baseTexts(ed.spec).forEach((b) => {
      const label = document.createElement("label");
      label.className = "xe-check";
      label.innerHTML = '<input type="checkbox" /> <span></span>';
      label.querySelector("span").textContent = b.name;
      const input = label.querySelector("input");
      input.checked = !(e.blocks[b.id] && e.blocks[b.id].hidden);
      input.addEventListener("change", () => change("show:" + b.id, (x) => (blockOf(x, b.id).hidden = !input.checked)));
      checks.append(label);
    });

    // Line colours
    const list = $("xe-series");
    list.innerHTML = "";
    ed.series.forEach((g) => {
      const own = e.series[g.key] || {};
      const li = document.createElement("li");
      li.innerHTML = '<input type="color" /><span class="xe-series-name"></span><button type="button" class="xe-auto">Auto</button>';
      const colour = li.querySelector("input");
      colour.value = hexOf(own.color || g.color);
      colour.setAttribute("aria-label", "Colour of " + g.name);
      colour.addEventListener("input", () => change("series:" + g.key, (x) => (x.series[g.key] = Object.assign({}, x.series[g.key], { color: colour.value })), true));
      const nameBox = li.querySelector(".xe-series-name");
      if (g.single) {
        const input = document.createElement("input");
        input.type = "text";
        input.value = own.name || g.single;
        input.setAttribute("aria-label", "Name of " + g.single);
        input.addEventListener("input", () => change("name:" + g.key, (x) => (x.series[g.key] = Object.assign({}, x.series[g.key], { name: input.value })), true));
        nameBox.append(input);
      } else nameBox.textContent = g.name;
      const auto = li.querySelector(".xe-auto");
      auto.hidden = !own.color && !own.name;
      auto.addEventListener("click", () => change("series-reset", (x) => delete x.series[g.key]));
      list.append(li);
    });
    $("xe-series-title").hidden = !ed.series.length;

    $("xe-undo").disabled = !ed.history.length;
    $("xe-redo").disabled = !ed.future.length;
    syncSelected();
    schedule();
  }

  // The preview is drawn at most once per frame.
  function schedule() {
    if (ed.frame) return;
    ed.frame = requestAnimationFrame(() => {
      ed.frame = 0;
      drawPreview();
    });
  }

  // A chart part's picture for the preview, kept while only text changes.
  function cachedPicture(i, box, o) {
    const part = ed.spec.parts[i];
    const key = [i, Math.round(box.w), Math.round(box.h), o.scale.toFixed(3), o.zoom, o.lineScale, o.labels, Array.from(o.remap.entries()).join(";"), Array.from(o.renames.entries()).join(";")].join("|");
    if (!ed.cache.has(key)) {
      if (ed.cache.size > 16) ed.cache.clear();
      ed.cache.set(key, partPicture(part, box, o));
    }
    return ed.cache.get(key);
  }

  async function drawPreview() {
    const d = $("export-editor");
    if (!d || !d.open || !ed.spec) return;
    const ticket = ++ed.drawing;
    const frame = $("xe-frame");
    const stage = $("xe-stage");
    const { W, H } = pageSize(ed.edit.ratio);
    const room = { w: stage.clientWidth - 32, h: stage.clientHeight - 64 };
    const fit = Math.max(0.1, Math.min(room.w / W, room.h / H));
    const css = { w: Math.floor(W * fit), h: Math.floor(H * fit) };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = fit * dpr;
    let out;
    try {
      out = await compose(ed.spec, ed.edit, scale, cachedPicture);
    } catch (err) {
      console.error("Could not draw the preview:", err);
      say("Sorry, the preview could not be drawn.");
      return;
    }
    if (ticket !== ed.drawing) return; // a newer preview is on its way
    const canvas = $("xe-preview");
    canvas.width = out.canvas.width;
    canvas.height = out.canvas.height;
    canvas.style.width = css.w + "px";
    canvas.style.height = css.h + "px";
    frame.classList.toggle("is-clear", ed.edit.transparent);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(out.canvas, 0, 0);
    ed.layout = out;
    // The selected text gets a dashed frame (only in the preview).
    const sel = ed.selected && out.placed.find((b) => b.id === ed.selected);
    if (ed.selected && !sel) {
      ed.selected = null;
      syncSelected();
    }
    if (sel) {
      ctx.save();
      ctx.scale(scale, scale);
      ctx.setLineDash([4 / scale * dpr, 3 / scale * dpr]);
      ctx.lineWidth = 1.25 / fit;
      ctx.strokeStyle = token("--accent") || "#2D6A4F";
      ctx.strokeRect(sel.x - 6, sel.y - 4, sel.w + 12, sel.h + 8);
      ctx.restore();
    }
  }

  async function finalCanvas() {
    const e = Object.assign({}, ed.edit, { transparent: ed.edit.transparent && ed.edit.format !== "jpeg" });
    const out = await compose(ed.spec, e, e.size / UNIT, (i, box, o) => partPicture(ed.spec.parts[i], box, o));
    return out.canvas;
  }

  // The picture as a file. Canvas files carry no metadata: no date, no
  // program name, no link to the site (Erik checked for this, Dec 2026).
  async function finalBlob() {
    const e = ed.edit;
    let canvas = await finalCanvas();
    if (e.format === "jpeg") {
      // JPEG has no see-through: put the background under it.
      const flat = document.createElement("canvas");
      flat.width = canvas.width;
      flat.height = canvas.height;
      const c = flat.getContext("2d");
      c.fillStyle = e.bg || ed.spec.background || token("--bg") || "#ffffff";
      c.fillRect(0, 0, flat.width, flat.height);
      c.drawImage(canvas, 0, 0);
      canvas = flat;
    }
    const f = FORMATS.find((x) => x.key === e.format);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, f.type, e.format === "png" ? undefined : e.quality));
    if (!blob) throw new Error("The browser could not make a " + f.label + " file.");
    return blob;
  }

  async function busy(button, work) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      await work();
    } catch (err) {
      console.error("Could not save the chart as a picture:", err);
      say("Sorry, that didn't work: " + err.message);
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  function downloadNow() {
    return busy($("xe-download"), async () => {
      const blob = await finalBlob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = $("xe-file").value.trim() || fileName(ed.spec.title);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      remember(ed.edit);
      const px = pixelsOf(ed.edit);
      say("Saved " + link.download + " (" + px.w + " × " + px.h + ").");
      $("export-status").textContent = "Saved " + link.download;
    });
  }

  function copyNow() {
    return busy($("xe-copy"), async () => {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error("this browser can't copy pictures; use Download.");
      // Pictures are copied as PNG, whatever the file format.
      const saved = ed.edit.format;
      ed.edit.format = "png";
      try {
        const blob = await finalBlob();
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      } finally {
        ed.edit.format = saved;
      }
      remember(ed.edit);
      say("Copied. Paste it anywhere.");
    });
  }

  async function openEditor(item) {
    buildEditor();
    const spec = await item.build();
    ed.spec = spec;
    ed.cache.clear();
    ed.series = seriesOf(spec);
    ed.hasEndLabels = spec.parts.some((p) => {
      const chart = p.el instanceof HTMLCanvasElement ? Chart.getChart(p.el) : null;
      const pl = chart && chart.config.options && chart.config.options.plugins;
      return Boolean(pl && pl.endLabels && pl.endLabels.enabled);
    });
    ed.edit = Object.assign(clone(DEFAULTS), remembered());
    ed.history = [];
    ed.future = [];
    ed.selected = null;
    ed.fileName = null;
    ed.layout = null;
    $("xe-status").textContent = "";
    $("xe-title").textContent = "Download: " + (spec.title || "chart");
    const d = $("export-editor");
    if (!d.open) d.showModal();
    refresh();
  }

  // ---------- The button and its menu ----------

  function closeMenu() {
    $("export-menu").hidden = true;
    $("export-button").setAttribute("aria-expanded", "false");
  }

  function open(item) {
    openEditor(item).catch((err) => {
      console.error("Could not open the download editor:", err);
      $("export-status").textContent = "Sorry, the chart could not be opened for download.";
    });
  }

  function openMenu(items) {
    const menu = $("export-menu");
    menu.innerHTML = "";
    const head = document.createElement("p");
    head.className = "export-menu-head";
    head.textContent = "Download which chart?";
    menu.append(head);
    items.forEach((item) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitem");
      b.textContent = item.label;
      b.addEventListener("click", () => {
        closeMenu();
        open(item);
      });
      menu.append(b);
    });
    menu.hidden = false;
    $("export-button").setAttribute("aria-expanded", "true");
    menu.querySelector("button").focus();
  }

  function onClick() {
    if (!$("export-menu").hidden) return closeMenu();
    const items = current ? PAGES[current]() : [];
    if (!items.length) {
      $("export-status").textContent = "There is no chart on this page to save yet.";
      return;
    }
    if (items.length === 1) open(items[0]);
    else openMenu(items);
  }

  function setUp() {
    const button = $("export-button");
    if (!button || button.dataset.ready) return;
    button.dataset.ready = "1";
    button.innerHTML = Dash.icon("download");
    button.addEventListener("click", onClick);
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#export-wrap")) closeMenu();
    });
    $("export-wrap").addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("export-menu").hidden) {
        closeMenu();
        button.focus();
      }
    });
  }

  Dash.chartExport = {
    // Called by js/app.js whenever the topic changes: shows or hides the button.
    sync(topic) {
      setUp();
      current = pageOf(topic);
      $("export-wrap").hidden = !current;
      // A page can draw itself again while the editor is open (numbers
      // arriving); only going to another page closes the editor.
      const id = topic ? topic.id : null;
      if (id === lastTopic) return;
      lastTopic = id;
      closeMenu();
      const d = $("export-editor");
      if (d && d.open) d.close();
    },
    // The picture with the editor's starting settings (used by the tests).
    async makePicture(spec, settings) {
      const edit = Object.assign(clone(DEFAULTS), settings || {});
      const out = await compose(spec, edit, edit.size / UNIT, (i, box, o) => partPicture(spec.parts[i], box, o));
      return out.canvas;
    },
    // Opens the editor for one chart (used by the full screen graph, js/graph-view.js).
    open,
    pageItems: () => (current ? PAGES[current]() : []),
    get editor() {
      return ed;
    },
  };
})();
