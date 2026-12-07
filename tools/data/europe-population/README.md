# European population, 1600 to 2023 (for the "European Population Distribution" video)

Fetched 2026-12-07 in Erik's built-in browser from Our World in Data's
population series (https://ourworldindata.org/grapher/population.csv,
SHA-256 of the full file 31c97de9a52df0792e34c4bb5ee80bf266cfa12bc0587c829715e0829a97a536).
OWID joins three sources: HYDE 3.3 (before 1800), Gapminder v7 (1800-1949)
and the UN World Population Prospects 2024 (1950 onward). Present-day borders.

- owid-population.tsv: thousands of people. EUR = OWID's "Europe" region (all
  of Russia, no Turkey). Years 1600, 1700-1790 every 10, 1800-1950 every 5,
  1950-2023 every year. SHA-256 c919bc4f5e7fd2461759e9fe5cc464fed61cc3f9c4f50ee417ea9b8f8679ce5b
  (matched the extract made in the browser).
- ireland-whole-island.tsv: OWID "Ireland (whole island)", thousands, 1800-1920.

Fix for the United Kingdom (tools/build-europe-population.js): Gapminder's UK
counts Great Britain only up to 1810, and Great Britain plus ALL of Ireland
from 1820 to the 1920s, so the UK jumps by about 5 million in 1815-1820 and
the Republic of Ireland is counted twice in the Europe total. The build puts
the UK in present-day borders (Great Britain + Northern Ireland):
- 1800-1810: add Northern Ireland (20.2% of the island, its 1841 census share).
- 1815: Great Britain interpolated between 1810 and 1820, plus Northern Ireland.
- 1820-1920: take away the part of Ireland that is now the Republic
  (census counts 1841-1911 from CSO Ireland / NISRA, as listed on Wikipedia's
  "Demographics of the Republic of Ireland" and "Demographics of Northern
  Ireland"; before 1841 the island's 1841 split is used).
- 1925: straight line between 1920 and 1930 (Gapminder blends the change of
  borders over the 1920s).
The Europe total changes by the same amount as the UK.
