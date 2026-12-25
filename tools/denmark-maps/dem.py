import rasterio, numpy as np
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from base import *
from concurrent.futures import ThreadPoolExecutor as TP
R=100; N=3600
def one(t):
    la,lo=t; n=f'Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM'
    try:
        with rasterio.open(f'https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif') as r:
            a=r.read(1); return t,a,r.transform
    except Exception as e: return t,None,str(e)[:80]
T_=[(la,lo) for la in (54,55,56,57) for lo in (8,9,10,11,12)]+[(54,14),(55,14),(54,15),(55,15)]
out=np.full((N,N),np.nan,'float32'); 
for t,a,tr in TP(6).map(one,T_):
    if a is None: print(t,tr); continue
    b=t[1]>=14; o=np.full((N,N),np.nan,'float32')
    tt=from_origin(X0-(BX if b else 0),Y1-(BY if b else 0),R,R)
    reproject(a,o,src_transform=tr,src_crs='EPSG:4326',dst_transform=tt,dst_crs='EPSG:25832',resampling=Resampling.average,dst_nodata=np.nan)
    if b: ok=np.isfinite(o); out=np.where(ok,o,out)
    else: out=np.where(np.isfinite(o)&~np.isfinite(out),o,out)
np.save('dk/dem100.npy',out); print(np.nanmax(out),np.isfinite(out).mean())
