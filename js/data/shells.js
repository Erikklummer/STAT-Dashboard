/*
 * data/shells.js — the numbers of the "Artillery shell production" pages
 * (js/shells.js): World War I next to today. Collected in December 2026 and
 * typed in by hand. Everything is in MILLIONS of shells.
 *
 * WORLD WAR I. Nobody kept one common count, so each country has its own
 * source and its own small print (note):
 *   France   Production by year, imports left out: Wikipedia, "French artillery
 *            during World War I" (table without a footnote). Checked against
 *            Ayres 1919: 149.8m complete rounds from Apr 1917 to Nov 1918,
 *            which fits these years; and "about 300 million fired".
 *            155 mm: 45,000 a day in 1918 (GlobalSecurity, French Arms
 *            Production); 210m of 75 mm and 32m of 155 mm in the whole war
 *            (Le Naour, Dictionnaire de la Grande Guerre, via Guichet du Savoir).
 *   Britain  StrategyPage CIC 55c, British munitions production. Checked:
 *            76 million in 1917 (Western Front Association); Ayres 121.7m from
 *            Apr 1917 to Nov 1918. Almost a third of "British" shells came
 *            from Canada in 1917 (Canadian War Museum).
 *   Germany  No production by year found. These are shells FIRED (77, 105,
 *            150, 100 and 210 mm): Kirillov-Gubetskiy, "Modern artillery",
 *            who gives over 300m for all calibres in the war. Production is
 *            said to have grown from 0.343m to 11m a month (Salavrakos 2014).
 *   Russia   1915 and 1916: Barsukov, all calibres, imports left out, via
 *            Barabanov. War total = 54m of 76 mm (Eremin) + 11.5m heavy
 *            (Barsukov). 1914 = 0.516m of 76 mm + about 0.16m heavy.
 *            1917 = what is left of the total (worked out here).
 *   Austria-Hungary  Wegs 1979, in 1914-1918-online: 0.3 / 1.3 / 2 / 1.4 /
 *            0.75 million a month, times 5, 12, 12, 12 and 10 months.
 *   Italy    About 65m in the whole war: parliamentary inquiry into war
 *            spending, via Segreto 1982. No numbers by year.
 *   USA      Ayres 1919: 17.26m complete rounds, Apr 1917 to Nov 1918;
 *            17.23m in the 12 months of 1918.
 *
 * TODAY. See the note of each entry. Capacity (what factories could make) is
 * not the same as what they did make: the EU only publishes capacity.
 */
window.Dash = window.Dash || {};

Dash.SHELLS_DATA = {
  // side: "allies" or "central". years: 1914..1918. total: the whole war.
  // best: [year, value] of the busiest year with numbers.
  ww1: [
    { id: "fra", name: "France", side: "allies", years: [3.396, 24.152, 80.319, 101.341, 70.588], total: 279.8, best: [1917, 101.341], note: "Made in France, all sizes" },
    { id: "gbr", name: "Britain", side: "allies", years: [0.5, 6, 45.7, 76.2, 67.3], total: 195.7, best: [1917, 76.2], note: "All sizes. Almost a third came from Canada in 1917" },
    { id: "rus", name: "Russian Empire", side: "allies", years: [0.676, 9.568, 30.975, 24.281, null], total: 65.5, best: [1916, 30.975], note: "Made in Russia, all sizes. 1917 is worked out from the war total; Russia left the war after the 1917 revolution" },
    { id: "ita", name: "Italy", side: "allies", years: null, total: 65, best: null, note: "All sizes, May 1915 to 1918. No numbers by year" },
    { id: "usa", name: "United States", side: "allies", years: null, total: 17.26, best: [1918, 17.23], note: "Complete rounds, Apr 1917 to Nov 1918. The US army mostly fired French shells" },
    { id: "deu", name: "Germany", side: "central", years: [9.44, 29.81, 53.77, 81.98, 100.16], total: 300, best: [1918, 100.16], fired: true, note: "Shells fired, not made: no production by year was found. The total is \"over 300 million\" for all sizes; the years count the five main sizes" },
    { id: "aut", name: "Austria-Hungary", side: "central", years: [1.5, 15.6, 24, 16.8, 7.5], total: 65.4, best: [1916, 24], note: "Monthly averages times the months at war" },
  ],

  // One full year today.
  today: [
    { id: "rus", name: "Russia", year: 2025, v: 7.0, big: 3.4, what: "2025, made", note: "Shells, mortar rounds and rockets of 100 mm and up; 3.4 million are howitzer shells (122, 152 and 203 mm). Estonian intelligence estimate" },
    { id: "ukr", name: "Ukraine", year: 2024, v: 2.4, big: null, what: "2024, made", note: "Shells and mortar rounds of all sizes, says President Zelenskyy" },
    { id: "eu", name: "EU", year: 2026, v: 2.0, big: 2.0, what: "2026, capacity", note: "What EU factories can make of 155 mm shells, says the EU. Outside estimates have been lower" },
    { id: "prk", name: "North Korea", year: 2026, v: 1.5, range: [1, 2], big: null, what: "2026, capacity", note: "Ukrainian military intelligence, July 2026: between 1 and 2 million shells a year. The size is not given. North Korea publishes no numbers" },
    { id: "usa", name: "United States", year: 2026, v: 0.432, big: 0.432, what: "March 2026 pace", note: "36,000 shells of 155 mm a month. The goal was 100,000 a month by October 2025" },
    { id: "fra", name: "France", year: 2026, v: 0.06, big: 0.06, what: "2026, capacity", note: "155 mm shells from KNDS, the main French maker. Also part of the EU's number" },
  ],

  // France's 155 mm shells: 45,000 a day in 1918, as a full year.
  france155: { perDay: 45000, v: 16.425, war: 32 },

  // The EU's yearly capacity for 155 mm shells: [date, millions, who says so].
  euOfficial: [
    [2022.12, 0.3, "Feb 2022", "EU defence commissioner Kubilius, looking back in 2025"],
    [2024.04, 1.0, "Jan 2024", "European Commission"],
    [2026.15, 2.0, "Feb 2026", "Kubilius: \"more than two million\" a year"],
  ],
  euOutside: [
    [2023.1, 0.23, "Early 2023", "Centre for Eastern Studies (OSW), Warsaw"],
    [2023.95, 0.6, "Dec 2023", "Estonian Ministry of Defence"],
    [2024.45, 0.58, "June 2024", "a source in the shell industry, to RFE/RL"],
  ],
  // Russia, one number per year, put in the middle of the year (no 2022 number).
  russia: [
    [2021.5, 0.4, "2021", "Estonian intelligence"],
    [2023.5, 3.5, "2023", "Estonian intelligence"],
    [2024.5, 4.5, "2024", "Estonian intelligence"],
    [2025.5, 7.0, "2025", "Estonian intelligence"],
  ],
  // The US: monthly pace of 155 mm shells times 12.
  usa: [
    [2022.0, 0.168, "Before 2022", "14,000 a month, Pentagon inspector general"],
    [2026.2, 0.432, "Mar 2026", "36,000 a month, Pentagon inspector general"],
  ],

  // North Korea: only one estimate, a range, so no growth over time.
  // (Ukrainian military intelligence via Kyiv Post, 8 July 2026. It also gives
  // "a minimum" of 30,000 to 50,000 a month. A South Korean expert said about
  // 2 million a year of 152 mm in 2023, via Wikipedia. State media claimed four
  // times the usual output in May 2025, without numbers.)
  northKorea: [
    [2026.52, 2, "July 2026, high end", "Ukrainian military intelligence"],
    [2026.52, 1, "July 2026, low end", "Ukrainian military intelligence"],
  ],

  // Shell makers in the EU: [2025, 2026, later], later = [value, year].
  makers: [
    { name: "CSG (Czechia, Slovakia)", y2025: 0.55, y2026: 0.85, later: [1.1, "2027"], note: "All large sizes, not only 155 mm" },
    { name: "Rheinmetall, new Unterlüß plant (Germany)", y2025: 0.025, y2026: 0.14, later: [0.35, "2027"], note: "One plant. The whole group aims for up to 1.1 million by 2030" },
    { name: "KNDS (France)", y2025: null, y2026: 0.06, later: [0.15, "2029"], note: "155 mm. It was 30,000 a year in 2022" },
    { name: "Poland", y2025: 0.03, y2026: null, later: [0.2, "about 2027"], note: "155 mm, the prime minister's numbers from August 2025" },
  ],
};
