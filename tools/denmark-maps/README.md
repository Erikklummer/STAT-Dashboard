# Denmark maps: how they are made

The page **Denmark maps** shows a new map every day. This folder makes the data
behind all of them. The page itself is `js/denmark-maps.js` and
`css/denmark-maps.css`; it draws every map with the same template, so a new map
is only new data.

`build.sh` runs all the steps in order and writes `js/data/denmark/`. Each step
can also be run by itself from the work folder.

Needs Python 3 with `numpy pandas scipy shapely pyproj rasterio duckdb pyarrow
pillow s3fs omfiles`, and Node for mapshaper.

## Sources (all free, no key)

| Source | Used for | How |
|---|---|---|
| [Overture Maps](https://overturemaps.org/) release 2026-12-16.0 | Almost everything: OpenStreetMap things, business listings, the Danish address register, buildings | `get.py` reads the public bucket and keeps only Denmark. Overture deletes old releases, so change the release name in `get.py` when you refresh. |
| Copernicus DEM, 30 m | Height, low land, steepness | `dem.py`, public bucket |
| ERA5 through Open-Meteo's public bucket, 2012 to 2021 | Rain, sunshine, temperature, wind | `era.py`, `c8.py` |
| [Statistics Denmark's StatBank](https://www.statbank.dk/) | People, money, homes, cars, work, crime, elections, sport per municipality (89 maps), and the population maps | `fetch-dst.js`, then `people.py`, `c9.py`, `c10.py`. Each map names its table under Source. |
| `kommuner.geojson` | Outlines of the 98 municipalities | From the project files (`dashboard/housing/`). Put it in the work folder. |

## Add a map

Use one of the four helpers in `kit.py` (`dots`, `lines`, `grid`, `areas`). Each
takes the same words: id, title, subtitle, theme, what the municipality number
counts, the headline number and one finding. They write `out/<id>.json`. Then
run `assemble.py`, which adds the map to the catalogue. Add Danish search words
in `DA` there.

`assemble.py` also picks the order of the days: the maps in `FIRST` come first,
then the rest, mixed so that neighbours rarely share a theme. A new map changes
the mix, so put maps that must have a certain day in `FIRST`.

After a rebuild, raise `VERSION` in `js/denmark-maps.js` and the `?v=` of that
file in `index.html`, so browsers fetch the new data.

## Left out on purpose

These were tried and dropped because the data has clear holes, so the map would
be wrong: bus stops, hospitals, kindergartens, plant nurseries, breakwaters,
JYSK shops, and Meta's and Kontur's population grids (Copenhagen was 50 to 70%
off). The population density map spreads the official number of people in each
municipality over its addresses instead. Farm animals and crops are only counted
for eleven large areas, not municipalities, so they are left out too.
