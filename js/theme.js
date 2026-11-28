/*
 * theme.js — the light / dark switch in the top right corner.
 *
 * The switch is <theme-switch> from https://github.com/mahozad/theme-switch
 * (a copy lives in lib/theme-switch.min.js, Apache 2.0 licence). Each click
 * moves it on one step:
 *
 *   Light  ->  Dark  ->  Auto (matches the computer)  ->  Light ...
 *
 * It remembers the choice in the browser and sets data-theme="light" or
 * data-theme="dark" on <html>. css/style.css picks the colours from that.
 *
 * It also keeps data-mode="light" or "dark" on <html> in step, which is what
 * the palettes in css/themes.css look for, and runs the palette picker next
 * to the switch (see "Palettes" below).
 *
 * This file adds what the dashboard needs around the switch:
 *   - a first visit follows the computer's light or dark setting,
 *   - a name and a tooltip that say what the switch is set to,
 *   - a soft cross-fade instead of a sudden flash when the colours change,
 *   - Dash.theme.onChange(fn), so the chart can redraw in the new colours.
 *
 * It loads in <head>, before the switch, so the right colours are there from
 * the very first paint.
 */
window.Dash = window.Dash || {};

(function () {
  const KEY = "theme"; // the name lib/theme-switch.min.js saves the choice under
  const root = document.documentElement;
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function saved() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null; // the browser blocks saving (some private windows)
    }
  }

  // With nothing saved, the switch starts on "Light". On a computer set to
  // dark, start on "Auto" instead, so the page opens dark like before. On a
  // light computer "Light" looks the same, and the first click goes to Dark.
  if (!saved() && darkQuery.matches) {
    try {
      localStorage.setItem(KEY, "auto");
    } catch (e) {
      // Can't save: the colours still follow the computer through CSS.
    }
  }

  function choice() {
    const value = saved();
    return value === "dark" || value === "auto" ? value : "light";
  }

  // css/themes.css picks light or dark colours from data-mode. Copy it from
  // the switch's data-theme, or (before the switch has run, or if it can't
  // load) work it out from the saved choice and the computer's setting.
  function syncMode() {
    const theme = root.getAttribute("data-theme");
    const c = choice();
    const mode = theme === "dark" || theme === "light" ? theme : c === "auto" ? (darkQuery.matches ? "dark" : "light") : c;
    if (root.getAttribute("data-mode") !== mode) root.setAttribute("data-mode", mode);
    document.querySelectorAll(".palette-preview").forEach((el) => el.setAttribute("data-mode", mode));
  }
  syncMode();

  // What the switch says about itself: on hover, and to screen readers.
  const TEXT = {
    light: { now: "Light mode", next: "Click for dark mode" },
    dark: { now: "Dark mode", next: "Click to match your computer" },
    auto: { now: "Matches your computer", next: "Click for light mode" },
  };

  /* ---------- Telling the dashboard ---------- */

  const listeners = [];
  let shown = null;

  // Turn every CSS transition off for a moment, so all colours change at once
  // instead of each button fading on its own timer.
  let hold = null;
  function holdTransitions() {
    if (hold || !document.body) return;
    hold = document.createElement("style");
    hold.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.append(hold);
    void document.body.offsetHeight; // apply the new colours while transitions are off
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        hold.remove();
        hold = null;
      }),
    );
  }

  function changed() {
    holdTransitions();
    listeners.forEach((fn) => fn());
  }

  // The switch sets data-theme on <html>: when it changes, tell everyone.
  new MutationObserver(() => {
    syncMode();
    const now = root.getAttribute("data-theme");
    if (now === shown) return;
    const first = shown === null;
    shown = now;
    if (!first && document.body) changed();
  }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  // If the switch couldn't load, CSS follows the computer on its own; still redraw.
  darkQuery.addEventListener("change", () => {
    if (!root.hasAttribute("data-theme")) {
      syncMode();
      changed();
    }
  });

  Dash.theme = {
    /* Call `fn` whenever the colours switch between light and dark. */
    onChange(fn) {
      listeners.push(fn);
    },
  };

  /* ---------- The switch itself ---------- */

  function describe(sw) {
    const text = TEXT[choice()];
    sw.title = text.now + ". " + text.next + ".";
    const button = sw.shadowRoot && sw.shadowRoot.querySelector("button");
    if (button) button.setAttribute("aria-label", "Theme: " + text.now + ". " + text.next + ".");
  }

  function setUp(sw) {
    const button = sw.shadowRoot && sw.shadowRoot.querySelector("button");
    if (!button) return;
    // The switch draws its own button; give it the same focus ring as the rest of the page.
    const style = document.createElement("style");
    style.textContent =
      "button{width:100%;height:100%;border-radius:2px}" + // 2px + the 10px ring offset = the corner of the square
      "button:focus-visible{outline:2px solid var(--accent);outline-offset:var(--theme-switch-ring-offset,2px)}";
    sw.shadowRoot.append(style);
    button.type = "button";
    describe(sw);
  }

  const switches = () => Array.from(document.querySelectorAll("theme-switch"));

  document.addEventListener("DOMContentLoaded", () => switches().forEach(setUp));

  // After each click (the switch fires "themeToggle"), update the words and announce them.
  document.addEventListener("themeToggle", () => {
    switches().forEach(describe);
    const status = document.getElementById("theme-status");
    if (status) status.textContent = TEXT[choice()].now;
  });
  // A choice made in another tab of the dashboard.
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) switches().forEach(describe);
  });

  /* ---------- Palettes ----------
   * Four looks from css/themes.css, each with its own colours, fonts and
   * corner roundness, in a light and a dark version. The pick is saved in
   * the browser (like the light/dark choice) and set as data-palette on
   * <html> before the page first draws, so there's no flash of another look.
   * Each palette's fonts come from Google Fonts, loaded only when needed;
   * until they arrive (or if they can't load) the page uses a similar
   * built-in font.
   */
  const PALETTE_KEY = "palette";
  const FONTS = "https://fonts.googleapis.com/css2?display=swap&family=";
  const PALETTES = [
    { id: "atlas", name: "Midnight Atlas", fonts: "IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600" },
    { id: "cobalt", name: "Graphite & Cobalt", fonts: "Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700" },
    { id: "almanac", name: "Harbour Almanac", fonts: "Source+Sans+3:wght@400;500;600;700&family=Source+Serif+4:wght@400;600;700" },
    { id: "ledger", name: "Mono Ledger", fonts: "Inter:wght@400;500;600;700&family=Roboto+Mono:wght@400;500;600&family=Roboto+Slab:wght@400;500;600" },
  ];
  const DEFAULT_PALETTE = "atlas";
  const paletteById = (id) => PALETTES.find((p) => p.id === id);

  function savedPalette() {
    try {
      const id = localStorage.getItem(PALETTE_KEY);
      return paletteById(id) ? id : DEFAULT_PALETTE;
    } catch (e) {
      return DEFAULT_PALETTE;
    }
  }

  const fontLinks = {};
  function loadFonts(id) {
    const p = paletteById(id);
    if (!p || fontLinks[id]) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONTS + p.fonts;
    document.head.append(link);
    fontLinks[id] = link;
  }

  root.setAttribute("data-palette", savedPalette());
  loadFonts(savedPalette());

  // When a font arrives, redraw the charts so their labels use it too.
  if (document.fonts && document.fonts.addEventListener) {
    let pending = 0;
    document.fonts.addEventListener("loadingdone", () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => listeners.forEach((fn) => fn()));
    });
  }

  function applyPalette(id) {
    if (!paletteById(id) || root.getAttribute("data-palette") === id) return;
    loadFonts(id);
    try {
      localStorage.setItem(PALETTE_KEY, id);
    } catch (e) {
      // Can't save (some private windows): it still changes for this visit.
    }
    const swap = () => {
      holdTransitions();
      root.setAttribute("data-palette", id);
      changed();
      describePicker();
    };
    if (canFade()) Dash.motion.viewTransition(swap, "theme");
    else swap();
  }

  Dash.palette = {
    list: PALETTES.map((p) => ({ id: p.id, name: p.name })),
    current: () => root.getAttribute("data-palette"),
    set: applyPalette,
  };

  /* The picker: a button beside the light/dark switch that opens a small
     menu of the four palettes, each shown in its own colours and heading font. */
  let pickerButton = null;
  let pickerMenu = null;

  function describePicker() {
    if (!pickerButton) return;
    const p = paletteById(Dash.palette.current());
    pickerButton.title = "Colours and fonts: " + p.name;
    pickerButton.setAttribute("aria-label", "Colours and fonts: " + p.name);
    pickerMenu.querySelectorAll("input").forEach((input) => (input.checked = input.value === p.id));
  }

  function openPicker(open) {
    pickerMenu.hidden = !open;
    pickerButton.setAttribute("aria-expanded", String(open));
    if (open) {
      PALETTES.forEach((p) => loadFonts(p.id)); // so each name shows in its own font
      const checked = pickerMenu.querySelector("input:checked");
      if (checked) checked.focus();
    }
  }

  function buildPicker() {
    const corner = document.querySelector(".theme-corner");
    if (!corner || !Dash.icon) return;
    const wrap = document.createElement("div");
    wrap.className = "palette-picker";
    wrap.innerHTML =
      '<button type="button" class="palette-button" aria-expanded="false" aria-controls="palette-menu">' +
      Dash.icon("palette") +
      "</button>" +
      '<div class="palette-menu" id="palette-menu" role="radiogroup" aria-labelledby="palette-menu-title" hidden>' +
      '<p class="palette-menu-title" id="palette-menu-title">Colours and fonts</p></div>';
    pickerButton = wrap.querySelector("button");
    pickerMenu = wrap.querySelector(".palette-menu");
    PALETTES.forEach((p) => {
      const label = document.createElement("label");
      label.className = "palette-option";
      label.innerHTML =
        '<input type="radio" name="palette" class="visually-hidden">' +
        '<span class="palette-preview"><span class="palette-name"></span>' +
        '<span class="palette-swatches" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></span>' +
        Dash.icon("check", "palette-check");
      const input = label.querySelector("input");
      input.value = p.id;
      const preview = label.querySelector(".palette-preview");
      preview.setAttribute("data-palette", p.id);
      preview.setAttribute("data-mode", root.getAttribute("data-mode"));
      label.querySelector(".palette-name").textContent = p.name;
      input.addEventListener("change", () => applyPalette(p.id));
      pickerMenu.append(label);
    });
    corner.prepend(wrap);
    describePicker();

    pickerButton.addEventListener("click", () => openPicker(pickerMenu.hidden));
    wrap.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !pickerMenu.hidden) {
        openPicker(false);
        pickerButton.focus();
      }
    });
    document.addEventListener("pointerdown", (event) => {
      if (!pickerMenu.hidden && !wrap.contains(event.target)) openPicker(false);
    });
    wrap.addEventListener("focusout", (event) => {
      if (!pickerMenu.hidden && event.relatedTarget && !wrap.contains(event.relatedTarget)) openPicker(false);
    });
  }

  document.addEventListener("DOMContentLoaded", buildPicker);

  /* ---------- A soft cross-fade between light and dark ----------
   * The click is held back for a moment and handed to the switch inside a
   * view transition: the browser takes a picture of the page in the old
   * colours and fades it into the new ones. The look lives in css/style.css
   * under "Light and dark". Browsers that can't do this simply switch.
   */
  const canFade = () =>
    typeof document.startViewTransition === "function" &&
    Boolean(Dash.motion) &&
    Boolean(window.CSS && CSS.supports && CSS.supports("selector(:active-view-transition-type(theme))"));

  let handingOver = false;
  document.addEventListener(
    "click",
    (event) => {
      if (handingOver || !canFade()) return;
      const sw = event.target instanceof Element && event.target.closest("theme-switch");
      if (!sw) return;
      event.stopPropagation(); // hold the click; the switch gets it inside the fade
      Dash.motion.viewTransition(() => {
        holdTransitions();
        handingOver = true;
        try {
          sw.click();
        } finally {
          handingOver = false;
        }
      }, "theme");
    },
    true,
  );
})();
