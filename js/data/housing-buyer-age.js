/*
 * housing-buyer-age.js (data) — how old people are when they buy a home in
 * Denmark. Written by hand; the sources count different buyers, so they are kept apart.
 *
 * median: all buyers of houses and flats, median age. Danmarks Nationalbank,
 *   Analysis no. 27, 25 November 2025, footnote 9 (only 2000 and 2024 are given).
 * houseMean: buyers of one-family houses, average age, 1996–2018. Statistics
 *   Denmark, DST Analyse 2020:15, figure 5, read from the lines in the PDF
 *   (the text gives 2018 = 42.6 and a rise of 4.5 years since 1998: both match).
 * firstMedian: first-time buyers (no property owned in the past 20 years), median
 *   age, 2007–2018. Worked out from Statistics Denmark's count of buyers by single
 *   year of age (spreadsheet with "Rekordmange førstegangskøbere", 17 December 2019).
 */
window.Dash = window.Dash || {};

Dash.HOUSING_BUYER_AGE_DATA = {
  median: { 2000: 35, 2024: 39 },
  houseMean: {
    first: 1996,
    values: [37.9, 37.9, 38.1, 38.4, 38.6, 38.9, 39.1, 39.2, 39.4, 39.3, 39.5, 39.7, 39.9, 40.7, 40.9, 41.3, 41.5, 41.7, 41.5, 41.6, 41.9, 42.5, 42.6],
  },
  firstMedian: { first: 2007, values: [30.5, 30.8, 31.4, 31.6, 31.7, 31.9, 31.7, 31.5, 31.3, 31.2, 31.4, 31.3] },
};
