/*
 * housing.js — the "Housing" pages: homes for sale in all 98 Danish
 * municipalities (a list at the top of each page; Gentofte and Copenhagen also
 * by postcode), and which of them a household could borrow for.
 *
 * Made from Erik's own house-price map ("Kan vi låne til huset?", December
 * 2026), redesigned in the dashboard's look. The pages are tabs of the
 * "Housing" sidebar entry (see Dash.TOPICS in js/config.js):
 *
 *   Map                every house for sale on a quiet street map, coloured by
 *                      whether the household passes the bank's tests (or by
 *                      price per m²). Click a house for the full calculation.
 *   Who can buy        the income each house needs, how few Danish families
 *                      earn that, and the same sum for the year 2000
 *   Housing Times Income  international city price-to-income maps (housing-times.js)
 *   Prices and market  price per m² in the postcode against nearby areas and
 *                      Denmark, the discount off the asking price, how fast
 *                      houses sell, and what the houses on the map are like
 *
 * The household (incomes, children, equity, loan) is typed in the panel on
 * the right and kept in this browser only (localStorage "stat-housing").
 * The sums are Erik's mortgage model (js/housing-model.js); the numbers are
 * in js/data/housing.js (everything the areas share) and one file per area
 * (js/data/housing-<code>.js). js/housing-load.js fetches them and this file
 * the first time they are needed. The street map is MapLibre (lib/maplibre-gl.js,
 * loaded the first time the map opens) with OpenFreeMap's free tiles, drawn
 * using the --basemap-* colours in css/themes.css.
 */
window.Dash = window.Dash || {};

(function () {
  const D = () => Dash.HOUSING_DATA;
  const M = () => Dash.housingModel;
  const A = () => AR().assumptions;
  const LIST = () => AR().listings.listings;
  // The numbers that are the same for every area (incomes by age, 2000).
  const AREA = () => D().area;
  const v = (x) => (x && typeof x === "object" && "value" in x ? x.value : x);

  const STORE = "stat-housing";

  /* ---------- The areas ---------- */

  // Each postcode the pages can show. compare: the BM010 lines drawn next to
  // the postcode on "Prices and market" ([key in the data, name, end label]).
  const AREA_INFO = {
    // Gentofte Municipality, houses, with its five postcodes as districts
    // (Erik, 13 December 2026; 2820 was the first area of all).
    gentofte: {
      code: "gentofte",
      tag: "GEN",
      short: "Gentofte",
      label: "Gentofte",
      town: "Gentofte",
      full: "Gentofte Municipality",
      unit: "municipality",
      dotR: 5,
      where: "North of Copenhagen, from Hellerup to Klampenborg",
      near: "north of Copenhagen",
      bearing: -14,
      regionKey: "Region Hovedstaden",
      region: "the Capital Region",
      regionShort: "Capital Region",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["Lyngby-Taarbæk", "Lyngby-Taarbæk", "Lyngby"],
        ["Gladsaxe", "Gladsaxe", "Gladsaxe"],
        ["Rudersdal", "Rudersdal", "Rudersdal"],
      ],
    },
    // The whole municipality (not Frederiksberg), and apartments, not houses.
    kbh: {
      code: "kbh",
      tag: "KBH",
      short: "Copenhagen",
      label: "Copenhagen",
      town: "Copenhagen",
      full: "Copenhagen Municipality",
      unit: "municipality",
      kind: "apartment",
      dotR: 4,
      where: "The city itself, without Frederiksberg",
      near: "without Frederiksberg",
      bearing: -10,
      regionKey: "Region Hovedstaden",
      region: "the Capital Region",
      regionShort: "Capital Region",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["Frederiksberg", "Frederiksberg", "Frederiksberg"],
        ["Gentofte", "Gentofte", "Gentofte"],
        ["Tårnby", "Tårnby", "Tårnby"],
      ],
    },
    // The two big cities in Jutland, apartments in the whole municipality,
    // compared with the other big cities.
    aarhus: {
      code: "aarhus",
      tag: "AAR",
      short: "Aarhus",
      label: "Aarhus",
      town: "Aarhus",
      full: "Aarhus Municipality",
      unit: "municipality",
      kind: "apartment",
      dotR: 5,
      where: "Denmark's second city, in East Jutland",
      near: "in East Jutland",
      bearing: 12,
      regionKey: "Region Midtjylland",
      region: "the Central Denmark Region",
      regionShort: "Central Denmark",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["København", "Copenhagen", "Copenhagen"],
        ["Odense", "Odense", "Odense"],
        ["Aalborg", "Aalborg", "Aalborg"],
      ],
    },
    aalborg: {
      code: "aalborg",
      tag: "AAL",
      short: "Aalborg",
      label: "Aalborg",
      town: "Aalborg",
      full: "Aalborg Municipality",
      unit: "municipality",
      kind: "apartment",
      dotR: 5,
      where: "On the Limfjord, in North Jutland",
      near: "in North Jutland",
      bearing: -12,
      regionKey: "Region Nordjylland",
      region: "the North Denmark Region",
      regionShort: "North Denmark",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["København", "Copenhagen", "Copenhagen"],
        ["Aarhus", "Aarhus", "Aarhus"],
        ["Odense", "Odense", "Odense"],
      ],
    },
    // Erik, 18 December 2026: Frederiksberg (apartments, like Copenhagen
    // around it), Rødovre (houses, like Herlev) and Odense (apartments, like
    // the other big cities), each the whole municipality.
    frederiksberg: {
      code: "frederiksberg",
      tag: "FRB",
      short: "Frederiksberg",
      label: "Frederiksberg",
      town: "Frederiksberg",
      full: "Frederiksberg Municipality",
      unit: "municipality",
      kind: "apartment",
      dotR: 5,
      where: "The city inside the city, ringed by Copenhagen",
      near: "inside Copenhagen",
      bearing: 12,
      regionKey: "Region Hovedstaden",
      region: "the Capital Region",
      regionShort: "Capital Region",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["København", "Copenhagen", "Copenhagen"],
        ["Gentofte", "Gentofte", "Gentofte"],
        ["Gladsaxe", "Gladsaxe", "Gladsaxe"],
      ],
    },
    rodovre: {
      code: "rodovre",
      tag: "RØD",
      short: "Rødovre",
      label: "Rødovre",
      town: "Rødovre",
      full: "Rødovre Municipality",
      unit: "municipality",
      dotR: 6,
      where: "West of Copenhagen, along Roskildevej",
      near: "west of Copenhagen",
      bearing: -12,
      regionKey: "Region Hovedstaden",
      region: "the Capital Region",
      regionShort: "Capital Region",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["Hvidovre", "Hvidovre", "Hvidovre"],
        ["Herlev", "Herlev", "Herlev"],
        ["Glostrup", "Glostrup", "Glostrup"],
      ],
    },
    odense: {
      code: "odense",
      tag: "ODE",
      short: "Odense",
      label: "Odense",
      town: "Odense",
      full: "Odense Municipality",
      unit: "municipality",
      kind: "apartment",
      dotR: 5,
      where: "Denmark's third city, on Funen",
      near: "on Funen",
      bearing: 12,
      regionKey: "Region Syddanmark",
      region: "the Region of Southern Denmark",
      regionShort: "Southern Denmark",
      priceTable: "BM010",
      tables: "BM020/BM030",
      compare: [
        ["København", "Copenhagen", "Copenhagen"],
        ["Aarhus", "Aarhus", "Aarhus"],
        ["Aalborg", "Aalborg", "Aalborg"],
      ],
    },
  };
  // The other 91 municipalities, all villas and terraced houses, which brought
  // the map to all 98 (Erik, 25 December 2026). One row each: code, tag,
  // name, region, dot size, where, near, and the neighbours its prices are
  // compared with ([Finans Danmark name, name, line label]).
  const REGIONS = {
    H: ["Region Hovedstaden", "the Capital Region", "Capital Region"],
    S: ["Region Sjælland", "Region Zealand", "Region Zealand"],
    D: ["Region Syddanmark", "the Region of Southern Denmark", "Southern Denmark"],
    M: ["Region Midtjylland", "the Central Denmark Region", "Central Denmark"],
    N: ["Region Nordjylland", "the North Denmark Region", "North Denmark"],
  };
  [
    ["gladsaxe", "GLA", "Gladsaxe", "H", 6, "North-west of Copenhagen, around Bagsværd and Søborg", "north-west of Copenhagen", [["Gentofte","Gentofte","Gentofte"],["Lyngby-Taarbæk","Lyngby-Taarbæk","Lyngby"],["Herlev","Herlev","Herlev"]]],
    ["lyngby", "LYN", "Lyngby-Taarbæk", "H", 6, "North of Copenhagen, around Lyngby and Virum", "north of Copenhagen", [["Gentofte","Gentofte","Gentofte"],["Rudersdal","Rudersdal","Rudersdal"],["Gladsaxe","Gladsaxe","Gladsaxe"]]],
    ["rudersdal", "RUD", "Rudersdal", "H", 6, "North of Copenhagen, from Holte to Vedbæk", "north of Copenhagen", [["Hørsholm","Hørsholm","Hørsholm"],["Lyngby-Taarbæk","Lyngby-Taarbæk","Lyngby"],["Furesø","Furesø","Furesø"]]],
    ["hvidovre", "HVI", "Hvidovre", "H", 6, "South-west of Copenhagen, by Kalveboderne", "south-west of Copenhagen", [["Rødovre","Rødovre","Rødovre"],["Brøndby","Brøndby","Brøndby"],["København","Copenhagen","Copenhagen"]]],
    ["taarnby", "TÅR", "Tårnby", "H", 6, "Amager, by the airport", "on Amager", [["Dragør","Dragør","Dragør"],["København","Copenhagen","Copenhagen"],["Hvidovre","Hvidovre","Hvidovre"]]],
    ["ballerup", "BAL", "Ballerup", "H", 6, "West of Copenhagen, around Ballerup and Skovlunde", "west of Copenhagen", [["Herlev","Herlev","Herlev"],["Furesø","Furesø","Furesø"],["Glostrup","Glostrup","Glostrup"]]],
    ["glostrup", "GLO", "Glostrup", "H", 6, "West of Copenhagen, along the ring road", "west of Copenhagen", [["Albertslund","Albertslund","Albertslund"],["Brøndby","Brøndby","Brøndby"],["Rødovre","Rødovre","Rødovre"]]],
    ["brondby", "BRØ", "Brøndby", "H", 6, "South-west of Copenhagen, from Brøndby Strand inland", "south-west of Copenhagen", [["Hvidovre","Hvidovre","Hvidovre"],["Glostrup","Glostrup","Glostrup"],["Albertslund","Albertslund","Albertslund"]]],
    ["albertslund", "ALB", "Albertslund", "H", 6, "West of Copenhagen, a planned 1960s town", "west of Copenhagen", [["Glostrup","Glostrup","Glostrup"],["Høje-Taastrup","Høje-Taastrup","Taastrup"],["Ballerup","Ballerup","Ballerup"]]],
    ["hojetaastrup", "HTÅ", "Høje-Taastrup", "H", 6, "West of Copenhagen, around Taastrup", "west of Copenhagen", [["Albertslund","Albertslund","Albertslund"],["Roskilde","Roskilde","Roskilde"],["Ballerup","Ballerup","Ballerup"]]],
    ["furesoe", "FUR", "Furesø", "H", 6, "North-west of Copenhagen, around Farum and Værløse", "north-west of Copenhagen", [["Ballerup","Ballerup","Ballerup"],["Rudersdal","Rudersdal","Rudersdal"],["Lyngby-Taarbæk","Lyngby-Taarbæk","Lyngby"]]],
    ["horsholm", "HØR", "Hørsholm", "H", 6, "North Zealand, by the Øresund coast", "in North Zealand", [["Rudersdal","Rudersdal","Rudersdal"],["Helsingør","Helsingør","Helsingør"],["Hillerød","Hillerød","Hillerød"]]],
    ["dragor", "DRA", "Dragør", "H", 6, "The south-east tip of Amager", "on Amager", [["Tårnby","Tårnby","Tårnby"],["København","Copenhagen","Copenhagen"],["Gentofte","Gentofte","Gentofte"]]],
    ["helsingor", "HEL", "Helsingør", "H", 5, "North Zealand, across the water from Sweden", "in North Zealand", [["Hørsholm","Hørsholm","Hørsholm"],["Hillerød","Hillerød","Hillerød"],["Rudersdal","Rudersdal","Rudersdal"]]],
    ["hillerod", "HIL", "Hillerød", "H", 5, "North Zealand, around Frederiksborg Castle", "in North Zealand", [["Helsingør","Helsingør","Helsingør"],["Furesø","Furesø","Furesø"],["Hørsholm","Hørsholm","Hørsholm"]]],
    ["roskilde", "ROS", "Roskilde", "S", 5, "Zealand, at the end of Roskilde Fjord", "west of Copenhagen", [["Høje-Taastrup","Høje-Taastrup","Taastrup"],["Køge","Køge","Køge"],["Holbæk","Holbæk","Holbæk"]]],
    ["koge", "KØG", "Køge", "S", 5, "Zealand, on Køge Bay south of Copenhagen", "south of Copenhagen", [["Roskilde","Roskilde","Roskilde"],["Næstved","Næstved","Næstved"],["Høje-Taastrup","Høje-Taastrup","Taastrup"]]],
    ["holbaek", "HOL", "Holbæk", "S", 5, "West Zealand, on Holbæk Fjord", "in West Zealand", [["Roskilde","Roskilde","Roskilde"],["Slagelse","Slagelse","Slagelse"],["Køge","Køge","Køge"]]],
    ["slagelse", "SLA", "Slagelse", "S", 5, "West Zealand, from Korsør to Skælskør", "in West Zealand", [["Næstved","Næstved","Næstved"],["Holbæk","Holbæk","Holbæk"],["Odense","Odense","Odense"]]],
    ["naestved", "NÆS", "Næstved", "S", 5, "South Zealand, on the Suså river", "in South Zealand", [["Slagelse","Slagelse","Slagelse"],["Køge","Køge","Køge"],["Holbæk","Holbæk","Holbæk"]]],
    ["svendborg", "SVE", "Svendborg", "D", 5, "South Funen, with Tåsinge and Thurø", "on Funen", [["Odense","Odense","Odense"],["Fredericia","Fredericia","Fredericia"],["Sønderborg","Sønderborg","Sønderborg"]]],
    ["sonderborg", "SØN", "Sønderborg", "D", 5, "South Jutland, on Als by the German border", "in South Jutland", [["Svendborg","Svendborg","Svendborg"],["Kolding","Kolding","Kolding"],["Esbjerg","Esbjerg","Esbjerg"]]],
    ["esbjerg", "ESB", "Esbjerg", "D", 5, "West Jutland, Denmark's North Sea port", "in West Jutland", [["Kolding","Kolding","Kolding"],["Vejle","Vejle","Vejle"],["Herning","Herning","Herning"]]],
    ["fredericia", "FRC", "Fredericia", "D", 5, "East Jutland, by the Little Belt", "in East Jutland", [["Kolding","Kolding","Kolding"],["Vejle","Vejle","Vejle"],["Odense","Odense","Odense"]]],
    ["kolding", "KOL", "Kolding", "D", 5, "East Jutland, at the head of Kolding Fjord", "in East Jutland", [["Fredericia","Fredericia","Fredericia"],["Vejle","Vejle","Vejle"],["Esbjerg","Esbjerg","Esbjerg"]]],
    ["vejle", "VEJ", "Vejle", "D", 5, "East Jutland, at the head of Vejle Fjord", "in East Jutland", [["Horsens","Horsens","Horsens"],["Fredericia","Fredericia","Fredericia"],["Kolding","Kolding","Kolding"]]],
    ["horsens", "HOR", "Horsens", "M", 5, "East Jutland, south of Aarhus", "south of Aarhus", [["Vejle","Vejle","Vejle"],["Aarhus","Aarhus","Aarhus"],["Silkeborg","Silkeborg","Silkeborg"]]],
    ["silkeborg", "SIL", "Silkeborg", "M", 5, "Central Jutland, among the lakes", "west of Aarhus", [["Aarhus","Aarhus","Aarhus"],["Herning","Herning","Herning"],["Viborg","Viborg","Viborg"]]],
    ["herning", "HER", "Herning", "M", 5, "Central Jutland, the heath's big town", "in Central Jutland", [["Silkeborg","Silkeborg","Silkeborg"],["Viborg","Viborg","Viborg"],["Esbjerg","Esbjerg","Esbjerg"]]],
    ["randers", "RAN", "Randers", "M", 5, "East Jutland, on the Gudenå river", "north of Aarhus", [["Aarhus","Aarhus","Aarhus"],["Viborg","Viborg","Viborg"],["Aalborg","Aalborg","Aalborg"]]],
    ["viborg", "VIB", "Viborg", "M", 5, "Central Jutland, the old cathedral town", "in Central Jutland", [["Silkeborg","Silkeborg","Silkeborg"],["Randers","Randers","Randers"],["Herning","Herning","Herning"]]],
    // The other 60 (Erik, 25 December 2026: "all 98 municipalities"). Herlev and
    // Greve were the postcodes 2730 and 2670 before.
    ["herlev", "HRL", "Herlev", "H", 6, "North-west of Copenhagen, by Herlev Hospital", "north-west of Copenhagen", [["Gladsaxe", "Gladsaxe", "Gladsaxe"], ["Rødovre", "Rødovre", "Rødovre"], ["Ballerup", "Ballerup", "Ballerup"]]],
    ["ishoj", "ISH", "Ishøj", "H", 6, "South-west of Copenhagen, on Køge Bay", "south-west of Copenhagen", [["Vallensbæk", "Vallensbæk", "Vallensbæk"], ["Greve", "Greve", "Greve"], ["Høje-Taastrup", "Høje-Taastrup", "Taastrup"]]],
    ["vallensbaek", "VAL", "Vallensbæk", "H", 6, "South-west of Copenhagen, between Brøndby and Ishøj", "south-west of Copenhagen", [["Ishøj", "Ishøj", "Ishøj"], ["Brøndby", "Brøndby", "Brøndby"], ["Albertslund", "Albertslund", "Albertslund"]]],
    ["allerod", "ALL", "Allerød", "H", 5, "North Zealand, around Lillerød and Lynge", "in North Zealand", [["Hillerød", "Hillerød", "Hillerød"], ["Furesø", "Furesø", "Furesø"], ["Egedal", "Egedal", "Egedal"]]],
    ["egedal", "EGE", "Egedal", "H", 5, "North-west of Copenhagen, around Stenløse and Ølstykke", "north-west of Copenhagen", [["Ballerup", "Ballerup", "Ballerup"], ["Frederikssund", "Frederikssund", "Frederikssund"], ["Furesø", "Furesø", "Furesø"]]],
    ["fredensborg", "FRE", "Fredensborg", "H", 5, "North Zealand, from Lake Esrum to the Øresund coast", "in North Zealand", [["Hørsholm", "Hørsholm", "Hørsholm"], ["Helsingør", "Helsingør", "Helsingør"], ["Hillerød", "Hillerød", "Hillerød"]]],
    ["frederikssund", "FSU", "Frederikssund", "H", 5, "North Zealand, on Roskilde Fjord", "in North Zealand", [["Egedal", "Egedal", "Egedal"], ["Halsnæs", "Halsnæs", "Halsnæs"], ["Hillerød", "Hillerød", "Hillerød"]]],
    ["gribskov", "GRI", "Gribskov", "H", 5, "The north coast of Zealand, around Gilleleje and Helsinge", "in North Zealand", [["Halsnæs", "Halsnæs", "Halsnæs"], ["Helsingør", "Helsingør", "Helsingør"], ["Hillerød", "Hillerød", "Hillerød"]]],
    ["halsnaes", "HAL", "Halsnæs", "H", 5, "North Zealand, around Frederiksværk and Hundested", "in North Zealand", [["Gribskov", "Gribskov", "Gribskov"], ["Frederikssund", "Frederikssund", "Frederikssund"], ["Odsherred", "Odsherred", "Odsherred"]]],
    ["bornholm", "BOR", "Bornholm", "H", 5, "The island in the Baltic Sea, east of the rest of Denmark", "in the Baltic Sea", [["Lolland", "Lolland", "Lolland"], ["Langeland", "Langeland", "Langeland"], ["Svendborg", "Svendborg", "Svendborg"]]],
    ["greve", "GRE", "Greve", "S", 6, "South-west of Copenhagen, on Køge Bay", "on Køge Bay", [["Solrød", "Solrød", "Solrød"], ["Ishøj", "Ishøj", "Ishøj"], ["Roskilde", "Roskilde", "Roskilde"]]],
    ["solrod", "SOL", "Solrød", "S", 6, "South-west of Copenhagen, on Køge Bay", "on Køge Bay", [["Greve", "Greve", "Greve"], ["Køge", "Køge", "Køge"], ["Roskilde", "Roskilde", "Roskilde"]]],
    ["lejre", "LEJ", "Lejre", "S", 5, "Zealand, the countryside west of Roskilde", "west of Roskilde", [["Roskilde", "Roskilde", "Roskilde"], ["Holbæk", "Holbæk", "Holbæk"], ["Ringsted", "Ringsted", "Ringsted"]]],
    ["odsherred", "ODS", "Odsherred", "S", 5, "North-west Zealand, summer house country", "in North-west Zealand", [["Holbæk", "Holbæk", "Holbæk"], ["Kalundborg", "Kalundborg", "Kalundborg"], ["Halsnæs", "Halsnæs", "Halsnæs"]]],
    ["kalundborg", "KAL", "Kalundborg", "S", 5, "West Zealand, by the Great Belt", "in West Zealand", [["Holbæk", "Holbæk", "Holbæk"], ["Slagelse", "Slagelse", "Slagelse"], ["Odsherred", "Odsherred", "Odsherred"]]],
    ["ringsted", "RIN", "Ringsted", "S", 5, "The middle of Zealand", "in central Zealand", [["Sorø", "Sorø", "Sorø"], ["Køge", "Køge", "Køge"], ["Næstved", "Næstved", "Næstved"]]],
    ["soro", "SOR", "Sorø", "S", 5, "Central Zealand, around the old academy town", "in central Zealand", [["Ringsted", "Ringsted", "Ringsted"], ["Slagelse", "Slagelse", "Slagelse"], ["Næstved", "Næstved", "Næstved"]]],
    ["stevns", "STE", "Stevns", "S", 5, "East Zealand, by the white cliffs", "in East Zealand", [["Køge", "Køge", "Køge"], ["Faxe", "Faxe", "Faxe"], ["Næstved", "Næstved", "Næstved"]]],
    ["faxe", "FAX", "Faxe", "S", 5, "South-east Zealand, around Haslev and Faxe", "in South-east Zealand", [["Stevns", "Stevns", "Stevns"], ["Næstved", "Næstved", "Næstved"], ["Vordingborg", "Vordingborg", "Vordingborg"]]],
    ["vordingborg", "VOR", "Vordingborg", "S", 5, "South Zealand and the island of Møn", "in South Zealand", [["Næstved", "Næstved", "Næstved"], ["Guldborgsund", "Guldborgsund", "Guldborgsund"], ["Faxe", "Faxe", "Faxe"]]],
    ["guldborgsund", "GUL", "Guldborgsund", "S", 5, "The island of Falster and eastern Lolland", "on Falster", [["Lolland", "Lolland", "Lolland"], ["Vordingborg", "Vordingborg", "Vordingborg"], ["Næstved", "Næstved", "Næstved"]]],
    ["lolland", "LOL", "Lolland", "S", 5, "The west of the island of Lolland, around Nakskov and Maribo", "on Lolland", [["Guldborgsund", "Guldborgsund", "Guldborgsund"], ["Langeland", "Langeland", "Langeland"], ["Vordingborg", "Vordingborg", "Vordingborg"]]],
    ["middelfart", "MID", "Middelfart", "D", 5, "West Funen, by the Little Belt bridges", "on Funen", [["Fredericia", "Fredericia", "Fredericia"], ["Assens", "Assens", "Assens"], ["Nordfyns", "Nordfyns", "Nordfyns"]]],
    ["assens", "ASS", "Assens", "D", 5, "South-west Funen, by the Little Belt", "on Funen", [["Middelfart", "Middelfart", "Middelfart"], ["Faaborg-Midtfyn", "Faaborg-Midtfyn", "Faaborg"], ["Odense", "Odense", "Odense"]]],
    ["faaborgmidtfyn", "FMF", "Faaborg-Midtfyn", "D", 5, "South Funen, from Faaborg to Ringe", "on Funen", [["Svendborg", "Svendborg", "Svendborg"], ["Assens", "Assens", "Assens"], ["Odense", "Odense", "Odense"]]],
    ["kerteminde", "KER", "Kerteminde", "D", 5, "North-east Funen, around Kerteminde and Munkebo", "on Funen", [["Nyborg", "Nyborg", "Nyborg"], ["Odense", "Odense", "Odense"], ["Nordfyns", "Nordfyns", "Nordfyns"]]],
    ["nyborg", "NYB", "Nyborg", "D", 5, "East Funen, by the Great Belt bridge", "on Funen", [["Kerteminde", "Kerteminde", "Kerteminde"], ["Svendborg", "Svendborg", "Svendborg"], ["Odense", "Odense", "Odense"]]],
    ["nordfyns", "NFY", "Nordfyns", "D", 5, "The north coast of Funen, around Bogense and Otterup", "on Funen", [["Odense", "Odense", "Odense"], ["Middelfart", "Middelfart", "Middelfart"], ["Kerteminde", "Kerteminde", "Kerteminde"]]],
    ["langeland", "LAN", "Langeland", "D", 5, "The long island south-east of Funen", "south-east of Funen", [["Svendborg", "Svendborg", "Svendborg"], ["Ærø", "Ærø", "Ærø"], ["Lolland", "Lolland", "Lolland"]]],
    ["aero", "ÆRØ", "Ærø", "D", 5, "The island south of Funen", "south of Funen", [["Langeland", "Langeland", "Langeland"], ["Svendborg", "Svendborg", "Svendborg"], ["Faaborg-Midtfyn", "Faaborg-Midtfyn", "Faaborg"]]],
    ["haderslev", "HAD", "Haderslev", "D", 5, "South Jutland, on Haderslev Fjord", "in South Jutland", [["Kolding", "Kolding", "Kolding"], ["Aabenraa", "Aabenraa", "Aabenraa"], ["Vejen", "Vejen", "Vejen"]]],
    ["billund", "BIL", "Billund", "D", 5, "Central Jutland, the home of Lego", "in central Jutland", [["Vejle", "Vejle", "Vejle"], ["Varde", "Varde", "Varde"], ["Vejen", "Vejen", "Vejen"]]],
    ["tonder", "TØN", "Tønder", "D", 5, "South-west Jutland, by the German border", "in South Jutland", [["Aabenraa", "Aabenraa", "Aabenraa"], ["Haderslev", "Haderslev", "Haderslev"], ["Esbjerg", "Esbjerg", "Esbjerg"]]],
    ["fano", "FAN", "Fanø", "D", 6, "The Wadden Sea island off Esbjerg", "in the Wadden Sea", [["Esbjerg", "Esbjerg", "Esbjerg"], ["Varde", "Varde", "Varde"], ["Tønder", "Tønder", "Tønder"]]],
    ["varde", "VAR", "Varde", "D", 5, "West Jutland, from Varde to Blåvand", "in West Jutland", [["Esbjerg", "Esbjerg", "Esbjerg"], ["Billund", "Billund", "Billund"], ["Ringkøbing-Skjern", "Ringkøbing-Skjern", "Ringkøbing"]]],
    ["vejen", "VJN", "Vejen", "D", 5, "South Jutland, between Kolding and Esbjerg", "in South Jutland", [["Kolding", "Kolding", "Kolding"], ["Esbjerg", "Esbjerg", "Esbjerg"], ["Haderslev", "Haderslev", "Haderslev"]]],
    ["aabenraa", "AAB", "Aabenraa", "D", 5, "South Jutland, on Aabenraa Fjord", "in South Jutland", [["Haderslev", "Haderslev", "Haderslev"], ["Sønderborg", "Sønderborg", "Sønderborg"], ["Tønder", "Tønder", "Tønder"]]],
    ["hedensted", "HED", "Hedensted", "M", 5, "East Jutland, between Horsens and Vejle", "in East Jutland", [["Horsens", "Horsens", "Horsens"], ["Vejle", "Vejle", "Vejle"], ["Skanderborg", "Skanderborg", "Skanderborg"]]],
    ["skanderborg", "SKA", "Skanderborg", "M", 5, "East Jutland, among the lakes south-west of Aarhus", "south-west of Aarhus", [["Aarhus", "Aarhus", "Aarhus"], ["Silkeborg", "Silkeborg", "Silkeborg"], ["Horsens", "Horsens", "Horsens"]]],
    ["odder", "ODD", "Odder", "M", 5, "East Jutland, on the coast south of Aarhus", "south of Aarhus", [["Skanderborg", "Skanderborg", "Skanderborg"], ["Aarhus", "Aarhus", "Aarhus"], ["Horsens", "Horsens", "Horsens"]]],
    ["samso", "SAM", "Samsø", "M", 6, "The island in the Kattegat, between Jutland and Zealand", "in the Kattegat", [["Odder", "Odder", "Odder"], ["Kalundborg", "Kalundborg", "Kalundborg"], ["Syddjurs", "Syddjurs", "Syddjurs"]]],
    ["favrskov", "FAV", "Favrskov", "M", 5, "East Jutland, around Hadsten, Hinnerup and Hammel", "north-west of Aarhus", [["Aarhus", "Aarhus", "Aarhus"], ["Randers", "Randers", "Randers"], ["Silkeborg", "Silkeborg", "Silkeborg"]]],
    ["syddjurs", "SYD", "Syddjurs", "M", 5, "The south of the Djursland peninsula, around Ebeltoft", "on Djursland", [["Norddjurs", "Norddjurs", "Norddjurs"], ["Aarhus", "Aarhus", "Aarhus"], ["Randers", "Randers", "Randers"]]],
    ["norddjurs", "NOR", "Norddjurs", "M", 5, "The north of the Djursland peninsula, around Grenaa", "on Djursland", [["Syddjurs", "Syddjurs", "Syddjurs"], ["Randers", "Randers", "Randers"], ["Aarhus", "Aarhus", "Aarhus"]]],
    ["ikastbrande", "IKA", "Ikast-Brande", "M", 5, "Central Jutland, between Herning and Silkeborg", "in central Jutland", [["Herning", "Herning", "Herning"], ["Silkeborg", "Silkeborg", "Silkeborg"], ["Billund", "Billund", "Billund"]]],
    ["holstebro", "HOB", "Holstebro", "M", 5, "West Jutland, on the river Storå", "in West Jutland", [["Struer", "Struer", "Struer"], ["Herning", "Herning", "Herning"], ["Lemvig", "Lemvig", "Lemvig"]]],
    ["struer", "STR", "Struer", "M", 5, "North-west Jutland, on the Limfjord", "in North-west Jutland", [["Holstebro", "Holstebro", "Holstebro"], ["Lemvig", "Lemvig", "Lemvig"], ["Skive", "Skive", "Skive"]]],
    ["lemvig", "LEM", "Lemvig", "M", 5, "West Jutland, between the Limfjord and the North Sea", "in West Jutland", [["Struer", "Struer", "Struer"], ["Holstebro", "Holstebro", "Holstebro"], ["Ringkøbing-Skjern", "Ringkøbing-Skjern", "Ringkøbing"]]],
    ["ringkobingskjern", "RKS", "Ringkøbing-Skjern", "M", 5, "West Jutland, around Ringkøbing Fjord", "in West Jutland", [["Herning", "Herning", "Herning"], ["Varde", "Varde", "Varde"], ["Holstebro", "Holstebro", "Holstebro"]]],
    ["skive", "SKI", "Skive", "M", 5, "The Salling peninsula, on the Limfjord", "in Salling", [["Viborg", "Viborg", "Viborg"], ["Struer", "Struer", "Struer"], ["Morsø", "Morsø", "Morsø"]]],
    ["morso", "MOR", "Morsø", "N", 5, "The island of Mors in the Limfjord", "in the Limfjord", [["Thisted", "Thisted", "Thisted"], ["Skive", "Skive", "Skive"], ["Vesthimmerlands", "Vesthimmerlands", "Vesthimmerlands"]]],
    ["thisted", "THI", "Thisted", "N", 5, "Thy, between the North Sea and the Limfjord", "in North-west Jutland", [["Morsø", "Morsø", "Morsø"], ["Jammerbugt", "Jammerbugt", "Jammerbugt"], ["Struer", "Struer", "Struer"]]],
    ["vesthimmerlands", "VHI", "Vesthimmerlands", "N", 5, "Himmerland, around Aars and Løgstør", "in Himmerland", [["Rebild", "Rebild", "Rebild"], ["Mariagerfjord", "Mariagerfjord", "Mariagerfjord"], ["Aalborg", "Aalborg", "Aalborg"]]],
    ["rebild", "REB", "Rebild", "N", 5, "Himmerland, just south of Aalborg", "south of Aalborg", [["Aalborg", "Aalborg", "Aalborg"], ["Mariagerfjord", "Mariagerfjord", "Mariagerfjord"], ["Vesthimmerlands", "Vesthimmerlands", "Vesthimmerlands"]]],
    ["mariagerfjord", "MAR", "Mariagerfjord", "N", 5, "Himmerland, around Hobro and Hadsund", "in Himmerland", [["Randers", "Randers", "Randers"], ["Rebild", "Rebild", "Rebild"], ["Vesthimmerlands", "Vesthimmerlands", "Vesthimmerlands"]]],
    ["jammerbugt", "JAM", "Jammerbugt", "N", 5, "The coast north-west of Aalborg, around Aabybro", "north-west of Aalborg", [["Aalborg", "Aalborg", "Aalborg"], ["Brønderslev", "Brønderslev", "Brønderslev"], ["Hjørring", "Hjørring", "Hjørring"]]],
    ["bronderslev", "BRS", "Brønderslev", "N", 5, "Vendsyssel, north of Aalborg", "north of Aalborg", [["Aalborg", "Aalborg", "Aalborg"], ["Hjørring", "Hjørring", "Hjørring"], ["Frederikshavn", "Frederikshavn", "Frederikshavn"]]],
    ["hjorring", "HJØ", "Hjørring", "N", 5, "Vendsyssel, on the north-west coast", "in Vendsyssel", [["Frederikshavn", "Frederikshavn", "Frederikshavn"], ["Brønderslev", "Brønderslev", "Brønderslev"], ["Jammerbugt", "Jammerbugt", "Jammerbugt"]]],
    ["frederikshavn", "FRH", "Frederikshavn", "N", 5, "The top of Jutland, up to Skagen", "in Vendsyssel", [["Hjørring", "Hjørring", "Hjørring"], ["Læsø", "Læsø", "Læsø"], ["Brønderslev", "Brønderslev", "Brønderslev"]]],
    ["laeso", "LÆS", "Læsø", "N", 6, "The island in the Kattegat, off Frederikshavn", "in the Kattegat", [["Frederikshavn", "Frederikshavn", "Frederikshavn"], ["Hjørring", "Hjørring", "Hjørring"], ["Samsø", "Samsø", "Samsø"]]],
  ].forEach(([code, tag, name, reg, dotR, where, near, compare]) => {
    const [regionKey, region, regionShort] = REGIONS[reg];
    AREA_INFO[code] = { code, tag, short: name, label: name, town: name, full: name + " Municipality", unit: "municipality", dotR, where, near, regionKey, region, regionShort, priceTable: "BM010", tables: "BM020/BM030", compare };
  });
  // What every area has unless it says otherwise: a postcode of houses.
  // tag: the big label on the map and cards; short: the name in running
  // text ("the typical discount in 2730"); kind: what is for sale.
  Object.values(AREA_INFO).forEach((a) => {
    a.tag = a.tag || a.code;
    a.short = a.short || a.code;
    a.unit = a.unit || "postcode";
    a.kind = a.kind || "house";
    a.dotR = a.dotR || 7;
  });
  // Each area's data file (js/data/housing.js holds what the areas share).
  const AREA_FILES = {};
  Object.keys(AREA_INFO).forEach((c) => (AREA_FILES[c] = AREA_FILES[c] || "HOUSING_DATA_" + c.toUpperCase()));
  // Region by region (the order of the lists), then by name. An area whose
  // data file is missing is left out.
  const REGION_ORDER = ["Region Hovedstaden", "Region Sjælland", "Region Syddanmark", "Region Midtjylland", "Region Nordjylland"];
  const AREA_CODES = Object.keys(AREA_INFO)
    .filter((c) => Dash[AREA_FILES[c]])
    .sort((a, b) => REGION_ORDER.indexOf(AREA_INFO[a].regionKey) - REGION_ORDER.indexOf(AREA_INFO[b].regionKey) || AREA_INFO[a].town.localeCompare(AREA_INFO[b].town, "da"));
  // Postcodes that were areas of their own before: 2820 is one of Gentofte's
  // postcodes now, 2730 and 2670 became the whole of Herlev and Greve.
  const OLD_CODES = { 2820: "gentofte-2820", 2730: "herlev", 2670: "greve" };
  const areaCode = (c) => (OLD_CODES[c] ? OLD_CODES[c] : AREA_CODES.includes(c) || districtInfo(c) ? c : AREA_CODES.includes("gentofte") ? "gentofte" : AREA_CODES[0]);

  // Copenhagen can also be picked one postal district at a time (Erik,
  // 13 December 2026): "kbh-2100" and so on, with the central numbers
  // grouped as København K (1000–1499) and V (1500–1799). Each is a slice of
  // the municipality's apartments; prices, sales and taxes stay the
  // municipality's. Gentofte's postcodes ("gentofte-2900") are slices of its
  // houses too, but with their own Finans Danmark figures (BM011/021/031).
  const DISTRICT_PARENTS = ["kbh", "gentofte"];
  const DISTRICT_NAMES = { K: "København K", V: "København V", 2100: "København Ø", 2150: "Nordhavn", 2200: "København N", 2300: "København S", 2400: "København NV", 2450: "København SV", 2500: "Valby", 2700: "Brønshøj", 2720: "Vanløse", 2900: "Hellerup" };
  const districtKey = (zip, parent) => (parent === "kbh" && +zip < 1500 ? "K" : parent === "kbh" && +zip < 1800 ? "V" : String(+zip));
  const districtLists = {};
  function districts(parent) {
    if (!DISTRICT_PARENTS.includes(parent)) return [];
    if (districtLists[parent]) return districtLists[parent];
    const d = Dash[AREA_FILES[parent]];
    if (!d) return (districtLists[parent] = []);
    const by = new Map();
    d.listings.listings.forEach((l) => {
      const k = districtKey(l.postnr, parent);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(l);
    });
    const list = [...by.entries()]
      .map(([k, L]) => {
        const zips = L.map((l) => +l.postnr);
        const lo = Math.min(...zips),
          hi = Math.max(...zips);
        const span = lo === hi ? String(lo) : lo + "–" + hi;
        const own = (d.postnumre || {})[k];
        const name = (parent === "kbh" && DISTRICT_NAMES[k]) || (own && own.navn) || L[0].by;
        return { code: parent + "-" + k, parent, key: k, num: span, name, listings: L, sort: lo, own };
      })
      .sort((a, b) => a.sort - b.sort);
    return (districtLists[parent] = list);
  }
  const districtInfo = (c) => (typeof c === "string" && c.includes("-") ? districts(c.split("-")[0]).find((x) => x.code === c) || null : null);
  // The area whose prices and sales the market page shows: a Copenhagen
  // district shows the city's, a Gentofte postcode its own.
  const MR = () => (AR().parent && !AR().own ? AR(AR().parent) : AR());

  // The area on show, in one shape whichever file its numbers come from.
  const areaCache = {};
  function AR(want) {
    const code = areaCode(want || state.area);
    if (areaCache[code]) return areaCache[code];
    const dist = districtInfo(code);
    if (dist) {
      const city = AR(dist.parent),
        kbh = dist.parent === "kbh";
      const shape = (kbh ? (Dash.HOUSING_KBH_POSTCODES || {})[dist.key] : dist.own && dist.own.shape) || null;
      const pts = dist.listings.filter((l) => l.lat != null && l.lon != null);
      const xs = pts.map((l) => l.lon),
        ys = pts.map((l) => l.lat);
      const x = Object.assign({}, city, {
        code,
        parent: dist.parent,
        tag: dist.key.length === 1 ? "KBH " + dist.key : dist.key,
        town: dist.name,
        short: dist.name,
        label: dist.num + " " + dist.name,
        full: dist.num + " " + dist.name,
        unit: "postcode",
        near: "in " + city.short,
        where: "Part of " + city.full,
        dotR: kbh ? 6 : 7,
        listings: { meta: city.listings.meta, listings: dist.listings },
        // The district's own outline, so everything around it is shaded
        // (js/data/housing-kbh-postcodes.js, clipped to the municipality).
        boundary: shape ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: shape }] } : city.boundary,
        bounds: shape
          ? boundsOf(shape.type === "Polygon" ? [shape.coordinates[0]] : shape.coordinates.map((q) => q[0]))
          : [
              [Math.min(...xs), Math.min(...ys)],
              [Math.max(...xs), Math.max(...ys)],
            ],
      });
      // A postcode with its own prices, sales and usual discount.
      if (dist.own) {
        const a = dist.own.area;
        Object.assign(x, {
          own: true,
          priceTable: "BM011",
          tables: "BM021/BM031",
          compare: [
            ["Gentofte Kommune", "Gentofte municipality", "Gentofte"],
            ["Lyngby-Taarbæk", "Lyngby-Taarbæk", "Lyngby"],
            ["Gladsaxe", "Gladsaxe", "Gladsaxe"],
          ],
          afslag: dist.own.afslag,
          kvartaler: a.kvartaler,
          pris: a.pris_kr_m2,
          sammenligning: a.sammenligning_realiseret_kr_m2,
          salgstid: a.salgstid_dage.vaerdier,
          bevaegelser: a.bevaegelser,
          pris2000: a.pris_2000_kr_m2.vaerdier,
          assumptions: Object.assign({}, city.assumptions, { afslag: dist.own.afslag }),
        });
      }
      return (areaCache[code] = x);
    }
    const base = D();
    const d = Dash[AREA_FILES[code]],
      a = d.area;
    const x = {
        listings: d.listings,
        boundary: d.boundary,
        kommune: d.kommune,
        afslag: d.afslag,
        kvartaler: a.kvartaler,
        pris: a.pris_kr_m2,
        sammenligning: a.sammenligning_realiseret_kr_m2,
        salgstid: a.salgstid_dage.vaerdier,
        bevaegelser: a.bevaegelser,
      pris2000: a.pris_2000_kr_m2.vaerdier,
    };
    // The model's numbers, with this area's tax rates and usual discount.
    const A0 = base.assumptions;
    x.assumptions = Object.assign({}, A0, { skat: Object.assign({}, A0.skat, { kommune: x.kommune }), afslag: x.afslag });
    return (areaCache[code] = Object.assign({}, AREA_INFO[code], x));
  }
  const LIB_JS = "lib/maplibre-gl.js?v=1";
  const LIB_CSS = "lib/maplibre-gl.css?v=1";
  const TILES = "https://tiles.openfreemap.org/planet";
  const GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
  const ATTRIBUTION =
    '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · ' +
    '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · ' +
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
  const TABS = { map: "housing", income: "housing-income", market: "housing-market", times: "housing-times-income" };

  /* ---------- Small helpers ---------- */

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (x) => nf.format(Math.round(x));
  const kr = (x) => (x == null || !isFinite(x) ? "unknown" : num(x) + " kr");
  const mio = (x) => (x == null || !isFinite(x) ? "unknown" : nf2.format(x / 1e6) + "m kr");
  const minus = (s) => String(s).replace(/^-/, "−");
  const signed = (p) => (p > 0 ? "+" : p < 0 ? "−" : "±") + num(Math.abs(p)) + "%";
  // The money fields take thousands of kroner ("40" = 40,000 kr). "42.5"
  // and "42,5" are both 42,500 kr; a comma before three digits ("1,500")
  // is a thousands separator.
  const nfK = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const parseK = (s) => {
    let t = String(s).replace(/\s/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
    t = t.replace(/[^\d.]/g, "");
    const n = parseFloat(t);
    return isNaN(n) ? 0 : Math.round(n * 1000);
  };
  const median = (a) => {
    const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y);
    const n = s.length;
    return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
  };
  // Quarters with too few sales to publish (Læsø, Ærø) are empty: averages skip them.
  const avg = (a) => {
    const b = a.filter((x) => x != null);
    return b.reduce((x, y) => x + y, 0) / b.length;
  };
  // The newest quarter with a published sale price: { v: kr/m², q: "2026K2" }.
  const lastSale = (R) => {
    const P = R.pris.realiseret_handelspris;
    let i = P.length - 1;
    while (i > 0 && P[i] == null) i--;
    return { v: P[i], q: R.kvartaler[i] };
  };
  const color = (name) => Dash.cssColor(name) || "#888";
  const ordinal = (n) => {
    const r = n % 100;
    if (r >= 11 && r <= 13) return n + "th";
    return n + (["th", "st", "nd", "rd"][n % 10] || "th");
  };
  // Where an income sits among families: "87th percentile", or "top 0.4%" at the very top.
  const pctTxt = (p) => (p >= 99 ? "top " + nf1.format(Math.max(0.1, 100 - p)) + "%" : ordinal(Math.round(p)) + " percentile");
  const people = (x) => (x < 100 ? "under 100" : "about " + nf.format(Math.round(x / 100) * 100));
  const pctS = (p) => (p < 0.1 ? "under 0.1%" : (p < 10 ? nf1 : nf).format(p) + "%");
  const children = (n) => n + (n === 1 ? " child" : " children");
  const typeName = (t) => (/række/i.test(t || "") ? "Terraced house" : /villa/i.test(t || "") ? "Detached house" : /lejlighed|condo/i.test(t || "") ? "Apartment" : t || "House");
  const loanName = (L) => (L.type === "fkort" ? "F-kort (variable rate)" : "Fixed rate " + nf1.format(L.rente) + "%");

  /* ---------- The household (kept in this browser) ---------- */

  // The household the page starts with is the typical Danish family buying
  // its first home (Erik, 9-10 December 2026): a couple aged about 32, one
  // small child, about 1 million kr a year before tax together and about
  // 250,000 kr of their own money. Age and family come from Danmarks
  // Statistik; income and savings are estimates. The chart's line is only
  // the household typed in the panel (no "Compare with", Erik 12 Dec 2026).
  const DEFAULTS = { mode: "split", lon1: 45000, lon2: 38000, lonT: 83000, kids: 1, friv: 250000, anden: 0, laanetype: "fast", loebetid: 30, colorBy: "afford", area: "gentofte", sortBy: "need", pct: 50, pctOf: "par" };
  // The income percentiles you can pick instead of typing an income (Erik, 15 December 2026).
  const PCTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];
  // That standard family, fixed: the quartile card always shows them, whatever is typed in the panel.
  const STANDARD = { hh: { lons: [DEFAULTS.lon1 * 12, DEFAULTS.lon2 * 12], boern: DEFAULTS.kids, friv: DEFAULTS.friv, anden: DEFAULTS.anden }, opts: { laanetype: DEFAULTS.laanetype, loebetid: DEFAULTS.loebetid } };
  const standardMonth = DEFAULTS.lon1 + DEFAULTS.lon2;
  const state = Object.assign({}, DEFAULTS);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (saved && typeof saved === "object") {
      // The equity used to start at 500,000 kr: anyone still on that old
      // starting value moves to the new one.
      if (!saved.v && saved.friv === 500000) delete saved.friv;
      // Since version 3 the page starts with the typical first-time buyer
      // family: a household saved before that starts over with them once.
      if (!(saved.v >= 3)) ["mode", "lon1", "lon2", "lonT", "kids", "friv", "anden"].forEach((k) => delete saved[k]);
      Object.keys(DEFAULTS).forEach((k) => saved[k] != null && typeof saved[k] === typeof DEFAULTS[k] && (state[k] = saved[k]));
    }
  } catch (e) {
    /* nothing saved */
  }
  state.area = areaCode(state.area);
  if (!["split", "total", "pct"].includes(state.mode)) state.mode = "split";
  if (!PCTS.includes(state.pct)) state.pct = DEFAULTS.pct;
  if (!["par", "pers"].includes(state.pctOf)) state.pctOf = DEFAULTS.pctOf;
  if (state.sortBy !== "size") state.sortBy = "need";
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(Object.assign({ v: 3 }, state)));
    } catch (e) {
      /* private mode */
    }
  };

  // The household's yearly income at percentile p (Erik, 15 December 2026),
  // the inverse of the model's percentil(), rounded to 100 kr a month:
  //  "par"  = the couple at percentile p of Danish couples (INDKF122);
  //  "pers" = two adults who each earn what the person at percentile p of
  //           all Danes 15 and over earns (INDKP102).
  const pctCache = new Map();
  function pctIncome(p, of) {
    of = of || state.pctOf;
    const key = of + p;
    if (!pctCache.has(key)) {
      const D = of === "pers" ? A().indkomstfordeling_personer : A().indkomstfordeling_par;
      let lo = 0,
        hi = 1e9;
      for (let i = 0; i < 70; i++) {
        const mid = (lo + hi) / 2;
        if (M().percentil(mid, A(), D) < p) lo = mid;
        else hi = mid;
      }
      const month = Math.round(hi / 12 / 100) * 100;
      pctCache.set(key, (of === "pers" ? 2 : 1) * month * 12);
    }
    return pctCache.get(key);
  }

  // The household's equity or savings at percentile p (Erik, 15 December
  // 2026): two adults who each have the net wealth of the person at
  // percentile p (FORMUE16, everyone 18 and over), minus the average share
  // held as pension, which can't pay a down payment. Rounded to 1,000 kr.
  // There is no percentile table of couples' wealth, so both choices use it.
  function pctWealth(p) {
    const W = A().formue_percentiler;
    return Math.max(0, Math.round((2 * W.percentiler[p] * (1 - W.pension_andel)) / 1000) * 1000);
  }

  const household = () => ({
    lons: state.mode === "split" ? [state.lon1 * 12, state.lon2 * 12] : state.mode === "pct" ? [pctIncome(state.pct) / 2, pctIncome(state.pct) / 2] : [state.lonT * 6, state.lonT * 6],
    boern: state.kids,
    friv: state.friv,
    anden: state.anden,
  });
  const loanOpts = () => ({ laanetype: state.laanetype, loebetid: state.loebetid });
  const incomeYear = () => household().lons.reduce((a, b) => a + b, 0);

  /* ---------- The sums for every house ---------- */

  // results: id -> { res, req, decisive } for the current household. Worked
  // out again only when the household changes.
  let results = new Map();
  let resultsKey = "";
  function compute() {
    const key = JSON.stringify([AR().code, household(), loanOpts()]);
    if (key === resultsKey) return results;
    resultsKey = key;
    results = new Map();
    const hh = household(),
      o = loanOpts();
    LIST().forEach((l) => {
      const res = M().evaluate(l, hh, o, A());
      if (!res) return results.set(l.id, null);
      const K = M().indkomstKrav(l, hh, o, A());
      results.set(l.id, { res, K, req: K.samlet, decisive: K.afgoerende });
    });
    return results;
  }
  const byId = (id) => LIST().find((l) => l.id === id);
  // Houses with a known income need, cheapest need first.
  function ranked() {
    const r = compute();
    return LIST()
      .map((l) => ({ l, ...(r.get(l.id) || {}) }))
      .filter((x) => x.res && x.req != null)
      .sort((a, b) => a.req - b.req);
  }

  /* ---------- Shared page pieces ---------- */

  function introHtml(text) {
    return '<p class="metric-description sg-intro">' + text + "</p>";
  }

  function kpiHtml(k) {
    return (
      '<div class="kpi"><span class="kpi-label">' + esc(k.label) + '</span><span class="kpi-value ' + (k.tone || "") + '">' + esc(k.value) +
      '</span><p class="kpi-meta">' + esc(k.meta) + "</p></div>"
    );
  }

  function sourceHtml(parts, note, estimate) {
    const badge = estimate
      ? '<span class="sg-badge is-read" title="Worked out with a model; the bank decides">Estimate</span>'
      : '<span class="sg-badge is-exact" title="Copied from the source\'s own numbers">Exact numbers</span>';
    return (
      '<p class="sg-source">' + badge + "<span><b>Source:</b> " +
      parts.map((s) => (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.text) + "</a>" : esc(s.text))).join(" · ") +
      "." + (note ? " " + note : "") + "</span></p>"
    );
  }

  const SRC = {
    listings: {
      get text() {
        const R = AR();
        return "Boligsiden (every estate agent's listings), " + longDate(R.listings.meta.hentet);
      },
      get url() {
        return AR().listings.meta.url || "https://www.boligsiden.dk/postnummer/" + AR().code + "/tilsalg/villa,raekkehus";
      },
    },
    model: { text: "Erik's mortgage model with 2026 tax rates, Totalkredit prices and the Danish lending rules (God skik § 21); savings short of the 5% down payment are borrowed at the consumer-loan rate (Nationalbanken DNRNUPI, October 2026)" },
    dst: { text: "Danmarks Statistik INDKF122 (families' income, 2025)", url: "https://www.statistikbanken.dk/INDKF122" },
    firstBuyers: {
      text: "Starting household = typical first-time buyers: Danmarks Statistik (Analyse 2024:01 on first-time buyers, FOD11); their income and savings are estimates from INDKP201, FORMUE17 and Nationalbanken Analyse 27/2025",
    },
    young: { text: "Danmarks Statistik INDKP221 (personal income by age, 2025)", url: "https://www.statistikbanken.dk/INDKP221" },
    fd: { text: "Finans Danmark BM010/BM011 (prices per m²)", url: "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0" },
    fdMarket: {
      get text() {
        return "Finans Danmark " + (AR().tables || "BM021/BM031") + " (sales and selling times, " + MR().short + ")";
      },
      url: "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0",
    },
  };

  // The area switch at the top of each page.
  // The map page also has "All areas", its start screen.
  function areaSwitchHtml(tab) {
    const R = AR();
    const cur = tab === "map" && view === "start" ? "both" : R.parent || R.code;
    // A list grouped by region (Erik, 25 December 2026).
    const groups = REGION_ORDER.map((k) => AREA_CODES.filter((c) => AREA_INFO[c].regionKey === k)).filter((g) => g.length);
    const select =
      '<span class="select-button hs-area-select"><select data-area-select aria-labelledby="hs-area-' + tab + '-label">' +
      (cur === "both" ? '<option value="" selected disabled>Choose an area</option>' : "") +
      groups.map((g) => '<optgroup label="' + esc(AREA_INFO[g[0]].regionShort) + '">' + g.map((c) => '<option value="' + esc(c) + '"' + (c === cur ? " selected" : "") + ">" + esc(AREA_INFO[c].label || AREA_INFO[c].full) + " · " + num(Dash[AREA_FILES[c]].listings.listings.length) + "</option>").join("") + "</optgroup>").join("") +
      "</select>" + (Dash.icon ? Dash.icon("chevron") : "") + "</span>";
    let row =
      '<div class="wt-control"><span class="wt-control-label" id="hs-area-' + tab + '-label">Area</span><div class="hs-area-pick">' +
      (tab === "map" ? '<div class="segmented" data-seg="area-' + tab + '"><button type="button" data-value="both" aria-pressed="' + (cur === "both") + '">All areas</button></div>' : "") +
      select + "</div></div>";
    // Copenhagen and Gentofte: one more switch for their postcodes.
    if (districts(cur).length) {
      const all = Dash[AREA_FILES[cur]].listings.listings.length;
      const dOpts = [{ value: cur, label: "All", html: "<b>All</b><small>" + num(all) + "</small>" }].concat(
        districts(cur).map((x) => ({ value: x.code, label: x.num + " " + x.name, html: "<b>" + esc(x.num) + "</b><small>" + esc(x.name.replace(/^København /, "")) + " · " + num(x.listings.length) + "</small>" }))
      );
      row += '<div class="hs-district">' + segmentedHtml("district-" + tab, "Postcode", dOpts, R.code) + "</div>";
    }
    return '<div class="hs-area-row">' + row + "</div>";
  }

  function segmentedHtml(id, label, options, current) {
    return (
      '<div class="wt-control"><span class="wt-control-label" id="hs-' + id + '-label">' + esc(label) + "</span>" +
      '<div class="segmented" role="group" aria-labelledby="hs-' + id + '-label" data-seg="' + id + '">' +
      options.map((o) => '<button type="button" data-value="' + o.value + '" aria-pressed="' + (String(o.value) === String(current)) + '"' + (o.html ? ' aria-label="' + esc(o.label) + '"' : "") + ">" + (o.html || esc(o.label)) + "</button>").join("") +
      "</div></div>"
    );
  }

  /* ---------- The household panel (Map and Who can buy) ---------- */

  function moneyField(id, label, unit, hint) {
    return (
      '<div class="hs-field"><label class="hs-field-label" for="' + id + '">' + esc(label) + "</label>" +
      '<div class="hs-input"><input id="' + id + '" data-key="' + id.replace(/^hs-[a-z]+-/, "") + '" inputmode="numeric" autocomplete="off"><span class="hs-unit">' + unit + "</span></div>" +
      (hint ? '<p class="setting-hint hs-hint" data-hint="' + id + '"></p>' : "") +
      "</div>"
    );
  }

  function settingsHtml(p) {
    const seg = (key, options) =>
      '<div class="segmented hs-seg" role="group" data-key="' + key + '">' +
      options.map((o) => '<button type="button" data-value="' + o[0] + '" aria-pressed="false">' + esc(o[1]) + "</button>").join("") +
      "</div>";
    return `
      <aside class="card settings hs-settings" aria-labelledby="hs-${p}-settings-title">
        <h2 id="hs-${p}-settings-title">Your household</h2>
        <div class="setting-group">
          <span class="setting-label">Income before tax</span>
          ${seg("mode", [["split", "Custom"], ["total", "Together"], ["pct", "Percentile"]])}
          <div class="hs-split">
            ${moneyField("hs-" + p + "-lon1", "Person 1", "1,000 kr/month", true)}
            ${moneyField("hs-" + p + "-lon2", "Person 2", "1,000 kr/month", true)}
          </div>
          <div class="hs-total" hidden>
            ${moneyField("hs-" + p + "-lonT", "Household", "1,000 kr/month", true)}
            <p class="setting-hint">Split 50/50 between two adults for the tax.</p>
          </div>
          <div class="hs-pct" hidden>
            ${seg("pctOf", [["pers", "Individuals"], ["par", "Couples"]])}
            <span class="hs-pct-label">Percentile</span>
            ${seg("pct", PCTS.map((n) => [String(n), String(n)]))}
            <p class="setting-hint hs-pct-hint"></p>
          </div>
        </div>
        <div class="setting-group">
          <span class="setting-label">Children at home</span>
          <div class="hs-stepper">
            <button type="button" data-step="-1" aria-label="Fewer children">−</button>
            <output class="hs-kids" aria-live="polite">0</output>
            <button type="button" data-step="1" aria-label="More children">+</button>
          </div>
        </div>
        <div class="setting-group">
          <span class="setting-label">Money for the purchase</span>
          ${moneyField("hs-" + p + "-friv", "Equity from your home, or savings", "1,000 kr", true)}
          ${moneyField("hs-" + p + "-anden", "Other debt (car, student loan)", "1,000 kr", true)}
        </div>
        <div class="setting-group">
          <span class="setting-label">Mortgage</span>
          <div class="hs-loan">
            ${seg("laanetype", [["fast", "Fixed"], ["fkort", "F-kort"]])}
            ${seg("loebetid", [["10", "10"], ["20", "20"], ["30", "30 yrs"]])}
          </div>
          <p class="setting-hint hs-loan-hint"></p>
        </div>
        <p class="setting-hint hs-saved">Kept in this browser only. Nothing is sent anywhere.</p>
      </aside>`;
  }

  // Fills in a panel's fields from `state`.
  function syncSettings(panel) {
    if (!panel) return;
    const p = panel.querySelector("input").id.split("-")[1];
    const field = (k) => panel.querySelector("#hs-" + p + "-" + k);
    ["lon1", "lon2", "lonT", "friv", "anden"].forEach((k) => {
      const el = field(k);
      if (document.activeElement !== el) el.value = state[k] ? nfK.format(state[k] / 1000) : "";
      hint(panel, el);
    });
    panel.querySelector(".hs-split").hidden = state.mode !== "split";
    panel.querySelector(".hs-total").hidden = state.mode !== "total";
    panel.querySelector(".hs-pct").hidden = state.mode !== "pct";
    if (state.mode === "pct") {
      const y = pctIncome(state.pct);
      panel.querySelector(".hs-pct-hint").textContent =
        state.pctOf === "pers"
          ? "= " + kr(y / 24) + " a month each, " + kr(y / 12) + " together: two adults who each earn what the person at the " + ordinal(state.pct) +
            " percentile earns, so " + state.pct + "% of Danes earn less (Danmarks Statistik INDKP102, 2025; everyone 15 and over)."
          : "= " + kr(y / 12) + " a month together, " + kr(y) + " a year: the couple at the " + ordinal(state.pct) +
            " percentile, so " + state.pct + "% of Danish couples earn less (Danmarks Statistik INDKF122, 2025; couples only). Split 50/50 between the two for the tax.";
      const W = A().formue_percentiler;
      panel.querySelector(".hs-pct-hint").textContent +=
        " Equity is set to the same percentile: twice the net wealth of the person at the " + ordinal(state.pct) + " percentile (" + kr(W.percentiler[state.pct]) +
        ", FORMUE16, everyone 18 and over) minus the " + nf.format(W.pension_andel * 100) + "% that is pension on average, " + kr(pctWealth(state.pct)) + ".";
    }
    panel.querySelector(".hs-kids").textContent = state.kids;
    panel.querySelector('[data-step="-1"]').disabled = state.kids <= 0;
    panel.querySelector('[data-step="1"]').disabled = state.kids >= 6;
    panel.querySelectorAll(".hs-seg").forEach((seg) =>
      seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(state[seg.dataset.key]))))
    );
    const L = M().loanParams(state.laanetype, state.loebetid, A());
    panel.querySelector(".hs-loan-hint").textContent =
      state.laanetype === "fast"
        ? "Bond " + A().realkredit.fast_rente.loebetider[state.loebetid].serie + ", price " + nf2.format(L.kurs) + "."
        : "F-kort " + nf2.format(L.rente) + "%, price " + nf2.format(L.kurs) + ". The bank tests the budget as if it were a 30-year fixed loan.";
    const fk = panel.querySelector('[data-key="loebetid"]');
    fk.classList.toggle("is-off", state.laanetype === "fkort");
  }

  // The line under a money field spells out the whole amount in kroner.
  function hint(panel, el) {
    const h = panel.querySelector('[data-hint="' + el.id + '"]');
    if (!h) return;
    const k = el.dataset.key;
    const v = state[k];
    if (/^lon/.test(k)) h.textContent = "= " + kr(v) + " a month, " + kr(v * 12) + " a year";
    else h.textContent = v ? "= " + kr(v) : "";
  }

  let typing = null;
  function wireSettings(panel, onChange) {
    const changed = (now) => {
      save();
      clearTimeout(typing);
      if (now) onChange();
      else typing = setTimeout(onChange, 140);
    };
    panel.querySelectorAll("input[data-key]").forEach((el) => {
      el.addEventListener("input", () => {
        state[el.dataset.key] = parseK(el.value);
        hint(panel, el);
        changed(false);
      });
      el.addEventListener("blur", () => syncSettings(panel));
      el.addEventListener("keydown", (e) => e.key === "Enter" && el.blur());
    });
    panel.querySelectorAll(".hs-seg").forEach((seg) =>
      seg.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-value]");
        if (!b) return;
        const key = seg.dataset.key;
        let val = b.dataset.value;
        if (key === "loebetid" || key === "pct") val = Number(val);
        if (key === "mode" && val !== state.mode) {
          // The income carries over: a percentile becomes the typed amount.
          if (state.mode === "pct") {
            state.lonT = pctIncome(state.pct) / 12;
            state.lon1 = Math.round(state.lonT / 2 / 100) * 100;
            state.lon2 = state.lonT - state.lon1;
          } else if (val === "total") state.lonT = state.lon1 + state.lon2;
          else if (val === "split") {
            state.lon1 = Math.round(state.lonT / 2);
            state.lon2 = state.lonT - state.lon1;
          }
        }
        if (key === "loebetid" && state.laanetype === "fkort") state.laanetype = "fast";
        state[key] = val;
        // A percentile sets the savings to the same percentile.
        if (state.mode === "pct" && (key === "pct" || key === "pctOf" || key === "mode")) state.friv = pctWealth(state.pct);
        syncSettings(panel);
        changed(true);
      })
    );
    panel.querySelectorAll("[data-step]").forEach((b) =>
      b.addEventListener("click", () => {
        state.kids = Math.max(0, Math.min(6, state.kids + Number(b.dataset.step)));
        syncSettings(panel);
        changed(true);
      })
    );
    syncSettings(panel);
  }

  /* ---------- Page 1: the map ---------- */

  let root = null;
  let currentTopic = null;
  const pages = {}; // tab -> element, built once and kept
  let map = null;
  let mapState = "idle"; // idle | loading | ready | failed
  let mapMode = "";
  let mapGen = 0; // goes up when the map is thrown away, so a late load is dropped
  let selectedId = null;
  let escWired = false;
  // "start": all areas on one map (the first thing you see when you
  // open Housing); "area": one postcode with its houses.
  let view = "area";
  let leftHousing = true; // set when Housing is hidden, so the next visit starts over
  let mapArea = null; // the postcode the street map is showing
  let mapTouched = false; // someone moved the map: stop fitting it to its box
  let flight = 0; // goes up with each camera move, so an older one stops
  let markers = [];
  let markerKey = "";
  let areaHover = null;

  function mapPageHtml() {
    return `
      <div class="sg-page hs-page hs-map-page">
        ${areaSwitchHtml("map")}
        <div class="kpis wt-kpis" data-kpis="map" aria-live="polite"></div>
        <div class="hs-layout">
          <section class="card sg-card hs-map-card" aria-labelledby="hs-map-title">
            <div class="card-head">
              <div class="card-title">
                <h2 id="hs-map-title"></h2>
                <p class="card-sub" id="hs-map-sub"></p>
              </div>
              <div class="hs-colorby">${segmentedHtml("colorBy", "Colour by", [{ value: "afford", label: "Affordability" }, { value: "price", label: "Price per m²" }], state.colorBy)}</div>
            </div>
            <p class="chart-legend wt-legend hs-legend" id="hs-map-legend"></p>
            <div class="hs-map-wrap" id="hs-map-wrap">
              <div class="hs-map" id="hs-map" role="application"></div>
              <svg class="hs-north" id="hs-north" viewBox="0 0 42 56" aria-hidden="true">
                <text x="21" y="10" text-anchor="middle" fill="currentColor">N</text>
                <g stroke="currentColor" fill="none">
                  <circle cx="21" cy="34" r="15" opacity=".55"/>
                  <path d="M1 34h40M21 14v40" opacity=".55"/>
                  <path d="M21 15l6 29-6-5-6 5z"/>
                  <path d="M21 15l-6 29 6-5z" fill="currentColor"/>
                </g>
              </svg>
              <div class="hs-map-buttons" role="group" aria-label="Map zoom">
                <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
                <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
                <button type="button" data-zoom="fit" id="hs-map-fit"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button>
              </div>
              <div class="hs-stamp" id="hs-stamp" aria-hidden="true"></div>
              <div class="hs-tip" id="hs-tip" hidden></div>
              <p class="hs-map-note" id="hs-map-note" hidden></p>
              <aside class="hs-drawer" id="hs-drawer" aria-labelledby="hs-house-title" hidden>
                <div class="hs-drawer-bar"><span class="hs-drawer-label" id="hs-drawer-label">House</span>
                  <button type="button" class="hs-drawer-close" id="hs-drawer-close" aria-label="Close the house">${Dash.icon ? Dash.icon("close") : "×"}</button></div>
                <div class="hs-drawer-body" id="hs-drawer-body"></div>
              </aside>
            </div>
          </section>
          <div class="hs-side">
            <aside class="card settings hs-pick" aria-labelledby="hs-pick-title">
              <div class="hs-pick-head">
                <h2 id="hs-pick-title">Explore areas</h2>
                <p>Select an area to see homes for sale.</p>
              </div>
              <div class="hs-pick-list" id="hs-pick-list"></div>
              <button type="button" class="hs-edit" id="hs-edit">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h4m4 0h8M2 14h8m4 0h4"/><circle cx="8" cy="6" r="2"/><circle cx="12" cy="14" r="2"/></svg>
                Edit household
              </button>
            </aside>
            <div class="hs-household">
              <button type="button" class="hs-back" id="hs-back">← Back to areas</button>
              ${settingsHtml("map")}
            </div>
          </div>
        </div>
        <div id="hs-map-source"></div>
      </div>`;
  }

  /* ---------- The overview ---------- */

  // How many houses in postcode `code` the household could buy.
  // A home's verdict for the household: "ok" (they could buy it) or "no".
  // null = no price. Savings short of the 5% down payment no longer block a
  // home: the model borrows the rest (Erik, 15 December 2026).
  const verdict = (res) => (!res ? null : res.ok ? "ok" : "no");
  const VERDICT_COLOUR = { ok: "--up", no: "--down" };
  const verdictColour = (v) => color(v ? VERDICT_COLOUR[v] : "--map-nodata");

  // Each home's verdict in area `code`: id -> "ok" / "no" / null.
  // Worked out again only when the household changes.
  const okCache = new Map();
  let okKey = "";
  function okIn(code) {
    const key = JSON.stringify([household(), loanOpts()]);
    if (key !== okKey) {
      okKey = key;
      okCache.clear();
    }
    if (!okCache.has(code)) {
      const R = AR(code),
        hh = household(),
        o = loanOpts(),
        m = new Map();
      R.listings.listings.forEach((l) => {
        const r = M().evaluate(l, hh, o, R.assumptions);
        m.set(l.id, verdict(r));
      });
      okCache.set(code, m);
    }
    return okCache.get(code);
  }
  function canBuyIn(code) {
    if (code === AR().code) return LIST().filter((l) => (compute().get(l.id) || {}).res && compute().get(l.id).res.ok).length;
    let n = 0;
    okIn(code).forEach((v) => v === "ok" && n++);
    return n;
  }

  // A small drawing of the postcode's outline for its card.
  function outlineSvg(code) {
    const rings = ringsOf(code);
    const [[x0, y0], [x1, y1]] = boundsOf(rings);
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const W = 76,
      H = 46,
      pad = 3;
    const s = Math.min((W - 2 * pad) / ((x1 - x0) * k), (H - 2 * pad) / (y1 - y0));
    const ox = (W - (x1 - x0) * k * s) / 2,
      oy = (H - (y1 - y0) * s) / 2;
    const d = rings
      .concat(holesOf(code))
      .map((r) => "M" + r.map(([x, y]) => ((x - x0) * k * s + ox).toFixed(1) + " " + ((y1 - y) * s + oy).toFixed(1)).join("L") + "Z")
      .join("");
    return '<svg class="hs-pick-shape" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  function pickListHtml(counts) {
    return AREA_CODES.map((c, i) => {
      const head = i === 0 || AREA_INFO[AREA_CODES[i - 1]].regionKey !== AREA_INFO[c].regionKey;
      const n = AREA_CODES.filter((o) => AREA_INFO[o].regionKey === AREA_INFO[c].regionKey).length;
      return (head ? '<h3 class="hs-pick-region">' + esc(AREA_INFO[c].regionShort) + "<span>" + n + (n === 1 ? " area" : " areas") + "</span></h3>" : "") + pickAreaHtml(c, counts[i]);
    }).join("");
  }
  function pickAreaHtml(c, count) {
    const R = AR(c),
      total = R.listings.listings.length,
      price = lastSale(R).v,
      share = total ? (count / total) * 100 : 0;
    return `<button type="button" class="hs-pick-area" data-code="${esc(c)}">
      ${outlineSvg(c)}
      <span class="hs-pick-details">
        <span class="hs-pick-line"><b>${esc(R.town)}</b><span>${num(price)} kr/m²</span></span>
        <span class="hs-pick-line"><span><strong>${num(count)}</strong> of ${num(total)} within budget</span>
          <span class="hs-pick-track" aria-hidden="true"><i style="width:${share}%"></i></span>
        </span>
      </span>
      <span class="hs-pick-arrow" aria-hidden="true">→</span>
    </button>`;
  }

  // What is for sale in an area: "house"/"houses" or "apartment"/"apartments".
  const thing = (R) => (R || AR()).kind;
  const things = (R) => (R || AR()).kind + "s";
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // Every area's kind together: "houses", or "homes" when they differ.
  const allThings = () => (new Set(AREA_CODES.map((c) => AREA_INFO[c].kind)).size > 1 ? "homes" : things(AR(AREA_CODES[0])));

  // An apartment's floor from its address ("Århusgade 83, 4. th" -> "4th").
  function floorOf(adr) {
    const m = /, (st|kl|-?\d+)\./.exec(adr || "");
    if (!m) return "unknown";
    if (m[1] === "st" || m[1] === "0") return "Ground";
    if (m[1] === "kl" || m[1] === "-1") return "Basement";
    const n = +m[1];
    return n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  }

  // "a, b and c"
  const andList = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);

  // When the listings were collected: "9–11 December 2026".
  function startWhen() {
    const dates = [...new Set(AREA_CODES.map((c) => AR(c).listings.meta.hentet))].sort();
    return dates.length > 1 ? new Date(dates[0] + "T12:00:00").getDate() + "–" + longDate(dates[dates.length - 1]) : longDate(dates[0]);
  }

  function startKpis(can) {
    const areas = AREA_CODES.map((c) => AR(c));
    const n = (R) => R.listings.listings.length;
    const last = (R) => lastSale(R).v;
    const q = (R) => quarterName(lastSale(R).q);
    const byPrice = areas.slice().sort((x, y) => last(y) - last(x));
    const hi = byPrice[0],
      lo = byPrice[byPrice.length - 1];
    const all = areas.reduce((t, R) => t + n(R), 0);
    const canAll = can.reduce((t, x) => t + x, 0);
    return [
      { label: cap(allThings()) + " for sale", value: num(all), meta: areas.length + " municipalities · " + startWhen() },
      { label: "Within budget", value: num(canAll) + " of " + num(all), tone: canAll ? "is-up" : "is-down", meta: kr(incomeYear() / 12) + "/month before tax" },
      { label: "Lowest average price", value: num(last(lo)) + " kr/m²", meta: lo.town + " · " + q(lo) },
      { label: "Highest average price", value: num(last(hi)) + " kr/m²", meta: hi.town + " · " + q(hi) },
    ];
  }

  function longDate(iso) {
    const d = new Date(iso + "T12:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  // Price per m² steps for "Colour by: price per m²" (asking prices).
  function priceSteps() {
    const kvm = LIST().filter((l) => l.m2).map((l) => l.udbudspris / l.m2).sort((a, b) => a - b);
    const q = (p) => kvm[Math.min(kvm.length - 1, Math.floor(p * kvm.length))];
    const round = (x) => Math.round(x / 5000) * 5000;
    const cuts = [q(0.2), q(0.4), q(0.6), q(0.8)].map(round);
    return cuts.filter((c, i) => i === 0 || c > cuts[i - 1]);
  }
  const STEP_COLOURS = ["--price-1", "--price-2", "--price-3", "--price-4", "--price-5"];

  function houseColour(l, r, cuts) {
    if (state.colorBy === "price") {
      if (!l.m2) return color("--map-nodata");
      const kvm = l.udbudspris / l.m2;
      let i = 0;
      while (i < cuts.length && kvm >= cuts[i]) i++;
      return color(STEP_COLOURS[i]);
    }
    return verdictColour(r && verdict(r.res));
  }

  function legendHtml() {
    const dot = (label, c) => '<span><svg class="sg-key bm-dot-key" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" style="fill:' + c + '"/></svg>' + esc(label) + "</span>";
    if (state.colorBy === "price") {
      const cuts = priceSteps();
      const k = (x) => nf.format(x / 1000) + "k";
      const labels = cuts.map((c, i) => (i === 0 ? "Under " + k(c) : k(cuts[i - 1]) + "–" + k(c)));
      labels.push(k(cuts[cuts.length - 1]) + "+ kr/m²");
      return labels.map((t, i) => dot(t, color(STEP_COLOURS[i]))).join("");
    }
    return dot("Within budget", verdictColour("ok")) + dot("Over budget", verdictColour("no"));
  }

  const GHOST_ALPHA = 0.8;
  const OTHER_GHOST_ALPHA = 0.45;

  // Every house is the same size of dot (Erik, 9 December 2026).
  const DOT_R = 7;

  function housesGeojson() {
    const r = compute();
    const L = LIST().filter((l) => l.lat != null && l.lon != null);
    const cuts = state.colorBy === "price" ? priceSteps() : null;
    // delay: 0 in the middle of the houses to 0.7 at the edge, so they
    // appear as a ripple when the map flies in.
    const cx = avg(L.map((l) => l.lon)),
      cy = avg(L.map((l) => l.lat)),
      k = Math.cos((cy * Math.PI) / 180);
    const dist = (l) => Math.hypot((l.lon - cx) * k, l.lat - cy);
    const far = Math.max(...L.map(dist)) || 1;
    return {
      type: "FeatureCollection",
      features: L.map((l, i) => ({
          type: "Feature",
          id: i + 1,
          properties: { id: l.id, color: houseColour(l, r.get(l.id), cuts), r: AR().dotR, sel: l.id === selectedId ? 1 : 0, price: l.udbudspris || 0, delay: +((0.7 * dist(l)) / far).toFixed(3) },
          geometry: { type: "Point", coordinates: [l.lon, l.lat] },
        })),
    };
  }

  // An area's outline: its outer rings, and the holes in it (Frederiksberg
  // inside Copenhagen), which are shaded like everything else outside.
  const polysOf = (code) => {
    const g = AR(code).boundary.features[0].geometry;
    return g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  };
  const ringsOf = (code) => polysOf(code).map((p) => p[0]);
  const holesOf = (code) => polysOf(code).flatMap((p) => p.slice(1));
  function boundsOf(rings) {
    const pts = rings.flat();
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    return [
      [Math.min(...xs), Math.min(...ys)],
      [Math.max(...xs), Math.max(...ys)],
    ];
  }
  const areaRings = () => ringsOf(state.area);
  const areaBounds = () => AR().bounds || boundsOf(areaRings());
  const areaHoles = () => holesOf(state.area);
  // A hole that another area fills (Frederiksberg inside Copenhagen) is not
  // outside.
  const inRing = (pt, r) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i],
        [xj, yj] = r[j];
      if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const filled = (hole, code) => {
    const mid = [avg(hole.map((p) => p[0])), avg(hole.map((p) => p[1]))];
    return AREA_CODES.some((o) => o !== code && ringsOf(o).some((r) => inRing(mid, r)));
  };
  const startHoles = () => AREA_CODES.flatMap((c) => holesOf(c).filter((h) => !filled(h, c)));
  // An outline inside another area's outline (Frederiksberg in Copenhagen's
  // hole) is left out of the shade's cut-outs: a cut-out inside a cut-out
  // breaks the shape.
  const nested = (ring, code) => AREA_CODES.some((o) => o !== code && ringsOf(o).some((r) => ring.filter((q) => inRing(q, r)).length > 0.9 * ring.length));
  const startRings = () => AREA_CODES.flatMap((c) => ringsOf(c).filter((r) => !nested(r, c)));
  let allB = null;
  const allBounds = () => (allB = allB || boundsOf(AREA_CODES.flatMap((c) => ringsOf(c))));
  const viewBounds = () => (view === "start" ? allBounds() : areaBounds());
  // Inside one area, the other areas stay on the map, a little dimmed, so
  // you can pan over and click one (Erik, 17 December 2026). In a postcode
  // that includes the other postcodes of the same municipality.
  const topOf = (code) => AR(code).parent || code;
  function otherCodes() {
    const top = topOf(state.area);
    const sibs = AR().parent ? districts(top).map((d) => d.code).filter((c) => c !== state.area) : [];
    return AREA_CODES.filter((c) => c !== top).concat(sibs);
  }
  const othersGeo = () =>
    view === "start"
      ? EMPTY
      : {
          type: "FeatureCollection",
          features: otherCodes().map((c, i) => ({ type: "Feature", id: i + 1, properties: { code: c }, geometry: AR(c).boundary.features[0].geometry })),
        };
  // Everything outside every area: the dark shade.
  // With 98 areas side by side the shade is worked out ahead of time
  // (js/data/housing-outside.js), as long as it was made from these areas.
  const outsideReady = () => {
    const o = Dash.HOUSING_OUTSIDE;
    return !!o && o.areas.join() === AREA_CODES.map((c) => AREA_FILES[c].replace("HOUSING_DATA_", "")).sort().join();
  };
  const outsideNow = () => (outsideReady() ? { type: "Feature", properties: {}, geometry: Dash.HOUSING_OUTSIDE.geometry } : outsideGeo(startRings(), startHoles()));
  const viewPadding = () => {
    const box = $("map");
    const small = box && box.clientWidth < 600;
    // Room above for the postcodes' labels on the start screen.
    return view === "start" ? (small ? { top: 70, bottom: 44, left: 46, right: 84 } : { top: 84, bottom: 54, left: 90, right: 104 }) : 28;
  };
  const EMPTY = { type: "FeatureCollection", features: [] };
  const WORLD = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  // Everything but the postcode(s): the dark shade outside.
  const outsideGeo = (rings, holes) => ({
    type: "Feature",
    properties: {},
    geometry: { type: "MultiPolygon", coordinates: [[WORLD].concat(rings.map((r) => r.slice().reverse()))].concat((holes || []).map((h) => [h])) },
  });
  const lineGeo = (rings, holes) => ({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: rings.concat(holes || []) } });
  // All areas as shapes, for the start screen's tint and hover.
  const areasGeo = () => ({
    type: "FeatureCollection",
    features: AREA_CODES.map((c, i) => ({ type: "Feature", id: i + 1, properties: { code: c }, geometry: AR(c).boundary.features[0].geometry })),
  });
  // Every house in all areas, as small dots on the start screen: green if
  // the household could buy it, red if not (Erik, 15 December 2026).
  const ghostsGeo = () => ({
    type: "FeatureCollection",
    features: AREA_CODES.flatMap((c) => {
      const ok = okIn(c),
        cols = { ok: verdictColour("ok"), no: verdictColour("no"), none: verdictColour(null) };
      return AR(c)
        .listings.listings.filter((l) => l.lat != null && l.lon != null)
        .map((l) => {
          const v = ok.get(l.id);
          // Over budget first, so the green ones are drawn on top.
          return { type: "Feature", properties: { code: c, color: cols[v || "none"], z: v === "ok" ? 1 : 0 }, geometry: { type: "Point", coordinates: [l.lon, l.lat] } };
        });
    }),
  });
  // Where a postcode's name sits on the start screen: on the top edge of
  // its outline, above the middle of its houses.
  function labelPoint(code) {
    const L = AR(code).listings.listings.filter((l) => l.lon != null);
    const x = avg(L.map((l) => l.lon));
    // The outline's highest point near that longitude.
    const pts = ringsOf(code).flat();
    const near = pts.filter((q) => Math.abs(q[0] - x) < 0.01);
    const y = Math.max(...(near.length ? near : pts).map((q) => q[1]));
    return [x, y];
  }
  // The paint that changes between the start screen and one postcode.
  const outsideAlpha = () => view === "start" ? 0 : parseFloat(color("--basemap-outside-alpha"));
  // The other areas: dimmed about half as much as the land outside them,
  // and less again under the pointer.
  const othersAlpha = () => (view === "start" ? 0 : ["case", ["boolean", ["feature-state", "hover"], false], 0.25, 0.55]);
  const areasFill = () => (view === "start" ? ["case", ["boolean", ["feature-state", "hover"], false], 0.48, 0.22] : 0);
  const houseRadius = () => ["case", ["boolean", ["feature-state", "hover"], false], ["+", ["get", "r"], 1.5], ["get", "r"]];

  /* The street map's base layers (land, water, roads, names), shared with
     the Housing Times Income map (js/housing-times.js). opts.hide = city
     names drawn by the page itself; opts.extra = layers to put above the
     city names (Housing's region names). */
  function baseLayers(opts) {
    opts = opts || {};
    const c = (n) => color("--basemap-" + n);
    const line = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
    const poly = ["match", ["geometry-type"], ["MultiPolygon", "Polygon"], true, false];
    const roads = (classes) => ["all", line, ["match", ["get", "class"], classes, true, false]];
    const name = ["coalesce", ["get", "name:latin"], ["get", "name"]];
    return [
      { id: "land", type: "background", paint: { "background-color": c("land") } },
      { id: "park", type: "fill", source: "omt", "source-layer": "park", filter: poly, paint: { "fill-color": c("park") } },
      { id: "wood", type: "fill", source: "omt", "source-layer": "landcover", filter: ["all", poly, ["match", ["get", "class"], ["wood", "grass"], true, false]], paint: { "fill-color": c("park") } },
      { id: "water", type: "fill", source: "omt", "source-layer": "water", filter: ["all", poly, ["!=", ["get", "brunnel"], "tunnel"]], paint: { "fill-color": c("water") } },
      { id: "coast", type: "line", source: "omt", "source-layer": "water", filter: poly, maxzoom: 11,
        paint: { "line-color": c("coast"), "line-width": 0.85, "line-opacity": 0.65 } },
      { id: "highways", type: "line", source: "omt", "source-layer": "transportation", filter: roads(["trunk", "motorway", "primary"]), maxzoom: 10,
        paint: { "line-color": c("road-edge"), "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 10, 1.6] } },
      { id: "cities", type: "symbol", source: "omt", "source-layer": "place", minzoom: opts.cityMinZoom || 6, maxzoom: 11,
        filter: ["all", ["==", ["get", "class"], "city"], ["!", ["in", ["get", "name"], ["literal", opts.hide || []]]]],
        layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-padding": 10, "text-letter-spacing": 0.04 },
        paint: { "text-color": c("label"), "text-halo-color": c("land"), "text-halo-width": 1.5 } },
    ].concat(opts.extra || [], [
      { id: "waterway", type: "line", source: "omt", "source-layer": "waterway", filter: line, paint: { "line-color": c("water"), "line-width": 1.2 } },
      {
        id: "building",
        type: "fill",
        source: "omt",
        "source-layer": "building",
        minzoom: 13,
        paint: { "fill-color": c("building"), "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 1] },
      },
      {
        id: "rail",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 12,
        filter: ["all", line, ["==", ["get", "class"], "rail"], ["!", ["has", "service"]]],
        paint: { "line-color": c("road-edge"), "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1, 18, 3], "line-dasharray": [3, 2] },
      },
      {
        id: "path",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 15,
        filter: roads(["path"]),
        paint: { "line-color": c("road-edge"), "line-width": 0.8, "line-dasharray": [2, 2] },
      },
      {
        id: "road-minor",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 11,
        filter: roads(["minor", "service", "track"]),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": c("road"), "line-width": ["interpolate", ["exponential", 1.55], ["zoom"], 12, 0.6, 15, 3, 18, 12] },
      },
      {
        id: "road-major-edge",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 10,
        filter: roads(["primary", "secondary", "tertiary", "trunk", "motorway"]),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": c("road-edge"), "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 10, 1.5, 15, 7, 18, 22] },
      },
      {
        id: "road-major",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 10,
        filter: roads(["primary", "secondary", "tertiary", "trunk", "motorway"]),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": c("road"), "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 10, 0.8, 15, 5, 18, 18] },
      },
      {
        id: "road-names",
        type: "symbol",
        source: "omt",
        "source-layer": "transportation_name",
        minzoom: 14.5,
        filter: ["all", line, ["match", ["get", "class"], ["primary", "secondary", "tertiary", "trunk", "minor"], true, false]],
        layout: { "symbol-placement": "line", "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 10.5, "text-letter-spacing": 0.02 },
        paint: { "text-color": c("label"), "text-halo-color": c("land"), "text-halo-width": 1.4 },
      },
      {
        id: "places",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        minzoom: 11,
        filter: ["match", ["get", "class"], ["suburb", "neighbourhood", "quarter", "village", "town", "hamlet"], true, false],
        layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-transform": "uppercase", "text-letter-spacing": 0.14, "text-max-width": 8 },
        paint: { "text-color": c("place"), "text-halo-color": c("land"), "text-halo-width": 1.6, "text-opacity": 0.8 },
      },
    ]);
  }

  /* The street map's style: OpenFreeMap streets and regional labels. */
  function mapStyle() {
    const c = (n) => color("--basemap-" + n);
    const fade = (ms) => ({ duration: ms, delay: 0 });
    return {
      version: 8,
      glyphs: GLYPHS,
      sources: {
        omt: { type: "vector", url: TILES, attribution: ATTRIBUTION },
        regions: { type: "geojson", data: {
          type: "FeatureCollection",
          features: [
            ["Kattegat", 11.39, 56.89], ["Jutland", 9.16, 56.25], ["Zealand", 11.78, 55.55],
            ["Sweden", 14.06, 56.83], ["Funen", 10.36, 55.28],
          ].map(([label, lon, lat]) => ({
            type: "Feature", properties: { label }, geometry: { type: "Point", coordinates: [lon, lat] },
          })),
        } },
        outside: { type: "geojson", data: outsideNow() },
        others: { type: "geojson", data: othersGeo() },
        area: { type: "geojson", data: lineGeo(areaRings(), areaHoles()) },
        areas: { type: "geojson", data: areasGeo() },
        ghosts: { type: "geojson", data: ghostsGeo() },
        houses: { type: "geojson", data: view === "start" ? EMPTY : housesGeojson() },
      },
      layers: [
        ...baseLayers({ hide: ["København", "Aalborg", "Aarhus", "Århus"], extra: [
        {
          id: "regions",
          type: "symbol",
          source: "regions",
          maxzoom: 9,
          layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-transform": "uppercase", "text-size": 11, "text-letter-spacing": 0.28 },
          paint: {
            "text-color": ["case", ["==", ["get", "label"], "Kattegat"], c("sea-name"), c("place")],
            "text-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, 0.8, 9, 0],
          },
        },
        ] }),
        // Everything outside the postcode is shaded dark, names too, so it
        // stands out as the only area in play; it gets a thin ink outline.
        // On the start screen all areas are tinted green and outlined,
        // with every house as a small grey dot.
        { id: "outside", type: "fill", source: "outside", paint: { "fill-color": c("outside"), "fill-opacity": outsideAlpha(), "fill-opacity-transition": fade(1100) } },
        { id: "others-fill", type: "fill", source: "others", paint: { "fill-color": c("outside"), "fill-opacity": ["*", outsideAlpha(), othersAlpha()], "fill-opacity-transition": fade(600) } },
        { id: "others-line", type: "line", source: "others", paint: { "line-color": color("--accent"), "line-width": 1, "line-opacity": view === "start" ? 0 : ["case", ["boolean", ["feature-state", "hover"], false], 0.9, 0.35], "line-opacity-transition": fade(600) } },
        { id: "areas-fill", type: "fill", source: "areas", paint: { "fill-color": color("--accent"), "fill-opacity": areasFill(), "fill-opacity-transition": fade(500) } },
        { id: "areas-line", type: "line", source: "areas", paint: { "line-color": color("--accent"), "line-width": 2, "line-opacity": view === "start" ? 1 : 0, "line-opacity-transition": fade(500) } },
        { id: "area-line", type: "line", source: "area", paint: { "line-color": color("--accent"), "line-width": 1.8, "line-opacity": view === "start" ? 0 : 0.85, "line-opacity-transition": fade(900) } },
        { id: "ghosts", type: "circle", source: "ghosts", ...(view === "start" ? {} : { filter: ["!=", ["get", "code"], state.area] }), layout: { "circle-sort-key": ["get", "z"] }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 2, 9, 2.6, 12, 3.6], "circle-color": ["get", "color"], "circle-opacity": view === "start" ? GHOST_ALPHA : OTHER_GHOST_ALPHA, "circle-opacity-transition": fade(600) } },
        // The picked house: a ring in ink.
        {
          id: "house-ring",
          type: "circle",
          source: "houses",
          filter: ["==", ["get", "sel"], 1],
          paint: { "circle-radius": ["+", ["get", "r"], 5], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": color("--text"), "circle-stroke-width": 2 },
        },
        {
          id: "houses",
          type: "circle",
          source: "houses",
          paint: {
            "circle-radius": houseRadius(),
            "circle-color": ["get", "color"],
            "circle-stroke-color": color("--plot"),
            "circle-stroke-width": 1.5,
          },
        },
      ],
    };
  }

  function loadLib() {
    if (window.maplibregl) return Promise.resolve();
    if (loadLib.p) return loadLib.p;
    loadLib.p = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = LIB_CSS;
      document.head.append(css);
      const s = document.createElement("script");
      s.src = LIB_JS;
      s.onload = () => (window.maplibregl ? resolve() : reject(new Error("no map library")));
      s.onerror = () => reject(new Error("the map library didn't load"));
      document.head.append(s);
    });
    loadLib.p.catch(() => (loadLib.p = null));
    return loadLib.p;
  }

  function hasWebGL() {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch (e) {
      return false;
    }
  }

  function mapNote(text) {
    const n = $("map-note");
    if (!n) return;
    n.hidden = !text;
    n.textContent = text || "";
  }

  function startMap() {
    if (mapState === "loading" || mapState === "ready") return;
    if (!hasWebGL()) {
      mapState = "failed";
      mapNote("This browser can't draw the map (it needs WebGL). Try a browser with WebGL enabled.");
      return;
    }
    mapState = "loading";
    const gen = mapGen;
    loadLib()
      .then(() => {
        const box = $("map");
        if (!box || gen !== mapGen) return;
        map = new maplibregl.Map({
          container: box,
          style: mapStyle(),
          bounds: viewBounds(),
          fitBoundsOptions: { padding: viewPadding() },
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxZoom: 18,
          minZoom: 5,
          // Lets the download button copy the map.
          canvasContextAttributes: { preserveDrawingBuffer: true },
          preserveDrawingBuffer: true,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
        map.addControl(new maplibregl.ScaleControl({ maxWidth: 90 }), "bottom-right");
        mapMode = document.documentElement.dataset.mode || "";
        mapArea = state.area;
        wireMap();
        // The page may have changed while the map loaded.
        map.on("load", () => applyViewInstant());
        // Until someone moves the map, keep the area in view when the box changes size.
        map.on("dragstart", () => (mapTouched = true));
        map.on("wheel", () => (mapTouched = true));
        map.on("zoomend", regroupMarkers);
        new ResizeObserver(() => {
          if (!map || !box.isConnected) return;
          map.resize();
          if (!mapTouched && !selectedId && !map.isMoving()) map.fitBounds(viewBounds(), { padding: viewPadding(), duration: 0 });
        }).observe(box);
        mapState = "ready";
      })
      .catch((err) => {
        if (gen !== mapGen) return;
        mapState = "failed";
        mapNote("The map couldn't load (" + err.message + "). Try a browser with WebGL enabled.");
      });
  }

  let hoverId = null;
  function wireMap() {
    const tip = $("tip");
    const north = $("north");
    map.on("rotate", () => { north.style.transform = "rotate(" + -map.getBearing() + "deg)"; });
    const setHover = (fid) => {
      if (hoverId != null) map.setFeatureState({ source: "houses", id: hoverId }, { hover: false });
      hoverId = fid;
      if (fid != null) map.setFeatureState({ source: "houses", id: fid }, { hover: true });
    };
    map.on("mousemove", "houses", (e) => {
      const f = e.features && e.features[0];
      if (!f) return;
      map.getCanvas().style.cursor = "pointer";
      setHover(f.id);
      const l = byId(f.properties.id);
      tip.innerHTML = tipHtml(l);
      tip.hidden = false;
      const w = map.getContainer().clientWidth;
      const x = e.point.x,
        y = e.point.y;
      tip.style.left = Math.min(Math.max(8, x - tip.offsetWidth / 2), w - tip.offsetWidth - 8) + "px";
      tip.style.top = (y - tip.offsetHeight - 16 < 4 ? y + 18 : y - tip.offsetHeight - 16) + "px";
    });
    map.on("mouseleave", "houses", () => {
      map.getCanvas().style.cursor = "";
      setHover(null);
      tip.hidden = true;
    });
    map.on("click", "houses", (e) => {
      const f = e.features && e.features[0];
      if (f) openHouse(f.properties.id, { fly: false });
    });
    // The start screen: point at a postcode to light it up, click to fly in.
    map.on("mousemove", "areas-fill", (e) => {
      if (view !== "start") return;
      const f = e.features && e.features[0];
      map.getCanvas().style.cursor = f ? "pointer" : "";
      setAreaHover(f ? f.properties.code : null);
    });
    map.on("mouseleave", "areas-fill", () => {
      if (view !== "start") return;
      map.getCanvas().style.cursor = "";
      setAreaHover(null);
    });
    map.on("click", "areas-fill", (e) => {
      const f = e.features && e.features[0];
      if (view === "start" && f) goToArea(f.properties.code);
    });
    // Inside an area: point at another area to light it up, click to go there.
    map.on("mousemove", "others-fill", (e) => {
      if (view !== "area") return;
      if (map.queryRenderedFeatures(e.point, { layers: ["houses"] }).length) return;
      const f = e.features && e.features[e.features.length - 1];
      if (!f) return;
      map.getCanvas().style.cursor = "pointer";
      setOtherHover(f.id);
      const R = AR(f.properties.code);
      tip.innerHTML = "<b>" + esc(R.full) + "</b><span>" + num(R.listings.listings.length) + " " + things(R) + " for sale · click to open</span>";
      tip.hidden = false;
      const w = map.getContainer().clientWidth;
      tip.style.left = Math.min(Math.max(8, e.point.x - tip.offsetWidth / 2), w - tip.offsetWidth - 8) + "px";
      tip.style.top = (e.point.y - tip.offsetHeight - 16 < 4 ? e.point.y + 18 : e.point.y - tip.offsetHeight - 16) + "px";
    });
    map.on("mouseleave", "others-fill", () => {
      if (view !== "area") return;
      map.getCanvas().style.cursor = "";
      setOtherHover(null);
      tip.hidden = true;
    });
    map.on("click", "others-fill", (e) => {
      if (view !== "area" || map.queryRenderedFeatures(e.point, { layers: ["houses"] }).length) return;
      const f = e.features && e.features[e.features.length - 1];
      if (!f) return;
      tip.hidden = true;
      goToArea(f.properties.code);
    });
    map.on("error", (e) => {
      // Tiles that can't load (offline): the houses still show on plain paper.
      if (e && e.sourceId === "omt") mapNote("The street map couldn't load right now; the homes are still shown.");
    });
  }

  function refreshMap() {
    if (!map || mapState !== "ready") return;
    const mode = document.documentElement.dataset.mode || "";
    if (mode !== mapMode) {
      mapMode = mode;
      map.setStyle(mapStyle(), { diff: true });
      return;
    }
    const src = map.getSource("houses");
    if (src) src.setData(view === "start" ? EMPTY : housesGeojson());
    // The start screen's dots follow the household too.
    const g = map.getSource("ghosts");
    if (g && view === "start") g.setData(ghostsGeo());
  }

  function fitArea() {
    if (map) map.fitBounds(viewBounds(), { padding: viewPadding(), duration: Dash.motion && Dash.motion.reduced() ? 0 : 600 });
  }

  function tipHtml(l) {
    const r = compute().get(l.id);
    const res = r && r.res;
    const status = res ? (res.ok ? '<span class="hs-up">You could buy it</span>' : '<span class="hs-down">You couldn\'t buy it</span>') : "";
    return (
      "<b>" + esc(l.adresse) + "</b>" +
      "<span>" + (res ? mio(res.price) + " expected" : "Price unknown") + (l.m2 ? " · " + l.m2 + " m²" : "") + "</span>" +
      (res && r.req ? "<span>Needs " + kr(r.req / 12) + " a month</span>" : "") +
      status
    );
  }

  function mapKpis() {
    const r = compute();
    const all = LIST().map((l) => r.get(l.id)).filter((x) => x && x.res);
    const ok = all.filter((x) => x.res.ok).length;
    const rows = ranked();
    const med = median(rows.map((x) => x.req));
    const inc = incomeYear();
    const sale = lastSale(AR());
    return [
      { label: "Within budget", value: num(ok) + " of " + num(all.length), tone: ok ? "is-up" : "is-down", meta: kr(inc / 12) + "/month before tax" },
      { label: "Typical " + thing() + " needs", value: med ? kr(med / 12) : "–", meta: "Monthly income before tax" },
      { label: "Your income", value: pctTxt(M().percentil(inc, A())).replace(" percentile", ""), meta: "Percentile among Danish families" },
      { label: "Average sale price", value: num(sale.v) + " kr/m²", meta: MR().short + (AR().parent && !AR().own ? " citywide" : "") + " · " + quarterName(sale.q) },
    ];
  }
  const quarterName = (q) => String(q).replace(/(\d{4})K(\d)/, "Q$2 $1");

  function updateMapPage(changingArea = false) {
    const page = pages.map;
    if (!page) return;
    const start = view === "start";
    const R = AR();
    page.querySelector(".hs-map-page").classList.toggle("is-start", start);
    if (!start || leftHousing) page.querySelector(".hs-map-page").classList.remove("is-editing");
    // The switch is drawn again: Copenhagen brings its postcode row with it.
    const row = page.querySelector(".hs-area-row"),
      had = row.contains(document.activeElement) && (document.activeElement.matches("[data-area-select]") ? "select" : document.activeElement.dataset.value);
    row.innerHTML = areaSwitchHtml("map").replace(/^<div class="hs-area-row">|<\/div>$/g, "");
    if (had) (row.querySelector(had === "select" ? "[data-area-select]" : 'button[data-value="' + had + '"]') || row.querySelector('button[aria-pressed="true"]') || {}).focus?.({ preventScroll: true });
    const counts = start && AREA_CODES.map(canBuyIn);
    page.querySelector('[data-kpis="map"]').innerHTML = (start ? startKpis(counts) : mapKpis()).map(kpiHtml).join("");
    const fit = $("map-fit"),
      fitLabel = start ? "Show all areas" : "Show all of " + R.short;
    fit.setAttribute("aria-label", fitLabel);
    fit.title = fitLabel;
    const dot = (label, c, ring) => '<span><svg class="sg-key bm-dot-key" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="' + (ring ? 4 : 5) + '" style="fill:' + c + (ring ? ";fill-opacity:0.25;stroke:" + c + ';stroke-width:2"' : '"') + "/></svg>" + esc(label) + "</span>";
    if (start) {
      const n = AREA_CODES.reduce((t, c) => t + AR(c).listings.listings.length, 0);
      const areas = AREA_CODES.map((c) => AR(c));
      $("map-title").textContent = "Homes for sale in Denmark";
      $("map-sub").textContent = num(n) + " listings across " + areas.length + " areas · " + startWhen();
      $("map-legend").innerHTML = dot("Within budget", verdictColour("ok")) + dot("Over budget", verdictColour("no")) + dot("Area", color("--accent"), true);
      $("map").setAttribute("aria-label", "Map of " + andList(areas.map((R) => R.full)) + " with the " + n + " " + allThings() + " for sale");
      $("pick-list").innerHTML = pickListHtml(counts);
      $("map-source").innerHTML = sourceHtml([{ text: "Boligsiden and the estate agents' own sites, " + startWhen() }, { text: "Average sale prices, " + quarterName(R.kvartaler.slice(-1)[0]) + " (Finans Danmark BM010/BM011)", url: SRC.fd.url }, SRC.model], "", true);
    } else {
      const n = LIST().length;
      const villas = LIST().filter((l) => /villa/i.test(l.type || "")).length;
      $("map-title").textContent = R.full;
      $("map-sub").textContent = num(n) + " " + things() + (R.kind === "house" ? " (" + villas + " detached, " + (n - villas) + " terraced)" : "") +
        " · Select a home for the full calculation.";
      $("map-legend").innerHTML = legendHtml();
      $("map").setAttribute("aria-label", "Map of the " + n + " " + things() + " for sale in " + R.full);
      $("map-source").innerHTML = sourceHtml([SRC.listings, SRC.model].concat(R.parent && R.boundary !== AR(R.parent).boundary ? [{ text: "Postcode outline: DAWA (Danish Agency for Data Supply), 2017, via the Internet Archive" }] : []), "Expected price = asking price minus the typical discount in " + MR().short + " (" + nf1.format(A().afslag.median_pct) + "%). A guide, not financial advice: ask your bank.", true);
      if (selectedId) renderHouse(selectedId);
    }
    if (!changingArea) refreshMap();
  }

  /* ---------- Flying between the start screen and a postcode ---------- */

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduced = () => !!(Dash.motion && Dash.motion.reduced());

  let otherHover = null;
  function setOtherHover(id) {
    if (otherHover === id || !map || !map.getSource("others")) return (otherHover = id);
    if (otherHover != null) map.setFeatureState({ source: "others", id: otherHover }, { hover: false });
    if (id != null) map.setFeatureState({ source: "others", id }, { hover: true });
    otherHover = id;
  }

  function setAreaHover(code) {
    if (areaHover === code) return;
    if (map && map.getSource("areas")) {
      if (areaHover) map.setFeatureState({ source: "areas", id: AREA_CODES.indexOf(areaHover) + 1 }, { hover: false });
      if (code) map.setFeatureState({ source: "areas", id: AREA_CODES.indexOf(code) + 1 }, { hover: true });
    }
    areaHover = code;
    document.querySelectorAll(".hs-pick-area, .hs-pin-btn").forEach((el) => el.dataset.code && el.classList.toggle("is-hover", el.dataset.code === code));
  }

  // The postcodes' names on the start screen's map, as buttons.
  function addMarkers(quiet) {
    removeMarkers(true);
    if (!map || view !== "start" || !window.maplibregl) return;
    const groups = pinGroups();
    markerKey = groups.map((g) => g.join("+")).join("|");
    markers = groups.map((g, i) => {
      const el = document.createElement("div");
      el.className = "hs-pin" + (quiet ? " is-quiet" : "");
      el.style.setProperty("--i", i);
      // More than three close together: one pin that zooms in on them.
      if (g.length > PIN_STACK_MAX) {
        const big = g[0];
        const count = num(g.reduce((t, c) => t + AR(c).listings.listings.length, 0));
        el.innerHTML = `<div class="hs-pin-stack"><button type="button" class="hs-pin-btn hs-pin-group" aria-label="${esc(AR(big).town)} and ${g.length - 1} more areas, ${count} homes for sale. Zoom in">
          <b>${esc(AR(big).town)} <i>+${g.length - 1} areas</i></b><span>${count}</span></button></div>`;
        const b = el.querySelector("button");
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          zoomToGroup(g);
        });
        b.addEventListener("mouseenter", () => setGroupHover(g));
        b.addEventListener("mouseleave", () => setGroupHover(null));
        b.addEventListener("focus", () => setGroupHover(g));
        b.addEventListener("blur", () => setGroupHover(null));
        return new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(labelPoint(g[0])).addTo(map);
      }
      el.innerHTML = '<div class="hs-pin-stack">' + g.map((c) => {
        const R = AR(c), count = num(R.listings.listings.length);
        return `<button type="button" class="hs-pin-btn" data-code="${esc(c)}" aria-label="${esc(R.full)}, ${count} ${things(R)} for sale">
          <b>${esc(R.town)}</b><span>${count}</span></button>`;
      }).join("") + "</div>";
      el.querySelectorAll(".hs-pin-btn").forEach((b) => {
        const c = b.dataset.code;
        b.classList.toggle("is-hover", c === areaHover);
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          goToArea(c);
        });
        b.addEventListener("focus", () => setAreaHover(c));
        b.addEventListener("blur", () => setAreaHover(null));
        b.addEventListener("mouseenter", () => setAreaHover(c));
        b.addEventListener("mouseleave", () => setAreaHover(null));
      });
      return new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(labelPoint(g[0])).addTo(map);
    });
  }
  // A group of close areas: zoom in until their names have room. If the
  // outlines already fit at this zoom, go two steps closer instead.
  const PIN_STACK_MAX = 3;
  const BIG_CITIES = ["kbh", "aarhus", "odense", "aalborg"];
  function zoomToGroup(g) {
    setGroupHover(null);
    const b = boundsOf(g.flatMap((c) => ringsOf(c)));
    const cam = map.cameraForBounds(b, { padding: 60 });
    const zoom = Math.max(cam ? cam.zoom : 0, map.getZoom() + 2);
    map.easeTo({ center: cam ? cam.center : map.getCenter(), zoom: Math.min(zoom, 13), duration: reduced() ? 0 : 700, essential: true });
  }
  let groupHover = [];
  function setGroupHover(g) {
    if (!map || !map.getSource("areas")) return;
    groupHover.forEach((c) => map.setFeatureState({ source: "areas", id: AREA_CODES.indexOf(c) + 1 }, { hover: false }));
    groupHover = g || [];
    groupHover.forEach((c) => map.setFeatureState({ source: "areas", id: AREA_CODES.indexOf(c) + 1 }, { hover: true }));
  }
  // Areas whose names would sit on top of each other at this zoom (the four
  // around Copenhagen, seen from the whole country) share one stacked pin.
  function pinGroups() {
    // The four big cities lead, then the areas with most homes: each area joins the first leader whose name is
    // too close to its own, or leads a pin of its own. Leaders never chain,
    // so a group stays around one town.
    const pt = new Map(AREA_CODES.map((c) => [c, map.project(labelPoint(c))]));
    const size = (c) => (BIG_CITIES.includes(c) ? 1e6 - BIG_CITIES.indexOf(c) : AR(c).listings.listings.length);
    const groups = [];
    AREA_CODES.slice().sort((a, b) => size(b) - size(a)).forEach((c) => {
      const p = pt.get(c);
      const g = groups.find((x) => Math.abs(pt.get(x[0]).x - p.x) < 170 && Math.abs(pt.get(x[0]).y - p.y) < 82);
      if (g) g.push(c);
      else groups.push([c]);
    });
    // Stacks read north to south, like the list.
    return groups.map((g) => [g[0]].concat(g.slice(1).sort((a, b) => AREA_CODES.indexOf(a) - AREA_CODES.indexOf(b))));
  }
  function regroupMarkers() {
    if (!map || view !== "start" || !markers.length) return;
    if (pinGroups().map((g) => g.join("+")).join("|") !== markerKey) addMarkers(true);
  }
  function removeMarkers(now) {
    const old = markers;
    markers = [];
    old.forEach((m) => {
      if (now || reduced()) return m.remove();
      m.getElement().classList.add("is-leaving");
      setTimeout(() => m.remove(), 260);
    });
  }

  // Start screen or postcode: the paint that differs, fading by itself.
  function setPaints() {
    const s = view === "start";
    map.setPaintProperty("outside", "fill-opacity", outsideAlpha());
    map.setPaintProperty("areas-fill", "fill-opacity", areasFill());
    map.setPaintProperty("areas-line", "line-opacity", s ? 1 : 0);
    map.setPaintProperty("area-line", "line-opacity", s ? 0 : 0.85);
    map.setPaintProperty("ghosts", "circle-opacity", s ? GHOST_ALPHA : OTHER_GHOST_ALPHA);
    map.setPaintProperty("others-fill", "fill-opacity", ["*", outsideAlpha(), othersAlpha()]);
    map.setPaintProperty("others-line", "line-opacity", s ? 0 : ["case", ["boolean", ["feature-state", "hover"], false], 0.9, 0.35]);
    // Inside an area its own homes are the big dots; the small ones are the other areas'.
    map.setFilter("ghosts", s ? null : ["!=", ["get", "code"], state.area]);
    map.getSource("others").setData(othersGeo());
    setOtherHover(null);
  }

  // The houses grow from nothing, the middle ones first (b from 0 to 1).
  function setBloom(b) {
    const d = ["-", b, ["get", "delay"]];
    map.setPaintProperty("houses", "circle-radius", ["interpolate", ["linear"], d, 0, 0, 0.16, AR().dotR + 3.5, 0.3, AR().dotR]);
    map.setPaintProperty("houses", "circle-stroke-width", ["interpolate", ["linear"], d, 0, 0, 0.04, 1.5]);
  }
  function endBloom() {
    map.setPaintProperty("houses", "circle-radius", houseRadius());
    map.setPaintProperty("houses", "circle-stroke-width", 1.5);
  }
  function animateBloom(token, wait, ms, from, to, done) {
    const t0 = performance.now() + wait;
    const step = (now) => {
      if (token !== flight || !map) return;
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      setBloom(from + (to - from) * t);
      if (t < 1) requestAnimationFrame(step);
      else if (done) done();
    };
    requestAnimationFrame(step);
  }

  // The postcode's number, big over the map while it flies in.
  function stamp(R) {
    const el = $("stamp");
    if (!el || reduced()) return;
    el.innerHTML = "<b>" + esc(R.tag) + "</b><span>" + esc(R.town) + "</span>";
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        { opacity: 0, letterSpacing: "0.5em", transform: "translateY(10px)" },
        { opacity: 1, letterSpacing: "0.12em", transform: "none", offset: 0.25 },
        { opacity: 1, letterSpacing: "0.08em", transform: "none", offset: 0.7 },
        { opacity: 0, letterSpacing: "0.04em", transform: "translateY(-8px)" },
      ],
      { duration: 1150, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }

  // The parts of the page that change with the view slide in one by one.
  function swapIn() {
    const page = pages.map;
    if (!page || reduced()) return;
    const els = [...page.querySelectorAll(".kpis .kpi"), page.querySelector(".hs-map-card .card-title"), $("map-legend")];
    els.forEach((el, i) =>
      el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 80 + i * 55, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "backwards" })
    );
  }

  // Puts the street map straight into the current view (no flying).
  function applyViewInstant() {
    if (!map || !map.getSource("outside")) return;
    flight++;
    map.stop();
    mapArea = state.area;
    map.getSource("outside").setData(outsideNow());
    map.getSource("ghosts").setData(ghostsGeo());
    map.getSource("area").setData(lineGeo(areaRings(), areaHoles()));
    map.getSource("houses").setData(view === "start" ? EMPTY : housesGeojson());
    endBloom();
    setPaints();
    const cam = map.cameraForBounds(viewBounds(), { padding: viewPadding(), bearing: 0 });
    if (cam) map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0 });
    if (view === "start") addMarkers();
    else removeMarkers(true);
    mapTouched = false;
  }

  // Into one postcode: the other goes dark, the camera swoops in at a tilt
  // and straightens up, and the houses bloom out from the middle.
  function flyToArea() {
    if (!map || !map.getSource("outside")) return;
    const token = ++flight;
    map.stop();
    const R = AR();
    mapArea = R.code;
    removeMarkers();
    setAreaHover(null);
    map.getSource("outside").setData(outsideNow());
    map.getSource("ghosts").setData(ghostsGeo());
    map.getSource("area").setData(lineGeo(areaRings(), areaHoles()));
    setPaints();
    const cam = map.cameraForBounds(areaBounds(), { padding: viewPadding(), bearing: 0 });
    if (reduced() || !cam) {
      map.getSource("houses").setData(housesGeojson());
      endBloom();
      if (cam) map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0 });
      mapTouched = false;
      return;
    }
    setBloom(0);
    map.getSource("houses").setData(housesGeojson());
    stamp(R);
    map.flyTo({ center: cam.center, zoom: cam.zoom - 0.5, pitch: 28, bearing: R.bearing || -14, duration: 1050, curve: 1.42, essential: true });
    map.once("moveend", () => {
      if (token !== flight) return;
      map.easeTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0, duration: 600, easing: easeInOut, essential: true });
      map.once("moveend", () => token === flight && (mapTouched = false));
    });
    animateBloom(token, 720, 880, 0, 1, () => token === flight && endBloom());
  }

  // Back out to all areas: the houses shrink away and the camera rises.
  function flyToStart() {
    if (!map || !map.getSource("outside")) return;
    const token = ++flight;
    map.stop();
    map.getSource("outside").setData(outsideNow());
    map.getSource("ghosts").setData(ghostsGeo());
    setPaints();
    const cam = map.cameraForBounds(startBounds(), { padding: viewPadding(), bearing: 0 });
    const clear = () => token === flight && (map.getSource("houses").setData(EMPTY), endBloom());
    if (reduced() || !cam) {
      clear();
      if (cam) map.jumpTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0 });
      addMarkers();
      mapTouched = false;
      return;
    }
    animateBloom(token, 0, 500, 1, 0, clear);
    map.flyTo({ center: cam.center, zoom: cam.zoom, pitch: 0, bearing: 0, duration: 1000, curve: 1.3, essential: true });
    map.once("moveend", () => {
      if (token !== flight) return;
      addMarkers();
      mapTouched = false;
    });
  }
  const startBounds = allBounds;

  function goToArea(code) {
    code = areaCode(code);
    if (view === "area" && code === state.area && mapArea === code) return;
    const fromOverview = view === "start";
    closeHouseNow();
    view = "area";
    if (code !== state.area) {
      state.area = code;
      save();
      resultsKey = "";
      dropAreaPages();
    }
    updateMapPage(true);
    // The map shares its height with the panel, which changes when an area opens.
    if (map) map.resize();
    flyToArea();
    if (fromOverview) {
      pages.map.querySelector(".hs-area-row [data-area-select]").focus({ preventScroll: true });
      const box = $("map-wrap").getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) $("map-wrap").scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    }
    swapIn();
  }

  function goToStart() {
    if (view === "start") return;
    closeHouseNow();
    view = "start";
    updateMapPage(true);
    if (map) map.resize();
    pages.map.querySelector('.hs-pick-area[data-code="' + (AR().parent || AR().code) + '"]')?.focus({ preventScroll: true });
    flyToStart();
    swapIn();
  }

  // Shuts the house drawer at once (switching area or view).
  function closeHouseNow() {
    const drawer = $("drawer");
    if (drawer) {
      drawer.classList.remove("is-open");
      drawer.hidden = true;
    }
    selectedId = null;
    hoverId = null;
    // The open house left room for the drawer on the right.
    if (map) map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 });
  }

  // The other tabs are built for one postcode: drop them, they are built
  // again for the new one when opened.
  function dropAreaPages() {
    destroyCharts();
    ["income", "market"].forEach((k) => {
      if (!pages[k]) return;
      pages[k].remove();
      delete pages[k];
    });
  }

  /* ---------- The house drawer ---------- */

  function openHouse(id, opts) {
    selectedId = id;
    const drawer = $("drawer");
    const home = $("map-wrap");
    if (drawer.parentElement !== home) home.append(drawer);
    renderHouse(id);
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add("is-open"));
    $("drawer-body").scrollTop = 0;
    const l = byId(id);
    $("drawer-label").textContent = l ? l.adresse : cap(thing());
    if (map) {
      const src = map.getSource("houses");
      if (src) src.setData(housesGeojson());
      // Centre the house in the part of the map the drawer doesn't cover.
      const right = drawer.offsetWidth;
      if (opts && opts.fly && l)
        map.easeTo({ center: [l.lon, l.lat], zoom: Math.max(map.getZoom(), 14.5), padding: { right, left: 0, top: 0, bottom: 0 }, duration: Dash.motion && Dash.motion.reduced() ? 0 : 700 });
    }
    if (opts && opts.focus) $("drawer-close").focus({ preventScroll: true });
  }

  function closeHouse() {
    if (!selectedId) return;
    const back = selectedId;
    selectedId = null;
    const drawer = $("drawer");
    drawer.classList.remove("is-open");
    setTimeout(() => {
      if (selectedId || !$("map-wrap")) return;
      drawer.hidden = true;
      if (drawer.parentElement !== $("map-wrap")) $("map-wrap").append(drawer);
    }, Dash.motion && Dash.motion.reduced() ? 0 : 220);
    if (map && map.getSource("houses")) {
      map.getSource("houses").setData(housesGeojson());
      map.easeTo({ padding: { right: 0, left: 0, top: 0, bottom: 0 }, duration: 0 });
    }
    // Back to the map, for keyboards.
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest("#hs-drawer") && map) map.getCanvas().focus({ preventScroll: true });
  }

  // The loan for the part of the 5% down payment that savings don't cover.
  const downLoanName = () => "Down-payment loan, " + nf2.format(v(A().udbetaling.laan.rente_pct)) + "%, " + v(A().udbetaling.laan.loebetid_aar) + " years";

  const row = (label, value, cls, note) =>
    '<div class="hs-row' + (cls ? " " + cls : "") + '"><dt>' + label + (note ? '<small>' + note + "</small>" : "") + "</dt><dd>" + value + "</dd></div>";

  function renderHouse(id) {
    const l = byId(id);
    const body = $("drawer-body");
    if (!l || !body) return;
    const x = compute().get(id);
    const hh = household(),
      o = loanOpts();
    const photo = l.billede
      ? '<img src="' + esc(l.billede) + '" alt="' + esc(l.adresse) + '" referrerpolicy="no-referrer" loading="lazy">'
      : "";
    const head =
      '<div class="hs-photo">' + photo + '<span class="hs-photo-none">No photo</span></div>' +
      '<div class="hs-house-head">' +
      (x && x.res ? '<span class="hs-badge ' + (x.res.ok ? "is-ok" : "is-no") + '">' + (x.res.ok ? "You could buy it" : "You couldn't buy it") + "</span>" : "") +
      '<h3 id="hs-house-title">' + esc(l.adresse) + "</h3>" +
      '<p class="hs-house-loc">' + esc(l.postnr || "") + " " + esc(l.by || "") + " · " + typeName(l.type) + "</p></div>";
    if (!x || !x.res) {
      body.innerHTML = head + '<p class="hs-p">The asking price is unknown, so it can\'t be worked out.</p>' + listingLink(l);
      wirePhoto(body);
      return;
    }
    const res = x.res,
      C = res.checks,
      fin = res.fin,
      md = res.md,
      cp = fin.costParts;
    const kvm = l.m2 ? res.udbudspris / l.m2 : null;
    const unknown = (val, s) => (val == null || val === "" ? "unknown" : val + (s || ""));
    const fact = (label, value) => "<div><span>" + label + "</span><b>" + value + "</b></div>";
    const check = (ok, label, value) =>
      '<li class="' + (ok ? "is-ok" : "is-no") + '"><span class="hs-check-mark" aria-hidden="true">' + (ok ? "✓" : "✕") + "</span><span>" + label +
      '</span><span class="hs-check-value">' + value + '</span><span class="visually-hidden">' + (ok ? "passes" : "fails") + "</span></li>";
    const stress = res.stress;
    const budgetMd = (stress || res).md;
    let html =
      head +
      '<div class="hs-price"><span class="hs-big">' + mio(res.price) + '</span><span class="hs-price-note">Expected price: asking price ' + mio(l.udbudspris) +
      " minus " + nf1.format(A().afslag.median_pct) + "%, the typical discount in " + MR().short + "</span></div>" +
      '<div class="hs-facts">' +
      fact("Floor area", unknown(l.m2, " m²")) +
      fact("Per m²", kvm ? num(kvm) + " kr" : "unknown") +
      (AR().kind === "apartment" ? fact("Floor", floorOf(l.adresse)) : fact("Plot", l.grund_m2 ? num(l.grund_m2) + " m²" : "unknown")) +
      fact("Built", unknown(l.byggeaar)) +
      fact("Rooms", unknown(l.vaerelser)) +
      fact("Energy label", unknown(l.energimaerke)) +
      fact("For sale", l.liggetid_dage != null ? num(l.liggetid_dage) + " days" : "unknown") +
      fact("Owner costs", l.ejerudgift_md != null ? kr(l.ejerudgift_md) + "/mo" : "unknown") +
      fact("Listed by", esc(l.kilde || "")) +
      "</div>" +
      '<h4 class="hs-h">The bank\'s two tests</h4><ul class="hs-checks">' +
      check(C.gaeldsfaktor.ok, "Debt is at most " + nf1.format(C.gaeldsfaktor.max) + "× income", nf2.format(C.gaeldsfaktor.vaerdi) + "×") +
      check(C.raadighed.ok, "Money left each month", minus(kr(C.raadighed.vaerdi))) +
      "</ul>" +
      incomeBlock(l, x, hh, o);
    if (!res.ok) html += gapBlock(l, res, hh, o);
    html +=
      '<h4 class="hs-h">Cash needed on the day</h4><dl class="hs-rows">' +
      row("Down payment (" + v(A().udbetaling.min_pct) + "%)", kr(res.kontantbehov.udbetaling), "", fin.U ? kr(fin.U) + " of it borrowed, see Loans" : "") +
      row("Land registry, deed", kr(cp.skoede)) +
      row("Land registry, mortgage", kr(cp.pantRK)) +
      (cp.pantBank ? row("Land registry, bank loan", kr(cp.pantBank)) : "") +
      row("Mortgage fees", kr(cp.laanesagsgebyr + cp.afregningsprovision)) +
      row("Total", kr(res.kontantbehov.ialt), "is-total") +
      "</dl>" +
      '<p class="hs-fine">The bond price loss (' + kr(fin.kurstab) + ") is added to the loans. Costs your equity doesn't cover are borrowed from the bank in the model.</p>" +
      '<h4 class="hs-h">Loans</h4><dl class="hs-rows">' +
      row("Mortgage, " + loanName(fin.loanSpec) + ", " + fin.loanSpec.years + " years", kr(fin.H), "", nf1.format((fin.H / res.price) * 100) + "% of the price · bond price " + nf2.format(fin.loanSpec.kurs)) +
      row("Bank loan, " + nf2.format(v(A().bank.rente_pct)) + "%, " + v(A().bank.loebetid_aar) + " years", kr(fin.B)) +
      (fin.U ? row(downLoanName(), kr(fin.U), "", "the part of the down payment your savings don't cover") : "") +
      (hh.anden ? row("Other debt", kr(hh.anden)) : "") +
      row("All debt", kr(C.gaeldsfaktor.gaeld), "is-total", nf2.format(C.gaeldsfaktor.vaerdi) + "× your income") +
      "</dl>" +
      '<h4 class="hs-h">Cost of living there, a month</h4><dl class="hs-rows">' +
      row("Mortgage, interest and repayment", kr(md.rkYdelse)) +
      row("Mortgage fee (bidrag)", kr(md.bidragMd)) +
      (fin.B ? row("Bank loan, interest and repayment", kr(md.bankYdelse)) : "") +
      (fin.U ? row("Down-payment loan, interest and repayment", kr(md.udbYdelse)) : "") +
      row(
        md.ejerudgiftKilde === "annonce" ? "Owner costs from the listing" : "Property taxes and insurance (worked out)",
        kr(md.ejerudgift),
        "",
        md.ejerudgiftKilde === "annonce" ? "property taxes, insurance and more" : "property value tax " + kr(md.skatter.ejendomsvaerdiskat / 12) + ", land tax " + kr(md.skatter.grundskyld / 12)
      ) +
      row("Upkeep (estimate)", l.m2 ? kr(md.vedligehold) : "unknown") +
      row("Before tax", kr(md.boligFoerSkat), "is-total") +
      row("Interest tax deduction", "−" + kr(md.rentefradragMd)) +
      row("After tax", kr(md.boligEfterSkat), "is-total") +
      "</dl>" +
      (stress ? '<p class="hs-fine">Stress test (God skik § 21): the budget is tested as if the loan were a 30-year fixed loan, which costs ' + kr(stress.md.boligFoerSkat) + " a month before tax.</p>" : "") +
      '<h4 class="hs-h">Money left each month</h4><dl class="hs-rows">' +
      row("Take-home pay after tax and deduction", kr(budgetMd.nettoMd)) +
      row("− Housing before tax" + (stress ? " (stress test)" : ""), kr(budgetMd.boligFoerSkat)) +
      (hh.anden ? row("− Payment on other debt (estimate)", kr(budgetMd.andenYdelse)) : "") +
      row("− Standard budget (" + v(A().raadighed.antal_voksne) + " adults, " + children(hh.boern) + ")", kr(C.raadighed.budget)) +
      row("Left over", minus(kr(C.raadighed.vaerdi)), "is-total " + (C.raadighed.ok ? "is-ok" : "is-no")) +
      "</dl>" +
      listingLink(l) +
      '<p class="hs-fine">A guide, not financial advice. Ask your bank.</p>';
    body.innerHTML = html;
    wirePhoto(body);
  }

  function wirePhoto(body) {
    const img = body.querySelector(".hs-photo img");
    if (!img) return body.querySelector(".hs-photo").classList.add("is-empty");
    img.addEventListener("error", () => body.querySelector(".hs-photo").classList.add("is-empty"), { once: true });
  }

  const listingLink = (l) => (l.url ? '<a class="hs-listing" href="' + esc(l.url) + '" target="_blank" rel="noopener">See the listing ↗</a>' : "");

  // What income the house needs, test by test, and where that sits among Danish families.
  function incomeBlock(l, x, hh, o) {
    const res = x.res,
      C = res.checks,
      K = x.K;
    const cur = res.indkomstAar;
    if (K.samlet == null) return '<p class="hs-p">Debt and budget can\'t be met with income alone.</p>';
    const req = K.samlet,
      md = (y) => y / 12;
    const incomeOk = C.gaeldsfaktor.ok && C.raadighed.ok;
    const diff = Math.abs(Math.round(md(cur - req) / 100) * 100);
    const top = (Math.max(cur, K.gaeldsfaktor, K.raadighed) / 12) * 1.12;
    const step = top > 200000 ? 50000 : top > 80000 ? 20000 : 10000;
    const maxV = Math.ceil(top / step) * step;
    const pc = (y) => Math.min(100, (md(y) / maxV) * 100).toFixed(2) + "%";
    const bar = (key, label, ok) =>
      '<div class="hs-need ' + (ok ? "is-ok" : "is-no") + '"><span class="hs-need-label">' + label + (K.afgoerende === key ? " <em>decides</em>" : "") + "</span>" +
      '<span class="hs-need-track"><span class="hs-need-bar" style="width:' + pc(K[key]) + '"></span><span class="hs-need-you" style="left:' + pc(cur) + '"></span></span>' +
      '<span class="hs-need-value">' + num(md(K[key])) + "</span></div>";
    const pCur = M().percentil(cur, A()),
      pReq = M().percentil(req, A());
    const share = 100 - pReq;
    const anchor = (pp) => (pp < 15 ? "is-start" : pp > 85 ? "is-end" : "");
    const cells = Array.from({ length: 100 }, (_, i) => '<i class="' + (i + 1 > pReq ? "is-enough" : "") + '"></i>').join("");
    return (
      '<h4 class="hs-h">Income it needs</h4>' +
      '<div class="hs-needs-head"><div><span class="hs-big hs-mid">' + kr(md(req)) + '</span><span class="hs-price-note">a month before tax, for the household (' + mio(req) + " a year). You earn " + kr(md(cur)) + ".</span></div>" +
      '<span class="hs-pill ' + (incomeOk ? "is-ok" : "is-no") + '">' + (incomeOk ? (diff ? kr(diff) + " over" : "Just enough") : kr(diff) + " short") + "</span></div>" +
      '<div class="hs-needs" role="img" aria-label="The debt test needs ' + kr(md(K.gaeldsfaktor)) + " a month, the budget test " + kr(md(K.raadighed)) + ". You earn " + kr(md(cur)) + '.">' +
      bar("gaeldsfaktor", "Debt test", C.gaeldsfaktor.ok) +
      bar("raadighed", "Budget test" + (res.stress ? ", stress-tested" : ""), C.raadighed.ok) +
      '<div class="hs-need-axis"><span></span><span class="hs-need-scale"><span' + (md(cur) / maxV < 0.15 ? ' class="is-hidden"' : "") + ">0</span>" +
      '<span class="hs-need-me" style="left:' + pc(cur) + '">▲ You</span><span' + (md(cur) / maxV > 0.7 ? ' class="is-hidden"' : "") + ">" + num(maxV) + "</span></span><span>kr/mo</span></div>" +
      "</div>" +
      (C.udbetaling.laan
        ? '<p class="hs-fine">Your savings cover ' + kr(C.udbetaling.har) + " of the " + kr(C.udbetaling.krav) + " down payment. The other " + kr(C.udbetaling.laan) + " is borrowed (" + downLoanName().toLowerCase() + "), and its payments are in the sums above.</p>"
        : "") +
      '<div class="hs-strip" role="img" aria-label="It needs an income at the ' + pctTxt(pReq) + ". You are at the " + pctTxt(pCur) + '.">' +
      '<span class="hs-strip-mark is-you ' + anchor(pCur) + '" style="left:' + pCur.toFixed(2) + '%">You · ' + pctTxt(pCur) + "</span>" +
      '<span class="hs-strip-cells">' + cells + "</span>" +
      '<span class="hs-strip-mark is-need ' + anchor(pReq) + '" style="left:' + pReq.toFixed(2) + '%">Needed · ' + pctTxt(pReq) + "</span></div>" +
      '<p class="hs-p">Each box is 1% of Danish families, poorest on the left. The green ones earn enough for this ' + thing() + ': <b>' +
      (share < 1 ? "under 1" : "about " + num(share)) + " in 100</b>.</p>"
    );
  }

  function gapBlock(l, res, hh, o) {
    const C = res.checks,
      fails = [];
    if (!C.gaeldsfaktor.ok) fails.push("debt");
    if (!C.raadighed.ok) fails.push("budget");
    const cur = res.indkomstAar;
    const incomeFails = !C.gaeldsfaktor.ok || !C.raadighed.ok;
    const req = incomeFails ? M().kraevetIndkomst(l, hh, o, A()) : cur;
    const extra = M().kraevetFrivaerdi(l, hh, o, A());
    let s = '<div class="hs-gap"><p>Fails on: <b>' + fails.join(", ") + "</b></p>";
    if (incomeFails && req != null) s += "<p>You'd need <b>" + kr((req - cur) / 12) + " more a month</b> before tax (" + kr(req - cur) + " a year), " + kr(req / 12) + " a month in all.</p>";
    else if (incomeFails) s += "<p>Debt and budget can't be met with income alone.</p>";
    if (extra != null) s += "<p>" + (incomeFails ? "Or" : "Fix:") + " <b>" + kr(extra) + " more equity</b> with the same income.</p>";
    else s += "<p>More equity alone can't fix it at your income.</p>";
    return s + "</div>";
  }

  function wireMapPage(page) {
    wireSettings(page.querySelector(".hs-settings"), onHouseholdChange);
    page.querySelector('[data-seg="colorBy"]').addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b || b.dataset.value === state.colorBy) return;
      state.colorBy = b.dataset.value;
      save();
      b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      updateMapPage();
    });
    page.querySelector(".hs-map-buttons").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-zoom]");
      if (!b || !map) return;
      if (b.dataset.zoom === "in") map.zoomIn();
      else if (b.dataset.zoom === "out") map.zoomOut();
      else fitArea();
    });
    const pick = page.querySelector(".hs-pick");
    const edit = (on) => {
      page.querySelector(".hs-map-page").classList.toggle("is-editing", on);
      $(on ? "back" : "edit").focus({ preventScroll: true });
    };
    $("edit").addEventListener("click", () => edit(true));
    $("back").addEventListener("click", () => edit(false));
    pick.addEventListener("focusin", (e) => setAreaHover(e.target.closest(".hs-pick-area")?.dataset.code || null));
    pick.addEventListener("focusout", () => setAreaHover(null));
    pick.addEventListener("click", (e) => {
      const b = e.target.closest(".hs-pick-area");
      if (!b) return;
      goToArea(b.dataset.code);
    });
    pick.addEventListener("mouseover", (e) => {
      const b = e.target.closest(".hs-pick-area");
      setAreaHover(b ? b.dataset.code : null);
    });
    pick.addEventListener("mouseleave", () => setAreaHover(null));
    $("drawer-close").addEventListener("click", closeHouse);
    if (!escWired) {
      escWired = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && selectedId && currentTopic === TABS.map) closeHouse();
      });
    }
  }

  /* ---------- Page 2: who can buy ---------- */

  const charts = new Map();
  function destroyCharts() {
    charts.forEach((c) => c.destroy());
    charts.clear();
  }

  function incomePageHtml() {
    return `
      <div class="sg-page hs-page">
        ${areaSwitchHtml("income")}
        ${introHtml(
          `How much a household must earn before tax to buy each ${thing()} in ${AR().short}, worked out with your equity, children and loan from the
          panel on the right. A Danish bank lends at most about four times a household's income and wants money left over each month, so
          the price sets the income. Few families earn that much.`
        )}
        <div class="kpis wt-kpis" data-kpis="income" aria-live="polite"></div>
        <div class="hs-layout">
          <div class="hs-col">
            <section class="card sg-card" aria-labelledby="hs-need-title">
              <div class="card-head"><div class="card-title">
                <h2 id="hs-need-title">Income each ${thing()} needs</h2>
                <p class="card-sub" id="hs-need-sub"></p>
              </div></div>
              <div class="hs-ref-row">${segmentedHtml("sort", "Sort by", [{ value: "need", label: "Income needed" }, { value: "size", label: "Size" }], state.sortBy)}</div>
              <p class="chart-legend wt-legend" id="hs-need-legend"></p>
              <div class="sg-chart" style="--sg-h:380px"><canvas id="hs-need-canvas" role="img" aria-label="Income each ${thing()} for sale needs, sorted by income needed (with your income as a line) or by floor area"></canvas></div>
              ${sourceHtml([SRC.listings, SRC.model, SRC.dst, SRC.firstBuyers], "Click a bar to open the " + thing() + " on the map.", true)}
            </section>
            <section class="card sg-card" aria-labelledby="hs-quart-title">
              <div class="card-head"><div class="card-title">
                <h2 id="hs-quart-title">Where the standard family fits in</h2>
                <p class="card-sub">The ${things()} for sale, lined up from the lowest income need to the highest and cut into four equal quarters. The marker is the standard family from the panel: a couple with one child, earning ${kr(standardMonth)} a month before tax, with ${kr(DEFAULTS.friv)} of their own money. The purple "You" line is the household typed in the panel, so you can see where your income falls.</p>
              </div></div>
              <div class="hs-quart" id="hs-quart"></div>
              ${sourceHtml([SRC.listings, SRC.model, SRC.firstBuyers], "Q1, the median and Q3 are the incomes a quarter, half and three quarters of the " + things() + " need at most (between two " + things() + ", the point between them). Prices are expected sale prices. Fixed-rate loan over 30 years.", true)}
            </section>
            <section class="card sg-card" aria-labelledby="hs-then-title">
              <div class="card-head"><div class="card-title">
                <h2 id="hs-then-title">2000 against now</h2>
                <p class="card-sub" id="hs-then-sub"></p>
              </div></div>
              <div class="hs-pairs" id="hs-then"></div>
              ${sourceHtml([{ text: "Finans Danmark " + (AR().priceTable || "BM011") }, { text: "Danmarks Statistik INDKF122 and INDKP221 (2000 and 2025)" }], "Kroner of each year (not adjusted for inflation). A typical " + thing() + " = the median floor area of the " + things() + " on the map × the average sale price per m². Loan = 95% of the price, income needed = loan ÷ 4. The debt limit of 4 is a newer rule, used here only as the same yardstick both years; interest, tax and budgets are left out.", true)}
            </section>
          </div>
          ${settingsHtml("income")}
        </div>
      </div>`;
  }

  function incomeKpis() {
    const rows = ranked();
    const med = median(rows.map((x) => x.req));
    const pMed = M().percentil(med, A());
    const share = 100 - pMed;
    const can = rows.filter((x) => x.res.ok).length;
    const young = AREA().personer_25_39["2025"];
    const y = M().antalOver(med / 2, young);
    const gf = rows.filter((x) => x.decisive === "gaeldsfaktor").length;
    return [
      { label: "Median " + thing() + " needs", value: kr(med / 12), meta: "a month before tax (" + mio(med) + " a year)" },
      { label: "Families who earn that", value: (share < 1 ? "<1" : num(share)) + " in 100", tone: "is-down", meta: "the " + pctTxt(pMed) + " of Danish families" },
      { label: "25–39s who could buy it", value: pctS(y.pct), meta: people(y.antal) + " people, with a partner on the same pay" },
      {
        label: "Held back by the debt limit",
        value: num(gf) + " of " + num(rows.length),
        meta: gf === rows.length ? things() + ": the 4× income limit, not the monthly budget, sets the income" : things() + "; for the rest the monthly budget sets the income",
      },
    ];
  }

  // Sorted by size: the bars are the floor areas, smallest to biggest,
  // green for the ones you could buy.
  function sizeSub(rows, cur, can) {
    const ok = rows.filter((x) => x.res.ok);
    return (
      num(rows.length) + " " + things() + " by floor area, from the smallest (" + rows[0].l.m2 + " m²) to the biggest (" + rows[rows.length - 1].l.m2 + " m²). With " + kr(cur) +
      " a month you could buy " + (can ? num(can) + " of them, the green ones; the biggest you could buy has " + Math.max(...ok.map((x) => x.l.m2)) + " m²." : "none of them.")
    );
  }

  function drawNeed(animate) {
    const p = Dash.chartTheme();
    const bySize = state.sortBy === "size";
    const rows = bySize ? ranked().filter((x) => x.l.m2).sort((a, b) => a.l.m2 - b.l.m2 || a.req - b.req) : ranked();
    const cur = incomeYear() / 12;
    const colourOf = (x) => verdictColour(verdict(x.res));
    const can = rows.filter((x) => x.res.ok).length;
    $("need-sub").textContent = (bySize ? sizeSub(rows, cur, can) :
      num(rows.length) + " " + things() + ", sorted by the income they need. With your household's " + kr(cur) + " a month you could buy " + can + " of them.");
    $("need-legend").innerHTML =
      '<span><i class="wt-swatch" style="background:' + verdictColour("ok") + '"></i>You could buy it</span>' +
      '<span><i class="wt-swatch" style="background:' + verdictColour("no") + '"></i>You couldn\'t</span>' +
      (bySize ? "" : '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + p.text + '" stroke-width="2"/></svg>Your income</span>');
    $("need-title").textContent = bySize ? "Floor area of each " + thing() : "Income each " + thing() + " needs";
    const canvas = $("need-canvas");
    const labels = rows.map((x) => x.l.adresse);
    const data = rows.map((x) => (bySize ? x.l.m2 : Math.round(x.req / 12)));
    const fmtK = (val) => nf.format(val / 1000) + "k";
    const youLine = {
      id: "hsYou",
      afterDatasetsDraw(chart) {
        const y = chart.scales.y.getPixelForValue(cur);
        const { left, right, top } = chart.chartArea;
        if (y < top) return;
        const ctx = chart.ctx;
        ctx.save();
        ctx.strokeStyle = p.text;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.font = "600 12px " + Dash.chartFont().family;
        ctx.fillStyle = p.text;
        ctx.textAlign = "left";
        const label = "You: " + kr(cur) + " a month";
        const w = ctx.measureText(label).width;
        ctx.fillStyle = Dash.cssColor("--plot") || p.surface;
        ctx.fillRect(left + 6, y - 20, w + 8, 16);
        ctx.fillStyle = p.text;
        ctx.fillText(label, left + 10, y - 7);
        ctx.restore();
      },
    };
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont() };
    const chart = new Chart(canvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: bySize ? "Floor area" : "Income needed",
            data,
            backgroundColor: rows.map(colourOf),
            hoverBackgroundColor: rows.map((x) => Dash.withAlpha(colourOf(x), 0.75)),
            borderWidth: 0,
            categoryPercentage: 0.86,
            barPercentage: 0.92,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animate ? { duration: 600, easing: "easeOutQuart" } : false,
        layout: { padding: { top: 8, right: 4 } },
        onHover: (e, els) => (e.native.target.style.cursor = els.length ? "pointer" : ""),
        onClick: (e, els) => {
          if (!els.length) return;
          const id = rows[els[0].index].l.id;
          showHouseOnMap(id);
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { display: false } },
          y: bySize
            ? {
                beginAtZero: true,
                grid: { color: p.grid, drawTicks: false },
                border: { display: false },
                title: { display: true, text: "Floor area, m²", color: p.textSecondary, font: Dash.chartFont() },
                ticks: { ...ticks, padding: 8, maxTicksLimit: 7, callback: (val) => nf.format(val) + " m²" },
              }
            : {
                beginAtZero: true,
                suggestedMax: cur * 1.08,
                grid: { color: p.grid, drawTicks: false },
                border: { display: false },
                title: { display: true, text: "kr a month before tax", color: p.textSecondary, font: Dash.chartFont() },
                ticks: { ...ticks, padding: 8, maxTicksLimit: 7, callback: (val) => fmtK(val) },
              },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...Dash.chartTooltipStyle(p),
            callbacks: {
              title: (items) => (items.length ? rows[items[0].dataIndex].l.adresse : ""),
              label: (item) => {
                const r = rows[item.dataIndex];
                return [" Needs " + kr(r.req / 12) + " a month (" + pctTxt(M().percentil(r.req, A())) + ")", " Expected price " + mio(r.res.price) + (r.l.m2 ? ", " + r.l.m2 + " m²" : ""), " " + (r.res.ok ? "You could buy it" : "You couldn't")];
              },
            },
          },
        },
      },
      plugins: bySize ? [] : [youLine],
    });
    charts.set("need", chart);
  }

  // The standard family's sums for every home in this area (fixed, so worked out once per area).
  const standardCache = new Map();
  function standardRanked() {
    const code = AR().code;
    if (!standardCache.has(code)) {
      const { hh, opts } = STANDARD;
      const rows = [];
      LIST().forEach((l) => {
        const res = M().evaluate(l, hh, opts, A());
        if (!res) return;
        const req = M().indkomstKrav(l, hh, opts, A()).samlet;
        if (req != null) rows.push({ l, res, req });
      });
      standardCache.set(code, rows.sort((a, b) => a.req - b.req));
    }
    return standardCache.get(code);
  }

  // Like a box plot laid flat: four equal quarters of the homes, the cuts
  // (Q1, median, Q3) marked under the strip, and the standard family as a
  // marker at the point where their income stops reaching.
  function quartHtml() {
    const rows = standardRanked();
    const n = rows.length;
    if (n < 4) return "";
    const at = (arr, p) => {
      const i = (arr.length - 1) * p,
        lo = Math.floor(i),
        hi = Math.ceil(i);
      return arr[lo] + (arr[hi] - arr[lo]) * (i - lo);
    };
    const need = rows.map((x) => x.req / 12),
      price = rows.map((x) => x.res.price);
    const cuts = [0, 0.25, 0.5, 0.75, 1].map((p) => at(need, p));
    const fam = standardMonth;
    const reach = need.filter((x) => x <= fam).length;
    const can = rows.filter((x) => x.res.ok).length;
    const x = (reach / n) * 100;
    const k = (v) => nf.format(Math.round(v / 1000)) + "k";
    const names = [["First", "1st"], ["Second", "2nd"], ["Third", "3rd"], ["Fourth", "4th"]];
    const segs = names
      .map(
        ([full, short], i) =>
          '<span class="hs-quart-seg"><span class="hs-quart-name"><span class="hs-long">' + full + ' quarter</span><span class="hs-short">' + short + "</span></span>" +
          '<span class="hs-quart-range">' + k(cuts[i]) + "–" + k(cuts[i + 1]) + "</span></span>"
      )
      .join("");
    const marks = [
      ["Q1", "First quartile", 0.25, "is-side"],
      ["Q2", "Median", 0.5, "is-mid"],
      ["Q3", "Third quartile", 0.75, "is-side"],
    ]
      .map(([q, label, p, cls]) => {
        const v = at(need, p),
          ok = v <= fam,
          gap = ok ? "within reach" : nf1.format(v / fam) + "× their pay";
        return (
          '<div class="hs-quart-mark ' + cls + '" style="--p:' + p * 100 + '%"><b>' + q + '</b><span class="hs-quart-label' + (q === "Q2" ? "" : " hs-long") + '">' + label + "</span>" +
          '<span class="hs-quart-value">' + kr(Math.round(v / 100) * 100) + '</span><small><span class="hs-long">a month · </span>' + mio(at(price, p)) + " home</small>" +
          '<span class="' + (ok ? "hs-up" : "hs-down") + '">' + gap + "</span></div>"
        );
      })
      .join("");
    const sideOf = (v) => (v < 18 ? " is-start" : v > 82 ? " is-end" : "");
    const side = sideOf(x);
    // The household typed in the panel, placed by its income on the same strip.
    const cur = incomeYear() / 12,
      mine = ranked(),
      myCan = mine.filter((r) => r.res.ok).length;
    const same = cur === fam && ["kids", "friv", "anden", "laanetype", "loebetid"].every((key) => state[key] === DEFAULTS[key]);
    const myReach = need.filter((v) => v <= cur).length,
      myX = (myReach / n) * 100;
    const quarterOf = (r) => (r >= n ? "above every " + thing() : !r ? "below the cheapest " + thing() : "in the " + names[Math.min(3, Math.floor((r / n) * 4))][0].toLowerCase() + " quarter");
    const you = same
      ? ""
      : '<div class="hs-quart-family is-you' + sideOf(myX) + '" style="--x:' + myX.toFixed(1) + '%"><span class="hs-quart-tag"><b>You</b> <span class="hs-long">' + kr(cur) + " a month · could buy </span>" + num(myCan) + " of " + num(mine.length) + "</span></div>";
    const where =
      reach >= n ? "reaches every " + thing() : !reach ? "can't reach even the cheapest " + thing() : reach < n / 4 ? "reaches only part of the cheapest quarter" : "reaches into the " + names[Math.min(3, Math.floor((reach / n) * 4))][0].toLowerCase() + " quarter";
    return (
      '<div class="hs-quart-plot' + (same ? "" : " has-you") + '">' + you +
      '<div class="hs-quart-family' + side + '" style="--x:' + x.toFixed(1) + '%"><span class="hs-quart-tag"><b>Standard family' + (same ? " = you" : "") + '</b> <span class="hs-long">' + kr(fam) + " a month · could buy </span>" + num(can) + " of " + num(n) + "</span></div>" +
      '<div class="hs-quart-strip" role="img" aria-label="' + esc("Quartiles of the income " + things() + " need: Q1 " + kr(cuts[1]) + ", median " + kr(cuts[2]) + ", Q3 " + kr(cuts[3]) + " a month. The standard family earns " + kr(fam) + (same ? "" : ", your household " + kr(cur)) + ".") + '">' +
      '<span class="hs-quart-reach" style="width:' + x.toFixed(1) + '%"></span>' + segs +
      '<span class="hs-quart-cut is-side" style="--p:25%"></span><span class="hs-quart-cut is-mid" style="--p:50%"></span><span class="hs-quart-cut is-side" style="--p:75%"></span>' +
      '<span class="hs-quart-line" style="--x:' + x.toFixed(1) + '%"></span>' +
      (same ? "" : '<span class="hs-quart-line is-you" style="--x:' + myX.toFixed(1) + '%"></span>') + "</div>" +
      '<div class="hs-quart-marks">' + marks + "</div></div>" +
      '<p class="hs-p">With ' + kr(fam) + " a month the standard family " + where + ": they could buy " + (can ? "<b>" + num(can) + " of the " + num(n) + "</b> " + things() + " (" + pctS((can / n) * 100) + "). " : "<b>none</b> of the " + num(n) + " " + things() + ". ") +
      "The median " + thing() + " needs " + kr(Math.round(cuts[2] / 100) * 100) + " a month" + (cuts[2] <= fam ? ", within their pay." : ", " + nf1.format(cuts[2] / fam) + " times what they earn.") +
      (same
        ? ""
        : " Your household's " + kr(cur) + " a month lands " + quarterOf(myReach) + ": you could buy " + (myCan ? "<b>" + num(myCan) + " of the " + num(mine.length) + "</b> " + things() + "." : "<b>none</b> of them.")) +
      "</p>"
    );
  }

  function thenHtml() {
    if (AR().pris2000.every((x) => x == null)) {
      $("then-sub").textContent = "Finans Danmark has no sale prices for " + MR().short + " in 2000: too few homes were sold to publish one.";
      return "";
    }
    const Y = AREA().aar2000,
      P = AREA().personer_25_39;
    const m2v = LIST().map((l) => l.m2).filter(Boolean).sort((a, b) => a - b);
    const m2 = m2v.length ? m2v[Math.floor((m2v.length - 1) / 2)] : 150;
    const gf = v(A().gaeldsfaktor.max),
      loan = 1 - v(A().udbetaling.min_pct) / 100;
    const medianOf = (Dd) => {
      let lo = 0,
        hi = 2e7;
      for (let i = 0; i < 60; i++) {
        const m = (lo + hi) / 2;
        if (M().antalUnder(m, Dd) < Dd.i_alt / 2) lo = m;
        else hi = m;
      }
      return lo;
    };
    const calc = (kvm, F, Pp) => {
      const pris = kvm * m2,
        req = (pris * loan) / gf,
        pct = M().percentil(req, A(), F),
        med = medianOf(F);
      return { kvm, pris, req, pct, share: 100 - pct, med, years: pris / med, young: M().antalOver(req / 2, Pp) };
    };
    const o = calc(avg(AR().pris2000), Y.familieindkomst, P["2000"]);
    const n = calc(avg(AR().pris.realiseret_handelspris.slice(-4)), A().indkomstfordeling, P["2025"]);
    const x = (a, b) => nf1.format(b / a) + "×";
    $("then-sub").textContent =
      "A typical " + m2 + " m² " + thing() + " in " + MR().short + " cost about " + mio(o.pris) + " in 2000 and " + mio(n.pris) + " now. Prices rose " + x(o.pris, n.pris) +
      ", family incomes " + x(o.med, n.med) + ".";
    const pair = (label, delta, a, b, fmt) => {
      const mx = Math.max(a, b) || 1;
      return (
        '<div class="hs-pair"><div class="hs-pair-head"><span>' + label + "</span><b>" + delta + "</b></div>" +
        '<div class="hs-pair-bar is-then"><span class="hs-pair-year">2000</span><span class="hs-bar-track"><span style="width:' + ((a / mx) * 100).toFixed(1) + '%"></span></span><span class="hs-pair-value">' + fmt(a) + "</span></div>" +
        '<div class="hs-pair-bar is-now"><span class="hs-pair-year">Now</span><span class="hs-bar-track"><span style="width:' + ((b / mx) * 100).toFixed(1) + '%"></span></span><span class="hs-pair-value">' + fmt(b) + "</span></div></div>"
      );
    };
    return (
      pair("Price of a typical " + thing(), x(o.pris, n.pris), o.pris, n.pris, mio) +
      pair("Income it needs", x(o.req, n.req), o.req / 12, n.req / 12, (val) => kr(val) + "/mo") +
      pair("Median family income", x(o.med, n.med), o.med, n.med, (val) => kr(val) + "/yr") +
      pair(cap(thing()) + " price in years of median income", nf1.format(o.years) + " → " + nf1.format(n.years) + " years", o.years, n.years, (val) => nf1.format(val) + " yrs") +
      pair("Families who could buy it", num(o.share) + " → " + nf1.format(n.share) + " in 100", o.share, n.share, pctS) +
      pair("25–39s who could buy it", people(o.young.antal) + " → " + people(n.young.antal), o.young.pct, n.young.pct, pctS)
    );
  }

  function updateIncomePage(animate) {
    const page = pages.income;
    if (!page) return;
    page.querySelector('[data-kpis="income"]').innerHTML = incomeKpis().map(kpiHtml).join("");
    destroyCharts();
    drawNeed(animate);
    $("quart").innerHTML = quartHtml();
    $("then").innerHTML = thenHtml();
  }

  function showHouseOnMap(id) {
    selectedId = id;
    if (Dash.goToTopic) Dash.goToTopic(TABS.map);
  }

  /* ---------- Page 3: prices and market ---------- */

  function marketPageHtml() {
    const R = MR(),
      Q = R.kvartaler,
      period = "Period: " + quarterName(Q[0]) + " to " + quarterName(Q[Q.length - 1]) + ".";
    return `
      <div class="sg-page hs-page">
        ${areaSwitchHtml("market")}
        ${introHtml(
          `What ${things(R)} actually sell for in ${R.full}, against nearby areas and the whole of Denmark, and how the market is moving.
          Prices are for ${R.kind === "apartment" ? "owner-occupied apartments (ejerlejligheder)" : "detached and terraced houses"}, in kroner per square metre of floor area.${
            AR().parent && !AR().own ? ` Finans Danmark counts these sales by municipality, not postcode, so the prices and sales are for the whole of ${MR().short}; the last card shows the ${num(LIST().length)} ${things(R)} for sale in ${AR().full}.` : ""
          }`
        )}
        <div class="kpis wt-kpis" data-kpis="market" aria-live="polite"></div>
        <div class="sg-charts hs-charts">
          <section class="card sg-card" aria-labelledby="hs-areas-title">
            <div class="card-head"><div class="card-title">
              <h2 id="hs-areas-title">Sale price per m²</h2>
              <p class="card-sub">Average price per m² in ${thing(R)} sales each quarter, ${R.short} against its neighbours, ${R.region} and Denmark.</p>
            </div></div>
            <div class="sg-chart" style="--sg-h:360px"><canvas id="hs-areas-canvas" role="img" aria-label="Sale price per m² by quarter in ${esc([R.full].concat(R.compare.map((c) => c[1]), [R.region, "Denmark"]).join(", "))}"></canvas></div>
            ${sourceHtml([SRC.fd], period + " Quarterly numbers jump around, so the headline numbers use averages of four quarters." + (AR().pris.realiseret_handelspris.includes(null) ? " Quarters with too few sales in " + MR().short + " have no published price, so the line skips them." : ""))}
          </section>
          <section class="card sg-card" aria-labelledby="hs-discount-title">
            <div class="card-head"><div class="card-title">
              <h2 id="hs-discount-title">Asking price and sale price in ${R.short}</h2>
              <p class="card-sub">First asking price, last asking price and the price ${things(R)} sold at, per m². The gap is the discount buyers get.</p>
            </div></div>
            <p class="chart-legend wt-legend" id="hs-discount-legend"></p>
            <div class="sg-chart" style="--sg-h:320px"><canvas id="hs-discount-canvas" role="img" aria-label="First asking price, last asking price and sale price per m² in ${R.short} by quarter"></canvas></div>
            ${sourceHtml([{ text: "Finans Danmark " + (R.priceTable || "BM011") + " (" + R.full + ", " + things(R) + ")", url: SRC.fd.url }], period)}
          </section>
          <section class="card sg-card" aria-labelledby="hs-speed-title">
            <div class="card-head"><div class="card-title">
              <h2 id="hs-speed-title">How fast ${things(R)} sell</h2>
              <p class="card-sub">Average days from first listing to sale in ${R.short}, each quarter.</p>
            </div></div>
            <div class="sg-chart" style="--sg-h:320px"><canvas id="hs-speed-canvas" role="img" aria-label="Average selling time in days in ${R.short} by quarter"></canvas></div>
            ${sourceHtml([SRC.fdMarket], period)}
          </section>
          <section class="card sg-card" aria-labelledby="hs-stock-title">
            <div class="card-head"><div class="card-title">
              <h2 id="hs-stock-title">The ${things(R)} on the map</h2>
              <p class="card-sub" id="hs-stock-sub"></p>
            </div></div>
            <div class="hs-facts hs-facts-wide" id="hs-stock"></div>
            <div class="hs-energy" id="hs-energy" role="img"></div>
            <p class="chart-legend wt-legend hs-energy-key" id="hs-energy-key"></p>
            <p class="hs-p" id="hs-stock-note"></p>
            ${sourceHtml([SRC.listings, { text: "Finans Danmark " + (R.priceTable || "BM011"), url: SRC.fd.url }])}
          </section>
        </div>
      </div>`;
  }

  function marketKpis() {
    const R = MR(),
      P = R.pris.realiseret_handelspris,
      S = R.sammenligning;
    const lvl = (a) => avg(a.slice(-4)),
      gr = (a) => (avg(a.slice(-4)) / avg(a.slice(0, 4)) - 1) * 100;
    const B = R.bevaegelser;
    const sold = B.solgte.reduce((a, b) => a + b, 0),
      forSale = B.til_salg_ultimo[B.til_salg_ultimo.length - 1];
    const T = R.salgstid,
      t0 = Math.round(avg(T.slice(0, 4))),
      t1 = Math.round(avg(T.slice(-4)));
    return [
      { label: "Sale price, last year", value: num(lvl(P)) + " kr/m²", meta: nf1.format(lvl(P) / lvl(S["Hele landet"])) + "× the average for Denmark" },
      { label: "Up in two years", value: signed(gr(P)), tone: gr(P) >= 0 ? "is-up" : "is-down", meta: "Denmark " + signed(gr(S["Hele landet"])) + ", " + R.region + " " + signed(gr(S[R.regionKey])) },
      { label: "Selling time", value: num(t1) + " days", meta: (t1 < t0 ? "down from " + num(t0) + " days" : t1 > t0 ? "up from " + num(t0) + " days" : "the same as") + " two years before" },
      { label: "Months of supply", value: nf1.format(forSale / (sold / 12)), meta: num(forSale) + " " + things() + " for sale, " + num(sold) + " sold in the last year" },
    ];
  }

  // Writes each line's name and newest value at its end.
  const endNames = {
    id: "hsEnd",
    afterDatasetsDraw(chart, args, o) {
      if (!o || !o.format) return;
      const ctx = chart.ctx,
        a = chart.chartArea;
      const labels = [];
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
            let n = ds.data.length - 1;
        while (n > 0 && ds.data[n] == null) n--;
        const pt = meta.data[n];
        if (!pt) return;
        labels.push({ text: (ds.short || ds.label) + " " + o.format(ds.data[n]), color: ds.borderColor, bold: ds.borderWidth > 2, x: pt.x + 8, y: pt.y + 4 });
      });
      labels.sort((l1, l2) => l1.y - l2.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
      const over = labels.length ? labels[labels.length - 1].y - (a.bottom + 4) : 0;
      if (over > 0) labels.forEach((l) => (l.y -= over));
      ctx.save();
      labels.forEach((l) => {
        ctx.font = (l.bold ? "700 " : "600 ") + "12px " + Dash.chartFont().family;
        ctx.fillStyle = l.color;
        ctx.textAlign = "left";
        ctx.fillText(l.text, l.x, Math.max(a.top + 6, l.y));
      });
      ctx.restore();
    },
  };

  function lineChart(id, datasets, o) {
    const p = Dash.chartTheme();
    const Q = MR().kvartaler;
    const ticks = { color: p.textSecondary, font: Dash.chartNumberFont() };
    const chart = new Chart($(id), {
      type: "line",
      data: { labels: Q.map(quarterName), datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: o.animate ? { duration: 700, easing: "easeOutQuart" } : false,
        layout: { padding: { right: o.endRoom || 8, top: 6 } },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { ...ticks, maxRotation: 0, autoSkip: false, callback: (val, i) => (i % 4 === 0 || i === Q.length - 1 ? quarterName(Q[i]) : "") },
          },
          y: {
            beginAtZero: !!o.zero,
            grid: { color: p.grid, drawTicks: false },
            border: { display: false },
            title: o.yTitle ? { display: true, text: o.yTitle, color: p.textSecondary, font: Dash.chartFont() } : undefined,
            ticks: { ...ticks, padding: 8, maxTicksLimit: 6, callback: o.tick },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: { ...Dash.chartTooltipStyle(p), itemSort: (a, b) => b.raw - a.raw, callbacks: { label: (item) => " " + item.dataset.label + ": " + o.format(item.raw) } },
          hsEnd: o.endRoom ? { format: o.endFormat || o.format } : null,
        },
      },
      plugins: [endNames],
    });
    charts.set(id, chart);
  }

  const lineSet = (label, data, c, width, short, dash) => ({
    spanGaps: true,
    label,
    short,
    data,
    borderColor: c,
    backgroundColor: c,
    borderWidth: width || 2,
    borderDash: dash,
    pointRadius: 0,
    pointHoverRadius: 4,
    tension: 0,
  });

  function updateMarketPage(animate) {
    const page = pages.market;
    if (!page) return;
    page.querySelector('[data-kpis="market"]').innerHTML = marketKpis().map(kpiHtml).join("");
    destroyCharts();
    const R = MR(),
      P = R.pris,
      S = R.sammenligning;
    const k = (val) => nf.format(Math.round(val / 1000)) + "k";
    const near = ["--c2", "--c3", "--c5"];
    lineChart(
      "areas-canvas",
      [lineSet(R.full, P.realiseret_handelspris, color("--c1"), 3, R.short)].concat(
        R.compare.map(([key, name, end], i) => lineSet(name, S[key], color(near[i]), 1.75, end)),
        [
          lineSet(R.regionShort, S[R.regionKey], color("--series-6"), 1.75, R.regionShort),
          lineSet("Denmark", S["Hele landet"], color("--series-8"), 1.75, "Denmark"),
        ]
      ),
      { animate, zero: true, format: (val) => num(val) + " kr/m²", endFormat: k, tick: (val) => k(val), endRoom: 152, yTitle: "kr per m²" }
    );
    $("discount-legend").innerHTML = [
      ["First asking price", color("--series-8"), "4 3"],
      ["Last asking price", color("--c2"), ""],
      ["Sale price", color("--c1"), ""],
    ]
      .map(([t, c, d]) => '<span><svg class="sg-key" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + c + '" stroke-width="2.5"' + (d ? ' stroke-dasharray="' + d + '"' : "") + "/></svg>" + t + "</span>")
      .join("");
    lineChart(
      "discount-canvas",
      [
        lineSet("First asking price", P.foerste_udbudspris, color("--series-8"), 2, "First ask", [4, 3]),
        lineSet("Last asking price", P.nedtagningspris, color("--c2"), 2, "Last ask"),
        lineSet("Sale price", P.realiseret_handelspris, color("--c1"), 2.5, "Sold"),
      ],
      { animate, format: (val) => num(val) + " kr/m²", tick: (val) => k(val), yTitle: "kr per m²" }
    );
    lineChart("speed-canvas", [lineSet("Selling time", R.salgstid, color("--c1"), 2.5, "")], {
      animate,
      zero: true,
      format: (val) => num(val) + " days",
      tick: (val) => String(val),
      yTitle: "days",
    });
    stockHtml();
  }

  function stockHtml() {
    const L = LIST(),
      N = L.length;
    const kvm = median(L.filter((l) => l.m2).map((l) => l.udbudspris / l.m2));
    const yrs = L.map((l) => l.byggeaar).filter(Boolean),
      old = yrs.filter((y) => y < 1950).length;
    const villa = L.filter((l) => /villa/i.test(l.type || "")).length;
    const ligg = median(L.map((l) => l.liggetid_dage));
    const fact = (label, value, note) => "<div><span>" + label + "</span><b>" + value + "</b><small>" + note + "</small></div>";
    $("stock-sub").textContent =
      num(N) + " " + things() + " for sale on " + longDate(AR().listings.meta.hentet) + (AR().kind === "house" ? ": " + villa + " detached and " + (N - villa) + " terraced" : "") + ". Medians unless noted.";
    $("stock").innerHTML =
      fact("Asking price", mio(median(L.map((l) => l.udbudspris))), "median") +
      fact("Floor area", num(median(L.map((l) => l.m2))) + " m²", "median") +
      fact("Asking per m²", num(kvm) + " kr", "median") +
      fact("Built", Math.round(median(yrs)), num(old) + " of " + num(yrs.length) + " before 1950") +
      fact("Owner costs", kr(median(L.map((l) => l.ejerudgift_md))), "a month") +
      fact("For sale for", num(ligg) + " days", "so far");
    const labels = ["A", "B", "C", "D", "E", "F", "G"];
    const cnt = labels.map((x) => L.filter((l) => (l.energimaerke || "")[0] === x).length);
    const known = cnt.reduce((a, b) => a + b, 0),
      bad = cnt.slice(3).reduce((a, b) => a + b, 0);
    const energy = $("energy");
    energy.setAttribute("aria-label", "Energy labels: " + labels.map((x, i) => x + " " + cnt[i]).join(", "));
    energy.innerHTML = labels
      .map((x, i) => (cnt[i] ? '<span style="flex:' + cnt[i] + ";background:var(--energy-" + x.toLowerCase() + ')" title="' + x + ": " + cnt[i] + " " + things() + '">' + x + (cnt[i] >= 3 ? " " + cnt[i] : "") + "</span>" : ""))
      .join("");
    $("energy-key").textContent = "Energy labels, A best: " + labels.map((x, i) => x + " " + cnt[i]).join(" · ");
    const R = MR(),
      sale = lastSale(R),
      last = sale.v,
      gap = (1 - last / kvm) * 100;
    $("stock-note").textContent =
      num(bad) + " of " + num(known) + " " + things() + " have energy label D or worse, and " + num(old) + " of " + num(yrs.length) + " were built before 1950, so expect costs for insulation and heating on top of the price. " +
      "The " + things() + " for sale now ask a median " + num(kvm) + " kr/m², while sales in " + quarterName(sale.q) + " averaged " + num(last) + " kr/m². " +
      (gap > A().afslag.q3_pct + 2
        ? "That gap is bigger than the usual discount, which suggests the priciest " + things() + " stay on the market longest."
        : "That gap is about the usual discount of " + nf1.format(A().afslag.median_pct) + "%.");
  }

  /* ---------- Drawing the pages ---------- */

  // $("x") finds #hs-x inside this module's pages.
  function $(id) {
    return document.getElementById("hs-" + id);
  }

  function onHouseholdChange() {
    compute();
    // Keep both household panels in step.
    Object.values(pages).forEach((pg) => syncSettings(pg.querySelector(".hs-settings")));
    if (currentTopic === TABS.map) updateMapPage();
    else if (currentTopic === TABS.income) updateIncomePage(false);
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === currentTopic));
  }

  function wireTabLinks(page) {
    page.querySelectorAll("a[data-tab]").forEach((a) =>
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !Dash.goToTopic) return;
        e.preventDefault();
        Dash.goToTopic(a.dataset.tab);
      })
    );
  }

  function page(tab) {
    if (pages[tab]) return pages[tab];
    const el = document.createElement("div");
    el.className = "hs-tab";
    el.dataset.tab = tab;
    if (tab === "times") {
      root.append(el);
      pages[tab] = el;
      Dash.housingTimes.mount(el, segmentedHtml);
      return el;
    }
    el.innerHTML = tab === "map" ? mapPageHtml() : tab === "income" ? incomePageHtml() : marketPageHtml();
    root.append(el);
    pages[tab] = el;
    wireTabLinks(el);
    if (tab === "map") wireMapPage(el);
    if (tab === "income") {
      wireSettings(el.querySelector(".hs-settings"), onHouseholdChange);
      // Sort the bars by the income they need, or from the smallest home to the biggest.
      el.querySelector('[data-seg="sort"]').addEventListener("click", (e) => {
        const b = e.target.closest("button[data-value]");
        if (!b || b.dataset.value === state.sortBy) return;
        state.sortBy = b.dataset.value;
        save();
        b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        if (charts.get("need")) charts.get("need").destroy();
        charts.delete("need");
        drawNeed(!reduced());
      });
    }
    el.querySelector(".hs-area-row").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-value]");
      if (!b) return;
      if (tab === "map") return b.dataset.value === "both" ? goToStart() : goToArea(b.dataset.value);
      if (b.dataset.value !== AR().code) setArea(b.dataset.value);
    });
    el.querySelector(".hs-area-row").addEventListener("change", (e) => {
      const c = e.target.matches("[data-area-select]") && e.target.value;
      if (!c) return;
      if (tab === "map") return goToArea(c);
      if (c !== (AR().parent || AR().code)) setArea(c);
    });
    return el;
  }

  // Switch postcode on "Who can buy" or "Prices and market": those pages
  // are built again for the new area; the map follows when it is opened.
  function setArea(code) {
    closeHouseNow();
    state.area = code;
    view = "area";
    save();
    resultsKey = "";
    dropAreaPages();
    lastKey = "";
    render(root, currentTopic);
    // Keep keyboard focus on the switch.
    const b = root.querySelector('.hs-tab:not([hidden]) .hs-area-row [data-area-select]');
    if (b) b.focus({ preventScroll: true });
  }

  let lastKey = "";
  function render(container, topicId) {
    if (root !== container) {
      root = container;
      Object.keys(pages).forEach((k) => delete pages[k]);
      container.innerHTML = "";
      if (map) map.remove();
      map = null;
      mapState = "idle";
      // Housing is hidden when you go to another topic: the next visit
      // opens on the start screen again.
      const watch = (el) => el && new MutationObserver(() => el.hidden && (leftHousing = true)).observe(el, { attributes: true, attributeFilter: ["hidden"] });
      watch(container);
      watch(container.parentElement);
    }
    currentTopic = topicId;
    const tab = Object.keys(TABS).find(key => TABS[key] === topicId) || "map";
    const mode = document.documentElement.dataset.mode || "";
    const key = topicId + "|" + mode;
    const animate = !(Dash.motion && Dash.motion.reduced()) && key.split("|")[0] !== lastKey.split("|")[0];
    lastKey = key;
    const el = page(tab);
    Object.values(pages).forEach((p) => (p.hidden = p !== el));
    syncSettings(el.querySelector(".hs-settings"));
    if (tab === "map") {
      if (leftHousing) {
        view = "start";
        closeHouseNow();
      }
      if (leftHousing || mapArea !== state.area) applyViewInstant();
      updateMapPage();
      startMap();
      if (selectedId && view === "area") openHouse(selectedId, { fly: true });
    } else if (tab === "income") updateIncomePage(animate);
    else if (tab === "times") Dash.housingTimes.render();
    else updateMarketPage(animate);
    leftHousing = false;
    if (Dash.chartExport && Dash.chartExport.sync) Dash.chartExport.sync(Dash.TOPICS.find((t) => t.id === topicId));
  }

  /* ---------- For the download button and the start page ---------- */

  // The map as it is on screen, cropped to fill `box` (layout units) at `scale` pixels a unit.
  function mapPicture(box, scale) {
    const src = map && map.getCanvas();
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(box.w * scale));
    canvas.height = Math.max(1, Math.round(box.h * scale));
    const ctx = canvas.getContext("2d");
    if (!src) return { image: canvas, w: box.w, h: box.h };
    map.triggerRepaint && map.redraw && map.redraw();
    const want = box.w / box.h,
      have = src.width / src.height;
    let sw = src.width,
      sh = src.height;
    if (have > want) sw = sh * want;
    else sh = sw / want;
    ctx.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    return { image: canvas, w: box.w, h: box.h };
  }

  function exportItems() {
    if (currentTopic === TABS.times) return Dash.housingTimes.exportItems();
    if (currentTopic === TABS.map) {
      if (!map || mapState !== "ready" || !pages.map || pages.map.hidden) return [];
      return [
        {
          label: "Map",
          build: () => ({
            title: $("map-title").textContent,
            subtitle: $("map-sub").textContent.replace(/ Click an? (house|apartment).*$/, ""),
            legend: Array.from($("map-legend").querySelectorAll("span")).map((s) => ({
              kind: "box",
              color: s.querySelector("circle") ? s.querySelector("circle").style.fill : "",
              label: s.textContent.trim(),
            })),
            parts: [{ picture: mapPicture }],
            source: "Estate agents' listings (9 Dec 2026); Erik's mortgage model; map © OpenFreeMap, OpenMapTiles, OpenStreetMap",
            notes: state.colorBy === "afford" ? ["For a household earning " + kr(incomeYear() / 12) + " a month before tax, with " + kr(state.friv) + " of equity and " + children(state.kids) + "."] : [],
            background: getComputedStyle($("map-wrap").closest(".card")).backgroundColor,
          }),
        },
      ];
    }
    return null; // the cards: the usual card pictures (js/export.js)
  }

  // For the Economy start page: the houses as dots inside the outline of the area on show.
  function mini() {
    const r = compute();
    const [[x0, y0], [x1, y1]] = areaBounds();
    const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    return {
      code: AR().code,
      full: AR().full,
      date: AR().listings.meta.hentet,
      ring: areaRings()[0],
      holes: areaHoles(),
      thing: AR().kind,
      bounds: { x0, y0, x1, y1, k },
      houses: LIST().map((l) => ({ x: l.lon, y: l.lat, ok: !!(r.get(l.id) && r.get(l.id).res && r.get(l.id).res.ok), price: l.udbudspris })),
      can: LIST().filter((l) => r.get(l.id) && r.get(l.id).res && r.get(l.id).res.ok).length,
      total: LIST().length,
      median: median(ranked().map((x) => x.req)),
    };
  }

  Dash.housing = {
    ready: () => Promise.resolve(),
    // Draws the page for `topicId` (one of the Housing tabs) into `container`.
    render,
    // The street map's pieces, for the Housing Times Income map.
    mapKit: { loadLib, hasWebGL, baseLayers, TILES, GLYPHS, ATTRIBUTION },
    exportItems,
    mapPicture,
    mini,
    // For tests: the household and the sums.
    state,
    results: compute,
    openHouse: (id) => openHouse(id, { fly: true }),
    map: () => map,
    view: () => view,
    goToArea: (c) => goToArea(c),
    goToStart: () => goToStart(),
  };
})();
