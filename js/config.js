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
  // Every other country the World Bank has numbers for (Erik, Dec 2026: "many
  // more countries"), A to Z. They can be searched for in "Add a country".
  { code: "AFG", name: "Afghanistan" },
  { code: "ALB", name: "Albania" },
  { code: "DZA", name: "Algeria" },
  { code: "ASM", name: "American Samoa" },
  { code: "AND", name: "Andorra" },
  { code: "AGO", name: "Angola" },
  { code: "ATG", name: "Antigua and Barbuda" },
  { code: "ARG", name: "Argentina" },
  { code: "ARM", name: "Armenia" },
  { code: "ABW", name: "Aruba" },
  { code: "AUT", name: "Austria" },
  { code: "AZE", name: "Azerbaijan" },
  { code: "BHS", name: "Bahamas" },
  { code: "BHR", name: "Bahrain" },
  { code: "BGD", name: "Bangladesh" },
  { code: "BRB", name: "Barbados" },
  { code: "BLR", name: "Belarus" },
  { code: "BEL", name: "Belgium" },
  { code: "BLZ", name: "Belize" },
  { code: "BEN", name: "Benin" },
  { code: "BMU", name: "Bermuda" },
  { code: "BTN", name: "Bhutan" },
  { code: "BOL", name: "Bolivia" },
  { code: "BIH", name: "Bosnia and Herzegovina" },
  { code: "BWA", name: "Botswana" },
  { code: "VGB", name: "British Virgin Islands" },
  { code: "BRN", name: "Brunei" },
  { code: "BGR", name: "Bulgaria" },
  { code: "BFA", name: "Burkina Faso" },
  { code: "BDI", name: "Burundi" },
  { code: "KHM", name: "Cambodia" },
  { code: "CMR", name: "Cameroon" },
  { code: "CPV", name: "Cape Verde" },
  { code: "CYM", name: "Cayman Islands" },
  { code: "CAF", name: "Central African Republic" },
  { code: "TCD", name: "Chad" },
  { code: "CHL", name: "Chile" },
  { code: "COL", name: "Colombia" },
  { code: "COM", name: "Comoros" },
  { code: "COG", name: "Congo" },
  { code: "CRI", name: "Costa Rica" },
  { code: "CIV", name: "Cote d'Ivoire" },
  { code: "HRV", name: "Croatia" },
  { code: "CUB", name: "Cuba" },
  { code: "CUW", name: "Curacao" },
  { code: "CYP", name: "Cyprus" },
  { code: "CZE", name: "Czechia" },
  { code: "DJI", name: "Djibouti" },
  { code: "DMA", name: "Dominica" },
  { code: "DOM", name: "Dominican Republic" },
  { code: "COD", name: "DR Congo" },
  { code: "TLS", name: "East Timor" },
  { code: "ECU", name: "Ecuador" },
  { code: "EGY", name: "Egypt" },
  { code: "SLV", name: "El Salvador" },
  { code: "GNQ", name: "Equatorial Guinea" },
  { code: "ERI", name: "Eritrea" },
  { code: "EST", name: "Estonia" },
  { code: "SWZ", name: "Eswatini" },
  { code: "ETH", name: "Ethiopia" },
  { code: "FRO", name: "Faroe Islands" },
  { code: "FJI", name: "Fiji" },
  { code: "PYF", name: "French Polynesia" },
  { code: "GAB", name: "Gabon" },
  { code: "GMB", name: "Gambia" },
  { code: "GEO", name: "Georgia" },
  { code: "GHA", name: "Ghana" },
  { code: "GIB", name: "Gibraltar" },
  { code: "GRC", name: "Greece" },
  { code: "GRL", name: "Greenland" },
  { code: "GRD", name: "Grenada" },
  { code: "GUM", name: "Guam" },
  { code: "GTM", name: "Guatemala" },
  { code: "GIN", name: "Guinea" },
  { code: "GNB", name: "Guinea-Bissau" },
  { code: "GUY", name: "Guyana" },
  { code: "HTI", name: "Haiti" },
  { code: "HND", name: "Honduras" },
  { code: "HKG", name: "Hong Kong" },
  { code: "HUN", name: "Hungary" },
  { code: "ISL", name: "Iceland" },
  { code: "IDN", name: "Indonesia" },
  { code: "IRN", name: "Iran" },
  { code: "IRQ", name: "Iraq" },
  { code: "IRL", name: "Ireland" },
  { code: "IMN", name: "Isle of Man" },
  { code: "ISR", name: "Israel" },
  { code: "JAM", name: "Jamaica" },
  { code: "JOR", name: "Jordan" },
  { code: "KAZ", name: "Kazakhstan" },
  { code: "KEN", name: "Kenya" },
  { code: "KIR", name: "Kiribati" },
  { code: "XKX", name: "Kosovo" },
  { code: "KWT", name: "Kuwait" },
  { code: "KGZ", name: "Kyrgyzstan" },
  { code: "LAO", name: "Laos" },
  { code: "LVA", name: "Latvia" },
  { code: "LBN", name: "Lebanon" },
  { code: "LSO", name: "Lesotho" },
  { code: "LBR", name: "Liberia" },
  { code: "LBY", name: "Libya" },
  { code: "LIE", name: "Liechtenstein" },
  { code: "LTU", name: "Lithuania" },
  { code: "LUX", name: "Luxembourg" },
  { code: "MAC", name: "Macao" },
  { code: "MDG", name: "Madagascar" },
  { code: "MWI", name: "Malawi" },
  { code: "MYS", name: "Malaysia" },
  { code: "MDV", name: "Maldives" },
  { code: "MLI", name: "Mali" },
  { code: "MLT", name: "Malta" },
  { code: "MHL", name: "Marshall Islands" },
  { code: "MRT", name: "Mauritania" },
  { code: "MUS", name: "Mauritius" },
  { code: "MEX", name: "Mexico" },
  { code: "FSM", name: "Micronesia" },
  { code: "MDA", name: "Moldova" },
  { code: "MCO", name: "Monaco" },
  { code: "MNG", name: "Mongolia" },
  { code: "MNE", name: "Montenegro" },
  { code: "MAR", name: "Morocco" },
  { code: "MOZ", name: "Mozambique" },
  { code: "MMR", name: "Myanmar" },
  { code: "NAM", name: "Namibia" },
  { code: "NRU", name: "Nauru" },
  { code: "NPL", name: "Nepal" },
  { code: "NCL", name: "New Caledonia" },
  { code: "NZL", name: "New Zealand" },
  { code: "NIC", name: "Nicaragua" },
  { code: "NER", name: "Niger" },
  { code: "NGA", name: "Nigeria" },
  { code: "PRK", name: "North Korea" },
  { code: "MKD", name: "North Macedonia" },
  { code: "MNP", name: "Northern Mariana Islands" },
  { code: "OMN", name: "Oman" },
  { code: "PAK", name: "Pakistan" },
  { code: "PLW", name: "Palau" },
  { code: "PSE", name: "Palestine" },
  { code: "PAN", name: "Panama" },
  { code: "PNG", name: "Papua New Guinea" },
  { code: "PRY", name: "Paraguay" },
  { code: "PER", name: "Peru" },
  { code: "PHL", name: "Philippines" },
  { code: "PRT", name: "Portugal" },
  { code: "PRI", name: "Puerto Rico" },
  { code: "QAT", name: "Qatar" },
  { code: "ROU", name: "Romania" },
  { code: "RUS", name: "Russia" },
  { code: "RWA", name: "Rwanda" },
  { code: "KNA", name: "Saint Kitts and Nevis" },
  { code: "LCA", name: "Saint Lucia" },
  { code: "MAF", name: "Saint Martin (French part)" },
  { code: "VCT", name: "Saint Vincent and the Grenadines" },
  { code: "WSM", name: "Samoa" },
  { code: "SMR", name: "San Marino" },
  { code: "STP", name: "Sao Tome and Principe" },
  { code: "SAU", name: "Saudi Arabia" },
  { code: "SEN", name: "Senegal" },
  { code: "SRB", name: "Serbia" },
  { code: "SYC", name: "Seychelles" },
  { code: "SLE", name: "Sierra Leone" },
  { code: "SGP", name: "Singapore" },
  { code: "SXM", name: "Sint Maarten (Dutch part)" },
  { code: "SVK", name: "Slovakia" },
  { code: "SVN", name: "Slovenia" },
  { code: "SLB", name: "Solomon Islands" },
  { code: "SOM", name: "Somalia" },
  { code: "SSD", name: "South Sudan" },
  { code: "LKA", name: "Sri Lanka" },
  { code: "SDN", name: "Sudan" },
  { code: "SUR", name: "Suriname" },
  { code: "CHE", name: "Switzerland" },
  { code: "SYR", name: "Syria" },
  { code: "TJK", name: "Tajikistan" },
  { code: "TZA", name: "Tanzania" },
  { code: "THA", name: "Thailand" },
  { code: "TGO", name: "Togo" },
  { code: "TON", name: "Tonga" },
  { code: "TTO", name: "Trinidad and Tobago" },
  { code: "TUN", name: "Tunisia" },
  { code: "TUR", name: "Turkey" },
  { code: "TKM", name: "Turkmenistan" },
  { code: "TCA", name: "Turks and Caicos Islands" },
  { code: "TUV", name: "Tuvalu" },
  { code: "UGA", name: "Uganda" },
  { code: "UKR", name: "Ukraine" },
  { code: "ARE", name: "United Arab Emirates" },
  { code: "VIR", name: "United States Virgin Islands" },
  { code: "URY", name: "Uruguay" },
  { code: "UZB", name: "Uzbekistan" },
  { code: "VUT", name: "Vanuatu" },
  { code: "VEN", name: "Venezuela" },
  { code: "VNM", name: "Vietnam" },
  { code: "YEM", name: "Yemen" },
  { code: "ZMB", name: "Zambia" },
  { code: "ZWE", name: "Zimbabwe" },
  { code: "EUU", name: "European Union", aggregate: true },
  { code: "WLD", name: "World", aggregate: true },
  // Groups of countries by income (the World Bank's income groups), handy for
  // comparing poorer and richer parts of the world.
  { code: "LIC", name: "Low income", aggregate: true },
  { code: "LMC", name: "Lower middle income", aggregate: true },
  { code: "UMC", name: "Upper middle income", aggregate: true },
  { code: "HIC", name: "High income", aggregate: true },
];

/*
 * REGIONS: parts of the world, for the "Regions" view (on topics with
 * regions: true). They follow the United Nations' list of world regions
 * (the "M49" sub-regions). A region's number is worked out from its
 * countries: the average weighted by how many people live in each, so big
 * countries count for more (for GDP and population it's the total instead).
 * A year only gets a number when countries with at least 80% of the
 * region's people have one, so a few missing countries can't skew it.
 * Codes start with R so they never clash with a country code.
 */
Dash.REGIONS = [
  { code: "RNAM", name: "North America", members: ["USA", "CAN", "BMU", "GRL"] },
  { code: "RCAM", name: "Central America", members: ["MEX", "GTM", "BLZ", "SLV", "HND", "NIC", "CRI", "PAN"] },
  { code: "RCAR", name: "Caribbean", members: ["ATG", "ABW", "BHS", "BRB", "CUB", "CUW", "DMA", "DOM", "GRD", "HTI", "JAM", "KNA", "LCA", "VCT", "TTO", "TCA", "CYM", "PRI", "SXM", "MAF", "VIR", "VGB"] },
  { code: "RSAM", name: "South America", members: ["ARG", "BOL", "BRA", "CHL", "COL", "ECU", "GUY", "PRY", "PER", "SUR", "URY", "VEN"] },
  { code: "RNEU", name: "Northern Europe", members: ["DNK", "EST", "FIN", "ISL", "IRL", "LVA", "LTU", "NOR", "SWE", "GBR", "FRO", "IMN", "CHI"] },
  { code: "RWEU", name: "Western Europe", members: ["AUT", "BEL", "FRA", "DEU", "LIE", "LUX", "MCO", "NLD", "CHE"] },
  { code: "RSEU", name: "Southern Europe", members: ["ALB", "AND", "BIH", "HRV", "GRC", "ITA", "MLT", "MNE", "MKD", "PRT", "SMR", "SRB", "SVN", "ESP", "XKX", "GIB"] },
  { code: "REEU", name: "Eastern Europe", members: ["BLR", "BGR", "CZE", "HUN", "MDA", "POL", "ROU", "RUS", "SVK", "UKR"] },
  { code: "RNAF", name: "Northern Africa", members: ["DZA", "EGY", "LBY", "MAR", "SDN", "TUN"] },
  { code: "RWAF", name: "Western Africa", members: ["BEN", "BFA", "CPV", "CIV", "GMB", "GHA", "GIN", "GNB", "LBR", "MLI", "MRT", "NER", "NGA", "SEN", "SLE", "TGO"] },
  { code: "RMAF", name: "Middle Africa", members: ["AGO", "CMR", "CAF", "TCD", "COG", "COD", "GNQ", "GAB", "STP"] },
  { code: "REAF", name: "Eastern Africa", members: ["BDI", "COM", "DJI", "ERI", "ETH", "KEN", "MDG", "MWI", "MUS", "MOZ", "RWA", "SYC", "SOM", "SSD", "UGA", "TZA", "ZMB", "ZWE"] },
  { code: "RSAF", name: "Southern Africa", members: ["BWA", "SWZ", "LSO", "NAM", "ZAF"] },
  { code: "RWAS", name: "Western Asia (Middle East)", members: ["ARM", "AZE", "BHR", "CYP", "GEO", "IRQ", "ISR", "JOR", "KWT", "LBN", "OMN", "QAT", "SAU", "PSE", "SYR", "TUR", "ARE", "YEM"] },
  { code: "RCAS", name: "Central Asia", members: ["KAZ", "KGZ", "TJK", "TKM", "UZB"] },
  { code: "RSAS", name: "Southern Asia", members: ["AFG", "BGD", "BTN", "IND", "IRN", "MDV", "NPL", "PAK", "LKA"] },
  { code: "REAS", name: "Eastern Asia", members: ["CHN", "HKG", "MAC", "PRK", "JPN", "MNG", "KOR"] },
  { code: "RSEA", name: "Southeast Asia", members: ["BRN", "KHM", "IDN", "LAO", "MYS", "MMR", "PHL", "SGP", "THA", "TLS", "VNM"] },
  { code: "ROCE", name: "Oceania", members: ["AUS", "NZL", "FJI", "PNG", "SLB", "VUT", "NCL", "PYF", "KIR", "MHL", "FSM", "NRU", "PLW", "WSM", "TON", "TUV", "GUM", "MNP", "ASM"] },
];

// Regions sit in the same list as countries (marked region: true), so the
// chart, the numbers and the chips treat them the same way.
Dash.REGIONS.forEach((r) => Dash.COUNTRIES.push({ code: r.code, name: r.name, aggregate: true, region: true }));

Dash.DEFAULT_COUNTRIES = ["DNK", "SWE", "NOR", "DEU", "USA"];
// The regions the "Regions" view starts with.
Dash.DEFAULT_REGIONS = ["RNAM", "RSAM", "RWEU", "RNEU", "RSEU", "REEU", "RSEA"];

// Up to 12 countries at once, one colour each (--series-1 … --series-12 in css/style.css).
Dash.MAX_COUNTRIES = 12;

// The earliest year we ask the data sources for.
Dash.FIRST_YEAR = 1990;

/*
 * TOPICS are the items in the left sidebar, in the order they appear.
 *   id:          short name used in the page address (#topic=...)
 *   label:       the name shown in the sidebar and as the page title
 *   description: one short line shown under the name
 *   icon:        one of the glyph names in js/icons.js
 *   group:       the category the topic is listed under in the sidebar (Economy,
 *                Population, Niche). Topics with the same group sit together.
 *                A category can start with a start page (view: "overview"), shown
 *                as "Overview" in its list; only Niche has one. The others get
 *                their glyph from Dash.CATEGORY_ICONS.
 *                Clicking a category's name only shows or hides its list.
 *                Those in Dash.CLOSED_AT_START start folded shut.
 *   standalone:  (optional) true shows the page as its own entry in the sidebar,
 *                not inside a category (the Singularity index)
 *   metrics:     the ids of the METRICS this topic shows, first one is the default
 *   regions:     (optional) true adds a Countries / Regions switch to the country card
 *   zoomOut:     (optional) true starts the chart's axis at zero with room above
 *   family:      (optional) the id of a topic this one is a tab of. Only that
 *                topic is in the sidebar; its pages show as tabs under the
 *                page title (e.g. every fertility page is under "Fertility")
 *   tab:         the tab's name, when the topic is in a family
 *   aka:         (optional) older or technical names that the sidebar's
 *                search should still find (e.g. "BLS" for US wages and benefits)
 *   sidebarDescription: (optional) the line under the name in the sidebar,
 *                when it should differ from description (a family's first page)
 *   view:        (optional) a page of its own instead of the charts: "map" shows the
 *                fertility decline world map (js/fertility-map.js), "normal" the
 *                Normal distribution page (js/normal.js, where metrics can be []),
 *                "spain" the Spain slide show (js/spain.js, metrics: []),
 *                "milestones" fertility in the years after a country got richer
 *                (js/milestones.js, metrics: []), "immigration" the flow map of
 *                where immigrants and asylum seekers came from (js/immigration.js),
 *                "singularity" the AI singularity charts (js/singularity.js),
 *                "worktime" groceries in minutes of work (js/worktime.js),
 *                "baumol" Baumol's cost disease: goods vs services (js/baumol.js),
 *                "oil" oil prices and African GDP (js/oil.js),
 *                "bls" the BLS article "50 years of the Employment Cost Index" (js/bls.js),
 *                "tinder" the Tinder Inequality charts of "Tinder Experiments II" (js/tinder.js),
 *                "subcontinent" immigration from India, Pakistan, Nepal, Bangladesh, Sri Lanka (js/subcontinent.js),
 *                "us-health" US healthcare next to other rich countries: spending, doctor pay, company profits (js/us-health.js),
 *                "shells" artillery shell production, World War I next to today (js/shells.js),
 *                "new-economy" the US economy on paper and in real life (js/new-economy.js),
 *                "france-fertility" France's early fertility decline (js/france-fertility.js),
 *                "demographics" population pyramids and immigrants needed (js/demographics.js),
 *                "videos" one of Erik's time-lapse videos (js/videos.js),
 *                "housing" Denmark in 3D blocks and every home for sale in its 98 municipalities (js/housing.js),
 *                "housing-parents" compares the income needed for the same home then and now,
 *                "housing-immigration" where immigrants who come for work settle, in 3D blocks (js/housing-immigration.js),
 *                "housing-appreciation" a house's gain from buying to pension age vs the family's income (js/housing-appreciation.js),
 *                "intl-housing" real house prices, homes completed and net migration (js/intl-housing.js),
 *                "denmark" the map of the day and the gallery of Denmark maps (js/denmark-maps.js),
 *                "overview" a category's start page: small charts of every page
 *                in the category (js/overview.js)
 *   firstYear:   (optional) the first year the charts show, when the topic's
 *                numbers go further back than Dash.FIRST_YEAR (1990)
 *   sinceOptions, defaultSince: (optional) the topic's own "Years from"
 *                buttons and the one it starts on
 *   foot:        (optional) the line under the page saying where the numbers
 *                come from, when it isn't the World Bank
 */
/*
 * The newest fertility rate from each country's OWN statistics office.
 * The UN's numbers stop in 2023, so these show the recent fall. They are used
 * in the fertility decline map's "Latest" view (the fall from 2015 to the
 * newest number) and in the box when you point at a country.
 *   year, value: births per woman in that year (as published, often one decimal)
 *   source:      who published it (shown under the number)
 * Checked in November 2026. Countries not listed use the UN's 2023 estimate.
 * Add a country by its three-letter code. Some numbers come from surveys or
 * censuses rather than birth registration, which the source says.
 */
Dash.LATEST_NATIONAL_FERTILITY = {
  // ----- Latin America and the Caribbean -----
  // RENAPER "Nacimientos en Argentina" dashboard (data as of Sep 2026):
  // 2014: 2.32, 2020: 1.63, 2023: 1.28, 2024: 1.15, 2025: 1.04.
  ARG: { year: 2025, value: 1.04, source: "RENAPER, Argentina's national population registry" },
  // INE Chile, provisional vital statistics 2025 (May 2026). First time below 1.
  CHL: { year: 2025, value: 0.99, source: "INE Chile, provisional vital statistics" },
  // DANE vital statistics bulletin (Sep 2026): 1.7 in 2016, 1.1 in 2024, 1.0 in 2025.
  COL: { year: 2025, value: 1.0, source: "DANE, Colombia's statistics office" },
  // INE Uruguay demographic indicators (Nov 2026).
  URY: { year: 2025, value: 1.16, source: "INE Uruguay" },
  // INEC Costa Rica, Indicadores Demográficos 2025 (Nov 2026): 1.77 in 2015.
  CRI: { year: 2025, value: 1.12, source: "INEC Costa Rica" },
  // Official Cuban statistics (ONEI), as reported in Aug 2026: 1.29 in 2024 and 2025.
  CUB: { year: 2025, value: 1.29, source: "ONEI, Cuba's statistics office" },
  // INEGI, Encuesta Intercensal 2025 (Sep 2026): 1.9 in 2019.
  MEX: { year: 2024, value: 1.2, source: "INEGI, Mexico's statistics office (2025 intercensal survey)" },
  // INEI, ENDES 2025 survey (2026).
  PER: { year: 2025, value: 1.7, source: "INEI, Peru's statistics office (ENDES 2025 survey)" },

  // ----- Asia -----
  // Ministry of Data and Statistics (Statistics Korea), Aug 2026: up from 0.75 in 2024.
  KOR: { year: 2025, value: 0.8, source: "Statistics Korea" },
  // Ministry of Health, Labour and Welfare (Jun 2026).
  JPN: { year: 2025, value: 1.14, source: "Japan's Ministry of Health, Labour and Welfare" },
  // DOSM, Vital Statistics Malaysia 2026 (Oct 2026): 1.6 in 2024.
  MYS: { year: 2025, value: 1.5, source: "DOSM, Malaysia's statistics office" },
  // NSO Vietnam, 2025 civil registration and vital statistics report (Nov 2026).
  // (Vietnam's population department gives 1.93 for 2025 from a different method.)
  VNM: { year: 2025, value: 1.66, source: "NSO Vietnam, civil registration data" },
  // PSA survey results (Mar 2026), record low.
  PHL: { year: 2025, value: 1.7, source: "PSA, Philippine Statistics Authority (survey)" },
  // BPS, SUPAS 2025 intercensal survey (May 2026).
  IDN: { year: 2025, value: 2.13, source: "BPS, Indonesia's statistics office (SUPAS 2025 survey)" },
  // Registrar General of India, Sample Registration System report 2023 (Sep 2025).
  IND: { year: 2023, value: 1.9, source: "Registrar General of India (Sample Registration System)" },
  // BBS and UNICEF, MICS 2025 survey: up from 2.3 in 2019.
  BGD: { year: 2025, value: 2.4, source: "BBS, Bangladesh's statistics office (MICS 2025 survey)" },
  // Department of Census and Statistics, 2024 census final report (2026).
  LKA: { year: 2024, value: 1.3, source: "Sri Lanka's Department of Census and Statistics (2024 census)" },
  // TurkStat birth statistics 2025 (May 2026).
  TUR: { year: 2025, value: 1.42, source: "TurkStat, Türkiye's statistics office" },

  // ----- Africa -----
  // CAPMAS, Egypt Family Health Survey 2025, preliminary results (Sep 2026).
  EGY: { year: 2025, value: 2.33, source: "CAPMAS, Egypt's statistics office (2025 survey, preliminary)" },
  // HCP, 2024 general census: 2.2 in 2014.
  MAR: { year: 2024, value: 1.97, source: "HCP, Morocco's planning office (2024 census)" },
  // INS Tunisia, civil registration.
  TUN: { year: 2024, value: 1.54, source: "INS, Tunisia's statistics office" },
  // National Population Commission, NDHS 2023-24 survey (Oct 2025): 5.3 in 2018.
  NGA: { year: 2024, value: 4.8, source: "National Population Commission (NDHS 2023–24 survey)" },
};

/*
 * Old topic ids that now open another page, so saved and shared links keep
 * working: "fertility" was the Fertility "Over time" tab and
 * "fertility-since-2020" its "Since 2020" tab (both removed Dec 2026).
 */
Dash.TOPIC_ALIASES = {
  // The block map and the street map became one (Dec 2026).
  "housing-blocks": "housing",
  fertility: "fertility-map",
  "fertility-since-2020": "fertility-map",
  "europe-population": "europe-great-powers",
  // The Tinder Inequality tabs became one page (Dec 2026).
  "tinder-lorenz": "tinder",
  "tinder-gini": "tinder",
  "tinder-looks": "tinder",
  // France's early fertility decline became one page under Fertility (Jan 2027).
  "france-fertility-men": "france-fertility",
  "france-fertility-after": "france-fertility",
  // The Technology section became the Singularity index (Dec 2026).
  technology: "singularity",
  // Economy and Population lost their "Overview" start pages (Dec 2026).
  economy: "worktime",
  population: "fertility-map",
};

/* The glyph beside a category's name, for categories without a start page. */
Dash.CATEGORY_ICONS = { Economy: "coins", Population: "users" };

/* Categories that are folded shut every time the site opens. */
Dash.CLOSED_AT_START = ["Niche"];

Dash.TOPICS = [
  {
    // Its own pages (js/worktime.js): how many minutes of work it takes to
    // buy groceries, and how much of income goes to food (Erik, Dec 2026).
    // United States only: no other country publishes prices of single items
    // this far back. Numbers and sources: js/data/worktime.js.
    id: "worktime",
    label: "Work time",
    description: "How many minutes an American worker works to buy each grocery item, 1980 to now",
    sidebarDescription: "How long you work to buy groceries",
    icon: "basket",
    group: "Economy",
    family: "worktime",
    tab: "Minutes per item",
    view: "worktime",
    metrics: [],
  },
  {
    id: "worktime-share",
    family: "worktime",
    tab: "Share of income",
    label: "Work time: share of income",
    description: "How much of Americans' after-tax income goes to groceries and eating out, 1929 to 2025",
    icon: "basket",
    group: "Economy",
    view: "worktime",
    metrics: [],
  },
  {
    id: "worktime-mood",
    family: "worktime",
    tab: "Public mood",
    label: "Work time: public mood",
    description: "What Americans feel about grocery prices, next to what prices and pay actually did",
    icon: "basket",
    group: "Economy",
    view: "worktime",
    metrics: [],
  },
  {
    // Its own page (js/new-economy.js, Erik, Jan 2027): US numbers that look
    // great on paper above a hard line, and those that look like 2008 below it.
    // Numbers: js/data/new-economy.js.
    id: "new-economy",
    label: "Dichotomy",
    aka: "the new economy US jobs employment record GDP per person unemployment consumer sentiment college graduates hiring recession 2008 vibecession home buyers age married homeowners living with parents bars",
    description: "Some numbers say the US economy is doing great, others that life is getting harder for the people living in it",
    sidebarDescription: "US economy: great on paper, bad in real life",
    icon: "scale",
    group: "Economy",
    view: "new-economy",
    metrics: [],
  },
  {
    // Its own pages (js/housing.js): Denmark in small 3D blocks (js/housing-blocks.js),
    // the homes for sale in all 98 municipalities, and which of them a household could borrow for. Made from
    // Erik's own house-price map (Dec 2026). Numbers: js/data/housing.js;
    // the mortgage sums: js/housing-model.js.
    id: "housing",
    label: "Housing",
    aka: "3D blocks block map asking price homes for sale age days to sell discount since 2000",
    description: "Explore homes for sale in Denmark and see what your household could afford.",
    sidebarDescription: "Danish homes for sale and home prices relative to income in six countries",
    icon: "house",
    group: "Economy",
    family: "housing",
    tab: "Map",
    view: "housing",
    metrics: [],
  },
  {
    // Its own page (js/housing-immigration.js, Erik, Jan 2027): where the
    // immigrants who come for work settle, on a block map of its own, and if
    // it is enough to push home prices up. Numbers: js/data/housing-immigration.js.
    id: "housing-immigration",
    family: "housing",
    tab: "Immigration location",
    label: "Housing: Immigration location",
    aka: "where do work immigrants live settle municipality Copenhagen foreign workers labour demand 3D blocks block map",
    description: "Where immigrants who come to Denmark for work settle, and whether it is enough to push home prices up",
    icon: "house",
    group: "Economy",
    view: "housing-immigration",
    metrics: [],
  },
  {
    id: "housing-income",
    family: "housing",
    tab: "Who can buy",
    label: "Housing: who can buy",
    description: "What a household must earn to buy each home for sale in any Danish municipality, by price or by size, and how few families earn that",
    icon: "house",
    group: "Economy",
    view: "housing",
    metrics: [],
  },
  {
    id: "housing-market",
    family: "housing",
    tab: "Prices and market",
    label: "Housing: prices and market",
    description: "Prices per m² in all 98 municipalities against their neighbours and Denmark, and how fast homes sell",
    icon: "house",
    group: "Economy",
    view: "housing",
    metrics: [],
  },
  {
    id: "housing-parents",
    family: "housing",
    tab: "Me versus my parents",
    label: "Housing: Me versus my parents",
    description: "What would it take to buy your parents’ home today? Compare the price, down payment and income percentile across generations.",
    icon: "house",
    group: "Economy",
    view: "housing-parents",
    metrics: [],
  },
  {
    id: "housing-times-income",
    family: "housing",
    tab: "Housing Times Income",
    label: "Housing Times Income",
    description: "How many years of income would buy a home in each country’s three largest cities? Compare prices and incomes from 1950 to today.",
    icon: "house",
    group: "Economy",
    view: "housing",
    metrics: [],
  },
  {
    // Its own page (js/housing-appreciation.js), EXPERIMENTAL (Erik, Dec 2026):
    // a family buys a house at 32 and keeps it until the pension age; how big
    // is the house's gain next to everything they earned? Copenhagen
    // suburbs first, City of Copenhagen and all Denmark to compare. Numbers:
    // js/data/housing-appreciation.js; sums: js/housing-appreciation-model.js.
    id: "housing-appreciation",
    label: "Housing appreciation",
    aka: "house price gain equity wealth pension mortgage experimental",
    description: "Experimental: compare a home's gain in value with the family's income, with or without adjusting for inflation",
    sidebarDescription: "A house's gain vs a working life's income",
    icon: "house",
    group: "Economy",
    view: "housing-appreciation",
    metrics: [],
  },
  {
    // Its own page (js/intl-housing.js), TEMPORARY ("midlertidig", Erik, Dec
    // 2026): real house prices in nine countries, homes completed each year in Spain, Canada, the UK, Denmark, the
    // US and Sweden, the financial crisis crash, and net migration on top.
    // Numbers: js/data/intl-housing.js (tools/build-intl-housing.py).
    id: "intl-housing",
    label: "International Housing (midlertidig)",
    aka: "real house prices Nordic Norway Finland Iceland house building completions construction financial crisis net migration immigration Spain Canada UK Sweden US",
    description: "Real house prices in nine countries since 2000, homes completed each year in six, how the financial crisis crashed house building, and net migration on the same scale",
    sidebarDescription: "Real house prices, homes built and migration",
    icon: "house",
    group: "Economy",
    view: "intl-housing",
    metrics: [],
  },
  {
    // Its own pages (js/baumol.js): why services keep getting more expensive
    // while goods get cheaper (Erik, Dec 2026). United States only: the BLS is
    // the only office with prices of single services and productivity of single
    // industries this far back. Numbers and sources: js/data/baumol.js.
    id: "baumol",
    label: "Why services get pricier",
    aka: "Baumol's cost disease",
    description: "Baumol's cost disease: why services like hospitals, college and childcare keep getting pricier while TVs, toys and computers get cheaper",
    sidebarDescription: "Baumol's cost disease: services up, goods down",
    icon: "tag",
    group: "Economy",
    family: "baumol",
    tab: "Goods vs services",
    view: "baumol",
    metrics: [],
  },
  {
    id: "baumol-why",
    family: "baumol",
    tab: "Why it happens",
    label: "Why services get pricier: why it happens",
    description: "Output per hour, prices and pay in 33 US industries, 2000 to 2023",
    icon: "tag",
    group: "Economy",
    view: "baumol",
    metrics: [],
  },
  {
    id: "baumol-feel",
    family: "baumol",
    tab: "Feels vs facts",
    label: "Why services get pricier: feels vs facts",
    description: "How Americans feel about prices, next to what an hour of pay actually buys",
    icon: "tag",
    group: "Economy",
    view: "baumol",
    metrics: [],
  },
  {
    // Its own pages (js/bls.js): the 8 charts of the BLS Monthly Labor Review
    // article "50 years of the Employment Cost Index" (Erik, Dec 2026), one
    // per tab. Numbers: js/data/bls.js.
    id: "bls",
    label: "US wages and benefits",
    aka: "BLS ECI Employment Cost Index Bureau of Labor Statistics",
    description: "50 years of the Employment Cost Index: what US employers pay their workers, from the article's 8 charts",
    sidebarDescription: "Wages and benefits: 50 years of the ECI",
    icon: "briefcase",
    group: "Economy",
    family: "bls",
    tab: "Wage growth",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-inflation",
    family: "bls",
    label: "US wages and benefits: wages vs inflation",
    description: "Private wages before and after inflation, 1975 to 1985",
    icon: "briefcase",
    group: "Economy",
    tab: "Wages vs inflation",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-benefits",
    family: "bls",
    label: "US wages and benefits: wages and benefits",
    description: "Total compensation, wages and benefits in private industry, 1975 to 1985",
    icon: "briefcase",
    group: "Economy",
    tab: "Wages and benefits",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-government",
    family: "bls",
    label: "US wages and benefits: private vs government",
    description: "Wages and benefits in private industry and in state and local government, 1982 to 2000",
    icon: "briefcase",
    group: "Economy",
    tab: "Private vs government",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-seasonal",
    family: "bls",
    label: "US wages and benefits: seasonal swings",
    description: "Benefit costs with and without seasonal adjustment, 1990 to 1995",
    icon: "briefcase",
    group: "Economy",
    tab: "Seasonal swings",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-health",
    family: "bls",
    label: "US wages and benefits: health insurance",
    description: "Wages, benefits and health insurance costs, 1995 to 2015",
    icon: "briefcase",
    group: "Economy",
    tab: "Health insurance",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-industry",
    family: "bls",
    label: "US wages and benefits: wages by industry",
    description: "Wages in construction, finance, healthcare and leisure and hospitality, 1995 to 2015",
    icon: "briefcase",
    group: "Economy",
    tab: "By industry",
    view: "bls",
    metrics: [],
  },
  {
    id: "bls-union",
    family: "bls",
    label: "US wages and benefits: union vs nonunion",
    description: "Compensation of union and nonunion workers, 2001 to 2025",
    icon: "briefcase",
    group: "Economy",
    tab: "Union vs nonunion",
    view: "bls",
    metrics: [],
  },
  {
    // Its own pages (js/us-health.js, Erik, Dec 2026): how the US health
    // system compares with the EU and other rich countries, and who earns
    // what in it. Numbers: js/data/us-health.js (OECD, BLS, SEC filings).
    id: "us-health",
    label: "US Healthcare",
    family: "us-health",
    tab: "Health spending",
    aka: "health care healthcare spending public private OECD doctors physicians salaries insurers UnitedHealth profit margins PBM",
    description: "Health spending in the US, the EU and other rich countries: share of GDP, dollars per person, public vs private",
    sidebarDescription: "Spending, doctor pay and company profits",
    icon: "health",
    group: "Economy",
    view: "us-health",
    metrics: [],
  },
  {
    id: "us-health-doctors",
    family: "us-health",
    tab: "Doctor pay",
    label: "US Healthcare: doctor pay",
    description: "What general practitioners and specialists earn in the US, the EU and other rich countries",
    icon: "health",
    group: "Economy",
    view: "us-health",
    metrics: [],
  },
  {
    id: "us-health-profits",
    family: "us-health",
    tab: "Company profits",
    label: "US Healthcare: company profits",
    description: "Profit margins of US health insurers, drug middlemen, wholesalers, hospitals and drug makers, next to supermarkets",
    icon: "health",
    group: "Economy",
    view: "us-health",
    metrics: [],
  },
  {
    // A world map of how much fertility fell in each country over ten years.
    // Its numbers are stored with the dashboard (js/data/), so it goes back to 1950.
    // All the fertility pages are tabs of this one (Erik, Dec 2026); the
    // sidebar shows only "Fertility", and the map is the first page you see.
    // (The "Over time" line charts were removed in Dec 2026, Erik's ask; old
    // links to them, #topic=fertility, open this map: see TOPIC_ALIASES.)
    id: "fertility-map",
    family: "fertility-map",
    tab: "Decline map",
    label: "Fertility",
    description: "How much births per woman fell, decade by decade",
    sidebarDescription: "Births per woman: on a map, from a shared reference point, and France since 1800",
    icon: "family",
    group: "Population",
    metrics: ["fertility_rate"],
    view: "map",
  },
  {
    // Its own page (js/milestones.js): births per woman before and after a
    // country's GDP per person passed $5,000, $10,000 or $15,000, or 2000/2010/2019.
    id: "fertility-gdp",
    family: "fertility-map",
    tab: "Standardised reference point",
    label: "Fertility from a standardised reference point",
    description: "Births per woman before and after a GDP milestone or a year",
    icon: "wallet",
    group: "Population",
    view: "milestones",
    metrics: [],
  },
  {
    // Its own page (js/france-fertility.js, Erik, Dec 2026): how French
    // families got smaller about a century before Germany's and Britain's,
    // the men France lacked in 1939, and the higher fertility after the war.
    // One page to scroll, under Fertility since Jan 2027 (it was a sidebar
    // entry with three tabs; their links open it, see TOPIC_ALIASES).
    // Numbers: js/data/france-fertility.js.
    id: "france-fertility",
    family: "fertility-map",
    tab: "France's early decline",
    label: "France's early fertility decline",
    aka: "Men in 1939 After 1945 Germany UK birth rate total fertility rate TFR demographic transition World War II WW2 army soldiers military age population baby boom",
    description: "French families got smaller almost a century before Germany's and Britain's",
    icon: "family",
    group: "Population",
    view: "france-fertility",
    metrics: [],
  },
  {
    // Its own pages (js/demographics.js, Erik, Dec 2026): population pyramids
    // from 2015 or 2019 for 51 countries, and how many immigrants a year it
    // takes to keep them the same, as five-year averages.
    // Numbers: js/data/demographics.js (tools/build-demographics.py).
    id: "demographics",
    family: "demographics",
    tab: "One country",
    label: "Demographics",
    aka: "population pyramid replacement migration immigrants needed immigration ageing aging age structure workers retirees",
    description: "How many immigrants a country needs to keep its population pyramid the same",
    sidebarDescription: "Immigrants needed to keep the population pyramid",
    icon: "users",
    group: "Population",
    view: "demographics",
    metrics: [],
  },
  {
    id: "demographics-countries",
    family: "demographics",
    tab: "All countries",
    label: "Demographics: all countries",
    description: "How many immigrants EU and North American countries need to keep their population pyramids the same",
    icon: "users",
    group: "Population",
    view: "demographics",
    metrics: [],
  },
  {
    // Children and older people for every 100 people of working age
    // (Erik, Dec 2026). Working age is 18 to 64, as Erik asked; most
    // statistics (World Bank, OECD) use 15 to 64 instead. The numbers come
    // with the dashboard (js/data/dependency.js, from the UN's population by
    // single year of age), so they go back to 1950 and load at once.
    id: "dependency",
    label: "Dependency ratio",
    description: "Children under 18 and people 65 and over, for every 100 people of working age (18 to 64)",
    sidebarDescription: "Young and old per 100 people of working age",
    icon: "scale",
    group: "Population",
    metrics: ["dependency_total", "dependency_young", "dependency_old"],
    regions: true,
    // The UN's numbers start in 1950, so the "Years from" buttons do too.
    firstYear: 1950,
    sinceOptions: [1950, 1970, 1990, 2010],
    defaultSince: 1950,
    // The line under the page (instead of the World Bank's).
    foot:
      'Data from the <a href="https://population.un.org/wpp/" target="_blank" rel="noopener">UN World Population Prospects 2024</a> ' +
      "(population on 1 July by single year of age, 1950 to 2023), stored with the dashboard. " +
      "Regions add up the people in their countries.",
  },
  {
    // Its own page (js/immigration.js): a map of Europe and North America.
    // Click a country to see lines from every country its newcomers came from
    // since 2020, as immigrants or as asylum seekers. The numbers are stored
    // with the dashboard (js/data/immigration.js, made by tools/build-immigration.js).
    id: "immigration",
    label: "Immigration",
    description: "Where people moving to Europe and North America came from since 2020",
    icon: "flow",
    group: "Population",
    view: "immigration",
    metrics: [],
  },
  {
    // Its own page (js/subcontinent.js, Erik, Dec 2026): immigration to
    // Denmark from India, Pakistan, Nepal, Bangladesh and Sri Lanka since
    // 2019, why they came, the jobs they hold and what those jobs pay.
    // Numbers: js/data/subcontinent.js (Statistics Denmark).
    id: "subcontinent",
    label: "Subcontinent immigration",
    family: "subcontinent",
    tab: "Immigration",
    aka: "South Asia India Pakistan Nepal Bangladesh Sri Lanka immigrants Denmark students work permits pay",
    description: "People from India, Pakistan, Nepal, Bangladesh and Sri Lanka moving to Denmark since 2019: why they came, their jobs and pay",
    sidebarDescription: "India, Pakistan, Nepal, Bangladesh, Sri Lanka in Denmark",
    icon: "globe",
    group: "Population",
    view: "subcontinent",
    metrics: [],
  },
  {
    // A tab of Subcontinent immigration (Erik, Dec 2026): Wolt's food delivery
    // couriers, how many there are and how many are foreign. Numbers: js/data/wolt.js.
    id: "subcontinent-wolt",
    family: "subcontinent",
    tab: "Wolt couriers",
    label: "Subcontinent immigration: Wolt couriers",
    aka: "Wolt bude kurerer food delivery gig",
    description: "Wolt's food delivery couriers in Denmark: how many there are, and how many are foreign",
    icon: "globe",
    group: "Population",
    view: "subcontinent",
    metrics: [],
  },
  {
    // Its own page (js/normal.js) instead of the World Bank charts: type in a
    // height and see it on the bell curves of four countries.
    id: "normal",
    label: "Normal distributions",
    aka: "Height and grip strength IQ bell curve normal distribution sex composition variability",
    description: "Height, grip strength and IQ on bell curves: how you compare, and the share of men and women at each point of the curve",
    icon: "bell",
    group: "Population",
    view: "normal",
    metrics: [],
  },
  {
    // Its own pages (js/singularity.js): charts that people point to as signs
    // of an AI "singularity", rebuilt from Erik's pictures (Dec 2026). The
    // numbers and their sources are in js/data/singularity.js. Its pages are
    // tabs, like Fertility's; all use view "singularity".
    id: "singularity",
    label: "Singularity index",
    aka: "AI progress Technology",
    standalone: true,
    description: "Track changes in AI use, technology and society across 11 metrics.",
    sidebarDescription: "AI speeding things up: the web, code, math, security, money, jobs",
    icon: "chip",
    group: "Singularity index",
    family: "singularity",
    tab: "Overview",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-coding",
    family: "singularity",
    tab: "AI coding",
    label: "Singularity index: AI coding",
    description: "How AI model scores changed in 2025 and 2026, with coding examples from each quarter",
    icon: "curve",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-web",
    family: "singularity",
    tab: "The web",
    label: "Singularity index: the web",
    description: "AI-written webpages and articles, bot traffic and Wikipedia",
    icon: "curve",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-games",
    family: "singularity",
    tab: "Code, games & apps",
    label: "Singularity index: code, games and apps",
    description: "GitHub uploads, new Steam games, games disclosing AI, and new iOS apps",
    icon: "curve",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-math",
    family: "singularity",
    tab: "Math & science",
    label: "Singularity index: math and science",
    description: "Famous math problems solved since 2000, open problems solved by AI in 2026, and protein structures predicted by AI",
    icon: "curve",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-agents",
    family: "singularity",
    tab: "Security & agents",
    label: "Singularity index: security and agents",
    description: "Cyber incidents, attacks and security holes, how much AI is used and what is spent on it",
    icon: "curve",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-money",
    family: "singularity",
    tab: "Chips, power & money",
    label: "Singularity index: chips, power and money",
    description: "Chip sales, the tech giants' spending, data centers' electricity use and US research",
    icon: "chip",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    id: "singularity-jobs",
    family: "singularity",
    tab: "Jobs & courts",
    label: "Singularity index: jobs and courts",
    description: "Young customer service workers, and people suing without a lawyer",
    icon: "chip",
    group: "Singularity index",
    view: "singularity",
    metrics: [],
  },
  {
    // The Niche category's start page (js/overview.js): the pages Erik wants
    // out of the way, at the bottom of the sidebar.
    id: "niche",
    label: "Niche",
    description: "Dating apps, Europe's population, Spain, oil in Africa, artillery shells, GDP and maps of Denmark: a quick look at every page",
    sidebarDescription: "Dating apps, Europe, Spain, oil, shells, GDP and maps",
    icon: "compass",
    group: "Niche",
    view: "overview",
    metrics: [],
  },
  {
    // Its own page (js/tinder.js): the 4 charts of the blog post "Tinder
    // Experiments II" (worst-online-dater, Medium, 2015), which measures how
    // unequally Tinder "likes" are shared, like income (Erik, Dec 2026). One
    // page to scroll (the four tabs were combined at Erik's ask; their old
    // links open it, see TOPIC_ALIASES). Numbers: js/data/tinder.js.
    id: "tinder",
    label: "Dating app inequality",
    aka: "Tinder Inequality Gini Lorenz",
    description: "How unequally Tinder \"likes\" are shared between men, measured like income inequality, from a 2015 blog experiment",
    sidebarDescription: "Likes shared like income: Lorenz curve and Gini",
    icon: "heart",
    group: "Niche",
    view: "tinder",
    metrics: [],
  },
  {
    // The "Videos" section (Erik, Dec 2026): his time-lapse videos, played in
    // the dashboard and saved as video files (js/videos.js). Each video is its
    // own entry. This one: Europe's population with the great powers in colour
    // (the UK, France, Germany, Italy, Spain, Russia). It is about population,
    // so it is listed under Population (under a "Videos" heading until Dec 2026).
    // The first video, "European Population Distribution", was removed at
    // Erik's ask (Dec 2026); its old link opens this one (TOPIC_ALIASES).
    id: "europe-great-powers",
    label: "Europe's Great Powers",
    description: "The UK, France, Germany, Italy, Spain and Russia's share of Europe's population, 1600 to today: a time lapse",
    sidebarDescription: "UK, France, Germany, Italy, Spain, Russia",
    icon: "film",
    group: "Niche",
    view: "videos",
    metrics: [],
  },
  {
    // Its own page (js/spain.js): a click-through slide show about Spain's
    // economy now and ahead, made from Erik's outline. The slides are in Danish.
    // Listed under Economy (it was under "Countries" until Dec 2026).
    id: "spain",
    label: "Spain's economy",
    description: "Spain's economy now and ahead: a slide show",
    icon: "slides",
    group: "Niche",
    view: "spain",
    metrics: [],
  },
  {
    // Its own pages (js/oil.js): how much harder the oil price hits the GDP
    // of Africa's oil exporters than other countries (Erik, Dec 2026). The
    // oil price is in js/data/oil.js; the countries' numbers come live from
    // the World Bank.
    id: "oil-africa",
    label: "Oil and Africa",
    description: "GDP per person in Africa's oil exporters, other African countries and oil producers elsewhere, next to the oil price",
    sidebarDescription: "How oil prices swing African GDP",
    icon: "drop",
    group: "Niche",
    family: "oil-africa",
    tab: "GDP and oil price",
    view: "oil",
    metrics: [],
  },
  {
    id: "oil-africa-crash",
    family: "oil-africa",
    tab: "Oil price crashes",
    label: "Oil and Africa: oil price crashes",
    description: "How much GDP per person rose or fell in each country while the oil price crashed",
    icon: "drop",
    group: "Niche",
    view: "oil",
    metrics: [],
  },
  {
    id: "oil-africa-share",
    family: "oil-africa",
    tab: "How much oil",
    label: "Oil and Africa: how much oil",
    description: "How much of each economy, and of what it sells abroad, is oil",
    icon: "drop",
    group: "Niche",
    view: "oil",
    metrics: [],
  },
  {
    // Its own pages (js/shells.js, Erik, Dec 2026): how many artillery shells
    // the countries of World War I made, next to today, and how the EU has
    // scaled up since 2022. Numbers and sources: js/data/shells.js.
    id: "shells",
    label: "Artillery shell production",
    family: "shells",
    tab: "Then and now",
    aka: "World War I WW1 first world war munitions ammunition 155 mm EU Ukraine Russia war defence",
    description: "How many artillery shells the countries of World War I made in a year, next to the EU, Russia, North Korea and the US today",
    sidebarDescription: "World War I next to the EU today",
    icon: "shell",
    group: "Niche",
    view: "shells",
    metrics: [],
  },
  {
    id: "shells-ww1",
    family: "shells",
    tab: "World War I",
    label: "Artillery shell production: World War I",
    description: "Shells made by each country and each side, 1914 to 1918",
    icon: "shell",
    group: "Niche",
    view: "shells",
    metrics: [],
  },
  {
    id: "shells-eu",
    family: "shells",
    tab: "Since 2022",
    label: "Artillery shell production: since 2022",
    description: "How the EU has scaled up shell production since Russia's invasion of Ukraine, and when it would match France in 1917",
    icon: "shell",
    group: "Niche",
    view: "shells",
    metrics: [],
  },
  {
    id: "gdp",
    label: "GDP metrics",
    description: "Economy size, income and prices",
    icon: "chart",
    group: "Niche",
    metrics: ["gdp", "gdp_per_capita", "gdp_per_capita_ppp", "price_level", "inflation"],
  },
  {
    // Its own pages (js/denmark-maps.js): a new map of Denmark every day and a
    // gallery of them all, every one drawn with the same template (Erik, Dec
    // 2026). Data: js/data/denmark/, made by tools/denmark-maps.
    id: "denmark",
    label: "Denmark maps",
    aka: "map of the day Danmark danmarkskort kort municipalities kommuner",
    description: "A new map of Denmark every day, always drawn the same way",
    sidebarDescription: "A new map of Denmark every day",
    icon: "map",
    group: "Niche",
    family: "denmark",
    tab: "Map of the day",
    view: "denmark",
    metrics: [],
  },
  {
    id: "denmark-all",
    family: "denmark",
    tab: "All maps",
    label: "All Denmark maps",
    description: "Every map in the collection. Pick a theme, search, and click a map to open it",
    icon: "map",
    group: "Niche",
    view: "denmark",
    metrics: [],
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
   *            to the chart by itself (up to 12 lines in total).
   */
  //
  // (The fertility one, "Since 2020", was removed in Dec 2026; none are listed now.)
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
    regionTotal: true, // a region's GDP is its countries' GDP added up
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
      "How many children an average woman would have in her lifetime at today's rates. Around 2.1 keeps a population stable without migration. 2024 to 2026 come from each country's own statistics office (collected by @BirthGauge), and 2026 counts only the first months of the year; earlier years come from the World Bank.",
    unit: "Births per woman",
    format: "decimal2",
    source: "worldbank",
    sourceId: "SP.DYN.TFRT.IN",
    // From 2024 on: the countries' own newest numbers (js/data/fertility-latest.js).
    latest: "FERTILITY_LATEST",
    // Draws a dashed line across the chart at this value.
    referenceLine: { value: 2.1, label: "Replacement level 2.1" },
  },
  {
    // The three Dependency ratio tabs (js/sources/unwpp.js, numbers in js/data/dependency.js).
    id: "dependency_total",
    label: "Dependents per 100 people of working age",
    shortLabel: "All dependents",
    description:
      "Children under 18 and people 65 and over, added up, for every 100 people aged 18 to 64. 60 means every 100 people of working age have 60 others to support; the higher it is, the fewer workers there are for each dependent. (Most statistics use 15 to 64 as working age; this page uses 18 to 64.)",
    unit: "Per 100 people aged 18–64",
    format: "per100",
    source: "unwpp",
    sourceId: "total",
    compareGroup: "dependency",
  },
  {
    id: "dependency_young",
    label: "Children per 100 people of working age",
    shortLabel: "Under 18",
    description: "People under 18 for every 100 people aged 18 to 64. It falls when fewer children are born.",
    unit: "Per 100 people aged 18–64",
    format: "per100",
    source: "unwpp",
    sourceId: "young",
    compareGroup: "dependency",
  },
  {
    id: "dependency_old",
    label: "People 65+ per 100 people of working age",
    shortLabel: "65 and over",
    description: "People aged 65 and over for every 100 people aged 18 to 64. It rises as people live longer and big generations retire.",
    unit: "Per 100 people aged 18–64",
    format: "per100",
    source: "unwpp",
    sourceId: "old",
    compareGroup: "dependency",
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
    regionTotal: true,
  },
];
