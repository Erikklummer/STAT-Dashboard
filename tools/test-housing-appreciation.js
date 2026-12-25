const test = require("node:test");
const assert = require("node:assert/strict");

global.window = global;
require("../js/data/housing-appreciation.js");
require("../js/housing-appreciation-model.js");
require("../js/housing-appreciation.js");
const model = Dash.housingAppreciationModel;

test("Gentofte 2002 defaults to constant prices and can switch to original amounts", () => {
  const real = model.cohort(2002);
  const nominal = model.cohort(2002, { basis: "nominal" });
  assert.equal(Math.round(real.price), 3799572);
  assert.equal(Math.round(real.income), 37929449);
  assert.equal((real.share * 100).toFixed(1), "14.4");
  assert.equal(nominal.price, 2508000);
  assert.equal(nominal.income, 31156400);
  assert.equal((nominal.share * 100).toFixed(1), "21.7");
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
    area: "herlev", pick: 2002, buyAge: 36, refinance: false, show: "tax", basis: "nominal",
  });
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
