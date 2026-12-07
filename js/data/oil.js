/*
 * oil.js (data) — the fixed numbers behind the "Oil and Africa" pages
 * (js/oil.js). The countries' own numbers (GDP per person, oil rents, fuel
 * exports) are not stored here: the page asks the World Bank's API for them
 * when it opens, like the GDP pages do, so they stay up to date.
 *
 * brent:  yearly average price of Brent crude oil, US dollars a barrel.
 *         US Energy Information Administration (EIA), Europe Brent Spot Price
 *         FOB, series RBRTE, as published by FRED (series ACOILBRENTEU, last
 *         updated 7 January 2026). Checked 7 December 2026 against the EIA's
 *         own table. 2026 is left out until the full year is published.
 * groups: the countries on the pages, in three groups. "oil" are the African
 *         countries where oil rents were at least about a tenth of GDP in the
 *         2000s and 2010s (World Bank, NY.GDP.PETR.RT.ZS). "africa" are large
 *         African economies with little or no oil. "elsewhere" are big oil
 *         producers outside Africa, for comparison.
 */
window.Dash = window.Dash || {};
Dash.OIL_DATA = {
  checked: "7 December 2026",
  brent: {
    1987: 18.53, 1988: 14.91, 1989: 18.23, 1990: 23.76, 1991: 20.04, 1992: 19.32, 1993: 17.01, 1994: 15.86,
    1995: 17.02, 1996: 20.64, 1997: 19.11, 1998: 12.76, 1999: 17.9, 2000: 28.66, 2001: 24.46, 2002: 24.99,
    2003: 28.85, 2004: 38.26, 2005: 54.57, 2006: 65.16, 2007: 72.44, 2008: 96.94, 2009: 61.74, 2010: 79.61,
    2011: 111.26, 2012: 111.63, 2013: 108.56, 2014: 98.97, 2015: 52.32, 2016: 43.64, 2017: 54.13, 2018: 71.34,
    2019: 64.3, 2020: 41.96, 2021: 70.86, 2022: 100.93, 2023: 82.49, 2024: 80.52, 2025: 69.14,
  },
  groups: [
    {
      id: "oil",
      name: "African oil exporters",
      short: "African oil exporters",
      countries: [
        ["NGA", "Nigeria"],
        ["AGO", "Angola"],
        ["DZA", "Algeria"],
        ["LBY", "Libya"],
        ["GAB", "Gabon"],
        ["COG", "Congo (Rep.)"],
        ["GNQ", "Equatorial Guinea"],
        ["TCD", "Chad"],
        ["SSD", "South Sudan"],
      ],
    },
    {
      id: "africa",
      name: "African countries with little oil",
      short: "Rest of Africa",
      countries: [
        ["KEN", "Kenya"],
        ["ETH", "Ethiopia"],
        ["TZA", "Tanzania"],
        ["UGA", "Uganda"],
        ["RWA", "Rwanda"],
        ["CIV", "Côte d'Ivoire"],
        ["SEN", "Senegal"],
        ["MAR", "Morocco"],
      ],
    },
    {
      id: "elsewhere",
      name: "Big oil producers outside Africa",
      short: "Oil producers elsewhere",
      countries: [
        ["NOR", "Norway"],
        ["SAU", "Saudi Arabia"],
        ["RUS", "Russia"],
        ["USA", "United States"],
        ["CAN", "Canada"],
        ["GBR", "United Kingdom"],
        ["MEX", "Mexico"],
        ["BRA", "Brazil"],
      ],
    },
  ],
  // World Bank aggregates that can be put on the chart over time.
  aggregates: [
    ["SSF", "Sub-Saharan Africa"],
    ["WLD", "World"],
  ],
};
