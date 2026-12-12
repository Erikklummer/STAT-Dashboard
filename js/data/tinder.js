/*
 * tinder.js — the numbers of the "Tinder Inequality" pages (js/tinder.js).
 *
 * Source: worst-online-dater, "Tinder Experiments II: Guys, unless you are
 * really hot you are probably better off not wasting your time on Tinder — a
 * quantitative socio-economic study", Medium, 25 March 2015:
 * https://medium.com/@worstonlinedater/tinder-experiments-ii-guys-unless-you-are-really-hot-you-are-probably-better-off-not-wasting-your-2ddf370a6e9a
 *
 * The article only published its four charts as pictures, so the curves here
 * were read off those pictures pixel by pixel (December 2026, in the full-size
 * images): each number is within about 1 point of the article's line. The
 * numbers the article writes out in its text (Gini 0.58, 95.1%, 0.87%, 1 in
 * 115, 12%, 6.2 times, 80% / 22%, the formula) are copied exactly, in `facts`.
 *
 * The data behind the article: 27 women who "liked" a fake Tinder profile
 * were asked what share of men they swipe right on (self-reported, 2015).
 */
window.Dash = window.Dash || {};

Dash.TINDER_DATA = {
  // Written out in the article's text (exact).
  facts: {
    women: 27, // women interviewed
    likeRate: 12, // % of men the average woman "likes"
    nytLikeRate: 14, // % in the New York Times experiment the article cites
    gini: 0.58, // Tinder "likes"
    giniUS: 0.41, // US income
    aboveCountries: 95.1, // % of countries Tinder is more unequal than
    usAboveCountries: 62, // % of countries the US is more unequal than
    countries: 162,
    moreUnequal: ["Angola", "Haiti", "Botswana", "Namibia", "Comoros", "South Africa", "Equatorial Guinea", "Seychelles"],
    bottomMen: 80, // the bottom 80% of men compete for …
    bottomWomen: 22, // … the bottom 22% of women
    menLikeMore: 6.2, // a man "likes" a woman 6.2 times as often as she "likes" him
    averageMan: 0.87, // % of women who "like" a man of average looks
    oneIn: 115,
    topMan: 20, // % of women who "like" the best-looking men (about)
    // attractiveness% = 16.8 · ln(like%) + 52.3
    fit: { a: 16.8, b: 52.3 },
  },

  // Figure 1: "Male attractiveness level females will like vs. female
  // attractiveness". x: a woman's looks, as a percentile of women (0 = least,
  // 100 = most attractive); y: the least attractive man she "likes", as a
  // percentile of men. The article's line is straight between these corners.
  choosiness: [
    [0, 0],
    [3.8, 50],
    [7.6, 60],
    [22, 80],
    [33.3, 85],
    [37.4, 90],
    [41, 92],
    [48, 94],
    [60, 95.2],
    [74, 97],
    [78, 97],
    [100, 100],
  ],

  // Figure 2: Lorenz curves. x: share of people, poorest first (%); y: share
  // of all the "wealth" they have (%). Tinder: "likes" men get, every 5%.
  lorenz: {
    tinder: [0, 1, 1.9, 2.7, 3.5, 4.5, 5.4, 6.2, 7.1, 7.9, 8.8, 11.3, 13.9, 18, 24.2, 31.7, 41, 47.5, 61.7, 79.8, 100],
    // US household income by fifths (as in the article's chart, "a few years" before 2015).
    usQuintiles: [0, 3.4, 12.1, 26.9, 49.9, 100],
  },

  // Figure 3: income Gini coefficients of 162 nations, sorted from most equal
  // to least. x: rank (% of countries), y: Gini (0 = all equal, 1 = one has all).
  ranking: [
    [0, 0.243], [1.8, 0.253], [3.2, 0.262], [4.5, 0.265], [5.8, 0.273], [7.2, 0.291], [8.5, 0.297], [9.9, 0.301],
    [11.2, 0.302], [12.5, 0.303], [13.9, 0.304], [15.2, 0.31], [16.5, 0.31], [17.9, 0.313], [19.2, 0.316], [20.5, 0.322],
    [21.9, 0.328], [23.2, 0.331], [24.6, 0.334], [25.9, 0.338], [27.2, 0.338], [28.6, 0.342], [29.9, 0.345], [31.2, 0.345],
    [32.6, 0.349], [33.9, 0.355], [35.2, 0.356], [36.6, 0.358], [37.9, 0.362], [39.3, 0.362], [40.6, 0.364], [41.9, 0.365],
    [43.3, 0.368], [44.6, 0.37], [45.9, 0.377], [47.3, 0.378], [48.6, 0.38], [49.9, 0.383], [51.3, 0.392], [52.6, 0.392],
    [54, 0.393], [55.3, 0.397], [56.6, 0.401], [58, 0.402], [59.3, 0.404], [60.6, 0.406], [62, 0.411], [63.3, 0.411],
    [64.6, 0.415], [66, 0.416], [67.3, 0.425], [68.7, 0.429], [70, 0.432], [71.3, 0.437], [72.7, 0.444], [74, 0.447],
    [75.3, 0.451], [76.7, 0.455], [78, 0.458], [79.3, 0.465], [80.7, 0.472], [82, 0.478], [83.4, 0.484], [84.7, 0.495],
    [86, 0.506], [87.4, 0.508], [88.7, 0.515], [90, 0.523], [91.4, 0.528], [92.7, 0.534], [94, 0.559], [95.4, 0.578],
    [96.7, 0.609], [98.1, 0.649], [99.4, 0.653], [100, 0.66],
  ],
  // The marked dots of Figure 3: [name, rank %, Gini].
  marked: [
    ["Denmark", 0.6, 0.24],
    ["Sweden", 1.2, 0.25],
    ["European average", 13.5, 0.305],
    ["Canada", 27.3, 0.338],
    ["Japan, Iraq", 49.3, 0.383],
    ["World average", 51.8, 0.392],
    ["United States", 62.8, 0.412],
    ["Venezuela", 74.5, 0.448],
    ["South Africa", 98.4, 0.648],
  ],
  tinderRank: 95.1,

  // Figure 4: the share of women who "like" a man (%), by his looks as a
  // percentile of men (0 = least, 100 = most attractive). Log scale in the article.
  likes: [
    [0, 0.05], [2.5, 0.058], [5, 0.067], [7.5, 0.078], [10, 0.089], [12.5, 0.102], [15, 0.117], [17.5, 0.134],
    [20, 0.155], [22.5, 0.179], [25, 0.205], [27.5, 0.234], [30, 0.268], [32.5, 0.307], [35, 0.352], [37.5, 0.403],
    [40, 0.462], [42.5, 0.529], [45, 0.605], [47.5, 0.693], [50, 0.794], [52.5, 0.949], [55, 1.134], [57.5, 1.343],
    [60, 1.591], [62.5, 1.95], [65, 2.391], [67.5, 2.785], [70, 3.2], [72.5, 3.622], [75, 3.99], [77.5, 4.401],
    [80, 4.873], [82.5, 5.872], [85, 6.957], [87.5, 7.572], [90, 7.968], [92.5, 9.203], [95, 12.809], [97.5, 17.678],
    [100, 21.5],
  ],
};
