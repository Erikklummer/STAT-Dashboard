/*
 * glass.js — the soft light on the glass (design v2, "Quiet Desk").
 *
 * A gentle white glow on the sidebar and the chart card follows the mouse,
 * like light on frosted glass. It only runs with the Quiet Desk palette
 * (data-palette="quiet" on <html>), on screens with a mouse, and not when
 * the computer asks for less motion; then the light just rests at the top
 * left (see css/quiet-desk.css).
 */
(function () {
  const root = document.documentElement;
  if (root.getAttribute("data-palette") !== "quiet") return;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let x = 0;
  let y = 0;
  let queued = false;

  function paint() {
    queued = false;
    document.querySelectorAll(".sidebar, .line-card").forEach((el) => {
      const box = el.getBoundingClientRect();
      if (box.width === 0) return;
      const size = el.classList.contains("sidebar") ? 220 : 380;
      el.style.setProperty(
        "--glass-light",
        "radial-gradient(circle " + size + "px at " + Math.round(x - box.left) + "px " +
          Math.round(y - box.top) + "px, var(--glow), transparent 72%)"
      );
    });
  }

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!fine.matches || still.matches || event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      if (!queued) {
        queued = true;
        requestAnimationFrame(paint);
      }
    },
    { passive: true }
  );
})();
