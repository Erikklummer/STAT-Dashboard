// Fetches the municipality numbers from Statistics Denmark's StatBank (free, no key).
//   node fetch-dst.js            writes dst/dst.json
// If the site doesn't answer from where you are, open api.statbank.dk in a browser
// and run the same code in its console. Raise the years (Tid) when you refresh.
const BASE = "https://api.statbank.dk";
const get = globalThis.fetch;
const fetch = (path, o) => get(BASE + path, o);
const R = {}, I = {};
const window = { set Q(f) { globalThis.Q = f; }, get Q() { return globalThis.Q; } };
(async () => {
window.Q=async(name,table,sel)=>{const inf=I[table]||(I[table]=await fetch('/v1/tableinfo/'+table+'?format=JSON&lang=en').then(r=>r.json()));const rv=inf.variables.find(v=>/^(OMR|KOM|BOP|BLST|REGI|ARBK)/.test(v.id)).id;const vars=[{code:rv,values:['*']}];for(const k in sel)vars.push({code:k,values:[].concat(sel[k])});const r=await fetch('/v1/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table,format:'CSV',lang:'en',delimiter:'Semicolon',valuePresentation:'Code',variables:vars})});const t=await r.text();if(!r.ok){R[name]='ERR '+t.slice(0,200);return}const L=t.trim().split(/\r?\n/).map(l=>l.split(';').map(x=>x.replace(/^"|"$/g,'')));const h=L.shift();const ri=h.indexOf(rv);const o={};for(const l of L){const c=l[ri];if(!/^(000|[1-8]\d\d)$/.test(c)||c=='411')continue;const key=l.filter((x,i)=>i!=ri&&i!=l.length-1&&h[i]!='TID'||(h[i]=='TID'&&[].concat(sel.Tid).length>1)).join('_')||'v';(o[key]=o[key]||{})[c]=+l[l.length-1].replace(',','.')}R[name]=o};
const ages=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
const J=[
['age','GALDER',{KØN:'TOT',Tid:'2026'}],['pop','FOLK1A',{ALDER:['IALT',...ages(0,125)],Tid:'2026K4'}],['civ','FOLK1A',{CIVILSTAND:['TOT','U','G','E','F'],Tid:'2026K4'}],['sex','FOLK1A',{KØN:['1','2'],Tid:'2026K4'}],
['alone','FAM122N',{ANTPERSH:['1','2','3','4','5','6-'],Tid:'2026'}],['origin','FOLK1E',{HERKOMST:['TOT','1','24','25','34','35'],Tid:'2026K4'}],['tfr','FOD407',{ALDER:'TOT1',Tid:['2021','2022','2023','2024','2025']}],['mother','FOD111',{ALDER:'610',Tid:'2025'}],['marry','VIE1KOM',{KØN:['1','2'],Tid:['2023','2024','2025']}],['church','KM6',{FKMED:['F','U'],Tid:'2026'}],
['move','BEV107',{BEVÆGELSE:['B02','B03','B07','B10','B01A'],Tid:'2025'}],['proj','FRKM126',{ALDER:'TOT',Tid:['2026','2050']}],['inc','IFOR22',{DECILGR:['1DC','5DC','9DC'],Tid:'2025'}],['gini','IFOR41',{ULLIG:'70',Tid:'2025'}],['poor','IFOR12P',{INDKN:'50',Tid:'2025'}],['tax','PSKAT',{SKATPCT:['KOM','KIRKE'],Tid:['2026','2027']}],
['wealth','FORMUE12',{FORM1:['FGNF2020','FGF1'],ENHED:['220','235'],ALDER:'1802',POPU:'5005',Tid:'2025'}],['unemp','AULP01',{Tid:'2025'}],['commute','AFSTB4',{SOCIO:'02',Tid:'2025'}],['edu','HFUDD11',{HFUDD:['TOT','H10','H20','H30','H40','H50','H60','H70','H80'],Tid:'2025'}],['klass','KVOTIEN',{KLASSE:'0000',SKTPE:'ANTAL1012',Tid:'2025'}],
['tenure','BOL101',{BEBO:['1000','2000','5000'],UDLFORH:['EJ','LEJ','IB','UOPL'],Tid:'2026'}],['dtype','BOL101',{BEBO:['1000','2000','5000'],ANVENDELSE:['125','130','140','565'],Tid:'2026'}],['old','BOL101',{BEBO:'1000',OPFØRELSESÅR:['-1899','1900-1919','1920-1929','1930-1939','1940-1949','1950-1959','1960-1969','1970-1979','1980-1989','1990-1999','2000-2004','UOPL',...ages(2005,2025)],Tid:'2026'}],['m2','BOL106',{ENHED:['GNSAB','GNSAP','GNSPB'],ANVENDELSE:'TOT',Tid:'2026'}],
['heat','BYGB40',{'MÆNGDE4':'45',OPVARM:['1','2','3','4','5','6','7','8','9','10'],ANVEND:['110','120','130','140'],Tid:'2026'}],['roof','BYGB50',{'MÆNGDE4':'45',TAGMAT:['14','10','06','04'],Tid:'2026'}],['summer','BYGB40',{'MÆNGDE4':'45',ANVEND:'510',Tid:'2026'}],
['cars','BIL54',{BILTYPE:'4000101002',DRIV:['20200','20225','20232','20210'],Tid:'2026M11'}],['hcars','BIL800',{RAADMOENS:['10000','10200','10260','10330','10340'],Tid:'2026'}],
['crash','UHELDK1',{UHELD:['1','2','3'],Tid:['2021','2022','2023','2024','2025']}],['crash2','UHELDK1',{UHELD:['1','2'],Tid:['2023','2024','2025']}],
['vote','FVKOM',{VALRES:['GYLD_IALT','UGYLD_IALT'],Tid:'2026'}],['party','FVPANDEL',{VALRES:'*',Tid:'2026'}],['kvote','KVSTEM1',{STEMMETYPE:['TOT','STEMT'],Tid:'2025'}],
['lib','BIB2B',{AKTIVI:['10150','10180'],Tid:'2025'}],['sport','IDRAKT01',{AKTIVITET:'*',KON:'10',ALDER1:'TOT',Tid:'2025'}],['water','VANDIND',{INDKAT:['100','105','110'],Tid:'2024'}],['bank','KONK8',{VIRKTYP1:'K02',Tid:['2025M12','2026M01','2026M02','2026M03','2026M04','2026M05','2026M06','2026M07','2026M08','2026M09','2026M10','2026M11']}],
['jobs','ERHV2A',{BRANCHEDB25:['A-V','A','BCDE','F','GHI','JK','PQR','STUV'],TAL:'ANSATTE',Tid:'2025'}],['doc','SYGK1',{YDELSESART:['130','260','270','300'],Tid:'2025'}],['money','NGLK',{BNØGLE:'*',BRUTNETUDG:'NET',PRISENHED:'AARPRIS',Tid:'2025'}],['fac','IDRFAC01',{IDRFAC:['FAC13','FAC11','FAC1','FAC18'],Tid:'2026'}],['land','AREALDK',{ARE1:['A','B','D','E','F','G'],ENHED:'0140',Tid:'2021'}],
['crime','STRAF11',{OVERTRÆD:['1','1320','1345','1328','1435'],Tid:['2025K4','2026K1','2026K2','2026K3']}],['house','EJDFOE1',{VAERDI:'100',ENHED:['100','120'],EJENTYP:['A','H'],Tid:'2025'}],['music','SKOLM02B',{ALDER:'TOT',Tid:'2024:2025'}],['kinder','RES88',{INSTITUTION:['F50','F48','F03'],Tid:'2026'}],
['pop21','FOLK1A',{ALDER:'IALT',Tid:['2021K4','2026K4']}]];
for (let i = 0; i < J.length; i += 6) await Promise.all(J.slice(i, i + 6).map((j) => Q(...j)));
const bad = Object.keys(R).filter((k) => typeof R[k] === "string");
if (bad.length) throw new Error(bad.map((k) => k + ": " + R[k]).join("\n"));
const C=Object.keys(R.age.TOT).filter(c=>c!='000').sort();const sumA=(a,b,c)=>{let s=0;for(let i=a;i<=b;i++)s+=(R.pop[String(i)]||{})[c]||0;return s};const O={codes:['000',...C],names:Object.fromEntries(I.FOLK1A.variables[0].values.map(v=>[v.id,v.text])),party:Object.fromEntries(I.FVPANDEL.variables[0].values.map(v=>[v.id,v.text])),sportn:Object.fromEntries(I.IDRAKT01.variables[1].values.map(v=>[v.id,v.text])),d:{}};for(const k in R){if(k=='pop')continue;O.d[k]={};for(const s in R[k])O.d[k][s]=O.codes.map(c=>{const v=R[k][s][c];return v===undefined||Number.isNaN(v)?null:v})}
O.d.ages={IALT:O.codes.map(c=>R.pop.IALT?R.pop.IALT[c]:sumA(0,125,c)),u18:O.codes.map(c=>sumA(0,17,c)),o65:O.codes.map(c=>sumA(65,125,c)),o80:O.codes.map(c=>sumA(80,125,c)),y20:O.codes.map(c=>sumA(20,29,c)),o100:O.codes.map(c=>sumA(100,125,c))};
require("fs").mkdirSync("dst", { recursive: true });
require("fs").writeFileSync("dst/dst.json", JSON.stringify(O));
console.log(O.codes.length - 1, "municipalities,", Object.keys(O.d).length, "tables");
})();
