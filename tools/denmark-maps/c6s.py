from hd import *
exec(open('c3.py').read().split('# ---- ferries')[0].split('import *',1)[1])
# --- shares of land from polygons (50 m raster)
D=q(f"select geometry,'lu' t,class c from 'raw/land_use.parquet' where class in('farmland','meadow','orchard','military','residential','industrial','park','golf_course','nature_reserve','national_park','strict_nature_reserve','wilderness_area','protected_landscape_seascape') and {BOX} union all select geometry,'la' t,class c from 'raw/land.parquet' where class in('forest','wood','heath','wetland','sand','dune','beach','scrub','grassland') and {BOX} union all select geometry,'wa' t,subtype c from 'raw/water.parquet' where subtype in('lake','reservoir','pond','water') and {BOX}")
g=shapely.from_wkb([bytes(z) for z in D.geometry]); D=D.assign(g=g)[lambda z:np.isin(shapely.get_type_id(g),[3,6])]
print(len(D)); G=projgeom(D.g.values); bb=shapely.bounds(G); keep=bb[:,0]>X0-5000; D=D[keep]; G=G[keep]; print('kept',len(D)); c0=shapely.centroid(G); m=muni(np.nan_to_num(shapely.get_x(c0),nan=-1e6),np.nan_to_num(shapely.get_y(c0),nan=-1e6)); D['g']=G
import pickle
ras={}
for k,cs,t in [('forest',['forest','wood'],'la'),('heath',['heath'],'la'),('wetland',['wetland'],'la'),('sand',['sand','dune','beach'],'la'),('farm',['farmland'],'lu'),('meadow',['meadow'],'lu'),('water',['lake','reservoir','pond','water'],'wa'),('military',['military'],'lu'),('town',['residential','industrial'],'lu'),('parks',['park'],'lu')]:
    e=D[(D.t==t)&D.c.isin(cs)]; ras[k]=share_raster(e.g.values)&(M50>0); print(k,len(e),round(ras[k].sum()*0.0025),'km2',round(ras[k].sum()/(M50>0).sum()*100,1),'%')
np.savez_compressed('cache/ras.npz',**ras)
