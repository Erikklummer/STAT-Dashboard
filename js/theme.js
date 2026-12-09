/*
 * theme.js — the light / dark switch in the top right corner.
 *
 * The switch is <theme-switch> from https://github.com/mahozad/theme-switch
 * (a copy lives in lib/theme-switch.min.js, Apache 2.0 licence). On its own
 * it has three steps (Light, Dark, Auto). The dashboard only uses two:
 *
 *   Light  <->  Dark
 *
 * It remembers the choice in the browser and sets data-theme="light" or
 * data-theme="dark" on <html>. This file copies that to data-mode, which is
 * what the Mono Ledger colours in css/themes.css look for.
 *
 * This file adds what the dashboard needs around the switch:
 *   - Light and Dark only: a click on Dark goes straight back to Light,
 *   - a first visit starts in the computer's light or dark setting,
 *   - a name and a tooltip that say what the switch is set to,
 *   - a soft cross-fade instead of a sudden flash when the colours change,
 *   - Dash.theme.onChange(fn), so the chart can redraw in the new colours.
 *
 * It loads in <head>, before the switch, so the right colours are there from
 * the very first paint.
 */
window.Dash = window.Dash || {};

(function () {
  // The older designs are kept. The page now uses v3 "Juice" (Erik's design,
  // Dec 2026); open it with ?design=v2 for "Quiet Desk", or ?design=v1 for
  // the first one, "Mono Ledger".
  const design = (location.search.match(/[?&]design=(v[12])\b/) || [])[1];
  if (design === "v2") document.documentElement.setAttribute("data-palette", "quiet");
  if (design === "v1") document.documentElement.setAttribute("data-palette", "ledger");

  // A preview only: ?palette=slate shows the light mode in Erik's "Slate"
  // greys (Dec 2026). Without it the page looks exactly as before.
  if (/[?&]palette=slate\b/.test(location.search)) document.documentElement.setAttribute("data-tone", "slate");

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

  function save(value) {
    try {
      localStorage.setItem(KEY, value);
    } catch (e) {
      // Can't save (some private windows): it still switches for this visit.
    }
  }

  // There's no "Auto" any more. A first visit (nothing saved) starts in the
  // computer's setting, and an old "Auto" choice becomes what it showed.
  // After that the page stays light or dark until you click.
  if (saved() !== "light" && saved() !== "dark") save(darkQuery.matches ? "dark" : "light");

  function choice() {
    const value = saved();
    if (value === "light" || value === "dark") return value;
    return root.getAttribute("data-mode") || (darkQuery.matches ? "dark" : "light");
  }

  // css/themes.css picks light or dark colours from data-mode. Copy it from
  // the switch's data-theme, or (before the switch has run, or if it can't
  // load) from the saved choice.
  function syncMode() {
    const theme = root.getAttribute("data-theme");
    const mode = theme === "dark" || theme === "light" ? theme : choice();
    if (root.getAttribute("data-mode") !== mode) root.setAttribute("data-mode", mode);
  }
  syncMode();

  // What the switch says about itself: on hover, and to screen readers.
  const TEXT = {
    light: { now: "Light mode", next: "Click for dark mode" },
    dark: { now: "Dark mode", next: "Click for light mode" },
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

  Dash.theme = {
    /* Call `fn` whenever the colours switch between light and dark. */
    onChange(fn) {
      listeners.push(fn);
    },
  };

  /* ---------- The Light / Dark boxes in the sidebar (design v3) ----------
   * Two buttons instead of the round switch. A click on the one that isn't
   * picked clicks the switch for it, so the choice is saved and cross-faded
   * the same way. */
  function markBoxes() {
    const now = choice();
    document.querySelectorAll("[data-set-theme]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-set-theme") === now));
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    markBoxes();
    document.querySelectorAll("[data-set-theme]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.getAttribute("data-set-theme") === choice()) return;
        const sw = switches()[0];
        if (sw) sw.click();
      });
    });
  });
  document.addEventListener("themeToggle", () => requestAnimationFrame(markBoxes));
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) markBoxes();
  });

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

  // When the Mono Ledger fonts arrive, redraw the charts so their labels use them too.
  if (document.fonts && document.fonts.addEventListener) {
    let pending = 0;
    document.fonts.addEventListener("loadingdone", () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => listeners.forEach((fn) => fn()));
    });
  }

  /* ---------- Light and Dark only ----------
   * The switch's own order is Light -> Dark -> Auto -> Light. Just before it
   * handles a click while on Dark, its saved step is set to "Auto", so its
   * next step is Light. Its icon then needs the moon's shadow moved away,
   * which it would normally have done on the way to Auto.
   */
  function skipAuto() {
    if (saved() === "dark") save("auto");
  }

  document.addEventListener("themeToggle", (event) => {
    if (event.detail && event.detail.oldState === "auto") {
      switches().forEach((sw) => {
        const eclipse = sw.shadowRoot && sw.shadowRoot.getElementById("eclipse-anim-go");
        if (eclipse && eclipse.beginElement) eclipse.beginElement();
      });
    }
  });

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
      if (handingOver) return;
      const sw = event.target instanceof Element && event.target.closest("theme-switch");
      if (!sw) return;
      skipAuto();
      if (!canFade()) return;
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
