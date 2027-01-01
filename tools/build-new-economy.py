"""
build-new-economy.py: makes js/data/new-economy.js for "The new economy" page.

Run from the repository root:
    python3 tools/build-new-economy.py           uses the stored files
    python3 tools/build-new-economy.py --fetch   first downloads the newest
                                                 numbers from FRED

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
    "graduates": ("CGBD2024", 1),       # %, bachelor's degree, aged 20 to 24
    "everyone": ("UNRATENSA", 1),       # %, not adjusted, like the graduates
    "hires": ("JTSHIR", 1),             # hires as % of all jobs
}

# The University of Michigan lets FRED show a month only when the next one is
# out, so its newest figure is typed in here. Used only until FRED has it.
NEWEST_SENTIMENT = {"2026-12": 56.4}


def fetch():
    os.makedirs(D, exist_ok=True)
    for sid, _ in SERIES.values():
        with urllib.request.urlopen("https://fred.stlouisfed.org/graph/fredgraph.csv?id=" + sid, timeout=60) as r:
            text = r.read().decode("utf-8")
        if not text.startswith("observation_date"):
            raise SystemExit("FRED did not send a table for " + sid)
        with open(os.path.join(D, sid + ".csv"), "w", encoding="utf-8") as f:
            f.write(text)


def load(sid):
    """{"2008-11": 55.3, ...}, all years, without the months that are missing."""
    with open(os.path.join(D, sid + ".csv"), encoding="utf-8") as f:
        return {d[:7]: float(v) for d, v in list(csv.reader(f))[1:] if v not in ("", ".")}


def months_before(month, n):
    y, m = map(int, month.split("-"))
    k = y * 12 + m - 1 - n
    return "%d-%02d" % (k // 12, k % 12 + 1)


def year_average(rows):
    """Average of the 12 months up to each month (at least 11 of them known)."""
    out = {}
    for month in rows:
        known = [rows[m] for m in (months_before(month, i) for i in range(12)) if m in rows]
        if len(known) >= 11:
            out[month] = sum(known) / len(known)
    return out


def main():
    if "--fetch" in sys.argv:
        fetch()
    full = {name: load(sid) for name, (sid, _) in SERIES.items()}
    for month, value in NEWEST_SENTIMENT.items():
        full["sentiment"].setdefault(month, value)
    full["graduates"] = year_average(full["graduates"])
    full["everyone"] = year_average(full["everyone"])

    gdp = full["gdp"]
    quarters = sorted(gdp)
    first, last = quarters[0], quarters[-1]
    years = len(quarters[1:]) / 4
    yearly = lambda a, b, n: ((gdp[b] / gdp[a]) ** (1 / n) - 1) * 100

    data = {
        "series": {
            name: [[m, round(rows[m], 2 if name in ("graduates", "everyone") else SERIES[name][1])] for m in sorted(rows) if m >= START]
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
