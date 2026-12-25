from kit import *
top=lambda m:NM[int(np.argmax(m))]
LS=lambda f: [] if (f is None or f is pd.NA or isinstance(f,float)) else list(f)
I="element_at(source_tags,'%s')[1]"
clip=so.unary_union(B['geoms']).buffer(1500); 
def inside(gs): 
    shapely.prepare(clip); gs=np.array(list(gs),dtype=object); a=shapely.contains_properly(clip,gs); return [z for z in np.where(a,gs,shapely.intersection(gs,clip)) if not z.is_empty and z.geom_type in('LineString','MultiLineString')]
def km(gs): 
    c=np.vstack([shapely.get_coordinates(shapely.segmentize(z,100))[:-1] for z in gs]); return np.bincount(muni(c[:,0],c[:,1])+1,minlength=99)[1:]*0.1 if 0 else kmx(gs)
def kmx(gs):
    z=shapely.segmentize(shapely.get_parts(np.array(gs,dtype=object)),100); c,ix=shapely.get_coordinates(z,return_index=True)
    same=ix[1:]==ix[:-1]; a=((c[1:]+c[:-1])/2)[same]; w=np.hypot(*(c[1:]-c[:-1]).T)[same]; i=muni(a[:,0],a[:,1]); return np.bincount(i[i>=0],weights=w[i>=0],minlength=98)/1000
def len_km(gs): return sum(z.length for z in gs)/1000
