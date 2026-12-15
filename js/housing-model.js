/*
 * housing-model.js — the mortgage model behind the "Housing" pages.
 *
 * Copied from Erik's house-price map ("Kan vi låne til huset?").
 * For one house and one household it works out the loans (mortgage up to
 * 80 %, the rest a bank loan), the monthly costs after tax, and the tests a
 * Danish bank uses: debt-to-income (max 4) and money left each month after
 * a standard budget. The 5 % down payment is no longer a test (Erik, 15
 * December 2026): what savings don't cover of it is borrowed as a separate
 * down-payment loan at a consumer-loan rate (A.udbetaling.laan), and that
 * loan counts in the debt and the monthly budget. No rate is written here:
 * everything is read from Dash.HOUSING_DATA.assumptions.
 * Field and function names are Danish, as in Erik's file.
 */
(function (root) {
  'use strict';

  const v = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
  const ceil100 = (x) => Math.ceil(x / 100) * 100;

  /** Annuitetsydelse pr. måned. */
  function annuity(P, ratePct, years) {
    if (P <= 0) return 0;
    const r = ratePct / 100 / 12, n = years * 12;
    return r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
  }

  /** Renter i første år (sum af 12 måneders renter). */
  function firstYearInterest(P, ratePct, years) {
    if (P <= 0) return 0;
    const r = ratePct / 100 / 12, y = annuity(P, ratePct, years);
    let rest = P, sum = 0;
    for (let i = 0; i < 12; i++) { const ir = rest * r; sum += ir; rest -= (y - ir); }
    return sum;
  }

  /** Trinvist bidrag pr. år på en hovedstol H ved købspris V. */
  function bidragAar(H, V, satser, A) {
    const b = A.realkredit.bidrag;
    let rest = H, prev = 0, sum = 0;
    b.intervaller_pct.forEach((top, i) => {
      const band = Math.max(0, Math.min(rest, (top - prev) / 100 * V));
      sum += band * satser[i] / 100;
      rest -= band; prev = top;
    });
    const rabat = H * (b.kundekroner_rabat_pct || 0) / 100;
    return Math.max(0, sum - rabat);
  }

  /** Skat for én person pr. år. lon = årsløn før AM. renter = negativ nettokapitalindkomst. */
  function skatPerson(lon, renter, A) {
    const S = A.skat, K = S.kommune;
    const am = lon * S.am_bidrag_pct / 100;
    const pi = lon - am; // personlig indkomst
    const besk = Math.min(lon * S.beskaeftigelsesfradrag_pct / 100, S.beskaeftigelsesfradrag_max_kr);
    const job = Math.min(Math.max(0, lon - S.jobfradrag_bundgraense_kr) * S.jobfradrag_pct / 100, S.jobfradrag_max_kr);
    const skattepligtig = pi - renter - besk - job;
    const kommunePct = K.kommuneskat_pct + (K.medregn_kirkeskat ? K.kirkeskat_pct : 0);
    const kommune = Math.max(0, skattepligtig - S.personfradrag_kr) * kommunePct / 100;
    const bund = Math.max(0, pi - S.personfradrag_kr) * S.bundskat_pct / 100;
    // Mellem- og topskat begrænses af skatteloftet (kommune + bund + mellem + top <= loft)
    const loftRum = Math.max(0, S.skatteloft_pct - K.kommuneskat_pct - S.bundskat_pct);
    const mellemSats = Math.min(S.mellemskat_pct, loftRum);
    const topSats = Math.min(S.topskat_pct, Math.max(0, loftRum - mellemSats));
    const mellem = Math.max(0, pi - S.mellemskat_graense_kr) * mellemSats / 100;
    const top = Math.max(0, pi - S.topskat_graense_kr) * topSats / 100;
    const toptop = Math.max(0, pi - S.toptopskat_graense_kr) * S.toptopskat_pct / 100;
    // Kompensation (PSL § 11): 8 % af negativ kapitalindkomst op til 50.000 kr
    const komp = Math.min(renter, S.neg_kapital_kompensation_graense_kr) * S.neg_kapital_kompensation_pct / 100;
    const skat = Math.max(0, kommune + bund + mellem + top + toptop - komp);
    return { am, skat, netto: lon - am - skat };
  }

  /** Netto for husstanden pr. år. lons = [årsløn p1, årsløn p2]. Renter fordeles ligeligt. */
  function nettoHusstand(lons, renterIalt, A) {
    const n = lons.length;
    return lons.reduce((s, l) => s + skatPerson(l, renterIalt / n, A).netto, 0);
  }

  function boligskatAar(V, A) {
    const B = A.boligskat;
    const grundlag = V * B.beskatningsgrundlag_andel_pct / 100;
    const lav = Math.min(grundlag, B.progressionsgraense_kr) * B.ejendomsvaerdiskat_lav_promille / 1000;
    const hoej = Math.max(0, grundlag - B.progressionsgraense_kr) * B.ejendomsvaerdiskat_hoej_promille / 1000;
    const grundvaerdi = V * v(B.grundvaerdi_andel_af_pris);
    const grundskyld = grundvaerdi * B.beskatningsgrundlag_andel_pct / 100 * A.skat.kommune.grundskyld_promille / 1000;
    return { ejendomsvaerdiskat: lav + hoej, grundskyld };
  }

  function forventetPris(listing, A) {
    const m = A.afslag && A.afslag.median_pct;
    if (listing.udbudspris == null) return null;
    return m == null ? listing.udbudspris : Math.round(listing.udbudspris * (1 - m / 100));
  }

  /** Låneopbygning. Friværdi dækker først udbetalingen, resten nedbringer lånet (banklån først, så realkredit).
   *  Den del af udbetalingen (5 %), som friværdien ikke dækker, er et særskilt udbetalingslån U (usikret, uden pantebrev). */
  function finansiering(price, friv, opts, A) {
    const R = A.realkredit, T = A.tinglysning;
    const loanSpec = loanParams(opts.laanetype, opts.loebetid, A);
    const f = (loanSpec.kurs - v(R.kursfradrag_point)) / 100; // provenu pr. krone hovedstol
    const Hmax = price * v(R.max_belaaning_pct) / 100;
    const skoede = v(T.skoede_fast_kr) + ceil100(price * v(T.skoede_pct) / 100);
    const U = Math.max(0, price * v(A.udbetaling.min_pct) / 100 - friv);
    let H = Hmax, B = 0, costs = 0, parts = {};
    for (let i = 0; i < 25; i++) {
      const pantRK = H > 0 ? v(T.pant_fast_kr) + ceil100(H * v(T.pant_pct) / 100) : 0;
      const pantBank = B > 0 ? v(T.pant_fast_kr) + ceil100(B * v(T.pant_pct) / 100) : 0;
      const prov = H > 0 ? Math.max(R.afregningsprovision_pct.min_kr, H * loanSpec.kurs / 100 * v(R.afregningsprovision_pct) / 100) : 0;
      const gebyr = H > 0 ? v(R.laanesagsgebyr_kr) : 0;
      const bankGebyr = B > 0 ? v(A.bank.etableringsgebyr_kr) : 0;
      parts = { skoede, pantRK, pantBank, afregningsprovision: prov, laanesagsgebyr: gebyr, bankgebyr: bankGebyr };
      costs = skoede + pantRK + pantBank + prov + gebyr + bankGebyr;
      const need = Math.max(0, price + costs - friv - U);
      const maxProv = Hmax * f;
      if (need <= maxProv) { H = need / f; B = 0; }
      else { H = Hmax; B = need - maxProv; }
    }
    const kurstab = H * (1 - f);
    return { H, B, U, f, costs, costParts: parts, kurstab, loanSpec };
  }

  function loanParams(type, years, A) {
    const R = A.realkredit;
    if (type === 'fkort') {
      return { type, years, rente: R.f_kort.rente_pct, kurs: R.f_kort.kurs, bidragSatser: R.bidrag.f_kort_pct, label: 'F-kort' };
    }
    const l = R.fast_rente.loebetider[String(years)];
    return { type: 'fast', years, rente: l.kupon_pct, kurs: l.kurs, bidragSatser: R.bidrag.fast_rente_pct, label: `Fast rente ${l.kupon_pct} %` };
  }

  /** Månedlige boligudgifter for en given finansiering. */
  function maanedlig(price, fin, listing, lons, anden, A) {
    const L = fin.loanSpec;
    const rkYdelse = annuity(fin.H, L.rente, L.years);
    const rkRente = firstYearInterest(fin.H, L.rente, L.years);
    const bidrag = bidragAar(fin.H, price, L.bidragSatser, A);
    const bankYrs = v(A.bank.loebetid_aar), bankRate = v(A.bank.rente_pct);
    const bankYdelse = annuity(fin.B, bankRate, bankYrs);
    const bankRente = firstYearInterest(fin.B, bankRate, bankYrs);
    const uRate = v(A.udbetaling.laan.rente_pct), uYrs = v(A.udbetaling.laan.loebetid_aar);
    const udbYdelse = annuity(fin.U || 0, uRate, uYrs);
    const udbRente = firstYearInterest(fin.U || 0, uRate, uYrs);
    const aRate = v(A.anden_gaeld.rente_pct), aYrs = v(A.anden_gaeld.loebetid_aar);
    const andenYdelse = annuity(anden, aRate, aYrs);
    const andenRente = firstYearInterest(anden, aRate, aYrs);

    // Ejerudgift
    let ejerudgift, ejerudgiftKilde, skatter = null;
    const B = A.boligskat;
    if (B.brug_annoncens_ejerudgift && listing.ejerudgift_md != null) {
      ejerudgift = listing.ejerudgift_md; ejerudgiftKilde = 'annonce';
    } else {
      skatter = boligskatAar(price, A);
      ejerudgift = (skatter.ejendomsvaerdiskat + skatter.grundskyld + v(A.drift.forsikring_kr_aar)) / 12;
      ejerudgiftKilde = 'beregnet';
    }
    const vedligehold = listing.m2 ? v(A.drift.vedligehold_kr_m2_aar) * listing.m2 / 12 : 0;

    const boligRenterAar = rkRente + bidrag + bankRente + udbRente;
    const nettoUden = nettoHusstand(lons, andenRente, A);
    const nettoMed = nettoHusstand(lons, andenRente + boligRenterAar, A);
    const rentefradragMd = (nettoMed - nettoUden) / 12;

    const foerSkat = rkYdelse + bidrag / 12 + bankYdelse + udbYdelse + ejerudgift + vedligehold;
    return {
      rkYdelse, bidragMd: bidrag / 12, bankYdelse, udbYdelse, udbRenteAar: udbRente, andenYdelse, ejerudgift, ejerudgiftKilde, skatter, vedligehold,
      rkRenteAar: rkRente, bankRenteAar: bankRente, bidragAar: bidrag, andenRenteAar: andenRente,
      boligFoerSkat: foerSkat, rentefradragMd, boligEfterSkat: foerSkat - rentefradragMd,
      nettoMd: nettoMed / 12
    };
  }

  function standardbudget(boern, A) {
    const R = A.raadighed, n = v(R.antal_voksne);
    return v(R.budget_foerste_voksen_kr_md) + Math.max(0, n - 1) * v(R.budget_ekstra_voksen_kr_md) + boern * v(R.budget_pr_barn_kr_md);
  }

  /** Hovedberegning for én bolig og én husstand.
   * hh = { lons: [årsløn...], boern, friv, anden }, opts = { laanetype: 'fast'|'fkort', loebetid: 10|20|30 }
   */
  function evaluate(listing, hh, opts, A) {
    const price = forventetPris(listing, A);
    if (price == null) return null;
    const indkomstAar = hh.lons.reduce((a, b) => a + b, 0);
    const udbMin = price * v(A.udbetaling.min_pct) / 100;

    const fin = finansiering(price, hh.friv, opts, A);
    const md = maanedlig(price, fin, listing, hh.lons, hh.anden, A);

    // Stresstest (God skik § 21): variabel rente vurderes som 30-årigt fastforrentet lån
    let stress = null, mdTest = md;
    if (opts.laanetype === 'fkort' && v(A.raadighed.stresstest_variabel_rente)) {
      const finS = finansiering(price, hh.friv, { laanetype: 'fast', loebetid: 30 }, A);
      stress = { fin: finS, md: maanedlig(price, finS, listing, hh.lons, hh.anden, A) };
      mdTest = stress.md;
    }

    const gaeld = fin.H + fin.B + fin.U + hh.anden;
    const gf = indkomstAar > 0 ? gaeld / indkomstAar : Infinity;
    const budget = standardbudget(hh.boern, A);
    const raadighed = mdTest.nettoMd - mdTest.boligFoerSkat - mdTest.andenYdelse - budget;
    const raadMin = v(A.raadighed.minimum_efter_budget_kr_md);

    const checks = {
      // Altid bestået: det, opsparingen mangler, lånes (udbetalingslån fin.U).
      udbetaling: { ok: true, krav: udbMin, har: hh.friv, mangler: Math.max(0, udbMin - hh.friv), laan: fin.U },
      gaeldsfaktor: { ok: gf <= v(A.gaeldsfaktor.max), vaerdi: gf, max: v(A.gaeldsfaktor.max), gaeld },
      raadighed: { ok: raadighed >= raadMin, vaerdi: raadighed, min: raadMin, budget }
    };
    const ok = checks.gaeldsfaktor.ok && checks.raadighed.ok;
    return {
      price, udbudspris: listing.udbudspris, indkomstAar, fin, md, stress, checks, ok,
      kontantbehov: { udbetaling: udbMin, udbetalingslaan: fin.U, omkostninger: fin.costs, ialt: udbMin + fin.costs }
    };
  }

  /** Laveste husstandsindkomst (bruttoløn/år), hvor test(resultat) består. Fordelingen mellem personerne bevares.
   *  Finder den præcise grænse, også når husstanden allerede ligger over den. null = over 100 mio. kr/år. */
  function minIndkomst(listing, hh, opts, A, test) {
    const base = hh.lons.reduce((a, b) => a + b, 0);
    const shares = base > 0 ? hh.lons.map((l) => l / base) : hh.lons.map(() => 1 / hh.lons.length);
    const passes = (inc) => test(evaluate(listing, { ...hh, lons: shares.map((s) => s * inc) }, opts, A));
    let lo = 0, hi = Math.max(base, 600000);
    while (!passes(hi)) { lo = hi; hi *= 2; if (hi > 1e8) return null; }
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (passes(mid)) hi = mid; else lo = mid; }
    return hi;
  }

  /** Krævet indkomst pr. krav. Udbetalingen afhænger ikke af indkomst og er derfor ikke med.
   *  Alle beløb er rundet op til hele 100 kr/md (angivet pr. år). */
  function indkomstKrav(listing, hh, opts, A) {
    const up = (x) => (x == null ? null : Math.ceil(x / 12 / 100) * 100 * 12);
    const gf = minIndkomst(listing, hh, opts, A, (r) => r.checks.gaeldsfaktor.ok);
    const rd = minIndkomst(listing, hh, opts, A, (r) => r.checks.raadighed.ok);
    return {
      gaeldsfaktor: up(gf), raadighed: up(rd),
      samlet: gf == null || rd == null ? null : up(Math.max(gf, rd)),
      afgoerende: gf == null ? 'gaeldsfaktor' : rd == null ? 'raadighed' : gf >= rd ? 'gaeldsfaktor' : 'raadighed'
    };
  }

  /** Krævet husstandsindkomst (bruttoløn/år) for at gældsfaktor og rådighed består. */
  function kraevetIndkomst(listing, hh, opts, A) {
    return indkomstKrav(listing, hh, opts, A).samlet;
  }

  /** Ekstra friværdi der får alle tre krav til at bestå (ved uændret indkomst). null = kan ikke løses. */
  function kraevetFrivaerdi(listing, hh, opts, A) {
    const passes = (e) => evaluate(listing, { ...hh, friv: e }, opts, A).ok;
    if (passes(hh.friv)) return 0;
    const price = forventetPris(listing, A);
    let hi = price * 1.1;
    if (!passes(hi)) return null;
    let lo = hh.friv;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (passes(mid)) hi = mid; else lo = mid; }
    return Math.ceil((hi - hh.friv) / 1000) * 1000;
  }

  /** Antal i fordelingen D med indkomst under x. Lineært inden for intervallerne.
   *  Over det øverste interval bruges en Pareto-hale: hældningen findes fra intervallets gennemsnit,
   *  eller (uden gennemsnit) fra de to øverste intervaller, og halen dækker så begge. */
  function antalUnder(x, D) {
    const bins = D.intervaller, last = bins[bins.length - 1], prev = bins[bins.length - 2];
    let a, tailFrom;
    if (last.gns) { a = last.gns / (last.gns - last.fra); tailFrom = bins.length - 1; }
    else { a = Math.log((prev.antal + last.antal) / last.antal) / Math.log(last.fra / prev.fra); tailFrom = bins.length - 2; }
    let under = 0;
    for (let i = 0; i < bins.length; i++) {
      const b = bins[i];
      if (i === tailFrom) {
        const nOver = bins.slice(i).reduce((s, x) => s + x.antal, 0);
        if (x > b.fra) under += nOver * (1 - Math.pow(b.fra / x, a));
        break;
      }
      if (x >= b.til) { under += b.antal; continue; }
      if (x > b.fra) under += b.antal * (x - b.fra) / (b.til - b.fra);
      break;
    }
    return under;
  }

  /** Percentil (0-100) for en indkomst i fordelingen D (standard: familier, DST INDKF122). */
  function percentil(indkomstAar, A, D) {
    D = D || A.indkomstfordeling;
    return Math.max(0, Math.min(100, antalUnder(indkomstAar, D) / D.i_alt * 100));
  }

  /** Hvor mange i fordelingen D tjener mindst x: { antal, pct } */
  function antalOver(x, D) {
    const n = Math.max(0, D.i_alt - antalUnder(x, D));
    return { antal: n, pct: n / D.i_alt * 100 };
  }

  const api = { annuity, firstYearInterest, bidragAar, skatPerson, nettoHusstand, boligskatAar, forventetPris, finansiering, loanParams, maanedlig, standardbudget, evaluate, indkomstKrav, kraevetIndkomst, kraevetFrivaerdi, percentil, antalUnder, antalOver };
  root.Dash = root.Dash || {};
  root.Dash.housingModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
