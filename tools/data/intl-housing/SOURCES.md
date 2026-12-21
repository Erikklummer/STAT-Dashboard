# International Housing (midlertidig): sources

Fetched 18-19 December 2026. `tools/build-intl-housing.py` turns these files into `js/data/intl-housing.js`.

## Real house prices (quarterly, from Q1 2000; fetched 21 December 2026)

Everything is in house_prices.json. House prices divided by the price of private consumption, the method of the chart Erik shared; its five end values (Iceland 170.5, Denmark 142.4, Norway 130.9, Sweden 107.0, Finland 79.3) come out the same.

| Countries | Source |
|---|---|
| Denmark, Sweden, Finland, Spain | Eurostat tipsho30 (house price index, deflated), 2005 Q1 on (Spain 2005 Q4 on). |
| Norway, Iceland | Eurostat prc_hpi_q (total) ÷ namq_10_gdp deflator P31_S14_S15 (private consumption, not seasonally adjusted), 2005 Q1 on. |
| All six before that | OECD Analytical house prices indicators, real house price index (RHP), scaled so both agree on average over Eurostat's first four quarters. Iceland's OECD series starts in Q2 2000; the change from Q1 to Q2 2000 is from the BIS (WS_SPP, real, deflated by consumer prices). |
| UK, US, Canada | OECD RHP all the way (seasonally adjusted). Eurostat's UK series stops in 2020. |

The chart stops in Q2 2026, the newest quarter every country has. Other sources differ a little: with the BIS (deflated by consumer prices) the US has risen 35% since 2015 instead of 54%, Canada 21% instead of 31%, and Norway 15% instead of 31% (the OECD also has Norway lower, about 20%, because its nominal house price index for Norway rose less than Eurostat's).

## Homes completed

| Country | Source | File |
|---|---|---|
| Spain | Ministry of Transport, "Obras en edificación": homes in final-works certificates (certificados fin de obra). 1992, 2007, 2016 and the period totals (1992-2005: 4,624,528; 2006-2015: 2,879,069; 2016-2025: 777,970) from the chart Erik shared (Iñaki Fuentes); 2023-2025 (87,565 / 97,837 / 88,254) and the first months of 2026 (60,072 against 52,755 a year before) from Banco de España, Boletín Estadístico table 23.8. The other years are read from the bars of Erik's chart (pixel heights, scaled so each period adds up to its printed total; about ±1,000). | es_px.json, es_compl.json |
| Canada | CMHC Housing Market Information Portal, table 1.2.2 "Historical completions by dwelling type", Canada, centres of 10,000 people and over (about 90% of all homes; CMHC's all-areas series stops in 2022), monthly Jan 1990 to Nov 2026. | ca.json (compl_10k) |
| United Kingdom | Not added yet: ONS publishes UK completions only as a spreadsheet, which couldn't be read from here. | - |
| Denmark | Statistics Denmark BYGV05A (residential construction completed, dwellings), 1917-2025; 2026 from BYGV90 (monthly, Jan-Sep). | dk_compl.csv, dk_compl_m.csv |
| United States | Census Bureau New Residential Construction, completions, via FRED COMPUTNSA (monthly, not seasonally adjusted, summed), Jan 1968 to Nov 2026. | us_compl.json |
| Sweden | SCB BO0101A LghReHustypAr (completed dwellings in newly built buildings), 1938-2025; 2026 from BO0101C LagenhetNyKv16 (quarterly, Q1-Q3). | se.json |

## Net migration (immigration minus emigration)

| Country | Source |
|---|---|
| Spain | INE Estadística de Migraciones y Cambios de Residencia 2025 (30 Nov 2026), 2016-2025 (2016-2020 from the older Estadística de Migraciones). 1990-2015: UN World Population Prospects 2024 via World Bank SM.POP.NETM. |
| Canada | Statistics Canada table 17-10-0040 (quarterly): immigrants − net emigration + net non-permanent residents, summed by calendar year, to Q3 2026. |
| United Kingdom | ONS Long-term international migration, provisional, YE June 2026 (26 Nov 2026), year ending December 2012-2025; 2026 = year ending June 2026 (77,000). 1990-2011: UN WPP 2024. |
| Denmark | Statistics Denmark INDVAN − UDVAN (1980-2025); 2026 from VAN1KVT − VAN2KVT. |
| United States | Census Bureau net international migration, years from 1 July to 30 June: Vintage 2020 (2011-2020), Vintage 2025 (2021-2025); 2026 = the Census Bureau's projection (about 321,000, blog of 27 Jan 2026). 1990-2010: UN WPP 2024. |
| Sweden | SCB BE0101G BefUtvKon1749 (immigrations − emigrations); 2026 from MBefStatRegionCKM (monthly, Jan-Oct). |

## 2026 estimates

Where 2026 is not complete, the estimate is the months of 2026 published so far plus the same remaining months of 2025. Spain's 2026 migration is 2025's figure scaled by population growth in Jan-Jun 2026 against Jan-Jun 2025 (INE ECP). Population for "per 1,000 residents": World Bank SP.POP.TOTL (2026 = 2025).
