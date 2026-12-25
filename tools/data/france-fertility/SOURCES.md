# Sources for "France's early fertility decline"

Fetched on 25 December 2026 through Erik's built-in browser. `python3 tools/build-france-fertility.py`
turns these files into `js/data/france-fertility.js`.

| File | What | From |
| --- | --- | --- |
| `insee-france.csv` | Births and children per woman, France (mainland), 1901-2025 | INSEE, tables NAIS1 and NAIS3, https://www.insee.fr/fr/statistiques/8999017 |
| `insee-men-by-age-1938.csv` | Men by age on 1 January 1938, France | INSEE population pyramid data (FRMetro), https://www.insee.fr/fr/outil-interactif/5014911/pyramide.htm |
| `germany-census-1939-by-birth-year.csv` | People by birth year, census of 17 May 1939, Greater German Reich without Memel | Statistisches Jahrbuch 1941/42, table 9, p. 24, https://digi.bib.uni-mannheim.de/fileadmin/statjahrb/514401303_1941/pdf/514401303_0076.pdf |
| `bib-germany-tfr.csv` | Children per woman, Germany, 1871-2023 (ten-year averages to 1910) | BiB, https://www.bib.bund.de/DE/Fakten/Fakt/F08-Zusammengefasste-Geburtenziffer-ab-1871.html |
| `transition-dates.csv` | Year the marital fertility index had fallen 10% | Sanchez-Barricarte 2018, Demographic Research 38(2), table 2, column B, https://www.demographic-research.org/volumes/vol38/2/38-2.pdf |
| `owid-*.csv` | Children per woman, completed family size, birth rate | Human Fertility Database 2026, UN WPP 2024 and Human Mortality Database 2025, via Our World in Data |
| `wikipedia-*.csv` | Population, births and (from Gapminder) children per woman back to 1800 | Wikipedia, "Demographics of France / Germany / the United Kingdom", collected from INSEE, Destatis, ONS and Gapminder |

Checks
- The men of the 1939 German census add up to the printed total, 38,761,645.
- Wikipedia's French births for 1901-2025 are the same as INSEE's (2022 and 2025 differ by under 0.2%).
- INSEE's pyramid for 1 January 1939 leaves out Alsace and Moselle (1.8 million people fewer than
  a year before), so the page uses 1 January 1938.
- Men aged 20 to 39 in Germany in 1910 and 1939 in the same borders (those of 1 January 1938):
  Statistisches Jahrbuch 1941/42, table 10, p. 25.
- Germany's population comes from its official series (25.0 million in 1817), not Gapminder, whose
  18.0 million for 1800 doesn't fit it. The UK's comes from `js/data/europe-population.js`.
