/*
 * Prices and incomes in local currency. The city order is fixed by present
 * city population (see README for geography). Each pair is
 * [price, annual income]. Keep observations separate from reconstructions.
 * See README for the source extracts and the index series used below.
 */
(function () {
  // Denmark: every year uses the same yardstick, so the years compare fairly.
  // Price = the city's median listed apartment size (Boligsiden, Dec 2026) x the
  // mean realised sale price per m² for apartments over four quarters
  // (Finans Danmark BM010: 2000K1-K4, 2010K1-K4 and the latest 2025K4-2026K3).
  // Income = the municipality's median family income before tax, interpolated
  // inside the INDKF122 income bands (families, singles included).
  const BM010 = {
    copenhagen: { 2000: [11657, 12329, 12528, 13035], 2010: [22321, 23326, 23164, 23252], today: [68169, 73077, 74986, 74372] },
    aarhus: { 2000: [12006, 12926, 13072, 12491], 2010: [22478, 23516, 23282, 22786], today: [38803, 39851, 42373, 46564] },
    odense: { 2000: [8582, 9131, 8873, 8531], 2010: [13597, 15415, 14384, 14731], today: [23924, 24307, 25814, 25862] },
  };
  const INDKF122 = {
    copenhagen: { 2000: 210754, 2010: 286059, today: 458103 },
    aarhus: { 2000: 239147, 2010: 307490, today: 429022 },
    odense: { 2000: 238567, 2010: 306807, today: 433178 },
  };
  function medianSize(area) {
    const values = area.listings.listings.map(l => l.m2).sort((a, b) => a - b);
    return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
  }
  function apartment(id, sqm) {
    const pair = year => [Math.round(sqm * BM010[id][year].reduce((a, b) => a + b) / 4), INDKF122[id][year]];
    return { today: pair("today"), 2010: pair(2010), 2000: pair(2000), sqm };
  }
  // Statistics Canada 11-10-0190 reports 2010 incomes in 2024 dollars.
  // Undo the CPI adjustment to match the nominal CREA price (World Bank FP.CPI.TOTL).
  const cad2010 = income => Math.round(income / 1.38108185460789);
  const city = (id, name, lon, lat, data) => ({ id, name, lon, lat, ...data });
  const countries = {
    DNK: {
      name: "Denmark", currency: "DKK", priceYear: 2026, incomeYear: 2025,
      price: "Median apartment size × mean sale price per m²", income: "Median family income before tax in the municipality",
      sources: [["Boligsiden", "https://www.boligsiden.dk/"], ["Finans Danmark · BM010", "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM010"], ["Statistics Denmark · INDKF122", "https://www.statistikbanken.dk/INDKF122"]],
      cities: [
        city("copenhagen", "Copenhagen", 12.57, 55.68, apartment("copenhagen", medianSize(Dash.HOUSING_DATA_KBH))),
        city("aarhus", "Aarhus", 10.2, 56.16, apartment("aarhus", medianSize(Dash.HOUSING_DATA_AARHUS))),
        // No Odense listings: 75 m², the median size of the Aarhus listings.
        city("odense", "Odense", 10.39, 55.4, apartment("odense", 75)),
      ],
      indexYear: 2025, index: { 2000: 84.4, 2010: 100.4, today: 103.6 },
      longRun: { 1950: 1.724916, 1980: 1.261377, 2000: 1.369199 },
    },
    SWE: {
      name: "Sweden", currency: "SEK", priceYear: 2025, incomeYear: 2024,
      price: "Mean house sale price", income: "Median gross earned income per adult (20+)",
      sources: [["Statistics Sweden · FastprisSHRegionAr", "https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__BO__BO0501__BO0501B/FastprisSHRegionAr/"], ["SamForvInk1", "https://www.statistikdatabasen.scb.se/pxweb/en/ssd/START__HE__HE0110__HE0110A/SamForvInk1/"]],
      // Sold one- and two-dwelling houses, mean purchase price; incomes by municipality.
      cities: [
        city("stockholm", "Stockholm", 18.07, 59.33, { today: [8850000, 413600], 2010: [4501000, 261400], 2000: [2257000, 189300] }),
        city("gothenburg", "Gothenburg", 11.97, 57.71, { today: [7154000, 369000], 2010: [3718000, 228900], 2000: [1650000, 169300] }),
        city("malmo", "Malmö", 13, 55.61, { today: [6284000, 336500], 2010: [3444000, 197700], 2000: [1599000, 152700] }),
      ],
      indexYear: 2025, index: { 1980: 81.8, 2000: 63.5, 2010: 85.1, today: 92.1 },
      longRun: { 1950: 2.434277, 1980: 1.03785, 2000: 0.80742 },
    },
    GBR: {
      name: "United Kingdom", currency: "GBP", priceYear: 2025, incomeYear: 2025,
      price: "Median home sale price", income: "Median gross full-time pay by workplace",
      sources: [["ONS · Housing affordability in England and Wales, tables 1a–b and 5a–b", "https://www.ons.gov.uk/peoplepopulationandcommunity/housing/datasets/ratioofhousepricetoworkplacebasedearningslowerquartileandmedian"]],
      cities: [
        city("london", "London", -0.13, 51.51, { today: [527000, 49692], 2010: [280000, 33990], 2000: [134000, 24204] }),
        city("birmingham", "Birmingham", -1.9, 52.48, { today: [235000, 38556], 2010: [130000, 25917], 2000: [58700, 19325] }),
        city("leeds", "Leeds", -1.55, 53.8, { today: [245000, 37821], 2010: [144000, 25253], 2000: [61550, 18172] }),
      ],
      longRun: { 1950: 0.969513, 1980: 0.813238, 2000: 0.84073 },
    },
    USA: {
      name: "United States", currency: "USD", priceYear: 2026, incomeYear: 2024,
      price: "Median home asking price", income: "Median household income before tax",
      sources: [["Redfin · July 2026 and Census ACS · B19013, via Crawlora", "https://github.com/Crawlora-org/housing-affordability-data"]],
      cities: [
        city("new-york", "New York", -74, 40.71, { today: [938000, 81228] }),
        city("los-angeles", "Los Angeles", -118.24, 34.05, { today: [1150000, 82263] }),
        city("chicago", "Chicago", -87.63, 41.88, { today: [395000, 80613] }),
      ],
      indexYear: 2025, index: { 1980: 130.6, 2000: 106.3, 2010: 99.6, today: 126.1 },
      longRun: { 1950: 1.242014, 1980: 0.927771 },
    },
    CAN: {
      name: "Canada", currency: "CAD", priceYear: 2026, incomeYear: 2024,
      price: "Metro benchmark home price", income: "Metro median before tax, families and singles",
      sources: [["CREA · MLS Home Price Index", "https://www.crea.ca/housing-market-stats/mls-home-price-index/"], ["Statistics Canada · 11-10-0190", "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1110019001"], ["World Bank · CPI", "https://data.worldbank.org/indicator/FP.CPI.TOTL?locations=CA"]],
      cities: [
        city("toronto", "Toronto", -79.38, 43.65, { today: [938800, 94300], 2010: [409200, cad2010(87000)] }),
        city("montreal", "Montréal", -73.57, 45.5, { today: [594200, 81100], 2010: [252200, cad2010(67000)] }),
        city("calgary", "Calgary", -114.07, 51.05, { today: [562000, 104200], 2010: [345900, cad2010(91800)] }),
      ],
      index: { 1980: 66.2, 2000: 65.1, 2010: 91.8 },
    },
    ESP: {
      name: "Spain", currency: "EUR", priceYear: 2026, incomeYear: 2024,
      price: "75 m² at the mean appraised price per m²", income: "Mean gross household income",
      sources: [["MIVAU · 35103500", "https://apps.fomento.gob.es/boletinonline2/sedal/35103500.XLS"], ["INE · Household Income Atlas (tables 31097, 30896, 31250)", "https://www.ine.es/jaxiT3/Tabla.htm?t=31097"]],
      cities: [
        city("madrid", "Madrid", -3.70, 40.42, { today: [75 * 5418.4, 69355] }),
        city("barcelona", "Barcelona", 2.17, 41.39, { today: [75 * 4601.8, 66193] }),
        city("valencia", "Valencia", -0.38, 39.47, { today: [75 * 2972.8, 53746] }),
      ],
      indexYear: 2025, index: { 1980: 66.2, 2000: 80.6, 2010: 134.7, today: 125.9 },
    },
  };

  function figure(code, place, year) {
    const c = countries[code];
    const current = year === "today";
    if (place[year]) {
      const [price, income] = place[year];
      let label = c.price;
      if (code === "DNK") label = place.sqm + " m² at the mean sale price per m²";
      const medians = code === "GBR" || (current && code === "USA");
      return { ratio: price / income, price, income, label, medians,
        priceYear: current ? c.priceYear : year, incomeYear: current ? c.incomeYear : year };
    }
    // Backcast only the multiple. Do not invent historical local price or income levels.
    const long = !c.index?.[year] && c.longRun?.[year] != null;
    const series = long ? c.longRun : c.index;
    if (!series?.[year]) return null;
    const baseYear = long ? (series[2000] ? "2000" : "1980") : (place[2010] ? "2010" : place[2000] ? "2000" : "today");
    if (String(year) === baseYear || !series[baseYear]) return null;
    const base = figure(code, place, baseYear);
    if (!base) return null;
    const factor = series[year] / series[baseYear];
    return {
      ratio: base.ratio * factor, baseYear, base: base.ratio, factor, long,
      indexYear: baseYear === "today" ? c.indexYear : baseYear,
      usesOECD: !long || base.usesOECD,
    };
  }

  Dash.HOUSING_TIMES = { countries, figure };
})();
