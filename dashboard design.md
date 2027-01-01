# Statisticus design language: "Juice" (v3)

This file describes how Statisticus looks and behaves, so the same style
can be rebuilt somewhere else: another website, a slide deck, a chart made in
Python, or a prompt for an AI tool. Every value here is read from the live code
(December 2026). The code is the final word if the two ever disagree.

| Where it lives in this repo | What it holds |
| --- | --- |
| `css/themes.css` (`[data-palette="juice"]`) | Colour, font and corner tokens, light and dark |
| `css/juice.css` | The component look (sidebar, tabs, cards, buttons, ultrawide) |
| `css/style.css` | Layout, derived tokens, motion ("flow" transition), download button |
| `js/charts.js`, `js/compare.js` | Chart.js styling shared by every chart |
| `js/export.js` | The download editor and the picture layout with the "Chart by @Statisticus_eng" line |
| `js/graph-view.js` | The full screen graph: zoom, move, measure, settings |
| `js/motion.js` | Animation timing |

Juice is the only design in the code. The older designs (Mono Ledger and Quiet
Desk) were removed in December 2026; zips of them are in the project files.

---

## 1. The design in one paragraph

> An editorial, newspaper-like data dashboard. Slightly grey paper, thin grey
> hairlines, **square corners everywhere**, **no shadows**, and **one dark green
> accent**. Headings and small labels are set in **Roboto Mono**, big numbers in
> **Roboto Slab**, and menus, buttons and running text in **Inter**. Small labels
> are grey capitals with a little letter spacing. The open item is shown with a
> thin green bar or underline, never a filled pill. Numbers that **rise are green
> and numbers that fall are red**. Charts are clean: no legend box, country names
> written at the end of each line, faint horizontal grid lines only. There are
> light and dark modes, and nothing else.

Paste that paragraph into an AI tool together with the tokens in section 3 and it
will get close to the look.

## 2. Principles

1. **Paper, not app.** The page reads like a printed report: content sits on the
   paper, framed by 1px lines instead of floating cards with shadows.
2. **One accent.** Dark green marks "you are here" (open topic, open tab, switches
   that are on). Everything else is ink and greys. Colour is saved for data.
3. **Data colours carry meaning.** Green = up, red = down, always. A country keeps
   its colour for as long as it is on the chart.
4. **Square and thin.** Corner radius is 0. Lines are 1px; only "selected" marks
   are 2px.
5. **Quiet type, loud numbers.** Labels are small, grey and capitalised; the
   headline numbers are big serif figures.
6. **Charts, not tables.** Show numbers as charts and headline tiles. No data
   tables (Erik's rule).
7. **Calm motion.** Things glide from the old state to the new one so changes are
   easy to follow, and every animation turns off when the computer asks for less
   motion.

## 3. Colour tokens

Components use only these names, never raw hex codes (Erik's rule: "no raw hex
in CSS"). Hex values live in one place, `css/themes.css`.

### 3.1 Core palette

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | `#F7F7F6` | `#141514` | Page paper (a hint of grey, not pure white) |
| `--panel` | `#FBFBFA` | `#1B1D1B` | Card background |
| `--surface` | `#FBFBFA` | `#171917` | Tooltips, menus, inputs |
| `--plot` | `#FCFCFB` | `#171917` | Paper behind a chart |
| `--raised` | `#EEEEEC` | `#232623` | Unpicked buttons, search box, segmented background |
| `--rule` | `#E9E9E7` | `#252925` | Light hairlines; chart grid lines |
| `--border` | `#D8D8D5` | `#2E332E` | Card frames, chips, tab baseline |
| `--tint` | `#EDF3F0` | `#1F2D25` | Pale green wash for a highlighted row |
| `--text` | `#222222` | `#ECEEEC` | Ink |
| `--muted` | `#6F6F6F` | `#9AA19A` | Secondary text, labels, axis ticks |
| `--fill` | `#143628` | `#52B788` | **The green accent**: selected bar/underline, switch on |
| `--on-fill` | `#FFFFFF` | `#0E1A13` | Text on `--fill` |
| `--accent` | `#2D6A4F` | `#74C69D` | Links, focus rings, measuring shade |
| `--tick-off` | `#CFC9BD` | `#46506A` | Switch track when off |
| `--up` | `#2D7A4F` | `#6FCF97` | **Rises (green)** |
| `--down` (= `--revised`) | `#A8333A` | `#F2959A` | **Falls (red)** |

Derived tokens (made from the ones above):

| Token | Value | Used for |
| --- | --- | --- |
| `--outline` | light: `--text` at 85%; dark: `#8A948A` | The dark outline round buttons and segmented controls |
| `--grid` | `var(--rule)` | Chart grid lines |
| `--text-secondary` | `var(--muted)` | Same as muted |
| `--surface-hover` | `--raised` mixed 60% with `--border` | Hover on unpicked buttons |
| `--knob` | light `#FFFFFF`, dark `#C9CFC9` | Switch knob when off |
| `--shadow-popover` | `0 0 0 1px var(--border), 0 8px 24px rgb(0 0 0 / .08)` (dark: `.5`) | The only shadow: drop-down menus, map tooltip, measuring box |

### 3.2 Status colours (data quality badges)

| Pair | Light bg / text | Dark bg / text |
| --- | --- | --- |
| final | `#E3F0E8` / `#1F5E3D` | `#16301F` / `#7FD8A0` |
| provisional | `#E4E8F2` / `#3A4E80` | `#1E2A4A` / `#AFC2FF` |
| estimate | `#F6ECDD` / `#7E4A0E` | `#35280F` / `#F0BC6A` |
| revised | `#F6E1E0` / `#A8333A` | `#3A1C20` / `#F2959A` |

### 3.3 Series colours (one per country, in this order)

Up to 12 countries can be on a chart. Slot 1 goes to the first country picked, and
so on; a country keeps its slot while it stays.

| # | Light | Dark | | # | Light | Dark |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `#2D6A4F` green | `#52B788` | | 7 | `#C25A2C` | `#E2794B` |
| 2 | `#B8741F` ochre | `#E0A14A` | | 8 | `#6B6B6B` | `#9AA09A` |
| 3 | `#3C5E95` blue | `#7FA3E0` | | 9 | `#8B6038` | `#C99A6C` |
| 4 | `#B04A4A` red | `#EE7F7A` | | 10 | `#A3477F` | `#E07FC0` |
| 5 | `#6E4E96` purple | `#B497E0` | | 11 | `#6B7F1A` | `#B2C552` |
| 6 | `#3E8C8A` teal | `#5FB8B5` | | 12 | `#2C6E8C` | `#72B6D6` |

Tokens: `--c1`…`--c5` and `--series-6`…`--series-12` (`--series-1…5` point to `--c1…5`).

### 3.4 Map colours ("Gradual Decline", fertility decline map)

Fixed steps, so a colour means the same size of fall whatever year is shown.

| Token | Step | Light | Dark |
| --- | --- | --- | --- |
| `--map-1` | fall of 0–5% | `#B1A187` tan | `#5C4E3E` |
| `--map-2` | 5–10% | `#AB6F61` | `#946050` |
| `--map-3` | 10–20% | `#81454E` | `#BA7578` |
| `--map-4` | 20–30% | `#5A2438` plum | `#DA97A8` |
| `--map-5` | 30% or more | `#2B0F1C` near-black plum | `#F5C2D6` light pink |
| `--map-none` | no fall / a rise | `#EBE5D9` | `#39445F` |
| `--map-nodata` | no data (also tiny countries) | `#CFCFCF` | `#3A403A` |
| `--map-nodata-bg` | the colour behind it on older maps | `#F4F1ED` | `#20283C` |
| `--map-above` | above replacement level | `--up` mixed 78% with `--surface` | same |
| `--map-below` | below replacement level | `var(--map-none)` | same |

The map stands in small 3D blocks on paper, like Housing > Map
(`js/fertility-blocks.js`, Erik, Dec 2026): the bigger the fall, the higher the
country. Zoomed in, the blocks split down to 5 km and the land comes out. Forest
and sand only change the tint of a country's colour, never how dark it is,
because that is what the key is read by; ice, lakes and rivers have colours of
their own (`--fm-*` in `css/themes.css`).

### 3.5 Street map colours (Housing Times Income)

The look of tiltshiftmaps.com (Erik, Dec 2026): sky-blue water, green
countryside, grey streets and small 3D buildings with a soft shadow, almost flat
over a country and tilted more the closer you zoom. `js/tilt-map.js` draws it
from OpenFreeMap's tiles and Tiltshift's land-cover tiles (ESA WorldCover); the
colours and layer order are ported from Tiltshift's MIT-licensed code. Dark mode
is its night: navy land, dark blue water, copper main roads. All tokens are
`--basemap-*` in `css/themes.css`; the main ones:

| Token | Used for | Light | Dark |
| --- | --- | --- | --- |
| `--basemap-plain` / `--basemap-land` | land from far away / up close | `#F4F1ED` / `#F4F0E7` | `#20283C` / `#324A77` |
| `--basemap-ocean` / `--basemap-water` / `--basemap-pond` | sea from far away / water up close / lakes | `#74C6ED` / `#58BCDF` / `#55AFAB` | `#102842` / `#0C347A` / `#0F4262` |
| `--basemap-park` / `--basemap-wood` | parks and grass / woods | `#B7D991` / `#8EC784` | `#206365` / `#1A595A` |
| `--basemap-house` | buildings (from zoom 12, in 3D; nine more for brick, sand and so on) | `#D2D0CE` | `#21355E` |
| `--basemap-road-lane` … `--basemap-road-express` | streets, small to big | `#B8BDC1` … `#919BA6` | `#40547B` … `#B67F60` |
| `--basemap-label` / `--basemap-place` | city names / smaller places | `#23344B` / `#4F5565` | `#FFF5E6` / `#C1CBE1` |
| `--basemap-outside` | wash outside the area, 32% / 50% | `#17607F` | `#050B18` |

Houses are dots (radius 5.5–12px by asking price, 1.5px `--plot` edge):
`--up` if the household could buy, `--down` if not; or by price per m² in five
steps `--price-1` (ochre) to `--price-5` (purple). The picked house gets a 2px
`--text` ring. Energy labels use `--energy-a` … `--energy-g` (the EU label's
colours) with `--energy-ink` text.

**The drawn maps** (immigration, Denmark maps, the US states) stand
in the same sea. `Dash.mapSea` puts it under an SVG map: water, a lighter rim
along the coast, neighbouring land in grey, and a small shadow under the land.

| Token | Used for | Light | Dark |
| --- | --- | --- | --- |
| `--map-sea` / `--map-shore` | sea / rim along the coast | `#74C6ED` / `#A6DDF5` | `#102842` / `#1D4367` |
| `--map-land` / `--map-abroad` | land without a value / land that isn't part of the map | `#F4F1ED` / `#DDE3E1` | `#2B354E` / `#1A2740` |
| `--map-line` | lines between areas | `#FFFFFF` | `#0B1A2E` |
| `--map-sea-ink` | text and frames on the water | `#15607D` | `#8FC3DF` |
| `--map-shade` | the shadow under the land | `rgb(35 82 110 / .38)` | `rgb(3 8 18 / .55)` |

### 3.6 Denmark maps colours

One set for every map of Denmark, whatever it shows (Erik, Dec 2026: "it always
has the same design language, no matter what the map is portraying"). A map
never gets its own colours.

| Token | Used for | Light | Dark |
| --- | --- | --- | --- |
| `--dk-1` … `--dk-5` | five steps, least to most | `#D3E4D3` `#9CC7A6` `#5B9F79` `#2D6A4F` `#0F2E21` | `#22392E` `#2F6049` `#42906B` `#6CC498` `#CFF5DD` |
| `--dk-dot` | dots and lines when there is one kind | `#1F5740` | `#74D3A2` |
| `--dk-land` / `--dk-border` / `--dk-coast` | land / municipality borders / coast | `#F4F0E7` / `#D6D0C2` / `#8FA9A8` | `#26324C` / `#3A4866` / `#4C6A8C` |

The US state map in the Singularity index uses the same five steps.

In dark mode the steps flip, so the most is always the strongest against the
page. Named groups (supermarket chains, power line voltages) use the series
colours from 3.3 in their order, at most five on a dots map and nine on a map
where each area has one winner (largest party, most common heating).

## 4. Typography

Three Google Fonts, loaded once:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Roboto+Mono:wght@400;500;600&family=Roboto+Slab:wght@400;500;600&display=swap" />
```

| Token | Font | Used for |
| --- | --- | --- |
| `--font-heading` | **Roboto Mono** | Page titles, card titles, small capital labels, tables, chart axis labels (`--font-axis`) |
| `--font-number` | **Roboto Slab** | Large headline numbers (KPI tiles) |
| `--font-body` | **Inter** | Menus, buttons, tabs, running text, numbers inside chips, chart tooltips and line-end names, the downloaded PNG |

Fallbacks: Inter → `system-ui, -apple-system, 'Segoe UI', sans-serif`;
Roboto Mono → `ui-monospace, 'SF Mono', Menlo, Consolas, monospace`;
Roboto Slab → `Georgia, serif`.

### Type scale

| Role | Font | Size | Weight | Other |
| --- | --- | --- | --- | --- |
| Page title (h1) | Roboto Mono | 30px | 500 | line-height 1.2, letter-spacing −0.03em |
| Card title (h2) | Roboto Mono | 18px (settings panel 16px) | 500 | line-height 1.3, letter-spacing −0.02em |
| KPI number | Roboto Slab | 28px | 500 | letter-spacing −0.01em, tabular figures |
| Body text | Inter | 14px | 400 | line-height 1.45 |
| Subtitle / card description | Inter | 13px | 400 | `--muted`, line-height 1.4 |
| Metric tab | Inter | 13px | 400, open = 700 | |
| Country chip | Inter | 13px | 400 | |
| Topic page tab, segmented button, footer | Inter | 12px | 400, picked = 600/700 | |
| Small label ("COUNTRIES", "VIEW MODE") | Roboto Mono | 11px | 400 | UPPERCASE, letter-spacing 0.05em, `--muted` |
| Chart axis ticks | Roboto Mono | 12px | 400 | `--muted` |
| Line-end country names | Inter | 12px | 600 | `--text` |

Rules: numbers that sit in columns or change use `font-variant-numeric:
tabular-nums`. Negative numbers use a real minus sign (−), not a hyphen.
Headings are sentence case ("GDP per person", not "GDP Per Person").

## 5. Spacing and sizes

There is no strict 4/8 grid; these are the values in use.

| Thing | Value |
| --- | --- |
| Whole app max width | 1600px, centred (no max on ultrawide) |
| Sidebar width | 260px (no collapsed mode since Dec 2026) |
| Settings column on chart pages | 272px |
| Page padding (content) | 0 48px 48px 40px; 24px at ≤1100px |
| Title block | 34px above the title, 18px under it before the rule |
| Gap between page sections | 22px |
| Card padding | 22px 26px |
| Gap between cards on chart pages | 18px |
| Chart paper padding | 14px 16px 10px 10px |
| KPI tiles | 4 in a row, 24px apart (2 in a row under 980px, 1 under 300px) |
| Sidebar padding | 26px 24px 24px, 22px between blocks |
| Button / control height | 30–34px (segmented 30px, view-mode 32px, search 34px, chips 34px) |
| Main chart height | `clamp(320px, 52vh, 560px)`; other charts at least 320px |

## 6. Lines, corners and depth

- **Corners:** `--radius: 0` for everything: cards, buttons, chips, switches,
  menus, tooltips. Only the colour dots (swatches) next to names are round.
- **Hairlines:** 1px `--rule` between things (under the title, between sidebar
  groups, round the chart paper, above the page footer).
- **Frames:** 1px `--border` round cards, chips, inputs; 1px `--outline` (dark)
  round buttons and segmented controls.
- **Selected marks:** 2px `--fill` (green): the bar left of the open topic, the
  underline under the open tab.
- **Sidebar footer:** 1px **dotted** `--muted` rule.
- **Shadows:** none, except the one popover shadow on menus and floating tips.

## 7. Components

**Sidebar.** A plain column of words on the page paper with a 1px rule on its
right. At the top the **STATISTICUS
wordmark** (Erik's logo, Dec 2026) as wide as the column: the letters and most of
the dotted bar in `--text`, the bar's end in copper `--brand-copper` #A66A35, the
same in light and dark. Only the logo uses the copper; the page's accent stays
green. The **pyramid** is the browser tab icon: ink #111111 on paper #F4F1EA on a
light computer, the reverse on a dark one. The top level is a few
**categories** (Economy, Population and, last, Niche; Erik, Dec 2026) and one
standalone page, the **Singularity index** (a glyph and name sized like a
category, no chevron or Overview), split by 1px
rules. A category row is one button: its **glyph (18px, `--muted`, darkens to `--text` in the
category you're in)**, its name (15px, 500) and a **chevron** on the right (16px,
points right when closed, turns down when open, 200ms). Clicking the row only
folds the category's list open or shut (one click, one job: NN/g, "Don't use
split buttons for navigation"). Economy and Population start open, and a closed
one is remembered in the browser; **Niche** starts shut at every visit. A shut
category opens when you go to one of its pages. Only
Niche's list starts with **Overview** (its start page, in `--muted` until it's
open); Economy and Population list their pages straight away. The list folds out (240ms) on a 1px `--rule`
line that starts under the middle of the glyph; a page is just its name (14px).
The open page is **bold with a 2px green bar** (on the line for a page, left of
the glyph for a start page). Going to another category opens it and folds the
others. Hover nudges a name 3px right. At the bottom: "VIEW MODE" with a two-box
Light / Dark switch, then the sources line and "© 2026" over a dotted rule.

**Category start page** (`js/overview.js`, `css/overview.css`). An intro line,
then a grid of cards (`auto-fill, minmax(320px, 1fr)`, 18px gap; 360px on
ultrawide), one per page in the category. A card: 1px `--border` frame on `--panel`, square corners; glyph
+ page name (Roboto Mono 16px) + an arrow that nudges 3px right on hover, while
the frame turns `--text`; the page's line in `--muted` 13px; a small SVG chart
(112px tall, thin 1.75px lines in the series colours, grey rules with Roboto
Mono 10px numbers on the left, first and last year under it, a dot on each
line's newest number); a legend with each line's newest number in bold; the
caption (what it shows + source, 11px `--muted`) and, for pages with tabs, the
tabs as underlined links over a 1px rule. The whole card is the link.

**Page header.** Roboto Mono title, a grey one-line subtitle, then a 1px rule.
A topic with several pages has **tabs** under the title: words in 12px grey,
the open one bold ink with a 2px green underline, sitting on a 1px rule.

**Download button.** A 36×36px square in the top right of a chart page, 1px
`--outline`, `--raised` background, download icon. If a page has several charts
it opens a small square menu ("Download which chart?"). Either way it then opens
the download editor (section 9).

**Full screen graph** (`js/graph-view.js`, `css/graph-view.css`; Erik, Dec 2026).
One standard view for every Chart.js graph, so a new graph gets it by itself.
A 32px square button with two arrows (1px `--border`, `--text` on hover) sits in
the card's top right corner. It opens the graph on `--panel` over the whole
screen, always laid out the same way:
- Top: title and subtitle left; tools right, in this order: **Move / Zoom box /
  Measure** (segmented), **− / 100% / +** (the middle one shows it all again),
  the **gear**, download, Exit. Every tool is 34px high with a 1px `--outline`.
- Middle: the graph on `--plot` with a 1px `--rule` frame. Under graphs over time
  a 52px strip shows the whole period, with an `--accent` window (9% fill) you
  drag or stretch; the rest is washed out.
- The gear opens a 292px panel on the right. Its groups always come in the same
  order, and one that makes no sense for the graph is left out: Lines (or Bars,
  Groups), Years, Values (as they are / start = 100 / change in %), Line shape and
  thickness (or bar thickness, dot size), Text size, Scrolling zooms, Show.
- Bottom: the source left, a one-line reminder of the controls right (12px `--muted`).
Scrolling zooms at the pointer, dragging moves, double-click zooms in, and 0
shows it all. Names at the line ends get a round dot in the line's colour. The graph
on the page never changes. The maps, the bell curves and the 3D landscape are not
Chart.js graphs and don't have this view.

**Cards.** `--panel` paper, 1px `--border` frame, square, no shadow.

**Chart paper.** Inside a card the chart sits on `--plot` with a 1px `--rule`
frame.

**Metric tabs** (e.g. GDP / GDP per person). Words on a 1px baseline, 13px grey;
the open one bold ink with a 2px green underline.

**Segmented control** (Smooth / Straight, Thin / Normal / Bold, chart types,
Light / Dark). Joined boxes in a 1px dark `--outline`, divided by the same line.
Unpicked: `--raised` background, grey 12px text. **Picked: page paper (`--bg`)
with bold ink.** Rows of many options scroll sideways instead of wrapping.

**Switch** (on/off). Square 32×18px track, square 14px knob. Off = `--tick-off`
track; on = green `--fill` track with `--on-fill` knob.

**Country chips.** Square, 1px `--border`, page paper behind, 13px name, a round
colour dot in the country's series colour, the latest value in grey, a square ×
to remove. Next to them an "Add a country" search box (1px `--border`).

**KPI tiles** (headline numbers under the chart). No box: a 1px `--border` rule
on top, a small grey capital label, the number in Roboto Slab 28px, and a change
line under it: **green with an up arrow when it rose, red with a down arrow when
it fell**, grey "since 2015"-style note after it. Percent metrics change in
"pts", everything else in "%".

**Buttons.** Square, 1px `--outline`, `--raised` fill. The "Download" text button
in the settings panel is 11px capitals.

**Tooltips and floating boxes.** `--surface` (or `--bg`) background, 1px
`--border`, the popover shadow, square.

**Map with a drawer** (Housing). The map sits in a card with square buttons
(32px, top right: zoom in, zoom out, everything, north up). Every home is the same size of block:
colour carries the meaning, size carries none. Hovering a house shows the popover box; clicking it
slides a 420px drawer in over the right of the map: a bar with the address in
small grey capitals and a square close button, then the photo, a badge, Roboto
Mono address, the price in Roboto Slab, a grid of facts split by hairlines, and
money rows (name left, kroner right, 1px `--rule` between, totals bold). Two more
square icon buttons (36px) sit top left on the map: a magnifier (find a municipality or
postcode) and sliders (your household). Each opens a 348px box on the map under it, one at a
time, never higher than the map; Esc or × closes it. The household box is the settings card
with square inputs (34px, 1px `--border`) and a − n + stepper, and stays open while the homes
change colour. The map has the page's whole width and most of the window's height (Erik,
28 Dec 2026: no columns next to it). On Who can buy the household is still a card on the right.
A page that covers more than one place (Housing: all 98 Danish municipalities)
has an "Area" switch at the very top, above the intro and the numbers; it
switches every tab at once and is remembered in the browser. A few places are a
segmented switch; many are a select grouped by region, each with its count.
A map with many places has no name tags (they clutter it when you zoom):
pointing at a place lights it up and shows its name in the tooltip.
On the Map tab the switch starts with "All areas", the start screen shown each
time Housing is opened: Denmark in blocks (see Block map), with the
municipalities as a list under the magnifier, ordered by the number
on show (most first, or least first). The card keeps its size when you go in and
out, and the page doesn't scroll by itself, so nothing but the map moves.
An area that is not a postcode gets a short tag instead of a number (Copenhagen
= "KBH"), and its words follow what is for sale there ("apartments", not
"houses"). A big area can be split further (Copenhagen and
Gentofte by postcode): a second "Postcode" switch under the Area switch, each box
the postcode in the number font with its name and count in small muted text
under it, "All" first. Inside an area the land around it stays, pale; pointing at another
area brings its colours out and shows its name, clicking it goes there, so you
can switch without going back to "All areas" (official postcode outlines,
clipped to the city).
A bar chart of many homes can be re-sorted with a "Sort by" segmented switch
(Income needed / Size); sorted by size, the bars become the floor areas
(y axis in m²) from the smallest to the biggest, still green for the ones you
could buy and red for the rest, and the income line is left out.
Where a group splits into quartiles, it is drawn as a box plot laid flat: a
64px strip (1px `--text` border, `--raised` fill) cut into four equal quarters,
each with its name in small caps and its range; dashed 2px cuts in `--c2` (Q1,
Q3) and `--c3` (median) run past the strip to big Q1 / Q2 / Q3 labels with the
value, a muted detail line and a green "within reach" or red "1.4× their pay".
A person or household is a solid 2px `--text` line with a square name tag
above, and the part of the strip it reaches is tinted `--up` at 18%. A second
household (the one typed in the panel) is a 2px `--c5` line whose tag, with a
`--c5` border, sits on its own row above; when the two are the same household,
one tag says "= you".

**Experimental note** (Housing appreciation). A page whose numbers are an
experiment wears the "Experimental" badge (estimate colours) under every graph, on
a folded source line (`<details class="sg-source ha-source">`: the badge, "Sources",
and the links when opened). The fold "How it is calculated" opens with one bold
sentence saying it is an experiment. "How it is calculated", "Left out" and "Sources" follow folded
under a 1px rule, as plain text (headings in small grey capitals).
The bar chart and the picked family's chart (income and house gain, before
and after tax, one scale) sit **side by side** (two equal columns, 18px gap; the
page lifts the 1600px app limit so they have room). Under each sits the picked
family as a **budget** (Erik, Dec 2026): a `--panel` box with a 1px `--border`
frame; small grey capital title; lines of label (14px, grey 12px note under it)
and kroner (number font, right-aligned); minus lines in `--text-secondary`;
subtotals bold over a 1px rule; a 10px bar of kept (the series colour) vs tax
(the same at 25%); the headline share in a `--tint` box (36px number).
A "Show the full calculation" button (1px frame on `--bg`, 13px, an icon)
opens a native `<dialog>` (`--panel`, 1px frame, blurred backdrop, sticky
title bar): what goes in, a year-by-year table in the number font (12px,
sticky header, refinance rows on `--tint`) and the totals added up again with
a green ✓ where they match the page (red ≠ if not).
Clicking a bar moves a dashed `--muted` line just right of it, with the picked
family's years written at its top, and fades every bar after it to 35%.

**A new part of a page** (Housing appreciation part 2, `css/housing-afford.css`).
When a long page moves on to another question: 88px of air, then a band of
`--raised` paper from the sidebar to the edge under a 4px `--text` line, with a
green capital label ("Part 2 · The big cities"), a 32px heading and one or two
sentences. "How it is calculated" is folded (`<details>`) at the end of each part.

**Need against have** (the same part, `js/housing-afford.js`). Two 3px lines,
`--down` for what you need and `--up` for what you have, the space between them
at 16% of the one on top. At the right end: the two numbers (24px number font)
and a `--c2` arrow with the gap between them. Notes sit on the lines in the colour of what
they say, with a rim of paper. Several places at once: one series colour each, solid = need, dashed = have.
The picker is a row of square buttons with the line's colour in a 10px box.

**3D landscape** (Housing appreciation, `js/housing-surface.js`). For numbers
with two directions (year bought × years owned) and a height. The graph comes
first (Erik, Jan 2027): on this page the top holds only the page's name (no
subtitle, no rule line), the card starts right under it, and the canvas is the
window's height minus 150px, so the first screen is the graph down to the first
row of settings. Its heading is only for screen readers and the downloaded
picture. ALL settings of the page sit in one panel under the graph and also
steer the charts below. On the graph itself: "Show guide" (left), zoom, full
screen and the calculator (right).
The numbered story is folded at first; open, it is a discreet 248px box over
the top left corner: arrows and step numbers in one row, 14px title, 13px text,
`--panel` at 72% with a 5px blur (95% under the mouse), with a Hide button. The colour scale
sits in the bottom left corner. Flat views start to the right of the open guide,
or stand above the colour scale when it is folded.
"Full screen" (or F) keeps only the graph and the settings under it; there the wheel zooms. `--up` (green)
above zero, `--down` (red) below, 42% colour near zero and full at the far end,
with a hard edge and a 1.4px `--text` break-even line where the value is 0
(Erik, Dec 2026: it must be obvious where you win and lose); the ridges are 3px
`--c3` lines with a name tag saying what caused them; `--panel` hairlines, one per year;
walls and floor in `--border`, the zero line in `--muted`. What a step points
at is a 2.4px `--text` line, faint where a hill hides it, with a square name tag.
A calculator icon ends the tools (top right corner) and opens a 292px box on
`--panel` under it (the guide folds away meanwhile): a short form with grey
typical numbers as placeholders, then the answer: one big `--up` / `--down`
number, a small yours / typical table and two text links. The reader's own line
is 4px `--c2` with a `--panel` halo, the typical one 2.4px `--text`, the gap
between them filled with `--c2` at 30%, always drawn on top of the hill.
Drag turns, Shift-drag moves, pinch or + / − zooms, plain scrolling still
scrolls the page. Always offer the flat views too (from two sides and from
above), because exact values are hard to read in 3D.

**A map page with the map first** (Housing; Erik, 1 Jan 2027: "make the graph the
3D model … the main thing … so you get more space to play with"). The family's tabs
stand to the right of the page's name, on one line (`.topbar:has([data-family="housing"])`
in `css/housing.css`); the subtitle goes under them, and not at all on the map page.
Then the map, full width and as high as the window allows (`--map-height`), so the
bar under it still shows: title, subtitle and colour key left, buttons right
(`.hs-map-foot`). Everything else (area, postcodes, big numbers, source) comes below.

**Block map** (Housing, `js/housing-blocks.js`; Erik, Dec 2026, after a video by
@zxckjp on X). Denmark as small 3D blocks, 2.5 × 2.5 km each, floating over
paper that turns grey towards the bottom (`--hb-paper` to `--hb-floor`), with one
soft shadow down to the right. This is the one place with shadows and with many
colours: each number has its own seven steps (`--hb-<number>`, least to most;
flipped in dark mode; a number with a turning point, such as the extra income
needed, goes from green over pale to red, pale at zero), and the top of a block is exactly the colour in the key.
Height follows the same number. It starts with the asking price per m². The
five numbers stand on one big round table, like slides in a carousel projector
(Erik, 30 Dec 2026 and 1 Jan 2027; `js/housing-table.js`, colours `--pj-*`): a
dark tray with notches along the edge and a lens in the middle that shines in the
colour of the number on show. Each map lies on its own slide with its name on the
front. Close by, the slide in front is as wide as the picture, so there is only
paper; scroll out and its edges come in from the sides, the table appears, and at
the end all five are in the picture, each turned to face you. Pick another number
(a slide, the arrows or **All five maps** bottom right, or the names above the map)
and the camera swings back and home while the table turns the shortest way. The blocks leave
on that side as long thin streaks, squeeze together over a light between the two
slides, take their new colour there and fan out as the next map: `beam` in `MOVES`,
1.7 s, one soft movement without a stop (Erik, 1 Jan 2027: faster and smoother). A slide that is waiting for its blocks shows a flat grey print. Zoomed out,
drag turns the table. On Greenland and the Faroe Islands there is no table, only
the streaks. The six random moves from before (swirl, ripple, rain, flip, spring,
burst) are still in the code but not in use. The key is bottom left.
From Denmark to a single house is ONE movement (Erik, 28 Dec 2026: "one fluid
transition ... no hard transitions"). There is one set of blocks. Each time the
camera is about twice as close they split in four, from 2.5 km down to about
1.2 m, growing out of the ones they replace in about 0.3 s, so they stay about
as small on the screen (a few px) the whole way; scrolling out they grow
together again. From 625 m a thin line in `--hb-paper` runs between
municipalities. From about 30 km top to bottom the numbers turn into land:
heights sink and colours change from the spot you zoom at outwards. How far
follows only from the distance, never from a clock, so it stops when you stop
and runs back when you scroll out. The camera leans over from 30° to 42° over
the same stretch. Scrolling never starts a flight, moves the middle or stops
at a border; the municipality you are in is the one under the pointer. The
page around the map (title, list, numbers) follows 0.2 s after you stop, and
the map keeps its place on the screen while it does. Scrolling all the way out
ends with all of Denmark near the middle.
A click, the list and "All of Denmark" do fly: 0.6 to 3.2 s, out, across and in
along one smooth curve, through the same steps. A click on a neighbour close by
doesn't move the camera.
The land is quiet so the homes stand
out: `--hb-land-field`, `-park`, `-town`, `-wood` (a little higher, uneven),
`-lake` and `-road`; the neighbours are the same land mixed 55% with paper.
The neighbours' homes show too, up to half as strong from afar and in full
colour close by, so nothing disappears when you drag across a border. Streets,
houses and trees stay while you drag: the next piece of the map is made before
you reach its edge. Scrolling out drops the finest blocks at once and goes
straight to the size that fits the distance (Erik, 28 Dec 2026). Homes
are blocks in `--up` / `--down`, one each, side by side and never piled up. A
home is one solid block however close you are, without the thin lines the land
gets there (Erik, 29 Dec 2026: lines look like several apartments). The
squares are as small on the screen as Denmark's blocks (about 3.5 px, a home at
most twice that), so both maps have the same definition; scrolling in puts the
homes on a finer grid, closer to where they are (Erik, 28 Dec 2026). Town names
stand on paper at 80%: the five biggest, more as you come closer.
Closer in, first the main roads get thinner, then every street comes
(`--hb-land-street`), then the buildings (`--hb-land-house`, about as high as
they are), then house numbers.
The land follows the real hills (Erik, 28 Dec 2026: "a little bit of
texture"). Denmark is too flat to see them from afar, so they are drawn 8 times
as high as they are with a whole municipality in the picture, less and less
from about 5 km top to bottom, down to 1.3 times at a few houses. They grow out of the ground
together with the land and only there: the numbers' blocks stand on flat
paper. Slopes towards the light are a little lighter, the others darker, as on
a printed relief map; flat land keeps its exact colour and lakes stay plain.
Homes, names and streets stand on the hill, and the camera goes up and down
with the ground it looks at.
Street names lie along their street at 11px with a paper-coloured glow, main
streets first, the same name at least 260 px apart, never across a home. The
land gets flatter as you come closer, so it stays a thin slab on the screen.
Greenland and the Faroe Islands are an Easter egg (Erik, 28 Dec 2026): a few
pale specks in the top left corner, with no name, tip or line in the search.
Scroll in on them and they glide to the middle and open as the same block map,
down to the streets of Nuuk and Tórshavn, with ice in `--hb-land-ice`. Only up
there does the title say "You found Greenland". Never mention them elsewhere on
the page.
Movement, for this and any later 3D map: the camera glides towards a goal and
never jumps. The ground under the pointer stays under it while you drag and
zoom; a drag you let go of glides on; the view never re-centres by itself while
you move. Drag moves, the wheel zooms, right-drag or Shift-drag turns (0 to 62°
from above), and the same is on the keyboard. With "reduce motion" everything
changes at once.

**A second block map.** `Dash.housingBlocks.make({ stats, help, foot })` gives another page its own
block map and round table with its own numbers. Immigration location
(`js/housing-immigration.js`, Erik, Jan 2027) uses it. Its numbers borrow the colour
steps above (`ramp` on a number), so no new colours are needed. It has no close-up
(`nearest`): a click marks the municipality with its name and fades the others, and
its graphs come up in a panel to the right, so you can keep clicking around (Erik,
Jan 2027: it "shouldn't be a complete copy of the other block map"). In those graphs
moves from abroad are green, moves within Denmark blue, and moving out is the same
colour at 45%.

**Population pyramid** (Demographics, `js/demographics.js`; Erik, Dec 2026, after
a picture he sent). One bar per year of age, men left in `--dm-men` (blue), women
right in `--dm-women` (orange), with a thin gap between the bars and "Men" and
"Women" in their colours above. A 1.6px `--text` stepped line is another year's
pyramid, with the year written beside it. People to be added (the immigrants
needed) sit at the outer end of the bars in `--dm-new` (yellow), and up to the
line when they fill a gap. In other charts on the page the same yellow is
"needed" and grey is what really happened; the periods you are not looking at
are at 42%.

**Denmark map** (Denmark maps, `js/denmark-maps.js`). One template, over 200 maps.
Left: a card with the title (one line), one subtitle and a square map: Denmark
in UTM zone 32, Bornholm in a hairline box top right, a 50 km scale bar bottom
left, zoom buttons top left. Right: one panel, always in this order: Key, the
headline number with one finding, Most (and Lowest) by municipality as five
hairline bars, Your municipality (outlined on every map), Source. Four kinds of
drawing only: dots, lines, squares of 300 × 300 m in five steps, and the 98
municipalities in five steps. Above: the date, Day before / Today / Day after
and Surprise me. Below: strips of small maps, and the All maps tab with a theme
filter and search. A new map is only new data; if an idea needs its own layout,
it doesn't belong here.

**Focus.** 2px `--accent` outline, 2px offset, on every interactive element.

## 8. Charts

All charts use Chart.js 4 and read their colours from the tokens above, so they
switch with light/dark automatically.

**Lines**
- 2px by default (Thin 1.5px, Bold 3px), round caps and joins.
- Smooth "monotone" curves (never overshoot the real data); Straight is an option.
- No dots on the points (optional setting); on hover a 5px dot with a 2px
  `--surface` ring.
- Dashed series: `[6, 4]` dash, 75% of the line width.
- Background (context) lines: 1px, the colour at 35% opacity, no name.
- When one line is highlighted, the others fade to 16% opacity and it gets 1px thicker.
- "Grey before" a year: that part of each line is `--muted` at 50%.

**Axes and grid**
- Horizontal grid lines only, in `--rule`. No vertical grid lines.
- X axis: a 1px `--border` baseline, at most 8 year labels.
- Y axis: no axis line, at most 6 labels, formatted short ("$410B", "2.1", "12%").
- Tick labels: Roboto Mono 12px, `--muted`.
- Charts should not be flatter than about 2:1 (width:height).

**Names instead of a legend**
- No legend box. Each country's name is written at the right end of its line
  (Inter 600 12px, ink), nudged at least 15px apart, shortened with "…" if needed.

**Tooltip**
- `--surface` background, 1px `--border`, 10px padding, square.
- Title = the year; one row per country, sorted highest first:
  "Denmark: 1.52 (2023)".
- A thin 1px vertical crosshair in `--muted` at 50% follows the pointer.

**Extras**
- Reference line (e.g. "Replacement level 2.1"): dashed `[4, 4]` in `--muted`
  with a 12px grey label.
- Drag to measure: the picked years get an 8% `--accent` shade; the box shows each
  country's change in green/red.
- Every change animates for 420ms ("easeOutQuart"); the chart is updated, not
  redrawn, so lines morph into their new shape.

## 9. Downloaded chart picture and the download editor

The download button opens the **download editor**: a live preview on the left, a
settings panel on the right. Nothing done in
the editor changes the chart on the page. The picture is laid out like a chart
you would post online:

```
            Bold title                      Inter 700, 30
          Grey subtitle                     Inter 400, 13.4, --muted
     ● Key  ● Key  (only if needed)         Inter 500, 14
  ┌──────────────────────────────────┐
  │            the chart             │      fills the space left over
  └──────────────────────────────────┘
      Chart by @Statisticus_eng             Inter 400, 15.1, ink
      Source: World Bank (NY.GDP.PCAP.CD)   Inter 400, 13.5, ink
      Note: anything worth knowing          Inter 400, 13.5, ink
```

Sizes are layout units on a page whose short side is 720 units; the file is
scaled up from that, so text keeps the same share of the picture at any size.
At 1920 × 1080 that is a 45px title, 20px subtitle, 21px key, 23px "Chart by"
and 20px source and note lines (line pitch about 29px). **(Erik's blueprint,
2026-12-07: the "Minutes of work to buy each item" picture.)**

- **Default:** 16:9, Full HD (1920 × 1080), PNG, centred, page colours.
- **Shapes:** 16:9, 4:3, 1:1, 4:5, 3:4, 9:16 and 1.91:1. The layout is rebuilt
  for each shape, never cropped or stretched: text wraps to the new width, the
  key gets more rows, and the chart is redrawn into the box that is left. On tall
  shapes the chart is at most about as tall as it is wide, with the spare room
  shared above and below it.
- **Sizes:** short side 720, 1080 (Full HD), 1440 (2K) or 2160 (4K) pixels.
- **Formats:** PNG (can be see-through), JPEG and WebP (with a quality slider).
- Margin round the edge = 5.5% of the short side. The footer is pinned to the
  bottom.
- When text leaves the chart too little room (under half the height, 40% on tall
  shapes), all text shrinks step by step to as little as 70% of its size.
- Every text block can be clicked, dragged (snaps to the centre line), edited,
  made bigger or smaller, removed or put back. Extra text boxes can be added.
- Colours: presets (Page, White, Paper, Dark, Black) or own picks for background,
  title/footer text, chart text and gridlines. Each line's colour and name can
  be changed; a renamed line is renamed in the key and at its line end too.
- Chart text size (70 to 200%), line thickness (50 to 300%), gridlines on/off,
  names at the line ends on/off.
- Undo, redo and Reset to the original; Copy puts the picture on the clipboard.
- The style settings (shape, size, format, colours, sizes) are remembered in the
  browser for the next download; text changes are not.
- The creator line is **always** "Chart by @Statisticus_eng" (it can be moved
  or hidden in the editor, but is on by default). **(Erik)**
- Sentences that only make sense on screen ("Hover…", "Click…", "Press Play…")
  are dropped from the subtitle.
- The file holds the picture only: no text chunks, no date, no link to the site.
  **(Erik)**
- File name: `statisticus-<title-in-lowercase-with-dashes>.png` (can be
  changed in the editor).

## 10. Motion

| What | How |
| --- | --- |
| Data changes (lines, bars, numbers, rows) | 420ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`; numbers count up/down; rows slide to their new place (FLIP); new rows fade in over 200ms |
| Changing topic or tab: the **"flow"** transition | Old page slides 14% sideways, stretches 6% and blurs 18px while fading (260ms, ease-in `cubic-bezier(0.55, 0, 1, 0.45)`); new page comes in from the other side and sharpens (450ms ease-out, 40ms delay). **Forward (down the sidebar / right along the tabs) flows left; back flows right.** Clipped to the content area so it never smears over the sidebar. |
| Light ↔ dark | Whole page cross-fades, 240ms |
| Selected bar / underline / picked box | Slides from the old item to the new one (CSS anchor positioning, newer browsers) |
| Hover | 150ms colour change; sidebar topic nudges 3px right |
| Less motion (`prefers-reduced-motion`) | No sliding: topics cross-fade through a 4px blur (200ms out, 300ms in); data changes jump straight to the end |

## 11. Layout and screen sizes

**Desktop.** Sidebar on the left, content on the right. A chart page has:
the country card on top, then the chart with the settings column (272px) on its
right, and the four KPI tiles **under** the chart.

**≤1100px.** Page padding drops to 24px.

**Phones are not supported (Erik, 2026-12-12).** The site is desktop only:
there is no phone layout, and new pages need no phone version and no phone
testing. The page is never narrower than 1024px (a smaller window scrolls
sideways), and a phone shows the desktop page zoomed out (`<meta
name="viewport" content="width=1280">`). Don't add `max-width` media queries
for small screens.

**Ultrawide (21:9),** when `(min-width: 2000px) and (min-aspect-ratio: 2/1)`:
the sidebar sits on the left screen edge, the content grows but stays at most
about twice as wide as the chart is tall. Chart pages become three columns:
countries over KPIs (320px) | chart | settings (272px). The chart height is
`clamp(440px, 100dvh − 410px, 1000px)`. The map and its "Biggest falls" list sit
side by side.

## 12. Do / don't

Rules marked **(Erik)** are ones Erik asked for directly; the rest follow from
the design.

**Do**
- Use only tokens in component styles; keep hex codes in one theme file. **(Erik)**
- Rises green (`--up`), falls red (`--down`), everywhere: KPIs, tooltips, map tips,
  measuring box. **(Erik)**
- Offer Light and Dark only. **(Erik)**
- Put headline numbers (KPI tiles) under the chart (beside it only on
  ultrawide). **(Erik)**
- Put "Chart by @Statisticus_eng" and the source on every exported chart. **(Erik)**
- Leave out countries with fewer people than Luxembourg (except Iceland,
  Greenland and Suriname); on maps they show as "No data". **(Erik)**
- Keep each country on the same colour while it is on screen.
- Keep corners square and lines thin.

**Don't**
- No data tables, chip legends or ranking boxes under charts. **(Erik)**
- No "Auto" theme option and no palette picker. **(Erik)**
- No raw hex colours in component CSS. **(Erik)**
- No flat, stretched charts (keep about 2:1 or taller). **(Erik)**
- No icons next to page names in the sidebar; only the categories have glyphs. **(Erik, Dec 2026)**
- No icon-only collapsed sidebar, and no category name that is both a link and a fold button. Page names say what the page shows, not the source (e.g. "US wages and benefits", not "BLS"). **(Erik, Dec 2026, after NN/g's sidebar research)**
- No rounded corners and no drop shadows on cards.
- No second accent colour: green is the only "selected" colour.
- No phone layout and no small-screen `max-width` breakpoints: the site is desktop only. **(Erik, Dec 2026)**

**One exception:** the Spain slide show has its own style in
`css/spain-cartesian.css`. It pairs Playfair Display headlines with warm paper,
petrol and terracotta from the Madrid cover. Chapter links stay visible under
each slide. The square corners and green-up / red-down rules still apply.

## 13. Accessibility

- Visible 2px focus ring in `--accent` on everything you can click or tab to.
- A "Skip to content" link first on the page.
- Hover effects only on devices that can hover.
- All motion respects `prefers-reduced-motion`.
- In Windows high-contrast mode, cards and segmented controls get system borders.
- Green and red changes always come with an arrow and a sign, not colour alone.

## 14. Starter kit for another project

Copy this into a new site to start in the same style.

```css
/* Juice tokens (Statisticus design language) */
:root, [data-mode="light"] {
  color-scheme: light;
  --bg:#F7F7F6; --panel:#FBFBFA; --surface:#FBFBFA; --plot:#FCFCFB;
  --raised:#EEEEEC; --rule:#E9E9E7; --border:#D8D8D5; --tint:#EDF3F0;
  --text:#222222; --muted:#6F6F6F; --fill:#143628; --on-fill:#FFFFFF; --accent:#2D6A4F;
  --up:#2D7A4F; --down:#A8333A; --tick-off:#CFCFCF;
  --outline: color-mix(in srgb, var(--text) 85%, transparent);
  --c1:#2D6A4F; --c2:#B8741F; --c3:#3C5E95; --c4:#B04A4A; --c5:#6E4E96;
  --c6:#3E8C8A; --c7:#C25A2C; --c8:#6B6B6B;
}
[data-mode="dark"] {
  color-scheme: dark;
  --bg:#141514; --panel:#1B1D1B; --surface:#171917; --plot:#171917;
  --raised:#232623; --rule:#252925; --border:#2E332E; --tint:#1F2D25;
  --text:#ECEEEC; --muted:#9AA19A; --fill:#52B788; --on-fill:#0E1A13; --accent:#74C69D;
  --up:#6FCF97; --down:#F2959A; --tick-off:#3A403A;
  --outline:#8A948A;
  --c1:#52B788; --c2:#E0A14A; --c3:#7FA3E0; --c4:#EE7F7A; --c5:#B497E0;
  --c6:#5FB8B5; --c7:#E2794B; --c8:#9AA09A;
}
:root {
  --radius:0;
  --font-body:'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --font-heading:'Roboto Mono', ui-monospace, Menlo, Consolas, monospace;
  --font-number:'Roboto Slab', Georgia, serif;
  --ease-out:cubic-bezier(0.23, 1, 0.32, 1);
}
body { background:var(--bg); color:var(--text); font:400 14px/1.45 var(--font-body); }
h1, h2 { font-family:var(--font-heading); font-weight:500; }
h1 { font-size:30px; letter-spacing:-0.03em; }
h2 { font-size:18px; letter-spacing:-0.02em; }
.label { font:400 11px var(--font-heading); letter-spacing:.05em; text-transform:uppercase; color:var(--muted); }
.number { font:500 28px var(--font-number); font-variant-numeric:tabular-nums; }
.card { background:var(--panel); border:1px solid var(--border); padding:22px 26px; }
.is-up { color:var(--up); } .is-down { color:var(--down); }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
```

Chart.js defaults to match:

```js
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
Chart.defaults.font.family = css('--font-body');
Chart.defaults.plugins.legend.display = false;   // write names at line ends instead
// per chart:
// datasets: borderWidth 2, borderCapStyle/JoinStyle "round", pointRadius 0,
//           pointHoverRadius 5, cubicInterpolationMode "monotone"
// x: grid.display false, border.color --border, ticks Roboto Mono 12px --muted, maxTicksLimit 8
// y: grid.color --rule, border.display false, ticks Roboto Mono 12px --muted, maxTicksLimit 6
// tooltip: backgroundColor --surface, border 1px --border, padding 10, text --text
// animation: { duration: 420, easing: "easeOutQuart" }
```

For a matplotlib or other static chart: page colour `#F7F7F6`, horizontal grid
only in `#E9E9E7`, tick labels in Roboto Mono grey `#6F6F6F`, 2px lines in the
series colours, names at the line ends, a bold centred title, grey subtitle, and
the centred footer "Chart by @Statisticus_eng / Source: … / Note: …".
