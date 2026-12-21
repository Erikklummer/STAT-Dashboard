const test = require("node:test");
const assert = require("node:assert/strict");

global.window = global;
require("../js/data/housing.js");
require("../js/housing-model.js");
require("../js/data/housing-parents.js");
require("../js/housing-parents.js");
const { compare, parsePrice } = Dash.housingParents;
const data = Dash.HOUSING_PARENTS_DATA;

test("whole kroner with Danish or English grouping", () => {
  for (const text of ["1500000", "1.500.000", "1,500,000", "1 500 000", "1 500 000"]) {
    assert.equal(parsePrice(text), 1500000);
  }
  for (const text of ["", "0", "-500", "500.25", "2,50", "1,000.000", "1e5", "1m", "99999999999999999"]) {
    assert.equal(parsePrice(text), null);
  }
});

test("year-specific family ranks match Housing’s 2000 and 2025 distributions", () => {
  const { then, now } = compare("house", "Gentofte", 2000, 1500000);
  const a = Dash.HOUSING_DATA.assumptions;
  assert.equal(then.deposit, 75000);
  assert.equal(then.income, 356250);
  assert.equal(Math.round(now.price), 6869053);
  assert.equal(Math.round(now.income), 1631400);
  assert.equal(then.rank, Dash.housingModel.percentil(then.income, a, Dash.HOUSING_DATA.area.aar2000.familieindkomst));
  assert.equal(now.rank, Dash.housingModel.percentil(now.income, a));
});

test("home type changes the price index, missing prices are unavailable", () => {
  const flat = compare("apartment", "Byen København", 2000, 900000);
  const house = compare("house", "Byen København", 2000, 900000);
  assert.notEqual(flat.now.price, house.now.price);
  assert.deepEqual(flat.then, house.then);
  assert.equal(compare("house", "Bornholm", 2000, 900000), null);
  assert.equal(compare("house", "All Denmark", 1986, 900000), null);
  assert.equal(compare("house", "All Denmark", 2026, 900000), null);
});

test("every available purchase year and area has finite estimates and increasing ranks", () => {
  for (const [type, areas] of Object.entries(data.series)) {
    for (const [area, series] of Object.entries(areas)) {
      series.index.forEach((value, i) => {
        if (value === null) return;
        const low = compare(type, area, data.first + i, 500000);
        const high = compare(type, area, data.first + i, 5000000);
        for (const who of ["then", "now"]) {
          assert(Object.values(low[who]).every(Number.isFinite));
          assert(low[who].rank > 0 && low[who].rank < high[who].rank && high[who].rank <= 100);
        }
      });
    }
  }
});
