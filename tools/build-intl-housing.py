"""
build-intl-housing.py — makes js/data/intl-housing.js for the
"International Housing (midlertidig)" page from the extracts in
tools/data/intl-housing/.

Run from the repository root:  python3 tools/build-intl-housing.py

The extracts were fetched in December 2026 (see SOURCES.md in the same
folder for where each number comes from). Numbers typed below were read
from official releases that only exist as text or PDF.
"""
import csv
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "data", "intl-housing")
OUT = os.path.join(HERE, "..", "js", "data", "intl-housing.js")
YEARS = list(range(1990, 2027))


def load(name):
    with open(os.path.join(D, name), encoding="utf-8") as f:
        return json.load(f)


def dst(name):
    with open(os.path.join(D, name), encoding="utf-8-sig") as f:
        return list(csv.reader(f, delimiter=";"))[1:]


wb = load("wb.json")
UN = wb["SM.POP.NETM"]
POP = wb["SP.POP.TOTL"]


def series(values):
    """{year: value} -> list over YEARS (None where missing)."""
    return [values.get(str(y), values.get(y)) for y in YEARS]


def flags(spec):
    """{year: flag} -> list over YEARS."""
    return [spec.get(y) for y in YEARS]


countries = []

# ---------------------------------------------------------------- Spain
es = load("es_compl.json")
es_homes = {int(k): v for k, v in es["compl"].items()}
# Jan-Jun/Jul 2026 vs the same months of 2025, Banco de España table 23.8
# (Ministry of Transport, certificados fin de obra, number of dwellings).
es_ytd26, es_ytd25, es_2025 = 60072, 52755, 88254
es_homes[2026] = es_ytd26 + (es_2025 - es_ytd25)
ine = {2016: 87422, 2017: 163272, 2018: 334158, 2019: 454232, 2020: 219357,
       2021: 191094, 2022: 727005, 2023: 642296, 2024: 626268, 2025: 612770}
es_mig = {y: UN["ESP"][str(y)] for y in range(1990, 2016)}
es_mig.update(ine)
# INE ECP: population grew 205,183 in Jan-Jun 2026 against 229,057 in Jan-Jun 2025.
es_mig[2026] = round(ine[2025] * 205183 / 229057)
countries.append({
    "code": "ESP", "name": "Spain",
    "homes": series(es_homes),
    "homesFlag": flags({**{y: "read" for y in range(1992, 2026) if y not in es["exact"]}, 2026: "est"}),
    "migration": series(es_mig),
    "migFlag": flags({**{y: "un" for y in range(1990, 2016)}, 2026: "est"}),
})

# ---------------------------------------------------------------- Canada
ca = load("ca.json")
ca_homes = {int(k): v for k, v in ca["compl_10k"].items()}
ca_homes[2026] = ca["compl2026"]["jannov"] + ca["compl2026"]["dec_2025"]
ca_mig = {int(k): v for k, v in ca["net"].items() if int(k) >= 1990}
ca_mig[2026] = ca["net2026"]["q1q3"] + ca["net2026"]["q4_2025"]
countries.append({
    "code": "CAN", "name": "Canada",
    "homes": series(ca_homes),
    "homesFlag": flags({2026: "est"}),
    "migration": series(ca_mig),
    "migFlag": flags({2026: "est"}),
})

# ---------------------------------------------------------------- United Kingdom
uk = load("uk_mig.json")
uk_mig = {y: UN["GBR"][str(y)] for y in range(1990, 2012)}
uk_mig.update({int(k): v for k, v in uk["ye_dec"].items()})
uk_mig[2026] = uk["ye_jun_2026"]
countries.append({
    "code": "GBR", "name": "United Kingdom",
    "homes": [None for _ in YEARS],  # not added yet (ONS publishes it only as a spreadsheet)
    "homesFlag": [None for _ in YEARS],
    "migration": series(uk_mig),
    "migFlag": flags({**{y: "un" for y in range(1990, 2012)}, 2026: "june"}),
})

# ---------------------------------------------------------------- Denmark
dk_homes = {int(r[2]): int(r[3]) for r in dst("dk_compl.csv") if int(r[2]) >= 1990}
monthly = {}
for r in dst("dk_compl_m.csv"):
    monthly[r[2]] = monthly.get(r[2], 0) + int(r[3])
jan_sep_26 = sum(v for k, v in monthly.items() if k.startswith("2026"))
oct_dec_25 = sum(v for k, v in monthly.items() if k.startswith("2025") and int(k[5:]) >= 10)
dk_homes[2026] = jan_sep_26 + oct_dec_25
imm = {int(r[0]): int(r[1]) for r in dst("dk_imm.csv")}
emi = {int(r[0]): int(r[1]) for r in dst("dk_emi.csv")}
dk_mig = {y: imm[y] - emi[y] for y in imm if y >= 1990}
iq = {r[0]: int(r[1]) for r in dst("dk_imm_q.csv")}
eq = {r[0]: int(r[1]) for r in dst("dk_emi_q.csv")}
dk_mig[2026] = sum(iq["2026" + q] - eq["2026" + q] for q in ("Q1", "Q2", "Q3")) + (iq["2025Q4"] - eq["2025Q4"])
countries.append({
    "code": "DNK", "name": "Denmark",
    "homes": series(dk_homes),
    "homesFlag": flags({2026: "est"}),
    "migration": series(dk_mig),
    "migFlag": flags({2026: "est"}),
})

# ---------------------------------------------------------------- United States
us = load("us_compl.json")
us_homes = {int(k): round(v * 1000) for k, v in us["y"].items() if int(k) >= 1990}
us_homes[2026] = round((us["2026_jan_nov"] + us["2025_dec"]) * 1000)
# Census Bureau, net international migration, years from 1 July to 30 June.
v2020 = {2011: 795295, 2012: 858736, 2013: 849728, 2014: 945635, 2015: 1060115,
         2016: 1065017, 2017: 948392, 2018: 719871, 2019: 568639, 2020: 477029}
v2025 = {2021: 376026, 2022: 1672112, 2023: 2264137, 2024: 2734468, 2025: 1262202}
us_mig = {y: UN["USA"][str(y)] for y in range(1990, 2011)}
us_mig.update(v2020)
us_mig.update(v2025)
us_mig[2026] = 321000  # Census Bureau projection for July 2025 to June 2026
countries.append({
    "code": "USA", "name": "United States",
    "homes": series(us_homes),
    "homesFlag": flags({2026: "est"}),
    "migration": series(us_mig),
    "migFlag": flags({**{y: "un" for y in range(1990, 2011)}, 2026: "proj"}),
})

# ---------------------------------------------------------------- Sweden
se = load("se.json")
se_homes = {int(k): v for k, v in se["compl"].items()}
se_homes[2026] = se["compl2026"]["q1q3"] + se["compl2026"]["q4_2025"]
se_mig = {int(k): v for k, v in se["net"].items()}
se_mig[2026] = se["net2026"]["janoct"] + se["net2026"]["novdec_2025"]
countries.append({
    "code": "SWE", "name": "Sweden",
    "homes": series(se_homes),
    "homesFlag": flags({2026: "est"}),
    "migration": series(se_mig),
    "migFlag": flags({2026: "est"}),
})

# Population (World Bank), for "per 1,000 residents"; 2026 = 2025.
for c in countries:
    p = dict(POP[c["code"]])
    p["2026"] = p["2025"]
    c["population"] = series(p)

# ---------- Real house prices, quarterly from 2000 ----------
#
# Same method as the chart Erik shared (house prices ÷ the price of private
# consumption). Nordic countries and Spain: Eurostat, which starts in 2005;
# the years before follow the OECD's real house price index, joined so both
# agree on average over Eurostat's first four quarters. Canada, the US and the
# UK: the OECD index all the way (Eurostat has no complete series for them).
hp = load("house_prices.json")
QUARTERS = [f"{y}-Q{q}" for y in range(2000, 2027) for q in range(1, 5) if (y, q) <= (2026, 2)]


def eurostat_real(geo):
    if geo in hp["eurostat_real_tipsho30"]:
        return hp["eurostat_real_tipsho30"][geo]
    h, d = hp["eurostat_hpi"][geo], hp["eurostat_deflator_P31_S14_S15_NSA"][geo]
    return {q: h[q] / d[q] for q in h if q in d}


def joined(new, old):
    """`new` where it exists, before that `old` scaled to its level."""
    first = [q for q in QUARTERS if q in new][:4]
    k = sum(new[q] for q in first) / sum(old[q] for q in first)
    return {q: new[q] if q in new else old[q] * k if q in old and q < first[0] else None for q in QUARTERS}


price_countries = []
for code, name, geo in [
    ("ISL", "Iceland", "IS"), ("DNK", "Denmark", "DK"), ("NOR", "Norway", "NO"), ("SWE", "Sweden", "SE"), ("FIN", "Finland", "FI"),
    ("ESP", "Spain", "ES"), ("GBR", "United Kingdom", None), ("USA", "United States", None), ("CAN", "Canada", None),
]:
    old = dict(hp["oecd_real"][code])
    if code == "ISL":  # the OECD starts in Q2 2000: the first quarter's change is the BIS's
        bis = hp["bis_real_iceland"]
        old["2000-Q1"] = old["2000-Q2"] * bis["2000-Q1"] / bis["2000-Q2"]
    vals = joined(eurostat_real(geo), old) if geo else old
    b = vals["2015-Q1"]
    row = [round(vals[q] / b * 100, 2) for q in QUARTERS]
    price_countries.append({"code": code, "name": name, "values": row})
    print("real house prices", code, "2000 Q1:", row[0], "2015 Q1:", row[60], "2026 Q2:", row[-1], "since 2000:", round(row[-1] / row[0] * 100, 1))

out = {"years": YEARS, "countries": countries, "prices": {"quarters": [q.replace("-", " ") for q in QUARTERS], "countries": price_countries}}
body = json.dumps(out, separators=(",", ":"))
with open(OUT, "w", encoding="utf-8") as f:
    f.write(
        "/*\n"
        " * intl-housing.js — numbers for the \"International Housing (midlertidig)\" page\n"
        " * (js/intl-housing.js): homes completed and net migration per year, 1990\n"
        " * to 2026, for Spain, Canada, the UK, Denmark, the US and Sweden; and\n"
        " * real house prices per quarter from 2000 in nine countries (prices).\n"
        " * Made by tools/build-intl-housing.py; sources in\n"
        " * tools/data/intl-housing/SOURCES.md. Do not edit by hand.\n"
        " *   homesFlag / migFlag per year: \"read\" read from a chart (Spain),\n"
        " *   \"est\" 2026 estimate, \"proj\" official projection, \"june\" year to June,\n"
        " *   \"un\" UN estimate (where the national series doesn't go back).\n"
        " */\n"
        "window.Dash = window.Dash || {};\n"
        "Dash.INTL_HOUSING_DATA = " + body + ";\n"
    )
for c in countries:
    print(c["code"], "homes 2007/2025/2026:", c["homes"][17], c["homes"][35], c["homes"][36], "| mig 2025/2026:", c["migration"][35], c["migration"][36])
