/* Wolt couriers in Denmark, for the "Wolt" tab of Subcontinent immigration
 * (js/subcontinent.js). Typed in by hand from the sources named on each part;
 * nothing here is estimated. Erik asked for it in December 2026. */
window.Dash = window.Dash || {};
Dash.WOLT_DATA = {
  // People on Wolt Danmark ApS's payroll (CVR 37540447) and full-time
  // equivalents (årsværk), per month, from the Danish business register (CVR)
  // as shown by ownr.dk (read 17 Dec 2026). Couriers are counted from January
  // 2023, the year the Danish Tax Agency classed them as employees for tax.
  payroll: {
    source: "https://ownr.dk/companies/employees/37540447",
    first: "2019-10",
    people: [
      52, 58, 67, // 2019 Oct-Dec
      71, 73, 72, 77, 80, 86, 91, 101, 114, 129, 144, 148, // 2020
      171, 180, 193, 203, 224, 235, 247, 266, 278, 287, 478, 471, // 2021
      945, 980, 968, 963, 932, 937, 875, 884, 911, 908, 863, 796, // 2022
      5106, 4970, 5004, 4920, 4875, 4719, 5091, 5580, 6559, 7021, 7328, 7553, // 2023
      8356, 8400, 8002, 7471, 7159, 8093, 7232, 7148, 7449, 7665, 8071, 7781, // 2024
      8319, 7991, 7951, 7525, 7257, 7086, 6743, 7153, 7529, 8571, 9512, 9639, // 2025
      9861, 8984, 9442, 9134, 9466, 9476, 9443, 9519, 9963, // 2026 Jan-Sep
    ],
    fte: [
      35, 42, 62,
      48, 50, 52, 58, 57, 55, 55, 61, 68, 76, 87, 105,
      116, 124, 140, 141, 146, 149, 143, 153, 173, 181, 229, 211,
      419, 380, 442, 517, 537, 551, 497, 466, 484, 493, 504, 377,
      1862, 1759, 2024, 2106, 2048, 2033, 1903, 1894, 2115, 2253, 2274, 2399,
      1284, 1147, 1377, 1332, 1351, 1467, 1139, 1280, 1277, 1266, 1406, 1399,
      1374, 1284, 1378, 1411, 1633, 1441, 1255, 1396, 1271, 1439, 1565, 1410,
      1569, 1367, 1354, 1522, 1813, 1457, 1373, 1564, 1584,
    ],
  },
  // Wolt's own figures for Denmark (Copenhagen Economics for Wolt, June 2024,
  // and Wolt's data): https://explore.wolt.com/en/dnk/couriers/insights
  wolt: { couriers2025: 12000, hoursPerWeek: 7, krPerActiveHour: 230, students: 26 },
  // Voxmeter's survey of 1,512 Wolt courier partners in Denmark (August 2021,
  // for Wolt), page 9: nationality. The figures as Erik gave them; the PDF
  // could not be opened from the build server to check them.
  survey2021: {
    source: "https://woltfakta.dk/wp-content/uploads/2022/05/27.8.21-wolt-undersoegelse-blandt-kurerpartnere-blue-colors.pdf",
    respondents: 1512,
    rows: [
      ["Denmark", 48, "dk"],
      ["Italy", 9, "eu"],
      ["Romania", 5, "eu"],
      ["Bulgaria", 3, "eu"],
      ["Spain", 3, "eu"],
      ["Eritrea", 2, "non"],
      ["Poland", 2, "eu"],
      ["Hungary", 1, "eu"],
      ["Pakistan", 1, "non"],
      ["Bangladesh", 1, "non"],
      ["Portugal", 1, "eu"],
      ["India", 1, "non"],
      ["Other countries", 19, "other"],
      ["Don't know", 5, "unknown"],
    ],
  },
  // Haldrup, Ilsøe, Larsen, Kristiansen and Demant, "Segmentation of Working
  // Time in the Gig Economy: A Panel Data Study", Nordic Journal of Working
  // Life Studies, August 2025 (Wolt's data on all 17,641 active couriers,
  // 2017-2022): https://tidsskrift.dk/njwls/article/view/158796
  study: {
    source: "https://tidsskrift.dk/njwls/article/view/158796",
    couriers: 17641,
    // Table 4, the whole period 2017-2022: share of couriers and of online hours.
    segments: [
      { name: "Dabblers (short, now and then)", couriers: 54.2, hours: 7.1, n: 9558, weekly: 9 },
      { name: "Temporaries (part-time for a while)", couriers: 36.3, hours: 42.3, n: 6404, weekly: 15.4 },
      { name: "Regulars (close to full-time)", couriers: 9.5, hours: 50.7, n: 1679, weekly: 24.2 },
    ],
    // In 2022 alone (the authors in Altinget, 12 Sep 2025): regulars were about
    // 40% of couriers and did about 60% of the hours; in the first years about 10% and 15%.
    regulars2022: { couriers: 40, hours: 60 },
    regularsEarly: { couriers: 10, hours: 15 },
    // Table 5: nationality of the regulars (N = 1,449; 1% missing).
    regularsNationality: { dk: 20.1, eu: 40.5, non: 38.4 },
    hoursTripled: "2020-2022",
  },
};
