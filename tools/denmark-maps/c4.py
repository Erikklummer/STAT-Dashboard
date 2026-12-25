from hd import *
AD='Danish address register via Overture Maps, December 2026'
a=pd.read_pickle('cache/addr.pkl'); b=pd.read_pickle('cache/bld.pkl')
exec(open('c3.py').read().split('# ---- ferries')[0].split('import *',1)[1])
ACC=a.drop_duplicates(['lon','lat']); print('access addresses',len(ACC))
pc=ACC.assign(p=ACC.postcode.str[0].astype(int))
# ------- buildings
R4=300
c=cells(b.x,b.y,R4); k=c/(R4/1000)**2; L=land(R4)
idx=np.where(c>0,steps(k,[25,75,200,600]),0); m=count(b.m); 
grid('every-building','Every building in Denmark','Buildings per km², drawn in squares of 300 × 300 m','Homes','buildings',idx,['Under 25 per km²','25 to 75','75 to 200','200 to 600','Over 600 per km²'],m,[f'{len(b)/1e6:.1f} million','buildings, from sheds to skyscrapers'],f"{(c[L]==0).mean()*100:.0f}% of the squares on land have no building at all.")
c2=cells(ACC.x,ACC.y,R4); idx=np.where((c2==0)&L,1,0); e=np.bincount(M50.ravel(),minlength=99)[1:]
big=idx.astype('uint8'); up=np.kron(big,np.ones((6,6),'uint8')); sh=np.bincount(M50.ravel(),weights=up.ravel()[:M50.size],minlength=99)[1:]/e*100
grid('nobody-lives-here','Where nobody has an address','Squares of 300 × 300 m on land without a single address','People','of the land without an address',idx,['No address within the square'],sh,[f'{(c2[L]==0).mean()*100:.0f}%','of the land has no address'],f"The most empty is {NM[int(np.argmax(sh))]}: {sh.max():.0f}%. The least is {NM[int(np.argmin(sh))]}: {sh.min():.0f}%.",cat=True,suf='%',dec=0,source=AD)
idx=np.where(c2>0,steps(c2/0.09,[12,45,200,800]),0)
grid('address-density','Every address in Denmark','Addresses (front doors) per km², in squares of 300 × 300 m','People','addresses',idx,['Under 12 per km²','12 to 45','45 to 200','200 to 800','Over 800 per km²'],count(ACC.m),[f'{len(ACC)/1e6:.1f} million','front doors with an address'],f"{top(count(ACC.m))} has the most: {fi(count(ACC.m).max())}. A block of flats counts one per stairwell.",source=AD)
fl=a.groupby('m').size().reindex(range(98)).values/ACC.groupby('m').size().reindex(range(98)).values
areas('homes-per-door','Flats behind each front door','Homes and other units per front door','Homes','units per front door',fl,nice(fl),[f'{len(a)/len(ACC):.1f}','units per front door on average'],f"In {NM[int(np.argmax(fl))]} there are {fl.max():.2f}; in {NM[int(np.argmin(fl))]} {fl.min():.2f}, almost only houses.",dec=2,source=AD)
# postcodes
dom=np.zeros((9,)+c.shape); 
for p in range(1,10): dom[p-1]=cells(pc[pc.p==p].x,pc[pc.p==p].y,R4)
has=dom.sum(0)>0; best=dom.argmax(0)+1; d_,ix=nd.distance_transform_edt(~has,return_indices=True); full=best[ix[0],ix[1]]; idx=np.where(L,full,0)
npc=ACC.groupby('m').postcode.nunique().reindex(range(98)).fillna(0).values
grid('postcode-digit','The first digit of the postcode','Postcodes run from 1000 in Copenhagen to 9990 in Skagen','Place names','postcodes',idx,[f'{i}000s' for i in range(1,10)],npc,[fi(a.postcode.nunique()),'postcodes in use'],f"{NM[int(np.argmax(npc))]} has the most: {int(npc.max())}. Copenhagen's inner city has one for almost every street.",cat=True,source=AD)
# street names
st=a.drop_duplicates(['street','postcode']).copy(); st['l']=st.street.str.lower()
cen=a.groupby(['street','postcode'])[['x','y']].median().reset_index(); st=cen.copy(); st['l']=st.street.str.lower(); st['m']=muni(st.x,st.y); st=st[(st.m>=0)&(st.x>0)]; print('streets',len(st))
def streets(id,title,sub,groups,fact='',unit='streets',cols=True,big=None):
    masks=[(l,st.l.isin(v) if isinstance(v,(list,set)) else st.l.str.contains(v,regex=True)) for l,v in groups]
    u=np.zeros(len(st),bool); g=[]
    for l,x in masks: x=x.values&~u; u|=x; g.append((l,x))
    e=st[u]; gg=[(f'{l}',x[u]) for l,x in g]; m=count(e.m)
    f=fact+' ' if fact else ''
    dots(id,title,sub,'Place names',unit,e,[fi(len(e)),big or unit],f+f"{top(m)} has the most: {m.max()}.",groups=gg if len(gg)>1 else None,source='Danish address register via Overture Maps, December 2026')
streets('bird-streets','Streets named after birds','One dot per street with a bird in its name',[('Lark (lærke)',r'^lærke'),('Lapwing (vibe)',r'^vibe(n|v|s|h)'),('Gull (måge)',r'^måge'),('Owl (ugle)',r'^ugle'),('Pheasant (fasan)',r'^fasan')],unit='bird streets')
streets('tree-streets','Streets named after trees','One dot per street with one of five common trees in its name',[('Birch (birk)',r'^birke'),('Beech (bøg)',r'^bøge'),('Oak (eg)',r'^ege(vej|vænget|lunden|parken|bakken|stien|skoven|gade|allé)|^egen'),('Elm (elm)',r'^elme'),('Linden (lind)',r'^linde(v|n|a|p|h|g|b)')],unit='tree streets')
streets('strandvejen','Every Strandvej and Strandgade','Beach roads and beach streets: the coast, drawn by street names',[('Strandvej or Strandvejen',{'strandvej','strandvejen'}),('Strandgade',{'strandgade','strandgaden'})],unit='beach roads')
streets('station-streets','Roads to a railway station','Streets called Stationsvej, Jernbanegade or Banegårds-something',[('Stationsvej',r'^stations(vej|gade|alle|plads|pladsen|vejen)'),('Jernbanegade or -vej',r'^jernbane'),('Banegårds-',r'^banegårds')],fact='Many of these towns lost their trains long ago, but kept the street name.',unit='station streets')
streets('church-mill-streets','Church roads and mill roads','Streets that start with Kirke or Mølle',[('Church (kirke)',r'^kirke'),('Mill (mølle)',r'^mølle')],unit='streets')
streets('compass-streets','Nørregade, Søndergade, Østergade, Vestergade','Old main streets named after a point of the compass',[('North (Nørregade)',{'nørregade'}),('South (Søndergade)',{'søndergade'}),('East (Østergade)',{'østergade'}),('West (Vestergade)',{'vestergade'})],unit='compass streets')
streets('algade-storegade','What is the main street called?','The usual name of the main street changes across the country',[('Algade',{'algade'}),('Storegade',{'storegade'}),('Hovedgaden',{'hovedgaden','hovedgade'}),('Bredgade',{'bredgade'}),('Adelgade',{'adelgade'})],unit='main streets')
streets('gods-streets','Streets named after Norse gods','Odin, Thor, Freja, Balder and Loke on the street sign',[('Odin',r'^odin'),('Thor',r'^thor(s|vej)|^tor(svej|sgade|svang)'),('Freja or Frej',r'^freja|^frej(s|as)'),('Balder',r'^balder'),('Loke',r'^loke(s|vej)')],unit='god streets')
streets('danmarksgade','Streets named after kings and queens','Christian, Frederik, Margrethe, Dagmar and Dronning or Konge',[('Christian or Kristian',r'^(chr|kr)istians?(gade|vej|allé|alle|plads|sgade|svej)|^(chr|kr)istian(s)?(havns)?gade|^kong (chr|kr)ist'),('Frederik',r'^frederiks(gade|vej|allé|alle|plads|berggade)|^kong fred'),('Dronning (queen)',r'^dronning'),('Dagmar or Margrethe',r'^dagmar|^margrethe'),('Konge (king)',r'^konge(ns|vej|gade|bro|n)')],unit='royal streets')
nl=st.l.str.len()
sh=(st.l.str.endswith('gade')|st.l.str.endswith('gaden')); mg=count(st.m[sh])/count(st.m)*100
e=st[sh]; 
streets('gade','Every gade','One dot per street that ends in -gade, the old word for a town street',[('gade',r'gade(n)?$')],fact='They draw the old market towns: newer streets are mostly called -vej.',unit='streets ending in -gade')
