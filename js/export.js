/*
 * export.js — the download button in the top right corner of a chart page.
 *
 * It saves the chart exactly as you have set it up (countries, years, tab,
 * chart type, light or dark) as a PNG picture, laid out like a chart you
 * would post online:
 *
 * The picture is always 1920 × 1080 pixels:
 *
 *        Bold title
 *        Grey subtitle
 *        (key, when the chart has no names on it)
 *        the chart
 *        Chart by @Statisticus_eng
 *        Source: where the numbers come from
 *        Note: anything worth knowing (if there is something)
 *
 * What each page saves is in PAGES below. A page with several charts (the
 * Singularity tabs) gets a small menu to pick one. The Spain slide show and
 * the Singularity overview have no button.
 */
window.Dash = window.Dash || {};

(function () {
  const $ = (id) => document.getElementById(id);
  // The creator line under every chart (Erik, Dec 2026: always this handle).
  const CREATOR = "Chart by @Statisticus_eng";
  // Every picture is 1920 × 1080 pixels (Erik, Dec 2026), whatever the screen.
  // It is laid out on a 1280 × 720 page and drawn at 1.5 times the pixels, so
  // the chart's own text (12px on the page) comes out at a readable size.
  const PICTURE = { w: 1920, h: 1080 };
  const SCALE = 1.5;
  const W = PICTURE.w / SCALE;
  const H = PICTURE.h / SCALE;
  const PAD = 40; // space round the edges of the picture
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Topics without a button: a slide show, and the overview of small cards.
  const NO_BUTTON = new Set(["spain", "singularity"]);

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

  // A file name from the title: "GDP over time" -> "stat-dashboard-gdp-over-time.png".
  function fileName(title) {
    const slug = title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70);
    return "stat-dashboard-" + (slug || "chart") + ".png";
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
    // GDP, Fertility over time, Since 2020: the chart on the page (js/app.js).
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
                // "No data" is striped on the page; a plain box of its stripe colour here.
                color: li.dataset.bin === "nodata" ? Dash.cssColor("--map-nodata") : getComputedStyle(li.querySelector(".map-key")).backgroundColor,
                label: text(li.querySelector(".map-legend-label")),
              })),
            parts: [{ el: $("map-svg") }],
            source:
              "UN World Population Prospects 2024 (via Our World in Data)" +
              (latest ? "; newest figures from each country's statistics office, mostly collected by @BirthGauge" : "") +
              "; country outlines from Natural Earth",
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
            parts: [{ el: list, picture: (box) => Dash.worktime.comparePicture(box, SCALE) }],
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

  // A Chart.js chart: drawn again to fill the space it gets in the picture, at
  // the picture's pixels, copied, then put back. It all happens before the
  // screen repaints, so nothing flickers.
  async function chartPicture(canvas, box) {
    const chart = Chart.getChart(canvas);
    if (!chart) return { image: canvas, w: box.w, h: box.h };
    await settled(chart);
    const before = { w: canvas.clientWidth, h: canvas.clientHeight };
    const size = { w: Math.round(box.w), h: Math.round(box.h) };
    const highlight = chart.$highlight;
    chart.platform.getDevicePixelRatio = () => SCALE;
    try {
      chart.setActiveElements([]);
      if (chart.tooltip) chart.tooltip.setActiveElements([], { x: 0, y: 0 });
      chart.$highlight = null;
      chart.resize(size.w, size.h);
      chart.update("none");
      const copy = document.createElement("canvas");
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext("2d").drawImage(canvas, 0, 0);
      return { image: copy, w: size.w, h: size.h };
    } finally {
      delete chart.platform.getDevicePixelRatio;
      chart.$highlight = highlight;
      // Back to the size it had on the page (asking its box could get the
      // box's stretched size while the bigger chart was in it).
      chart.resize(before.w, before.h);
      chart.update("none");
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

  async function svgPicture(svg, box) {
    const rect = svg.getBoundingClientRect();
    // A map keeps its shape: as big as fits in the space it gets.
    const fit = Math.min(box.w / rect.width, box.h / rect.height);
    const size = { w: rect.width * fit, h: rect.height * fit };
    const clone = svg.cloneNode(true);
    const from = [svg, ...svg.querySelectorAll("*")];
    const to = [clone, ...clone.querySelectorAll("*")];
    const gone = [];
    from.forEach((el, i) => {
      const cs = getComputedStyle(el);
      if (i > 0 && cs.display === "none") return gone.push(to[i]);
      // The page's filters (blur, glow) use url(#…) or CSS functions an SVG picture can't always follow.
      SVG_STYLES.forEach((p) => {
        const v = cs.getPropertyValue(p);
        if (v && !(p === "filter" && v.startsWith("url"))) to[i].style.setProperty(p, v);
      });
      to[i].removeAttribute("class");
    });
    gone.forEach((el) => el.remove());
    clone.setAttribute("xmlns", SVG_NS);
    if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", "0 0 " + rect.width + " " + rect.height);
    clone.setAttribute("width", size.w * SCALE);
    clone.setAttribute("height", size.h * SCALE);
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

  function partPicture(el, box) {
    return el instanceof HTMLCanvasElement ? chartPicture(el, box) : svgPicture(el, box);
  }

  // ---------- Laying out the picture ----------

  // Splits text into lines that fit `width`.
  function wrap(ctx, words, width) {
    const lines = [];
    let line = "";
    words.split(/\s+/).filter(Boolean).forEach((word) => {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    });
    if (line) lines.push(line);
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

  async function makePicture(spec) {
    const fonts = getComputedStyle(document.documentElement);
    const bodyFont = fonts.getPropertyValue("--font-body").trim() || getComputedStyle(document.body).fontFamily;
    await Promise.all(
      ["700 30px", "400 17px", "500 14px", "400 14px"].map((f) => document.fonts.load(f + " " + bodyFont).catch(() => null)),
    );
    const parts = spec.parts.filter((p) => p.el && visible(p.el));
    const inner = W - PAD * 2;

    const color = {
      bg: spec.background && spec.background !== "rgba(0, 0, 0, 0)" ? spec.background : fonts.getPropertyValue("--bg").trim(),
      text: fonts.getPropertyValue("--text").trim(),
      muted: fonts.getPropertyValue("--text-secondary").trim() || fonts.getPropertyValue("--muted").trim(),
    };

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const foot = [CREATOR];
    if (spec.source) foot.push("Source: " + spec.source.replace(/\.$/, ""));
    (spec.notes || []).filter(Boolean).forEach((n, i) => foot.push((i === 0 ? "Note: " : "") + n));

    // Measure the text; when it leaves the chart too little room (long
    // notes), make the text a little smaller and measure again.
    let k, F, LH, titleLines, subLines, legend, footLines, chartH;
    for (k = 1; ; k -= 0.05) {
      F = {
        title: "700 " + 30 * k + "px " + bodyFont,
        sub: "400 " + 17 * k + "px " + bodyFont,
        legend: "500 " + 14 * k + "px " + bodyFont,
        part: "600 " + 14 * k + "px " + bodyFont,
        foot: "400 " + 13.5 * k + "px " + bodyFont,
      };
      LH = { title: 38 * k, sub: 23 * k, legend: 22 * k, part: 22 * k, foot: 19 * k };
      ctx.font = F.title;
      titleLines = wrap(ctx, spec.title || "", inner);
      ctx.font = F.sub;
      subLines = wrap(ctx, forPicture(spec.subtitle), inner);
      legend = legendRows(ctx, spec.legend || [], inner, F.legend);
      ctx.font = F.foot;
      footLines = foot.flatMap((line) => wrap(ctx, line, inner));
      const used =
        PAD * 0.8 +
        titleLines.length * LH.title +
        (subLines.length ? 4 * k + subLines.length * LH.sub : 0) +
        (legend.length ? 10 * k + legend.length * LH.legend : 0) +
        16 * k +
        parts.reduce((sum, p) => sum + (p.label ? LH.part : 0) + 8 * k, 0) +
        18 * k +
        footLines.length * LH.foot +
        PAD * 0.6;
      chartH = H - used;
      if (chartH >= H * 0.5 || k <= 0.71) break;
    }

    // The chart (or the two charts of "Two charts") fills the space that is left.
    const box = { w: inner, h: Math.max(120, chartH / Math.max(1, parts.length)) };
    const pictures = [];
    for (const p of parts) pictures.push(Object.assign({ label: p.label }, await (p.picture ? p.picture(box) : partPicture(p.el, box))));

    canvas.width = PICTURE.w;
    canvas.height = PICTURE.h;
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = color.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let y = PAD * 0.8;
    ctx.fillStyle = color.text;
    ctx.font = F.title;
    titleLines.forEach((l) => {
      ctx.fillText(l, W / 2, y + LH.title / 2);
      y += LH.title;
    });
    if (subLines.length) {
      y += 4 * k;
      ctx.fillStyle = color.muted;
      ctx.font = F.sub;
      subLines.forEach((l) => {
        ctx.fillText(l, W / 2, y + LH.sub / 2);
        y += LH.sub;
      });
    }
    if (legend.length) {
      y += 10 * k;
      ctx.font = F.legend;
      ctx.textAlign = "left";
      legend.forEach((row) => {
        const rowW = row.reduce((s, it) => s + it.w, 0) + 22 * (row.length - 1);
        let x = (W - rowW) / 2;
        row.forEach((it) => {
          if (it.keyW) drawKey(ctx, it, x, y + LH.legend / 2);
          ctx.fillStyle = it.kind === "text" ? color.muted : color.text;
          ctx.fillText(it.label, x + it.keyW + (it.keyW ? 8 : 0), y + LH.legend / 2);
          x += it.w + 22;
        });
        y += LH.legend;
      });
      ctx.textAlign = "center";
    }
    y += 16 * k;
    pictures.forEach((p) => {
      if (p.label) {
        ctx.font = F.part;
        ctx.fillStyle = color.muted;
        ctx.textAlign = "left";
        ctx.fillText(p.label, PAD, y + LH.part / 2);
        ctx.textAlign = "center";
        y += LH.part;
      }
      // A map that is less tall than its space sits in the middle of it.
      ctx.drawImage(p.image, PAD + (inner - p.w) / 2, y + Math.max(0, (box.h - p.h) / 2), p.w, p.h);
      y += box.h + 8 * k;
    });
    // The footer sits at the bottom of the picture.
    y = H - PAD * 0.6 - footLines.length * LH.foot;
    ctx.font = F.foot;
    ctx.fillStyle = color.text;
    footLines.forEach((l) => {
      ctx.fillText(l, W / 2, y + LH.foot / 2);
      y += LH.foot;
    });
    return canvas;
  }

  async function download(item) {
    const button = $("export-button");
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
    try {
      const spec = await item.build();
      const canvas = await makePicture(spec);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = fileName(spec.title);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      $("export-status").textContent = "Saved " + link.download;
    } catch (err) {
      console.error("Could not save the chart as a picture:", err);
      $("export-status").textContent = "Sorry, the chart could not be saved as a picture.";
    } finally {
      button.removeAttribute("aria-busy");
      button.disabled = false;
    }
  }

  // ---------- The button and its menu ----------

  let current = null; // the page name, e.g. "charts" or "singularity"

  function closeMenu() {
    $("export-menu").hidden = true;
    $("export-button").setAttribute("aria-expanded", "false");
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
        download(item);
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
    if (items.length === 1) download(items[0]);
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
      closeMenu();
    },
    makePicture, // used by the tests
    pageItems: () => (current ? PAGES[current]() : []),
  };
})();
