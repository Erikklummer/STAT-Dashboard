# The new economy: sources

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
