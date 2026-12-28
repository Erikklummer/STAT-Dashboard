# Sources for the Demographics pages

Built into `js/data/demographics.js` by `python3 tools/build-demographics.py`
(the method is explained at the top of that file).

| File | What | Source |
| --- | --- | --- |
| `un-wpp-2024-people.txt` | see below | UN World Population Prospects 2024, https://population.un.org/wpp/downloads (CSV format) |
| `un-wpp-2024-death-rates.txt` | deaths per million people a year, by sex and single year of age, 2015 to 2050 (deaths / exposure) | the same |
| `eurostat-immigrants-by-age.csv` | immigrants by age and sex, 2015 to 2019 added up: DE, UK, ES, IT, SE, AT, BE, NO, FI (the ones with single years of age) | Eurostat `migr_imm8`, updated 28 Nov 2026 |

Fetched 28 December 2026. The UN's site can't be reached from the build
computer, so its files were read in a browser tab with `extract-in-browser.js`.
The UN's numbers are estimates to 2023 and its medium projection after that. Its next
revision has been postponed to 11 July 2027 (note on the UN's download page): run
the script again then.

`un-wpp-2024-people.txt` has four lines per country, whole numbers of people in base 36:

- `P` people on 1 January 2015 to 2023, `men|women`, ages 0 to 100+
- `F` births per 1,000 women aged 10-14, 15-19 ... 50-54, 2015 to 2050
- `I` totals per year 2010 to 2051: people on 1 January, births, deaths, net migration
  (all in thousands), children per woman, boys per 100 girls at birth
- `Z` the UN's own "zero migration" projection for 1 July 2030, 2040 and 2050,
  only used by `--check`

Check (`python3 tools/build-demographics.py --check`): with nobody moving, our sum
gives the same number of people in 2050 as the UN's zero-migration projection, apart from
the people who moved in 2023 (the UN counts them, we start before them). Nigeria is 1.5%
lower, because deaths of small children are counted a little too high.
