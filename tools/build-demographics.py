#!/usr/bin/env python3
"""build-demographics.py: makes js/data/demographics.js.

For 51 countries: how many immigrants would keep the population pyramid of
2015 or 2019 the same, for every five-year period up to 2050 (Erik, Dec 2026).

    python3 tools/build-demographics.py            writes js/data/demographics.js
    python3 tools/build-demographics.py --check    also compares the sum with the UN's own
                                                   "zero migration" projection

Input (tools/data/demographics, see SOURCES.md there): the UN's World
Population Prospects 2024 by single year of age and sex, and Eurostat's
immigrants by age.

The sum, one year at a time from the starting pyramid:
  1. everyone gets a year older; some die (the UN's death rates by age and sex)
  2. births = women at each age x the UN's birth rate at that age that year
  3. nobody moves in or out
  4. every fifth year the immigrants needed for the goal are added. They then
     grow older, die and have children at the same rates as everyone else.

Three goals:
  pyramid  every age under 65 (men and women apart) has at least as many people
           as in the starting year. More people than then at some age is not
           set off against a gap at another. Nobody is needed at 65 and over.
  work     as many people aged 20 to 64 as in the starting year
  ratio    as many people aged 20 to 64 for each person of 65 and over
For the last two the immigrants get the ages Eurostat's immigrants had.

What the page gets: the starting pyramids, the share of each age that is alive
five years later, and the children born in each period. js/demographics.js
repeats step 4 from those, so the pyramids and the headline numbers agree.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "tools" / "data" / "demographics"
STARTS = {2015: 7, 2019: 6}  # starting year -> number of five-year periods
GOALS = ["pyramid", "work", "ratio"]
SENIOR, WORK = 65, 20


# ---------- Reading ----------

def b36(s):
    return np.array([int(x, 36) if x else 0 for x in s.split(",")], float)


people, fertility, totals, zero, deaths = {}, {}, {}, {}, {}
for line in open(DATA / "un-wpp-2024-people.txt"):
    kind, code, rest = line.rstrip("\n").split(" ", 2)
    parts = rest.split(";")
    if kind == "P":  # people on 1 January, 2015 to 2023: men|women, ages 0 to 100+
        people[code] = {2015 + i: np.array([b36(a) for a in p.split("|")]) for i, p in enumerate(parts)}
        continue
    rows = dict(p.split(":") for p in parts)
    if kind == "Z":  # the UN's zero-migration projection, 1 July
        zero[code] = {int(y): np.array([b36(a) for a in v.split("|")]) for y, v in rows.items()}
    else:  # F: births per 1,000 women aged 10-14 ... 50-54; I: totals (see SOURCES.md)
        into = fertility if kind == "F" else totals
        into[code] = {int(y): np.array([float(x) for x in v.split(",")]) for y, v in rows.items()}
for line in open(DATA / "un-wpp-2024-death-rates.txt"):  # deaths per million people a year
    key, rest = line.rstrip("\n").split(" ")
    deaths.setdefault(key[:3], {})[int(key[3:])] = np.array([b36(a) for a in rest.split("|")]) / 1e6

ages = np.loadtxt(DATA / "eurostat-immigrants-by-age.csv", delimiter=",", skiprows=1)
profile = np.zeros((2, 101))
profile[:, :SENIOR] = ages[:SENIOR, 1:].T  # under 65 only
profile /= profile.sum()


# ---------- The sum ----------

def year_on(code, p, year):
    """People on 1 January -> people a year later, with nobody moving."""
    m = deaths[code][year]
    q = np.zeros_like(p)
    q[:, 1:] = p[:, :-1] * np.exp(-(m[:, :-1] + m[:, 1:]) / 2)
    q[:, 100] += p[:, 100] * np.exp(-m[:, 100])
    rate = np.zeros(101)
    for i, age in enumerate(range(10, 55, 5)):
        rate[age:age + 5] = fertility[code][year][i] / 1000
    births = ((p[1] + q[1]) / 2 * rate).sum()
    boys = totals[code][year][5] / (100 + totals[code][year][5])
    q[:, 0] = births * np.array([boys, 1 - boys]) * np.exp(-m[:, 0] * 0.9)
    return q


def five_years(code, p, year):
    for y in range(year, year + 5):
        p = year_on(code, p, y)
    return p


def alive_after_five(code, year):
    """Share of the people at each age who are alive five years later (100+ last)."""
    out = np.zeros((2, 101))
    for age in range(101):
        p = np.zeros((2, 101))
        p[:, age] = 1.0
        for y in range(year, year + 5):
            m = deaths[code][y]
            q = np.zeros_like(p)
            q[:, 1:] = p[:, :-1] * np.exp(-(m[:, :-1] + m[:, 1:]) / 2)
            q[:, 100] += p[:, 100] * np.exp(-m[:, 100])
            p = q
        out[:, age] = p.sum(axis=1)
    return out


def needed(goal, start, now):
    """The immigrants (by sex and age) who make `now` meet the goal."""
    if goal == "pyramid":
        gap = np.maximum(0, start - now)
        gap[:, SENIOR:] = 0
        return gap
    work = lambda p: p[:, WORK:SENIOR].sum()
    old = lambda p: p[:, SENIOR:].sum()
    if goal == "work":
        short = work(start) - work(now)
    else:
        short = work(start) / old(start) * old(now) - work(now)
    return max(0, short / work(profile)) * profile


# ---------- Writing ----------

ALPHABET = "".join(chr(c) for c in range(35, 127) if chr(c) not in "\\`")[:90]
TOP = 90 * 90 - 1


def pack(values, scale):
    """Numbers from 0 to scale as two characters each."""
    out = []
    for v in np.asarray(values).ravel():
        n = min(TOP, max(0, round(float(v) / scale * TOP)))
        out.append(ALPHABET[n // 90] + ALPHABET[n % 90])
    return "".join(out)


def build():
    countries, checks = {}, {}
    for code in people:
        entry = {"starts": {}}
        for start, periods in STARTS.items():
            first = people[code][start]
            survive = [alive_after_five(code, start + 5 * k) for k in range(periods)]
            children, sums = {}, {}
            for goal in GOALS:
                p, kids, list_ = first, [], []
                for k in range(periods):
                    end = five_years(code, p, start + 5 * k)
                    kids.append(end[:, :5])
                    add = needed(goal, first, end)
                    list_.append(add.sum() / 5)
                    p = end + add
                children[goal] = kids
                sums[goal] = list_
            top = max(first.max(), max(np.max(k) for k in children.values()))
            entry["starts"][start] = {
                "top": math.ceil(top),
                "people": pack(first, math.ceil(top)),
                "alive": pack(survive, 1),
                "kids": {g: pack(children[g], math.ceil(top)) for g in GOALS},
                # The UN's net migration a year: counted or estimated to 2023, then its forecast.
                "un": [round(1000 * np.mean([totals[code][y][3] for y in range(start + 5 * k, start + 5 * k + 5)])) for k in range(periods)],
            }
            checks[f"{code}{start}"] = {g: [round(x) for x in sums[g]] for g in GOALS}
        countries[code] = entry
    out = {"alphabet": ALPHABET, "goals": GOALS, "profile": [[round(float(x), 7) for x in row[:SENIOR]] for row in profile], "countries": countries}
    head = (
        "/*\n * data/demographics.js: population pyramids and five-year survival for the\n"
        " * Demographics pages (js/demographics.js). Made by tools/build-demographics.py\n"
        " * from the UN's World Population Prospects 2024; don't edit by hand.\n */\n"
        "window.Dash = window.Dash || {};\nDash.DEMOGRAPHICS = "
    )
    path = ROOT / "js" / "data" / "demographics.js"
    path.write_text(head + json.dumps(out, separators=(",", ":")) + ";\n")
    print(path.name, path.stat().st_size // 1024, "KB,", len(countries), "countries")
    return checks


def check_un():
    """Our sum with nobody moving, from 2023, against the UN's zero-migration one."""
    print("people in 2050, ours / the UN's (the UN lets people move in 2023, we don't)")
    for code in people:
        p = people[code][2023]
        for y in range(2023, 2051):
            q = year_on(code, p, y)
            mid, p = (p + q) / 2, q
        moved = totals[code][2023][3] / totals[code][2023][0]
        print(f"  {code} {mid.sum() / zero[code][2050].sum():.4f}  moved in 2023: {moved:+.4f}")


if __name__ == "__main__":
    sums = build()
    for a in sys.argv[1:]:
        if a == "--check":
            check_un()
        if a.startswith("--sums="):  # the immigrants a year, to test js/demographics.js against
            Path(a[7:]).write_text(json.dumps(sums))
