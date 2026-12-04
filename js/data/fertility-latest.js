/*
 * data/fertility-latest.js — the newest births-per-woman numbers (2024, 2025
 * and 2026), from Erik's table "Data on Births and the Total Fertility Rate
 * (TFR) 2026" by @BirthGauge on X, which collects them from each country's
 * statistics office or health / interior ministry. The 2026 numbers cover only
 * the first months of the year (3 to 11, by country), so they are estimates.
 *
 * Used on every fertility tab for 2024 and later:
 *  - Over time: these years, and the World Bank for every year before (js/data.js).
 *    A null is a year the table leaves empty; the World Bank's number is used then.
 *  - Standardised reference point: these years after the UN's (js/milestones.js).
 *  - Decline map: each country's newest number here is its "latest national
 *    figure" (bottom of this file), replacing the older one in js/config.js.
 *
 * Left out on purpose:
 *  - Kuwait, Saudi Arabia, the UAE and Oman: the table counts only their own
 *    citizens, not everyone living there, so the line would jump up.
 *  - Taiwan, and the UK's and Canada's regions: not countries in this dashboard.
 * Numbers the table shows in grey (worked out from only some regions, less
 * sure) are kept: Canada, Mexico, Panama, Argentina, Belarus and China 2026.
 */
window.Dash = window.Dash || {};

Dash.FERTILITY_LATEST = {
  source: "national statistics offices, collected by @BirthGauge",
  years: [2024, 2025, 2026],
  values: {
    // North America and Oceania
    USA: [1.6, 1.57, 1.56],
    CAN: [1.26, 1.26, 1.29],
    AUS: [1.48, 1.5, 1.42],
    NZL: [1.57, 1.55, 1.5],
    // Europe
    GBR: [1.4, 1.39, 1.38],
    IRL: [1.49, 1.49, 1.49],
    FIN: [1.25, 1.31, 1.37],
    ISL: [1.56, 1.56, 1.66],
    NOR: [1.44, 1.49, 1.55],
    SWE: [1.43, 1.42, 1.43],
    DNK: [1.47, 1.51, 1.5],
    NLD: [1.43, 1.42, 1.43],
    BEL: [1.44, 1.43, 1.43],
    LUX: [1.25, 1.23, null],
    DEU: [1.35, 1.32, 1.32],
    AUT: [1.31, 1.3, 1.28],
    CHE: [1.29, 1.28, 1.29],
    FRA: [1.61, 1.56, 1.54],
    ITA: [1.18, 1.14, 1.13],
    ESP: [1.1, 1.11, 1.12],
    PRT: [1.27, 1.3, 1.3],
    GRC: [1.24, 1.22, 1.23],
    CYP: [1.38, 1.35, null],
    MLT: [1.01, 0.98, null],
    EST: [1.18, 1.15, 1.11],
    LVA: [1.24, 1.16, 1.16],
    LTU: [1.11, 1.04, 1.01],
    POL: [1.11, 1.08, 1.08],
    CZE: [1.37, 1.28, 1.27],
    SVK: [1.46, 1.36, 1.35],
    HUN: [1.39, 1.31, 1.28],
    SVN: [1.52, 1.54, 1.57],
    ROU: [1.31, 1.24, 1.22],
    MDA: [1.77, 1.68, 1.61],
    BGR: [1.61, 1.6, 1.61],
    HRV: [1.46, 1.48, 1.53],
    SRB: [1.64, 1.62, 1.63],
    MNE: [1.75, 1.73, 1.79],
    BIH: [1.58, 1.57, 1.7],
    MKD: [1.44, 1.45, 1.43],
    ALB: [1.64, 1.64, 1.69],
    XKX: [2.01, 2.09, 2.15],
    UKR: [1.13, 1.13, 1.03],
    BLR: [1.24, 1.19, 1.16],
    RUS: [1.4, 1.36, 1.34],
    // Latin America and the Caribbean
    JAM: [1.51, 1.7, null],
    TTO: [1.28, 1.18, null],
    BLZ: [1.88, 1.93, null],
    SUR: [1.7, null, null],
    PRI: [0.87, 0.87, 0.91],
    CUB: [1.29, 1.31, null],
    DOM: [1.95, 1.79, 1.65],
    MEX: [1.23, 1.25, 1.23],
    GTM: [1.88, 1.78, null],
    HND: [1.88, null, null],
    CRI: [1.12, 1.12, 1.12],
    PAN: [1.79, 1.7, 1.5],
    COL: [1.28, 1.25, 1.31],
    ECU: [1.59, 1.6, 1.59],
    PER: [1.67, 1.6, 1.59],
    BOL: [1.8, null, null],
    PRY: [1.77, 1.65, null],
    CHL: [1.06, 1.0, 1.02],
    ARG: [1.18, 1.12, 1.1],
    URY: [1.19, 1.16, null],
    BRA: [1.48, 1.53, 1.5],
    // Africa
    MUS: [1.44, 1.53, 1.42],
    BWA: [2.16, null, null],
    ZAF: [2.15, 2.14, 2.12],
    DZA: [2.66, null, null],
    TUN: [1.54, 1.53, 1.6],
    EGY: [2.41, 2.36, 2.43],
    // Middle East, the Caucasus and Central Asia
    PSE: [2.82, 2.92, null],
    JOR: [2.33, 2.21, null],
    IRQ: [2.77, 2.74, null],
    ISR: [2.87, 2.88, 2.92],
    GEO: [1.6, 1.53, 1.53],
    ARM: [1.71, 1.63, 1.58],
    AZE: [1.56, 1.47, 1.32],
    TUR: [1.48, 1.42, 1.39],
    KAZ: [2.8, 2.57, 2.33],
    UZB: [3.35, 3.2, 3.09],
    KGZ: [3.46, 3.45, 3.54],
    TJK: [3.98, 3.87, 3.78],
    IRN: [1.55, 1.47, 1.34],
    // South and East Asia
    IND: [1.88, null, null],
    BGD: [2.4, null, null],
    LKA: [1.48, 1.45, 1.46],
    MNG: [2.48, 2.4, 2.36],
    JPN: [1.15, 1.14, 1.15],
    KOR: [0.75, 0.8, 0.92],
    CHN: [1.1, 0.93, 0.92],
    HKG: [0.84, 0.73, 0.7],
    MAC: [0.58, 0.47, 0.45],
    VNM: [1.91, 1.93, 1.96],
    LAO: [2.36, 2.3, null],
    THA: [0.96, 0.87, 0.77],
    MYS: [1.55, 1.49, 1.47],
    SGP: [0.97, 0.87, 0.82],
    PHL: [1.68, 1.68, 1.85],
  },
};

// The map's "latest national figure" (Dash.LATEST_NATIONAL_FERTILITY in
// js/config.js): each country's newest number in this table wins; countries
// not in the table keep theirs.
(function () {
  const t = Dash.FERTILITY_LATEST;
  const list = (Dash.LATEST_NATIONAL_FERTILITY = Dash.LATEST_NATIONAL_FERTILITY || {});
  const lastYear = t.years[t.years.length - 1];
  Object.entries(t.values).forEach(([code, values]) => {
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] == null) continue;
      const year = t.years[i];
      list[code] = {
        year,
        value: values[i],
        source: "National statistics, collected by @BirthGauge" + (year === lastYear ? " (first months of " + year + " only)" : ""),
      };
      return;
    }
  });
})();
