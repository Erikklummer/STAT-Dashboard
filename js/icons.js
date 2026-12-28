/*
 * icons.js — the small line drawings (glyphs) used in the sidebar and buttons.
 *
 * Each icon is drawn on a 24×24 grid with simple SVG shapes. They use the
 * text colour around them, so they turn blue when a topic is selected and
 * light in dark mode automatically.
 *
 * To give a new topic an icon, pick one of the names below in js/config.js.
 * Spare icons for future topics: bolt, heart, leaf, cap.
 */
window.Dash = window.Dash || {};

(function () {
  const ICONS = {
    // GDP: an axis with a line going up
    chart: '<path d="M4 4v16h16"/><path d="m8 15 3.5-4 3 2.5L20 7"/>',
    // Fertility: an adult and a child
    family:
      '<circle cx="9" cy="6.5" r="2.5"/><path d="M4.5 20v-3.5a4.5 4.5 0 0 1 9 0V20"/>' +
      '<circle cx="17" cy="11" r="2"/><path d="M14 20v-2a3 3 0 0 1 6 0v2"/>',
    // Housing: a house with a door
    house: '<path d="M4 10.5 12 4l8 6.5"/><path d="M6 9v11h12V9"/><path d="M10 20v-5.5h4V20"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/>',
    users:
      '<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/>' +
      '<path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.5A5.5 5.5 0 0 1 20.5 20"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
    leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19 13 11"/>',
    wallet:
      '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16" height="11" rx="2.5"/>' +
      '<path d="M16 13.5h.01"/>',
    briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="M3.5 13h17"/>',
    cap: '<path d="m2.5 9.5 9.5-4.5 9.5 4.5-9.5 4.5-9.5-4.5Z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5"/>',
    // Normal distribution: a bell curve over a baseline
    bell: '<path d="M3 19.5h18"/><path d="M3.5 18.5c3 0 4.5-1.5 5.8-6.5C10.4 7.6 11 5.5 12 5.5s1.6 2.1 2.7 6.5c1.3 5 2.8 6.5 5.8 6.5"/><path d="M12 8v11.5" stroke-dasharray="1.5 2"/>',
    // Spain: a slide on a screen, with a play mark
    slides: '<rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M12 16.5V20M8.5 20h7"/><path d="m10.5 8.2 3.6 2.3-3.6 2.3V8.2Z"/>',
    // Immigration: two curved lines running into a dot
    // Singularity: a curve that bends upward faster and faster
    curve: '<path d="M3.5 20.5h17"/><path d="M4 18.5c6.5 0 10.5-1.5 14.5-14"/><circle cx="18.5" cy="4.5" r="1.2"/>',
    flow: '<circle cx="18" cy="17" r="2.5"/><path d="M3.5 6.5c5.5 0 10 3.5 12.6 8.6"/><path d="M4 15c4-1.6 7.8-.6 11.2 1.2"/><path d="m12.7 13.9 3.4 1.2.6-3.6"/>',
    // Work time: a shopping basket
    basket: '<path d="M3.5 9.5h17l-1.8 9a1.5 1.5 0 0 1-1.5 1.2H6.8a1.5 1.5 0 0 1-1.5-1.2l-1.8-9Z"/><path d="m8 9.5 3-5.5M16 9.5l-3-5.5"/><path d="M9.5 13v3.5M14.5 13v3.5"/>',
    // Dependency ratio: a balance with a beam and two pans
    scale: '<path d="M12 4.5v15M8 19.5h8"/><path d="M5 7.5h14"/><path d="M5 7.5 2.8 13a2.3 2.3 0 0 0 4.4 0L5 7.5Z"/><path d="m19 7.5-2.2 5.5a2.3 2.3 0 0 0 4.4 0L19 7.5Z"/>',
    // Baumol's cost disease: a price tag
    tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0L3.5 12.2Z"/><circle cx="8" cy="8" r="1.4"/>',
    // Oil and Africa: an oil drop
    drop: '<path d="M12 3.5c3 4 6 7.4 6 10.8a6 6 0 0 1-12 0c0-3.4 3-6.8 6-10.8Z"/><path d="M9.2 14.5a2.9 2.9 0 0 0 2.6 2.8"/>',
    // Artillery shell production: a shell standing up
    shell: '<path d="M8 20.5V11c0-3.2 1.6-5.8 4-7.5 2.4 1.7 4 4.3 4 7.5v9.5H8Z"/><path d="M8 11.5h8M8 17.5h8"/>',
    // US Healthcare: a medical cross
    health: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6v-6Z"/>',
    // Videos: a film frame with a play mark
    film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 5v14M17 5v14M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5"/><path d="m10.5 9.5 4 2.5-4 2.5v-5Z"/>',
    // Categories (the sidebar's top level, Dec 2026). Population uses "users".
    // Economy: a stack of coins
    coins:
      '<ellipse cx="9.5" cy="6.5" rx="5.5" ry="2.5"/><path d="M4 6.5v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4"/>' +
      '<path d="M4 10.5v4c0 1.4 2.5 2.5 5.5 2.5 1 0 2-.1 2.8-.4"/><ellipse cx="16" cy="15" rx="4.5" ry="2"/>' +
      '<path d="M11.5 15v3c0 1.1 2 2 4.5 2s4.5-.9 4.5-2v-3"/>',
    // Niche: a compass
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    // Singularity index: a computer chip
    chip:
      '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/>' +
      '<path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/>',
    // Pre-made: a line going down
    trendDown: '<path d="M3.5 7 9.5 13l4-4 7 7"/><path d="M20.5 11v5h-5"/>',
    globe:
      '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z"/>',

    // Interface icons
    // A folded map (Denmark maps).
    map: '<path d="m3.5 6.5 5.7-2.5 5.6 2.5 5.7-2.5v13.5l-5.7 2.5-5.6-2.5-5.7 2.5V6.5Z"/><path d="M9.2 4v13.5M14.8 6.5V20"/>',
    // Four corners: show everything again.
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    // Two arrows pulling apart: open the full screen graph.
    expand: '<path d="M14 4h6v6M20 4l-6.5 6.5"/><path d="M10 20H4v-6M4 20l6.5-6.5"/>',
    // A gear: a graph's settings.
    gear:
      '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18"/><circle cx="12" cy="12" r="6"/>',
    minus: '<path d="M6 12h12"/>',
    close: '<path d="M7 7l10 10M17 7 7 17"/>',
    plus: '<path d="M12 6v12M6 12h12"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    download: '<path d="M12 4.5v10"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
    sliders: '<path d="M3 7h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    arrowUp: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m18 13-6 6-6-6"/>',
    flat: '<path d="M5 12h14"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    sort: '<path d="m8 9 4-4 4 4"/><path d="m16 15-4 4-4-4"/>',
    play: '<path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor"/>',
    pause: '<path d="M9 6v12M15 6v12" stroke-width="2.5"/>',
    swap: '<path d="M5 9h13l-3.5-3.5"/><path d="M19 15H6l3.5 3.5"/>',
  };

  // Returns the SVG text for an icon, ready to put in innerHTML.
  Dash.icon = function (name, className) {
    const body = ICONS[name] || ICONS.chart;
    return (
      '<svg class="icon ' +
      (className || "") +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body +
      "</svg>"
    );
  };
})();
