/*
 * housing-appreciation-model.js — the sums behind the experimental "Housing
 * appreciation" page (js/housing-appreciation.js). Erik's idea (Dec 2026):
 *
 *   A typical family buys a house at the typical first-time buyer's age. Follow
 *   them until they reach the state pension age. How much did the house gain
 *   in value, compared with everything the family earned in those years?
 *
 * Everything is in real kroner (today's prices, using consumer prices), so
 * inflation doesn't make old prices look small. The mortgage is counted too:
 * a fixed-rate loan taken at that year's interest rate, paid back over 30
 * years. With high inflation the debt shrinks in real terms, with high
 * interest it costs more; both are in the "real cost of the mortgage".
 *
 * The numbers are in js/data/housing-appreciation.js. No page code here, so
 * the sums can be tested on their own (node).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_APPRECIATION_DATA;

  // The settings the page starts with (the page can change them).
  const DEFAULTS = {
    area: "gentofte", // Gentofte Municipality (the page's first area)
    buyAge: 32, // median age of first-time buyers (DST Analyse 2024:01)
    loanShare: 0.8, // mortgage loan, share of the price (the rest is their own money)
    years: 30, // the loan is paid back over 30 years
    refinance: true, // take a new loan when rates fall 2 points below theirs
    refinanceGap: 2,
  };

  // The state pension age (folkepension) by the year you were born, rounded
  // up to whole years (pensionsloven § 1 a; before 2004 it was 67).
  function pensionAge(born) {
    if (born <= 1938) return 67; // born before 1 July 1939: 67 (the old rule)
    if (born <= 1953) return 65;
    if (born === 1954) return 66; // 65½ or 66
    if (born <= 1962) return 67; // 1955: 66½ or 67
    if (born <= 1966) return 68;
    if (born <= 1970) return 69;
    return 70; // born 1971 or later (law of May 2025)
  }

  const at = (arr, year) => arr[year - D().first];
  // Kroner of `year` in kroner of the last year (today's prices).
  const real = (kr, year) => (kr * at(D().cpi, D().last)) / at(D().cpi, year);
  // The 5-year age group a person of `age` is in ("30-34").
  function ageGroup(age) {
    const g = D().ages.find((a) => {
      const [lo, hi] = a.split("-").map(Number);
      return age >= lo && age <= hi;
    });
    return g || D().ages[D().ages.length - 1];
  }

  // Official valuations are set below market prices. The tax on the home uses
  // 80% of the house's price as its valuation, which puts the sums close to
  // the ministry's revenue figures (2001: 1% of 80% of the average house).
  const VALUATION = 0.8;

  /*
   * The tax on the home's value in `year`, kr of that year, for a house worth
   * `value(y)` kr in year y (see homeTax in the data file):
   *   until 1999  imputed rent (lejeværdi) minus a standard deduction, taxed as income
   *   2000-2001   property value tax (ejendomsværdiskat) on that year's valuation
   *   2002-       the same on a frozen valuation (skattestop): the lower of the 2001
   *               valuation + 5% and the current one. From 2024 the tax rebate
   *               (skatterabat) keeps owners who already owned at the old rules.
   */
  function homeValueTax(year, value) {
    const h = D().homeTax;
    const lower = at(h.lower, year) / 100;
    const top = at(h.top, year) / 100;
    const limit = at(h.limit, year);
    const tiers = (base) => (limit > 0 ? lower * Math.min(base, limit) + top * Math.max(0, base - limit) : lower * base);
    if (year <= 1999) {
      const base = VALUATION * value(year);
      const deduct = Math.max(400, Math.min(0.01 * base, at(h.deduct, year)));
      return Math.max(0, tiers(base) - deduct) * at(h.taxValue, year);
    }
    let base = VALUATION * value(year);
    if (year >= 2002) base = Math.min(base, VALUATION * Math.min(value(2001) * 1.05, value(2002)));
    return tiers(base);
  }

  /*
   * One family that bought in `buyYear`. Returns null when there is no price
   * for that year or they haven't owned the house a full year yet.
   *   price, value       what they paid, what the house is worth at the end (today's kr)
   *   gain               value − price
   *   income             the couple's income before tax from buying to the end (today's kr)
   *   share              gain / income (the page's main number)
   *   mortgageCost       the real cost of the mortgage (today's kr): all payments and
   *                      the debt still left at the end, in today's kr, minus the loan
   *   netGain, netShare  the same after the mortgage cost
   *   incomeTax          income tax paid on that income (today's kr)
   *   propertyTax        tax on the home paid in those years: land tax + imputed rent tax /
   *                      property value tax (today's kr)
   *   incomeAfterTax, gainAfterTax, shareAfterTax   the same after those taxes
   *   complete           true when they have reached pension age by the last year
   *   path               the same numbers for each year since buying
   */
  function cohort(buyYear, options) {
    const o = { ...DEFAULTS, ...(options || {}) };
    const d = D();
    const area = d.areas[o.area];
    const P = at(area.price, buyYear);
    if (P == null || buyYear >= d.last) return null;
    const born = buyYear - o.buyAge;
    const retireAge = pensionAge(born);
    const endYear = born + retireAge; // the year they reach pension age
    const lastYear = Math.min(endYear, d.last);

    // The loan: a fixed-rate annuity, paid once a year.
    let balance = P * o.loanShare;
    let rate = at(d.rate, buyYear) / 100;
    let left = o.years;
    const annuity = (b, r, n) => (n <= 0 ? b : r === 0 ? b / n : (b * r) / (1 - Math.pow(1 + r, -n)));
    let payment = annuity(balance, rate, left);
    const refinances = [];

    const priceReal = real(P, buyYear);
    const loanReal = real(P * o.loanShare, buyYear);
    let incomeReal = 0;
    let paidReal = 0;
    let interestReal = 0;
    let incomeTaxReal = 0;
    let propertyTaxReal = 0;
    const path = [];
    // The house's value in kr of year y (the same house, following the area's index).
    const valueIn = (y) => (P * at(area.index, y)) / at(area.index, buyYear);

    for (let y = buyYear; y < lastYear; y++) {
      // A Danish fixed-rate loan can be paid off at 100 when rates fall, so a
      // family takes a new loan at the lower rate for the years that are left.
      if (o.refinance && y > buyYear && left > 0 && at(d.rate, y) / 100 <= rate - o.refinanceGap / 100) {
        rate = at(d.rate, y) / 100;
        payment = annuity(balance, rate, left);
        refinances.push({ year: y, rate: rate * 100 });
      }
      // This year's income: both partners at their age this year.
      const age = o.buyAge + (y - buyYear);
      const inc = at(area.income[ageGroup(age)], y);
      incomeReal += real(inc, y);
      incomeTaxReal += real(inc * at(area.incomeTax[ageGroup(age)], y), y);
      // This year's taxes on the home: land tax and the tax on its value.
      propertyTaxReal += real((valueIn(y) * at(area.landTax, y)) / 1000 + homeValueTax(y, valueIn), y);
      // This year's mortgage payment.
      if (left > 0) {
        const interest = balance * rate;
        const pay = Math.min(payment, balance + interest);
        balance = balance + interest - pay;
        left--;
        paidReal += real(pay, y);
        interestReal += real(interest, y);
      }
      // Where they stand at the start of next year.
      const t = y + 1;
      const value = (P * at(area.index, t)) / at(area.index, buyYear);
      const valueReal = real(value, t);
      const debtReal = real(balance, t);
      const gain = valueReal - priceReal;
      const mortgageCost = paidReal + debtReal - loanReal;
      path.push({
        year: t,
        owned: t - buyYear,
        age: o.buyAge + (t - buyYear),
        value: valueReal,
        gain,
        income: incomeReal,
        share: gain / incomeReal,
        mortgageCost,
        netShare: (gain - mortgageCost) / incomeReal,
        incomeTax: incomeTaxReal,
        propertyTax: propertyTaxReal,
        incomeAfterTax: incomeReal - incomeTaxReal,
        gainAfterTax: gain - propertyTaxReal,
        shareAfterTax: (gain - propertyTaxReal) / (incomeReal - incomeTaxReal),
      });
    }
    const end = path[path.length - 1];
    if (!end) return null;
    return {
      buyYear,
      born,
      buyAge: o.buyAge,
      retireAge,
      endYear,
      lastYear,
      complete: endYear <= d.last,
      pricePaid: P, // kr of the year they bought
      price: priceReal,
      value: end.value,
      gain: end.gain,
      income: end.income,
      share: end.share,
      mortgageCost: end.mortgageCost,
      interest: interestReal,
      netGain: end.gain - end.mortgageCost,
      netShare: end.netShare,
      incomeTax: end.incomeTax,
      propertyTax: end.propertyTax,
      incomeAfterTax: end.incomeAfterTax,
      gainAfterTax: end.gainAfterTax,
      shareAfterTax: end.shareAfterTax,
      rate: at(d.rate, buyYear),
      refinances,
      path,
    };
  }

  // Every family from the first year with a house price to the year before the last.
  function cohorts(options) {
    const out = [];
    for (let y = 1970; y < D().last; y++) {
      const c = cohort(y, options);
      if (c) out.push(c);
    }
    return out;
  }

  Dash.housingAppreciationModel = { DEFAULTS, pensionAge, cohort, cohorts, real, homeValueTax };
})();
