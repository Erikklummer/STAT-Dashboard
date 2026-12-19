/*
 * us-health.js (data) — the numbers behind the "US Healthcare" pages
 * (js/us-health.js). Erik asked for the section in December 2026. Every
 * number was fetched on 18 December 2026 from the source's own API (in
 * Erik's browser: the dashboard's build machine can't reach these sites)
 * and typed in here unchanged.
 *
 * spending   OECD Health Statistics 2025, "Health expenditure and financing"
 *            (dataflow OECD.ELS.HD DSD_SHA@DF_SHA), current health spending,
 *            all functions and providers, 2024. Two units: % of GDP
 *            (PT_B1GQ) and US dollars per person at current prices and
 *            purchasing power parities (USD_PPP_PS, V).
 *            Each list is [total, HF11, HF121, HF122, HF2, HF3]:
 *              HF11   government schemes (paid from taxes)
 *              HF121  social health insurance (compulsory, run by the state
 *                     or public funds)
 *              HF122  compulsory private insurance (insurance people or
 *                     employers must buy from private insurers: the basic
 *                     insurance of the Netherlands and Switzerland, and in
 *                     the US employer insurance, which the OECD counts as
 *                     compulsory because of the Affordable Care Act)
 *              HF2    voluntary schemes (voluntary insurance, charities,
 *                     companies' own schemes)
 *              HF3    paid by households out of pocket
 *            HF4 (paid from abroad) is left out of the split: at most 0.07%
 *            of GDP (Luxembourg). status: "P" provisional, "E" estimate.
 *            Norway and Australia have only a total for 2024 (an OECD
 *            estimate); their split is from their newest year with one
 *            (splitYear) and is applied to the 2024 total as shares.
 *
 * doctors    OECD Health Statistics 2025, "Remuneration of health
 *            professionals" (DSD_HEALTH_REAC_EMP@DF_REMUN), both sexes, the
 *            newest year each country has. Gross yearly income of general
 *            practitioners (gp) and specialists (sp), salaried (sal) or
 *            self-employed (self). Each entry: [country, gp/sp, sal/self,
 *            year, US dollars at PPP, US dollars at exchange rates, times the
 *            average wage, OECD flag]. Flags: "E" estimate, "P" provisional,
 *            "B" break in the series, "D" definition differs (see the OECD's
 *            notes; often: only some doctors, or income before practice costs).
 *            Luxembourg (newest 2015) is left out.
 *            The OECD has no doctor pay for the United States. Its numbers
 *            are from the US Bureau of Labor Statistics, Occupational
 *            Employment and Wage Statistics, May 2025, mean yearly wage of
 *            employed (salaried) doctors, series OEUN0000000000000291215 04
 *            etc.: general practitioners = family medicine physicians
 *            (29-1215, 107,510 jobs, $255,820); specialists = the
 *            employment-weighted mean of the 15 named specialties
 *            (29-1211 to 29-1249, without family medicine and without
 *            "physicians, all other", which mixes in doctors in training):
 *            353,930 jobs, $310,662. Times the average wage: divided by the
 *            OECD's US average wage for 2025, $86,977 (AV_AN_WAGE, current
 *            US dollars), the same measure the OECD uses for other countries.
 *
 * companies  Net income (attributable to the company's shareholders) and
 *            revenue from each company's yearly 10-K filing, SEC EDGAR XBRL
 *            "company facts" (data.sec.gov), US-GAAP tags Revenues (or
 *            RevenueFromContractWithCustomerExcludingAssessedTax) and
 *            NetIncomeLoss. Millions of US dollars. years: { year: [period
 *            end, revenue, net income] }; a fiscal year is listed under the
 *            calendar year most of it falls in (Walmart's year to 31 Jan 2026
 *            is 2025). Walgreens was bought by Sycamore Partners in August
 *            2025 and files no more reports: its newest year is to Aug 2024.
 *
 * arms       The business arms of the three groups that own the biggest
 *            drug middlemen (pharmacy benefit managers, PBMs): operating
 *            profit by segment as each company reports it in its 2025 10-K
 *            (UnitedHealth: "earnings from operations"; Cigna: "pre-tax
 *            adjusted income from operations"; CVS: "adjusted operating
 *            income"; Cigna and CVS leave out amortization and one-off
 *            charges). { year: [revenue, operating profit] }, millions.
 *
 * market     Aswath Damodaran (NYU Stern), "Margins by Sector (US)", data as
 *            of January 2026: net margin of all 5,994 listed US companies
 *            (total net income / total revenue, last 12 months).
 */
window.Dash = window.Dash || {};
Dash.US_HEALTH_DATA = {
  checked: "18 December 2026",

  // [code, name, group]. EU = EU member; EUR = other Europe; OTH = other rich countries.
  countries: [
    ["AUT", "Austria", "EU"], ["BEL", "Belgium", "EU"], ["BGR", "Bulgaria", "EU"], ["HRV", "Croatia", "EU"],
    ["CYP", "Cyprus", "EU"], ["CZE", "Czechia", "EU"], ["DNK", "Denmark", "EU"], ["EST", "Estonia", "EU"],
    ["FIN", "Finland", "EU"], ["FRA", "France", "EU"], ["DEU", "Germany", "EU"], ["GRC", "Greece", "EU"],
    ["HUN", "Hungary", "EU"], ["IRL", "Ireland", "EU"], ["ITA", "Italy", "EU"], ["LVA", "Latvia", "EU"],
    ["LTU", "Lithuania", "EU"], ["LUX", "Luxembourg", "EU"], ["NLD", "Netherlands", "EU"], ["POL", "Poland", "EU"],
    ["PRT", "Portugal", "EU"], ["ROU", "Romania", "EU"], ["SVK", "Slovakia", "EU"], ["SVN", "Slovenia", "EU"],
    ["ESP", "Spain", "EU"], ["SWE", "Sweden", "EU"],
    ["NOR", "Norway", "EUR"], ["CHE", "Switzerland", "EUR"], ["ISL", "Iceland", "EUR"], ["GBR", "United Kingdom", "EUR"],
    ["USA", "United States", "OTH"], ["CAN", "Canada", "OTH"], ["AUS", "Australia", "OTH"], ["NZL", "New Zealand", "OTH"],
    ["JPN", "Japan", "OTH"], ["KOR", "South Korea", "OTH"],
  ],

  spendingYear: 2024,
  // code: { gdp: [...], ppp: [...], status, splitYear?, splitGdp?, splitPpp? }
  spending: {
    AUT: { gdp: [11.706, 3.697, 5.167, 0, 0.885, 1.958], ppp: [8851, 2795, 3907, 0, 669, 1480] },
    BEL: { gdp: [11.075, 1.984, 6.14, 0.004, 0.535, 2.412], ppp: [8096, 1450, 4488, 3, 391, 1763] },
    BGR: { gdp: [8.538, 1.29, 4.214, 0, 0.122, 2.912], ppp: [3751, 567, 1851, 0, 53, 1280] },
    HRV: { gdp: [7.553, 0.634, 5.78, 0, 0.49, 0.649], ppp: [3529, 296, 2700, 0, 229, 303] },
    CYP: { gdp: [8.001, 1.662, 4.68, 0, 0.303, 1.356], ppp: [4738, 984, 2772, 0, 179, 803], status: "P" },
    CZE: { gdp: [8.647, 1.016, 6.382, 0, 0.077, 1.173], ppp: [5201, 611, 3839, 0, 46, 705] },
    DNK: { gdp: [9.593, 7.935, 0, 0, 0.257, 1.402], ppp: [7401, 6121, 0, 0, 198, 1081] },
    EST: { gdp: [7.956, 0.701, 5.395, 0, 0.181, 1.679], ppp: [3930, 346, 2665, 0, 89, 829] },
    FIN: { gdp: [10.638, 7.155, 1.364, 0.029, 0.543, 1.547], ppp: [6751, 4541, 866, 19, 345, 982], status: "P" },
    FRA: { gdp: [11.326, 0.398, 8.282, 0.755, 0.738, 1.152], ppp: [7433, 261, 5435, 496, 484, 756] },
    DEU: { gdp: [12.208, 0.875, 8.743, 0.867, 0.368, 1.356], ppp: [9584, 687, 6864, 680, 289, 1064] },
    GRC: { gdp: [8.393, 2.506, 2.582, 0, 0.431, 2.874], ppp: [3791, 1132, 1166, 0, 195, 1298] },
    HUN: { gdp: [6.452, 0.719, 4.046, 0, 0.217, 1.471], ppp: [3341, 372, 2095, 0, 112, 762] },
    IRL: { gdp: [6.45, 4.974, 0.04, 0, 0.753, 0.683], ppp: [7900, 6092, 49, 0, 922, 837] },
    ITA: { gdp: [8.457, 6.211, 0.016, 0, 0.287, 1.943], ppp: [5337, 3920, 10, 0, 181, 1226] },
    LVA: { gdp: [8.347, 5.243, 0, 0, 0.438, 2.667], ppp: [3764, 2364, 0, 0, 197, 1202] },
    LTU: { gdp: [7.62, 0.535, 4.697, 0, 0.125, 2.261], ppp: [4395, 308, 2709, 0, 72, 1304] },
    LUX: { gdp: [5.739, 0.396, 4.527, 0, 0.24, 0.502], ppp: [8183, 565, 6455, 0, 342, 716] },
    NLD: { gdp: [10.1, 0.8, 2.474, 5.114, 0.516, 1.197], ppp: [8696, 689, 2130, 4402, 444, 1031] },
    POL: { gdp: [7.837, 1.343, 4.664, 0.021, 0.511, 1.298], ppp: [4328, 741, 2576, 12, 282, 717] },
    PRT: { gdp: [10.204, 6.037, 0.277, 0, 0.965, 2.925], ppp: [5375, 3180, 146, 0, 508, 1541] },
    ROU: { gdp: [6.16, 0.877, 3.883, 0, 0.046, 1.354], ppp: [3067, 437, 1933, 0, 23, 674] },
    SVK: { gdp: [7.979, 0.28, 6.021, 0, 0.064, 1.614], ppp: [3923, 138, 2961, 0, 31, 793] },
    SVN: { gdp: [9.29, 0.8, 7.144, 0, 0.15, 1.196], ppp: [5381, 463, 4138, 0, 87, 693] },
    ESP: { gdp: [9.245, 6.353, 0.327, 0, 0.581, 1.985], ppp: [5493, 3775, 194, 0, 345, 1179] },
    SWE: { gdp: [11.158, 9.603, 0, 0, 0.124, 1.431], ppp: [7906, 6804, 0, 0, 88, 1014] },
    NOR: {
      gdp: [9.249], ppp: [9243], status: "E",
      splitYear: 2022, splitGdp: [7.639, 6.545, 0, 0, 0.019, 1.075], splitPpp: [8642, 7404, 0, 0, 21, 1216],
    },
    CHE: { gdp: [11.382, 2.651, 0.338, 4.789, 0.971, 2.448], ppp: [9927, 2312, 294, 4177, 847, 2135] },
    ISL: { gdp: [9.177, 7.679, 0, 0, 0.15, 1.348], ppp: [7013, 5869, 0, 0, 114, 1030] },
    GBR: { gdp: [11.081, 8.975, 0, 0, 0.53, 1.576], ppp: [7008, 5676, 0, 0, 335, 997] },
    USA: { gdp: [17.202, 4.709, 3.98, 5.613, 1, 1.9], ppp: [14823, 4057, 3430, 4837, 862, 1637] },
    CAN: { gdp: [11.524, 7.986, 0.152, 0, 1.655, 1.732], ppp: [7372, 5109, 97, 0, 1059, 1108] },
    AUS: {
      gdp: [10.838], ppp: [7885], status: "E",
      splitYear: 2023, splitGdp: [10.362, 7.392, 0, 0.115, 1.228, 1.627], splitPpp: [7574, 5403, 0, 84, 898, 1189],
    },
    NZL: { gdp: [10.013, 7.136, 0.854, 0, 0.753, 1.27], ppp: [6067, 4324, 517, 0, 457, 770], status: "P" },
    JPN: { gdp: [10.447, 0.838, 8.064, 0, 0.295, 1.25], ppp: [5968, 478, 4607, 0, 168, 714] },
    KOR: { gdp: [8.473, 0.891, 4.054, 0.115, 0.783, 2.629], ppp: [5105, 537, 2443, 69, 472, 1584] },
  },

  // [country, gp/sp, sal/self, year, USD PPP, USD exchange rate, × average wage, flag]
  doctors: [
    ["AUT", "gp", "self", 2021, 222656, 197960, 3.56, ""],
    ["AUT", "sp", "self", 2021, 288330, 256350, 4.6, ""],
    ["BEL", "gp", "self", 2024, 186418, 151768, 2.37, "D"],
    ["BEL", "sp", "self", 2024, 417719, 340076, 5.32, "D"],
    ["BEL", "sp", "sal", 2024, 153502, 124970, 1.95, "E"],
    ["BGR", "sp", "sal", 2022, 108947, 44245, 1.83, "D"],
    ["HRV", "gp", "sal", 2022, 62256, 31798, 1.72, ""],
    ["HRV", "sp", "sal", 2022, 97290, 49692, 2.69, ""],
    ["CZE", "gp", "sal", 2024, 85602, 52822, 2.15, ""],
    ["CZE", "sp", "sal", 2024, 108788, 67129, 2.74, ""],
    ["DNK", "gp", "self", 2024, 137050, 134464, 1.76, "B"],
    ["DNK", "sp", "sal", 2024, 185567, 182066, 2.38, "D"],
    ["EST", "gp", "sal", 2024, 74900, 52378, 1.86, ""],
    ["EST", "gp", "self", 2024, 151152, 105701, 3.76, "D"],
    ["EST", "sp", "sal", 2024, 99627, 69669, 2.48, ""],
    ["FIN", "gp", "sal", 2024, 135171, 115324, 2.17, "E"],
    ["FIN", "sp", "sal", 2024, 159736, 136282, 2.57, "E"],
    ["FRA", "gp", "self", 2021, 163723, 153401, 3.27, "E"],
    ["FRA", "sp", "self", 2021, 278215, 260676, 5.56, "E"],
    ["FRA", "sp", "sal", 2023, 138960, 108099, 2.29, "D"],
    ["DEU", "gp", "self", 2023, 274767, 208685, 4, "D"],
    ["DEU", "sp", "self", 2023, 337408, 256261, 4.91, "D"],
    ["DEU", "sp", "sal", 2024, 223649, 169825, 3.12, "E"],
    ["GRC", "sp", "sal", 2024, 84576, 51062, 2.55, ""],
    ["HUN", "gp", "sal", 2024, 120331, 62294, 3.36, ""],
    ["HUN", "sp", "sal", 2024, 157693, 81636, 4.41, ""],
    ["ISL", "gp", "sal", 2021, 149550, 183530, 2.07, ""],
    ["ISL", "sp", "sal", 2021, 158407, 194400, 2.2, ""],
    ["IRL", "gp", "self", 2023, 168116, 161109, 2.76, "D"],
    ["IRL", "sp", "sal", 2024, 267081, 254957, 4.24, ""],
    ["ITA", "sp", "sal", 2024, 147782, 99998, 2.79, ""],
    ["LVA", "gp", "sal", 2022, 58972, 33283, 1.58, "D"],
    ["LVA", "sp", "sal", 2022, 81929, 46239, 2.2, "D"],
    ["LTU", "gp", "sal", 2022, 76400, 42359, 1.66, "B"],
    ["LTU", "sp", "sal", 2022, 92801, 51452, 2.01, "B"],
    ["NLD", "gp", "sal", 2024, 182146, 146276, 2.32, ""],
    ["NLD", "gp", "self", 2023, 171585, 138186, 2.3, "E"],
    ["NLD", "sp", "sal", 2024, 270471, 217208, 3.45, ""],
    ["NLD", "sp", "self", 2023, 231237, 186227, 3.1, "E"],
    ["POL", "gp", "sal", 2024, 111379, 56184, 2.44, ""],
    ["POL", "sp", "sal", 2024, 130586, 65872, 2.86, ""],
    ["PRT", "gp", "sal", 2024, 83415, 50448, 2.01, ""],
    ["PRT", "sp", "sal", 2024, 88321, 53414, 2.13, ""],
    ["SVK", "sp", "sal", 2024, 108723, 64172, 2.91, "D"],
    ["SVN", "gp", "sal", 2024, 115953, 72426, 1.8, "P"],
    ["SVN", "sp", "sal", 2024, 120720, 75403, 1.88, "P"],
    ["ESP", "gp", "sal", 2024, 134265, 85521, 2.39, "E"],
    ["ESP", "sp", "sal", 2024, 149622, 95303, 2.66, "E"],
    ["SWE", "gp", "sal", 2024, 139433, 113176, 2.26, "D"],
    ["SWE", "sp", "sal", 2024, 134000, 108766, 2.17, "D"],
    ["NOR", "sp", "sal", 2024, 140804, 125005, 1.87, "D"],
    ["CHE", "gp", "self", 2024, 233469, 293602, 2.67, ""],
    ["CHE", "sp", "self", 2024, 259796, 326710, 2.97, ""],
    ["GBR", "gp", "sal", 2023, 107177, 89741, 1.68, "E"],
    ["GBR", "gp", "self", 2023, 235583, 197256, 3.68, "E"],
    ["GBR", "sp", "sal", 2020, 161722, 155767, 3.34, "E"],
    ["USA", "gp", "sal", 2025, 255820, 255820, 2.94, ""],
    ["USA", "sp", "sal", 2025, 310662, 310662, 3.57, ""],
    ["CAN", "gp", "self", 2023, 183909, 167186, 2.79, "E"],
    ["CAN", "sp", "self", 2023, 287798, 261629, 4.36, "E"],
    ["AUS", "gp", "self", 2024, 136381, 128465, 1.92, "E"],
    ["AUS", "sp", "self", 2024, 232029, 218561, 3.26, "E"],
    ["NZL", "sp", "sal", 2024, 161851, 146926, 2.62, "B"],
    ["KOR", "gp", "sal", 2020, 91076, 74965, 2.06, ""],
    ["KOR", "gp", "self", 2020, 132428, 109002, 2.99, ""],
    ["KOR", "sp", "sal", 2020, 194857, 160387, 4.4, ""],
    ["KOR", "sp", "self", 2020, 302067, 248632, 6.83, ""],
  ],

  // The steps of the supply chain, in the order money flows: from the
  // insurer that collects the premium to the companies that make the drugs.
  steps: [
    { id: "insurers", name: "Health insurers", note: "collect premiums and pay the bills; UnitedHealth, Cigna and CVS also own the three biggest drug middlemen" },
    { id: "wholesalers", name: "Drug wholesalers", note: "buy drugs from the makers and deliver them to pharmacies and hospitals" },
    { id: "pharmacies", name: "Pharmacies", note: "sell the drugs to patients" },
    { id: "hospitals", name: "Hospital chains", note: "for-profit hospital groups (about half of US hospitals are non-profit and not listed)" },
    { id: "services", name: "Labs and dialysis", note: "blood tests and kidney dialysis clinics" },
    { id: "devices", name: "Medical device makers", note: "implants, surgical robots, heart devices, tests" },
    { id: "drugs", name: "Drug makers", note: "develop and make the medicines" },
    { id: "grocery", name: "Supermarkets (to compare)", note: "big US grocers and general stores" },
  ],

  // ticker: [name, step, { year: [period end, revenue, net income] }]  (millions of US$)
  companies: {
    UNH: ["UnitedHealth Group", "insurers", {
      2019: ["2019-12-31", 242155, 13839], 2020: ["2020-12-31", 257141, 15403], 2021: ["2021-12-31", 287597, 17285],
      2022: ["2022-12-31", 324162, 20120], 2023: ["2023-12-31", 371622, 22381], 2024: ["2024-12-31", 400278, 14405],
      2025: ["2025-12-31", 447567, 12056] }],
    ELV: ["Elevance Health", "insurers", {
      2019: ["2019-12-31", 104213, 4807], 2020: ["2020-12-31", 121867, 4572], 2021: ["2021-12-31", 138639, 6158],
      2022: ["2022-12-31", 156595, 5894], 2023: ["2023-12-31", 171340, 5987], 2024: ["2024-12-31", 177011, 5980],
      2025: ["2025-12-31", 199125, 5662] }],
    CI: ["Cigna Group", "insurers", {
      2019: ["2019-12-31", 153566, 5120], 2020: ["2020-12-31", 160401, 8489], 2021: ["2021-12-31", 174069, 5420],
      2022: ["2022-12-31", 180518, 6782], 2023: ["2023-12-31", 195265, 5164], 2024: ["2024-12-31", 247121, 3434],
      2025: ["2025-12-31", 274900, 5957] }],
    CVS: ["CVS Health", "insurers", {
      2019: ["2019-12-31", 256776, 6634], 2020: ["2020-12-31", 268706, 7179], 2021: ["2021-12-31", 292111, 8001],
      2022: ["2022-12-31", 322467, 4311], 2023: ["2023-12-31", 357776, 8344], 2024: ["2024-12-31", 372809, 4614],
      2025: ["2025-12-31", 402067, 1768] }],
    HUM: ["Humana", "insurers", {
      2019: ["2019-12-31", 64888, 2707], 2020: ["2020-12-31", 77155, 3367], 2021: ["2021-12-31", 83064, 2933],
      2022: ["2022-12-31", 92870, 2806], 2023: ["2023-12-31", 106374, 2489], 2024: ["2024-12-31", 117761, 1207],
      2025: ["2025-12-31", 129664, 1188] }],
    CNC: ["Centene", "insurers", {
      2019: ["2019-12-31", 74639, 1321], 2020: ["2020-12-31", 111115, 1808], 2021: ["2021-12-31", 125982, 1347],
      2022: ["2022-12-31", 144547, 1202], 2023: ["2023-12-31", 153999, 2702], 2024: ["2024-12-31", 163071, 3305],
      2025: ["2025-12-31", 194777, -6674] }],
    MOH: ["Molina Healthcare", "insurers", {
      2019: ["2019-12-31", 16829, 737], 2020: ["2020-12-31", 19423, 673], 2021: ["2021-12-31", 27771, 659],
      2022: ["2022-12-31", 31974, 792], 2023: ["2023-12-31", 34072, 1091], 2024: ["2024-12-31", 40650, 1179],
      2025: ["2025-12-31", 45426, 472] }],
    MCK: ["McKesson", "wholesalers", {
      2019: ["2020-03-31", 231051, 900], 2020: ["2021-03-31", 238228, -4539], 2021: ["2022-03-31", 263966, 1114],
      2022: ["2023-03-31", 276711, 3560], 2023: ["2024-03-31", 308951, 3002], 2024: ["2025-03-31", 359051, 3295],
      2025: ["2026-03-31", 403430, 4762] }],
    COR: ["Cencora", "wholesalers", {
      2019: ["2019-09-30", 179589, 855], 2020: ["2020-09-30", 189894, -3409], 2021: ["2021-09-30", 213989, 1540],
      2022: ["2022-09-30", 238587, 1699], 2023: ["2023-09-30", 262173, 1745], 2024: ["2024-09-30", 293959, 1509],
      2025: ["2025-09-30", 321333, 1554] }],
    CAH: ["Cardinal Health", "wholesalers", {
      2019: ["2020-06-30", 152922, -3696], 2020: ["2021-06-30", 162467, 611], 2021: ["2022-06-30", 181326, -938],
      2022: ["2023-06-30", 204979, 330], 2023: ["2024-06-30", 226827, 852], 2024: ["2025-06-30", 222578, 1561],
      2025: ["2026-06-30", 254248, 1714] }],
    WBA: ["Walgreens", "pharmacies", {
      2019: ["2019-08-31", 120074, 3982], 2020: ["2020-08-31", 121982, 456], 2021: ["2021-08-31", 132509, 2542],
      2022: ["2022-08-31", 132703, 4337], 2023: ["2023-08-31", 139081, -3080], 2024: ["2024-08-31", 147658, -8636] }],
    HCA: ["HCA Healthcare", "hospitals", {
      2019: ["2019-12-31", 51336, 3505], 2020: ["2020-12-31", 51533, 3754], 2021: ["2021-12-31", 58752, 6956],
      2022: ["2022-12-31", 60233, 5643], 2023: ["2023-12-31", 64968, 5242], 2024: ["2024-12-31", 70603, 5760],
      2025: ["2025-12-31", 75600, 6784] }],
    THC: ["Tenet Healthcare", "hospitals", {
      2019: ["2019-12-31", 18479, 171], 2020: ["2020-12-31", 17640, 768], 2021: ["2021-12-31", 19485, 1476],
      2022: ["2022-12-31", 19174, 1001], 2023: ["2023-12-31", 20564, 1311], 2024: ["2024-12-31", 20675, 4064],
      2025: ["2025-12-31", 21310, 2367] }],
    UHS: ["Universal Health Services", "hospitals", {
      2019: ["2019-12-31", 11378, 815], 2020: ["2020-12-31", 11559, 944], 2021: ["2021-12-31", 12642, 992],
      2022: ["2022-12-31", 13399, 676], 2023: ["2023-12-31", 14282, 718], 2024: ["2024-12-31", 15828, 1142],
      2025: ["2025-12-31", 17365, 1489] }],
    CYH: ["Community Health Systems", "hospitals", {
      2019: ["2019-12-31", 13210, -675], 2020: ["2020-12-31", 11789, 511], 2021: ["2021-12-31", 12368, 230],
      2022: ["2022-12-31", 12211, 46], 2023: ["2023-12-31", 12490, -133], 2024: ["2024-12-31", 12634, -516],
      2025: ["2025-12-31", 12485, 509] }],
    LH: ["Labcorp", "services", {
      2019: ["2019-12-31", 11555, 824], 2020: ["2020-12-31", 13979, 1556], 2021: ["2021-12-31", 13136, 2377],
      2022: ["2022-12-31", 11864, 1279], 2023: ["2023-12-31", 12162, 418], 2024: ["2024-12-31", 13009, 746],
      2025: ["2025-12-31", 13952, 877] }],
    DGX: ["Quest Diagnostics", "services", {
      2019: ["2019-12-31", 7726, 858], 2020: ["2020-12-31", 9437, 1431], 2021: ["2021-12-31", 10788, 1995],
      2022: ["2022-12-31", 9883, 946], 2023: ["2023-12-31", 9252, 854], 2024: ["2024-12-31", 9872, 871],
      2025: ["2025-12-31", 11035, 992] }],
    DVA: ["DaVita", "services", {
      2019: ["2019-12-31", 11388, 811], 2020: ["2020-12-31", 11551, 774], 2021: ["2021-12-31", 11619, 978],
      2022: ["2022-12-31", 11610, 560], 2023: ["2023-12-31", 12140, 692], 2024: ["2024-12-31", 12816, 936],
      2025: ["2025-12-31", 13643, 747] }],
    ABT: ["Abbott", "devices", {
      2019: ["2019-12-31", 31904, 3687], 2020: ["2020-12-31", 34608, 4495], 2021: ["2021-12-31", 43075, 7071],
      2022: ["2022-12-31", 43653, 6933], 2023: ["2023-12-31", 40109, 5723], 2024: ["2024-12-31", 41950, 13402],
      2025: ["2025-12-31", 44328, 6524] }],
    MDT: ["Medtronic", "devices", {
      2019: ["2020-04-24", 28913, 4789], 2020: ["2021-04-30", 30117, 3606], 2021: ["2022-04-29", 31686, 5039],
      2022: ["2023-04-28", 31227, 3758], 2023: ["2024-04-26", 32364, 3676], 2024: ["2025-04-25", 33537, 4662],
      2025: ["2026-04-24", 36364, 4801] }],
    SYK: ["Stryker", "devices", {
      2019: ["2019-12-31", 14884, 2083], 2020: ["2020-12-31", 14351, 1599], 2021: ["2021-12-31", 17108, 1994],
      2022: ["2022-12-31", 18449, 2358], 2023: ["2023-12-31", 20498, 3165], 2024: ["2024-12-31", 22595, 2993],
      2025: ["2025-12-31", 25116, 3246] }],
    BSX: ["Boston Scientific", "devices", {
      2019: ["2019-12-31", 10735, 4700], 2020: ["2020-12-31", 9913, -82], 2021: ["2021-12-31", 11888, 1041],
      2022: ["2022-12-31", 12682, 698], 2023: ["2023-12-31", 14240, 1592], 2024: ["2024-12-31", 16747, 1846],
      2025: ["2025-12-31", 20074, 2892] }],
    ISRG: ["Intuitive Surgical", "devices", {
      2019: ["2019-12-31", 4479, 1379], 2020: ["2020-12-31", 4358, 1061], 2021: ["2021-12-31", 5710, 1705],
      2022: ["2022-12-31", 6222, 1322], 2023: ["2023-12-31", 7124, 1798], 2024: ["2024-12-31", 8352, 2323],
      2025: ["2025-12-31", 10065, 2856] }],
    LLY: ["Eli Lilly", "drugs", {
      2019: ["2019-12-31", 22320, 8318], 2020: ["2020-12-31", 24540, 6194], 2021: ["2021-12-31", 28318, 5582],
      2022: ["2022-12-31", 28541, 6245], 2023: ["2023-12-31", 34124, 5240], 2024: ["2024-12-31", 45043, 10590],
      2025: ["2025-12-31", 65179, 20640] }],
    JNJ: ["Johnson & Johnson", "drugs", {
      2019: ["2019-12-29", 82059, 15119], 2020: ["2021-01-03", 82584, 14714], 2021: ["2022-01-02", 78740, 20878],
      2022: ["2023-01-01", 79990, 17941], 2023: ["2023-12-31", 85159, 35153], 2024: ["2024-12-29", 88821, 14066],
      2025: ["2025-12-28", 94193, 26804] }],
    MRK: ["Merck", "drugs", {
      2019: ["2019-12-31", 39121, 9843], 2020: ["2020-12-31", 41518, 7067], 2021: ["2021-12-31", 48704, 13049],
      2022: ["2022-12-31", 59283, 14519], 2023: ["2023-12-31", 60115, 365], 2024: ["2024-12-31", 64168, 17117],
      2025: ["2025-12-31", 65011, 18254] }],
    ABBV: ["AbbVie", "drugs", {
      2019: ["2019-12-31", 33266, 7882], 2020: ["2020-12-31", 45804, 4616], 2021: ["2021-12-31", 56197, 11542],
      2022: ["2022-12-31", 58054, 11836], 2023: ["2023-12-31", 54318, 4863], 2024: ["2024-12-31", 56334, 4278],
      2025: ["2025-12-31", 61160, 4226] }],
    PFE: ["Pfizer", "drugs", {
      2019: ["2019-12-31", 40905, 16026], 2020: ["2020-12-31", 41651, 9159], 2021: ["2021-12-31", 81288, 21979],
      2022: ["2022-12-31", 101175, 31372], 2023: ["2023-12-31", 59553, 2119], 2024: ["2024-12-31", 63627, 8031],
      2025: ["2025-12-31", 62579, 7771] }],
    BMY: ["Bristol Myers Squibb", "drugs", {
      2019: ["2019-12-31", 26145, 3439], 2020: ["2020-12-31", 42518, -9015], 2021: ["2021-12-31", 46385, 6994],
      2022: ["2022-12-31", 46159, 6327], 2023: ["2023-12-31", 45006, 8025], 2024: ["2024-12-31", 48300, -8948],
      2025: ["2025-12-31", 48194, 7054] }],
    AMGN: ["Amgen", "drugs", {
      2019: ["2019-12-31", 23362, 7842], 2020: ["2020-12-31", 25424, 7264], 2021: ["2021-12-31", 25979, 5893],
      2022: ["2022-12-31", 26323, 6552], 2023: ["2023-12-31", 28190, 6717], 2024: ["2024-12-31", 33424, 4090],
      2025: ["2025-12-31", 36751, 7711] }],
    GILD: ["Gilead Sciences", "drugs", {
      2019: ["2019-12-31", 22449, 5386], 2020: ["2020-12-31", 24689, 123], 2021: ["2021-12-31", 27305, 6225],
      2022: ["2022-12-31", 27281, 4592], 2023: ["2023-12-31", 27116, 5665], 2024: ["2024-12-31", 28754, 480],
      2025: ["2025-12-31", 29443, 8510] }],
    KR: ["Kroger", "grocery", {
      2019: ["2020-02-01", 122286, 1659], 2020: ["2021-01-30", 132498, 2585], 2021: ["2022-01-29", 137888, 1655],
      2022: ["2023-01-28", 148258, 2244], 2023: ["2024-02-03", 150039, 2164], 2024: ["2025-02-01", 147123, 2665],
      2025: ["2026-01-31", 147642, 1016] }],
    ACI: ["Albertsons", "grocery", {
      2019: ["2020-02-29", 62455, 466], 2020: ["2021-02-27", 69690, 850], 2021: ["2022-02-26", 71887, 1620],
      2022: ["2023-02-25", 77650, 1514], 2023: ["2024-02-24", 79238, 1296], 2024: ["2025-02-22", 80391, 959],
      2025: ["2026-02-28", 83173, 217] }],
    WMT: ["Walmart", "grocery", {
      2019: ["2020-01-31", 523964, 14881], 2020: ["2021-01-31", 559151, 13510], 2021: ["2022-01-31", 572754, 13673],
      2022: ["2023-01-31", 611289, 11680], 2023: ["2024-01-31", 648125, 15511], 2024: ["2025-01-31", 680985, 19436],
      2025: ["2026-01-31", 713163, 21893] }],
    COST: ["Costco", "grocery", {
      2019: ["2019-09-01", 152703, 3659], 2020: ["2020-08-30", 166761, 4002], 2021: ["2021-08-29", 195929, 5007],
      2022: ["2022-08-28", 226954, 5844], 2023: ["2023-09-03", 242290, 6292], 2024: ["2024-09-01", 254453, 7367],
      2025: ["2025-08-31", 275235, 8099] }],
    TGT: ["Target", "grocery", {
      2020: ["2021-01-30", 93561, 4368], 2021: ["2022-01-29", 106005, 6946], 2022: ["2023-01-28", 109120, 2780],
      2023: ["2024-02-03", 107412, 4138], 2024: ["2025-02-01", 106566, 4091], 2025: ["2026-01-31", 104780, 3705] }],
  },

  // The arms of the three groups that own the big drug middlemen.
  // [company, arm, what it does, kind, { year: [revenue, operating profit] }]
  arms: [
    ["UnitedHealth", "UnitedHealthcare", "health insurance", "insurance", { 2023: [281360, 16415], 2024: [298208, 15584], 2025: [344903, 9425] }],
    ["Cigna", "Cigna Healthcare", "health insurance", "insurance", { 2023: [51205, 4478], 2024: [52914, 4229], 2025: [47163, 4153] }],
    ["CVS", "Aetna (Health Care Benefits)", "health insurance", "insurance", { 2023: [105646, 5577], 2024: [130665, 307], 2025: [143354, 2939] }],
    ["UnitedHealth", "Optum Rx", "drug middleman (PBM) and pharmacies", "pbm", { 2023: [116087, 5115], 2024: [133231, 5836], 2025: [154726, 7193] }],
    ["Cigna", "Evernorth (Express Scripts)", "drug middleman (PBM) and specialty pharmacy", "pbm", { 2023: [153499, 6442], 2024: [202155, 7001], 2025: [234953, 7221] }],
    ["CVS", "Health Services (Caremark)", "drug middleman (PBM) and clinics", "pbm", { 2023: [186843, 7312], 2024: [173605, 7243], 2025: [190425, 7151] }],
    ["CVS", "CVS Pharmacy (Pharmacy & Consumer Wellness)", "pharmacy stores", "pharmacy", { 2023: [116763, 5963], 2024: [124500, 5774], 2025: [139367, 6040] }],
    ["UnitedHealth", "Optum Health", "doctors' clinics and home care", "care", { 2023: [95319, 6560], 2024: [105358, 7770], 2025: [101957, -278] }],
    ["UnitedHealth", "Optum Insight", "data, software and billing services", "tech", { 2023: [18932, 4268], 2024: [18757, 3097], 2025: [19417, 2624] }],
  ],

  // All listed US companies, net margin, January 2026 (Damodaran).
  market: { netMargin: 9.74, firms: 5994, date: "January 2026" },
};
