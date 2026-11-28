# STAT-Dashboard

A clean dashboard for comparing countries on statistics like GDP, purchasing power and prices.

- **Pick a metric** (GDP, GDP per person, GDP per person adjusted for purchasing power, price level, inflation).
- **Pick up to 8 countries.**
- See a **line chart over time** and a **ranking for one year**. The ranking can also be shown as a table.
- **Download** the numbers you're looking at as a CSV file.
- Your choices are saved in the page address, so you can bookmark or share a view.

The numbers come live from the free [World Bank Open Data](https://data.worldbank.org/) API. No account or key is needed.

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
| `css/style.css` | The look: colours, spacing, light and dark mode. |
| `js/config.js` | **The lists of countries and metrics.** Most changes happen here. |
| `js/sources/worldbank.js` | Fetches numbers from the World Bank. |
| `js/data.js` | Asks the right source for a metric and remembers the answer. |
| `js/format.js` | Turns numbers into readable text, like `$410B`. |
| `js/charts.js` | Draws the line chart and the bar chart. |
| `js/app.js` | Connects the pickers, the data and the charts. |
| `lib/chart.umd.min.js` | [Chart.js](https://www.chartjs.org/) 4.4.1, the chart library (MIT licence). |

Every data source hands back numbers in the same simple shape, one row per number:

```js
{ country: "DNK", metric: "gdp", year: 2023, value: 404000000000, unit: "US dollars (current prices)" }
```

Because of that shared shape, the charts don't care where a number came from.

### Add a country

Add a line to `Dash.COUNTRIES` in `js/config.js` with the country's [three-letter ISO code](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-3).

### Add a World Bank metric

Find the indicator on [data.worldbank.org](https://data.worldbank.org/indicator) (its code is in the page address, for example `SP.POP.TOTL` for population) and add an entry to `Dash.METRICS` in `js/config.js`.

### Add a new data source (for example Eurostat electricity prices)

1. Create `js/sources/eurostat.js` with a `fetch(metric, countryCodes, firstYear)` function that returns rows in the shape above. Use `js/sources/worldbank.js` as the example.
2. Load it in `index.html` next to the World Bank script.
3. Add metrics in `js/config.js` with `source: "eurostat"`.
