# The new economy: sources

Fetched 1 January 2027 from FRED (Federal Reserve Bank of St. Louis),
`https://fred.stlouisfed.org/graph/fredgraph.csv?id=<series>`. Refresh with
`python3 tools/build-new-economy.py --fetch`.

| File | What | Made by |
| --- | --- | --- |
| PAYEMS | Jobs on company and government payrolls, thousands, seasonally adjusted | BLS |
| A939RX0Q048SBEA | Real GDP per person, 2017 dollars, yearly rate | BEA |
| UNRATE | Unemployment rate, seasonally adjusted | BLS |
| UNRATENSA | Unemployment rate, not adjusted | BLS |
| CGBD2024 | Unemployment rate, bachelor's degree and no higher, aged 20 to 24, not adjusted | BLS |
| JTSHIR | Hires in a month as % of all jobs | BLS (JOLTS) |
| UMCSENT | Consumer sentiment, 1966 Q1 = 100 | University of Michigan |

Choices:

- Consumer sentiment for December 2026 (56.4, final, published 18 December) is
  typed into the build script: FRED shows it a month later at the university's
  request. From https://www.advisorperspectives.com/dshort/updates/2026/12/18/consumer-sentiment-university-michigan-december-2026-final-report
- New graduates: a small group in the survey with a big summer peak every year,
  so the page shows the average of the last 12 months, and the same average of
  the unadjusted rate for everyone. October 2025 is missing (government
  shutdown); an average needs at least 11 of its 12 months.
- The New York Fed has a wider group (bachelor's or higher, aged 22 to 27,
  not studying): 5.2% in 2026 Q3. Its history could not be downloaded from here.
- Recessions: NBER. Compared with the recession of December 2007 to June 2009
  and the years of high unemployment after it.
