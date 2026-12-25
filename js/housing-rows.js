/*
 * housing-rows.js — unpacks the homes for sale in the municipality files
 * added on 25 December 2026. To keep 98 areas light, those files list each
 * home as one short row; this turns the rows back into the same objects the
 * older files hold, so js/housing.js reads every area the same way.
 *
 *   row: [address, postcode, lat, lon, asking price, m², lot m², year built,
 *         rooms, monthly owner cost, energy label, days for sale,
 *         Boligsiden case id, picture id (or full address), agent number,
 *         "v" villa / "t" terraced house]
 *   Without a case id the home links to the area's page on Boligsiden.
 */
window.Dash = window.Dash || {};
Dash.housingRows = function (code, d) {
  const L = d.listings;
  if (!L.rows) return d;
  const day = new Date(L.meta.hentet + "T12:00:00Z").getTime();
  const TYPES = { v: "Villa", t: "Rækkehus" };
  L.listings = L.rows.map((r, i) => {
    const [adresse, postnr, lat, lon, udbudspris, m2, grund_m2, byggeaar, vaerelser, ejerudgift_md, energimaerke, liggetid_dage, cid, img, agent, type] = r;
    return {
      adresse, lat, lon, udbudspris, m2, grund_m2, byggeaar, vaerelser, ejerudgift_md, energimaerke,
      oprettet: liggetid_dage == null ? null : new Date(day - liggetid_dage * 864e5).toISOString().slice(0, 10),
      liggetid_dage,
      billede: !img ? null : /^https?:/.test(img) ? img : "https://images.boligsiden.dk/images/case/" + cid + "/600x400/" + img + ".webp",
      url: cid ? "https://www.boligsiden.dk/viderestillingekstern/" + cid : L.meta.url,
      kilde: L.agents[agent] || null,
      type: TYPES[type] || type,
      postnr: String(postnr),
      by: L.towns[postnr] || d.navn,
      id: code + "-" + (i + 1),
    };
  });
  delete L.rows;
  return d;
};
