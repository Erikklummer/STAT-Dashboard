# shared: projection, frame, municipality shapes
import json, numpy as np, shapely, shapely.ops as so
from pyproj import Transformer
T=Transformer.from_crs(4326,25832,always_xy=True)
X0,X1,Y0,Y1=402000,762000,6044000,6404000
BX,BY=-154000,250000   # Bornholm shift
def proj(x,y):
    x,y=T.transform(np.asarray(x,float),np.asarray(y,float))
    b=x>820000
    sw=(~b)&(x>695000)&(y>6335000)  # Sweden, where the Bornholm box is drawn
    x=np.where(sw,-1e6,x)
    return np.where(b,x+BX,x), np.where(b,y+BY,y)
def projgeom(g): return shapely.transform(g,lambda a: np.column_stack(proj(a[:,0],a[:,1])))
def load_muni():
    g=json.load(open('kommuner.geojson'))
    d={}
    for f in g['features']:
        p=f['properties']; d.setdefault((p['KOMKODE'],p['KOMNAVN']),[]).append(shapely.make_valid(shapely.geometry.shape(f['geometry'])))
    return {k:projgeom(so.unary_union(v)) for k,v in sorted(d.items())}
