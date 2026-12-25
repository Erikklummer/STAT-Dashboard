from base import *
import pickle, duckdb, pandas as pd, base64
B=pickle.load(open('dk/base.pkl','rb'))
M50=np.load('dk/muni50.npy'); NEAR=np.load('dk/near50.npy')
def muni(x,y,strict=False):
    """municipality index 0..97, or -1"""
    c=((np.asarray(x)-X0)/50).astype(int); r=((Y1-np.asarray(y))/50).astype(int)
    ok=(c>=0)&(r>=0)&(c<M50.shape[1])&(r<M50.shape[0])
    o=np.full(len(c),-1); A=M50 if strict else NEAR
    o[ok]=A[r[ok],c[ok]].astype(int)-1
    return o
BOX="bbox.xmin>7.4 and bbox.xmin<15.25 and bbox.ymin>54.5 and bbox.ymin<57.8"
def q(sql,**k): return duckdb.connect().execute(sql,**k).df()
def feats(t,where,cols="names.primary as name",geom=True,strict=True,box=BOX):
    d=q(f"select id,{'geometry,' if geom else ''}(bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat,{cols} from 'raw/{t}.parquet' where {box} and ({where})")
    d['x'],d['y']=proj(d.lon.values,d.lat.values)
    d['m']=muni(d.x.values,d.y.values,strict)
    d=d[d.m>=0].reset_index(drop=True)
    if geom: d['g']=shapely.from_wkb([bytes(z) for z in d.geometry.values])
    return d
