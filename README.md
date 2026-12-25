# STAT-Dashboard

A clean dashboard for comparing countries on statistics like GDP, purchasing power, prices and fertility.

- **Pick a category** in the left sidebar: **Economy**, **Population** or **Niche**, each with its glyph, or the **Singularity index**, a standalone page between them (no category to fold). The Singularity index opens on one combined line worked out from the charts on its tabs; its numbers are in `js/data/singularity.js` and `js/data/singularity-index.js`, each with its source, and the page is `js/singularity.js`. **Niche** sits at the bottom and holds Dating app inequality, Europe's Great Powers, Spain's economy, Oil and Africa, Artillery shell production and GDP metrics. Clicking a category's name folds its list open or shut (all are open at first). Each list starts with **Overview**, the category's start page: a small chart of every page in it (click one to open that page), then the pages themselves. Categories are the `group:` of each topic in `js/config.js`, and a category's start page is its topic with `view: "overview"` (charts in `js/overview.js`). Some of the pages:
  - **Fertility** has all its pages in one sidebar entry, as tabs under the title: **Decline map** (the first page you see) and **Standardised reference point**. A topic becomes a tab of another with `family:` and `tab:` in `js/config.js`.
  - **GDP metrics**: GDP, GDP per person, purchasing power (PPP), price level and inflation.
  - **Fertility**: fertility rate (births per woman). 2024 to 2026 come from each country's own statistics office, from the table collected by @BirthGauge (`js/data/fertility-latest.js`, about 100 countries; 2026 is only part of the year); earlier years come from the World Bank. The same table gives the map's "Latest" figures and the 2024 to 2026 years on Standardised reference point.
  - **Fertility from a standardised reference point**: how births per woman changed from 15 years before to 30 years after a country's GDP per person first passed $5,000, $10,000 or $15,000 (World Bank, constant 2015 US dollars, from 1960). Year 0 is the year each country passed the amount, so countries line up side by side; each line shows the change since year 0, so they all start from the same point, grey before and in colour after, with a dashed "typical country" line (the middle value of every country that passed). The list on the right shows each country's year and its fertility 10 years before, then, and 10 and 20 years later; add up to 12 countries, and every other country that passed is a faint line behind them: point at any line to highlight it (its grey years too) and fade the rest. Fertility numbers are the UN's (the same as the map). Countries already above the amount in 1960 are left out. An **Average change** box on the right gives the average fall over all those countries 10 and 20 years later. Or pick **2000, 2010 or 2019** to line every country up at that same year instead (the change since that year, still all from one point).
  - **Small countries left out (Erik, Dec 2026):** countries and territories with fewer people than Luxembourg (about 687,000; e.g. the Vatican, San Marino, Andorra, Jersey, Malta, Montenegro, Macao) are not offered in the country picker and are left out of the decline map's lists and comparisons (shown as "No data" on the map) and of the Standardised reference point page. Populations are in `js/data/population.js` (World Bank 2025, UN estimates for a few territories); change the bar there with `Dash.MIN_POPULATION`. Iceland, Greenland and Suriname are kept anyway (the `KEEP` list there).
  - **Fertility decline map**: a world map of how much births per woman fell in each country over ten years. Pick a starting year (2020, 2010, 2000, 1990 or 1980, 1970, 1950) and the map shows the fall from that year to ten years later (2010 shows 2010 → 2020; 2020 shows 2020 → 2023, the latest year there are numbers for). Light tan is a small fall, then rose, wine, plum and near-black plum for 30% or more, each step clearly darker (Erik's "Gradual Decline" palette, following ColorBrewer's rule; in dark mode the scale is flipped so bigger falls are brighter); grey means no fall or a rise. Point at a country for its numbers and a small line of its fertility since 1950; click it and every country with lower fertility than it (in the picked year, or by the newest numbers in "Latest") turns red while the rest go grey; a second click, a click on the sea or Esc brings the colours back. With a mouse the box only shows while you point at a country; on a touch screen a tap keeps it. Under the map, a list of ten countries with a switch: **Biggest falls** or **Lowest fertility** (the fewest births per woman at the end of the picked period, or by the newest numbers in "Latest"; saved in the address as `&list=lowest`). The **Above replacement level** button switches the map to show which countries had 2.1 or more births per woman (enough for each generation to replace the one before) in the picked year, in green, with the full list underneath. Its numbers come from the UN (World Population Prospects 2024, via Our World in Data) and are stored with the dashboard in `js/data/`, because the World Bank's only start in 1960. `tools/build-fertility-map.js` refreshes them.
  - **Normal distributions** (once "Normal distribution", then "Height and grip strength"): type in one or more heights and see them on the bell curves of men and women in Denmark, the Netherlands, the United States and Japan, with the difference from the average, the z-score and the share of people who are shorter. The averages and spreads, with their sources, are in `HEIGHT_DATA` at the top of `js/normal.js`. **Where you'd stand** ranks the picked height in every country ("top 10% in Japan") for men or women, from your own country, and gives the "same rank" height: what the same place in the line-up would be in each country. Your heights are remembered in your browser only. A **Height / Grip strength** switch at the top shows men's and women's grip strength by age group instead (Britain: Dodds et al. 2014, the default, or South Australia: Massy-Westropp et al. 2011; kg; the numbers are `GRIP_STUDIES` in `js/normal.js`). Its sex composition chart has a line you drag to meet the 100 people who squeeze exactly that hard, a Play button, and a random woman-vs-man **Squeeze-off**: the two bell curves with their overlap shaded, the overlap in percent, the chance a random woman out-grips a random man, Cohen's d, and where your own grip falls. Both tabs also have a **sex composition** chart: everyone lined up from lowest to highest (so each slice of the width is the same number of people), with the share of men and women at each point, which shows that the very top and bottom ends are mostly one sex. An **IQ** tab draws the same chart for an illustrative IQ model (average 100 for both, pooled SD 15, men's spread 8% wider; sliders change the spread ratio and the gap), zooms into the top or bottom 10% to 0.0001% (tail maths with an accurate erfc), lists the share of men in each slice, and sums up the evidence (Scottish Mental Survey 1932, SAT math at 12–13, chess participation, Scrabble).
  - **Dating app inequality** (once "Tinder Inequality", under Niche): the four charts of the 2015 blog post "Tinder Experiments II" (worst-online-dater, Medium), which treats Tinder "likes" like money and measures how unequally they are shared. One page to scroll (with "On this page" links at the top), in four parts: **Who likes whom** (how attractive a man must be for a woman to like him), **Lorenz curve** (share of likes vs share of men, next to US income), **Gini vs countries** (Tinder's 0.58 among 162 countries' income Gini) and **Likes by looks** (share of women who like a man, by his looks, with a small calculator: type your right swipes and matches to see where the article's formula puts you). The curves were read off the article's pictures; the numbers in its text are exact (`js/data/tinder.js`, page `js/tinder.js`). It is a blogger's experiment (27 women's own answers), not a scientific study, and each page says so.
  - **Artillery shell production** (under Niche): how many artillery shells each side and country made in World War I, next to today. Three tabs: **Then and now** (the busiest year of the war next to a year today, all sizes or only 155 mm, and a year of squares that shows how many days a World War I country needed to make what the EU, Russia, the US or France makes in a year), **World War I** (by country and side, and year by year) and **Since 2022** (the EU's capacity since Russia's invasion of Ukraine, next to Russia and the US, with a switch that puts World War I on the same chart, and the biggest EU makers' plans). Germany's World War I numbers are shells fired, because no production by year was found; the EU's number today is capacity, not a count. Every number and its source is typed into `js/data/shells.js` (page `js/shells.js`).
  - **Subcontinent immigration** (under Population): immigration to Denmark from India, Pakistan, Nepal, Bangladesh and Sri Lanka since 2019. One page to scroll in four parts: **Growth since 2019** (people of each origin, indexed to 1 January 2019, and the fastest-growing origins), **Why they come** (arrivals by residence permit: work, study, family of students …, per quarter or year, with the May 2025 student rules), **What work they do** (job level and industries) and **What they earn** (an estimate of what their jobs pay, from Statistics Denmark's pay by job level, next to the 2026 pay limits). All numbers from Statistics Denmark's StatBank, rebuilt with `node tools/build-subcontinent.js` (`js/data/subcontinent.js`, page `js/subcontinent.js`). A second tab, **Wolt couriers**, shows how many people Wolt Danmark pays (CVR, monthly since 2019), how a small group of regular couriers does half the work (University of Copenhagen/VIVE study of Wolt's data, 2017-2022) and the couriers' nationality (Voxmeter survey 2021; 80% of regular couriers foreign), typed in by hand in `js/data/wolt.js`.
  - **Housing → Me versus my parents** asks why, where and when your parents bought a home and what they paid. It compares price, down payment, gross family income needed and income percentile with the same home today. Both years use the simplified borrowing assumptions from “2000 against now”. Prices follow Statistics Denmark EJ56 or Finans Danmark BM010, with national BIS growth before 1992. Ranks use each purchase year's Danish family income distribution (INDKF122, from 1987) and the latest available income year for today. Answers stay in the open page.
  - **Housing appreciation** (under Economy, **experimental**): on top a 3D landscape you can turn (year bought × years owned × the house's gain after taxes next to the income after tax, green where the house made money, red where it lost, a dark break-even line, and a named line on each ridge saying which housing boom made it, with a small see-through guide of numbered steps on top and a full screen mode; `js/housing-surface.js`, plain canvas, no library). Below it: a typical family buys a house at 32 (the median first-time buyer's age) and keeps it until the state pension age. One bar pair per purchase year since 1970 shows how much the house rose in value after inflation, as a share of everything the couple earned in those years, and the same after the real cost of the mortgage (taken at that year's interest rate, refinanced when rates fall, less the tax deduction on the interest). Pick the area (Gentofte, Herlev, Rødovre or Greve municipality from Finans Danmark prices per m², or the Copenhagen suburbs, City of Copenhagen, all Denmark), the age when buying and whether they refinance; click a bar to see that year in kroner, and beside it what that family kept: income and the house's gain added up, before and after income tax and the taxes on the home (land tax, imputed rent tax / property value tax by the rules of each year, with the 2002 freeze and the 2024 rules; an info box explains them), with a budget under each chart: income and its tax, and the house from price paid to its gain after taxes, the mortgage's real cost and the total return (both budgets say how inflation was taken out, with the amounts in the kroner of the time beside them), with a "Show the full calculation" dialog that lists every year (income, mortgage with interest and paid-off debt, house, paid that year) and adds the totals up again as what the family paid, what they get back if they sell and the total return. Statistics Denmark, Skatteministeriet, the BIS and Danmarks Nationalbank (`js/data/housing-appreciation.js`, built by `node tools/build-housing-appreciation.js`; sums in `js/housing-appreciation-model.js`, page `js/housing-appreciation.js`). The page lists its assumptions and what it leaves out.
- **Pre-made views** (topics with `preset` and `story` in `js/config.js`) open with their own countries and years already picked and a short story on top; your own picks come back when you go to a normal topic. None are listed right now (the fertility "Since 2020" one was removed in Dec 2026).
- **Pick a metric** with the tabs at the top.
- Pick **up to 12 countries** (from every country the World Bank has) in the card above the chart: each one is a chip with an × to remove it, and **Add a country** searches (type "uk", "king" or "usa"; Enter adds the highlighted match).
- See an **interactive line chart** (hover to see every country's number for a year) with **four headline numbers** below it (highest, lowest, average, biggest change). Each compares the focus year with the "Years from" year.
- **Regions (Fertility):** the Countries / Regions switch in the country card shows parts of the world instead of countries: North America, South America, Western, Northern, Southern and Eastern Europe, Southeast Asia and more (19 in all, following the United Nations' world regions). A region's number is the average of its countries, weighted by how many people live in each, and a year only gets a number when countries with at least 80% of the region's people have one. The regions and their countries are listed in `Dash.REGIONS` in `js/config.js`. The Fertility chart's axis fits the lines (switch on "Start axis at zero" in the settings to see it from zero).
- **Measure a change:** hold the mouse button down on the line chart and drag left or right. The years in between are shaded, and a small box at the cursor shows how much each country went up or down between the two years (in points for statistics that are already percentages). Let go to clear it.
- Use the **chart settings** panel next to the chart to pick the first year, pick a **focus year** (marked on the chart and used for the headline numbers), and switch on or off: an average line, dots on each year, names at the line ends, the reference line (like fertility's 2.1), a log scale and starting the axis at zero.
- **Pick a chart type** with the buttons above the chart:
  - **Lines**: one statistic over time (the default).
  - **Bubbles**: one bubble per country, with one statistic left to right and another bottom to top, sized by population. Press **Play** to watch the years go by.
  - **Trails**: the same two statistics, with each country's path through the years.
  - **Dumbbell**: two dots per country joined by a bar. It compares a statistic with itself in an earlier year (the "Years from" year), or two statistics in the same unit (like GDP per person in dollars and in purchasing power).
  - **Ranks**: each country's place in two rankings, joined by a line.
  - **Two charts**: two line charts with the years lined up; hovering one shows the same year in both.
- **Mix and match statistics:** for every chart type except Lines, two menus above the chart pick the two statistics, from any topic (Population is there too). The ⇄ button swaps them. The other countries show in grey for context (click one to add it), and Play / the year slider step through the years.
- Under **Lines**, pick **smooth** curves (the default) or **straight** lines, and **thin, normal or bold** lines. The smooth curves never bulge past the real numbers, so they don't show highs or lows that aren't in the data.
- **Download** the numbers you're looking at as a CSV file.
- Your choices are saved in the page address, so you can bookmark or share a view.
- **Smooth changes:** when you switch metric, years or countries, the lines glide from their old shape to the new one, the country list slides into its new order and the headline numbers count to their new value. Changing topic slides the page softly, and the white highlight glides to whatever you picked. If your computer is set to reduce motion, all of this is replaced by a quick fade or an instant change.
- **Light and dark mode:** the switch in the top right corner flips between Light and Dark and remembers your pick. On a first visit the page starts in your computer's setting. Switching fades softly between the two looks.
- **Colours and fonts:** the dashboard uses design v3 **Juice** (Erik's design, `data-palette="juice"`, colours in `css/themes.css`, components in `css/juice.css`): white paper, thin rules, square corners, Newsreader serif titles over Inter, one dark green accent, in a light and a dark version. The older designs (Quiet Desk and Mono Ledger) were removed from the code in Dec 2026; zips of them are in the project files. `css/style.css` only uses its variables (like `--surface`, `--fill`, `--c1`), never raw colours. The fonts load from Google Fonts, and a similar built-in font is used until they arrive.
- **Rises are green, falls are red:** the changes under the headline numbers, the biggest-change number, the drag-to-measure box and the dumbbell chart's "Up/Down since" line.
- The STAT logo is the icon in the browser tab and on a home screen (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`).
- Made for computer screens only (desktop and ultrawide); there is no phone version. Works with the keyboard.

The numbers come live from the free [World Bank Open Data](https://data.worldbank.org/) API. No account or key is needed.

## Design language

[dashboard design.md](dashboard%20design.md) describes the look (colours, fonts, components, charts, motion and Erik's rules) so it can be reused in other projects.

## See it online (GitHub Pages)

1. On GitHub, open this repository and click **Settings**.
2. In the left menu, click **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the branch **main** and the folder **/ (root)**, then click **Save**.
4. After a minute or two the dashboard is live at `https://<your-username>.github.io/STAT-Dashboard/`.

## Run it on your own computer

Download the repository (green **Code** button, then **Download ZIP**), unzip it and double-click `index.html`. It opens in your browser. You need an internet connection for the data.

## How the files fit together

| File | What it does |
|---|---|
| `index.html` | The page itself: the layout and the pickers. |
| `css/themes.css` | The Juice palette: colours, fonts and corner roundness, in light and dark. |
| `css/juice.css` | Design v3 "Juice": the look of the sidebar, tabs, cards and buttons. Only active with `data-palette="juice"`. |
| `css/style.css` | The look: layout and spacing, using the palette's variables. |
| `js/config.js` | **The lists of topics, countries and metrics.** Most changes happen here. |
| `js/icons.js` | The small line drawings (glyphs) in the sidebar and on buttons. |
| `js/motion.js` | The small animations: sliding rows, counting numbers and the slide between topics. |
| `js/theme.js` | Sets up the light / dark switch (Light and Dark only, the first-visit choice, its tooltip, the soft fade) and redraws the chart in the new colours or when the fonts arrive. |
| `js/sources/worldbank.js` | Fetches numbers from the World Bank. |
| `js/data.js` | Asks the right source for a metric and remembers the answer. |
| `js/format.js` | Turns numbers into readable text, like `$410B`. |
| `js/normal.js` | The Normal distribution topic: the height numbers for each country, the bell-curve chart and the tables. |
| `js/milestones.js` | The "Standardised reference point" fertility page: loads GDP per person from the World Bank, finds the year each country passed $5K/$10K/$15K, and draws the years-after chart and list. |
| `js/charts.js` | Draws the line charts (one, or two for "Two charts"). |
| `js/compare.js` | Draws the charts of two statistics: bubbles, trails, dumbbell and ranks. |
| `js/fertility-map.js` | Draws the fertility decline map: the year buttons, the colours, the box with a country's numbers, the colour key and the list of biggest falls. |
| `js/data/fertility-un.js`, `js/data/world-shapes.js` | The map's numbers (births per woman, every country, every year since 1950) and country outlines (Natural Earth). Made by `tools/build-fertility-map.js`. |
| `js/housing-load.js`, `js/housing.js`, `js/housing-model.js`, `js/housing-rows.js`, `js/data/housing.js`, one `js/data/housing-<area>.js` per area, `js/data/housing-kbh-postcodes.js`, `js/data/housing-outside.js` | The Housing pages: homes for sale in all 98 Danish municipalities (houses, or apartments in the big cities) picked from a list by region (Gentofte and Copenhagen also by postcode) on a street map. The areas' files are big, so `housing-load.js` fetches them and `housing.js` only when a Housing page is opened; raise its `VERSION` when a data file changes. Files added on 25 December 2026 store each home as one short row, which `js/housing-rows.js` unpacks; `housing-outside.js` is the ready-made dark shade around Denmark. `housing-model.js` holds the mortgage sums (Erik's model). The street map loads `lib/maplibre-gl.js` the first time it opens and draws OpenFreeMap's free tiles in the palette's greys. |
| `js/housing-parents.js`, `js/data/housing-parents.js` | The guided Housing comparison. Run `node tools/build-housing-parents.js` to rebuild from StatBank and the local BM010 and BIS extracts. Run `node --test tools/test-housing-parents.js` to check the estimates. |
| `js/housing-appreciation.js`, `js/housing-appreciation-model.js`, `js/data/housing-appreciation.js` | The experimental Housing appreciation page, its sums (a family's house gain, income and mortgage from buying to pension age, in today's kroner) and its numbers. `tools/build-housing-appreciation.js` makes the numbers from the source tables in `tools/data/housing-appreciation/`. |
| `js/denmark-maps.js`, `css/denmark-maps.css`, `js/data/denmark/` | The Denmark maps page: a new map every day and a gallery of them all, drawn with one template. The data is made by [tools/denmark-maps](tools/denmark-maps/README.md). |
| `js/app.js` | Connects the sidebar, the tabs, the chart settings panel, the data, the tiles and the chart. The chart switches are listed in `CHART_OPTIONS` and the chart types in `CHART_TYPES` at the top. |
| `lib/chart.umd.min.js` | [Chart.js](https://www.chartjs.org/) 4.4.1, the chart library (MIT licence). |
| `lib/maplibre-gl.js`, `lib/maplibre-gl.css` | [MapLibre GL JS](https://maplibre.org/) 5.24.1, the street map on the Housing page (BSD 3-clause licence, in `lib/maplibre-gl-LICENSE.txt`). |
| `lib/theme-switch.min.js` | [theme-switch](https://github.com/mahozad/theme-switch) 1.5.2 by Mahdi Hosseinzadeh, the animated light / dark switch (Apache 2.0 licence, in `lib/theme-switch-LICENSE.txt`). |

Every data source hands back numbers in the same simple shape, one row per number:

```js
{ country: "DNK", metric: "gdp", year: 2023, value: 404000000000, unit: "US dollars (current prices)" }
```

Because of that shared shape, the charts don't care where a number came from.

### Add a topic to the sidebar

1. In `js/config.js`, add an entry to `Dash.TOPICS` with a name, a one-line description, an icon and the metrics it shows. There is a commented-out example (electricity prices) to copy.
2. Pick an icon name from `js/icons.js`. Spare ones are ready: `bolt`, `heart`, `leaf`, `wallet`, `briefcase`, `cap`, `globe`.
3. Add the topic's metrics to `Dash.METRICS` (see below).

Topics with the same `group` are listed together under one category. A category starts with a topic with `view: "overview"` (its start page); give the new page a small chart there by adding an entry to `MINI` in `js/overview.js`. Once there are 7 or more topics, a search box appears above the list by itself.

### Add a pre-made view, or country examples to one

Pre-made views are topics with `group: "Pre-made"`, a `preset` (countries, first year) and a `story` in `Dash.TOPICS` in `js/config.js`. To add a country example to "Fertility change in the world since 2020", add a line to its `examples` list, for example:

```js
{ country: "IND", title: "A short headline", text: "One or two sentences on what happened." },
```

The example shows as a small card above the numbers, and its country is added to the chart by itself.

### Add a country

Add a line to `Dash.COUNTRIES` in `js/config.js` with the country's [three-letter ISO code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-3).

### Add a World Bank metric

Find the indicator on [data.worldbank.org](https://data.worldbank.org/indicator) (its code is in the page address, for example `SP.POP.TOTL` for population) and add an entry to `Dash.METRICS` in `js/config.js`.

### Add a new data source (for example Eurostat electricity prices)

1. Create `js/sources/eurostat.js` with a `fetch(metric, countryCodes, firstYear)` function that returns rows in the shape above. Use `js/sources/worldbank.js` as the example.
2. Load it in `index.html` next to the World Bank script.
3. Add metrics in `js/config.js` with `source: "eurostat"`.

## Housing Times Income

Open [Housing Times Income](index.html#topic=housing-times-income) under Housing. Select a country and year, then a city on the map or in the comparison. The map is the same street map as the Housing map (MapLibre, OpenFreeMap tiles): drag to pan, scroll or use + and − to zoom, click a city's tag to see its figures, and click another country to fly there. The URL remembers the city, period and **Medians only** filter.

The city set stays fixed across years. Population refers to urban localities in Denmark and Sweden, Greater London and city districts in the UK, and municipalities elsewhere. In particular Leeds and Calgary are included. Prices and incomes use the reporting areas available in each source. A ratio measures the price in years of income, before any provision for spending or financing.

The local currency inputs live in `js/data/housing-times.js`. **Today** means the latest observations in this snapshot. Each city shows both dates. The sources differ in coverage, so use care with international comparisons.

- **Denmark** uses one yardstick for 2000, 2010 and today: the city's median listed apartment size (Boligsiden, December 2026; 75 m² for Odense, which has no listings here) times the mean realised sale price per m² for apartments over four quarters (Finans Danmark BM010: 2000K1–K4, 2010K1–K4, 2025K4–2026K3), divided by the municipality's median family income before tax, interpolated inside the INDKF122 income bands (Copenhagen, Aarhus and Odense; 2000, 2010 and 2025).
- **Sweden** uses Statistics Sweden's mean purchase price of one- and two-dwelling houses (FastprisSHRegionAr: 2000, 2010, 2025) and the median gross earned income of residents aged 20 and over (SamForvInk1: 2000, 2010, 2024), by municipality. Houses against one adult's income make the Swedish multiples run high.
- **UK** uses ONS median sales in the year to September and gross annual full-time workplace pay in 2000, 2010 and 2025 (housing affordability workbook, tables 1a–b for London and 5a–b for Birmingham and Leeds).
- **US** uses July 2026 median asking prices (Redfin) and 2024 ACS B19013 median household income (checked against Census Reporter).
- **Canada** uses CREA composite benchmark prices for December 2010 and February 2026. Statistics Canada 11-10-0190 gives metro median total income for economic families and unattached people for 2010 and 2024. Divide 2010 income by 1.38108185 to undo the constant-dollar adjustment (World Bank CPI).
- **Spain** uses a 75 m² home at the 2026 Q2 mean appraised price per m² (MIVAU 35103500) and mean gross household income for 2024 (INE Household Income Atlas, tables 31097, 30896 and 31250).

**National trend scenarios** scale a reference multiple by the target year's national index divided by its reference value. These are hypothetical and cannot capture local changes. The reference is a local 2010 or 2000 pair where available, otherwise the latest city pair. OECD HPI_YDH (Analytical house prices, checked against sdmx.oecd.org in December 2026) compares house prices with disposable income per person. The latest index used is 2025.

Earlier scenarios use the ratio of hpnom to wage from the [Jordà–Schularick–Taylor Macrohistory Database](https://www.macrohistory.net/database/) release 6, joined at 2000 in Denmark, Sweden and the UK and 1980 in the US. No 1950 price series was available here for Canada or Spain. The filter excludes scenarios and substitutes such as mean prices. The country outlines that shade the map are generated by `tools/build-housing-countries.js` (Natural Earth).
