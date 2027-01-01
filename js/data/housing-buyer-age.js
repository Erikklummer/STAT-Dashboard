/*
 * housing-buyer-age.js (data) — how old people are when they buy a home in
 * Denmark. Written by hand; the sources count different buyers, so they are kept apart.
 *
 * median: all buyers of houses and flats, median age. Danmarks Nationalbank,
 *   Analysis no. 27, 25 November 2025, footnote 9 (only 2000 and 2024 are given).
 * houseMean: buyers of one-family houses, average age, 1996–2018. Statistics
 *   Denmark, DST Analyse 2020:15, figure 5, read from the lines in the PDF
 *   (the text gives 2018 = 42.6 and a rise of 4.5 years since 1998: both match).
 * firstMedian: first-time buyers (no property owned in the past three years), median
 *   age, 1987–2020. Worked out from the number of buyers in each ten-year age group in
 *   RealMæglerne's graph of Statistics Denmark's numbers (press release, 24 June 2022),
 *   read from the picture. Inside the group 26–35 the buyers are spread over the single
 *   years as in Statistics Denmark's own count (spreadsheet with "Rekordmange
 *   førstegangskøbere", 17 December 2019: 2007's spread for earlier years, 2018's for later).
 *   1987–1993 hold only about a third as many buyers as 1994 on: fewerUntil.
 */
window.Dash = window.Dash || {};

Dash.HOUSING_BUYER_AGE_DATA = {
  median: { 2000: 35, 2024: 39 },
  houseMean: {
    first: 1996,
    values: [37.9, 37.9, 38.1, 38.4, 38.6, 38.9, 39.1, 39.2, 39.4, 39.3, 39.5, 39.7, 39.9, 40.7, 40.9, 41.3, 41.5, 41.7, 41.5, 41.6, 41.9, 42.5, 42.6],
  },
  firstMedian: {
    first: 1987,
    fewerUntil: 1993,
    values: [28.7, 29.2, 29.8, 30.3, 32.6, 30.4, 31.2, 30.9, 30.9, 30.8, 30.9, 31.0, 31.2, 31.2, 31.4, 31.7, 31.9, 32.1, 31.7, 31.6, 31.9, 32.3, 33.1, 33.3, 33.5, 33.8, 33.4, 33.1, 32.7, 32.6, 32.7, 32.7, 32.9, 32.9],
  },
};
