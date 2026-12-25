/*
 * taste.js: PREVIEW of the site after the "taste-skill" rules. See css/taste.css.
 *
 * It switches on with ?look=taste in the address (?look=today switches back);
 * the choice is remembered in the browser. Nothing changes for anyone else.
 *
 * The pages draw themselves as before. This file then tidies what they drew:
 * it sizes the large first number to fit, shortens long introductions to
 * their first sentence with "Read more", folds sources into one line and caps
 * long lists. If the look is approved, these changes move into the pages
 * themselves and this file goes away.
 */
window.Dash = window.Dash || {};

(function () {
  const root = document.documentElement;
  const KEY = "stat-look-2";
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
  const on = look ? look === "taste" : isPreview;
  if (on) root.setAttribute("data-look", "taste");
  Dash.taste = on;

  /* ---------- The old / new switch (preview copy only) ---------- */

  if (isPreview)
    document.addEventListener("DOMContentLoaded", () => {
      const box = document.createElement("div");
      box.className = "ts-switch";
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", "Compare the two designs");
      [
        ["today", "Today's look", !on],
        ["taste", "New look", on],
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

  const button = (cls, text) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls + " ts-only";
    b.textContent = text;
    return b;
  };

  // A long introduction shows its first sentence; "Read more" shows the rest.
  function intro(p) {
    if (p.querySelector(".ts-rest") || p.textContent.trim().length < 190) return;
    let seen = 0;
    let cut = null;
    for (const n of p.childNodes) {
      if (n.nodeType === 3) {
        const re = /[.?!]\s+(?=[A-Z0-9])/g;
        for (let m; (m = re.exec(n.nodeValue)); )
          if (seen + m.index >= 80) {
            cut = n.splitText(m.index + 1);
            break;
          }
        if (cut) break;
      }
      seen += n.textContent.length;
    }
    if (!cut || cut.textContent.trim().length + 40 > p.textContent.length) return;
    const rest = document.createElement("span");
    rest.className = "ts-rest";
    while (cut) {
      const next = cut.nextSibling;
      rest.append(cut);
      cut = next;
    }
    if (rest.textContent.trim().length < 60) return p.append(...rest.childNodes);
    const b = button("ts-link", "Read more");
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => {
      const open = rest.classList.toggle("is-open");
      b.textContent = open ? "Read less" : "Read more";
      b.setAttribute("aria-expanded", String(open));
    });
    p.append(rest, " ", b);
  }

  // The first number of a page is very large; a long one is set a little smaller.
  function fit(box) {
    const v = box.querySelector(".kpi:first-child > .kpi-value");
    if (!v) return;
    const n = v.textContent.trim().length;
    const size = n <= 5 ? 1 : n <= 7 ? 0.86 : n <= 9 ? 0.7 : n <= 12 ? 0.56 : 0.44;
    if (box.style.getPropertyValue("--ts-fit") !== String(size)) box.style.setProperty("--ts-fit", size);
  }

  // The source line becomes "Sources and notes", opened by a click.
  function sources(box) {
    if (box.closest(".ts-source")) return;
    const d = document.createElement("details");
    d.className = "ts-source";
    const s = document.createElement("summary");
    const badge = box.querySelector && box.querySelector(".sg-badge:not(.is-exact)");
    if (badge) s.append(badge.cloneNode(true));
    const word = document.createElement("span");
    word.className = "ts-word";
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
    const notes = card && card.querySelector(".ts-source");
    if (!notes) return;
    sub.textContent = m[1];
    let rest = notes.querySelector(".ts-rest");
    if (!rest) {
      rest = document.createElement("p");
      rest.className = "ts-rest";
      notes.querySelector("summary").after(rest);
    }
    rest.textContent = m[2];
  }

  // Long lists show the start, with a button for the rest.
  function more(list, count, min, openText) {
    let b = list.nextElementSibling;
    if (!b || !b.classList.contains("ts-more")) {
      b = button("ts-more", "");
      list.dataset.tsMore = "closed";
      b.addEventListener("click", () => {
        list.dataset.tsMore = list.dataset.tsMore === "open" ? "closed" : "open";
        tidy();
      });
      list.after(b);
    }
    const open = list.dataset.tsMore === "open";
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
    main.querySelectorAll(".sg-intro, .metric-description").forEach(intro);
    main.querySelectorAll(".kpis").forEach(fit);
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
    if (missing && !missing.closest(".ts-source")) missing.closest(".card").querySelector(".ts-source").append(missing);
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

  Dash.tasteCharts = () => {
    window.Chart.register({
      id: "taste",
      beforeInit(chart) {
        const o = chart.config.options || {};
        const rect = o.indexAxis === "y" ? 3 : 4;
        (chart.config.data.datasets || []).forEach((d) => {
          if ((d.type || chart.config.type) === "bar" && d.borderRadius == null) d.borderRadius = rect;
        });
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
