/*
 * motion.js — the small animations that make changes easy to follow.
 *
 *   Dash.motion.reduced()        true when the computer asks for less motion
 *   Dash.motion.flip(list, fn)   rows slide from their old place to their new place
 *   Dash.motion.tween(el, ...)   a number counts smoothly from the old value to the new one
 *   Dash.motion.viewTransition() the "flow" slide between topics and tabs (View Transitions API)
 *
 * The line chart's own gliding is done by Chart.js in js/charts.js.
 * Every animation is skipped when the computer is set to reduce motion,
 * and the page works the same in browsers that can't animate.
 */
window.Dash = window.Dash || {};

(function () {
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // One duration and curve for everything that moves because the data changed,
  // so the chart, the bars, the rows and the numbers all arrive together.
  const DURATION = 420;
  const EASING = "cubic-bezier(0.23, 1, 0.32, 1)"; // strong ease-out
  const easeOut = (t) => 1 - Math.pow(1 - t, 4); // the same feel, for JavaScript

  const motion = {
    DURATION,
    reduced: () => reducedQuery.matches,

    /*
     * "FLIP": remember where each child of `container` is, run `update`
     * (which may reorder, add or remove children), then slide every child
     * from where it was to where it is now (up, down or sideways).
     */
    flip(container, update, options) {
      const instant = (options && options.instant) || motion.reduced();
      const before = new Map();
      if (!instant) {
        // Read every position first, before changing anything (no layout thrashing).
        // Hidden children (no size) count as new: they fade in if they appear.
        Array.from(container.children).forEach((el) => {
          const box = el.getBoundingClientRect();
          if (box.width || box.height) before.set(el, box);
        });
      }
      update();
      if (instant) return;
      Array.from(container.children).forEach((el) => {
        const old = before.get(el);
        // Stop a slide that's still running; its current spot was measured above.
        el.getAnimations().forEach((a) => a.id === "flip" && a.cancel());
        if (old === undefined) {
          // A new row fades in (a row that stays hidden has nothing to show).
          if (!el.getClientRects().length) return;
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASING, id: "flip" });
          return;
        }
        const now = el.getBoundingClientRect();
        const dx = old.left - now.left;
        const dy = old.top - now.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate([{ transform: "translate(" + dx + "px, " + dy + "px)" }, { transform: "none" }], {
          duration: DURATION,
          easing: EASING,
          id: "flip",
        });
      });
    },

    /*
     * Counts the text of `el` from its previous number to `to`, writing it
     * with `format(n)` on every frame. Jumps straight there when there's no
     * previous number, when `kind` changed (e.g. dollars -> percent) or
     * when motion is reduced.
     */
    tween(el, to, format, kind, options) {
      if (el._tween) cancelAnimationFrame(el._tween);
      const from = el._value;
      const sameKind = el._kind === kind;
      el._value = to;
      el._kind = kind;
      const instant = (options && options.instant) || motion.reduced();
      if (instant || !sameKind || !Number.isFinite(from) || !Number.isFinite(to) || from === to) {
        el.textContent = format(to);
        return;
      }
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / DURATION);
        el.textContent = format(from + (to - from) * easeOut(t));
        el._tween = t < 1 ? requestAnimationFrame(step) : 0;
      };
      el._tween = requestAnimationFrame(step);
    },

    /*
     * Swaps the page content inside a view transition ("flow"): the old
     * topic shoots off sideways through a strong motion blur and the new one
     * slides in from the other side. `direction` is "forward" (a topic
     * further down the sidebar, or a tab further right) or "backward".
     * With less motion it's a crossfade instead. The look lives in
     * css/style.css under "Topic transitions".
     */
    viewTransition(update, direction, done) {
      const finish = () => done && done();
      if (!document.startViewTransition) {
        update();
        finish();
        return;
      }
      let transition;
      try {
        transition = document.startViewTransition({ update, types: [direction] });
      } catch (e) {
        // Older browsers only accept a function, not { update, types }.
        transition = document.startViewTransition(update);
      }
      // A quick second click skips the running transition; that's fine.
      transition.ready.catch(() => {});
      transition.finished.finally(finish);
    },
  };

  Dash.motion = motion;
})();
