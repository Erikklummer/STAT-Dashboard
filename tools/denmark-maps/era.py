import omfiles, numpy as np, s3fs, sys, os
from multiprocessing import Pool
LA=range(578,593); LO0,LO1=744,786   # 54.5..58 N, 6..16.25 E
def job(a):
    v,y,la=a; f=f'era/{v}_{y}_{la}.npy'
    if os.path.exists(f): return
    for k in range(3):
        try:
            fs=s3fs.S3FileSystem(anon=True,config_kwargs={'region_name':'us-west-2'})
            r=omfiles.OmFileReader.from_fsspec(fs,f'openmeteo/data/copernicus_era5/{v}/year_{y}.om'); x=r[la:la+1,LO0:LO1,:][0]; break
        except Exception as e: err=e
    else: print(a,err,flush=True); return
    if v=='temperature_2m': o=np.stack([np.nanmean(x,1),(x[:,:x.shape[1]//24*24].reshape(x.shape[0],-1,24).min(2)<0).sum(1),(x[:,:x.shape[1]//24*24].reshape(x.shape[0],-1,24).max(2)>=25).sum(1)])
    elif v.startswith('wind'): o=x.astype('float16')
    else: o=np.nansum(x,1)[None]
    np.save(f,o)
J=[(v,y,la) for v in ('precipitation','shortwave_radiation','temperature_2m','snowfall_water_equivalent','wind_u_component_100m','wind_v_component_100m') for y in range(2012,2022) for la in LA]
with Pool(16) as p: p.map(job,J,chunksize=1)
print('done')
