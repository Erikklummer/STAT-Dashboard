from hd import *
# ================= TRANSPORT =================
SG=q("select geometry,subtype,class,names.primary name,speed_limits,road_surface,rail_flags,road_flags,routes,(bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat from 'raw/segment.parquet' where (class in('motorway','trunk','primary','secondary','cycleway','living_street','pedestrian') or subtype in('rail','water') or (subtype='road' and class='bridleway')) and bbox.xmin>7.6 and bbox.ymin>54.5 and bbox.xmax<15.3")
SG['x'],SG['y']=proj(SG.lon,SG.lat); SG['m']=muni(SG.x,SG.y)
W=SG[SG.subtype=='water'].copy(); SG=SG[SG.m>=0].copy()
SG['g']=[projgeom(shapely.from_wkb(bytes(z))) for z in SG.geometry]; SG.drop(columns='geometry').to_pickle('cache/seg.pkl')
def cen(gs): return len_km(gs)/2
mo=SG[SG['class']=='motorway']; tr=SG[SG['class']=='trunk']; link=mo.road_flags.apply(lambda f: any('is_link' in LS(z['values']) for z in LS(f)))
mm=mo[~link]; m=kmx(mm.g)/2
lines('motorways','The motorways','Motorways and expressways (motortrafikvej)','Transport','km of motorway',[('Motorway',list(mo.g),3),('Expressway',list(tr.g),2)],m,[fi(cen(mm.g)),'km of motorway'],f"{top(m)} has the most: {fi(m.max())} km. {int((m<0.5).sum())} of the 98 municipalities have none.",tol=40)
def spd(s):
    v=[z['max_speed']['value'] for z in LS(s) if z['max_speed'] is not None]; return max(v) if v else np.nan
mm=mm.assign(v=mm.speed_limits.apply(spd)); m=kmx(mm[mm.v>=130].g)/2; tot=cen(mm[mm.v.notna()].g)
lines('speed-limits','Where you may drive 130','Speed limits on the motorways','Transport','km with a 130 km/h limit',[('130 km/h',list(mm[mm.v>=130].g),3),('110 or 120 km/h',list(mm[(mm.v>=110)&(mm.v<130)].g),3),('100 km/h or less',list(mm[mm.v<110].g),3)],m,[f"{cen(mm[mm.v>=130].g)/tot*100:.0f}%",'of the motorway network allows 130 km/h'],f"That is about {fi(cen(mm[mm.v>=130].g))} km. Around Copenhagen, Aarhus and Odense the limit is lower.",tol=40)
pr=SG[SG['class']=='primary']; se=SG[SG['class']=='secondary']; allm=pd.concat([mo,tr,pr,se]); m=kmx(allm.g)
lines('main-roads','The main roads','Motorways, main roads and larger regional roads','Transport','km of main road',[('Motorway and expressway',list(mo.g)+list(tr.g),2.6),('Main road',list(pr.g),1.6),('Regional road',list(se.g),0.8)],m,[fi(len_km(pr.g)+len_km(se.g)),'km of main and regional roads'],f"Plus {fi(cen(mm.g))} km of motorway. {top(m)} has the longest network.",tol=90)
cy=SG[SG['class']=='cycleway']; m=kmx(cy.g)
lines('cycle-tracks','Separate cycle paths','Cycle paths that run apart from the road','Transport','km of cycle path',[('Cycle path',list(cy.g),1.2)],m,[fi(len_km(cy.g)),'km of separate cycle path'],f"{top(m)} has the most: {fi(m.max())} km. Cycle lanes painted on the road, or built right next to it, are often not counted here.",tol=170)
ra=SG[SG.subtype=='rail']
fl=ra.rail_flags.apply(lambda f: set(v for z in LS(f) for v in LS(z['values'])))
dead=fl.apply(lambda s: bool(s&{'is_disused','is_abandoned','is_under_construction'})); print(ra['class'].value_counts().to_dict(), dead.sum())
yard=fl.apply(lambda s: bool(s&{'is_yard','is_siding','is_spur','is_crossover'})) ; print('yard',yard.sum(), pd.Series([v for s in fl for v in s]).value_counts().to_dict())
ra=ra[~dead]; 
ra=ra.assign(f=fl[~dead]); main=ra[(ra['class'].isin(['standard_gauge','unknown']))]
sv=main.f.apply(lambda s: bool(s&{'is_yard','is_siding','is_spur','is_crossover'}))
ml=main[~sv]; print('main km',len_km(ml.g)); lt=ra[ra['class'].isin(['light_rail','tram'])]; mt=ra[ra['class']=='subway']; print({k:round(len_km(v.g)) for k,v in ra.groupby('class')}); print(lt.groupby('m').size().sort_values(ascending=False).head(12).rename(index=dict(enumerate(NM))).to_dict())
m=kmx(ml.g); lines('railways','The railways','Every railway track in use','Transport','km of track',[('Train',list(ml.g),1.8),('S-train, light rail and tram',list(lt.g),2),('Metro',list(mt.g),2.4)],m,[fi(len_km(ml.g)+len_km(lt.g)+len_km(mt.g)),'km of track'],f"Where a line has two tracks, both are counted. {int((kmx(ra.g)<0.3).sum())} of the 98 municipalities have no railway at all.",tol=50)
br=SG[SG['class']=='bridleway']; W['g']=[projgeom(shapely.from_wkb(bytes(z))) for z in W.geometry]
sweden=lambda g: False
D=so.unary_union(B['geoms']); shapely.prepare(D)
W['ends']=[shapely.distance(shapely.points([shapely.get_coordinates(g)[0],shapely.get_coordinates(g)[-1]]),D) for g in W.g]
f=W[W.ends.apply(lambda e: min(e)<1500)&W.g.apply(lambda g:g.length>300)].copy(); f['dom']=f.ends.apply(lambda e:max(e)<1500)
print(f[['name','dom']].drop_duplicates().to_string())
f.drop(columns=['geometry']).to_pickle('cache/ferry.pkl')
