"""
build-new-economy.py: makes js/data/new-economy.js for the "Dichotomy" page
(called "The new economy" on its first day, 1 January 2027).

Run from the repository root:
    python3 tools/build-new-economy.py           uses the stored files
    python3 tools/build-new-economy.py --fetch   first downloads the newest
                                                 numbers (FRED, New York Fed)

The texts on the page are written from these numbers, so a refresh updates
them too. Sources and choices: tools/data/new-economy/SOURCES.md.
"""
import csv
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "data", "new-economy")
OUT = os.path.join(HERE, "..", "js", "data", "new-economy.js")
START = "2000-01"

# name on the page: (FRED series id, decimals)
SERIES = {
    "jobs": ("PAYEMS", 0),              # thousands of jobs
    "gdp": ("A939RX0Q048SBEA", 0),      # real GDP per person, 2017 dollars
    "unemployment": ("UNRATE", 1),      # %, seasonally adjusted
    "sentiment": ("UMCSENT", 1),        # index, 1966 Q1 = 100
    "hires": ("JTSHIR", 1),             # hires as % of all jobs
}

# Unemployment of new graduates (bachelor's degree or higher, aged 22 to 27, not
# studying) and of everyone aged 16 to 65: the table behind the New York Fed's
# page on recent college graduates.
NYFED_URL = "https://www.newyorkfed.org/medialibrary/research/interactives/data/college-labor-market/college-labor-unemployment-data.csv"
NYFED_FILE = "nyfed-unemployment.csv"
NYFED = {"graduates": "Recent graduates", "everyone": "All workers"}

# The University of Michigan lets FRED show a month only when the next one is
# out, so its newest figure is typed in here. Used only until FRED has it.
NEWEST_SENTIMENT = {"2026-12": 56.4}


def download(url, name, first_word):
    with urllib.request.urlopen(url, timeout=60) as r:
        text = r.read().decode("utf-8-sig").replace("\r\n", "\n")
    if not text.startswith(first_word):
        raise SystemExit("No table at " + url)
    with open(os.path.join(D, name), "w", encoding="utf-8") as f:
        f.write(text)


def fetch():
    os.makedirs(D, exist_ok=True)
    for sid, _ in SERIES.values():
        download("https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + sid, sid + ".csv", "observation_date")
    download(NYFED_URL, NYFED_FILE, "Date,")


def load(sid):
    """{"2008-11": 55.3, ...}, all years, without the months that are missing."""
    with open(os.path.join(D, sid + ".csv"), encoding="utf-8") as f:
        return {d[:7]: float(v) for d, v in list(csv.reader(f))[1:] if v not in ("", ".")}


def load_graduates(column):
    """The same for one column of the New York Fed's table."""
    with open(os.path.join(D, NYFED_FILE), encoding="utf-8-sig") as f:
        out = {}
        for row in csv.DictReader(f):
            month, _, year = row["Date"].split("/")
            out["%s-%02d" % (year, int(month))] = float(row[column])
        return out


def main():
    if "--fetch" in sys.argv:
        fetch()
    full = {name: load(sid) for name, (sid, _) in SERIES.items()}
    for month, value in NEWEST_SENTIMENT.items():
        full["sentiment"].setdefault(month, value)
    for name, column in NYFED.items():
        full[name] = load_graduates(column)

    gdp = full["gdp"]
    quarters = sorted(gdp)
    first, last = quarters[0], quarters[-1]
    years = len(quarters[1:]) / 4
    yearly = lambda a, b, n: ((gdp[b] / gdp[a]) ** (1 / n) - 1) * 100

    data = {
        "series": {
            name: [[m, round(rows[m], SERIES[name][1] if name in SERIES else 3)] for m in sorted(rows) if m >= START]
            for name, rows in full.items()
        },
        # Growth of real GDP per person, % a year.
        "gdpGrowth": {
            "sinceStart": round(yearly(first, last, years), 2),
            "startYear": int(first[:4]),
            "from2007to2019": round(yearly("2007-10", "2019-10", 12), 2),
        },
        # The lowest month of consumer sentiment since the survey began.
        "sentimentLow": min(([m, v] for m, v in full["sentiment"].items()), key=lambda r: r[1]),
        "sentimentStart": int(min(full["sentiment"])[:4]),
        # Typed in by hand from charts and reports, [year, value] (life.json, see SOURCES.md).
        "life": json.load(open(os.path.join(D, "life.json"), encoding="utf-8")),
        # US recessions since 2000 (NBER): peak month to trough month.
        "recessions": [["2001-03", "2001-11"], ["2007-12", "2009-06"], ["2020-02", "2020-04"]],
    }
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// Made by tools/build-new-economy.py. Don't edit by hand.\n")
        f.write("window.Dash = window.Dash || {};\nDash.NEW_ECONOMY = ")
        f.write(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
        f.write(";\n")
    for name, rows in data["series"].items():
        print(name, len(rows), rows[0], rows[-1])
    print(data["gdpGrowth"], data["sentimentLow"])


if __name__ == "__main__":
    main()
