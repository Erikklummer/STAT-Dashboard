/*
 * housing-load.js — fetches the Housing pages' data the first time it is
 * needed. With all 98 municipalities the homes for sale are a few megabytes,
 * so the other pages of the dashboard don't wait for them: index.html loads
 * only this file, and Dash.housing here is a stand-in until js/housing.js
 * (loaded last) takes its place.
 *
 *   Dash.housing.ready()  a promise: every area's data and js/housing.js are in
 *
 * A new area: add its js/data/housing-<code>.js to FILES and its row to
 * AREA_INFO in js/housing.js, and run tools/build-housing-blocks.js and
 * tools/build-housing-land.js (the close-up map's squares; js/housing-blocks.js
 * fetches those itself, area by area). Raise VERSION when any data file changes.
 */
window.Dash = window.Dash || {};

(function () {
  const VERSION = 4;
  const FILES = [
    "gentofte", "kbh", "kbh-postcodes", "aarhus", "aalborg", "frederiksberg", "rodovre", "odense",
    "gladsaxe", "lyngby", "rudersdal", "hvidovre", "taarnby", "ballerup", "glostrup", "brondby",
    "albertslund", "hojetaastrup", "furesoe", "horsholm", "dragor", "helsingor", "hillerod", "roskilde",
    "koge", "holbaek", "slagelse", "naestved", "svendborg", "sonderborg", "esbjerg", "fredericia", "kolding",
    "vejle", "horsens", "silkeborg", "herning", "randers", "viborg", "herlev", "ishoj", "vallensbaek",
    "allerod", "egedal", "fredensborg", "frederikssund", "gribskov", "halsnaes", "bornholm", "greve",
    "solrod", "lejre", "odsherred", "kalundborg", "ringsted", "soro", "stevns", "faxe", "vordingborg",
    "guldborgsund", "lolland", "middelfart", "assens", "faaborgmidtfyn", "kerteminde", "nyborg", "nordfyns",
    "langeland", "aero", "haderslev", "billund", "tonder", "fano", "varde", "vejen", "aabenraa", "hedensted",
    "skanderborg", "odder", "samso", "favrskov", "syddjurs", "norddjurs", "ikastbrande", "holstebro",
    "struer", "lemvig", "ringkobingskjern", "skive", "morso", "thisted", "vesthimmerlands", "rebild",
    "mariagerfjord", "jammerbugt", "bronderslev", "hjorring", "frederikshavn", "laeso",
  ];
  const PAGE = "js/housing.js?v=36";

  // In order, side by side. A missing area is left out; the page itself must load.
  const script = (src, must) =>
    new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.async = false;
      s.src = src;
      s.onload = resolve;
      s.onerror = must ? () => reject(new Error(src + " didn't load")) : resolve;
      document.head.append(s);
    });
  let loading = null;
  function ready() {
    if (!loading) {
      loading = Promise.all(FILES.map((f) => script("js/data/housing-" + f + ".js?v=" + VERSION)).concat(script(PAGE, true)));
      loading.catch(() => (loading = null));
    }
    return loading;
  }

  // Until then: a line of text where the page will be.
  let last = null;
  function render(container, topicId) {
    last = { container, topicId };
    const note = (text) => (container.innerHTML = '<p class="hs-loading" role="status">' + text + "</p>");
    note("Loading the homes for sale…");
    ready().then(
      () => {
        // Still on a Housing page? Then draw the one asked for last.
        if (last && last.container === container && container.isConnected && container.offsetParent) Dash.housing.render(container, last.topicId);
        last = null;
      },
      () => note("The homes for sale couldn't load right now. Reload the page to try again."),
    );
  }

  Dash.housing = { ready, render, exportItems: () => [] };
})();
