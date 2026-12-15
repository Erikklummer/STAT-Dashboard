/*
 * housing.js (data) — the numbers behind the "Housing" pages (js/housing.js).
 *
 * From Erik's own house-price map of 2820 Gentofte (December 2026), kept
 * exactly as it was. Field names are Danish, as in his file:
 *   assumptions  every rate and limit the mortgage model uses (tax 2026,
 *                Totalkredit prices, the "good practice" lending rules,
 *                Danmarks Statistik income distributions), each with its source
 *   listings     the 69 villas and terraced houses for sale, collected
 *                2026-12-09: 43 from the agent chains' own sites (home, EDC,
 *                danbolig, nybolig, estate), the other agents' 26 from
 *                Boligsiden, which gathers every agent's listings
 *   area         prices, sales and selling times for 2820 (Finans Danmark)
 *                and incomes of 25-39-year-olds (Danmarks Statistik)
 *   boundary     the outline of postcode 2820 (DAGI, simplified)
 */
window.Dash = window.Dash || {};
Dash.HOUSING_DATA = {
 "assumptions": {
  "meta": {
   "beskrivelse": "Alle satser og grænser i lånemodellen. Hver værdi har 'kilde', 'url' og 'dato' (hvornår kilden blev læst / hvornår satsen gælder). 'skoen': true betyder at der IKKE findes en officiel kilde, og værdien er et skøn.",
   "hentet": "2026-12-09",
   "skatteaar": 2026
  },
  "udbetaling": {
   "laan": {
    "rente_pct": {
     "value": 5.966,
     "unit": "% p.a. (ÅOP)",
     "kilde": "Danmarks Nationalbank via Statistikbanken, tabel DNRNUPI: nye udlån fra pengeinstitutter til forbrug, husholdninger (lønmodtagere m.fl.), DKK, årlige omkostninger i procent (ÅOP), oktober 2026. Bruges til den del af udbetalingen på 5 %, som opsparingen ikke dækker (Erik, 15. december 2026): et usikret lån, prissat som et forbrugslån.",
     "url": "https://www.statistikbanken.dk/DNRNUPI",
     "dato": "2026-10"
    },
    "loebetid_aar": {
     "value": 10,
     "unit": "år",
     "kilde": "Skøn: løbetid på lånet til udbetalingen.",
     "url": "",
     "dato": "2026-12-15",
     "skoen": true
    }
   },
   "min_pct": {
    "value": 5,
    "unit": "% af købspris",
    "kilde": "Bekendtgørelse om god skik for boligkredit (BEK nr. 944 af 21/06/2022, ændret ved BEK 1514/2023 og BEK 1443/2025), § 21, stk. 3: 'passende udbetaling'. 5 % er fastsat i Finanstilsynets vejledning til bekendtgørelsen og gengivet af Danmarks Nationalbank (Analyse 2024: Låneregler i lyset af højere renter).",
    "url": "https://www.retsinformation.dk/eli/lta/2022/944",
    "dato": "2026-12-09"
   }
  },
  "gaeldsfaktor": {
   "max": {
    "value": 4.0,
    "unit": "samlet gæld / husstandens bruttoindkomst",
    "kilde": "God skik-bekendtgørelsens § 21, stk. 5 ('risikable lån' ved høj belåningsgrad og høj gældsfaktor). I vejledningen defineres høj gældsfaktor som over 4 ved belåning over 60 %. Gentofte er omfattet af Finanstilsynets vækstvejledning (VEJ nr. 9299 af 20/04/2023, Storkøbenhavn). Grænsen er ikke et absolut forbud. Den bruges her som hård grænse, og banker kan afvige.",
    "url": "https://www.retsinformation.dk/eli/lta/2022/944",
    "dato": "2026-12-09"
   }
  },
  "raadighed": {
   "budget_foerste_voksen_kr_md": {
    "value": 7880,
    "unit": "kr/md",
    "kilde": "Gældsstyrelsens rådighedssatser 2026, grundbeløb (Udbetaling Danmark / borger.dk)",
    "url": "https://www.borger.dk/oekonomi-skat-su/Opkraevning/Opkraevning-betaler-for-sent/gaeldsstyrelsens-raadighedssatser",
    "dato": "2026-12-09"
   },
   "budget_ekstra_voksen_kr_md": {
    "value": 5480,
    "unit": "kr/md",
    "kilde": "Gældsstyrelsens rådighedssatser 2026, ekstra beløb pr. anden voksen",
    "url": "https://www.borger.dk/oekonomi-skat-su/Opkraevning/Opkraevning-betaler-for-sent/gaeldsstyrelsens-raadighedssatser",
    "dato": "2026-12-09"
   },
   "budget_pr_barn_kr_md": {
    "value": 3950,
    "unit": "kr/md",
    "kilde": "Gældsstyrelsens rådighedssatser 2026, barn 7-17 år (højeste sats). Satserne for 0-1 år er 2.150 kr og for 2-6 år 2.740 kr. Børnenes alder er ikke et input, så den højeste sats bruges (forsigtigt).",
    "url": "https://www.borger.dk/oekonomi-skat-su/Opkraevning/Opkraevning-betaler-for-sent/gaeldsstyrelsens-raadighedssatser",
    "dato": "2026-12-09"
   },
   "antal_voksne": {
    "value": 2,
    "unit": "personer",
    "kilde": "Modelantagelse: husstanden har 2 voksne, også ved 'samlet husstandsindkomst'.",
    "url": "",
    "dato": "2026-12-09",
    "skoen": true
   },
   "minimum_efter_budget_kr_md": {
    "value": 0,
    "unit": "kr/md",
    "kilde": "Krav: rådighedsbeløbet efter skat, boligudgift, anden gæld og standardbudget skal være mindst dette beløb. Finanstilsynet fastsætter intet bestemt beløb, og bankerne bruger egne krav. 0 betyder, at standardbudgettet skal være dækket. Konfigurerbart.",
    "url": "",
    "dato": "2026-12-09",
    "skoen": true
   },
   "stresstest_variabel_rente": {
    "value": true,
    "unit": "bool",
    "kilde": "God skik-bekendtgørelsens § 21, stk. 1: lån med variabel rente kun til låntagere, der kan godkendes til et 30-årigt lån med fast rente. Ved F-kort beregnes rådigheden derfor med ydelsen på et 30-årigt fastforrentet lån.",
    "url": "https://www.retsinformation.dk/eli/lta/2022/944",
    "dato": "2026-12-09"
   }
  },
  "realkredit": {
   "max_belaaning_pct": {
    "value": 80,
    "unit": "% af købspris (hovedstol)",
    "kilde": "Lov om realkreditlån og realkreditobligationer m.v. § 5: lånegrænse 80 % for ejerboliger",
    "url": "https://www.retsinformation.dk/",
    "dato": "2026-12-09"
   },
   "fast_rente": {
    "kilde": "Totalkredit, 'Kurser og renter ved udbetaling', aktuel kurs, sidst opdateret 9. december 2026 kl. 14.51. Ydelsen regnes som annuitet på kuponrenten. Kurstabet lægges oven i lånet.",
    "url": "https://www.totalkredit.dk/boliglan/kurser-og-priser/",
    "dato": "2026-12-09",
    "loebetider": {
     "30": {
      "kupon_pct": 4.0,
      "kurs": 95.89,
      "serie": "4% 2059 med afdrag (DK0009552994)",
      "effektiv_rente_pct": 4.43
     },
     "20": {
      "kupon_pct": 4.0,
      "kurs": 98.16,
      "serie": "4% 2049 med afdrag (DK0009556557)",
      "effektiv_rente_pct": 4.28
     },
     "10": {
      "kupon_pct": 2.0,
      "kurs": 93.07,
      "serie": "2% 2039 med afdrag (DK0009553612)",
      "effektiv_rente_pct": 3.39
     }
    }
   },
   "f_kort": {
    "rente_pct": 2.9829,
    "kurs": 99.75,
    "kilde": "Totalkredit F-kort 30 år, 'Dagens beregningsrente' 2,9829 %, aktuel kurs 99,75 (rentetillæg 0,50 % indeholdt), sidst opdateret 9. december 2026 kl. 14.48. Samme rente bruges ved 10 og 20 års løbetid (antagelse).",
    "url": "https://www.totalkredit.dk/boliglan/kurser-og-priser/",
    "dato": "2026-12-09"
   },
   "bidrag": {
    "kilde": "Prisblad for Totalkredit Privatkunder, gældende pr. 1. juli 2026, 'Bidragssatser i procent pr. år for ejerboliger'. Satsen betales trinvist på den del af hovedstolen, der ligger i hvert belåningsinterval. F-kort og F3-F4 står i samme kolonne i prisbladet.",
    "url": "https://www.totalkredit.dk/siteassets/dokumenter/privat/prisblad/prisblad--privat.pdf",
    "dato": "2026-07-01",
    "intervaller_pct": [
     40,
     60,
     80
    ],
    "fast_rente_pct": [
     0.45,
     0.85,
     1.2
    ],
    "f_kort_pct": [
     0.7,
     1.25,
     1.65
    ],
    "kundekroner_rabat_pct": 0.25,
    "kundekroner_kilde": "Samme prisblad: 'Du kan få 0,25 % p.a. i KundeKroner-rabat frem til 31/12 2029' (kræver medlemskab af kundeejet forening, antages opfyldt)"
   },
   "laanesagsgebyr_kr": {
    "value": 4000,
    "unit": "kr pr. lån",
    "kilde": "Totalkredit prisblad 1/7-2026: 'Lånesagsgebyr op til 4.000 kr. pr. lån' (maksimum bruges)",
    "url": "https://www.totalkredit.dk/siteassets/dokumenter/privat/prisblad/prisblad--privat.pdf",
    "dato": "2026-07-01"
   },
   "afregningsprovision_pct": {
    "value": 0.15,
    "min_kr": 150,
    "unit": "% af kursværdien (kurtage)",
    "kilde": "Totalkredit prisblad 1/7-2026: 'Afregningsprovision 0,15 % af kursværdien, minimum 150 kr.'",
    "url": "https://www.totalkredit.dk/siteassets/dokumenter/privat/prisblad/prisblad--privat.pdf",
    "dato": "2026-07-01"
   },
   "kursfradrag_point": {
    "value": 0.2,
    "unit": "kurspoint",
    "kilde": "Totalkredit prisblad 1/7-2026: 'Kursfradrag ved udbetaling af lån 0,20 kurspoint'",
    "url": "https://www.totalkredit.dk/siteassets/dokumenter/privat/prisblad/prisblad--privat.pdf",
    "dato": "2026-07-01"
   }
  },
  "bank": {
   "rente_pct": {
    "value": 3.879,
    "unit": "% p.a. (effektiv)",
    "kilde": "Danmarks Nationalbank via Statistikbanken, tabel DNRNUPI: nye udlån fra pengeinstitutter til boligformål, husholdninger (lønmodtagere m.fl.), DKK, oktober 2026. Det er et gennemsnit, der også dækker billige prioritetslån. Et banklån over 80 % (topfinansiering) er typisk dyrere.",
    "url": "https://www.statistikbanken.dk/DNRNUPI",
    "dato": "2026-10"
   },
   "loebetid_aar": {
    "value": 20,
    "unit": "år",
    "kilde": "Modelantagelse om banklånets løbetid. Ingen officiel kilde.",
    "url": "",
    "dato": "2026-12-09",
    "skoen": true
   },
   "etableringsgebyr_kr": {
    "value": 0,
    "unit": "kr",
    "kilde": "Bankspecifikt og ikke offentliggjort samlet, derfor ikke medregnet. Tinglysning af bankens pantebrev ER medregnet.",
    "url": "",
    "dato": "2026-12-09",
    "skoen": true
   }
  },
  "tinglysning": {
   "skoede_fast_kr": {
    "value": 1850,
    "unit": "kr",
    "kilde": "Tinglysningsafgiftsloven, 2026-sats (Den juridiske vejledning E.B.2.6.1 / skat.dk nyhedsbrev 1/1-2026)",
    "url": "https://skat.dk/erhverv/afgifter-paa-varer-og-ydelser-punktafgifter/nyhedsbrev-afgifter/tinglysningsafgift-ny-afgiftssats-pr-1-januar-2026",
    "dato": "2026-01-01"
   },
   "skoede_pct": {
    "value": 0.6,
    "unit": "% af købesum (oprundet til nærmeste 100 kr)",
    "kilde": "Tinglysningsafgiftsloven § 4",
    "url": "https://tax.dk/jv/eb/E_B_2_6_1.htm",
    "dato": "2026-01-01"
   },
   "pant_fast_kr": {
    "value": 1825,
    "unit": "kr pr. dokument",
    "kilde": "skat.dk: pant i fast ejendom, fast afgift uændret 1.825 kr. Bekræftet i Totalkredits prisblad 1/7-2026",
    "url": "https://skat.dk/erhverv/afgifter-paa-varer-og-ydelser-punktafgifter/nyhedsbrev-afgifter/tinglysningsafgift-ny-afgiftssats-pr-1-januar-2026",
    "dato": "2026-01-01"
   },
   "pant_pct": {
    "value": 1.25,
    "unit": "% af pantebrevets pålydende (oprundet til 100 kr)",
    "kilde": "skat.dk: nedsat fra 1,45 % til 1,25 % pr. 1. januar 2026. Bekræftet i Totalkredits prisblad",
    "url": "https://skat.dk/erhverv/afgifter-paa-varer-og-ydelser-punktafgifter/nyhedsbrev-afgifter/tinglysningsafgift-ny-afgiftssats-pr-1-januar-2026",
    "dato": "2026-01-01"
   }
  },
  "skat": {
   "kilde": "Skatte- og Vækstministeriet, 'Satser og beløbsgrænser i lovgivningen', personskatteloven (opd. 23-10-2026), ligningsloven (opd. 18-11-2026), arbejdsmarkedsbidragsloven (opd. 27-08-2026), 2026-kolonnen",
   "url": "https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/personskatteloven",
   "dato": "2026-12-09",
   "am_bidrag_pct": 8.0,
   "personfradrag_kr": 54100,
   "bundskat_pct": 12.01,
   "mellemskat_pct": 7.5,
   "mellemskat_graense_kr": 641200,
   "topskat_pct": 7.5,
   "topskat_graense_kr": 777900,
   "toptopskat_pct": 5.0,
   "toptopskat_graense_kr": 2592700,
   "skatteloft_pct": 44.57,
   "beskaeftigelsesfradrag_pct": 12.75,
   "beskaeftigelsesfradrag_max_kr": 63300,
   "jobfradrag_pct": 4.5,
   "jobfradrag_bundgraense_kr": 235200,
   "jobfradrag_max_kr": 3100,
   "neg_kapital_kompensation_pct": 8.0,
   "neg_kapital_kompensation_graense_kr": 50000,
   "neg_kapital_note": "Rentefradragets værdi = kommuneskat (+ evt. kirkeskat) af hele renteudgiften + 8 % kompensation af de første 50.000 kr pr. person (PSL § 11). I Gentofte svarer det til 32,14 % / 24,14 %.",
   "kommune": {
    "navn": "Gentofte",
    "kommuneskat_pct": 24.14,
    "kirkeskat_pct": 0.38,
    "medregn_kirkeskat": false,
    "grundskyld_promille": 5.1,
    "kilde": "Danmarks Statistik, Statistikbanken tabel PSKAT, Gentofte 2026",
    "url": "https://www.statistikbanken.dk/PSKAT",
    "dato": "2026-12-02"
   },
   "indkomstfordeling_note": "Ved 'samlet husstandsindkomst' fordeles lønnen 50/50 på to personer (antagelse). Pensionsindbetalinger og børne- og ungeydelse indgår ikke."
  },
  "boligskat": {
   "kilde": "Skatte- og Vækstministeriet, satser i ejendomsskatteloven (opd. 27-08-2026), 2026-kolonnen",
   "url": "https://svmn.dk/tal-og-metode/satser/satser-og-beloebsgraenser-i-lovgivningen/ejendomsskatteloven",
   "dato": "2026-12-09",
   "beskatningsgrundlag_andel_pct": 80,
   "ejendomsvaerdiskat_lav_promille": 5.1,
   "ejendomsvaerdiskat_hoej_promille": 14.0,
   "progressionsgraense_kr": 9007000,
   "brug_annoncens_ejerudgift": true,
   "ejerudgift_inkluderer_forsikring": true,
   "ejerudgift_note": "Annoncens ejerudgift (Boliga) dækker normalt ejendomsskatter, bygningsforsikring og renovation. Når den findes, bruges den i stedet for beregnet ejendomsværdiskat, grundskyld og forsikring. Mangler den, beregnes skatterne med ejendomsværdi = forventet købspris.",
   "grundvaerdi_andel_af_pris": {
    "value": 0.45,
    "kilde": "Skøn: grundværdi som andel af købspris, bruges kun når annoncen mangler ejerudgift. Ingen officiel kilde.",
    "skoen": true,
    "dato": "2026-12-09"
   }
  },
  "drift": {
   "forsikring_kr_aar": {
    "value": 9000,
    "kilde": "Skøn for husforsikring, villa/rækkehus. Bruges kun når annoncen mangler ejerudgift. Ingen officiel kilde.",
    "skoen": true,
    "dato": "2026-12-09"
   },
   "vedligehold_kr_m2_aar": {
    "value": 150,
    "kilde": "Skøn for løbende vedligehold pr. boligkvadratmeter. Ingen officiel kilde.",
    "skoen": true,
    "dato": "2026-12-09"
   }
  },
  "anden_gaeld": {
   "rente_pct": {
    "value": 6.0,
    "kilde": "Skøn: rente på anden gæld (billån, SU). Bruges til at beregne en månedlig ydelse.",
    "skoen": true,
    "dato": "2026-12-09"
   },
   "loebetid_aar": {
    "value": 10,
    "kilde": "Skøn: restløbetid på anden gæld.",
    "skoen": true,
    "dato": "2026-12-09"
   }
  },
  "indkomstfordeling": {
   "tabel": "INDKF122",
   "titel": "Familiernes indkomst i alt (før skat) efter indkomstinterval, Hele landet, Familier i alt",
   "aar": 2025,
   "kilde": "Danmarks Statistik, Statistikbanken tabel INDKF122 (opd. 2026-10-02). Median, kvartiler og gennemsnit fra tabel INDKF201.",
   "url": "https://www.statistikbanken.dk/INDKF122",
   "dato": "2026-12-09",
   "note": "Indkomst i alt omfatter løn, overførsler, pension og formueindkomst. Modellen sammenligner den med husstandens løn × 12. Percentilen interpoleres lineært inden for intervallerne. Over 1 mio. kr bruges en Pareto-hale, der er tilpasset intervallets antal og gennemsnit.",
   "intervaller": [
    {
     "fra": 0,
     "til": 200000,
     "antal": 294065,
     "gns": 102877
    },
    {
     "fra": 200000,
     "til": 300000,
     "antal": 531040,
     "gns": 257355
    },
    {
     "fra": 300000,
     "til": 400000,
     "antal": 414811,
     "gns": 348203
    },
    {
     "fra": 400000,
     "til": 500000,
     "antal": 367769,
     "gns": 447877
    },
    {
     "fra": 500000,
     "til": 600000,
     "antal": 275478,
     "gns": 547205
    },
    {
     "fra": 600000,
     "til": 700000,
     "antal": 203501,
     "gns": 647974
    },
    {
     "fra": 700000,
     "til": 800000,
     "antal": 167533,
     "gns": 749006
    },
    {
     "fra": 800000,
     "til": 900000,
     "antal": 155564,
     "gns": 849604
    },
    {
     "fra": 900000,
     "til": 1000000,
     "antal": 144788,
     "gns": 949223
    },
    {
     "fra": 1000000,
     "til": null,
     "antal": 612416,
     "gns": 1635464
    }
   ],
   "i_alt": 3166965,
   "median": 492700,
   "nedre_kvartil": 293700,
   "oevre_kvartil": 877300
  },
  "formue_percentiler": {
  "tabel": "FORMUE16",
  "titel": "Nettoformue (2020-definition) efter percentil, personer 18 år og derover, løbende priser",
  "aar": 2025,
  "kilde": "Danmarks Statistik, Statistikbanken tabel FORMUE16 (percentilgrænser), og FORMUE11 for pensionernes andel (gennemsnitlig pension CX 734.466 kr af gennemsnitlig nettoformue 2.361.631 kr, 18 år+, 2025). Hentet 2026-12-15.",
  "url": "https://www.statistikbanken.dk/FORMUE16",
  "dato": "2026-12-15",
  "note": "Bruges af percentilvælgeren (Erik, 15. december 2026): husstandens friværdi/opsparing = 2 × personens nettoformue ved percentilen × (1 − pensionsandel), mindst 0. Nettoformuen omfatter bolig, bil, bankindestående, værdipapirer og pension minus gæld; pension kan ikke bruges til udbetaling og trækkes derfor fra som et gennemsnit (skøn). Der findes ingen percentiltabel for pars formue, så begge valg bruger personfordelingen.",
  "percentiler": {
   "10": 8656,
   "20": 86833,
   "30": 229193,
   "40": 498264,
   "50": 887251,
   "60": 1383166,
   "70": 2033674,
   "80": 2994679,
   "90": 4885190,
   "95": 7310458,
   "99": 19451049
  },
  "pension_andel": 0.311
 },
  "indkomstfordeling_par": {
  "tabel": "INDKF122",
  "titel": "Parfamiliernes indkomst i alt (før skat) efter indkomstinterval, Hele landet, Par i alt",
  "aar": 2025,
  "kilde": "Danmarks Statistik, Statistikbanken tabel INDKF122, FAMTYP Par i alt (hentet 2026-12-15).",
  "url": "https://www.statistikbanken.dk/INDKF122",
  "dato": "2026-12-15",
  "note": "Bruges af percentilvælgeren 'Couples' (Erik, 15. december 2026). Samme metode som indkomstfordeling: lineært inden for intervallerne, Pareto-hale over 1 mio. kr.",
  "intervaller": [
   {
    "fra": 0,
    "til": 200000,
    "antal": 11545,
    "gns": 31222
   },
   {
    "fra": 200000,
    "til": 300000,
    "antal": 17629,
    "gns": 259009
   },
   {
    "fra": 300000,
    "til": 400000,
    "antal": 81105,
    "gns": 359777
   },
   {
    "fra": 400000,
    "til": 500000,
    "antal": 129124,
    "gns": 448585
   },
   {
    "fra": 500000,
    "til": 600000,
    "antal": 116004,
    "gns": 549076
   },
   {
    "fra": 600000,
    "til": 700000,
    "antal": 110524,
    "gns": 650145
   },
   {
    "fra": 700000,
    "til": 800000,
    "antal": 114572,
    "gns": 750631
   },
   {
    "fra": 800000,
    "til": 900000,
    "antal": 124739,
    "gns": 850602
   },
   {
    "fra": 900000,
    "til": 1000000,
    "antal": 125856,
    "gns": 949665
   },
   {
    "fra": 1000000,
    "til": null,
    "antal": 566657,
    "gns": 1609735
   }
  ],
  "i_alt": 1397755
 },
  "indkomstfordeling_personer": {
  "tabel": "INDKP102",
  "titel": "Personernes indkomst i alt (før skat) efter indkomstinterval, Hele landet, begge køn",
  "aar": 2025,
  "kilde": "Danmarks Statistik, Statistikbanken tabel INDKP102 (hentet 2026-12-15). Alle personer i indkomststatistikken (15 år og derover).",
  "url": "https://www.statistikbanken.dk/INDKP102",
  "dato": "2026-12-15",
  "note": "Bruges af percentilvælgeren 'Individuals' (Erik, 15. december 2026): begge voksne får indkomsten ved percentilen. Lineært inden for intervallerne, Pareto-hale over 10 mio. kr.",
  "intervaller": [
   {
    "fra": 0,
    "til": 100000,
    "antal": 522660,
    "gns": 30103
   },
   {
    "fra": 100000,
    "til": 200000,
    "antal": 551141,
    "gns": 159560
   },
   {
    "fra": 200000,
    "til": 300000,
    "antal": 1032059,
    "gns": 251286
   },
   {
    "fra": 300000,
    "til": 400000,
    "antal": 762331,
    "gns": 348925
   },
   {
    "fra": 400000,
    "til": 500000,
    "antal": 721302,
    "gns": 448807
   },
   {
    "fra": 500000,
    "til": 750000,
    "antal": 956004,
    "gns": 599265
   },
   {
    "fra": 750000,
    "til": 1000000,
    "antal": 267132,
    "gns": 850772
   },
   {
    "fra": 1000000,
    "til": 2000000,
    "antal": 161594,
    "gns": 1286362
   },
   {
    "fra": 2000000,
    "til": 3000000,
    "antal": 19997,
    "gns": 2397390
   },
   {
    "fra": 3000000,
    "til": 4000000,
    "antal": 7254,
    "gns": 3435010
   },
   {
    "fra": 4000000,
    "til": 5000000,
    "antal": 3566,
    "gns": 4449580
   },
   {
    "fra": 5000000,
    "til": 10000000,
    "antal": 5484,
    "gns": 6787618
   },
   {
    "fra": 10000000,
    "til": null,
    "antal": 2588,
    "gns": 24294156
   }
  ],
  "i_alt": 5013112
 },
  "afslag": {
   "note": "Afslag = 1 − realiseret handelspris / nedtagningspris (sidste udbudspris), begge i gennemsnitlig kr/m² for de SAMME realiserede handler. Beregnet pr. kvartal for de seneste 4 kvartaler. Median og interkvartilt spænd er taget over kvartalerne, ikke over enkelthandler, fordi data kun findes som gennemsnit. Forventet købspris = udbudspris × (1 − median_pct/100).",
   "median_pct": 2.9,
   "q1_pct": 2.76,
   "q3_pct": 3.06,
   "vaegtet_gns_pct": 2.92,
   "antal_salg": 154,
   "periode": "2025K3–2026K2",
   "kvartaler": {
    "2025K3": {
     "nedtagningspris_kr_m2": 59803,
     "handelspris_kr_m2": 57889,
     "solgte": 34,
     "afslag_pct": 3.2
    },
    "2025K4": {
     "nedtagningspris_kr_m2": 63929,
     "handelspris_kr_m2": 61999,
     "solgte": 42,
     "afslag_pct": 3.02
    },
    "2026K1": {
     "nedtagningspris_kr_m2": 58009,
     "handelspris_kr_m2": 56442,
     "solgte": 29,
     "afslag_pct": 2.7
    },
    "2026K2": {
     "nedtagningspris_kr_m2": 68056,
     "handelspris_kr_m2": 66167,
     "solgte": 49,
     "afslag_pct": 2.78
    }
   },
   "omraade": "Postnr. 2820 Gentofte, parcel-/rækkehuse",
   "kilde": "Finans Danmark, Boligmarkedsstatistikken: tabel BM011 (ejendomspriser efter postnr., priser på realiserede handler) og BM021 (solgte boliger efter postnr.)",
   "url": "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM011",
   "dato": "2026-12-09"
  }
 },
 "listings": {
  "meta": {
   "kilde": "home.dk, edc.dk, danbolig.dk, nybolig.dk, estate.dk (mæglerkædernes egne boligsider) + boligsiden.dk for de øvrige mæglere (LokalBolig, de Klauman, Bjørn & Byskov, RealMæglerne m.fl.)",
   "hentet": "2026-12-09",
   "antal": 69,
   "uden_koordinater": 0,
   "fravalgt": [],
   "note": "De første 43 huse er hentet fra fem kæders egne sider. 26 huse hos andre mæglere manglede og er tilføjet 2026-12-09 fra boligsiden.dk, som samler alle mægleres annoncer (samme liste som home.dk viser: 69 villaer og rækkehuse; home.dk viser 70, fordi en villalejlighed tæller med). Boliga blokerer automatiseret adgang (robots.txt)."
  },
  "listings": [
   {
    "adresse": "Byledet 3",
    "lat": 55.7481517271569,
    "lon": 12.5270918929753,
    "udbudspris": 17995000,
    "m2": 271,
    "grund_m2": 1086,
    "byggeaar": 2022,
    "vaerelser": 6,
    "ejerudgift_md": 11521,
    "energimaerke": "A2015",
    "oprettet": "2026-07-06",
    "liggetid_dage": 156,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4MjE5NjY4LCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/cd8bb55731127020a75f5735573ecd9d/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/byledet-3-2820-gentofte/sag-1600001900/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-1",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Fennevangen 26",
    "lat": 55.7468287625199,
    "lon": 12.5093623459882,
    "udbudspris": 10495000,
    "m2": 142,
    "grund_m2": 699,
    "byggeaar": 1934,
    "vaerelser": 4,
    "ejerudgift_md": 5964,
    "energimaerke": "E",
    "oprettet": "2026-05-27",
    "liggetid_dage": 196,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4MjM4OTM5LCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/cce132eff9d690c886bc2b7cdcd82fb3/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/fennevangen-26-2820-gentofte/sag-1600001887/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-2",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Parkovsvej 75",
    "lat": 55.7523873080981,
    "lon": 12.5572420077106,
    "udbudspris": 16795000,
    "m2": 266,
    "grund_m2": 826,
    "byggeaar": 1936,
    "vaerelser": 7,
    "ejerudgift_md": 12210,
    "energimaerke": "D",
    "oprettet": "2026-07-15",
    "liggetid_dage": 147,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4MzUyODQwLCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/60aeadf874d981a18fa8cfd6e276f8fa/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/parkovsvej-75-2820-gentofte/sag-1600001937/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-3",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ibstrupvej 14",
    "lat": 55.7642009996744,
    "lon": 12.5271758027013,
    "udbudspris": 13995000,
    "m2": 199,
    "grund_m2": 1142,
    "byggeaar": 1992,
    "vaerelser": 7,
    "ejerudgift_md": 8660,
    "energimaerke": "C",
    "oprettet": "2026-09-17",
    "liggetid_dage": 83,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4NDY4NjM4LCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/a0062e9cda6b65c993b048ea40df3ed9/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/ibstrupvej-14-2820-gentofte/sag-1600001867/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-4",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Toftekærsvej 11",
    "lat": 55.7487748504063,
    "lon": 12.5151358164747,
    "udbudspris": 11995000,
    "m2": 119,
    "grund_m2": 657,
    "byggeaar": 1934,
    "vaerelser": 5,
    "ejerudgift_md": 5643,
    "energimaerke": "D",
    "oprettet": "2026-10-14",
    "liggetid_dage": 56,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4NDkzNzI1LCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/0bb78d145442c3aa2bfd551bdde670a1/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/toftekaersvej-11-2820-gentofte/sag-1600002002/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-5",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Springbanen 85",
    "lat": 55.7450659631662,
    "lon": 12.5547054120004,
    "udbudspris": 10495000,
    "m2": 120,
    "grund_m2": 549,
    "byggeaar": 1951,
    "vaerelser": 4,
    "ejerudgift_md": 6132,
    "energimaerke": "C",
    "oprettet": "2026-11-05",
    "liggetid_dage": 34,
    "billede": "https://home.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4NTYwNjY0LCJNZWRpYVB1cnBvc2VJZCI6MTN9/imageHash/54771effa64b8efad2a09bb61e82ecab/imageSize/Assets/inline/True",
    "url": "https://home.dk/salg/huse-villaer/springbanen-85-2820-gentofte/sag-1600002009/",
    "kilde": "home.dk",
    "type": "Villa",
    "id": "home-6",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Jahnsensvej 25A",
    "lat": 55.7507396583622,
    "lon": 12.5469489426242,
    "udbudspris": 21950000,
    "m2": 224,
    "grund_m2": 647,
    "byggeaar": 1903,
    "vaerelser": 7,
    "ejerudgift_md": 7010,
    "energimaerke": "D",
    "liggetid_dage": 117,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2025/02-February/21/e7abf4eb-03f9-4e0a-8779-c926ee89ef27_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/jahnsensvej-25a/29106040/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-7",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Høeghsmindevej 50",
    "lat": 55.751644307488,
    "lon": 12.5486660944867,
    "udbudspris": 19995000,
    "m2": 284,
    "grund_m2": 984,
    "byggeaar": 1943,
    "vaerelser": 10,
    "ejerudgift_md": 9609,
    "energimaerke": "C",
    "liggetid_dage": 408,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/06-June/11/73dbceb7-6151-464c-8209-cb5fbef98563_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/hoeeghsmindevej-50/28203079/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-8",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Dronningemarken 8",
    "lat": 55.75233646534969,
    "lon": 12.5483463669937,
    "udbudspris": 22500000,
    "m2": 249,
    "grund_m2": 909,
    "byggeaar": 1935,
    "vaerelser": 7,
    "ejerudgift_md": 11136,
    "energimaerke": "E",
    "liggetid_dage": 59,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/09-September/18/e489d98c-8584-4739-b009-cba197ee347c_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/dronningemarken-8/26305963/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-9",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Søager 39",
    "lat": 55.743785325753905,
    "lon": 12.5258202926462,
    "udbudspris": 10995000,
    "m2": 194,
    "grund_m2": 715,
    "byggeaar": 1952,
    "vaerelser": 5,
    "ejerudgift_md": 5871,
    "energimaerke": "E",
    "liggetid_dage": 185,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/06-June/05/1fefebd4-7d8a-4d9a-9d2a-c35d46fad89e_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/soeager-39/28203219/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-10",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ved Ermelunden 2",
    "lat": 55.7654525624387,
    "lon": 12.5326318828147,
    "udbudspris": 14200000,
    "m2": 147,
    "grund_m2": 660,
    "byggeaar": 1947,
    "vaerelser": 6,
    "ejerudgift_md": 7820,
    "energimaerke": "D",
    "liggetid_dage": 146,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/06-June/18/4fb86bdc-74de-46dd-83f6-5da4fcf6e714_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/raekkehus/2820-gentofte/ved-ermelunden-2/26305991/",
    "kilde": "edc.dk",
    "type": "Rækkehus",
    "id": "edc-11",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Baunelukket 3",
    "lat": 55.743915622503,
    "lon": 12.544029822503,
    "udbudspris": 12495000,
    "m2": 147,
    "grund_m2": 600,
    "byggeaar": 1963,
    "vaerelser": 5,
    "ejerudgift_md": 6050,
    "energimaerke": "D",
    "liggetid_dage": 70,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/08-August/26/2f24229e-0212-4997-bf65-a712c65dbe49_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/baunelukket-3/28203260/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-12",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ved Ermelunden 20",
    "lat": 55.765356621844,
    "lon": 12.533669126484,
    "udbudspris": 11500000,
    "m2": 119,
    "grund_m2": 391,
    "byggeaar": 1947,
    "vaerelser": 5,
    "ejerudgift_md": 5817,
    "energimaerke": "D",
    "liggetid_dage": 40,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/10-October/23/9bef2e51-97b8-4980-806a-712602ac6670_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/raekkehus/2820-gentofte/ved-ermelunden-20/26306054/",
    "kilde": "edc.dk",
    "type": "Rækkehus",
    "id": "edc-13",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Tagestorp 8",
    "lat": 55.75179630578,
    "lon": 12.553093800877,
    "udbudspris": 19995000,
    "m2": 232,
    "grund_m2": 1273,
    "byggeaar": 1937,
    "vaerelser": 7,
    "ejerudgift_md": 12642,
    "energimaerke": "D",
    "liggetid_dage": 19,
    "oprettet": null,
    "billede": "https://billeder.edc.dk/edcmedia/2026/11-November/11/50b78b33-8675-4fdc-a16c-08139214e8ef_Size1920x1080.jpg?fit=max&w=1200&h=630",
    "url": "https://www.edc.dk/alle-boliger/villa/2820-gentofte/tagestorp-8/11304497/",
    "kilde": "edc.dk",
    "type": "Villa",
    "id": "edc-14",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Sauntes Vænge 10",
    "lat": 55.7592597882,
    "lon": 12.5337725018,
    "udbudspris": 8750000,
    "m2": 112,
    "grund_m2": 285,
    "byggeaar": 1949,
    "vaerelser": 5,
    "ejerudgift_md": 6404,
    "energimaerke": "D",
    "oprettet": "2026-03-31",
    "liggetid_dage": 253,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MjgwNTM1LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/5d445d4c663963a16b73752d9ff07b8b/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/raekkehus/0360000916-036/",
    "kilde": "danbolig.dk",
    "type": "Rækkehus",
    "id": "danbolig-15",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Herredsvej 42",
    "lat": 55.7517924776,
    "lon": 12.5066863931,
    "udbudspris": 14995000,
    "m2": 236,
    "grund_m2": 1090,
    "byggeaar": 1933,
    "vaerelser": 6,
    "ejerudgift_md": 5801,
    "energimaerke": "A2010",
    "oprettet": "2026-08-10",
    "liggetid_dage": 121,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDYyODI2LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/997f1502bf94088257f507c210bf8066/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710000834-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-16",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Nymosevej 16, st.",
    "lat": 55.7444529012,
    "lon": 12.5200141609,
    "udbudspris": 7295000,
    "m2": 101,
    "grund_m2": 900,
    "byggeaar": 1931,
    "vaerelser": 3,
    "ejerudgift_md": 2848,
    "energimaerke": "D",
    "oprettet": "2026-05-04",
    "liggetid_dage": 219,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4ODI3Nzg5LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/0082dc885baf25fc1cfc9aea90409c3b/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710001000-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-17",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ellegårdsvej 37",
    "lat": 55.7371564924,
    "lon": 12.5314610082,
    "udbudspris": 11995000,
    "m2": 180,
    "grund_m2": 1051,
    "byggeaar": 1951,
    "vaerelser": 7,
    "ejerudgift_md": 6305,
    "energimaerke": "C",
    "oprettet": "2026-05-20",
    "liggetid_dage": 203,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4ODMyMDA3LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/bcb86c32f57e4358fbe6fc839ebdc64f/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710001007-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-18",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Frugtparken 29",
    "lat": 55.7452846284,
    "lon": 12.5248543364,
    "udbudspris": 9495000,
    "m2": 144,
    "grund_m2": 748,
    "byggeaar": 1950,
    "vaerelser": 6,
    "ejerudgift_md": 6155,
    "energimaerke": "E",
    "oprettet": "2026-08-10",
    "liggetid_dage": 121,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDEwNDE0LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/d8318f3033812c3696eaca57003a77d6/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710001034-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-19",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Sognevej 42",
    "lat": 55.7509700234,
    "lon": 12.5102852182,
    "udbudspris": 9995000,
    "m2": 106,
    "grund_m2": 605,
    "byggeaar": 1933,
    "vaerelser": 5,
    "ejerudgift_md": 4501,
    "energimaerke": "D",
    "oprettet": "2026-07-01",
    "liggetid_dage": 161,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4OTcwMjc4LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/3e43d351a786a5db34d6dc6a9c367701/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710001064-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-20",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Grænsevej 7",
    "lat": 55.7512333476,
    "lon": 12.5016357589,
    "udbudspris": 9500000,
    "m2": 153,
    "grund_m2": 810,
    "byggeaar": 1980,
    "vaerelser": 5,
    "ejerudgift_md": 5456,
    "energimaerke": "D",
    "oprettet": "2026-08-04",
    "liggetid_dage": 127,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDc4NTU0LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/712fa32518621dbc53add4fe79a78f0b/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/1710001085-171/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-21",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ranunkelvej 8",
    "lat": 55.7387277925,
    "lon": 12.54115233,
    "udbudspris": 14995000,
    "m2": 226,
    "grund_m2": 979,
    "byggeaar": 1950,
    "vaerelser": 8,
    "ejerudgift_md": 7436,
    "energimaerke": "C",
    "oprettet": "2026-09-25",
    "liggetid_dage": 75,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MzA1MTQ2LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/5160da19fbdd32a05544f9544897db9f/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000298-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-22",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Søbredden 9B",
    "lat": 55.75059814,
    "lon": 12.5269813593,
    "udbudspris": 8995000,
    "m2": 143,
    "grund_m2": 630,
    "byggeaar": 1954,
    "vaerelser": 5,
    "ejerudgift_md": 5016,
    "energimaerke": "D",
    "oprettet": "2026-09-24",
    "liggetid_dage": 76,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MzAzOTM0LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/018820f039c771bb676be0fe7ffacdb0/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000542-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-23",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Smakkegårdsvej 65",
    "lat": 55.7563312136,
    "lon": 12.5374381301,
    "udbudspris": 12995000,
    "m2": 269,
    "grund_m2": 1070,
    "byggeaar": 1953,
    "vaerelser": 8,
    "ejerudgift_md": 10822,
    "energimaerke": "E",
    "oprettet": "2026-09-11",
    "liggetid_dage": 89,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MTc2MjM4LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/500b335d62db545ff0974984d8d95ff6/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000641-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-24",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Søtoften 41",
    "lat": 55.7545114367,
    "lon": 12.5351992073,
    "udbudspris": 12995000,
    "m2": 190,
    "grund_m2": 650,
    "byggeaar": 1914,
    "vaerelser": 7,
    "ejerudgift_md": 6680,
    "energimaerke": "C",
    "oprettet": "2026-11-04",
    "liggetid_dage": 35,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5NDI0NjM2LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/3baf26f86824c672f4fcc8fc3c42754c/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000764-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-25",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Kløckersvej 6",
    "lat": 55.7461605071,
    "lon": 12.5444520859,
    "udbudspris": 18495000,
    "m2": 200,
    "grund_m2": 1139,
    "byggeaar": 1921,
    "vaerelser": 7,
    "ejerudgift_md": 9279,
    "energimaerke": "C",
    "oprettet": "2026-07-02",
    "liggetid_dage": 160,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDYzOTAwLCJNZWRpYVB1cnBvc2VJZCI6MjN9/imageHash/10b25596313387ca39b9d0f2515a554f/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000778-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-26",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Prins Valdemars Vej 27",
    "lat": 55.7574948382,
    "lon": 12.5408492328,
    "udbudspris": 15750000,
    "m2": 230,
    "grund_m2": 947,
    "byggeaar": 1944,
    "vaerelser": 6,
    "ejerudgift_md": 10868,
    "energimaerke": "F",
    "oprettet": "2026-11-24",
    "liggetid_dage": 15,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5NDYzODYxLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/be5576d7a75c1825944bd93fed79219d/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000800-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-27",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Dalvej 24",
    "lat": 55.7633299195,
    "lon": 12.5494871814,
    "udbudspris": 14995000,
    "m2": 171,
    "grund_m2": 1182,
    "byggeaar": 1934,
    "vaerelser": 6,
    "ejerudgift_md": 9089,
    "energimaerke": "C",
    "oprettet": "2026-03-24",
    "liggetid_dage": 260,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MzcxMjY3LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/ba266955a6b2e6063dec4138d2614a74/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000866-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-28",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Kløckersvej 1",
    "lat": 55.7465119221,
    "lon": 12.5436697175,
    "udbudspris": 11995000,
    "m2": 152,
    "grund_m2": 602,
    "byggeaar": 1975,
    "vaerelser": 5,
    "ejerudgift_md": 6790,
    "energimaerke": "G",
    "oprettet": "2026-11-11",
    "liggetid_dage": 28,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5NDQyMjQ3LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/27f8bf8784ca46564aafcaa607c3c42a/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000888-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-29",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Adolphsvej 12",
    "lat": 55.7476464674,
    "lon": 12.5552615456,
    "udbudspris": 17995000,
    "m2": 211,
    "grund_m2": 630,
    "byggeaar": 1914,
    "vaerelser": 8,
    "ejerudgift_md": 9506,
    "energimaerke": "C",
    "oprettet": "2026-08-11",
    "liggetid_dage": 120,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDM5MzA3LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/7d5c6214797ce11767b3d5212adfd875/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000944-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-30",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Soløsevej 29",
    "lat": 55.7668509135,
    "lon": 12.5407977019,
    "udbudspris": 15995000,
    "m2": 162,
    "grund_m2": 1104,
    "byggeaar": 1934,
    "vaerelser": 6,
    "ejerudgift_md": 6545,
    "energimaerke": "D",
    "oprettet": "2026-06-30",
    "liggetid_dage": 162,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MDUyNjcyLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/51f53bd0a387494a6fe33d4e11160e8c/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000948-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-31",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Baunegårdsvej 23",
    "lat": 55.7443759847,
    "lon": 12.5451478579,
    "udbudspris": 13995000,
    "m2": 153,
    "grund_m2": 781,
    "byggeaar": 1928,
    "vaerelser": 6,
    "ejerudgift_md": 7087,
    "energimaerke": "B",
    "oprettet": "2026-09-03",
    "liggetid_dage": 97,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MjI1MTM1LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/4dbc2ff3f6f66743048a2e747fec746a/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000969-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-32",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Prins Valdemars Vej 29",
    "lat": 55.7575964779,
    "lon": 12.5412251993,
    "udbudspris": 13495000,
    "m2": 153,
    "grund_m2": 947,
    "byggeaar": 1948,
    "vaerelser": 7,
    "ejerudgift_md": 7015,
    "energimaerke": "E",
    "oprettet": "2026-11-20",
    "liggetid_dage": 19,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MjQ0OTgxLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/2c754dbd23cff19e91b13d17783e2df4/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420000983-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-33",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Kildeskovsvej 40A",
    "lat": 55.7459506621,
    "lon": 12.5497778214,
    "udbudspris": 11295000,
    "m2": 121,
    "grund_m2": 504,
    "byggeaar": 1997,
    "vaerelser": 5,
    "ejerudgift_md": 5936,
    "energimaerke": "B",
    "oprettet": "2026-11-06",
    "liggetid_dage": 33,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5MzY0NjMwLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/8bc3f4ef3504326b9c113db1a7ab4cf8/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420001004-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-34",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Skolevej 17",
    "lat": 55.7454363226,
    "lon": 12.5485066717,
    "udbudspris": 13995000,
    "m2": 135,
    "grund_m2": 829,
    "byggeaar": 1931,
    "vaerelser": 5,
    "ejerudgift_md": 7413,
    "energimaerke": "D",
    "oprettet": "2026-11-19",
    "liggetid_dage": 20,
    "billede": "https://danbolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo5NDQ4OTQwLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/ccff0a1def9bc84dc6693307b9a23f7a/imageSize/assets/inline/true",
    "url": "https://danbolig.dk/bolig/gentofte/2820/villa/2420001009-242/",
    "kilde": "danbolig.dk",
    "type": "Villa",
    "id": "danbolig-35",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ermelundsvej 114C",
    "lat": 55.7648326393635,
    "lon": 12.5375902166096,
    "udbudspris": 9995000,
    "m2": 92,
    "grund_m2": 1487,
    "byggeaar": 1984,
    "vaerelser": 3,
    "ejerudgift_md": 5460,
    "energimaerke": "C",
    "oprettet": "2026-04-24",
    "liggetid_dage": 229,
    "billede": "https://estate.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjoyMDgwOTA3LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/4d283eb010c0c5e6df3bd969c09a6bb0/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.estate.dk/raekkehus/2820/ermelundsvej/n102897/n1028970000353",
    "kilde": "estate.dk",
    "type": "Rækkehus",
    "id": "estate-36",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ericastien 11",
    "lat": 55.7441231439821,
    "lon": 12.511955227347,
    "udbudspris": 6995000,
    "m2": 112,
    "grund_m2": 224,
    "byggeaar": 1968,
    "vaerelser": 4,
    "ejerudgift_md": 3897,
    "energimaerke": "D",
    "oprettet": "2026-10-26",
    "liggetid_dage": 44,
    "billede": "https://nybolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4ODM0OTAwLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/39142125e37b29a8dcf9c6c9bbd9297a/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.nybolig.dk/raekkehus/2820/ericastien/n260410/n2604100000328",
    "kilde": "nybolig.dk",
    "type": "Rækkehus",
    "id": "nybolig-37",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Byledet 4",
    "lat": 55.7485105857423,
    "lon": 12.5264926146883,
    "udbudspris": 10495000,
    "m2": 172,
    "grund_m2": 788,
    "byggeaar": 1935,
    "vaerelser": 6,
    "ejerudgift_md": 5531,
    "energimaerke": "E",
    "oprettet": "2026-05-26",
    "liggetid_dage": 197,
    "billede": "https://nybolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4OTM1NDczLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/11baed5ec15e7e9c0cc9880b52df3ca3/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.nybolig.dk/villa/2820/byledet/n260410/n2604100000260",
    "kilde": "nybolig.dk",
    "type": "Villa",
    "id": "nybolig-38",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Parkovsvej 2",
    "lat": 55.7531443094597,
    "lon": 12.5456192784922,
    "udbudspris": 24000000,
    "m2": 306,
    "grund_m2": 1182,
    "byggeaar": 1937,
    "vaerelser": 9,
    "ejerudgift_md": 13771,
    "energimaerke": "C",
    "oprettet": "2026-09-21",
    "liggetid_dage": 79,
    "billede": "https://nybolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4NzUzMTIwLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/30d41ea4666c976a507d445fb1d9edac/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.nybolig.dk/villa/2820/parkovsvej/n260410/n2604100000318",
    "kilde": "nybolig.dk",
    "type": "Villa",
    "id": "nybolig-39",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Tjørnegårdsvej 6",
    "lat": 55.754716819207,
    "lon": 12.5336779079278,
    "udbudspris": 13495000,
    "m2": 153,
    "grund_m2": 715,
    "byggeaar": 1918,
    "vaerelser": 6,
    "ejerudgift_md": 6750,
    "energimaerke": "D",
    "oprettet": "2026-09-08",
    "liggetid_dage": 92,
    "billede": "https://nybolig.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjo4NzAwNzM2LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/bdb65cdee6956df1e03f86a00461a9b0/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.nybolig.dk/villa/2820/tjoernegaardsvej/n260410/n2604100000306",
    "kilde": "nybolig.dk",
    "type": "Villa",
    "id": "nybolig-40",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Paul-Petersensvej 17",
    "lat": 55.7510643280074,
    "lon": 12.5411229498154,
    "udbudspris": 11500000,
    "m2": 140,
    "grund_m2": 1402,
    "byggeaar": 1902,
    "vaerelser": 4,
    "ejerudgift_md": 5787,
    "energimaerke": "C",
    "oprettet": "2026-06-12",
    "liggetid_dage": 180,
    "billede": "https://estate.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjoyMDg2Mzg2LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/069b4a2c90f04d6aaab5e9b0baf76eb1/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.estate.dk/villa/2820/paulpetersensvej/n102897/n1028970000396",
    "kilde": "estate.dk",
    "type": "Villa",
    "id": "estate-41",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ibstrupvej 20A",
    "lat": 55.7638943003522,
    "lon": 12.5284961657512,
    "udbudspris": 12695000,
    "m2": 214,
    "grund_m2": 841,
    "byggeaar": 1957,
    "vaerelser": 6,
    "ejerudgift_md": 7699,
    "energimaerke": "D",
    "oprettet": "2026-05-01",
    "liggetid_dage": 222,
    "billede": "https://estate.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjoyMDQ2MTMzLCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/74e9244ce272fd6f8c9fbb94127d1fc4/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.estate.dk/villa/2820/ibstrupvej/n102897/n1028970000363",
    "kilde": "estate.dk",
    "type": "Villa",
    "id": "estate-42",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ericavej 33",
    "lat": 55.7411211312799,
    "lon": 12.5193729620342,
    "udbudspris": 7800000,
    "m2": 122,
    "grund_m2": 739,
    "byggeaar": 1927,
    "vaerelser": 4,
    "ejerudgift_md": 4893,
    "energimaerke": "D",
    "oprettet": "2026-11-10",
    "liggetid_dage": 29,
    "billede": "https://estate.mindworking.eu/api/mediaData/mediaDataMediaPurposeId/SU1lZGlhRGF0YTp7Ik1lZGlhRGF0YUlkIjoyMTg4MDM4LCJNZWRpYVB1cnBvc2VJZCI6MjJ9/imageHash/c15454e74189b48b123e7b3b966474f4/imageSize/Assets/inline/True?bgcolor=ffffff&dpi=72&jq=70&tp=rgb&fo=1&w=1920&h=1200",
    "url": "https://www.estate.dk/villa/2820/ericavej/n102897/n1028970000522",
    "kilde": "estate.dk",
    "type": "Villa",
    "id": "estate-43",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Adolphsvej 36",
    "lat": 55.748196,
    "lon": 12.549378,
    "udbudspris": 15995000,
    "m2": 222,
    "grund_m2": 1305,
    "byggeaar": 1933,
    "vaerelser": 7,
    "ejerudgift_md": 9256,
    "energimaerke": "D",
    "oprettet": "2026-12-01",
    "liggetid_dage": 8,
    "billede": "https://images.boligsiden.dk/images/case/b2b2d85e-54de-4b59-9116-a3b85df7fd4b/600x400/1db099e6-4faf-446d-a941-ba72a55602f6.webp?h=3665abef78b38d45e3c85231ca6c06fef8d99d7d7059b78210e304b5059e567e",
    "url": "https://www.boligsiden.dk/viderestillingekstern/b2b2d85e-54de-4b59-9116-a3b85df7fd4b",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-1",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Begoniavej 22",
    "lat": 55.73828,
    "lon": 12.542826,
    "udbudspris": 14995000,
    "m2": 261,
    "grund_m2": 1526,
    "byggeaar": 1932,
    "vaerelser": 10,
    "ejerudgift_md": 13409,
    "energimaerke": "C",
    "oprettet": "2025-06-12",
    "liggetid_dage": 545,
    "billede": "https://images.boligsiden.dk/images/case/7c81dcce-f296-4eea-83fb-5f854ae010c6/600x400/f6d218fe-3e7a-4936-b0d6-40525aa5d34a.webp?h=010ad82a8e08b84fbef1fd3eeeec29a50b25fc518f4b0af476375f2e83c31396",
    "url": "https://www.boligsiden.dk/viderestillingekstern/7c81dcce-f296-4eea-83fb-5f854ae010c6",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-2",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ellebækvej 15",
    "lat": 55.740475,
    "lon": 12.530464,
    "udbudspris": 10995000,
    "m2": 128,
    "grund_m2": 856,
    "byggeaar": 1931,
    "vaerelser": 6,
    "ejerudgift_md": 6230,
    "energimaerke": "D",
    "oprettet": "2026-08-10",
    "liggetid_dage": 121,
    "billede": "https://images.boligsiden.dk/images/case/7d63d1b1-ad84-40bd-8631-cde30e0f9fc8/600x400/6663c6cb-4236-4ef1-aec8-0fe05ce0be73.webp?h=9a5c54db646b5ab80bd898724d95f3dd7574e21917820754daf90482f13a131f",
    "url": "https://www.boligsiden.dk/viderestillingekstern/7d63d1b1-ad84-40bd-8631-cde30e0f9fc8",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-3",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Fuglegårdsvej 30",
    "lat": 55.743103,
    "lon": 12.528041,
    "udbudspris": 13995000,
    "m2": 231,
    "grund_m2": 1050,
    "byggeaar": 1875,
    "vaerelser": 6,
    "ejerudgift_md": 5227,
    "energimaerke": "B",
    "oprettet": "2026-10-05",
    "liggetid_dage": 65,
    "billede": "https://images.boligsiden.dk/images/case/692baf38-4efa-4511-8a2e-f73ad198bc62/600x400/0260372b-3e07-47ea-85b5-46a989e071ac.webp?h=afcaa741ce9930c8b42a64d8e685d24479c32cb13ef8c3cbe452c0cc293c9b2c",
    "url": "https://www.boligsiden.dk/viderestillingekstern/692baf38-4efa-4511-8a2e-f73ad198bc62",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-4",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Henning Bojesens Vej 2",
    "lat": 55.752956,
    "lon": 12.539097,
    "udbudspris": 25995000,
    "m2": 346,
    "grund_m2": 1166,
    "byggeaar": 1909,
    "vaerelser": 7,
    "ejerudgift_md": 16152,
    "energimaerke": "C",
    "oprettet": "2026-11-26",
    "liggetid_dage": 13,
    "billede": "https://images.boligsiden.dk/images/case/ed78ea5b-925f-483c-9992-ef608fa8faca/600x400/3fe63967-d051-4701-a845-7e035ee012b7.webp?h=6df17279bd2cfd814e5729714faab6412a2ab0a2f0f48063c2ecbbbe36cc96c1",
    "url": "https://www.boligsiden.dk/viderestillingekstern/ed78ea5b-925f-483c-9992-ef608fa8faca",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-5",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Høeghsmindevej 47",
    "lat": 55.74847,
    "lon": 12.552587,
    "udbudspris": 14223000,
    "m2": 202,
    "grund_m2": 566,
    "byggeaar": 1912,
    "vaerelser": 6,
    "ejerudgift_md": 8454,
    "energimaerke": "C",
    "oprettet": "2026-03-03",
    "liggetid_dage": 281,
    "billede": "https://images.boligsiden.dk/images/case/0864e5f2-2852-46e1-8000-e67330b74b1a/600x400/4cbbffb5-c192-42ac-85ad-f0d220c79231.webp?h=a418ac27241331daffa0d04abf60cd91dfe41375505af1381283d9f3c63fc25a",
    "url": "https://www.boligsiden.dk/viderestillingekstern/0864e5f2-2852-46e1-8000-e67330b74b1a",
    "kilde": "&LIVING Gentofte | Vangede",
    "type": "Villa",
    "id": "bs-6",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Høeghsmindevej 63C",
    "lat": 55.750378,
    "lon": 12.54941,
    "udbudspris": 8995000,
    "m2": 82,
    "grund_m2": 594,
    "byggeaar": 1891,
    "vaerelser": 4,
    "ejerudgift_md": 4618,
    "energimaerke": "C",
    "oprettet": "2026-08-19",
    "liggetid_dage": 112,
    "billede": "https://images.boligsiden.dk/images/case/72573fcd-f879-4478-8a9a-5d7c81834060/600x400/283afbb1-a36d-414d-a714-c05002e6449c.webp?h=931d83c11eb5fe4b89ac3beef1eec8da8596a5e1a7abd317d1a11f596560d21f",
    "url": "https://www.boligsiden.dk/viderestillingekstern/72573fcd-f879-4478-8a9a-5d7c81834060",
    "kilde": "C A R L S S O N L I V I N G",
    "type": "Villa",
    "id": "bs-7",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Høeghsmindevej 81",
    "lat": 55.752087,
    "lon": 12.546636,
    "udbudspris": 16195000,
    "m2": 248,
    "grund_m2": 1041,
    "byggeaar": 1939,
    "vaerelser": 9,
    "ejerudgift_md": 9079,
    "energimaerke": "D",
    "oprettet": "2026-05-14",
    "liggetid_dage": 209,
    "billede": "https://images.boligsiden.dk/images/case/b647d26e-8fff-4c08-af73-408521700aa7/600x400/d8170d8a-ef7e-4479-862b-798b316dc1aa.webp?h=2a9217826820aec55380d75b27adf5a1c19228cf004b176e2eb2f5363c285b01",
    "url": "https://www.boligsiden.dk/viderestillingekstern/b647d26e-8fff-4c08-af73-408521700aa7",
    "kilde": "Ejendomsmægler Fisker & Liljengren ApS",
    "type": "Villa",
    "id": "bs-8",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Jægersborg Alle 150A",
    "lat": 55.76197,
    "lon": 12.538951,
    "udbudspris": 11900000,
    "m2": 216,
    "grund_m2": 413,
    "byggeaar": 1770,
    "vaerelser": 4,
    "ejerudgift_md": 12167,
    "energimaerke": null,
    "oprettet": "2026-03-05",
    "liggetid_dage": 279,
    "billede": "https://images.boligsiden.dk/images/case/84dc621c-60dc-4e00-a8d1-ea69d9600e73/600x400/fe12238b-c0df-4f4f-b912-64bd5a9feb39.webp?h=24f099af4f015ac7f53476486b695706f59940993c022708ab69f1488b41ab9f",
    "url": "https://www.boligsiden.dk/viderestillingekstern/84dc621c-60dc-4e00-a8d1-ea69d9600e73",
    "kilde": "Jenny Eliassen, ejendomsmægler & valuar, MDE",
    "type": "Rækkehus",
    "id": "bs-9",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Jægersborg Alle 155",
    "lat": 55.76245,
    "lon": 12.534977,
    "udbudspris": 9995000,
    "m2": 130,
    "grund_m2": 703,
    "byggeaar": 1835,
    "vaerelser": 5,
    "ejerudgift_md": 5688,
    "energimaerke": "B",
    "oprettet": "2026-11-10",
    "liggetid_dage": 29,
    "billede": "https://images.boligsiden.dk/images/case/d4cdf8e5-5583-4f73-8271-199cb9f3e3cd/600x400/feab4fe8-0fc3-4c52-baa5-4342641c0a37.webp?h=0cdf32b4e8d7a677e70836656af3e12daf0e6ecdafaa963f69191b16473108c0",
    "url": "https://www.boligsiden.dk/viderestillingekstern/d4cdf8e5-5583-4f73-8271-199cb9f3e3cd",
    "kilde": "Bjørn & Byskov Gentofte",
    "type": "Villa",
    "id": "bs-10",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Kløckersvej 3A",
    "lat": 55.746662,
    "lon": 12.544129,
    "udbudspris": 15995000,
    "m2": 158,
    "grund_m2": 653,
    "byggeaar": 1921,
    "vaerelser": 6,
    "ejerudgift_md": 6340,
    "energimaerke": "C",
    "oprettet": "2026-09-24",
    "liggetid_dage": 76,
    "billede": "https://images.boligsiden.dk/images/case/c0cb168b-b21a-4e4d-bb2f-e323ecddff8b/600x400/1be14e6d-19f1-4257-b3ee-115ab820acea.webp?h=5e46d2143070cf09e77994341fc4e6227d1fecc6a5ff200c35b9313c2676ccea",
    "url": "https://www.boligsiden.dk/viderestillingekstern/c0cb168b-b21a-4e4d-bb2f-e323ecddff8b",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-11",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Kærvangen 39",
    "lat": 55.743214,
    "lon": 12.528078,
    "udbudspris": 12995000,
    "m2": 187,
    "grund_m2": 1050,
    "byggeaar": 1875,
    "vaerelser": 6,
    "ejerudgift_md": 3962,
    "energimaerke": "B",
    "oprettet": "2026-10-05",
    "liggetid_dage": 65,
    "billede": "https://images.boligsiden.dk/images/case/7b1102e3-150c-48c6-b508-fcb64d7a79c1/600x400/4f19bda8-01f2-4b1c-96a3-6c25eca4ad3a.webp?h=b31387f522e265c1d43ae2afdf852ea49cbe20271732bafb4c0eb808a9c07a49",
    "url": "https://www.boligsiden.dk/viderestillingekstern/7b1102e3-150c-48c6-b508-fcb64d7a79c1",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-12",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Liljevej 15",
    "lat": 55.74301,
    "lon": 12.541565,
    "udbudspris": 13500000,
    "m2": 133,
    "grund_m2": 355,
    "byggeaar": 1901,
    "vaerelser": 5,
    "ejerudgift_md": 6183,
    "energimaerke": "C",
    "oprettet": "2026-11-12",
    "liggetid_dage": 27,
    "billede": "https://images.boligsiden.dk/images/case/8426801d-34ee-4350-ae00-0ae8708c653f/600x400/b48ac28b-f913-4d87-9b38-ace04974f858.webp?h=ca0c1f456d64885c64d4fcddc8c540d1d2efa78be3614009566630409871518f",
    "url": "https://www.boligsiden.dk/viderestillingekstern/8426801d-34ee-4350-ae00-0ae8708c653f",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-13",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Lyngbyvej 416B",
    "lat": 55.75071,
    "lon": 12.52603,
    "udbudspris": 5995000,
    "m2": 109,
    "grund_m2": 896,
    "byggeaar": 1984,
    "vaerelser": 4,
    "ejerudgift_md": 4150,
    "energimaerke": "B",
    "oprettet": "2026-09-15",
    "liggetid_dage": 85,
    "billede": "https://images.boligsiden.dk/images/case/9ddce8ce-29c8-4601-94cb-01ffc1390617/600x400/c2c71e52-b699-479d-b4ea-4268ccfffeec.webp?h=9a8de95043843d4522cb518923965e80d284e905d47d7fb429951c6565d4165a",
    "url": "https://www.boligsiden.dk/viderestillingekstern/9ddce8ce-29c8-4601-94cb-01ffc1390617",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-14",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Paul-Petersensvej 15",
    "lat": 55.751335,
    "lon": 12.541224,
    "udbudspris": 28000000,
    "m2": 379,
    "grund_m2": 1091,
    "byggeaar": 1923,
    "vaerelser": 9,
    "ejerudgift_md": 20976,
    "energimaerke": "B",
    "oprettet": "2026-06-11",
    "liggetid_dage": 181,
    "billede": "https://images.boligsiden.dk/images/case/734aed37-4167-410d-b7fc-d0cabb69302d/600x400/e18398c2-3772-4715-8790-798336cec639.webp?h=b879eb5fcc4199ecb1e37c9f9c0dc6fb3e6d5777744975381a78945018c4cee7",
    "url": "https://www.boligsiden.dk/viderestillingekstern/734aed37-4167-410d-b7fc-d0cabb69302d",
    "kilde": "Lars Elbæk ApS",
    "type": "Villa",
    "id": "bs-15",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Prins Valdemars Vej 45",
    "lat": 55.758953,
    "lon": 12.542856,
    "udbudspris": 14995000,
    "m2": 132,
    "grund_m2": 700,
    "byggeaar": 1948,
    "vaerelser": 5,
    "ejerudgift_md": 6243,
    "energimaerke": "E",
    "oprettet": "2026-10-05",
    "liggetid_dage": 65,
    "billede": "https://images.boligsiden.dk/images/case/b11d1b51-fde1-41d6-95f5-c1ecd7b74456/600x400/88bec7c7-eed9-4b32-b9de-b66266a09f17.webp?h=d70735e4972436becaaf85715eef0c455c3689a0607409f58970a3721aa4e629",
    "url": "https://www.boligsiden.dk/viderestillingekstern/b11d1b51-fde1-41d6-95f5-c1ecd7b74456",
    "kilde": "Bjørn & Byskov Gentofte",
    "type": "Villa",
    "id": "bs-16",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Resedavej 11",
    "lat": 55.741245,
    "lon": 12.53788,
    "udbudspris": 11250000,
    "m2": 214,
    "grund_m2": 720,
    "byggeaar": 1923,
    "vaerelser": 6,
    "ejerudgift_md": 7091,
    "energimaerke": "E",
    "oprettet": "2025-08-01",
    "liggetid_dage": 495,
    "billede": "https://images.boligsiden.dk/images/case/4626b962-2298-44fa-8232-24fb1392d564/600x400/f526dafd-f433-4cf2-b60f-ff1f3df029ef.webp?h=04c2ac755d9feaec28b08d5253c9d41f5e36660952e424bc4a34320ef7cc269f",
    "url": "https://www.boligsiden.dk/viderestillingekstern/4626b962-2298-44fa-8232-24fb1392d564",
    "kilde": "de Klauman",
    "type": "Villa",
    "id": "bs-17",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ræveskovsvej 3B",
    "lat": 55.754032,
    "lon": 12.523362,
    "udbudspris": 12750000,
    "m2": 242,
    "grund_m2": 925,
    "byggeaar": 1923,
    "vaerelser": 8,
    "ejerudgift_md": 6338,
    "energimaerke": "C",
    "oprettet": "2026-06-04",
    "liggetid_dage": 188,
    "billede": "https://images.boligsiden.dk/images/case/3b7f20c6-05d8-44e3-b857-f513d083cd9a/600x400/21b2ee26-3fcd-4e97-836b-03312a10420f.webp?h=0b2e9157a278fe219cc7d18dc7d1ea7bf3ee28e07edcf1417714ed5129efe4ce",
    "url": "https://www.boligsiden.dk/viderestillingekstern/3b7f20c6-05d8-44e3-b857-f513d083cd9a",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-18",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Skovrankevej 3",
    "lat": 55.74426,
    "lon": 12.539313,
    "udbudspris": 11645000,
    "m2": 146,
    "grund_m2": 360,
    "byggeaar": 1937,
    "vaerelser": 5,
    "ejerudgift_md": 6937,
    "energimaerke": "D",
    "oprettet": "2026-03-17",
    "liggetid_dage": 267,
    "billede": "https://images.boligsiden.dk/images/case/da88e25c-7c20-4c36-88b2-3e626922fc1a/600x400/00a43ae2-3763-4bcd-80fe-a47bb7b9f24a.webp?h=853d7a010574be0e256d8a8b3518ac29e7b6e9249b5b8cc327cc4896b89fb02a",
    "url": "https://www.boligsiden.dk/viderestillingekstern/da88e25c-7c20-4c36-88b2-3e626922fc1a",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-19",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Skovvej 18",
    "lat": 55.763138,
    "lon": 12.547065,
    "udbudspris": 24995000,
    "m2": 296,
    "grund_m2": 1185,
    "byggeaar": 2025,
    "vaerelser": 7,
    "ejerudgift_md": 23386,
    "energimaerke": "A2010",
    "oprettet": "2026-11-10",
    "liggetid_dage": 29,
    "billede": "https://images.boligsiden.dk/images/case/aebbd983-7240-481c-a5fb-28ad1041e788/600x400/f82c0181-3517-4c92-b1e8-6675d7127fd0.webp?h=2820836ae66238de2188ef09d20f01c9747c9ed2b4b81b517eb9fe150b73f1fd",
    "url": "https://www.boligsiden.dk/viderestillingekstern/aebbd983-7240-481c-a5fb-28ad1041e788",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-20",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Sognegrænsen 2",
    "lat": 55.7476,
    "lon": 12.507508,
    "udbudspris": 11995000,
    "m2": 195,
    "grund_m2": 773,
    "byggeaar": 1935,
    "vaerelser": 7,
    "ejerudgift_md": 7383,
    "energimaerke": "C",
    "oprettet": "2026-09-02",
    "liggetid_dage": 98,
    "billede": "https://images.boligsiden.dk/images/case/a1a0ffdb-c6cc-4bce-8de4-a65ce9e947cd/600x400/e566451d-101c-47ef-8336-7aca6f5fc43e.webp?h=eeaa6abbf7decde679dd0f1b15b745e0e05ed633fd61bbfdf2df554e77d4f523",
    "url": "https://www.boligsiden.dk/viderestillingekstern/a1a0ffdb-c6cc-4bce-8de4-a65ce9e947cd",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-21",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Soløsevej 56",
    "lat": 55.767162,
    "lon": 12.545779,
    "udbudspris": 12250000,
    "m2": 153,
    "grund_m2": 1365,
    "byggeaar": 1950,
    "vaerelser": 5,
    "ejerudgift_md": 10324,
    "energimaerke": "D",
    "oprettet": "2025-12-22",
    "liggetid_dage": 352,
    "billede": "https://images.boligsiden.dk/images/case/97ea972a-a9e6-4f3f-9d0f-5126ba123a4c/600x400/d60d6549-1eb3-4be0-9e13-641ebf0e6008.webp?h=022facd05aa15079b20a28fdb6afbe4325d739db344404c6a13f023afc914a8d",
    "url": "https://www.boligsiden.dk/viderestillingekstern/97ea972a-a9e6-4f3f-9d0f-5126ba123a4c",
    "kilde": "de Klauman",
    "type": "Villa",
    "id": "bs-22",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Søbredden 15",
    "lat": 55.75098,
    "lon": 12.526425,
    "udbudspris": 8800000,
    "m2": 136,
    "grund_m2": 520,
    "byggeaar": 1971,
    "vaerelser": 5,
    "ejerudgift_md": 5056,
    "energimaerke": "C",
    "oprettet": "2026-10-02",
    "liggetid_dage": 68,
    "billede": "https://images.boligsiden.dk/images/case/ef0e6348-66d7-44c9-a340-c5f8f8d2024c/600x400/395bbdd2-f2bf-4619-828b-d18723b8aa47.webp?h=c061cff1e396febf1b71a7389bd8c91c1697840075d7185087073e374b2442e1",
    "url": "https://www.boligsiden.dk/viderestillingekstern/ef0e6348-66d7-44c9-a340-c5f8f8d2024c",
    "kilde": "Irving Jensen & Co I/S",
    "type": "Villa",
    "id": "bs-23",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Tagestorp 18",
    "lat": 55.75314,
    "lon": 12.553253,
    "udbudspris": 16750000,
    "m2": 170,
    "grund_m2": 1200,
    "byggeaar": 1957,
    "vaerelser": 6,
    "ejerudgift_md": 9437,
    "energimaerke": "C",
    "oprettet": "2026-11-10",
    "liggetid_dage": 29,
    "billede": "https://images.boligsiden.dk/images/case/da851b37-8216-4b8f-aba5-3e5246d01165/600x400/544b5428-b00e-4195-ac23-338d664d21c5.webp?h=c36decd9c33fcbdcaf688b02dcc7695ac4a2c79338c2c192bc366226bb8f14cd",
    "url": "https://www.boligsiden.dk/viderestillingekstern/da851b37-8216-4b8f-aba5-3e5246d01165",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-24",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Ved Kæret 40",
    "lat": 55.759598,
    "lon": 12.541593,
    "udbudspris": 16995000,
    "m2": 195,
    "grund_m2": 1068,
    "byggeaar": 1947,
    "vaerelser": 6,
    "ejerudgift_md": 8385,
    "energimaerke": "D",
    "oprettet": "2026-07-28",
    "liggetid_dage": 134,
    "billede": "https://images.boligsiden.dk/images/case/9d59e044-b42f-4a5f-90c3-3036bafec57d/600x400/d16c56ed-b5f2-4dcc-9586-adafe36948b6.webp?h=fd6df546b49fb92dbe0095411424ff41b8a11f14957c5b7a4a5495230270bdb5",
    "url": "https://www.boligsiden.dk/viderestillingekstern/9d59e044-b42f-4a5f-90c3-3036bafec57d",
    "kilde": "LokalBolig Gentofte",
    "type": "Villa",
    "id": "bs-25",
    "postnr": "2820",
    "by": "Gentofte"
   },
   {
    "adresse": "Vinrosevej 2",
    "lat": 55.741974,
    "lon": 12.536124,
    "udbudspris": 9695000,
    "m2": 123,
    "grund_m2": 788,
    "byggeaar": 1940,
    "vaerelser": 6,
    "ejerudgift_md": 5442,
    "energimaerke": "E",
    "oprettet": "2026-09-14",
    "liggetid_dage": 86,
    "billede": "https://images.boligsiden.dk/images/case/0e1544ca-a1c7-496a-a5ad-92afba39b65f/600x400/fc8af0d6-fe6f-4671-bff0-9b24acb5a688.webp?h=762976ee2b4f296cca2ffdc0e0103476fd05435f4df661149d5ded31d0494c77",
    "url": "https://www.boligsiden.dk/viderestillingekstern/0e1544ca-a1c7-496a-a5ad-92afba39b65f",
    "kilde": "RealMæglerne Hellerup, Charlottenlund & Klampenborg",
    "type": "Villa",
    "id": "bs-26",
    "postnr": "2820",
    "by": "Gentofte"
   }
  ]
 },
 "area": {
  "note": "Områdetal til sektionen 'Lidt om området'. Alle tal er parcel-/rækkehuse og hentet manuelt fra Finans Danmarks statistikbank. Kvartalstal svinger meget, så siden sammenligner gennemsnit af 4 kvartaler.",
  "kvartaler": [
   "2023K3",
   "2023K4",
   "2024K1",
   "2024K2",
   "2024K3",
   "2024K4",
   "2025K1",
   "2025K2",
   "2025K3",
   "2025K4",
   "2026K1",
   "2026K2"
  ],
  "pris_2820_kr_m2": {
   "kilde": "Finans Danmark, BM011: ejendomspriser efter postnr., 2820 Gentofte, parcel-/rækkehus",
   "url": "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0",
   "dato": "2026-12-09",
   "foerste_udbudspris": [
    55022,
    53017,
    53556,
    54885,
    55266,
    58436,
    58708,
    59367,
    60947,
    65335,
    59119,
    70333
   ],
   "nedtagningspris": [
    52923,
    50359,
    51034,
    52454,
    53374,
    57042,
    57940,
    57781,
    59803,
    63929,
    58009,
    68056
   ],
   "realiseret_handelspris": [
    49809,
    47475,
    48667,
    49832,
    51222,
    54800,
    56142,
    55234,
    57889,
    61999,
    56442,
    66167
   ]
  },
  "sammenligning_realiseret_kr_m2": {
   "kilde": "Finans Danmark, BM010: ejendomspriser efter område, realiseret handelspris, parcel-/rækkehus",
   "url": "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0",
   "dato": "2026-12-09",
   "Hele landet": [
    16178,
    16163,
    16486,
    16885,
    16958,
    17232,
    17445,
    17910,
    18058,
    18401,
    18672,
    19521
   ],
   "Region Hovedstaden": [
    32076,
    32247,
    32340,
    33526,
    33957,
    34818,
    35691,
    36707,
    37379,
    38463,
    39360,
    41640
   ],
   "Gentofte Kommune": [
    57708,
    56496,
    56506,
    56348,
    56866,
    63441,
    63309,
    63563,
    64564,
    67728,
    63983,
    70117
   ],
   "Lyngby-Taarbæk": [
    43659,
    43828,
    45598,
    46800,
    48282,
    49881,
    51244,
    52723,
    53853,
    54661,
    57838,
    60638
   ],
   "Gladsaxe": [
    37903,
    38726,
    38884,
    40007,
    40931,
    41064,
    43392,
    44699,
    44669,
    48645,
    47304,
    49717
   ]
  },
  "salgstid_2820_dage": {
   "kilde": "Finans Danmark, BM031: salgstider efter postnr., 2820 Gentofte, parcel-/rækkehus",
   "url": "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0",
   "dato": "2026-12-09",
   "vaerdier": [
    148,
    120,
    118,
    132,
    121,
    129,
    114,
    128,
    100,
    89,
    115,
    87
   ]
  },
  "bevaegelser_2820": {
   "kilde": "Finans Danmark, BM021: bevægelser efter postnr., 2820 Gentofte, parcel-/rækkehus",
   "url": "https://rkr.statistikbank.dk/statbank5a/SelectTable/Omrade0.asp?SubjectCode=201&PLanguage=0",
   "dato": "2026-12-09",
   "kvartaler": [
    "2025K3",
    "2025K4",
    "2026K1",
    "2026K2"
   ],
   "solgte": [
    34,
    42,
    29,
    49
   ],
   "til_salg_ultimo": [
    73,
    58,
    78,
    80
   ]
  },
  "personer_25_39": {
   "kilde": "Danmarks Statistik, Statistikbanken tabel INDKP221: personlig indkomst før skat for personer over 14 år, køn i alt, aldersgrupperne 25-29, 30-34 og 35-39 år lagt sammen, nominelle priser",
   "url": "https://www.statistikbanken.dk/INDKP221",
   "dato": "2026-12-09",
   "note": "DST har ingen familieindkomst efter alder. Derfor bruges personer: en person 'har råd', hvis vedkommende selv tjener mindst halvdelen af husstandskravet, altså kan købe sammen med en partner, der tjener det samme. DST bruger 5-års grupper, så intervallet er 25-39 år. Over 750.000 kr bruges en Pareto-hale, hvis hældning er estimeret fra de to øverste intervaller.",
   "2025": {
    "intervaller": [
     {
      "fra": 0,
      "til": 25000,
      "antal": 36681
     },
     {
      "fra": 25000,
      "til": 50000,
      "antal": 8466
     },
     {
      "fra": 50000,
      "til": 75000,
      "antal": 8895
     },
     {
      "fra": 75000,
      "til": 100000,
      "antal": 19806
     },
     {
      "fra": 100000,
      "til": 125000,
      "antal": 20969
     },
     {
      "fra": 125000,
      "til": 150000,
      "antal": 24520
     },
     {
      "fra": 150000,
      "til": 175000,
      "antal": 35456
     },
     {
      "fra": 175000,
      "til": 200000,
      "antal": 30063
     },
     {
      "fra": 200000,
      "til": 225000,
      "antal": 39231
     },
     {
      "fra": 225000,
      "til": 250000,
      "antal": 38075
     },
     {
      "fra": 250000,
      "til": 300000,
      "antal": 98851
     },
     {
      "fra": 300000,
      "til": 350000,
      "antal": 90174
     },
     {
      "fra": 350000,
      "til": 400000,
      "antal": 108598
     },
     {
      "fra": 400000,
      "til": 450000,
      "antal": 125067
     },
     {
      "fra": 450000,
      "til": 500000,
      "antal": 118067
     },
     {
      "fra": 500000,
      "til": 550000,
      "antal": 95639
     },
     {
      "fra": 550000,
      "til": 600000,
      "antal": 71047
     },
     {
      "fra": 600000,
      "til": 650000,
      "antal": 51700
     },
     {
      "fra": 650000,
      "til": 700000,
      "antal": 37890
     },
     {
      "fra": 700000,
      "til": 750000,
      "antal": 27214
     },
     {
      "fra": 750000,
      "til": 1000000,
      "antal": 58943
     },
     {
      "fra": 1000000,
      "til": null,
      "antal": 27160
     }
    ],
    "i_alt": 1172512
   },
   "2000": {
    "intervaller": [
     {
      "fra": 0,
      "til": 25000,
      "antal": 18076
     },
     {
      "fra": 25000,
      "til": 50000,
      "antal": 14690
     },
     {
      "fra": 50000,
      "til": 75000,
      "antal": 25628
     },
     {
      "fra": 75000,
      "til": 100000,
      "antal": 43678
     },
     {
      "fra": 100000,
      "til": 125000,
      "antal": 55781
     },
     {
      "fra": 125000,
      "til": 150000,
      "antal": 76442
     },
     {
      "fra": 150000,
      "til": 175000,
      "antal": 93090
     },
     {
      "fra": 175000,
      "til": 200000,
      "antal": 109935
     },
     {
      "fra": 200000,
      "til": 225000,
      "antal": 135415
     },
     {
      "fra": 225000,
      "til": 250000,
      "antal": 143297
     },
     {
      "fra": 250000,
      "til": 300000,
      "antal": 213105
     },
     {
      "fra": 300000,
      "til": 350000,
      "antal": 110632
     },
     {
      "fra": 350000,
      "til": 400000,
      "antal": 56144
     },
     {
      "fra": 400000,
      "til": 450000,
      "antal": 31246
     },
     {
      "fra": 450000,
      "til": 500000,
      "antal": 18127
     },
     {
      "fra": 500000,
      "til": 550000,
      "antal": 10911
     },
     {
      "fra": 550000,
      "til": 600000,
      "antal": 6775
     },
     {
      "fra": 600000,
      "til": 650000,
      "antal": 4495
     },
     {
      "fra": 650000,
      "til": 700000,
      "antal": 2982
     },
     {
      "fra": 700000,
      "til": 750000,
      "antal": 2175
     },
     {
      "fra": 750000,
      "til": 1000000,
      "antal": 4596
     },
     {
      "fra": 1000000,
      "til": null,
      "antal": 3347
     }
    ],
    "i_alt": 1180567
   }
  },
  "aar2000": {
   "note": "Sammenligning med år 2000 i nominelle kroner. Samme målestok begge år: typisk hus = median-boligarealet for husene på kortet × gennemsnitlig handelspris pr. m² for året (eller seneste 4 kvartaler). Lån = 95 % af prisen, og krævet husstandsindkomst = lån / 4 (gældsfaktor 4). Gældsfaktorgrænsen er en nyere regel og bruges kun som fælles målestok.",
   "pris_2820_kr_m2": {
    "kilde": "Finans Danmark, BM011: realiseret handelspris, 2820 Gentofte, parcel-/rækkehus",
    "url": "https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM011",
    "dato": "2026-12-09",
    "kvartaler": [
     "2000K1",
     "2000K2",
     "2000K3",
     "2000K4"
    ],
    "vaerdier": [
     13593,
     14772,
     14851,
     15040
    ]
   },
   "familieindkomst": {
    "kilde": "Danmarks Statistik, Statistikbanken tabel INDKF122, 2000, Hele landet, familier i alt (antal og gennemsnit pr. interval)",
    "url": "https://www.statistikbanken.dk/INDKF122",
    "dato": "2026-12-09",
    "intervaller": [
     {
      "fra": 0,
      "til": 200000,
      "antal": 965194,
      "gns": 129514
     },
     {
      "fra": 200000,
      "til": 300000,
      "antal": 520956,
      "gns": 246798
     },
     {
      "fra": 300000,
      "til": 400000,
      "antal": 316057,
      "gns": 347205
     },
     {
      "fra": 400000,
      "til": 500000,
      "antal": 303338,
      "gns": 450047
     },
     {
      "fra": 500000,
      "til": 600000,
      "antal": 240143,
      "gns": 546154
     },
     {
      "fra": 600000,
      "til": 700000,
      "antal": 139416,
      "gns": 645000
     },
     {
      "fra": 700000,
      "til": 800000,
      "antal": 75360,
      "gns": 744785
     },
     {
      "fra": 800000,
      "til": 900000,
      "antal": 40804,
      "gns": 845118
     },
     {
      "fra": 900000,
      "til": 1000000,
      "antal": 22956,
      "gns": 945569
     },
     {
      "fra": 1000000,
      "til": null,
      "antal": 49094,
      "gns": 1631298
     }
    ],
    "i_alt": 2673318,
    "gns_alle": 341638
   }
  }
 },
 "boundary": {
  "type": "FeatureCollection",
  "meta": {
   "kilde": "DAGI postnummerinddeling (Geodatastyrelsen, nu Klimadatastyrelsen), forenklet GeoJSON fra github.com/Neogeografen/dagi (commit 2015-02-09)",
   "url": "https://github.com/Neogeografen/dagi/blob/master/geojson/postnumre.geojson",
   "hentet": "2026-12-09",
   "note": "Den officielle kilde (Dataforsyningens DAWA) kræver nu login, og OpenStreetMap har ingen postnummergrænse for 2820. Polygonen er forenklet (27 punkter) og fra 2015, så kanten er omtrentlig."
  },
  "features": [
   {
    "type": "Feature",
    "properties": {
     "postnr": "2820",
     "navn": "Gentofte"
    },
    "geometry": {
     "type": "Polygon",
     "coordinates": [
      [
       [
        12.500459,
        55.756406
       ],
       [
        12.500971,
        55.759993
       ],
       [
        12.511988,
        55.762945
       ],
       [
        12.51607,
        55.759042
       ],
       [
        12.516587,
        55.762637
       ],
       [
        12.523297,
        55.764036
       ],
       [
        12.526351,
        55.768411
       ],
       [
        12.539205,
        55.773681
       ],
       [
        12.547168,
        55.773565
       ],
       [
        12.55683,
        55.770738
       ],
       [
        12.545579,
        55.767686
       ],
       [
        12.55218,
        55.764083
       ],
       [
        12.551492,
        55.760393
       ],
       [
        12.556904,
        55.758451
       ],
       [
        12.556782,
        55.74725
       ],
       [
        12.556397,
        55.742133
       ],
       [
        12.552421,
        55.743619
       ],
       [
        12.551525,
        55.739853
       ],
       [
        12.548791,
        55.741783
       ],
       [
        12.544841,
        55.740937
       ],
       [
        12.543712,
        55.737982
       ],
       [
        12.530965,
        55.736862
       ],
       [
        12.523203,
        55.73942
       ],
       [
        12.523321,
        55.740272
       ],
       [
        12.518177,
        55.741485
       ],
       [
        12.500699,
        55.74748
       ],
       [
        12.500459,
        55.756406
       ]
      ]
     ]
    }
   }
  ]
 }
};
