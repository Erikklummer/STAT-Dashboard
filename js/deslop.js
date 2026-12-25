/*
 * deslop.js: PREVIEW of the site after the "deslop-ui" rules. See css/deslop.css.
 *
 * It switches on with ?look=deslop in the address (?look=today switches back);
 * the choice is remembered in the browser. Nothing changes for anyone else.
 *
 * The pages draw themselves as before. This file then tidies what they drew:
 * folds sources into one line, moves long explanations behind "About these
 * numbers", and caps long lists. If the look is approved, these changes move
 * into the pages themselves and this file goes away.
 */
window.Dash = window.Dash || {};

(function () {
  const root = document.documentElement;
  const KEY = "stat-look";
  const isPreview = root.hasAttribute("data-preview"); // the shared preview copy

  function remember(value) {
    try {
      localStorage.setItem(KEY, value);
    } catch (e) {
      /* saving is blocked: it still works for this visit */
    }
  }
  let look = new URLSearchParams(location.search).get("look");
  if (look) remember(look);
  else {
    try {
      look = localStorage.getItem(KEY);
    } catch (e) {
      look = null;
    }
  }
  const on = look ? look === "deslop" : isPreview;
  if (on) root.setAttribute("data-look", "deslop");
  Dash.deslop = on;

  /* ---------- The old / new switch (preview copy only) ---------- */

  if (isPreview)
    document.addEventListener("DOMContentLoaded", () => {
      const box = document.createElement("div");
      box.className = "ds-switch";
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", "Compare the two designs");
      [
        ["today", "Today's look", !on],
        ["deslop", "New look", on],
      ].forEach(([value, text, picked]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = text;
        b.setAttribute("aria-pressed", String(picked));
        b.addEventListener("click", () => {
          if (picked) return;
          remember(value);
          location.reload();
        });
        box.append(b);
      });
      document.body.append(box);
    });

  if (!on) return;

  /* Pages whose number tiles stay, because they answer what you typed or picked. */
  const KEEP_TILES = /^(housing|housing-income|housing-market|housing-appreciation|normal|singularity.*)$/;

  const button = (cls, text) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls + " ds-only";
    b.textContent = text;
    return b;
  };

  // "About these numbers" beside the page's one-line description.
  function about() {
    const sub = document.getElementById("topic-subtitle");
    const has = [...document.querySelectorAll("#main .sg-intro, #metric-description")].some((t) => t.textContent.trim() && !t.closest("[hidden]"));
    const old = sub.querySelector(".ds-about");
    if (!has) return old && old.remove();
    if (old) return;
    const b = button("ds-about", "About these numbers");
    b.setAttribute("aria-expanded", String(root.hasAttribute("data-about")));
    b.addEventListener("click", () => b.setAttribute("aria-expanded", String(root.toggleAttribute("data-about"))));
    sub.append("\u2003", b); // a wide space that stays on the line above if the button wraps
  }

  // "Chart settings" beside the chart types.
  function settings() {
    const types = document.getElementById("chart-types");
    if (!types || document.querySelector(".ds-settings")) return;
    const b = button("ds-more ds-settings", "Chart settings");
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => {
      b.setAttribute("aria-expanded", String(root.toggleAttribute("data-settings")));
      window.dispatchEvent(new Event("resize"));
    });
    types.after(b);
  }

  // The source line becomes "Sources and notes", opened by a click.
  function sources(box) {
    if (box.closest(".ds-source")) return;
    const d = document.createElement("details");
    d.className = "ds-source";
    const s = document.createElement("summary");
    const badge = box.querySelector && box.querySelector(".sg-badge:not(.is-exact)");
    if (badge) s.append(badge.cloneNode(true));
    const word = document.createElement("span");
    word.className = "ds-word";
    word.textContent = "Sources and notes";
    s.append(word);
    box.before(d);
    d.append(s, box);
  }

  // A card's description keeps its first sentence; the rest joins the notes.
  function firstSentence(sub) {
    if (sub.querySelector("*")) return;
    const m = /^(.{20,}?[a-z0-9)%]\.)\s+(?=[A-Z0-9"])([\s\S]+)$/.exec(sub.textContent.trim());
    if (!m) return;
    const card = sub.closest(".card");
    const notes = card && card.querySelector(".ds-source");
    if (!notes) return;
    sub.textContent = m[1];
    let rest = notes.querySelector(".ds-rest");
    if (!rest) {
      rest = document.createElement("p");
      rest.className = "ds-rest";
      notes.querySelector("summary").after(rest);
    }
    rest.textContent = m[2];
  }

  // Long lists show the start, with a button for the rest.
  function more(list, count, min, openText) {
    let b = list.nextElementSibling;
    if (!b || !b.classList.contains("ds-more")) {
      b = button("ds-more", "");
      list.dataset.dsMore = "closed";
      b.addEventListener("click", () => {
        list.dataset.dsMore = list.dataset.dsMore === "open" ? "closed" : "open";
        tidy();
      });
      list.after(b);
    }
    const open = list.dataset.dsMore === "open";
    const text = open ? "Show fewer" : openText;
    if (b.textContent !== text) b.textContent = text;
    b.hidden = count <= min;
    b.setAttribute("aria-expanded", String(open));
  }

  // No "a · b · c": commas do the same job.
  function separators(box) {
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); )
      if (/^\s*\d+ · /.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/^(\s*)\d+ · /, "$1"); // "1 · Growth": no numbering
      else if (n.nodeValue.includes(" · ")) n.nodeValue = n.nodeValue.replaceAll(" · ", ", ");
      else if (n.nodeValue.includes(" (listed in js/config.js)")) n.nodeValue = n.nodeValue.replace(" (listed in js/config.js)", "");
  }

  function tidy() {
    const main = document.getElementById("main");
    if (!main) return;
    const id = (new URLSearchParams(location.hash.slice(1)).get("topic") || "").trim();
    main.toggleAttribute("data-ds-tiles", KEEP_TILES.test(id));
    about();
    settings();
    main.querySelectorAll(".sg-source, .map-note").forEach(sources);
    main.querySelectorAll(".card-sub").forEach(firstSentence);
    main.querySelectorAll(".wt-picks").forEach((l) => {
      const all = l.querySelectorAll(".wt-pick").length;
      more(l, all, 8, "Add or remove lines");
    });
    main.querySelectorAll(".wt-rows").forEach((l) => {
      const all = l.querySelectorAll(".wt-row").length;
      more(l, all, 12, "Show all " + all);
    });
    // A colour in the key that no bar uses is left out.
    const key = document.querySelector("#wt-legend .is-more");
    if (key) key.parentElement.style.display = document.querySelector("#wt-rows .wt-fill.is-more") ? "" : "none";
    // "Not shown, because..." belongs with the notes.
    const missing = document.getElementById("wt-missing");
    if (missing && !missing.closest(".ds-source")) missing.closest(".card").querySelector(".ds-source").append(missing);
    if (!main.querySelector(".sp-slide")) separators(main);
  }

  document.addEventListener("DOMContentLoaded", () => {
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        tidy();
      });
    }).observe(document.querySelector(".content"), { childList: true, subtree: true, characterData: true });
    window.addEventListener("hashchange", tidy);
    tidy();

  });

  /* ---------- Charts (called right after Chart.js has loaded) ---------- */

  Dash.deslopCharts = () => {
    window.Chart.register({
      id: "deslop",
      beforeInit(chart) {
        const o = chart.config.options || {};
        // Lying bars carry their own numbers, so the axis would say it twice.
        if (o.indexAxis === "y" && o.scales && o.scales.x) o.scales.x.display = false;
      },
      beforeUpdate(chart) {
        chart.data.datasets.forEach((d) => {
          if ((d.type || chart.config.type) !== "line" || typeof d.pointRadius === "function") return;
          // A year with no neighbours has no line, so it gets a dot.
          const r = d.pointRadius || 0;
          const y = (v) => (v && typeof v === "object" ? v.y : v);
          d.pointRadius = (c) => {
            const has = (i) => i >= 0 && i < d.data.length && y(d.data[i]) != null && !Number.isNaN(y(d.data[i]));
            const i = c.dataIndex;
            return i != null && has(i) && !has(i - 1) && !has(i + 1) ? Math.max(r, 2.5) : r;
          };
        });
      },
    });
  };
})();
