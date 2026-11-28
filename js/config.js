/*
 * config.js — the lists that drive the whole dashboard.
 *
 * To add a topic (a new item in the left sidebar): add an entry to TOPICS,
 *   list the metrics it shows, and add those metrics to METRICS below.
 * To add a country: add a line to COUNTRIES.
 * To add a metric: add an entry to METRICS. If the metric comes from a new
 *   data source (for example Eurostat), also add a file in js/sources/ and
 *   load it in index.html.
 */
window.Dash = window.Dash || {};

// Countries use their three-letter ISO code (the World Bank understands these).
// aggregate: true marks a group of countries (EU, World, income groups). Those are left out of
// the grey "other countries" in the two-statistic charts unless you tick them.
Dash.COUNTRIES = [
  { code: "DNK", name: "Denmark" },
  { code: "SWE", name: "Sweden" },
  { code: "NOR", name: "Norway" },
  { code: "FIN", name: "Finland" },
  { code: "DEU", name: "Germany" },
  { code: "NLD", name: "Netherlands" },
  { code: "FRA", name: "France" },
  { code: "GBR", name: "United Kingdom" },
  { code: "ESP", name: "Spain" },
  { code: "ITA", name: "Italy" },
  { code: "POL", name: "Poland" },
  { code: "USA", name: "United States" },
  { code: "CAN", name: "Canada" },
  { code: "JPN", name: "Japan" },
  { code: "KOR", name: "South Korea" },
  { code: "CHN", name: "China" },
  { code: "IND", name: "India" },
  { code: "BRA", name: "Brazil" },
  { code: "AUS", name: "Australia" },
  { code: "ZAF", name: "South Africa" },
  { code: "EUU", name: "European Union", aggregate: true },
  { code: "WLD", name: "World", aggregate: true },
  // Groups of countries by income (the World Bank's income groups), handy for
  // comparing poorer and richer parts of the world.
  { code: "LIC", name: "Low income", aggregate: true },
  { code: "LMC", name: "Lower middle income", aggregate: true },
  { code: "UMC", name: "Upper middle income", aggregate: true },
  { code: "HIC", name: "High income", aggregate: true },
];

Dash.DEFAULT_COUNTRIES = ["DNK", "SWE", "NOR", "DEU", "USA"];

// Up to 8 countries at once: that's how many colours stay easy to tell apart.
Dash.MAX_COUNTRIES = 8;

// The earliest year we ask the data sources for.
Dash.FIRST_YEAR = 1990;

/*
 * TOPICS are the items in the left sidebar, in the order they appear.
 *   id:          short name used in the page address (#topic=...)
 *   label:       the name shown in the sidebar and as the page title
 *   description: one short line shown under the name
 *   icon:        one of the glyph names in js/icons.js
 *   group:       a heading the topic is listed under (topics with the same group sit together)
 *   metrics:     the ids of the METRICS this topic shows, first one is the default
 */
Dash.TOPICS = [
  {
    id: "gdp",
    label: "GDP metrics",
    description: "Economy size, income and prices",
    icon: "chart",
    group: "Economy",
    metrics: ["gdp", "gdp_per_capita", "gdp_per_capita_ppp", "price_level", "inflation"],
  },
  {
    id: "fertility",
    label: "Fertility",
    description: "Births per woman and birth rates",
    icon: "family",
    group: "Population",
    metrics: ["fertility_rate", "birth_rate", "teen_births"],
  },
  // Add the next topic here (above the pre-made views), for example:
  // {
  //   id: "electricity",
  //   label: "Electricity prices",
  //   description: "What households pay per kWh",
  //   icon: "bolt",
  //   group: "Energy",
  //   metrics: ["electricity_price"],
  // },
  /*
   * Pre-made views (the "Pre-made" group, pinned to the bottom of the sidebar).
   * A pre-made view opens with its own countries and years already picked,
   * and a short story above the numbers. Your own picks come back when you
   * go to a normal topic again.
   *   preset:  { countries: [...], since: year, year: focus year (optional) }
   *   story:   { intro, examples, emptyNote }
   *            Each example is { country, title, text }. Its country is added
   *            to the chart by itself (up to 8 lines in total).
   */
  {
    id: "fertility-since-2020",
    label: "Fertility change in the world since 2020",
    description: "Births per woman, the world and income groups",
    icon: "trendDown",
    group: "Pre-made",
    metrics: ["fertility_rate"],
    preset: { countries: ["WLD", "LIC", "LMC", "UMC", "HIC"], since: 2020 },
    story: {
      intro:
        "How many children an average woman has, and how that has changed since 2020: for the world as a whole and for poorer and richer groups of countries.",
      examples: [
        // Add country examples here, for example:
        // { country: "IND", title: "A short headline", text: "One or two sentences on what happened and why." },
      ],
      emptyNote: "Examples of countries where fertility has fallen sharply since 2020 are coming here.",
    },
  },
];

/*
 * Every metric says where its numbers come from (source + sourceId) and how
 * to show them (unit + format). Formats are defined in js/format.js.
 * shortLabel is the name on the metric tabs above the charts.
 * compareGroup (optional): metrics with the same compareGroup, or the same
 *   unit, can sit side by side on one dumbbell chart.
 * A metric that isn't listed in any topic can still be picked as the second
 *   statistic in the two-statistic charts (for example Population).
 */
Dash.METRICS = [
  {
    id: "gdp",
    label: "GDP",
    shortLabel: "GDP",
    description: "The total value of everything a country produces in a year.",
    unit: "US dollars (current prices)",
    format: "usd",
    source: "worldbank",
    sourceId: "NY.GDP.MKTP.CD",
  },
  {
    id: "gdp_per_capita",
    label: "GDP per person",
    shortLabel: "Per person",
    description: "GDP divided by the population. A rough measure of how rich the average person is.",
    unit: "US dollars per person (current prices)",
    format: "usd",
    source: "worldbank",
    sourceId: "NY.GDP.PCAP.CD",
    compareGroup: "dollars-per-person",
  },
  {
    id: "gdp_per_capita_ppp",
    label: "GDP per person, purchasing power (PPP)",
    shortLabel: "Purchasing power",
    description:
      "GDP per person, adjusted for how much things cost in each country. This is the fairest way to compare living standards.",
    unit: "International dollars per person (current prices)",
    format: "intl",
    source: "worldbank",
    sourceId: "NY.GDP.PCAP.PP.CD",
    compareGroup: "dollars-per-person",
  },
  {
    id: "price_level",
    label: "Price level (USA = 1)",
    shortLabel: "Price level",
    description:
      "How expensive a country is compared with the United States. 1.2 means things cost about 20% more than in the US.",
    unit: "Ratio, United States = 1",
    format: "ratio",
    source: "worldbank",
    sourceId: "PA.NUS.PPPC.RF",
  },
  {
    id: "inflation",
    label: "Inflation",
    shortLabel: "Inflation",
    description: "How much consumer prices rose during the year.",
    unit: "Percent per year",
    format: "percent",
    source: "worldbank",
    sourceId: "FP.CPI.TOTL.ZG",
  },
  {
    id: "fertility_rate",
    label: "Fertility rate",
    shortLabel: "Fertility rate",
    description:
      "How many children an average woman would have in her lifetime at today's rates. Around 2.1 keeps a population stable without migration.",
    unit: "Births per woman",
    format: "decimal2",
    source: "worldbank",
    sourceId: "SP.DYN.TFRT.IN",
    // Draws a dashed line across the chart at this value.
    referenceLine: { value: 2.1, label: "Replacement level 2.1" },
  },
  {
    id: "birth_rate",
    label: "Birth rate",
    shortLabel: "Birth rate",
    description: "Babies born during the year for every 1,000 people living in the country.",
    unit: "Births per 1,000 people",
    format: "decimal1",
    source: "worldbank",
    sourceId: "SP.DYN.CBRT.IN",
  },
  {
    id: "teen_births",
    label: "Teen births",
    shortLabel: "Teen births",
    description: "Babies born to women aged 15 to 19, for every 1,000 women that age.",
    unit: "Births per 1,000 women aged 15–19",
    format: "decimal1",
    source: "worldbank",
    sourceId: "SP.ADO.TFRT",
  },
  {
    // Not in a topic: used for bubble sizes, and can be picked as a second statistic.
    id: "population",
    label: "Population",
    shortLabel: "Population",
    description: "How many people live in the country.",
    unit: "People",
    format: "count",
    source: "worldbank",
    sourceId: "SP.POP.TOTL",
  },
];
