#!/usr/bin/env node
/*
 * build-bls.js — makes js/data/bls.js, the numbers of the "BLS" pages
 * (js/bls.js), from tools/data/bls/eci-article-charts.json.
 *
 * That JSON holds the numbers behind the 8 charts of the BLS Monthly Labor
 * Review article "50 years of the Employment Cost Index" (Kerry Farrell,
 * December 2026). They were read from the article's own interactive charts in
 * Erik's built-in browser on 2026-12-07 (the container can't reach bls.gov);
 * the values match the article's byte for byte (SHA-256 checked per series).
 *
 *   node tools/build-bls.js
 */
const fs = require("fs");
const path = require("path");

const src = JSON.parse(fs.readFileSync(path.join(__dirname, "data/bls/eci-article-charts.json"), "utf8"));
const MONTHS = { Mar: 0, Jun: 0.25, Sep: 0.5, Dec: 0.75 };

const charts = src.map((c) => {
  // "Dec 1975" -> 1975.75 (Mar = .00, Jun = .25, Sep = .50, Dec = .75)
  const labels = c.cats.split("|").map((s) => s.replace(/\s+/g, " ").trim());
  const x = labels.map((l) => {
    const [m, y] = l.split(" ");
    if (!(m in MONTHS)) throw new Error("Unknown month in " + l);
    return Number(y) + MONTHS[m];
  });
  return {
    chart: c.c,
    first: labels[0],
    x,
    series: c.s.map((s) => {
      const values = s.d.split(",").map((v) => (v === "" ? null : Number(v)));
      if (values.length !== labels.length) throw new Error("Chart " + c.c + " " + s.n + ": " + values.length + " values for " + labels.length + " dates");
      return { name: s.n, values };
    }),
  };
});

const out =
  "/*\n" +
  " * bls.js — the numbers of the BLS pages (js/bls.js): the 8 charts of the BLS\n" +
  " * Monthly Labor Review article \"50 years of the Employment Cost Index\"\n" +
  " * (Kerry Farrell, December 2026, https://doi.org/10.21916/mlr.2026.34).\n" +
  " * Made by `node tools/build-bls.js` from tools/data/bls/; don't edit by hand.\n" +
  " *\n" +
  " * charts[i].x: the quarter of each value as a year (Mar = .00, Jun = .25,\n" +
  " * Sep = .50, Dec = .75); series[].values: percent change (null = no number).\n" +
  " */\n" +
  "window.Dash = window.Dash || {};\n" +
  "Dash.BLS_DATA = " +
  JSON.stringify({ charts }) +
  ";\n";

fs.writeFileSync(path.join(__dirname, "../js/data/bls.js"), out);
console.log("Wrote js/data/bls.js: " + charts.map((c) => "chart " + c.chart + " " + c.x.length + " quarters x " + c.series.length).join(", "));
