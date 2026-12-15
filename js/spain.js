/*
 * spain.js — the "Spain" topic: a click-through slide show about Spain's
 * economy right now and looking forward, built from Erik's outline
 * ("Spanien fortællingen"). The slides are in Danish, like the outline.
 *
 * How to use it: click anywhere on a slide for the next one. The arrow keys,
 * space and the buttons under the slides work too, and F shows it full screen.
 *
 * How it is built:
 *   DATA      every number on the slides, with where it comes from
 *   SOURCES   the list on the last slide
 *   helpers   small tools for building HTML/SVG and animating it
 *   charts    the chart types the slides use (lines, bars, dots, people…)
 *   SLIDES    one entry per slide, in order. Each has a build() that returns
 *             the slide's element and a draw(animate) that draws its charts
 *             (called again without animation when the window is resized)
 *   deck      the slide show itself: clicks, keys, transitions, progress
 *
 * Chapter buttons and contents are derived from SLIDES.
 * The palette is scoped to the deck in css/spain-cartesian.css.
 * All motion is skipped when the computer asks for reduced motion.
 */
window.Dash = window.Dash || {};

(function () {
  "use strict";

  /* =====================================================================
   * DATA (fetched 30 November 2026 unless noted)
   * ===================================================================== */

  // Countries in Erik's spreadsheets (beskaeftigelse-bnp-indeks / bnp-pr-indbygger).
  const COUNTRIES = [
    { code: "ES", name: "Spanien" },
    { code: "EU", name: "EU27" },
    { code: "DK", name: "Danmark" },
    { code: "DE", name: "Tyskland" },
    { code: "FR", name: "Frankrig" },
    { code: "IT", name: "Italien" },
    { code: "UK", name: "Storbritannien" },
  ];
  const nameOf = (code) => COUNTRIES.find((c) => c.code === code).name;

  const DATA = {
    years8: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],

    // Real GDP, index 2019 = 100. Eurostat nama_10_gdp + namq_10_gdp, UK: ONS. 2026 = estimate from Q1–Q3.
    gdpIndex: {
      ES: [100, 89.06, 95.01, 101.06, 103.45, 107.25, 110.03, 112.91],
      EU: [100, 94.49, 100.53, 104.15, 104.6, 106.08, 107.58, 108.96],
      DK: [100, 98.22, 104.6, 105.07, 106.25, 110.36, 114.17, 119.37],
      DE: [100, 95.97, 99.77, 101.63, 100.6, 100.6, 100.83, 101.76],
      FR: [100, 92.56, 98.93, 101.62, 103.28, 104.83, 105.67, 106.02],
      IT: [100, 91.28, 99.69, 104.58, 105.63, 106.75, 107.41, 108.35],
      UK: [100, 89.95, 97.62, 102.52, 102.97, 104.12, 105.38, 106.84],
    },

    // Real GDP per person, index 2019 = 100 (Eurostat nama_10_pc, UK: ONS). 2026 = estimate.
    gdpPcIndex2026: { ES: 106.69, EU: 107.2, DK: 114.95, DE: 100.3, FR: 103.22, IT: 109.79, UK: 102.22 },

    // Employment rate, 20–64-year-olds, % (Eurostat lfsi_emp_a / lfsi_emp_q; UK: ONS LF24, 16–64). 2026 = Q1–Q2.
    employment: {
      ES: [68, 65.7, 67.5, 69.3, 70.5, 71.4, 72.4, 72.9],
      EU: [72.7, 71.7, 73, 74.6, 75.3, 75.7, 76.1, 76.4],
      DK: [78.3, 77.8, 79, 80.1, 79.8, 80.2, 79.8, 79.5],
      DE: [79.7, 78.3, 79.6, 80.8, 81.1, 81.1, 81.1, 81.5],
      FR: [72.2, 72, 73.1, 74, 74.3, 75, 75.4, 75.2],
      IT: [63.5, 61.9, 62.7, 64.8, 66.3, 67.1, 67.6, 68.1],
      UK: [76.1, 75.1, 74.8, 75.1, 75.1, 74.8, 75.1, 75.1],
    },

    // Spain, unemployment by month from Jan 2019 to Sep 2026, seasonally adjusted (Eurostat une_rt_m).
    youthStart: [2019, 0],
    youth: [34.3, 34.4, 34, 33.2, 33.1, 32.5, 32.4, 32.3, 31.7, 31.1, 30.7, 30.7, 31.6, 31.9, 33.9, 37.2, 39.4, 41.9, 41.6, 41.9, 41, 40.4, 40, 40.2, 39, 38.6, 38.1, 39.4, 38.5, 36.9, 33.8, 31.5, 30.6, 31.5, 31.6, 31.1, 30.1, 29.4, 29.5, 29.3, 28.5, 29.6, 29.8, 30.9, 30.6, 29.7, 29.4, 29.3, 29.4, 29.6, 29.2, 28.3, 28.3, 28, 28, 27.9, 28.4, 29.1, 29.1, 28.7, 28, 27.3, 26.7, 26.7, 26.7, 26.7, 27, 26.6, 26.1, 25.6, 25.4, 25.7, 26.2, 26.2, 26, 24.8, 24.6, 24.6, 25.1, 25.1, 24.7, 24.1, 23.6, 23.7, 24, 24.3, 24.3, 24, 24, 23.4, 22.8, 22.7, 22.8],
    allUnemp: [14.3, 14.2, 14.2, 14.2, 14.3, 14.2, 14.2, 14.1, 14, 14, 13.9, 13.8, 13.8, 13.6, 14.5, 15.3, 15.5, 16, 16.2, 16.5, 16.4, 16.3, 16.2, 16.2, 15.9, 15.7, 15.5, 15.7, 15.7, 15.6, 15.2, 14.8, 14.3, 13.9, 13.5, 13.3, 13.3, 13.2, 13.3, 13.2, 12.9, 12.9, 12.7, 12.8, 12.9, 13.1, 13.2, 13.2, 13.1, 12.9, 12.5, 12.1, 12, 11.9, 12, 12, 12, 12, 12, 11.9, 11.9, 11.7, 11.7, 11.6, 11.6, 11.5, 11.4, 11.3, 11.1, 10.9, 10.8, 10.8, 10.8, 10.8, 10.8, 10.6, 10.6, 10.6, 10.6, 10.5, 10.4, 10.2, 10.1, 10.2, 10.3, 10.3, 10.3, 10.2, 10.2, 10.2, 10.2, 10.2, 10.3],
    // Youth unemployment (under 25) 2026, average Jan–Sep (Eurostat une_rt_m; UK: ONS 16–24).
    youth2026: { ES: 23.6, FR: 21.3, IT: 19.1, UK: 15.8, EU: 15.5, DK: 14.5, DE: 7.6 },

    // 25–34-year-olds living with at least one parent, % (Eurostat ilc_lvps08, EU-SILC).
    homeYears: [2019, 2020, 2021, 2022, 2023, 2024, 2025],
    atHome: { ES: [46.4, 46.8, 46, 46.3, 45.7, 48.3, 50.2], DK: [4, 3.1, 4, 3.7, 3.4, 3.5, 3.9] },
    // Estimated average age of leaving the parental household, 2025 (Eurostat yth_demo_030).
    leaveHome: { ES: 30.2, DK: 21.8 },

    // Population change, Spain, 1960–2025 (Eurostat demo_gind): natural change (births − deaths)
    // and net migration (incl. statistical adjustment).
    popStart: 1960,
    natural: [397869, 395164, 384456, 392983, 427580, 406144, 397425, 403466, 387591, 366945, 380895, 368685, 391940, 376202, 393123, 371185, 378449, 362033, 340111, 310779, 281674, 239622, 229051, 182783, 173872, 143766, 128237, 116709, 99482, 83638, 68283, 58298, 65232, 46125, 31906, 17242, 11177, 19514, 4682, 9028, 37241, 47733, 51642, 58076, 83608, 79755, 111904, 107889, 134305, 110508, 105018, 84536, 52226, 35840, 32342, -1976, 503, -30772, -54326, -57355, -151812, -112326, -133250, -113590, -116056, -121094],
    migration: [-141869, -82664, -128725, -102144, -93330, -50200, -95566, 94182, -24865, -73832, 72137, -989, 322, 492, -1042, 5865, 4325, 2845, 1531, 442, 6775, 6862, -20773, -20035, -18942, -20400, -21380, -23183, -28760, -32711, -40094, 111622, 147466, 148330, 149331, 151406, 151778, 152606, 155437, 157586, 158122, 322000, 740918, 661537, 665279, 633878, 662791, 776384, 436029, 136838, 75537, 66509, -142555, -252746, -102364, -4862, 78006, 178449, 328207, 456454, 234560, 198371, 731768, 647924, 624658, 582896],

    // People born abroad, 1 January each year (INE, Estadística Continua de Población, table 59588).
    // The last point is 1 October 2026 (provisional).
    foreignBorn: [
      [2002, 2334098, 5.7], [2003, 2984094, 7.1], [2004, 3547669, 8.3], [2005, 4107226, 9.5], [2006, 4637971, 10.5],
      [2007, 5200061, 11.6], [2008, 5878919, 12.9], [2009, 6225513, 13.5], [2010, 6280064, 13.5], [2011, 6282208, 13.5],
      [2012, 6294952, 13.4], [2013, 6165635, 13.2], [2014, 5952770, 12.8], [2015, 5883891, 12.7], [2016, 5913165, 12.7],
      [2017, 6014708, 12.9], [2018, 6207509, 13.3], [2019, 6549309, 14.0], [2020, 7014753, 14.8], [2021, 7254797, 15.3],
      [2022, 7468116, 15.7], [2023, 8204206, 17.1], [2024, 8838234, 18.2], [2025, 9464210, 19.3], [2026, 10084277, 20.3],
      [2026.75, 10433091, 20.9],
    ],
    denmarkPop: 6025603, // 1 Jan 2026 (Eurostat demo_gind)

    // Barcelona city, people born abroad (municipal register, 1 January).
    // 2000: 74,169 (Oficina Municipal de Dades, via Ara 20.9.2025; "5 %" of the city, total not
    // published there, so the total here is 74,169 / 0.05 and only sizes the circle).
    // 2019: council press release 14.7.2019. 2026: Oficina Municipal de Dades, Padró report 2026.
    barcelona: [
      { label: "2000", born: 74169, total: 1483380, approx: true },
      { label: "2019", born: 433846, total: 1650358 },
      { label: "2026", born: 626924, total: 1729963 },
    ],

    // New residents vs homes finished, 2019–2025.
    // Population growth = change in population from 1 Jan to 1 Jan (Eurostat demo_gind).
    // Homes finished = free-market homes finished + publicly supported homes given final approval
    // (Ministerio de Vivienda, via Diario Siglo XXI, 2026).
    homeYears7: [2019, 2020, 2021, 2022, 2023, 2024, 2025],
    popGrowth: [399099, 82748, 86045, 598518, 534334, 508602, 461802],
    homesBuilt: [78810, 87504, 94728, 89545, 89320, 100980, 93650],

    // House prices, index 2015 = 100 (Eurostat prc_hpi_a, all dwellings). Shown as 2019 = 100.
    hpiYears: [2019, 2020, 2021, 2022, 2023, 2024, 2025],
    hpi: {
      ES: [124.71, 127.5, 132.19, 141.98, 147.69, 160.25, 180.6],
      EU: [120.4, 127.15, 137.87, 148.86, 148.44, 153.42, 161.89],
      DK: [117.13, 122.17, 136.28, 142.73, 137.34, 142.17, 152.84],
      DE: [128.7, 138.7, 154.7, 164.1, 150.3, 148, 152.7],
      FR: [110.86, 116.62, 124.13, 131.82, 131.26, 126.39, 127.26],
      IT: [98.5, 100.4, 103, 106.9, 108.3, 111.7, 116.2],
    },

    // Public pension spending, % of GDP. Actual: Eurostat spr_exp_pens (ESSPROS, all pensions).
    // Projections: European Commission, 2024 Ageing Report (via OECD Pensions at a Glance 2025).
    pensions: [
      { label: "2000", value: 9.39 },
      { label: "2019", value: 12.63 },
      { label: "2024", value: 13.19 },
      { label: "2030", value: 14.3, projected: true },
      { label: "2050", value: 17.3, projected: true },
    ],
    pensionsEU2050: 10.9,

    // People aged 65+ per 100 people aged 15–64 (old-age dependency ratio).
    // 1950: UN World Population Prospects 2024 (via Our World in Data). 1970, 2000: Eurostat demo_pjanind.
    // 2026, 2050: Eurostat population projections EUROPOP2023 (proj_23ndbi).
    oldAge: [
      { year: "1950", ratio: 10.94 },
      { year: "1970", ratio: 15.2 },
      { year: "2000", ratio: 24.1 },
      { year: "2026", ratio: 32.6, projected: true },
      { year: "2050", ratio: 59.0, projected: true },
    ],

    // Government spending by purpose, % of all government spending (Eurostat gov_10a_exp, COFOG).
    cofogStart: 1995,
    cofog: {
      old: [15, 15.7, 15.9, 15.8, 16.1, 16, 15.8, 15.9, 16, 15.5, 15.7, 15.9, 15.6, 15.3, 15.3, 16.2, 17.1, 17.2, 19.5, 20.4, 20.8, 21.7, 22.2, 22.4, 22.5, 21.2, 21.2, 21.6, 22.5, 22.8],
      edu: [9.7, 9.9, 10, 10, 10.4, 10.4, 10.4, 10.5, 10.5, 10.5, 10.3, 10.3, 10.3, 10.2, 10, 9.8, 9.6, 8.5, 8.9, 9.1, 9.3, 9.6, 9.7, 9.5, 9.5, 9, 9.1, 9.2, 9.2, 9.1],
      transport: [7.5, 6, 5.7, 6, 4.9, 5.2, 5, 5.4, 5.1, 6.8, 5.8, 5.7, 6, 5.8, 5.5, 5.8, 5.1, 3.5, 3.5, 3.6, 3.9, 3.4, 3.4, 3.9, 3.5, 3.6, 4.1, 4, 4.2, 3.9],
      police: [3, 3, 3.1, 3.1, 3.1, 2.9, 3.2, 3.1, 3.1, 3, 3.1, 3.2, 3.2, 3.1, 2.9, 3, 3, 2.6, 2.8, 2.8, 2.9, 2.9, 2.8, 2.7, 2.7, 2.5, 2.5, 2.5, 2.5, 2.4],
      defence: [3.1, 3, 3, 2.9, 2.8, 2.8, 2.8, 2.8, 2.7, 2.8, 2.8, 2.7, 2.6, 2.4, 2.2, 2.3, 2.3, 1.9, 2.1, 1.9, 2.2, 2.3, 2.2, 2, 2, 1.8, 1.9, 2.4, 2.1, 2],
      housing: [2.3, 2.3, 2.4, 2.6, 2.7, 3, 2.6, 2.7, 2.7, 2.1, 2.2, 2, 2.3, 2.6, 2.8, 1.5, 1.2, 1.1, 1, 1.1, 1.2, 1, 1, 1, 1, 0.9, 0.9, 1, 1.1, 1.1],
    },
    // 2024, % of all government spending.
    budget2024: [
      { key: "old", label: "Alderdom (pensioner m.m.)", value: 22.8 },
      { key: "health", label: "Sundhed", value: 14.2 },
      { key: "edu", label: "Uddannelse", value: 9.1 },
      { key: "interest", label: "Renter på statsgælden", value: 5.5 },
      { key: "transport", label: "Transport", value: 3.9 },
      { key: "police", label: "Politi", value: 2.4 },
      { key: "defence", label: "Forsvar", value: 2.0 },
      { key: "housing", label: "Boliger og byudvikling", value: 1.1 },
    ],

    // Median equivalised disposable income by age, euro a year (Eurostat ilc_di03, EU-SILC).
    incomeStart: 2005,
    income: {
      old: [8409, 8741, 9594, 11966, 13118, 13167, 12858, 13497, 13527, 13617, 13497, 13832, 13972, 14240, 14966, 16071, 16363, 16947, 18604, 20055, 21409],
      work: [11401, 12149, 12667, 15016, 15794, 15595, 14656, 14403, 14011, 13602, 13638, 13978, 14631, 15237, 15343, 16529, 16216, 17284, 18820, 19814, 20828],
      young: [10700, 11149, 12000, 13424, 14526, 13937, 12924, 12119, 11830, 11313, 11199, 11628, 12538, 12726, 13359, 14085, 14388, 15332, 16933, 18338, 19338],
    },

    // Consumption per adult equivalent (PPS) by age of the household's reference person
    // (Eurostat hbs_exp_t135, Household Budget Survey). Shown relative to all households.
    hbsYears: [1988, 1994, 1999, 2005, 2010, 2015, 2020],
    hbs: {
      all: [7459, 9742, 10123, 13940, 17858, 18388, 16998],
      u30: [8139, 10431, 10163, 14786, 16504, 17180, 16660],
      a30: [7936, 10468, 11049, 14629, 17812, 18024, 16422],
      a45: [7077, 10089, 10650, 14966, 18909, 18532, 16832],
      o60: [7304, 8846, 8588, 12628, 17263, 18679, 17554],
    },

    // Voting intention by country of birth, % of those who name a party. Read off the chart in
    // Erik's outline (original source not given); printed numbers kept, the rest estimated from bar widths.
    parties: [
      { key: "left", label: "Sumar / venstre" },
      { key: "psoe", label: "PSOE" },
      { key: "reg", label: "Regionale partier" },
      { key: "other", label: "Andre" },
      { key: "pp", label: "PP" },
      { key: "vox", label: "Vox" },
    ],
    voting: [
      { name: "Marokko", n: "281.904", v: [3, 69, 3, 6, 16, 3] },
      { name: "Colombia", n: "296.689", v: [7, 44, 1, 4, 22, 22] },
      { name: "Ecuador", n: "330.975", v: [5, 41, 1, 8, 23, 22] },
      { name: "Andre lande", n: "1.373.302", v: [7, 39, 5, 5, 26, 18] },
      { name: "Født i udlandet i alt", n: "2.866.432", v: [7, 38, 4, 4, 27, 20], total: true },
      { name: "Cuba", n: "150.637", v: [4, 37, 0, 7, 24, 28] },
      { name: "Argentina", n: "186.263", v: [12, 32, 6, 3, 22, 25] },
      { name: "Født i Spanien", n: "32.490.651", v: [8, 29, 9, 4, 32, 18], total: true },
      { name: "Venezuela", n: "246.662", v: [4, 14, 2, 3, 47, 30] },
    ],
  };

  const SOURCES = [
    ["Realt BNP og BNP pr. indbygger", "Eurostat nama_10_gdp, namq_10_gdp, nama_10_pc; UK: ONS. 2026 er skøn ud fra 1.–3. kvartal."],
    ["Beskæftigelse", "Eurostat lfsi_emp_a og lfsi_emp_q (20–64 år); UK: ONS LF24 (16–64 år)."],
    ["Ungdomsarbejdsløshed", "Eurostat une_rt_m og une_rt_a, sæsonkorrigeret."],
    ["Unge, der bor hjemme", "Eurostat ilc_lvps08 (EU-SILC) og yth_demo_030. Brud i serien i 2021."],
    ["Befolkningstilvækst", "Eurostat demo_gind (fødselsoverskud og nettoindvandring)."],
    ["Født i udlandet", "INE, Estadística Continua de Población, tabel 59588 (hele landet) og 59592 (provinser, 1. oktober 2026)."],
    ["Barcelona", "Ajuntament de Barcelona, Padró Municipal (1. januar 2019 og 2026). 2000: Oficina Municipal de Dades via Ara (20.9.2025)."],
    ["Nye boliger", "Ministerio de Vivienda (færdigmeldte boliger), via Diario Siglo XXI; Banco de España, Informe Anual 2025."],
    ["Boligpriser", "Eurostat prc_hpi_a."],
    ["Pensionsudgifter", "Eurostat spr_exp_pens (ESSPROS); fremskrivning: Europa-Kommissionen, 2024 Ageing Report, via OECD Pensions at a Glance 2025."],
    ["Ældre pr. person i arbejdsalderen", "FN, World Population Prospects 2024 (via Our World in Data); Eurostat demo_pjanind og proj_23ndbi (EUROPOP2023)."],
    ["Offentlige udgifter efter formål", "Eurostat gov_10a_exp (COFOG). Idé: John Burn-Murdoch, Financial Times."],
    ["Indkomst efter alder", "Eurostat ilc_di03 (EU-SILC, median ækvivaleret disponibel indkomst)."],
    ["Forbrug efter alder", "Eurostat hbs_exp_t135 (Household Budget Survey). Idé: John Burn-Murdoch, Financial Times."],
    ["Stemmeintention efter fødeland", "Grafik fra sociale medier; den oprindelige kilde er ikke angivet. Tallene er aflæst og afrundet."],
    ["Skærmbilleder og video", "TV 2. Videoklip med Irene Montero med engelske undertekster fra Visegrad24."],
  ];

  /* =====================================================================
   * Helpers
   * ===================================================================== */

  const NS = "http://www.w3.org/2000/svg";
  const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
  const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const reduced = () => (Dash.motion ? Dash.motion.reduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // While a slide draws, `live` says whether to animate. Charts are always drawn in their
  // final state; the animations only play "from" a starting look, so nothing breaks without them.
  let live = false;
  // Every running animation and counter of the slide on screen, so they can be stopped.
  let running = [];

  function setAttrs(node, attrs) {
    if (!attrs) return node;
    for (const key of Object.keys(attrs)) {
      const value = attrs[key];
      if (value == null || value === false) continue;
      if (key === "style" && typeof value === "object") {
        for (const prop of Object.keys(value)) node.style.setProperty(prop, value[prop]);
      } else if (key === "html") node.innerHTML = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    return node;
  }
  function append(node, kids) {
    kids.flat(Infinity).forEach((k) => k != null && k !== false && node.append(k.nodeType ? k : document.createTextNode(String(k))));
    return node;
  }
  const h = (tag, attrs, ...kids) => append(setAttrs(document.createElement(tag), attrs), kids);
  const s = (tag, attrs, ...kids) => append(setAttrs(document.createElementNS(NS, tag), attrs), kids);

  // Danish numbers: 12,9 and 2.671.148
  const nf = (v, d = 1) => Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });
  const sum = (list) => list.reduce((a, b) => a + b, 0);

  // Plays a Web Animation if this draw animates. The element already has its final look.
  function play(node, frames, opts) {
    if (!live || !node.animate) return null;
    const a = node.animate(frames, Object.assign({ duration: 900, easing: EASE, fill: "backwards" }, opts));
    running.push(a);
    return a;
  }

  // A line that draws itself from start to end.
  function drawLine(path, opts) {
    if (!live) return;
    // A dashed line can't draw itself with a dash offset, so it is uncovered from left to right instead.
    const dash = getComputedStyle(path).strokeDasharray;
    if (dash && dash !== "none") return wipeIn(path, opts);
    const length = path.getTotalLength();
    if (!length) return;
    path.style.strokeDasharray = length + " " + length;
    const a = play(path, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], Object.assign({ duration: 1600, easing: EASE_IN_OUT }, opts));
    if (a) a.onfinish = () => (path.style.strokeDasharray = "");
    else path.style.strokeDasharray = "";
  }

  function wipeIn(path, opts) {
    const svg = path.ownerSVGElement;
    if (!svg) return;
    const b = path.getBBox();
    const pad = 8;
    const id = "spw" + Math.random().toString(36).slice(2, 9);
    const rect = s("rect", { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad });
    svg.append(s("clipPath", { id }, rect));
    path.setAttribute("clip-path", `url(#${id})`);
    play(rect, [{ width: "0px" }, { width: b.width + 2 * pad + "px" }], Object.assign({ duration: 1600, easing: EASE_IN_OUT }, opts));
  }

  // A number that counts up to its value.
  function countTo(node, to, opts) {
    const o = Object.assign({ from: 0, d: 1, duration: 1400, delay: 0, prefix: "", suffix: "" }, opts);
    const set = (v) => (node.textContent = o.prefix + nf(v, o.d) + o.suffix);
    set(to);
    if (!live) return;
    set(o.from);
    const t0 = performance.now() + o.delay;
    const job = { cancelled: false, cancel() { this.cancelled = true; set(to); } };
    running.push(job);
    const tick = (now) => {
      if (job.cancelled) return;
      const t = Math.min(1, Math.max(0, (now - t0) / o.duration));
      set(o.from + (to - o.from) * easeOut(t));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Runs fn(progress 0→1) over `duration` ms after `delay`, then fn(1). Skipped (fn(1) only) without motion.
  function tween(duration, fn, delay = 0, ease = (t) => t) {
    if (!live) return fn(1);
    fn(0);
    const t0 = performance.now() + delay;
    const job = { cancelled: false, cancel() { this.cancelled = true; fn(1); } };
    running.push(job);
    const tick = (now) => {
      if (job.cancelled) return;
      const t = Math.min(1, Math.max(0, (now - t0) / duration));
      fn(ease(t));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function stopAll() {
    const list = running;
    running = [];
    list.forEach((a) => {
      try {
        if (a.finish) a.finish();
        else a.cancel();
      } catch (e) {
        /* already gone */
      }
    });
  }

  const linear = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

  // An SVG the size of `box`, with room around the plot for labels.
  function frame(box, pad) {
    const W = Math.max(120, Math.round(box.clientWidth));
    const H = Math.max(40, Math.round(box.clientHeight));
    const svg = s("svg", { class: "sp-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" });
    box.replaceChildren(svg);
    const p = Object.assign({ l: 44, r: 16, t: 16, b: 30 }, pad);
    return { svg, W, H, l: p.l, r: W - p.r, t: p.t, b: H - p.b, small: W < 520 };
  }

  // Horizontal grid lines with labels on the left.
  function yGrid(f, ticks, y, fmt, opts) {
    const o = opts || {};
    const g = s("g", { class: "sp-grid" });
    ticks.forEach((v, i) => {
      g.append(
        s("line", { x1: f.l, x2: f.r, y1: y(v), y2: y(v), class: v === o.zero ? "sp-zero" : null }),
        s("text", { x: f.l - 8, y: y(v), class: "sp-tick", "text-anchor": "end", "dominant-baseline": "middle" }, fmt(v)),
      );
      play(g.lastChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 100 + i * 40 });
    });
    f.svg.append(g);
    return g;
  }

  // Year labels along the bottom.
  function xLabels(f, values, x, fmt) {
    const g = s("g", { class: "sp-xlabels" });
    // Too tight for every label: show every other one, keeping the last.
    if ((f.r - f.l) / values.length < 46) values = values.filter((v, i) => (values.length - 1 - i) % 2 === 0);
    values.forEach((v) => g.append(s("text", { x: x(v), y: f.b + 20, class: "sp-tick", "text-anchor": "middle" }, fmt ? fmt(v) : String(v))));
    f.svg.append(g);
    play(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 200 });
    return g;
  }

  // Moves labels apart so none overlap (each is {y}); keeps them inside top..bottom.
  function spread(labels, gap, top, bottom) {
    const list = labels.slice().sort((a, b) => a.y - b.y);
    for (let i = 1; i < list.length; i++) if (list[i].y - list[i - 1].y < gap) list[i].y = list[i - 1].y + gap;
    const over = list.length ? list[list.length - 1].y - bottom : 0;
    if (over > 0) {
      list[list.length - 1].y -= over;
      for (let i = list.length - 2; i >= 0; i--) if (list[i + 1].y - list[i].y < gap) list[i].y = list[i + 1].y - gap;
    }
    if (list.length && list[0].y < top) {
      const shift = top - list[0].y;
      list.forEach((l) => (l.y += shift));
    }
    return labels;
  }

  const pathOf = (points) => points.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");

  // A small person: head and shoulders on a 24×24 grid.
  const PERSON = "M12 2.5a4 4 0 1 1 0 8a4 4 0 1 1 0-8ZM3.5 22v-2.5a8.5 7 0 0 1 17 0V22Z";
  // An older person with a walking stick.
  const ELDER = "M11 2.5a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2ZM3.5 22v-2.8a7.5 7 0 0 1 14.6-2.2V22ZM19.6 13.2l1.4.4-2 8.4h-1.5Z";

  // A row of `count` icons (the last one cut to the fraction left over).
  function iconRow(count, opts) {
    const o = Object.assign({ size: 22, gap: 4, cls: "sp-ic", path: PERSON, max: Math.ceil(count) }, opts);
    const n = Math.max(o.max, Math.ceil(count));
    const W = n * (o.size + o.gap);
    const svg = s("svg", { class: "sp-icons", width: W, height: o.size, viewBox: `0 0 ${W} ${o.size}`, "aria-hidden": "true" });
    for (let i = 0; i < n; i++) {
      const filled = Math.max(0, Math.min(1, count - i));
      const g = s("g", { transform: `translate(${i * (o.size + o.gap)},0) scale(${o.size / 24})` });
      // The inner group moves; the outer one keeps the icon's place.
      const inner = s("g", { class: "sp-ic-g" });
      inner.append(s("path", { d: o.path, class: "sp-ic-off" }));
      if (filled > 0) {
        const id = "spc" + Math.random().toString(36).slice(2, 9);
        inner.append(s("clipPath", { id }, s("rect", { x: 0, y: 0, width: 24 * filled, height: 24 })));
        inner.append(s("path", { d: o.path, class: o.cls, "clip-path": `url(#${id})` }));
      }
      g.append(inner);
      svg.append(g);
      play(inner, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], {
        duration: 500,
        delay: (o.delay || 0) + i * (o.stagger || 45),
      });
    }
    return svg;
  }

  /* =====================================================================
   * Slide building blocks
   * ===================================================================== */

  // Text that rises into place, one after another (--d is the order).
  const rise = (tag, cls, d, ...kids) => h(tag, { class: "sp-a " + (cls || ""), style: { "--d": d } }, ...kids);

  function head(o) {
    return h(
      "header",
      { class: "sp-head" },
      o.kicker ? rise("p", "sp-kicker", 0, o.kicker) : null,
      rise("h2", "sp-title", 1, o.title),
      o.sub ? rise("p", "sp-sub", 2, o.sub) : null,
    );
  }
  const source = (text) => rise("p", "sp-source", 6, "Kilde: " + text);

  // The usual slide: heading on top, a visual below, the source at the bottom.
  function chartSlide(o) {
    const box = h("div", { class: "sp-chart" });
    const body = h("div", { class: "sp-body" + (o.aside ? " sp-body--aside" : "") }, box, o.aside ? o.aside : null);
    const el = h("section", { class: "sp-slide sp-slide--chart " + (o.cls || "") }, head(o), body, o.source ? source(o.source) : null);
    return { el, draw: (anim) => o.draw(box, anim) };
  }

  // A big number that counts up, with a label under it.
  function bigStat(value, opts) {
    const o = Object.assign({ d: 1, suffix: "", label: "", cls: "", delay: 300 }, opts);
    const num = h("span", { class: "sp-big-num" });
    const el = h("div", { class: "sp-big sp-a " + o.cls, style: { "--d": o.order || 3 } }, num, o.label ? h("span", { class: "sp-big-label" }, o.label) : null);
    return { el, run: () => countTo(num, value, { d: o.d, suffix: o.suffix, prefix: o.prefix || "", from: o.from || 0, delay: o.delay, duration: o.duration || 1500 }) };
  }

  // Change in percentage points.
  const chip = (text, kind) => h("span", { class: "sp-chip sp-chip--" + (kind || "up") }, text);

  /* =====================================================================
   * SLIDES
   * ===================================================================== */

  // ---------- Cover and chapter contents ----------
  function arrow() {
    return s("svg", { width: 20, height: 20, viewBox: "0 0 24 24", "aria-hidden": "true" },
      s("path", { d: "M3 12h17m-7-7 7 7-7 7", stroke: "currentColor", "stroke-width": 1.7, fill: "none" }));
  }

  function titleSlide() {
    const el = h("section", { class: "sp-slide sp-slide--title" },
      h("div", { class: "sp-title-text" },
        h("p", { class: "sp-kicker" }, "Økonomi · November 2026"),
        h("h2", { class: "sp-hero" }, "Spanien"),
        h("p", { class: "sp-question" }, "Hvem får glæde af væksten?"),
        h("p", { class: "sp-intro" }, "Spaniens økonomi vokser hurtigere end EU’s. Alligevel bor halvdelen af de 25–34-årige stadig hos deres forældre."),
        h("button", { type: "button", class: "sp-open", onclick: next }, "Start præsentationen", arrow()),
      ),
      h("img", { class: "sp-cover", src: "media/spain/madrid.webp", alt: "Illustration af Gran Vía i Madrid" }),
    );
    return { el, draw() {} };
  }

  function chapter(label, title, sub) {
    return {
      label, chapter: true,
      build() {
        const number = chapters.findIndex(c => c.start === index) + 1;
        const end = chapters[number]?.start ?? SLIDES.length;
        const links = SLIDES.slice(index + 1, end).map((slide, i) => {
          const page = index + i + 1;
          return h("button", { type: "button", onclick: () => go(page) },
            h("span", { class: "sp-page" }, String(page + 1).padStart(2, "0")), slide.label, arrow());
        });
        const el = h("section", { class: "sp-slide sp-slide--act" },
          h("div", { class: "sp-act-inner" },
            rise("p", "sp-kicker", 0, "Del " + number + " af " + chapters.length + " · " + label),
            rise("h2", "sp-act-title", 1, title),
            rise("p", "sp-act-sub", 2, sub),
          ),
          h("nav", { class: "sp-contents", "aria-label": "Gå direkte til et emne" }, links),
        );
        return { el, draw() {} };
      },
    };
  }

  // ---------- 1. GDP bar race ----------
  function gdpRaceSlide() {
    const year = h("span", { class: "sp-race-year" }, "2019");
    const o = {
      kicker: "Realt BNP · 2019–2026 · skøn for 2026",
      title: "Spaniens BNP er vokset knap 13 % siden 2019",
      sub: "Fra 2019 til 2026 skønnes Spaniens BNP at stige med 12,9 % mod 9,0 % i EU. Kun Danmark ligger højere blandt de viste lande.",
      source: "Eurostat (nama_10_gdp, namq_10_gdp); UK: ONS. 2026* er et skøn ud fra 1.–3. kvartal.",
      draw: (box) => drawRace(box, year),
    };
    const slide = chartSlide(o);
    slide.el.querySelector(".sp-kicker").append(year);
    return slide;
  }

  function drawRace(box, yearEl) {
    const codes = COUNTRIES.map((c) => c.code);
    const rowH = Math.min(68, (box.clientHeight - 10) / codes.length);
    const list = h("div", { class: "sp-race", style: { height: rowH * codes.length + "px" } });
    box.replaceChildren(list);
    const min = -12, max = 21;
    const pct = (v) => ((v - min) / (max - min)) * 100;
    const zero = pct(0);
    const rows = {};
    codes.forEach((code) => {
      const bar = h("span", { class: "sp-race-bar" });
      const val = h("span", { class: "sp-race-val" });
      const row = h(
        "div",
        { class: "sp-race-row" + (code === "ES" ? " is-spain" : ""), style: { height: rowH + "px" } },
        h("span", { class: "sp-race-name" }, nameOf(code)),
        h("span", { class: "sp-race-track" }, h("span", { class: "sp-race-zero", style: { left: zero + "%" } }), bar, val),
      );
      list.append(row);
      rows[code] = { row, bar, val };
    });
    const years = DATA.years8;
    const show = (t) => {
      // t runs from 0 (2019) to 7 (2026)
      const i = Math.min(years.length - 2, Math.floor(t));
      const f = t - i;
      const values = codes.map((code) => {
        const a = DATA.gdpIndex[code];
        return { code, v: a[i] + (a[i + 1] - a[i]) * f - 100 };
      });
      values.sort((a, b) => b.v - a.v);
      values.forEach((item, rank) => {
        const r = rows[item.code];
        r.row.style.transform = `translateY(${rank * rowH}px)`;
        const left = Math.min(zero, pct(item.v));
        const width = Math.abs(pct(item.v) - zero);
        r.bar.style.left = left + "%";
        r.bar.style.width = width + "%";
        r.bar.classList.toggle("is-down", item.v < 0);
        r.val.textContent = (item.v >= 0 ? "+" : "−") + nf(Math.abs(item.v), 1) + " %";
        r.val.style.left = (item.v >= 0 ? pct(item.v) : zero) + "%";
      });
      const y = years[Math.min(years.length - 1, Math.round(t))];
      yearEl.textContent = y === 2026 ? "2026*" : String(y);
    };
    tween(3000, (p) => show(p * (years.length - 1)), 250);
  }

  // ---------- 2. Employment ----------
  function employmentSlide() {
    const stat = bigStat(72.9, { suffix: " %", from: 68, label: "af de 20–64-årige spaniere er i job", order: 3 });
    const aside = h("div", { class: "sp-aside" }, stat.el, h("div", { class: "sp-a", style: { "--d": 4 } }, chip("▲ +4,9 procentpoint siden 2019"), " ", h("span", { class: "sp-note" }, "Spanien har den største stigning i sammenligningen, men ligger stadig under EU’s 76,4 %.")));
    const slide = chartSlide({
      kicker: "Beskæftigelse · 20–64-årige",
      title: "Flere spaniere er kommet i arbejde",
      sub: "I 2019 havde 68 % af de 20–64-årige et job. I første halvår af 2026 var andelen steget til 72,9 %.",
      source: "Eurostat (lfsi_emp_a, lfsi_emp_q); UK: ONS (16–64 år). 2026* = gennemsnit af 1. og 2. kvartal.",
      aside,
      draw: (box) => {
        stat.run();
        drawSlope(box);
      },
    });
    return slide;
  }

  function drawSlope(box) {
    const f = frame(box, { l: 18, r: 150, t: 26, b: 34 });
    const y = linear(60, 84, f.b, f.t);
    const x0 = f.l + 30, x1 = f.r - 10;
    f.svg.append(
      s("text", { x: x0, y: f.b + 24, class: "sp-tick", "text-anchor": "middle" }, "2019"),
      s("text", { x: x1, y: f.b + 24, class: "sp-tick", "text-anchor": "middle" }, "2026*"),
      s("line", { x1: x0, x2: x0, y1: f.t, y2: f.b, class: "sp-axis" }),
      s("line", { x1: x1, x2: x1, y1: f.t, y2: f.b, class: "sp-axis" }),
    );
    const order = ["UK", "DE", "DK", "FR", "IT", "EU", "ES"];
    const labels = [];
    order.forEach((code, i) => {
      const a = DATA.employment[code];
      const spain = code === "ES";
      const p = s("path", { d: pathOf([[x0, y(a[0])], [x1, y(a[7])]]), class: "sp-slope" + (spain ? " is-spain" : code === "EU" ? " is-eu" : "") });
      f.svg.append(p);
      drawLine(p, { delay: 400 + i * 120, duration: 1100 });
      [[x0, a[0]], [x1, a[7]]].forEach(([xx, v], k) => {
        const dot = s("circle", { cx: xx, cy: y(v), r: spain ? 6 : 4, class: "sp-slope-dot" + (spain ? " is-spain" : code === "EU" ? " is-eu" : "") });
        f.svg.append(dot);
        play(dot, [{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }], { duration: 400, delay: 400 + i * 120 + k * 1000 });
      });
      labels.push({ code, y: y(a[7]), v: a[7], spain });
    });
    spread(labels, 17, f.t, f.b);
    labels.forEach((l, i) => {
      const t = s("text", { x: x1 + 12, y: l.y, class: "sp-end" + (l.spain ? " is-spain" : ""), "dominant-baseline": "middle" }, nameOf(l.code) + " " + nf(l.v, 1) + " %");
      f.svg.append(t);
      play(t, [{ opacity: 0, transform: "translateX(-8px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 1400 + i * 60 });
    });
  }

  // ---------- 3. GDP per person ----------
  // Two dots per country: growth of the whole economy (ring) and per person (dot).
  // The line between them is what population change did to each person's share.
  function perCapitaSlide() {
    return chartSlide({
      kicker: "Realt BNP · vækst 2019–2026*",
      title: "Pr. indbygger ligger Spanien lige under EU",
      sub: "Spanien har fået 2,7 mio. flere indbyggere. Fordelt på den større befolkning bliver væksten på 12,9 % til 6,7 % pr. person. I EU er den 7,2 %.",
      source: "Eurostat (nama_10_gdp, nama_10_pc, demo_gind); UK: ONS. 2026* er et skøn.",
      draw: drawPerCapita,
    });
  }

  function drawPerCapita(box) {
    const small = box.clientWidth < 560;
    const f = frame(box, { l: small ? 92 : 130, r: small ? 62 : 214, t: 40, b: 26 });
    const rows = COUNTRIES.map((c) => ({
      code: c.code,
      name: c.name,
      total: DATA.gdpIndex[c.code][7] - 100,
      per: DATA.gdpPcIndex2026[c.code] - 100,
    })).sort((a, b) => b.per - a.per);
    const x = linear(0, 20, f.l, f.r);
    const band = (f.b - f.t) / rows.length;
    const yOf = (i) => f.t + band * (i + 0.5);

    // Grid
    const grid = s("g", { class: "sp-grid" });
    (small ? [0, 10, 20] : [0, 5, 10, 15, 20]).forEach((v) => grid.append(s("line", { x1: x(v), x2: x(v), y1: f.t - 6, y2: f.b, class: v === 0 ? "sp-zero" : null }), s("text", { x: x(v), y: f.b + 18, class: "sp-tick", "text-anchor": "middle" }, v + " %")));
    f.svg.append(grid);
    play(grid, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 100 });

    // Two value columns on the right; their headings are the legend.
    // Narrow charts show only the per-person number, and the legend as one row on the left.
    const c1 = f.r + 76, c2 = small ? f.W - 2 : f.r + 190;
    const t1 = s("text", { x: c1, y: 18, "text-anchor": "end" }, "Hele økonomien");
    const t2 = s("text", { x: c2, y: 18, "text-anchor": "end", class: "is-strong" }, "Pr. indbygger");
    const legend = s("g", { class: "sp-db-legend" }, t1, t2);
    f.svg.append(legend);
    if (small) {
      setAttrs(t1, { x: 14, "text-anchor": "start" });
      setAttrs(t2, { x: 14 + t1.getComputedTextLength() + 34, "text-anchor": "start" });
      legend.append(s("circle", { cx: 5, cy: 14, r: 5, class: "sp-db-total" }), s("circle", { cx: +t2.getAttribute("x") - 9, cy: 14, r: 5.5, class: "sp-db-per" }));
    } else {
      // A ring and a dot just before each heading.
      legend.append(
        s("circle", { cx: c1 - t1.getComputedTextLength() - 10, cy: 14, r: 5, class: "sp-db-total" }),
        s("circle", { cx: c2 - t2.getComputedTextLength() - 10, cy: 14, r: 5.5, class: "sp-db-per" }),
      );
    }
    play(legend, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 200 });

    rows.forEach((r, i) => {
      const y = yOf(i);
      const es = r.code === "ES" ? " is-spain" : "";
      const down = r.per < r.total;
      const g = s("g", { class: "sp-db-row" + es });
      if (es) g.append(s("rect", { x: 0, y: y - band / 2 + 2, width: f.W, height: Math.max(0, band - 4), rx: 8, class: "sp-db-band" }));
      g.append(s("text", { x: f.l - 14, y, class: "sp-db-name", "text-anchor": "end", "dominant-baseline": "middle" }, r.name));
      const line = s("path", { d: `M${x(r.total).toFixed(1)},${y}L${x(r.per).toFixed(1)},${y}`, class: "sp-db-line " + (down ? "is-down" : "is-up") });
      const ring = s("circle", { cx: x(r.total), cy: y, r: 7, class: "sp-db-total" });
      const dot = s("circle", { cx: x(r.per), cy: y, r: es ? 9 : 7.5, class: "sp-db-per" + es });
      const v1 = s("text", { x: c1, y, class: "sp-db-val", "text-anchor": "end", "dominant-baseline": "middle" });
      const v2 = s("text", { x: c2, y, class: "sp-db-val is-strong" + es, "text-anchor": "end", "dominant-baseline": "middle" });
      g.append(...[line, ring, dot, small ? null : v1, v2].filter(Boolean));
      f.svg.append(g);

      const t0 = 150 + i * 70;
      play(g, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: t0 });
      play(ring, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 500, delay: t0 + 150, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
      countTo(v1, r.total, { d: 1, prefix: "+", suffix: " %", delay: t0, duration: 900 });
      // Then each dot travels from the whole economy to "per person", drawing its line.
      const t1 = t0 + 500;
      drawLine(line, { delay: t1, duration: 900, easing: EASE });
      play(dot, [{ transform: `translateX(${(x(r.total) - x(r.per)).toFixed(1)}px)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: "none", opacity: 1 }], { duration: 900, delay: t1 });
      countTo(v2, r.per, { from: r.total, d: 1, prefix: "+", suffix: " %", delay: t1, duration: 900 });
      play(v2, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: t1 });

    });
  }

  // ---------- 4. Youth unemployment ----------
  function youthSlide() {
    const stat = bigStat(2.2, { suffix: "×", from: 1, label: "så høj ledighed blandt unge som blandt alle", order: 3 });
    const compare = h("div", { class: "sp-mini sp-a", style: { "--d": 4 } }, h("p", { class: "sp-mini-title" }, "Ungdomsledighed · gns. januar–september 2026"));
    const codes = ["ES", "FR", "IT", "EU", "DK", "DE"];
    codes.forEach((code) => {
      const v = DATA.youth2026[code];
      compare.append(
        h(
          "div",
          { class: "sp-mini-row" + (code === "ES" ? " is-spain" : "") },
          h("span", null, nameOf(code)),
          h("span", { class: "sp-mini-track" }, h("span", { class: "sp-mini-bar", style: { width: (v / 25) * 100 + "%" } })),
          h("b", null, nf(v, 1) + " %"),
        ),
      );
    });
    const aside = h("div", { class: "sp-aside" }, stat.el, compare);
    return chartSlide({
      kicker: "Arbejdsløshed · Spanien · månedlige tal",
      title: "Ungdomsledigheden er faldet til 22,8 %",
      sub: "I september 2026 var 22,8 % af de unge under 25 år på arbejdsmarkedet ledige. For hele arbejdsstyrken var tallet 10,3 %.",
      source: "Eurostat (une_rt_m), sæsonkorrigeret. Unge = under 25 år, alle = 15–74 år.",
      aside,
      draw: (box) => {
        stat.run();
        drawYouth(box);
        compare.querySelectorAll(".sp-mini-bar").forEach((b, i) => play(b, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 900 + i * 80 }));
      },
    });
  }

  function drawYouth(box) {
    const f = frame(box, { l: 40, r: 92, t: 22, b: 30 });
    const n = DATA.youth.length;
    const x = linear(0, n - 1, f.l, f.r);
    const y = linear(0, 45, f.b, f.t);
    yGrid(f, [0, 10, 20, 30, 40], y, (v) => v + " %");
    const years = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
    xLabels(f, years, (yy) => x((yy - 2019) * 12), String);
    const young = DATA.youth.map((v, i) => [x(i), y(v)]);
    const all = DATA.allUnemp.map((v, i) => [x(i), y(v)]);
    const gap = s("path", { d: pathOf(young) + pathOf(all.slice().reverse()).replace(/^M/, "L") + "Z", class: "sp-gap" });
    f.svg.append(gap);
    play(gap, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 1400 });
    const l1 = s("path", { d: pathOf(all), class: "sp-line sp-line--all" });
    const l2 = s("path", { d: pathOf(young), class: "sp-line sp-line--young" });
    f.svg.append(l1, l2);
    drawLine(l1, { delay: 300 });
    drawLine(l2, { delay: 300 });
    // Corona peak
    const peak = DATA.youth.indexOf(Math.max(...DATA.youth));
    const note = s("g", { class: "sp-note-g" }, s("circle", { cx: x(peak), cy: y(DATA.youth[peak]), r: 4 }), s("text", { x: x(peak) + 8, y: y(DATA.youth[peak]) - 8 }, "Toppen i 2020 · 41,9 %"));
    f.svg.append(note);
    play(note, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1300 });
    const ends = [
      { y: y(DATA.youth[n - 1]), text: "Unge " + nf(DATA.youth[n - 1], 1) + " %", cls: "is-youth" },
      { y: y(DATA.allUnemp[n - 1]), text: "Alle " + nf(DATA.allUnemp[n - 1], 1) + " %", cls: "is-all" },
    ];
    ends.forEach((e) => {
      const t = s("text", { x: f.r + 8, y: e.y, class: "sp-end " + e.cls, "dominant-baseline": "middle" }, e.text);
      f.svg.append(t);
      play(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1700 });
    });
  }

  // ---------- 5. Young people living at home ----------
  function homeSlide() {
    const rowsEl = h("div", { class: "sp-home" });
    const ages = h(
      "div",
      { class: "sp-ages sp-a", style: { "--d": 5 } },
      h("p", { class: "sp-mini-title" }, "Gennemsnitlig alder ved fraflytning i 2025"),
      h("div", { class: "sp-ages-row" }, h("div", { class: "sp-age is-spain" }, h("b", { "data-n": DATA.leaveHome.ES }), h("span", null, "år i Spanien")), h("div", { class: "sp-age" }, h("b", { "data-n": DATA.leaveHome.DK }), h("span", null, "år i Danmark"))),
    );
    const el = h(
      "section",
      { class: "sp-slide sp-slide--chart" },
      head({
        kicker: "Unge, der bor hjemme · 25–34-årige",
        title: "Hver anden bor stadig hos sine forældre",
        sub: "I Spanien steg andelen af hjemmeboende 25–34-årige fra 46 % i 2019 til 50 % i 2025. I Danmark var den 4 % i begge år.",
      }),
      h("div", { class: "sp-body sp-body--home" }, rowsEl, ages),
      source("Eurostat (ilc_lvps08, EU-SILC; yth_demo_030). Eurostat har brud i serien i 2021."),
    );
    const draw = () => {
      rowsEl.replaceChildren();
      const narrow = rowsEl.clientWidth < 560;
      const size = narrow ? Math.floor((rowsEl.clientWidth - 30) / 10 - 4) : 26;
      [
        ["ES", "Spanien", DATA.atHome.ES[6]],
        ["DK", "Danmark", DATA.atHome.DK[6]],
      ].forEach(([code, name, v], k) => {
        const icons = iconRow(v / 5, { max: 20, size, gap: 4, cls: code === "ES" ? "sp-ic is-spain" : "sp-ic", delay: 300 + k * 900, stagger: 40 });
        const num = h("b", { class: "sp-home-num" });
        const row = h("div", { class: "sp-home-row" + (code === "ES" ? " is-spain" : "") }, h("div", { class: "sp-home-label" }, h("span", null, name), num), h("div", { class: "sp-home-icons" + (narrow ? " is-wrap" : "") }, icons));
        rowsEl.append(row);
        countTo(num, v, { suffix: " %", d: 1, delay: 300 + k * 900, duration: 1200 });
      });
      rowsEl.append(h("p", { class: "sp-note" }, "Hver figur er 5 % af de 25–34-årige."));
      el.querySelectorAll(".sp-age b").forEach((b, i) => countTo(b, Number(b.dataset.n), { d: 1, from: 18, delay: 1800 + i * 150, duration: 1300 }));
    };
    return { el, draw };
  }

  // ---------- 6. Population story 1960–2025 ----------
  function populationSlide() {
    return chartSlide({
      kicker: "Befolkningstilvækst · Spanien · 1960–2025 · tusinder om året",
      title: "Indvandring driver befolkningsvæksten",
      sub: "Siden 2017 er flere døde, end der er født i Spanien. Hvert år fra 2022 til 2025 flyttede over 580.000 flere til landet end fra det.",
      source: "Eurostat (demo_gind). Nettoindvandring inkl. Eurostats statistiske justering.",
      cls: "sp-slide--wide",
      draw: drawPopulation,
    });
  }

  function drawPopulation(box) {
    const f = frame(box, { l: 50, r: 14, t: 40, b: 30 });
    const n = DATA.natural.length;
    const x = linear(0, n, f.l, f.r);
    const y = linear(-520000, 1000000, f.b, f.t);
    const bw = Math.max(2, (f.r - f.l) / n - 2);
    yGrid(f, [-400000, 0, 400000, 800000], y, (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + nf(Math.abs(v) / 1000, 0), { zero: 0 });
    xLabels(f, [1960, 1970, 1980, 1990, 2000, 2010, 2020], (yy) => x(yy - DATA.popStart) + bw / 2, String);
    const legend = s(
      "g",
      { class: "sp-legend", transform: `translate(${f.l},${14})` },
      s("rect", { x: 0, y: -9, width: 12, height: 12, rx: 3, class: "sp-bar--nat" }),
      s("text", { x: 18, y: 1 }, "Fødte minus døde"),
      s("rect", { x: 150, y: -9, width: 12, height: 12, rx: 3, class: "sp-bar--mig" }),
      s("text", { x: 168, y: 1 }, "Nettoindvandring"),
    );
    f.svg.append(legend);
    const g = s("g");
    f.svg.append(g);
    for (let i = 0; i < n; i++) {
      const nat = DATA.natural[i], mig = DATA.migration[i];
      // Positive parts stack upwards from zero, negative parts downwards.
      let up = 0, down = 0;
      const col = s("g", { class: "sp-popcol" });
      [
        [nat, "sp-bar--nat"],
        [mig, "sp-bar--mig"],
      ].forEach(([v, cls]) => {
        if (!v) return;
        let y0, y1;
        if (v > 0) {
          y0 = y(up + v);
          y1 = y(up);
          up += v;
        } else {
          y0 = y(down);
          y1 = y(down + v);
          down += v;
        }
        col.append(s("rect", { x: x(i), y: y0, width: bw, height: Math.max(0.5, y1 - y0), class: cls }));
      });
      g.append(col);
      play(col, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 600, delay: 200 + i * 28 });
      col.style.transformOrigin = `0 ${y(0)}px`;
    }
    const notes = [
      { i: 4, v: 560000, text: "Babyboom" },
      { i: 47, v: 950000, text: "Indvandringsboom" },
      { i: 53, v: -420000, text: "Flere rejser ud end ind", below: true },
      { i: 65, v: 950000, text: "Ny stigning fra 2022" },
    ];
    notes.forEach((nn, k) => {
      // Narrow charts only have room for the two biggest moments.
      if (f.small && (nn.i === 4 || nn.i === 65)) return;
      const tx = Math.min(f.r - 4, Math.max(f.l + 4, x(nn.i) + bw / 2));
      const anchor = nn.i > n - 8 ? "end" : nn.i < 8 ? "start" : "middle";
      const tx2 = anchor === "end" ? x(nn.i) + bw : tx;
      const ty = nn.below ? y(nn.v) + 18 : y(nn.v) - 6;
      const t = s("text", { x: tx2, y: ty, class: "sp-annot", "text-anchor": anchor }, nn.text);
      f.svg.append(t);
      // Keep the note inside the chart.
      const bb = t.getBBox();
      if (bb.x + bb.width > f.W - 2) t.setAttribute("x", tx2 - (bb.x + bb.width - f.W + 2));
      else if (bb.x < 2) t.setAttribute("x", tx2 + (2 - bb.x));
      play(t, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 600 + nn.i * 28 });
    });
  }

  // ---------- 7. Born abroad ----------
  function foreignSlide() {
    const grid = h("div", { class: "sp-dots" });
    const yearEl = h("b", { class: "sp-fb-year" });
    const shareEl = h("b", { class: "sp-fb-share" });
    const countEl = h("b", { class: "sp-fb-count" });
    const spark = h("div", { class: "sp-spark" });
    const panel = h(
      "div",
      { class: "sp-fb-panel sp-a", style: { "--d": 3 } },
      h("div", { class: "sp-fb-stat" }, h("span", null, "År"), yearEl),
      h("div", { class: "sp-fb-stat is-fb" }, h("span", null, "Andel født i udlandet"), shareEl),
      h("div", { class: "sp-fb-stat" }, h("span", null, "Antal"), countEl),
      spark,
    );
    const mapBox = h("div", { class: "sp-fbmap" });
    const P = Dash.SPAIN_PROVINCES;
    const mapCol = h(
      "figure",
      { class: "sp-fbmap-col sp-a", style: { "--d": 4 } },
      h("figcaption", { class: "sp-fbmap-cap" }, "Andel født i udlandet, provins, " + P.date),
      mapBox,
      h("div", { class: "sp-fbmap-legend", "aria-hidden": "true" }, h("span", null, "5 %"), h("i"), h("span", null, "30 %+")),
    );
    const el = h(
      "section",
      { class: "sp-slide sp-slide--chart" },
      head({
        kicker: "Født i udlandet · andel af befolkningen",
        title: "Hver femte i Spanien er født i udlandet",
        sub: "Antallet steg fra 2,3 mio. i 2002 til 10,4 mio. i oktober 2026. Andelen er særlig høj ved Middelhavet, i Madrid og på øerne.",
      }),
      h("div", { class: "sp-body sp-body--fb" }, grid, panel, mapCol),
      source("INE, Estadística Continua de Población (tabel 59588), 1. januar hvert år. 2026: 1. oktober (foreløbigt). Provinser: INE tabel 59592, 1. oktober 2026."),
    );
    const draw = () => {
      grid.replaceChildren();
      const cells = [];
      for (let i = 0; i < 100; i++) {
        const c = s("svg", { viewBox: "0 0 24 24", class: "sp-dot-person", "aria-hidden": "true" }, s("path", { d: PERSON }));
        grid.append(c);
        cells.push(c);
        play(c, [{ opacity: 0, transform: "scale(0.4)" }, { opacity: 1, transform: "scale(1)" }], { duration: 400, delay: 100 + (i % 10) * 25 + Math.floor(i / 10) * 25 });
      }
      // Order to fill: from the bottom-right corner, row by row, so it grows like a tide.
      const fillOrder = cells.slice().reverse();
      const fb = DATA.foreignBorn;
      const show = (t) => {
        const pos = t * (fb.length - 1);
        const i = Math.min(fb.length - 2, Math.floor(pos));
        const k = pos - i;
        const share = fb[i][2] + (fb[i + 1][2] - fb[i][2]) * k;
        const count = fb[i][1] + (fb[i + 1][1] - fb[i][1]) * k;
        const year = t >= 1 ? "okt. 2026" : String(Math.min(2026, Math.round(fb[i][0] + (fb[i + 1][0] - fb[i][0]) * k)));
        yearEl.textContent = year;
        shareEl.textContent = nf(share, 1) + " %";
        countEl.textContent = nf(count / 1e6, 1) + " mio.";
        const filled = Math.round(share);
        fillOrder.forEach((c, j) => c.classList.toggle("is-on", j < filled));
      };
      tween(2400, show, 300);
      drawSpark(spark);
      drawFbMap(mapBox);
    };
    return { el, draw };
  }

  // Spain's provinces, coloured by the share born abroad. They colour in from the
  // lowest share to the highest while the people above fill up.
  function drawFbMap(box) {
    const P = Dash.SPAIN_PROVINCES;
    const svg = s("svg", { class: "sp-map", viewBox: `-6 -6 ${P.width + 12} ${P.height + 12}`, role: "img", "aria-label": "Kort over Spaniens provinser farvet efter andelen født i udlandet" });
    box.replaceChildren(svg);
    const tone = (share) => Math.round(8 + 88 * Math.max(0, Math.min(1, (share - 5) / 25)));
    const label = (p) => p[0] + ": " + nf((p[2] / p[1]) * 100, 1) + " % født i udlandet";
    // The Canary Islands sit in a box in the lower left, as on most maps of Spain.
    svg.append(s("rect", { x: -4, y: 448, width: 230, height: 110, rx: 10, class: "sp-map-inset" }));
    const base = s("g", { class: "sp-map-base" });
    const layer = s("g", { class: "sp-map-fill" });
    const shapes = P.list.map((p) => {
      const share = (p[2] / p[1]) * 100;
      const node = Array.isArray(p[3]) ? s("circle", { cx: p[3][0], cy: p[3][1], r: 5 }) : s("path", { d: p[3] });
      base.append(node.cloneNode());
      node.setAttribute("style", "--p:" + tone(share));
      node.append(s("title", null, label(p)));
      layer.append(node);
      return { p, share, node };
    });
    svg.append(base, layer);
    shapes
      .slice()
      .sort((a, b) => a.share - b.share)
      .forEach((sh, i) => play(sh.node, [{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 500, delay: 350 + i * 32, easing: "ease-out" }));
    // Name the highest and the lowest.
    const named = ["Alicante", "Balearerne", "Madrid", "Barcelona", "Córdoba"];
    const notes = s("g", { class: "sp-map-labels" });
    svg.append(notes);
    shapes
      .filter((sh) => named.includes(sh.p[0]))
      .forEach((sh, i) => {
        const b = sh.node.getBBox();
        const cx = b.x + b.width / 2 + (sh.p[0] === "Balearerne" ? -8 : 0);
        const cy = b.y + b.height / 2 + (sh.p[0] === "Balearerne" ? 44 : 0);
        const t = s("text", { x: cx, y: cy, "text-anchor": "middle" }, s("tspan", { x: cx, dy: "-0.2em" }, sh.p[0]), s("tspan", { x: cx, dy: "1.15em", class: "is-num" }, nf(sh.share, 1) + " %"));
        notes.append(t);
        play(t, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 2300 + i * 120 });
      });
  }

  // ---------- 7b. Barcelona: born abroad, 2000 / 2019 / 2026 ----------
  // One circle per year: grey is the whole city, teal the people born abroad
  // (areas to scale), so the teal share of the circle is the share of the city.
  function barcelonaSlide() {
    const b = DATA.barcelona;
    const times = Math.round((b[2].born / b[0].born) * 10) / 10;
    return chartSlide({
      kicker: "Barcelona by · født i udlandet · 2000, 2019 og 2026",
      title: "Over hver tredje i Barcelona er født i udlandet",
      sub: `I 2000 var omkring 5 % af byens indbyggere født i udlandet. I 2026 var andelen 36,2 %. Det svarer til ${nf(times, 1)} gange så mange personer som i 2000.`,
      source: "Ajuntament de Barcelona, Padró Municipal: 1. januar 2019 (pressemeddelelse 14.7.2019) og 1. januar 2026 (Oficina Municipal de Dades). 2000: Oficina Municipal de Dades via avisen Ara (20.9.2025), andel ca. 5 %.",
      draw: drawBarcelona,
    });
  }

  function drawBarcelona(box) {
    const b = DATA.barcelona;
    const f = frame(box, { l: 0, r: 0, t: 34, b: 0 });
    const small = f.W < 560;
    const cols = b.length;
    const colW = f.W / cols;
    const textH = small ? 74 : 96;
    const maxR = Math.max(24, Math.min(colW / 2 - (small ? 10 : 34), (f.b - f.t - textH) / 2));
    const maxTotal = Math.max(...b.map((d) => d.total));
    const rOf = (people) => maxR * Math.sqrt(people / maxTotal);
    const cy = f.t + maxR;

    // Legend
    const legend = s(
      "g",
      { class: "sp-bcn-legend" },
      s("circle", { cx: 7, cy: 12, r: 6, class: "sp-bcn-city" }),
      s("text", { x: 19, y: 16 }, "Hele byen"),
      s("circle", { cx: 107, cy: 12, r: 6, class: "sp-bcn-born" }),
      s("text", { x: 119, y: 16 }, "Født i udlandet"),
    );
    f.svg.append(legend);
    play(legend, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 100 });

    const spring = "cubic-bezier(0.34, 1.4, 0.64, 1)";
    b.forEach((d, i) => {
      const cx = colW * (i + 0.5);
      const R = rOf(d.total), r = rOf(d.born);
      const t0 = 300 + i * 1100;
      const city = s("circle", { cx, cy, r: R, class: "sp-bcn-city" });
      const born = s("circle", { cx, cy: cy + R - r, r, class: "sp-bcn-born" });
      const year = s("text", { x: cx, y: cy + maxR + (small ? 24 : 30), class: "sp-bcn-year", "text-anchor": "middle" }, d.label);
      const pct = s("text", { x: cx, y: cy + maxR + (small ? 52 : 66), class: "sp-bcn-pct", "text-anchor": "middle" });
      const count = s("text", { x: cx, y: cy + maxR + (small ? 68 : 88), class: "sp-bcn-count", "text-anchor": "middle" }, nf(d.born, 0) + (small ? "" : " personer"));
      f.svg.append(city, born, year, pct, count);
      play(city, [{ transform: "scale(0)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 700, delay: t0, easing: spring });
      play(born, [{ transform: "scale(0)" }, { transform: "none" }], { duration: 900, delay: t0 + 350, easing: spring });
      [year, count].forEach((t) => play(t, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: t0 + 150 }));
      countTo(pct, d.approx ? 5 : (d.born / d.total) * 100, { d: d.approx ? 0 : 1, prefix: d.approx ? "ca. " : "", suffix: " %", delay: t0 + 350, duration: 900 });

      // Arrow with "× n" to the next year.
      if (i < cols - 1) {
        const x1 = cx + R + 8, x2 = colW * (i + 1.5) - rOf(b[i + 1].total) - 8;
        if (x2 - x1 > 30) {
          const ay = cy;
          const arrow = s("path", { d: `M${x1},${ay}L${x2},${ay}M${x2 - 8},${ay - 6}L${x2},${ay}L${x2 - 8},${ay + 6}`, class: "sp-bcn-arrow" });
          const mult = s("text", { x: (x1 + x2) / 2, y: ay - 10, class: "sp-bcn-mult", "text-anchor": "middle" }, "×" + nf(b[i + 1].born / d.born, 1));
          f.svg.append(arrow, mult);
          drawLine(arrow, { delay: t0 + 800, duration: 500 });
          play(mult, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: t0 + 1000 });
        }
      }
    });
  }

  function drawSpark(box) {
    const f = frame(box, { l: 4, r: 6, t: 8, b: 18 });
    const fb = DATA.foreignBorn;
    const x = linear(2002, 2026.75, f.l, f.r);
    const y = linear(0, 22, f.b, f.t);
    const pts = fb.map((d) => [x(d[0]), y(d[2])]);
    const area = s("path", { d: pathOf(pts) + `L${pts[pts.length - 1][0]},${f.b}L${pts[0][0]},${f.b}Z`, class: "sp-spark-area" });
    const line = s("path", { d: pathOf(pts), class: "sp-spark-line" });
    f.svg.append(area, line, s("text", { x: f.l, y: f.b + 14, class: "sp-tick" }, "2002"), s("text", { x: f.r, y: f.b + 14, class: "sp-tick", "text-anchor": "end" }, "2026"));
    drawLine(line, { delay: 300, duration: 2400, easing: "linear" });
    play(area, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: 2300 });
  }

  // ---------- 8. New residents vs new homes ----------
  // Running totals for population growth and new homes.
  function homesSlide() {
    const people = sum(DATA.popGrowth), homes = sum(DATA.homesBuilt);
    return chartSlide({
      kicker: "Nye indbyggere og nye boliger · lagt sammen år for år · 2019–2025",
      title: "Fire nye indbyggere for hver ny bolig",
      sub: `Befolkningen er vokset med ${nf(people / 1e6, 1)} mio. siden 2019. Der er kun bygget ${nf(Math.round(homes / 1000), 0)}.000 boliger. Banco de España anslår, at der mangler omkring 750.000 boliger.`,
      source: "Eurostat (demo_gind, befolkning 1. januar); Ministerio de Vivienda (færdige boliger), via Diario Siglo XXI; Banco de España, Informe Anual 2025.",
      draw: drawHomes,
    });
  }

  function drawHomes(box) {
    const small = box.clientWidth < 560;
    const f = frame(box, { l: small ? 40 : 56, r: small ? 16 : 200, t: 20, b: 30 });
    const yrs = DATA.homeYears7;
    const run = (list) => list.reduce((acc, v) => (acc.push((acc.length ? acc[acc.length - 1] : 0) + v), acc), []);
    const ppl = run(DATA.popGrowth), hom = run(DATA.homesBuilt);
    const n = yrs.length;
    const x = linear(0, n - 1, f.l, f.r);
    const y = linear(0, 3000000, f.b, f.t);
    yGrid(f, [0, 1000000, 2000000, 3000000], y, (v) => (v ? nf(v / 1e6, 0) + " mio." : "0"), { zero: 0 });
    xLabels(f, yrs, (yy) => x(yrs.indexOf(yy)), String);

    const P = ppl.map((v, i) => [x(i), y(v)]);
    const H = hom.map((v, i) => [x(i), y(v)]);
    const gap = s("path", { d: pathOf(P) + pathOf(H.slice().reverse()).replace(/^M/, "L") + "Z", class: "sp-hgap" });
    const homesArea = s("path", { d: pathOf(H) + `L${H[n - 1][0]},${f.b}L${H[0][0]},${f.b}Z`, class: "sp-harea" });
    const lineP = s("path", { d: pathOf(P), class: "sp-hline is-people" });
    const lineH = s("path", { d: pathOf(H), class: "sp-hline is-homes" });
    const dotsP = P.map((p) => s("circle", { cx: p[0], cy: p[1], r: 4, class: "sp-hdot is-people" }));
    const dotsH = H.map((p) => s("circle", { cx: p[0], cy: p[1], r: 4, class: "sp-hdot is-homes" }));
    f.svg.append(homesArea, gap, lineH, lineP, ...dotsH, ...dotsP);

    // Draw left to right, one year at a time, like the years passing.
    const T = 2600, T0 = 500;
    const reveal = (node) => {
      if (!live) return;
      const clip = "spclip" + Math.random().toString(36).slice(2, 8);
      const rect = s("rect", { x: 0, y: 0, width: f.W, height: f.H });
      f.svg.append(s("clipPath", { id: clip }, rect));
      node.setAttribute("clip-path", `url(#${clip})`);
      play(rect, [{ width: f.l + "px" }, { width: f.r + 12 + "px", offset: 0.999 }, { width: f.W + "px" }], { duration: T, delay: T0, easing: "linear" });
    };
    [homesArea, gap].forEach(reveal);
    drawLine(lineP, { delay: T0, duration: T, easing: "linear" });
    drawLine(lineH, { delay: T0, duration: T, easing: "linear" });
    [...dotsP, ...dotsH].forEach((d, k) => play(d, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 350, delay: T0 + (T * (k % n)) / (n - 1) - 60 }));

    // End labels (wide chart) or labels inside the chart (narrow chart).
    const endP = s("text", { class: "sp-hend is-people" });
    const endH = s("text", { class: "sp-hend is-homes" });
    const subP = s("text", { class: "sp-hend-sub" }, "flere indbyggere");
    const subH = s("text", { class: "sp-hend-sub" }, "nye boliger");
    if (small) {
      [[endP, subP, x(n - 1) - 6, P[n - 1][1] - 30, "end"], [endH, subH, x(n - 1) - 6, H[n - 1][1] - 30, "end"]].forEach(([a, b, xx, yy, anchor]) => {
        setAttrs(a, { x: xx, y: yy, "text-anchor": anchor });
        setAttrs(b, { x: xx, y: yy + 15, "text-anchor": anchor });
      });
    } else {
      const ex = f.r + 14;
      setAttrs(endP, { x: ex, y: P[n - 1][1] + 2 });
      setAttrs(subP, { x: ex, y: P[n - 1][1] + 20 });
      setAttrs(endH, { x: ex, y: H[n - 1][1] - 6 });
      setAttrs(subH, { x: ex, y: H[n - 1][1] + 12 });
    }
    f.svg.append(endP, subP, endH, subH);
    countTo(endP, ppl[n - 1] / 1e6, { d: 2, prefix: "+", suffix: " mio.", delay: T0, duration: T });
    countTo(endH, hom[n - 1] / 1e6, { d: 2, prefix: "+", suffix: " mio.", delay: T0, duration: T });
    [subP, subH].forEach((t) => play(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: T0 + T - 200 }));

    // The ratio, in the space between the lines.
    // Narrow charts: in the empty top-left corner instead.
    const k = n - 2;
    const rx = small ? f.l + 6 : x(k);
    const ry = small ? y(2600000) : (P[k][1] + H[k][1]) / 2;
    const anchor = small ? "start" : "middle";
    const ratio = s(
      "g",
      { class: "sp-hratio" },
      s("text", { x: rx, y: ry - 4, "text-anchor": anchor, class: "sp-hratio-num" }, nf(ppl[n - 1] / hom[n - 1], 1)),
      s("text", { x: rx, y: ry + 16, "text-anchor": anchor, class: "sp-hratio-label" }, "nye indbyggere pr. ny bolig"),
    );
    f.svg.append(ratio);
    play(ratio, [{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: T0 + T + 100, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" });
  }

  // ---------- 9. House prices ----------
  function pricesSlide() {
    return chartSlide({
      kicker: "Boligpriser · indeks 2019 = 100",
      title: "Boligpriserne steg 45 % fra 2019 til 2025",
      sub: "I EU steg boligpriserne med 34 % i samme periode. Alene i 2025 steg de spanske priser med 12,7 %.",
      source: "Eurostat (prc_hpi_a), alle boliger. Omregnet så 2019 = 100.",
      draw: (box) => {
        const order = ["IT", "FR", "DE", "DK", "EU", "ES"];
        const series = order.map((code) => ({
          code,
          values: DATA.hpi[code].map((v) => (v / DATA.hpi[code][0]) * 100),
        }));
        drawLines(box, {
          years: DATA.hpiYears,
          series,
          yMin: 95,
          yMax: 150,
          ticks: [100, 110, 120, 130, 140, 150],
          endFmt: (v) => "+" + nf(v - 100, 0) + " %",
        });
      },
    });
  }

  // Spain has the strongest line. The EU comparison is dashed.
  function drawLines(box, o) {
    const f = frame(box, { l: 40, r: f0(box) < 520 ? 104 : 140, t: 18, b: 30 });
    const x = linear(o.years[0], o.years[o.years.length - 1], f.l, f.r);
    const y = linear(o.yMin, o.yMax, f.b, f.t);
    yGrid(f, o.ticks, y, (v) => String(v));
    xLabels(f, o.years, x, String);
    const labels = [];
    o.series.forEach((ser, i) => {
      const cls = ser.code === "ES" ? " is-spain" : ser.code === "EU" ? " is-eu" : "";
      const pts = ser.values.map((v, k) => [x(o.years[k]), y(v)]);
      const p = s("path", { d: pathOf(pts), class: "sp-cline" + cls });
      f.svg.append(p);
      drawLine(p, { delay: 300 + i * 150, duration: 1500 });
      const last = ser.values[ser.values.length - 1];
      labels.push({ y: y(last), text: nameOf(ser.code) + " " + o.endFmt(last), cls });
      const dot = s("circle", { cx: pts[pts.length - 1][0], cy: pts[pts.length - 1][1], r: ser.code === "ES" ? 5 : 3.5, class: "sp-cdot" + cls });
      f.svg.append(dot);
      play(dot, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1700 + i * 150 });
    });
    spread(labels, 17, f.t, f.b);
    labels.forEach((l, i) => {
      const t = s("text", { x: f.r + 10, y: l.y, class: "sp-end" + l.cls, "dominant-baseline": "middle" }, l.text);
      f.svg.append(t);
      play(t, [{ opacity: 0, transform: "translateX(-6px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 1800 + i * 150 });
    });
  }
  const f0 = (box) => box.clientWidth;

  // ---------- 10. Pension spending ----------
  function pensionSlide() {
    return chartSlide({
      kicker: "Offentlige udgifter til pensioner · % af BNP",
      title: "Pensioner kan koste 17 % af BNP i 2050",
      sub: "Spanien brugte 9,4 % af BNP på pensioner i 2000 og 13,2 % i 2024. I 2050 ventes andelen at nå 17,3 % i Spanien mod 10,9 % i EU.",
      source: "Faktiske tal: Eurostat (spr_exp_pens, alle pensioner). 2030 og 2050: Europa-Kommissionen, 2024 Ageing Report, via OECD Pensions at a Glance 2025. De to måler lidt forskelligt (Ageing Report: 13,6 % i 2023–24).",
      draw: drawPensions,
    });
  }

  function drawPensions(box) {
    const f = frame(box, { l: 40, r: f0(box) < 520 ? 70 : 110, t: 34, b: 32 });
    const list = DATA.pensions;
    const band = (f.r - f.l) / list.length;
    const y = linear(0, 20, f.b, f.t);
    yGrid(f, [0, 5, 10, 15, 20], y, (v) => v + " %");
    const defs = s("defs", null, s("pattern", { id: "sp-hatch", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s("rect", { width: 8, height: 8, class: "sp-hatch-bg" }), s("line", { x1: 0, y1: 0, x2: 0, y2: 8, class: "sp-hatch-line" })));
    f.svg.append(defs);
    const bw = Math.min(90, band * 0.56);
    list.forEach((d, i) => {
      const cx = f.l + band * (i + 0.5);
      const r = s("rect", { x: cx - bw / 2, y: y(d.value), width: bw, height: f.b - y(d.value), rx: 6, class: "sp-pbar" + (d.projected ? " is-proj" : "") });
      f.svg.append(r);
      r.style.transformOrigin = `0 ${f.b}px`;
      play(r, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 900, delay: 300 + i * 260, easing: "cubic-bezier(0.34, 1.3, 0.64, 1)" });
      const t = s("text", { x: cx, y: y(d.value) - 10, class: "sp-pval", "text-anchor": "middle" });
      f.svg.append(t);
      countTo(t, d.value, { d: 1, suffix: " %", delay: 300 + i * 260, duration: 900 });
      f.svg.append(s("text", { x: cx, y: f.b + 22, class: "sp-tick sp-tick--strong", "text-anchor": "middle" }, d.label + (d.projected ? "*" : "")));
    });
    // The EU's level in 2050
    const last = f.l + band * (list.length - 0.5);
    const eu = s("g", { class: "sp-eu-mark" }, s("line", { x1: last - bw / 2 - 12, x2: last + bw / 2 + 12, y1: y(DATA.pensionsEU2050), y2: y(DATA.pensionsEU2050) }), s("text", { x: last + bw / 2 + 16, y: y(DATA.pensionsEU2050), "dominant-baseline": "middle" }, s("tspan", { x: last + bw / 2 + 16, dy: "-0.6em" }, "EU 2050:"), s("tspan", { x: last + bw / 2 + 16, dy: "1.2em" }, "10,9 %")));
    f.svg.append(eu);
    play(eu, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1800 });
    const proj = s("text", { x: f.r, y: 14, class: "sp-annot", "text-anchor": "end" }, "* Fremskrivning");
    f.svg.append(proj);
  }

  // ---------- 11. Workers per older person ----------
  function workersSlide() {
    const rows = h("div", { class: "sp-workers" });
    const el = h(
      "section",
      { class: "sp-slide sp-slide--chart" },
      head({
        kicker: "Antal 15–64-årige pr. person på 65 år eller derover",
        title: "Færre i arbejdsalderen for hver ældre",
        sub: "I 1950 var der ni i arbejdsalderen for hver person på 65 år eller derover. I 2050 ventes der at være færre end to.",
      }),
      h("div", { class: "sp-body" }, rows),
      source("1950: FN, World Population Prospects 2024 (via Our World in Data). 1970 og 2000: Eurostat (demo_pjanind). 2026 og 2050: Eurostats befolkningsfremskrivning EUROPOP2023 (proj_23ndbi)."),
    );
    const draw = () => {
      rows.replaceChildren();
      const w = rows.clientWidth;
      const size = Math.max(14, Math.min(30, Math.floor((w - 190) / 11.5) - 4));
      DATA.oldAge.forEach((d, i) => {
        const per = 100 / d.ratio;
        const delay = 300 + i * 450;
        const num = h("b", { class: "sp-workers-num" });
        const row = h(
          "div",
          { class: "sp-workers-row" + (d.projected ? " is-proj" : "") },
          h("span", { class: "sp-workers-year" }, d.year + (d.projected ? "*" : "")),
          h("span", { class: "sp-workers-icons" }, iconRow(per, { size, gap: 3, max: 10, cls: "sp-ic is-worker", delay, stagger: 35 }), h("span", { class: "sp-workers-carry", "aria-hidden": "true" }, "→"), iconRow(1, { size, max: 1, cls: "sp-ic is-elder", path: ELDER, delay: delay + 300 })),
          num,
        );
        rows.append(row);
        play(row, [{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay });
        countTo(num, per, { d: 1, from: 0, delay, duration: 900 });
      });
      rows.append(h("p", { class: "sp-note" }, "* Fremskrivning. Hver lille figur er en person i arbejdsalderen, figuren med stok en person på mindst 65 år."));
    };
    return { el, draw };
  }

  // ---------- 12. Budget 2024 ----------
  function budgetSlide() {
    return chartSlide({
      kicker: "Offentlige udgifter efter formål · 2024 · andel af alle udgifter",
      title: "Næsten hver fjerde offentlige euro går til ældre",
      sub: "Udgifter til ældre, især pensioner, udgør 22,8 % af budgettet. Det er mere end uddannelse, transport, politi, forsvar og boliger tilsammen.",
      source: "Eurostat (gov_10a_exp, COFOG). Alderdom = udgifter til ældre (GF1002).",
      draw: drawBudget,
    });
  }

  const CAT_CLASS = { old: "is-old", health: "is-health", edu: "is-edu", interest: "is-interest", transport: "is-transport", police: "is-police", defence: "is-defence", housing: "is-housing" };

  function drawBudget(box) {
    const list = DATA.budget2024;
    const wrap = h("div", { class: "sp-hbars" });
    box.replaceChildren(wrap);
    const max = 30;
    list.forEach((d, i) => {
      const bar = h("span", { class: "sp-hbar " + CAT_CLASS[d.key], style: { width: (d.value / max) * 100 + "%" } });
      const val = h("b", null);
      const row = h("div", { class: "sp-hrow" + (d.key === "old" ? " is-old-row" : "") }, h("span", { class: "sp-hlabel" }, d.label), h("span", { class: "sp-htrack" }, bar), val);
      wrap.append(row);
      play(bar, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 800, delay: 250 + i * 110 });
      countTo(val, d.value, { d: 1, suffix: " %", delay: 250 + i * 110, duration: 800 });
    });
    // The five smaller ones added up on one bar, with old age marked for comparison.
    const keys = ["edu", "transport", "police", "defence", "housing"];
    const parts = keys.map((k) => list.find((d) => d.key === k));
    const total = sum(parts.map((p) => p.value));
    const old = list.find((d) => d.key === "old").value;
    const stack = h("span", { class: "sp-htrack sp-hstack" });
    parts.forEach((p, i) => {
      const seg = h("span", { class: "sp-hbar " + CAT_CLASS[p.key], style: { width: (p.value / max) * 100 + "%" } });
      stack.append(seg);
      play(seg, [{ opacity: 0, transform: "translateY(-60px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 1700 + i * 160, easing: "cubic-bezier(0.34, 1.4, 0.64, 1)" });
    });
    const mark = h("span", { class: "sp-hmark", style: { left: (old / max) * 100 + "%" } }, h("span", null, "Alderdom " + nf(old, 1) + " %"));
    stack.append(mark);
    play(mark, [{ opacity: 0, transform: "scaleY(0)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 2700 });
    const totalEl = h("b");
    const row = h("div", { class: "sp-hrow sp-hrow--sum" }, h("span", { class: "sp-hlabel" }, "Uddannelse + transport + politi + forsvar + boliger"), stack, totalEl);
    wrap.append(row);
    play(row, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 1500 });
    countTo(totalEl, total, { d: 1, suffix: " %", delay: 1700, duration: 900 });
  }

  // ---------- 13. Old age vs the rest, over time (after FT's chart) ----------
  function budgetTimeSlide() {
    return chartSlide({
      kicker: "Andel af de offentlige udgifter · 1995–2024",
      title: "Udgifter til ældre overhalede fem andre områder",
      sub: "Fra 1995 til 2024 steg de ældres andel af budgettet fra 15 % til 22,8 %. Uddannelse, transport, politi, forsvar og boliger faldt tilsammen fra 25,6 % til 18,5 %.",
      source: "Eurostat (gov_10a_exp, COFOG). Idé fra John Burn-Murdochs graf i Financial Times.",
      cls: "sp-slide--wide",
      draw: drawBudgetTime,
    });
  }

  function drawBudgetTime(box) {
    const f = frame(box, { l: 40, r: 168, t: 18, b: 30 });
    const n = DATA.cofog.old.length;
    const x = linear(0, n - 1, f.l, f.r);
    const y = linear(0, 30, f.b, f.t);
    yGrid(f, [0, 10, 20, 30], y, (v) => v + " %");
    xLabels(f, [1995, 2000, 2005, 2010, 2015, 2020, 2024], (yy) => x(yy - DATA.cofogStart), String);
    const keys = ["edu", "transport", "police", "defence", "housing"];
    // The breakdown is on the previous slide. Compare the two totals here.
    const combined = DATA.cofog.old.map((_, i) => sum(keys.map(k => DATA.cofog[k][i])));
    const lines = [
      { values: combined, label: "De fem områder", cls: "is-work" },
      { values: DATA.cofog.old, label: "Ældre", cls: "is-old" },
    ];
    lines.forEach(({ values, label, cls }, i) => {
      const line = s("path", { d: pathOf(values.map((v, j) => [x(j), y(v)])), class: "sp-cline " + cls });
      const last = values[n - 1];
      const end = s("text", { x: f.r + 10, y: y(last), class: "sp-end " + cls, "dominant-baseline": "middle" }, label + " " + nf(last) + " %");
      f.svg.append(line, end);
      drawLine(line, { delay: 150 + i * 150, duration: 1200 });
      play(end, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 1300 });
    });
    // Where old age overtakes the five together (2013).
    const cross = 2013 - DATA.cofogStart;
    const mark = s("g", { class: "sp-note-g" }, s("circle", { cx: x(cross), cy: y(DATA.cofog.old[cross]), r: 5 }), s("text", { x: x(cross) - 8, y: y(DATA.cofog.old[cross]) - 14, "text-anchor": "end" }, "2013"));
    f.svg.append(mark);
    play(mark, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 2400 });
  }

  // ---------- 14. Income by age ----------
  function incomeSlide() {
    const stat = bigStat(103, { d: 0, suffix: " %", from: 74, label: "Medianindkomst for 65 år og derover i forhold til de 18–64-åriges. I 2005 var det 74 %.", order: 3, cls: "is-old", delay: 1200, duration: 2200 });
    return chartSlide({
      kicker: "Disponibel indkomst efter alder · median · euro om året",
      title: "De ældre har overhalet de 18–64-årige i indkomst",
      sub: "I 2005 lå medianindkomsten for personer på 65 år eller derover 26 % under de 18–64-åriges. I 2025 lå den 3 % over. De 18–24-årige lå lavest.",
      source: "Eurostat (ilc_di03, EU-SILC). Ækvivaleret disponibel indkomst pr. person, median. Året er undersøgelsesåret.",
      aside: h("div", { class: "sp-aside" }, stat.el),
      draw: (box) => {
        stat.run();
        const f = frame(box, { l: 50, r: f0(box) < 520 ? 96 : 120, t: 18, b: 30 });
        const n = DATA.income.old.length;
        const x = linear(0, n - 1, f.l, f.r);
        const y = linear(6000, 24000, f.b, f.t);
        yGrid(f, [6000, 12000, 18000, 24000], y, (v) => nf(v / 1000, 0) + "k €");
        xLabels(f, [2005, 2010, 2015, 2020, 2025], (yy) => x(yy - DATA.incomeStart), String);
        const lines = [
          ["work", "18–64 år", "is-work"],
          ["young", "18–24 år", "is-young"],
          ["old", "65 år +", "is-old"],
        ];
        const labels = [];
        lines.forEach(([k, label, cls], i) => {
          const vals = DATA.income[k];
          const p = s("path", { d: pathOf(vals.map((v, j) => [x(j), y(v)])), class: "sp-cline " + cls });
          f.svg.append(p);
          drawLine(p, { delay: 300 + i * 200, duration: 1800 });
          labels.push({ y: y(vals[n - 1]), text: label + " " + nf(vals[n - 1] / 1000, 1) + "k", cls });
        });
        spread(labels, 17, f.t, f.b);
        labels.forEach((l) => {
          const t = s("text", { x: f.r + 8, y: l.y, class: "sp-end " + l.cls, "dominant-baseline": "middle" }, l.text);
          f.svg.append(t);
          play(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 2200 });
        });
      },
    });
  }

  // ---------- 15. Consumption by age (after FT's chart) ----------
  function consumptionSlide() {
    return chartSlide({
      kicker: "Forbrug efter hovedpersonens alder · gennemsnit = 100",
      title: "Ældre husstande har det højeste forbrug",
      sub: "I 1999 lå forbruget i husstande med en hovedperson på mindst 60 år 15 % under gennemsnittet. I 2020 lå det 3 % over.",
      source: "Eurostat (hbs_exp_t135, Household Budget Survey), forbrug i købekraft pr. voksenækvivalent. Idé fra John Burn-Murdochs graf i Financial Times.",
      draw: (box) => {
        const yrs = DATA.hbsYears;
        const idx = (k) => DATA.hbs[k].map((v, i) => (v / DATA.hbs.all[i]) * 100);
        const f = frame(box, { l: 40, r: f0(box) < 520 ? 92 : 116, t: 18, b: 30 });
        const x = linear(yrs[0], yrs[yrs.length - 1], f.l, f.r);
        const y = linear(80, 115, f.b, f.t);
        yGrid(f, [80, 90, 100, 110], y, String, { zero: 100 });
        xLabels(f, yrs, x, String);
        const groups = [
          ["u30", "Under 30", "is-young"],
          ["a30", "30–44", "is-a30"],
          ["a45", "45–59", "is-a45"],
          ["o60", "60 +", "is-old"],
        ];
        const labels = [];
        groups.forEach(([k, label, cls], i) => {
          const vals = idx(k);
          const pts = vals.map((v, j) => [x(yrs[j]), y(v)]);
          const p = s("path", { d: pathOf(pts), class: "sp-cline " + cls });
          f.svg.append(p);
          drawLine(p, { delay: 300 + i * 220, duration: 1600 });
          pts.forEach((pt, j) => {
            const c = s("circle", { cx: pt[0], cy: pt[1], r: k === "o60" ? 4.5 : 3, class: "sp-cdot " + cls });
            f.svg.append(c);
            play(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 300 + i * 220 + j * 220 });
          });
          labels.push({ y: y(vals[vals.length - 1]), text: label + ": " + nf(vals[vals.length - 1], 0), cls });
        });
        spread(labels, 17, f.t, f.b);
        labels.forEach((l) => {
          const t = s("text", { x: f.r + 8, y: l.y, class: "sp-end " + l.cls, "dominant-baseline": "middle" }, l.text);
          f.svg.append(t);
          play(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 2100 });
        });
      },
    });
  }

  // ---------- 16. Voting by country of birth ----------
  function votingSlide() {
    const legend = h("ul", { class: "sp-vlegend sp-a", style: { "--d": 3 } }, DATA.parties.map((p) => h("li", null, h("i", { class: "sp-party is-" + p.key }), p.label)));
    const slide = chartSlide({
      cls: "sp-slide--votes",
      kicker: "Stemmeintention efter fødeland · kun svar med partivalg",
      title: "Hvilket parti ville de vælge?",
      sub: "I grafikken står PSOE stærkest blandt personer født i Marokko. Blandt dem født i Venezuela og Cuba får PP og Vox tilsammen flertal. Den oprindelige kilde er ukendt.",
      source: "Grafik fra sociale medier. Tallene er aflæst og delvist anslået. De viser stemmeintentioner og kan ikke læses som valgresultater.",
      draw: drawVoting,
    });
    slide.el.querySelector(".sp-body").prepend(legend);
    return slide;
  }

  function drawVoting(box) {
    const wrap = h("div", { class: "sp-votes" });
    box.replaceChildren(wrap);
    DATA.voting.forEach((r, i) => {
      const bar = h("span", { class: "sp-vbar" });
      const total = sum(r.v);
      let start = 0;
      r.v.forEach((v, k) => {
        if (!v) return;
        const key = DATA.parties[k].key;
        const seg = h("span", { class: "sp-vseg sp-party is-" + key, title: DATA.parties[k].label + " · " + v + " %", style: { width: (v / total) * 100 + "%" } }, v >= 9 ? h("span", null, v + " %") : null);
        bar.append(seg);
        play(seg, [{ transform: "scaleX(0)", opacity: 0.3 }, { transform: "scaleX(1)", opacity: 1 }], { duration: 500, delay: 250 + i * 120 + (start / total) * 500, easing: "ease-out" });
        start += v;
      });
      bar.append(h("span", { class: "sp-vhalf", "aria-hidden": "true" }));
      const row = h("div", { class: "sp-vrow" + (r.total ? " is-total" : "") }, h("span", { class: "sp-vname" }, h("b", null, r.name), h("small", null, r.n + " voksne")), bar);
      wrap.append(row);
    });
  }

  // ---------- 17. Danish coverage ----------
  function mediaSlide() {
    const shots = h(
      "div",
      { class: "sp-shots" },
      h("figure", { class: "sp-shot sp-shot--a" }, h("img", { src: "media/spain/tv2-1.png", alt: "TV 2: \"Historisk resultat skræmmer mange spaniere, siger Steinmetz\". For første gang siden Francos død i 1975 står et yderligtgående højrefløjsparti til at kunne tage del i magten i Spanien.", loading: "lazy", width: 803, height: 722 })),
      h("figure", { class: "sp-shot sp-shot--b" }, h("img", { src: "media/spain/tv2-2.png", alt: "Overskrift: \"Ekspert: Ikke siden Franco har den yderste højrefløj stået så stærkt i Spanien\".", loading: "lazy", width: 886, height: 425 })),
    );
    const el = h(
      "section",
      { class: "sp-slide sp-slide--media" },
      head({
        kicker: "Valget i Spanien · to udklip fra TV 2",
        title: "Hvad får vi at vide om vælgernes hverdag?",
        sub: "Begge udklip fra TV 2 fremhæver Franco og den yderste højrefløj. Hvor meget plads får job, boligpriser og indvandring i den fortælling?",
      }),
      h("div", { class: "sp-body" }, shots),
      source("Skærmbilleder fra TV 2."),
    );
    const draw = () => {
      const [a, b] = shots.children;
      play(a, [{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], { duration: 900, delay: 300, easing: EASE });
      play(b, [{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], { duration: 900, delay: 650, easing: EASE });
    };
    return { el, draw };
  }

  // ---------- 18. Video ----------
  function videoSlide() {
    const video = h("video", { class: "sp-video", controls: true, playsinline: true, preload: "metadata", poster: "media/spain/montero-poster.jpg", src: "media/spain/montero.mp4" });
    const el = h(
      "section",
      { class: "sp-slide sp-slide--video" },
      head({
        kicker: "Indvandring og stemmeret",
        title: "Irene Montero med egne ord",
        sub: "Irene Montero fra Podemos, Spaniens tidligere ligestillingsminister, taler ved et partimøde om indvandring, statsborgerskab og stemmeret.",
      }),
      h("div", { class: "sp-body sp-body--video" }, h("div", { class: "sp-video-frame sp-a", style: { "--d": 3 } }, video)),
      source("Videoklip med engelske undertekster fra Visegrad24."),
    );
    return { el, draw() {}, leave: () => video.pause(), video };
  }

  // ---------- 19. The end ----------
  function endSlide() {
    const restart = h("button", { type: "button", class: "button sp-restart" }, "Start forfra");
    const el = h(
      "section",
      { class: "sp-slide sp-slide--end" },
      h(
        "div",
        { class: "sp-end-head" },
        rise("p", "sp-kicker", 0, "Spanien · november 2026"),
        rise("h2", "sp-end-title", 1, "Spanien vokser. De unge betaler prisen."),
        rise("p", "sp-sub", 2, "Væksten pr. indbygger ligger under EU’s. Unge står over for høj ledighed og dyre boliger, mens pensioner fylder stadig mere i budgettet."),
        h("div", { class: "sp-a", style: { "--d": 3 } }, restart),
      ),
      h("div", { class: "sp-sources sp-a", tabindex: "0", role: "region", "aria-label": "Kilder", style: { "--d": 3 } }, h("h3", null, "Kilder"), h("dl", null, SOURCES.map(([k, v]) => [h("dt", null, k), h("dd", null, v)]))),
    );
    return { el, draw() {}, restart };
  }

  const SLIDES = [
    { build: titleSlide, label: "Spanien" },
    chapter("Vækst", "Spanien vokser hurtigere end EU", "Siden 2019 er både økonomien og andelen i arbejde vokset mere i Spanien end i EU som helhed."),
    { build: gdpRaceSlide, label: "BNP" },
    { build: employmentSlide, label: "Beskæftigelse" },
    chapter("Unge", "Hvad er væksten værd for de unge?", "Pr. indbygger ligger væksten lige under EU’s. Samtidig har unge svært ved at finde arbejde og flytte hjemmefra."),
    { build: perCapitaSlide, label: "BNP pr. indbygger" },
    { build: youthSlide, label: "Ungdomsarbejdsløshed" },
    { build: homeSlide, label: "Unge, der bor hjemme" },
    chapter("Boliger", "Boligbyggeriet følger ikke med", "Indvandring får befolkningen til at vokse. Fra 2019 til 2025 kom der fire nye indbyggere for hver ny bolig."),
    { build: populationSlide, label: "Befolkningstilvækst" },
    { build: foreignSlide, label: "Født i udlandet" },
    { build: barcelonaSlide, label: "Barcelona" },
    { build: homesSlide, label: "Nye boliger" },
    { build: pricesSlide, label: "Boligpriser" },
    chapter("Pension", "Pensionsregningen vokser", "Pensionerne fylder mere i økonomien. Samtidig bliver der færre i arbejdsalderen for hver person på 65 år eller derover."),
    { build: pensionSlide, label: "Pensioner" },
    { build: workersSlide, label: "Forholdet mellem generationerne" },
    { build: budgetSlide, label: "Offentlige udgifter" },
    { build: budgetTimeSlide, label: "Udgifter over tid" },
    { build: incomeSlide, label: "Indkomst efter alder" },
    { build: consumptionSlide, label: "Forbrug efter alder" },
    chapter("Valg", "Hvilken historie fortæller vi om valget?", "Hvad sker der med debatten om vækst, boliger og indvandring, når danske medier ser valget gennem Spaniens fortid?"),
    { build: votingSlide, label: "Partivalg efter fødeland" },
    { build: mediaSlide, label: "TV 2’s valgdækning" },
    { build: videoSlide, label: "Irene Montero" },
    { build: endSlide, label: "Konklusion og kilder" },
  ];

  const chapters = SLIDES.flatMap((slide, start) => slide.chapter ? [{ start, label: slide.label }] : []);

  /* =====================================================================
   * The deck
   * ===================================================================== */

  let root = null;
  let index = 0; // the slide on screen (kept while you visit other topics)
  let current = null; // { el, draw, leave, ... }
  const els = {};
  let resizeTimer = 0;

  function build(container) {
    els.stage = h("div", { class: "sp-stage" });
    els.bar = h("span", { class: "sp-progress-fill" });
    els.deck = h("div", { class: "sp-deck", tabindex: "0", role: "region", "aria-label": "Spanien. Klik eller brug piletasterne for at gå frem og tilbage." },
      els.stage, h("div", { class: "sp-progress", "aria-hidden": "true" }, els.bar));
    const control = (label, key, icon, onclick) => h("button", {
      type: "button", class: "sp-control", "aria-label": label, title: label + " (" + key + ")", onclick,
    }, icon);
    const symbol = d => s("svg", { width: 18, height: 18, viewBox: "0 0 24 24", "aria-hidden": "true" },
      s("path", { d, stroke: "currentColor", "stroke-width": 1.7, fill: "none" }));
    els.restart = control("Forside", "Home", symbol("M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9"), () => go(0));
    els.chapters = chapters.map(({ start, label }, i) =>
      h("button", { type: "button", class: "sp-chapter", onclick: () => go(start) },
        h("span", null, String(i + 1).padStart(2, "0")), label));
    els.prev = control("Forrige side", "←", arrow(), () => go(index - 1));
    els.prev.classList.add("sp-back");
    els.next = control("Næste side", "→", arrow(), next);
    els.count = h("span", { class: "sp-count", role: "status", "aria-atomic": "true" });
    els.full = control("Fuld skærm", "F", symbol("M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"), toggleFull);
    const controls = h("div", { class: "sp-controls" },
      h("nav", { class: "sp-chapters", "aria-label": "Kapitler" }, els.restart, els.chapters),
      h("div", { class: "sp-nav" }, els.prev, els.count, els.next, els.full));
    root = h("div", { class: "sp-wrap", lang: "da" }, els.deck, controls);
    container.append(root);

    // Left click anywhere on the slide: next. Buttons, links and the video keep their own clicks.
    els.deck.addEventListener("click", (e) => {
      if (e.button !== 0) return;
      if (e.target.closest("button, a, video, .sp-video-frame, .sp-sources")) return;
      next();
    });
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", () => {
      const on = document.fullscreenElement === root;
      root.classList.toggle("is-full", on);
      const label = on ? "Luk fuld skærm" : "Fuld skærm";
      setAttrs(els.full, { "aria-label": label, title: label + " (F)" });
      redrawSoon();
    });
    if (window.ResizeObserver) new ResizeObserver(redrawSoon).observe(els.stage);
    else window.addEventListener("resize", redrawSoon);
  }

  const visible = () => root && root.isConnected && !root.hidden && root.getClientRects().length > 0;

  function onKey(e) {
    if (!visible() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest && e.target.closest("input, textarea, select, video, [contenteditable]")) return;
    if (e.target.closest?.(".sp-sources") && !["ArrowLeft", "ArrowRight", "f", "F"].includes(e.key)) return;
    // Space and Enter on a button press the button, not the slide show.
    if ((e.key === " " || e.key === "Enter") && e.target.closest && e.target.closest("button, a")) return;
    const k = e.key;
    if (k === "ArrowRight" || k === "PageDown" || k === " " || k === "Enter") next();
    else if (k === "ArrowLeft" || k === "PageUp") go(index - 1);
    else if (k === "Home") go(0);
    else if (k === "End") go(SLIDES.length - 1);
    else if (k === "f" || k === "F") toggleFull();
    else return;
    e.preventDefault();
  }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
  }

  function next() {
    if (index < SLIDES.length - 1) go(index + 1);
  }

  // Shows slide `to`. `instant` skips the movement (first show, resize).
  function go(to, instant) {
    to = Math.max(0, Math.min(SLIDES.length - 1, to));
    if (current && to === index && !instant) return;
    const forward = to >= index;
    const old = current;
    // Finish anything still moving, so quick clicks feel snappy.
    stopAll();
    if (old && old.el.contains(document.activeElement)) els.deck.focus({ preventScroll: true });
    if (old && old.leave) old.leave();

    index = to;
    const spec = SLIDES[to];
    const made = spec.build();
    current = made;
    made.el.setAttribute("aria-label", spec.label + " – slide " + (to + 1) + " af " + SLIDES.length);
    if (made.restart) made.restart.addEventListener("click", () => go(0));

    // Replace synchronously so rapid navigation cannot leave an older slide on top.
    els.stage.replaceChildren(made.el);
    live = !reduced() && !instant;
    made.el.classList.add("is-live");
    if (!live) made.el.classList.add("is-done");
    made.draw(live);
    play(made.el, [{ opacity: 0.4, transform: `translateX(${forward ? 14 : -14}px)` }, { opacity: 1, transform: "none" }], { duration: 300 });
    live = false;

    els.bar.style.transform = `scaleX(${(to + 1) / SLIDES.length})`;
    els.count.textContent = (to + 1) + " / " + SLIDES.length;
    els.count.setAttribute("aria-label", spec.label + ", side " + (to + 1) + " af " + SLIDES.length);
    const active = chapters.findLastIndex(c => c.start <= to);
    [els.restart, ...els.chapters].forEach((btn, i) => {
      if (i === active + 1) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
    });
    els.prev.disabled = to === 0;
    els.next.disabled = to === SLIDES.length - 1;
    root.classList.toggle("is-first", to === 0);
  }

  function redrawSoon() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!current || !visible()) return;
      stopAll();
      live = false;
      current.draw(false);
    }, 160);
  }

  Dash.spain = {
    // Draws the slide show into `container` (builds it the first time).
    render(container) {
      if (!root) build(container);
      else if (!root.isConnected) container.append(root);
      // Show the slide you were on, without a movement. (The arrow keys work
      // anywhere on the page while the slide show is showing.)
      go(index, true);
    },
    // Leaving the topic: stop the video and any animation.
    leave() {
      stopAll();
      if (current && current.leave) current.leave();
    },
    slides: SLIDES.length,
    go: (i) => go(i),
    // The numbers, for the small chart on the Economy start page (js/overview.js).
    data: DATA,
  };
})();
