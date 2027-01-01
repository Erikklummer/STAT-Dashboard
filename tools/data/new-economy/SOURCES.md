# Dichotomy (first called "The new economy"): sources

Fetched 1 January 2027 from FRED (Federal Reserve Bank of St. Louis),
`https://fred.stlouisfed.org/graph/fredgraph.csv?id=<series>`. Refresh with
`python3 tools/build-new-economy.py --fetch`.

| File | What | Made by |
| --- | --- | --- |
| PAYEMS | Jobs on company and government payrolls, thousands, seasonally adjusted | BLS |
| A939RX0Q048SBEA | Real GDP per person, 2017 dollars, yearly rate | BEA |
| UNRATE | Unemployment rate, seasonally adjusted | BLS |
| JTSHIR | Hires in a month as % of all jobs | BLS (JOLTS) |
| UMCSENT | Consumer sentiment, 1966 Q1 = 100 | University of Michigan |

Choices:

- Consumer sentiment for December 2026 (56.4, final, published 18 December) is
  typed into the build script: FRED shows it a month later at the university's
  request. From https://www.advisorperspectives.com/dshort/updates/2026/12/18/consumer-sentiment-university-michigan-december-2026-final-report
- New graduates: `nyfed-unemployment.csv` is the table behind the New York Fed's
  page "The Labor Market for Recent College Graduates"
  (https://www.newyorkfed.org/research/college-labor-market, updated 2 November
  2026 with data to September). Recent graduates have a bachelor's degree or
  higher and are 22 to 27; all workers are 16 to 65; students are left out.
  Seasonally adjusted three-month averages from the Current Population Survey.
  October 2025 is the New York Fed's estimate (government shutdown).
- Recessions: NBER. Compared with the recession of December 2007 to June 2009
  and the years of high unemployment after it.

## life.json (the four charts under "Home, family and going out")

Erik sent four charts to add (1 January 2027). The numbers, typed in by hand:

- **Home buyers' age** (firstBuyers, allBuyers, repeatBuyers): National
  Association of Realtors, Profile of Home Buyers and Sellers. Medians, though
  Erik's picture says "average". 1981 to 2025 read from the picture (whole
  years); 2026 (40, 58, 62) from the 2026 report:
  https://tcsr.realtor/wp-content/uploads/2026/11/2026-NAR-Profile-of-Buyers-and-Sellers.pdf
- **Married homeowners at 30** (marriedOwners): PolitiFact, 11 December 2026:
  48% (1960 Census), 41% (1984) and 25% (2026, both Current Population Survey,
  checked with the National Center for Family and Marriage Research).
  https://politifact.com/factchecks/2026/dec/11/jd-vance/jd-vance-overstates-decline-in-how-many-30-year-olds-are-married-homeowners/
  Erik's picture ("Estimated %", 52% in 1960 to 13% in 2025) was NOT used: it is
  an estimate shared online that the survey data contradicts.
- **Men aged 25 to 29** (withParents, withWife): US Census Bureau, Current
  Population Survey. Read from the picture's lines (about 0.3 points either
  way; the labelled 75, 11, 28 and 23% match). 1996 and 1997 are missing.
- **Going to a bar** (barUnmarried, barMarried): men aged 21 to 34 who go
  several times a month or more. American Institute for Boys and Men, from the
  General Social Survey, read from the picture; years are the middle of pooled
  survey years. Its report gives 39 and 19% (2014-18) and 22 and 15% (2022-24),
  which match: https://aibm.org/research/the-changing-role-of-alcohol-in-mens-lives/
