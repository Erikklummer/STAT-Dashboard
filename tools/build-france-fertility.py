"""Makes js/data/france-fertility.js from tools/data/france-fertility/ (see SOURCES.md there)."""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "data", "france-fertility")


def read(name):
    with open(os.path.join(RAW, name + ".csv"), encoding="utf-8") as f:
        return list(csv.DictReader(f))


def by_year(rows, col, digits=None):
    out = {}
    for r in rows:
        if r[col] and r["year"].isdigit():
            v = float(r[col])
            out[int(r["year"])] = round(v, digits) if digits is not None else v
    return out


def owid(name, country):
    return {int(r["year"]): float(r["value"]) for r in read("owid-" + name) if r["country"] == country}


def pick(d, a, b):
    return {y: v for y, v in d.items() if a <= y <= b}


def pairs(d):
    return [[y, d[y]] for y in sorted(d)]


wfr, wde, wuk = read("wikipedia-france"), read("wikipedia-germany"), read("wikipedia-uk")
insee = read("insee-france")

# Children per woman, joined from the best source for each stretch of years.
bib = {}
for r in read("bib-germany-tfr"):
    if "/" in r["year"]:
        bib[int(r["year"][:4]) + 4] = float(r["tfr"])  # 1871/80 drawn at 1875, and so on
    else:
        bib[int(r["year"])] = float(r["tfr"])
uk_old = {int(r["year"]): float(r["tfr"]) for r in read("wikipedia-uk-tfr-1552-1899") if int(r["year"]) >= 1800}
de_old = {int(r["year"]): float(r["tfr"]) for r in read("wikipedia-germany-tfr-1800s")}
de_old_1800s = {**pick(de_old, 1800, 1816), **pick(by_year(wde, "tfr", 2), 1817, 1870)}
tfr = {
    "fra": {**pick(by_year(wfr, "tfr", 2), 1800, 1900), **by_year(insee, "tfr", 2)},
    "deu": {**de_old_1800s, **bib, **pick(by_year(wde, "tfr", 2), 1946, 1955), 2024: 1.35, 2025: 1.32},
    "gbr": {
        **uk_old,
        **pick(by_year(wuk, "tfr", 2), 1900, 1937),
        **pick(owid("children-born-per-woman", "England and Wales"), 1938, 1949),
        **pick(owid("children-born-per-woman", "United Kingdom"), 1950, 1973),
        **pick(owid("period-total-fertility-rate", "United Kingdom"), 1974, 2022),
        **pick(by_year(wuk, "tfr", 2), 2023, 2024),
    },
    "ita": owid("children-born-per-woman", "Italy"),
    "esp": pick(owid("children-born-per-woman", "Spain"), 1946, 2023),
}

# Births per 1,000 people.
cbr_de = {int(r["year"]): round(int(r["births"]) / int(r["population"]) * 1000, 1) for r in wde if r["births"] and r["population"]}
cbr = {
    "fra": owid("long-run-birth-rate", "France"),
    "deu": pick(cbr_de, 1817, 2023),
    "gbr": {**pick(owid("long-run-birth-rate", "England and Wales"), 1841, 1921), **owid("long-run-birth-rate", "United Kingdom")},
}

births = {
    "fra": {**pick(by_year(wfr, "births", 0), 1880, 1900), **by_year(insee, "births", 0)},
    "deu": pick(by_year(wde, "births", 0), 1880, 2025),
    "gbr": pick(by_year(wuk, "births", 0), 1887, 2025),
}

men_fr = {int(r["born"]): int(r["men"]) for r in read("insee-men-by-age-1938")}
men_de = {int(r["born"]): int(r["men"]) for r in read("germany-census-1939-by-birth-year")}

# What if France had had Germany's births per 1,000 people when the men aged
# 20 to 39 on 1 January 1938 were born (1898 to 1917)?
pop_fr = by_year(wfr, "population")
real = sum(births["fra"][y] for y in range(1898, 1918))
if_german = sum(pop_fr[y] * int(r["births"]) / int(r["population"]) for r in wde for y in [int(r["year"])] if 1898 <= y <= 1917)
men_real = sum(men_fr[y] for y in range(1898, 1918))

# Population in millions, 1820-1940. Germany: its official series (borders at the
# time); Gapminder's 18 million for 1800 doesn't fit the 25 million counted in 1817.
with open(os.path.join(HERE, "..", "js", "data", "europe-population.js"), encoding="utf-8") as f:
    t = f.read()
owid_pop = json.loads(t[t.index('{"years"'):t.rindex("}") + 1])
uk_pop = dict(zip(owid_pop["years"], next(c for c in owid_pop["countries"] if c["code"] == "GBR")["values"]))
population = {
    "fra": {y: round(v / 1e6, 2) for y, v in pop_fr.items() if 1820 <= y <= 1940},
    "deu": {y: round(v / 1e6, 2) for y, v in by_year(wde, "population").items() if 1820 <= y <= 1940},
    "gbr": {y: round(v / 1e3, 2) for y, v in uk_pop.items() if 1820 <= y <= 1940},
}

ints = lambda d: {y: int(v) for y, v in d.items()}
data = {
    "tfr": {k: pairs(v) for k, v in tfr.items()},
    "birthRate": {k: pairs(v) for k, v in cbr.items()},
    "births": {k: pairs(ints(v)) for k, v in births.items()},
    "population": {k: pairs(v) for k, v in population.items()},
    "transition": [[r["country"], int(r["year"])] for r in read("transition-dates")],
    "men": {"from": 1890, "fra": [men_fr[y] for y in range(1890, 1926)], "deu": [men_de[y] for y in range(1890, 1926)]},
    # Men aged 20 to 39, thousands. "deu" in the borders of 1 January 1938.
    "men2039": {"fra1911": 5934, "deu1910": 8886, "fra1938": round(men_real / 1000), "deu1939": 11175, "reich1939": 12739,
                "whatIf": round(men_real / 1000 * if_german / real, -2), "moreBirths": round(if_german / real - 1, 3)},
    "completed": {k: pairs(pick(owid("cohort-fertility-rate", c), 1931, 1975)) for k, c in
                  {"fra": "France", "deu": "Germany", "gbr": "England and Wales", "ita": "Italy", "esp": "Spain"}.items()},
}

HEAD = """/*
 * france-fertility.js — the numbers of the "France's early fertility decline"
 * pages (js/france-fertility.js). Made by `python3 tools/build-france-fertility.py`;
 * don't edit by hand. Sources and checks: tools/data/france-fertility/SOURCES.md.
 *
 * tfr: children per woman; birthRate: births per 1,000 people; births: a year;
 * population: millions; transition: the year births within marriage had fallen 10%; men: men alive in
 * France (1 Jan 1938) and Germany (census of 17 May 1939) by birth year from
 * `from`; men2039: men aged 20 to 39, thousands; completed: children per woman
 * by the end of her childbearing years, by her birth year.
 */
window.Dash = window.Dash || {};
Dash.FRANCE_FERTILITY = """
out = os.path.join(HERE, "..", "js", "data", "france-fertility.js")
with open(out, "w", encoding="utf-8") as f:
    f.write(HEAD + json.dumps(data, separators=(",", ":")) + ";\n")
print(os.path.getsize(out), "bytes", data["men2039"])


def avg(k, a, b):
    v = [x for y, x in tfr[k].items() if a <= y <= b]
    return round(sum(v) / len(v), 2), len(v)


print("average 1950-2023", {k: avg(k, 1950, 2023) for k in tfr}, "1921-38", {k: avg(k, 1921, 1938) for k in ("fra", "deu", "gbr")})
top = [y for y in range(1946, 2024) if all(tfr["fra"][y] > tfr[k][y] for k in ("deu", "gbr", "ita", "esp") if y in tfr[k])]
print("France highest of the five", top)
print("completed 1970", {k: dict(v).get(1970) for k, v in data["completed"].items()}, {k: v[0][0] for k, v in data["completed"].items()})
print("Spain above France", [y for y in range(1946, 2024) if tfr["esp"][y] > tfr["fra"][y]])
print("UK above France", [y for y in range(1946, 2025) if tfr["gbr"][y] > tfr["fra"][y]])
print("Italy above France", [y for y in range(1950, 2024) if tfr["ita"][y] > tfr["fra"][y]])
