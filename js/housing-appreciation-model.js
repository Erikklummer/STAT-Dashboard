/*
 * housing-appreciation-model.js — the sums behind the experimental "Housing
 * appreciation" page (js/housing-appreciation.js). Erik's idea (Dec 2026):
 *
 *   A typical family buys a house at the typical first-time buyer's age. Follow
 *   them until they reach the state pension age. How much did the house gain
 *   in value, compared with everything the family earned in those years?
 *
 * Calculate the loan and taxes in the kroner of each year. Convert each
 * amount once, before adding it up, only when using constant prices.
 *
 * The numbers are in js/data/housing-appreciation.js. No page code here, so
 * the sums can be tested on their own (node).
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_APPRECIATION_DATA;

  // The settings the page starts with (the page can change them).
  const DEFAULTS = {
    basis: "real", // "nominal" keeps amounts in the kroner of their year
    area: "gentofte", // Gentofte Municipality (the page's first area)
    buyAge: 32, // median age of first-time buyers (DST Analyse 2024:01)
    loanShare: 0.8, // mortgage loan, share of the price (the rest is their own money)
    years: 30, // the loan is paid back over 30 years
    refinance: true, // take a new loan when rates fall 2 points below theirs
    refinanceGap: 2,
    interestDeduction: true, // count the tax they got back on the interest (rentefradrag)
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
  const money = (kr, year, basis) => basis === "nominal" ? kr : real(kr, year);
  // The 5-year age group a person of `age` is in ("30-34").
  function ageGroup(age) {
    const g = D().ages.find((a) => {
      const [lo, hi] = a.split("-").map(Number);
      return age >= lo && age <= hi;
    });
    return g || D().ages[D().ages.length - 1];
  }

  // Official valuations under the old system were set below market prices, so
  // the tax uses 80% of the house's price as its valuation, which puts the sums
  // close to the ministry's revenue figures (2001: 1% of 80% of the average house).
  const VALUATION = 0.8;
  // The new system (2024): new valuations close to market prices, taxed on 80% of them
  // (the 20% "forsigtighedsprincip"). A valuation is made every second year and
  // used two years later: the 2022 valuation for 2024 and 2025, 2024's for 2026...
  const NEW_SYSTEM = 2024;
  const NEW_SHARE = 0.8;
  const valuationYear = (y) => y - 2 - (y % 2);

  /*
   * The tax on the home's value in `year`, kr of that year, for a house worth
   * `value(y)` kr in year y and bought in `buyYear` (see homeTax in the data file):
   *   until 1999  imputed rent (lejeværdi) minus a standard deduction, taxed as income
   *   2000-2001   property value tax (ejendomsværdiskat) on that year's valuation
   *   2002-2023   the same on a frozen valuation (skattestop): the lower of the 2001
   *               valuation + 5% and the current one; 0.92% instead of 1% in 2021-2023
   *               Homes bought by 1 July 1998 pay less for as long as they are owned
   *               (ejendomsværdiskatteloven §§ 6-7): 0.2% of the valuation, and for a
   *               house another 0.4%, at most 1,200 kr (0.18% and 0.37% in 2021-2023).
   *   2024-       the new system on the new valuation. Owners who owned the home in
   *               2023 get a fixed rebate (skatterabat): the rise from 2023 to 2024,
   *               kept for as long as they own it. Later rises are paid.
   * Returns { tax, base } (base = the valuation the tax was worked out on).
   */
  function homeValueTax(year, value, buyYear) {
    const h = D().homeTax;
    const tiers = (y, base) => {
      const lower = at(h.lower, y) / 100;
      const top = at(h.top, y) / 100;
      const limit = at(h.limit, y);
      return limit > 0 ? lower * Math.min(base, limit) + top * Math.max(0, base - limit) : lower * base;
    };
    if (year <= 1999) {
      const base = VALUATION * value(year);
      const deduct = Math.max(400, Math.min(0.01 * base, at(h.deduct, year)));
      return { tax: Math.max(0, tiers(year, base) - deduct) * at(h.taxValue, year), base };
    }
    if (year < NEW_SYSTEM) {
      let base = VALUATION * value(year);
      if (year >= 2002) base = Math.min(base, VALUATION * Math.min(value(2001) * 1.05, value(2002)));
      let tax = tiers(year, base);
      if (buyYear < 1998) {
        const [cut, houseCut] = year >= 2021 ? [0.0018, 0.0037] : [0.002, 0.004];
        tax = Math.max(0, tax - cut * base - Math.min(1200, houseCut * base));
      }
      return { tax, base };
    }
    const base = NEW_SHARE * value(valuationYear(year));
    const fresh = tiers(year, base);
    if (buyYear >= NEW_SYSTEM) return { tax: fresh, base };
    const rebate = Math.max(0, tiers(NEW_SYSTEM, NEW_SHARE * value(valuationYear(NEW_SYSTEM))) - homeValueTax(NEW_SYSTEM - 1, value, buyYear).tax);
    return { tax: Math.max(0, fresh - rebate), base };
  }

  // The tax a couple got back on the mortgage interest they paid in `year` (kr of that year).
  function interestTaxSaved(year, interest) {
    const t = D().interestTax;
    const limit = at(t.limit, year);
    if (!limit) return interest * at(t.low, year);
    return Math.min(interest, limit) * at(t.low, year) + Math.max(0, interest - limit) * at(t.high, year);
  }

  /*
   * One family that bought in `buyYear`. Returns null when there is no price
   * for that year or they haven't owned the house a full year yet.
   * Amounts use the selected price basis except pricePaid and raw detail rows.
   *   price, value       what they paid, what the house is worth at the end
   *   gain               value − price
   *   income             the couple's income before tax from buying to the end
   *   share              gain / income (the page's main number)
   *   mortgageCost       the cost of the mortgage: all payments and
   *                      the debt still left at the end, minus the loan and
   *                      minus the tax they got back on the interest
   *   interestTaxSaved   that tax (the deduction on mortgage interest, rentefradrag)
   *   netGain, netShare  the same after the mortgage cost
   *   incomeTax          income tax paid on that income
   *   propertyTax        tax on the home paid in those years: land tax + imputed rent tax /
   *                      property value tax
   *   incomeAfterTax, gainAfterTax, shareAfterTax   the same after those taxes
   *   complete           true when they have reached pension age by the last year
   *   path               the same numbers for each year since buying
   *
   * Two more options, for "Your own house" at the 3D landscape:
   *   until   follow them to this year instead of the pension age
   *   own     a real house instead of the area's average one: { price, sellPrice
   *           (kr of the years bought and sold; sold in `until`), rate (% when they bought),
   *           refinances: [{ year, rate }] }. A missing rate is that year's market rate.
   *           The value in between follows the area's prices, bent evenly so
   *           that it ends at the price they sold for.
   */
  function cohort(buyYear, options) {
    const o = { ...DEFAULTS, ...(options || {}) };
    const d = D();
    const area = d.areas[o.area];
    const convert = (kr, year) => money(kr, year, o.basis);
    const own = o.own || null;
    const P = own ? own.price : at(area.price, buyYear);
    if (P == null || buyYear >= d.last) return null;
    const born = buyYear - o.buyAge;
    const retireAge = pensionAge(born);
    const endYear = born + retireAge; // the year they reach pension age
    const lastYear = Math.min(o.until || endYear, d.last);

    // The loan: a fixed-rate annuity, paid once a year.
    let balance = P * o.loanShare;
    const firstRate = own && own.rate != null ? own.rate : at(d.rate, buyYear);
    let rate = firstRate / 100;
    let left = o.years;
    const annuity = (b, r, n) => (n <= 0 ? b : r === 0 ? b / n : (b * r) / (1 - Math.pow(1 + r, -n)));
    let payment = annuity(balance, rate, left);
    const refinances = [];
    // Points the rate has fallen, in whole hundredths: 10.16 − 8.16 is exactly 2.
    const fallen = (from, to) => Math.round((from - to) * 100) / 100;

    const priceAmount = convert(P, buyYear);
    const loanAmount = convert(P * o.loanShare, buyYear);
    let totalIncome = 0;
    let totalPaid = 0;
    let totalInterest = 0;
    let totalTaxSaved = 0;
    let totalIncomeTax = 0;
    let totalPropertyTax = 0;
    const path = [];
    // The house's value in kr of year y (the same house, following the area's index).
    const followed = (y) => (P * at(area.index, y)) / at(area.index, buyYear);
    const bend = own ? own.sellPrice / followed(lastYear) : 1;
    const valueIn = (y) => followed(y) * (own ? Math.pow(bend, Math.max(0, Math.min(1, (y - buyYear) / (lastYear - buyYear)))) : 1);
    // The new loan taken in year y, as a rate in %, or null to keep the old one.
    function newLoan(y) {
      if (y === buyYear || left <= 0) return null;
      if (own) {
        const r = (own.refinances || []).find((x) => x.year === y);
        return r ? (r.rate != null ? r.rate : at(d.rate, y)) : null;
      }
      return o.refinance && fallen(rate * 100, at(d.rate, y)) >= o.refinanceGap ? at(d.rate, y) : null;
    }

    for (let y = buyYear; y < lastYear; y++) {
      // A Danish fixed-rate loan can be paid off at 100 when rates fall, so a
      // family takes a new loan at the lower rate for the years that are left.
      let refinanced = false;
      const loan = newLoan(y);
      if (loan != null) {
        rate = loan / 100;
        payment = annuity(balance, rate, left);
        refinances.push({ year: y, rate: rate * 100 });
        refinanced = true;
      }
      const debtStart = balance;
      const rateThisYear = rate;
      // This year's income: both partners at their age this year.
      const age = o.buyAge + (y - buyYear);
      const inc = at(area.income[ageGroup(age)], y);
      totalIncome += convert(inc, y);
      totalIncomeTax += convert(inc * at(area.incomeTax[ageGroup(age)], y), y);
      // This year's taxes on the home: land tax and the tax on its value.
      const land = (valueIn(y) * at(area.landTax, y)) / 1000;
      const valueTax = homeValueTax(y, valueIn, buyYear);
      totalPropertyTax += convert(land + valueTax.tax, y);
      const taxYear = { land: convert(land, y), valueTax: convert(valueTax.tax, y), valuation: valueTax.base, valuationReal: real(valueTax.base, y) };
      // This year's mortgage payment.
      let interest = 0;
      let pay = 0;
      let taxSaved = 0;
      if (left > 0) {
        interest = balance * rate;
        pay = Math.min(payment, balance + interest);
        balance = balance + interest - pay;
        left--;
        totalPaid += convert(pay, y);
        totalInterest += convert(interest, y);
        if (o.interestDeduction) taxSaved = interestTaxSaved(y, interest);
        totalTaxSaved += convert(taxSaved, y);
      }
      // Every number of the year in kroner of that year, for "Show the calculation".
      const detail = {
        year: y,
        age,
        income: inc,
        taxRate: at(area.incomeTax[ageGroup(age)], y),
        incomeTax: inc * at(area.incomeTax[ageGroup(age)], y),
        rate: rateThisYear * 100,
        refinanced,
        debtStart,
        interest,
        taxSaved,
        payment: pay,
        principal: pay - interest,
        debtEnd: balance,
        value: valueIn(y),
        landRate: at(area.landTax, y),
        land,
        valuation: valueTax.base,
        valueTax: valueTax.tax,
        factor: convert(1, y),
      };
      // Where they stand at the start of next year.
      const t = y + 1;
      const value = valueIn(t);
      const valueAmount = convert(value, t);
      const debtAmount = convert(balance, t);
      const gain = valueAmount - priceAmount;
      const mortgageCost = totalPaid - totalTaxSaved + debtAmount - loanAmount;
      path.push({
        year: t,
        owned: t - buyYear,
        age: o.buyAge + (t - buyYear),
        value: valueAmount,
        gain,
        income: totalIncome,
        share: gain / totalIncome,
        mortgageCost,
        netShare: (gain - mortgageCost) / totalIncome,
        incomeTax: totalIncomeTax,
        propertyTax: totalPropertyTax,
        taxYear, // the taxes on the home in the year just ended and the valuation used
        detail, // the year just ended, in kroner of that year
        incomeAfterTax: totalIncome - totalIncomeTax,
        gainAfterTax: gain - totalPropertyTax,
        shareAfterTax: (gain - totalPropertyTax) / (totalIncome - totalIncomeTax),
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
      price: priceAmount,
      value: end.value,
      gain: end.gain,
      income: end.income,
      share: end.share,
      mortgageCost: end.mortgageCost,
      interest: totalInterest,
      interestTaxSaved: totalTaxSaved,
      paid: totalPaid, // all mortgage payments
      loan: loanAmount, // the loan
      debtLeft: end.mortgageCost + totalTaxSaved - totalPaid + loanAmount, // debt still left at the end
      paidOff: (() => { const r = path.find((x) => x.detail.debtEnd <= 0.5); return r ? r.detail.year : null; })(),
      endFactor: convert(1, lastYear),
      totalReturn: end.gain - totalPropertyTax - end.mortgageCost, // gain − taxes on the home − mortgage cost
      area: o.area,
      netGain: end.gain - end.mortgageCost,
      netShare: end.netShare,
      incomeTax: end.incomeTax,
      propertyTax: end.propertyTax,
      incomeAfterTax: end.incomeAfterTax,
      gainAfterTax: end.gainAfterTax,
      shareAfterTax: end.shareAfterTax,
      rate: firstRate,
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

  Dash.housingAppreciationModel = { DEFAULTS, pensionAge, cohort, cohorts, real, money, homeValueTax, interestTaxSaved };
})();
