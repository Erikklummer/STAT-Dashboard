/*
 * config.js — the lists that drive the whole dashboard.
 *
 * To add a country: add a line to COUNTRIES.
 * To add a metric: add an entry to METRICS. If the metric comes from a new
 * data source (for example Eurostat), also add a file in js/sources/ and
 * register it in js/data.js.
 */
window.Dash = window.Dash || {};

// Countries use their three-letter ISO code (the World Bank understands these).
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
  { code: "EUU", name: "European Union" },
  { code: "WLD", name: "World" },
];

Dash.DEFAULT_COUNTRIES = ["DNK", "SWE", "NOR", "DEU", "USA"];

// Up to 8 countries at once: that's how many colours stay easy to tell apart.
Dash.MAX_COUNTRIES = 8;

// The earliest year we ask the data sources for.
Dash.FIRST_YEAR = 1990;

/*
 * Every metric says where its numbers come from (source + sourceId) and how
 * to show them (unit + format). Formats are defined in js/format.js.
 */
Dash.METRICS = [
  {
    id: "gdp",
    label: "GDP",
    description: "The total value of everything a country produces in a year.",
    unit: "US dollars (current prices)",
    format: "usd",
    source: "worldbank",
    sourceId: "NY.GDP.MKTP.CD",
  },
  {
    id: "gdp_per_capita",
    label: "GDP per person",
    description: "GDP divided by the population. A rough measure of how rich the average person is.",
    unit: "US dollars per person (current prices)",
    format: "usd",
    source: "worldbank",
    sourceId: "NY.GDP.PCAP.CD",
  },
  {
    id: "gdp_per_capita_ppp",
    label: "GDP per person, purchasing power (PPP)",
    description:
      "GDP per person, adjusted for how much things cost in each country. This is the fairest way to compare living standards.",
    unit: "International dollars per person (current prices)",
    format: "intl",
    source: "worldbank",
    sourceId: "NY.GDP.PCAP.PP.CD",
  },
  {
    id: "price_level",
    label: "Price level (USA = 1)",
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
    description: "How much consumer prices rose during the year.",
    unit: "Percent per year",
    format: "percent",
    source: "worldbank",
    sourceId: "FP.CPI.TOTL.ZG",
  },
];
