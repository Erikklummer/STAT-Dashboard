from hd import *
exec(open('c3.py').read().split('# ---- ferries')[0].split('import *',1)[1])
# ------- place names
d=q("select names.primary name,class,(bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat from 'raw/division.parquet' where country='DK' and subtype='locality'")
d['x'],d['y']=proj(d.lon,d.lat); d['m']=muni(d.x,d.y); d=d[(d.m>=0)&d.name.notna()]; d['l']=d.name.str.lower(); d=d[~d.duplicated(['l','m'])]; print('places',len(d))
SRC='Place names from OpenStreetMap via Overture Maps, December 2026'
def ends(id,title,sub,pat,fact,unit):
    e=d[d.l.str.contains(pat,regex=True)]; m=count(e.m); z=int((m==0).sum())
    dots(id,title,sub,'Place names',unit,e,[fi(len(e)),unit],f"{fact} {top(m)} has the most: {m.max()}.",names=True,source=SRC)
ends('names-rup','Places ending in -rup','Villages called something-rup, -strup or -trup',r'rup$','The ending comes from the Viking Age word thorp: a farm that moved out from an older village.','places ending in -rup')
ends('names-lev','Places ending in -lev','Villages called something-lev',r'lev$','One of the oldest endings, from before the Vikings. It means something left behind or inherited, often after a named person.','places ending in -lev')
ends('names-by','Places ending in -by','Towns and villages called something-by',r'by$','By means farm, village or town, and the Vikings took the ending with them to England (Derby, Grimsby).','places ending in -by')
ends('names-inge','Places ending in -inge or -ing','Villages called something-inge, -ling or -ing',r'inge?$','One of the oldest types of Danish place names, often about the landscape or the people who lived there.','places ending in -inge or -ing')
ends('names-lose','Places ending in -løse','Tølløse, Værløse, Ugerløse: towns and villages ending in -løse',r'løse$','Løse is an old word that probably meant a meadow or clearing. It is found almost only on Zealand and Funen.','places ending in -løse')
ends('names-rod','Places ending in -rød','Hillerød, Birkerød, Allerød: villages ending in -rød',r'rød$','Rød means a clearing in the woods. The dots show where the forest of North Zealand was cut down in the Middle Ages.','places ending in -rød')
ends('names-bol','Places ending in -bøl','Villages ending in -bøl or -bølle',r'(bøl|bølle)$','The ending means a farm set up away from the village.','places ending in -bøl or -bølle')
ends('names-sted','Places ending in -sted','Towns and villages called something-sted',r'sted$','Sted simply means place. Most were there before the Vikings.','places ending in -sted')
ends('names-toft','Places ending in -tofte or -toft','Villages called something-tofte, -toft or -tved',r'(tofte?|tved)$','A toft was the plot a farmhouse stood on, and a tved was a clearing.','places ending in -toft(e) or -tved')
h=d[d['class']=='hamlet']; 
# ------- shops, from the places list
P=q("select names.primary name,brand.names.primary br,taxonomy.primary k,confidence c,operating_status st,(bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat from 'raw/place.parquet' where bbox.xmin>8 and bbox.ymin>54.5 and confidence>0.55 and coalesce(operating_status,'open')<>'permanently_closed'")
P['x'],P['y']=proj(P.lon,P.lat); P['m']=muni(P.x,P.y); P=P[P.m>=0]; P['l']=(P.name.fillna('')+' ').str.lower(); P['b']=P.br.fillna('').str.lower(); P.to_pickle('cache/places.pkl'); print('places',len(P))
PS='Business listings via Overture Maps, December 2026'; PN='Listings come from Facebook, Microsoft and others. A few closed shops may still be on the map, and some new ones missing.'
def shop(pat,ks=None,r=260):
    e=P[(P.l.str.contains(pat,regex=True)|P.b.str.contains(pat,regex=True))]; 
    if ks: e=e[e.k.isin(ks)|e.b.str.contains(pat,regex=True)]
    return dd(e.sort_values('c',ascending=False),r)
G=['grocery_store','discount_store','supermarket','convenience_store','food_and_beverage_store','shopping','department_store','warehouse_club_store']
ch=[('Netto',r'^nett[oó]\b'),('REMA 1000',r'^rema ?1000'),('365discount',r'365 ?discount|^coop 365'),('Lidl',r'^lidl'),('SuperBrugsen, Brugsen and Kvickly',r'^(superbrugsen|dagli.?brugsen|brugsen|kvickly)')]
E=pd.concat([shop(p,G).assign(ch=l) for l,p in ch]); print(E.groupby('ch').size().to_dict())
m=count(E.m); dots('supermarkets','The supermarket chains','Five of the big names, one colour each','Shops and food','supermarkets',E,[fi(len(E)),'shops'],f"{top(m)} has the most: {m.max()}.",groups=[(l,E.ch==l) for l,_ in ch],source=PS,note=PN)
def one(id,title,sub,unit,e,theme='Shops and food',fact='',**k):
    m=count(e.m); z=int((m==0).sum()); dots(id,title,sub,theme,unit,e,[fi(len(e)),unit],(fact+' ' if fact else '')+f"{top(m)} has the most: {fi(m.max())}."+(f" {z} of the 98 municipalities have none." if 0<z<85 else ''),source=PS,note=PN,**k)
one('pizzerias','Pizzerias','One dot per pizza place','pizzerias',dd(P[(P.k=='pizza_restaurant')|P.l.str.contains(r'pizz')],60))
one('bakeries','Bakeries','One dot per bakery','bakeries',dd(P[(P.k=='bakery')],60))
one('hairdressers','Hairdressers','One dot per hairdresser or barber','hairdressers',dd(P[P.k.isin(['hair_salon','barber'])],25))
one('mcdonalds','McDonald\'s','One dot per restaurant','McDonald\'s restaurants',shop(r'^mc ?donald',['fast_food_restaurant','burger_restaurant','restaurant'],250))
one('seven-eleven','7-Eleven','One dot per shop','7-Eleven shops',shop(r'^7[- ]?eleven',None,120))
one('breweries','Breweries','One dot per brewery, from Carlsberg to garages','breweries',dd(P[(P.k=='brewery')&P.l.str.contains('bryg|brew|øl|beer|carlsberg|tuborg')],150),names=True)
one('museums','Museums','One dot per museum','museums',dd(P[P.k.str.contains('museum',na=False)&(P.c>.7)&P.l.str.contains('muse|samling|galler|center|kunst')],120),theme='Culture',names=True)
one('cinemas','Cinemas','One dot per cinema','cinemas',dd(P[(P.k=='movie_theater')&P.l.str.contains('bio|kino|cinema|teatret|scala|film')&(P.c>.7)],200),theme='Culture',names=True)
one('libraries','Libraries','One dot per library','libraries',dd(P[(P.k=='library')&P.l.str.contains('bibliotek|library|kultur')],150),theme='Culture',names=True)
one('pharmacies','Pharmacies','One dot per pharmacy','pharmacies',dd(P[(P.k=='pharmacy')&P.l.str.contains('apotek|pharmacy')],100),theme='Services')
one('dentists','Dentists','One dot per dental clinic','dental clinics',dd(P[P.k.isin(['dental_clinic','general_dentistry'])],40),theme='Services')
one('hot-dog-stands','Hot dog stands','One dot per pølsevogn, grill bar or hot dog shop','places',dd(P[(P.k=='hot_dog_restaurant')|P.l.str.contains(r'pølse(vogn|mand|kiosk|hus)|grillbar|grill bar')],80))
one('ice-cream','Ice cream shops','One dot per place that mainly sells ice cream','ice cream shops',dd(P[(P.k=='ice_cream_shop')|P.l.str.contains(r'isbar|ishus|iskiosk|vaffel')],80))
one('petrol-stations','Petrol stations','One dot per petrol station','petrol stations',dd(P[P.k.isin(['gas_station','fueling_station'])&P.l.str.contains(r'^(ok|circle|q8|shell|uno|yx|f24|go.on|ingo|esso|statoil|oil)')],130),theme='Transport')
e=dd(P[P.l.str.contains(r'\b(slot|slotsruin|herregård|castle|gods|hovedgård)\b')&P.k.isin(['castle','historic_site','museum','hotel','landmark_and_historical_building','history_museum','event_or_party_service','farm','wedding_venue','party_and_event_planning','monument','lodging','arts_and_entertainment'])&(P.c>.6)],500)
one('castles','Castles and manor houses','One dot per castle, manor or castle ruin','castles and manors',e,theme='Culture',names=True)
e0=dd(P[P.l.str.contains(r'\b\w*(fyr|fyrtårn|lighthouse)\b')&~P.l.str.contains('fyrretræ|fyrvær|camping|kro|restaurant|cafe')],400)

bl=pd.read_pickle('cache/bld.pkl'); bn=bl[bl.name.notna()][['name','x','y','m']]; bn['l']=bn.name.str.lower(); bn['c']=1.0
f=pd.concat([P[['name','x','y','m','l','c']].assign(l=P.l.str.strip()),bn]); f=f[f.l.str.contains(r'( fyr|fyrtårn|bagfyr|forfyr|lighthouse|havn fyr)$')&~f.l.str.contains('green|grønne|carlsberg|^lighthouse$|gasværk|lotus|the light|tommerup|fyr & |oliefyr|halmfyr|vine|bageri|nordatl|studio|det hvide fyr$')]
f=dd(f,900); print(sorted(f.name)); one('lighthouses','Lighthouses','One dot per lighthouse listed by name','lighthouses',f,theme='Culture',names=True)
g=bn[bn.l.str.contains(r'mølle$')&~bn.l.str.contains('vindmølle')]; g=dd(g,300); m=count(g.m); dots('mills','Old mills','Windmills and watermills that still carry their name','Culture','mills',g,[fi(len(g)),'mills'],f'The list has buildings with a name ending in mølle. {top(m)} has the most: {m.max()}.',names=True)
