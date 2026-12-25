from lib import *
import os, io, re, math
from PIL import Image
from scipy import ndimage as nd
from rasterio.features import rasterize
from rasterio.transform import from_origin
OUT='out/'
OSM='OpenStreetMap via Overture Maps, December 2026'
NM=B['names']; AREA=np.array(B['area'])
b64=lambda a:base64.b64encode(np.asarray(a,dtype='<u2').tobytes()).decode()
def qx(x): return np.clip(np.round((np.asarray(x)-X0)/(X1-X0)*65535),0,65535).astype(int)
def qy(y): return np.clip(np.round((Y1-np.asarray(y))/(Y1-Y0)*65535),0,65535).astype(int)
def count(m): 
    m=np.asarray(m); return np.bincount(m[m>=0],minlength=98)
def rnd(v,d): return [None if v_ is None or not np.isfinite(v_) else (int(round(float(v_))) if d==0 else round(float(v_),d)) for v_ in v]
def save(id,kind,title,sub,theme,unit,m,big,fact,data,source=OSM,date='2026',dec=0,pre='',suf='',mh='Most',ml=None,mt=None,note=''):
    """unit: what the per-municipality number is; mt: heading over the ranking"""
    o=dict(id=id,kind=kind,title=title,sub=sub,theme=theme,unit=unit,dec=dec,pre=pre,suf=suf,m=rnd(m,dec),big=big,fact=fact,source=source,date=date,note=note,**data)
    if ml: o['low']=1
    json.dump(o,open(OUT+id+'.json','w'),ensure_ascii=False,separators=(',',':'))
    top=np.argsort(-np.nan_to_num(np.asarray(m,float),nan=-1e9))[:3]
    print(f"{id:22s}{kind:6s}{os.path.getsize(OUT+id+'.json')//1024:5d}KB  {big[0]} {big[1]} | "+', '.join(f'{NM[i]} {o["m"][i]}' for i in top))
def dots(id,title,sub,theme,unit,df,big,fact,groups=None,names=False,**k):
    """groups: [(label, mask)] in colour order"""
    df=df.reset_index(drop=True)
    gs=groups or [(None,np.ones(len(df),bool))]
    G=[]
    for lab,mask in gs:
        e=df[np.asarray(mask)]
        g=dict(label=lab,n=len(e),p=b64(np.column_stack([qx(e.x),qy(e.y)]).ravel()))
        if names: g['names']=[('' if not isinstance(z,str) else z) for z in e['name']]
        G.append(g)
    save(id,'dots',title,sub,theme,unit,count(df.m),big,fact,dict(groups=G),**k)
def simp(geoms,tol):
    pp=shapely.get_parts(np.array(geoms,dtype=object)); g=shapely.line_merge(shapely.multilinestrings(pp))
    parts=shapely.get_parts(shapely.simplify(g,tol)); return [p for p in parts if p.length>tol]
def lines(id,title,sub,theme,unit,groups,m,big,fact,tol=60,**k):
    G=[]
    for lab,geoms,w in groups:
        P=simp(geoms,tol); lens=[];pts=[]
        for p in P:
            c=shapely.get_coordinates(p); a=np.column_stack([qx(c[:,0]),qy(c[:,1])]); lens.append(len(a)); pts.append(a)
        G.append(dict(label=lab,w=w,lens=lens,p=b64(np.concatenate(pts).ravel()) if pts else ''))
    save(id,'lines',title,sub,theme,unit,m,big,fact,dict(lines=G),**k)
RG=300; NG=int((X1-X0)/RG); TRG=from_origin(X0,Y1,RG,RG)
def cells(x,y,r=RG,w=None):
    n=int((X1-X0)/r); c=((np.asarray(x)-X0)/r).astype(int); d=((Y1-np.asarray(y))/r).astype(int)
    ok=(c>=0)&(d>=0)&(c<n)&(d<n)
    return np.bincount(d[ok]*n+c[ok],weights=None if w is None else np.asarray(w)[ok],minlength=n*n).reshape(n,n)
LAND=None
def land(r=RG):
    s=int(r/50); a=(M50>0); n=a.shape[0]//s; return a[:n*s,:n*s].reshape(n,s,n,s).mean((1,3))>0
def grid(id,title,sub,theme,unit,idx,keys,m,big,fact,spread=True,cat=False,**k):
    """idx: 0 = nothing, 1.. = key index; keys: labels. cat: categories instead of steps"""
    a=np.asarray(idx).astype('uint8'); L=land((X1-X0)/a.shape[0])
    if spread: # let the land value run a little into the sea so the coast has no gaps
        d,ix=nd.distance_transform_edt(~L,return_indices=True); a=np.where(L,a,np.where(d<=2,a[ix[0],ix[1]],0))
    im=Image.fromarray((a*25).astype('uint8'),'L').quantize(16) if False else Image.fromarray((a*25).astype('uint8'))
    f=io.BytesIO(); im.save(f,'PNG',optimize=True)
    save(id,'grid',title,sub,theme,unit,m,big,fact,dict(png=base64.b64encode(f.getvalue()).decode(),keys=keys,**({'cat':1} if cat else {})),**k)
def steps(v,br): return np.digitize(v,br)+1   # 1..len(br)+1
def areas(id,title,sub,theme,unit,v,breaks,big,fact,**k):
    save(id,'areas',title,sub,theme,unit,v,big,fact,dict(breaks=breaks),**k)
def nice(v,n=5):
    """five steps with round edges, about as many municipalities in each"""
    v=np.array([z for z in v if z is not None and np.isfinite(z)]); qs=np.quantile(v,[i/n for i in range(1,n)])
    span=np.quantile(v,.9)-np.quantile(v,.1); 
    for mag in range(6,-7,-1):
        for f in (5,2.5,2,1):
            s=f*10.0**mag
            if s>span/4: continue
            b=[round(round(x/s)*s,8) for x in qs]
            if len(set(b))==n-1: return b
    return sorted(set(float(x) for x in qs))
def fi(n): return f'{int(round(n)):,}'
def share_raster(geoms,r=50):
    return rasterize([(g,1) for g in geoms if g is not None and not g.is_empty],out_shape=M50.shape,transform=from_origin(X0,Y1,50,50),fill=0,dtype='uint8')
def mshare(a): # share of each municipality covered, %
    t=np.bincount(M50.ravel(),minlength=99)[1:]; s=np.bincount(M50.ravel(),weights=(a>0).ravel(),minlength=99)[1:]; return s/t*100
def block(a,s): n=a.shape[0]//s; return a[:n*s,:n*s].reshape(n,s,n,s).mean((1,3))
def polys(t,where,**k):
    f=f'cache/{abs(hash((t,where)))}.pkl'
    d=feats(t,where,"names.primary as name,class,subtype",**k); d['g']=[projgeom(g) for g in d.g]; return d

def dd(df,r=60):
    """drop things listed twice within r metres (keeps the first)"""
    from scipy.spatial import cKDTree
    df=df.reset_index(drop=True); t=cKDTree(df[['x','y']].values); keep=np.ones(len(df),bool)
    pr=t.query_pairs(r,output_type='ndarray'); pr=pr[np.lexsort((pr[:,1],pr[:,0]))] if len(pr) else pr
    for i,j in pr:
        if keep[i]: keep[j]=False
    return df[keep].reset_index(drop=True)
