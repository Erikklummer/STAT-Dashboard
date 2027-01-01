const test = require("node:test");
const assert = require("node:assert/strict");

global.window = global;
require("../js/data/housing-appreciation.js");
require("../js/housing-appreciation-model.js");
require("../js/data/housing-afford.js");
require("../js/data/housing-buyer-age.js");
require("../js/housing-buyer-age.js");
require("../js/housing-afford.js");
require("../js/housing-appreciation.js");
const model = Dash.housingAppreciationModel;

test("Gentofte 2002 defaults to constant prices and can switch to original amounts", () => {
  const real = model.cohort(2002);
  const nominal = model.cohort(2002, { basis: "nominal" });
  assert.equal(Math.round(real.price), 3799572);
  assert.equal(Math.round(real.income), 29950499);
  assert.equal((real.share * 100).toFixed(1), "18.2");
  assert.equal(nominal.price, 2508000);
  assert.equal(nominal.income, 24394200);
  assert.equal((nominal.share * 100).toFixed(1), "27.7");
  assert.equal(nominal.value, real.value);
  assert.deepEqual(nominal.refinances, real.refinances);
});

test("in both modes the sale proceeds less all outlays match the return", () => {
  const close = (x, y) => assert(Math.abs(x - y) < 0.01, x + " vs " + y);
  for (const area of Object.keys(Dash.HOUSING_APPRECIATION_DATA.areas)) {
    for (const basis of ["real", "nominal"]) {
      for (const refinance of [true, false]) {
        for (const c of model.cohorts({ basis, area, refinance })) {
          const convert = (v, y) => basis === "real" ? model.real(v, y) : v;
          const rows = c.path.map((r) => r.detail);
          const sum = (fn) => rows.reduce((total, r) => total + convert(fn(r), r.year), 0);
          const deposit = convert(c.pricePaid - rows[0].debtStart, c.buyYear);
          const debt = convert(rows.at(-1).debtEnd, c.lastYear);
          const outlays = deposit + sum((r) => r.payment - r.taxSaved + r.land + r.valueTax);
          close(c.debtLeft, debt);
          close(c.totalReturn, c.value - debt - outlays);
          close(c.income, sum((r) => r.income));
          close(c.incomeAfterTax, sum((r) => r.income - r.incomeTax));
          if (basis === "nominal") close(c.mortgageCost, c.interest - c.interestTaxSaved);
        }
      }
    }
  }
});

test("shared links restore the price basis and family, old links use real kroner", () => {
  const page = Dash.housingAppreciation;
  const read = (hash) => page.readParams(new URLSearchParams(hash));
  read("basis=nominal&bought=2002&area=herlev&age=36&refi=no&gain=tax");
  const shared = page.hashOptions();
  read("topic=housing-appreciation");
  assert.equal(page.state.basis, "real");
  assert.equal(page.hashOptions(), "");
  read(shared);
  assert.deepEqual(page.state, {
    area: "herlev", pick: 2002, buyAge: 36, refinance: false, basis: "nominal",
  });
});

test("the income needed to buy: loan payment and home taxes are 30% of it", () => {
  const { series } = Dash.housingAfford;
  for (const c of Dash.HOUSING_AFFORD_DATA.cities) {
    for (const home of ["flat", "house"]) {
      const rows = series(c.id, home);
      assert.equal(rows.length, 139);
      for (const r of rows) {
        // Pay the loan down a year at a time: nothing is left after 30 years.
        let debt = r.price * 0.8;
        for (let y = 0; y < 30; y++) debt = debt * (1 + r.rate / 100) - r.payment;
        assert(Math.abs(debt) < 1, c.id + " " + home + " " + r.x);
        assert(Math.abs(r.need * 0.3 - r.payment - r.tax) < 0.01);
        assert(r.tax > 0 && r.pay > 100000 && r.need > 50000);
      }
    }
  }
  const last = series("kbh", "flat")[138];
  assert.equal(Math.round(last.price), 74 * 74372);
  assert.equal(Math.round(last.need / 1000), 1024);
  assert.equal(Math.round(last.pay / 1000), 474);
});

test("the cities picked travel in the link, and only known ones", () => {
  const page = Dash.housingAppreciation;
  page.readParams(new URLSearchParams("cities=odense,kbh,atlantis&home=house&pay=share"));
  assert.deepEqual(Dash.housingAfford.state, { cities: ["kbh", "odense"], home: "house", show: "share" });
  assert.equal(page.hashOptions(), "&cities=kbh%2Codense&home=house&pay=share");
  page.readParams(new URLSearchParams(""));
  assert.equal(page.hashOptions(), "");
});

test("a rate exactly 2 points lower is refinanced", () => {
  assert.deepEqual(model.cohort(1989).refinances[0], { year: 1993, rate: 8.16 });
});

test("homes bought before July 1998 pay the reduced property value tax", () => {
  const value = () => 2000000; // valuation 1.6M kr
  const tax = (year, bought) => Math.round(model.homeValueTax(year, value, bought).tax);
  assert.equal(tax(2010, 1999), 16000);
  assert.equal(tax(2010, 1990), 16000 - 3200 - 1200);
  assert.equal(tax(2022, 1990), 14720 - 2880 - 1200);
  assert.equal(tax(1995, 1990), tax(1995, 1994));
});

test("part of the mortgage interest comes back as a tax deduction", () => {
  const saved = (year, interest) => Math.round(model.interestTaxSaved(year, interest));
  assert.equal(saved(1980, 100000), 56200);
  assert.equal(saved(2005, 150000), 49500);
  assert.equal(saved(2020, 100000), 33000);
  assert.equal(saved(2020, 150000), 33000 + 12500);
  const without = model.cohort(1980, { interestDeduction: false });
  const c = model.cohort(1980);
  assert(Math.abs(without.mortgageCost - c.interestTaxSaved - c.mortgageCost) < 0.01);
  assert.equal(c.gainAfterTax, without.gainAfterTax);
});

test("your own house: same numbers as the typical one when it is the typical one", () => {
  const typical = model.cohort(1995, { until: 2015 });
  const d = Dash.HOUSING_APPRECIATION_DATA;
  const i = (y) => d.areas.gentofte.index[y - d.first];
  const price = typical.pricePaid;
  const own = model.cohort(1995, { until: 2015, own: { price, sellPrice: (price * i(2015)) / i(1995), refinances: typical.refinances } });
  assert.equal(own.path.length, typical.path.length);
  for (const key of ["gain", "propertyTax", "mortgageCost", "totalReturn", "income"]) assert(Math.abs(own[key] - typical[key]) < 0.01, key);
});

test("your own house: ends at the price it sold for, with your own loan", () => {
  const own = { price: 2000000, sellPrice: 5000000, rate: 6, refinances: [{ year: 2010, rate: 4 }] };
  const c = model.cohort(2002, { basis: "nominal", until: 2020, loanShare: 0.5, own });
  assert.equal(c.path.length, 18);
  assert.equal(Math.round(c.gain), 3000000);
  assert.equal(c.loan, 1000000);
  assert.deepEqual(c.path.filter((r) => r.detail.refinanced).map((r) => [r.detail.year, Number(r.detail.rate.toFixed(6))]), [[2010, 4]]);
  // Past the pension age too: bought 1970 at 32, sold in 2015.
  assert.equal(model.cohort(1970, { until: 2015 }).lastYear, 2015);
});

test("your own house: reads prices and rates the way people write them", () => {
  require("../js/housing-own.js");
  const { readKr, readPct, check } = Dash.housingOwn;
  for (const text of ["2500000", "2,500,000", "2.500.000 kr", "2.500.000,00", "2,5 mio", "2.5 million"]) assert.equal(readKr(text), 2500000, text);
  assert.equal(readKr(""), null);
  assert.equal(readPct("5,5 %"), 5.5);
  assert.equal(readPct(""), null);
  assert(Number.isNaN(readPct("abc")));
  const draft = { bought: 2000, price: "2 mio", sold: 2010, sellPrice: "4 mio", still: false, down: "20", rate: "", loans: [] };
  assert.equal(check(draft).mine.price, 2000000);
  assert.equal(check({ ...draft, sold: 2000 }).field, "sold");
  assert.equal(check({ ...draft, loans: [{ year: 2010, rate: "" }] }).field, "loan0");
});

test("age of home buyers: counted years stay as published, the years between follow the house buyers' average", () => {
  const at = (y) => Dash.housingBuyerAge.median().find((p) => p.x === y);
  assert.equal(at(2000).y, 35);
  assert.equal(at(2024).y, 39);
  assert.equal(at(2000).estimate || at(2024).estimate, false);
  assert.equal(Math.round(at(2006).y), 36);
  assert.equal(Math.round(at(2016).y), 38);
  assert.ok(at(2006).estimate && at(2016).estimate);
});
