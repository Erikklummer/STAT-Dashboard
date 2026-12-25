from kit import *
top=lambda m:NM[int(np.argmax(m))]
LS=lambda f: [] if (f is None or f is pd.NA or isinstance(f,float)) else list(f)
I="element_at(source_tags,'%s')[1]"
# ================= ENERGY =================
d=q(f"select {I%'generator:source'} s,{I%'generator:output:electricity'} o,names.primary name,(bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat from 'raw/infrastructure.parquet' where class='generator' and {BOX}")
d['x'],d['y']=proj(d.lon,d.lat); d['m']=muni(d.x,d.y)
w=d[d.s=='wind'].copy(); 
bx=[(11.05,11.32,56.45,56.75),(11.45,11.80,54.50,54.62),(7.4,8.06,55.4,55.75),(7.9,8.12,55.95,56.75),(12.75,13.10,54.96,55.10),(12.60,12.72,55.66,55.72),(10.45,10.70,55.70,55.78),(10.55,10.62,55.95,56.0),(10.9,11.05,55.33,55.38),(11.0,11.12,55.33,55.40)]
off=np.zeros(len(w),bool)
for a,b,c,e in bx: off|=((w.lon>a)&(w.lon<b)&(w.lat>c)&(w.lat<e)).values
off&=(muni(w.x,w.y,True)<0)
kr=((w.lon>12.75)&(w.lon<13.1)&(w.lat>54.96)&(w.lat<55.1)); print('kriegers',kr.sum(),'horns',((w.lon<8.06)&(w.lat<55.75)&(w.lat>55.4)&off).sum(),'anholt',((w.lon>11.05)&(w.lat>56.4)&off&(w.lon<11.32)).sum())
w['off']=off; w=w[(w.m>=0)|w.off]; w.loc[w.off,'m']=-1
on=(~w.off).values; m=count(w.m)
dots('wind-turbines','Every wind turbine','One dot per wind turbine, on land and at sea','Energy','wind turbines',w,[fi(len(w)),'wind turbines'],
 f"{fi(on.sum())} stand on land and {fi((~on).sum())} at sea. {top(m)} has the most on land: {m.max()}.",groups=[('On land',on),('At sea',~on)])
p=feats('infrastructure',"class='plant'",f"{I%'plant:source'} s,names.primary as name",strict=False)
s=p[p.s=='solar']; m=count(s.m)
dots('solar-parks','Solar parks','One dot per solar power plant on the ground or a large roof','Energy','solar parks',s,[fi(len(s)),'solar parks'],f"{top(m)} has the most: {m.max()}.",names=True)
s=p[p.s.isin(['biomass','gas','waste','oil','coal','biogas','biomass;gas','gas;electricity','gas;biomass','gas;oil'])].copy(); s['k']=s.s.str.split(';').str[0].replace({'biogas':'gas','coal':'oil'})
m=count(s.m); print(s.s.value_counts().to_dict())
dots('power-plants','Power and heating plants','Power and district heating plants, by what they burn','Energy','plants',s,[fi(len(s)),'plants that burn fuel'],f"{fi((s.k=='biomass').sum())} of them burn biomass such as straw and wood chips, and {fi((s.k=='waste').sum())} burn waste.",groups=[('Biomass',s.k=='biomass'),('Gas',s.k=='gas'),('Waste',s.k=='waste'),('Oil or coal',s.k=='oil')],names=True)
r=d[(d.s=='solar')&(muni(d.x,d.y,True)>=0)]; m=count(r.m)
dots('solar-roofs','Roofs with solar panels','One dot per solar panel system drawn on the map','Energy','solar panel systems',r,[fi(len(r)),'solar panel systems mapped'],f"{top(m)} has the most mapped: {fi(m.max())}. Mappers draw these from aerial photos, so some areas are more complete than others.")
L=feats('infrastructure',"class in('power_line')",f"{I%'voltage'} v,{I%'location'} loc,names.primary as name",strict=False); L['kv']=L.v.str.extract(r'(\d+)')[0].astype(float)/1000
g=[projgeom(x) for x in L.g]; L['g']=g
clip=so.unary_union(B['geoms']).buffer(1500); 
def inside(gs): 
    shapely.prepare(clip); gs=np.array(list(gs),dtype=object); a=shapely.contains_properly(clip,gs); return [z for z in np.where(a,gs,shapely.intersection(gs,clip)) if not z.is_empty and z.geom_type in('LineString','MultiLineString')]
def km(gs): 
    c=np.vstack([shapely.get_coordinates(shapely.segmentize(z,100))[:-1] for z in gs]); return np.bincount(muni(c[:,0],c[:,1])+1,minlength=99)[1:]*0.1 if 0 else kmx(gs)
def kmx(gs):
    X=[];W=[]
    for z in shapely.get_parts(np.array(gs,dtype=object)):
        c=shapely.get_coordinates(shapely.segmentize(z,100)); a=(c[1:]+c[:-1])/2; X.append(a); W.append(np.hypot(*(c[1:]-c[:-1]).T))
    X=np.vstack(X);W=np.concatenate(W); i=muni(X[:,0],X[:,1]); return np.bincount(i[i>=0],weights=W[i>=0],minlength=98)/1000
hi=inside(L[L.kv>=220].g); mid=inside(L[(L.kv>=110)&(L.kv<220)].g); lo=inside(L[(L.kv>=30)&(L.kv<110)].g)
def len_km(gs): return sum(z.length for z in gs)/1000
m=kmx(hi+mid+lo); lines('power-lines','The power grid','Overhead high-voltage lines, by voltage','Energy','km of overhead line',[('220 to 400 kV',hi,3),('110 to 165 kV',mid,2),('30 to 60 kV',lo,1)],m,[fi(len_km(hi+mid+lo)),'km of overhead line'],f"The backbone of 400 kV lines is about {fi(len_km(hi))} km long. Many smaller lines have been buried, so they are not on this map.")
t=feats('infrastructure',"class='power_tower'",geom=False); m=count(t.m)
dots('pylons','Every power pylon','One dot per pylon that carries a high-voltage line','Energy','pylons',t,[fi(len(t)),'pylons'],f"{top(m)} has the most: {fi(m.max())}.")
c=feats('infrastructure',"class='charging_station'",geom=False); m=count(c.m)
dots('ev-chargers','Electric car charging stations','One dot per charging station','Energy','charging stations',c,[fi(len(c)),'charging stations mapped'],f"{top(m)} has the most: {fi(m.max())}. New ones open every week, so the map is always a little behind.")
