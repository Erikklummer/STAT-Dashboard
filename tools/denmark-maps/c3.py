from hd import *
I2="element_at(source_tags,'%s')[1]"
def pt(t,where,extra='',strict=False,names=False):
    return feats(t,where,"names.primary as name"+(','+extra if extra else ''),geom=False,strict=strict)
def simple(id,title,sub,theme,unit,df,fact=None,one=None,names=False,bigl=None,**k):
    m=count(df.m); z=int((m==0).sum())
    f=f"{top(m)} has the most: {fi(m.max())}."+(f" {z} of the 98 municipalities have none." if 0<z<80 else '')
    dots(id,title,sub,theme,unit,df,[fi(len(df)),bigl or unit],(fact+' ' if fact else '')+f,names=names,**k)
BUSNOTE=''
# ---- ferries
W=pd.read_pickle('cache/ferry.pkl'); bad='Rundfart|Sundfarten|Claus|Dagmar|^Ry |Lyngby|Nyhavn|Kastrup Strand|Opera|Havnebussen|Heligdommen|Cykelf|Kalvehave|Tærø|Dambåd|Fænø|Østre|Den Lille'
W=W[~W.name.fillna('').str.contains(bad)]
from shapely.geometry import box, LineString
INS=box(704000,6352500,747000,6402500); MAIN=box(X0,Y0,X1,Y1)
def cut(g):
    o=[]
    for p in shapely.get_parts(g):
        c=shapely.get_coordinates(p); j=np.where(np.hypot(*(np.diff(c,axis=0)).T)>90000)[0]
        for s in np.split(c,j+1):
            if len(s)>1: o.append(LineString(s))
    # raw sea positions east of 820 km were moved with Bornholm: keep only what falls in its box
    return o
import shapely.geometry as sg
def fgeo(df):
    o=[]
    for g in df.g:
        for l in cut(g):
            x=shapely.get_coordinates(l); c=l.intersection(INS) if (x[:,0].min()>650000 and x[:,1].min()>6330000) else l.intersection(MAIN)
            if not c.is_empty: o+= [z for z in shapely.get_parts(c) if z.geom_type=='LineString']
    return o
W=W[W['dom'].notna()]; dom=fgeo(W[W.dom]); frn=fgeo(W[~W.dom]); ends=pd.DataFrame([dict(x=c[0],y=c[1]) for g in W.g for c in (shapely.get_coordinates(g)[0],shapely.get_coordinates(g)[-1])]); ends['m']=muni(ends.x,ends.y); ends=dd(ends[ends.m>=0],600)
n=len(W); lines('ferries','The ferry routes','Ferries inside Denmark and to its neighbours','Transport','ferry berths',[('Inside Denmark',dom,2.2),('To another country',frn,2.2)],count(ends.m),[fi(len(W[W.dom].name.fillna('x').unique())),'ferry routes inside Denmark'],f"{len(set(W[~W.dom].name.fillna('').str.replace(' ','').str[:12]))-0} more cross to Sweden, Norway or Germany. Bornholm sits in the box, so its long routes are cut at the edge.",tol=80)
# ---- transport dots
s=pt('infrastructure',"class in('railway_station','railway_halt','subway_station')","class"); s=s[s.name.notna()]; s['nk']=s.name.str.lower().str.replace(' station| st\\.| \\(metro\\)','',regex=True); s=s[~s.duplicated(['nk','m'])]; print(s['class'].value_counts().to_dict())
simple('train-stations','Train and metro stations','One dot per station or stop','Transport','stations',s,names=True)
simple('traffic-lights','Traffic lights','One dot per place with traffic signals','Transport','crossings with traffic lights',dd(pt('infrastructure',"class='traffic_signals'"),90))
x=pt('infrastructure',"class='bridge' or class='viaduct' or class='movable'"); simple('bridges','Bridges','One dot per bridge, from motorway bridges to small footbridges','Transport','bridges',x)
x=feats('infrastructure',"subtype='airport' and class in('airport','international_airport','regional_airport','private_airport','airstrip','military_airport','runway')","names.primary as name,class,element_at(source_tags,'surface')[1] sf",geom=False)
r=x[x['class']=='runway'].copy(); r['paved']=r.sf.isin(['asphalt','concrete','paved']); rr=dd(r.sort_values('paved',ascending=False),1800)
simple('runways','Airports and airfields','Every place with a runway, paved or grass','Transport','airfields',rr,groups=[('Paved runway',rr.paved),('Grass runway',~rr.paved)])
x=pt('infrastructure',"class='roller_coaster'"); 
x=pt('land_use',"class='marina'",strict=False); x=dd(x,300); simple('marinas','Marinas','One dot per harbour for pleasure boats','Water','marinas',x,names=True)
x=pt('infrastructure',"class='pier'"); simple('piers','Every jetty and pier','One dot per jetty, pier or bathing bridge','Water','piers',x)
x=pt('infrastructure',"class='water_tower'"); simple('water-towers','Water towers','One dot per water tower, in use or not','Energy','water towers',x,names=True)
x=pt('infrastructure',"class in('communication_tower','mobile_phone_tower')"); simple('phone-masts','Phone and radio masts','One dot per mast or tower for mobile, radio or TV','Energy','masts',dd(x,40))
x=pt('infrastructure',"class='silo'",strict=True); simple('silos','Silos','One dot per silo for grain or feed','Farming','silos',x)
x=pt('infrastructure',"class='observation'"); simple('lookout-towers','Lookout towers','Towers you can climb for the view','Culture','lookout towers',x,names=True)
x=pt('infrastructure',"class='artwork'"); simple('public-art','Public art','One dot per sculpture, mural or other artwork outdoors','Culture','artworks',x)
x=pt('infrastructure',"class='bell_tower'"); simple('bell-towers','Free-standing bell towers','Belfries built apart from the church','Culture','bell towers',x)
x=pt('infrastructure',"class='toilets'"); simple('public-toilets','Public toilets','One dot per toilet open to everyone','Services','public toilets',dd(x,25))
x=pt('infrastructure',"class='recycling'",'names.primary n2,'+I2%'recycling_type'+' rt'); c=x[x.rt=='centre']; print('recyc centre',len(c)); simple('recycling','Recycling points','Recycling centres, and containers for glass, paper and clothes','Services','recycling points',dd(x,40))
x=pt('infrastructure',"class='camp_site'"); y=pt('land_use',"class='camp_site'"); z=dd(pd.concat([x,y]),200); simple('campsites','Campsites','One dot per campsite, from holiday parks to primitive tent spots','Culture','campsites',z)
# ---- land use dots
x=pt('land_use',"class='school'",strict=True); simple('schools','Schools','One dot per school','Services','schools',dd(x,120))
x=pt('land_use',"class='playground'"); simple('playgrounds','Playgrounds','One dot per playground','Culture','playgrounds',x)
def sport(k): return feats('land_use',"class='pitch' and element_at(source_tags,'sport')[1] like '%"+k+"%'",geom=False)
simple('football-pitches','Football pitches','One dot per football pitch','Culture','football pitches',sport('soccer'))
t=sport('tennis'); t=t; x=pd.concat([sport('padel').assign(k='p'),t.assign(k='t')]); 
t2=feats('land_use',"class='pitch' and element_at(source_tags,'sport')[1] in('tennis','padel')",cols="element_at(source_tags,'sport')[1] k",geom=False)
simple('tennis-padel','Tennis against padel','One dot per outdoor court','Culture','courts',t2,fact=f"{fi((t2.k=='tennis').sum())} tennis courts and {fi((t2.k=='padel').sum())} padel courts. Indoor courts are missing.",groups=[('Tennis',t2.k=='tennis'),('Padel',t2.k=='padel')])
simple('riding-grounds','Riding grounds','One dot per outdoor riding arena','Farming','riding grounds',sport('equestrian'))
x=pt('land_use',"class='golf_course'"); simple('golf-courses','Golf courses','One dot per golf course','Culture','golf courses',dd(x,900),names=True)
x=pt('land_use',"class in('theme_park','zoo','water_park')",'class'); x=dd(x,150); simple('fun','Theme parks, zoos and water parks','Places built for a day out','Culture','parks',x,groups=[('Theme park',x['class']=='theme_park'),('Zoo or animal park',x['class']=='zoo'),('Water park',x['class']=='water_park')],names=True)
x=pt('land_use',"class in('cemetery','grave_yard')",strict=True); simple('cemeteries','Cemeteries and churchyards','One dot per cemetery or churchyard','Culture','cemeteries',dd(x,60))
x=pt('land_use',"class='allotments'",strict=True); simple('allotments','Allotment gardens','One dot per colony of allotment gardens (kolonihaver)','Homes','allotment colonies',dd(x,80))
x=pt('land_use',"class='farmyard'",strict=True); simple('farmyards','Every farmyard','One dot per farmyard, working or not','Farming','farmyards',x)
x=pt('land_use',"class='orchard'",strict=True); simple('orchards','Orchards','One dot per orchard with fruit trees or bushes','Farming','orchards',x)
x=pt('land_use',"class='vineyard'",strict=True); simple('vineyards','Vineyards','One dot per vineyard','Farming','vineyards',x,names=True)
x=pt('land_use',"class='quarry'",strict=True); simple('quarries','Gravel pits and quarries','One dot per pit for gravel, sand, chalk, clay or stone','Nature','pits and quarries',x)
x=pt('land_use',"class='aquaculture'"); simple('fish-farms','Fish farms','One dot per fish farm, on land or in the sea','Farming','fish farms',dd(x,150))
x=pt('water',"class='swimming_pool'",strict=True); simple('swimming-pools','Outdoor swimming pools','One dot per pool, most of them in private gardens','Homes','pools',x)
x=pt('water',"class='wastewater'",strict=False); 
x=pt('water',"class='spring'",strict=True); simple('springs','Springs','Places where water comes out of the ground by itself','Water','springs',x)
x=pt('land',"class='beach'"); simple('beaches','Beaches','One dot per beach','Water','beaches',dd(x,150))
x=pt('land',"class='cliff'"); simple('cliffs','Cliffs and steep slopes','One dot per cliff or steep bank, by the sea or inland','Nature','cliffs',x)
x=pt('land',"class='island' or class='islet'",'class'); x=pd.concat([pt('land',"class in('island','islet')",'class')]); x=x[x.name.notna()]; x=x[~x.duplicated(['name','m'])]; simple('islands','Islands and islets','One dot per island or islet with a name','Water','named islands',x,names=True)
