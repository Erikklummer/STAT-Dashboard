from hd import *
ras=np.load('cache/ras.npz'); a=pd.read_pickle('cache/addr.pkl'); ACC=a.drop_duplicates(['lon','lat']).reset_index(drop=True)
L=land(300)
def cover(id,title,sub,key,what,br,theme='Nature',fact='',labs=None,s=6):
    x=ras[key]; pc=block(x.astype('float32'),s)*100; R=300*s//6; Lk=land(R); idx=np.where((pc>0.5)&Lk,steps(pc,br),0); m=mshare(x)
    labs=labs or [f'Under {br[0]}% of the square']+[f'{br[i]} to {br[i+1]}%' for i in range(len(br)-1)]+[f'Over {br[-1]}%']
    tot=x.sum()/(M50>0).sum()*100
    grid(id,title,sub,theme,what,idx,labs,m,[f'{tot:.0f}%' if tot>=9.5 else f'{tot:.1f}%',what.replace('of the land','of Denmark')],(fact+' ' if fact else '')+f"{NM[int(np.argmax(m))]} has the largest share: {m.max():.0f}%. The smallest is in {NM[int(np.argmin(m))]}: {m.min():.1f}%.",dec=1,suf='%')
cover('forest','The forests','How much of each 300 × 300 m square is covered by trees','forest','of the land is forest or woodland',[15,35,60,85])
cover('heath','The heaths','Heather and other heathland (hede)','heath','of the land is heath',[15,35,60,85],fact='Around 1800, heath covered about a third of Jutland. Most was turned into fields and plantations.')
cover('wetlands','Bogs and marshes','Wet land: bogs, salt marshes, reed beds and swamps','wetland','of the land is wetland',[15,35,60,85])
cover('farmland','The fields','How much of each 300 × 300 m square is farmland','farm','of the land is farm fields',[20,45,70,90],theme='Farming')
cover('meadows','Meadows and pastures','Grass for grazing and hay','meadow','of the land is meadow',[15,35,60,85],theme='Farming')
cover('lakes','Lakes and ponds','How much of each 300 × 300 m square is fresh water','water','of the land is lakes and ponds',[10,30,60,90],theme='Water')
cover('towns','Towns and cities','Land used for homes and industry','town','of the land is built-up area',[15,35,60,85],theme='Homes')
# ---- distances (crow flies), from every address and every 300 m square
def pts(id):
    o=json.load(open(OUT+id+'.json')); P=np.concatenate([np.frombuffer(base64.b64decode(g['p']),'<u2') for g in o['groups']]).reshape(-1,2).astype(float)
    return np.column_stack([X0+P[:,0]/65535*(X1-X0),Y1-P[:,1]/65535*(Y1-Y0)])
from scipy.spatial import cKDTree
rr,cc=np.where(land(300)); gx=X0+(cc+.5)*300; gy=Y1-(rr+.5)*300; gm=muni(gx,gy)
# real positions for the search: Bornholm is moved, so keep it apart
def dist(P,x,y):
    ins=lambda x,y:(x>700000)&(y>6345000); d=np.full(len(x),np.nan)
    for t in (True,False):
        s=ins(P[:,0],P[:,1])==t; q_=ins(x,y)==t
        if s.any() and q_.any(): d[q_]=cKDTree(P[s]).query(np.column_stack([x[q_],y[q_]]))[0]
    return d/1000
ADN=''
def away(id,title,thing,P,br,fact='',source=OSM,note='',theme='Distance',plural=None):
    g=dist(P,gx,gy); h=dist(P,ACC.x.values,ACC.y.values); m=np.array(pd.Series(h).groupby(ACC.m.values).mean().reindex(range(98)))
    idx=np.zeros((1200,1200),int); ok=np.isfinite(g); idx[rr[ok],cc[ok]]=len(br)+1-np.digitize(g[ok],br)
    f=lambda v:f'{v:g}'
    labs=[f'Over {f(br[-1])} km']+[f'{f(br[i])} to {f(br[i+1])} km' for i in range(len(br)-2,-1,-1)]+[f'Under {f(br[0])} km']
    i=int(np.nanargmax(g)); med=np.nanmedian(h)
    grid(id,title,f'Distance in a straight line to the nearest {thing}',theme,'on average',idx,labs,m,[f'{np.nanmean(h):.1f} km',f'from the average address to the nearest {thing}'],(fact+' ' if fact else '')+f"The spot furthest away is {g[i]:.0f} km off, in {NM[gm[i]] if gm[i]>=0 else '?'}. Half of all addresses are within {med:.1f} km."+(" Bornholm has none, so it is left blank." if np.isnan(m[NM.index("Bornholm")]) else ""),dec=1,suf=' km',source=source,note=note)
PL=pd.read_pickle('cache/places.pkl'); SUP=PL[PL.l.str.contains(r'^(?:nett[oó]\b|rema ?1000|365 ?discount|lidl|superbrugsen|dagli.?brugsen|brugsen|kvickly|f[øo]tex|bilka|meny|spar\b|eurospar|min købmand|let-køb|løvbjerg|aldi\b|abc lavpris|coop )',regex=True)][['x','y']].values; print('SUP',len(SUP))
sea=nd.distance_transform_edt(M50>0) # placeholder, replaced below with open sea only
lab,n=nd.label(~(M50>0)[::4,::4]); big=np.argmax(np.bincount(lab.ravel())[1:])+1; S=(lab==big); rS,cS=np.where(S&nd.binary_dilation(~S)); s0=np.column_stack([X0+(cS+.5)*200,Y1-(rS+.5)*200])
lo_,la_=T.transform(s0[:,0],s0[:,1],direction='INVERSE'); s0=s0[~((lo_>8.66)&(lo_<9.41)&(la_<54.93))]
away('to-the-sea','How far is it to the sea?','coast',s0,[2,5,10,25],fact='',theme='Distance',source='Municipality borders; own calculation',note='Fjords count as sea.')
away('to-a-station','How far is it to a train?','train or metro station',pts('train-stations'),[2,5,10,20],fact='Islands without a railway get the distance across the water.')
away('to-a-motorway','How far is it to a motorway?','motorway',None if False else (lambda s:np.vstack([shapely.get_coordinates(shapely.segmentize(z,300)) for z in s[s['class']=='motorway'].g]))(pd.read_pickle('cache/seg.pkl')),[5,10,20,40])
away('to-a-church','How far is it to a church?','church',pts('churches'),[0.7,1.5,2.5,4])
away('to-mcdonalds',"How far is it to a McDonald's?","McDonald's",pts('mcdonalds'),[3,8,15,30],source='Business listings via Overture Maps, December 2026')
away('to-a-supermarket','How far is it to a supermarket?','supermarket',SUP,[1,2.5,5,8],source='Business listings via Overture Maps, December 2026')
away('to-a-school','How far is it to a school?','school',np.vstack([pts('schools'),(lambda b:b[b['class']=='school'][['x','y']].values)(pd.read_pickle('cache/bld.pkl'))]),[1,2.5,4,7])
away('to-a-turbine','How far is it to a wind turbine?','wind turbine',pts('wind-turbines'),[1.5,3,6,12])
f=ras['forest']; b2=nd.uniform_filter(f[::2,::2].astype('float32'),5)>0.85; r_,c_=np.where(b2); away('to-the-forest','How far is it to a real forest?','forest of at least 25 hectares',np.column_stack([X0+(c_+.5)*100,Y1-(r_+.5)*100]),[0.5,1.5,3,6])
