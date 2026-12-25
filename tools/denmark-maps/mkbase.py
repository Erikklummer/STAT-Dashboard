# makes: municipality raster (50 m), nearest-municipality fallback, topojson-like shapes
from base import *
import pickle, subprocess, base64
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
m=pickle.load(open('dk/muni.pkl','rb'))
ch=m.pop(('0411','Christiansø')); b=('0400','Bornholm'); m[b]=so.unary_union([m[b],ch])
codes=[k[0] for k in m]; names=['Copenhagen' if k[1]=='København' else k[1] for k in m]; geoms=list(m.values())
print(len(codes))
R=50; N=int((X1-X0)/R); tr=from_origin(X0,Y1,R,R)
a=rasterize([(g,i+1) for i,g in enumerate(geoms)],out_shape=(N,N),transform=tr,fill=0,dtype='uint8')
d,idx=nd.distance_transform_edt(a==0,return_indices=True)
near=a[idx[0],idx[1]]; near=np.where(d*R<=1500,near,0).astype('uint8')
np.save('dk/muni50.npy',a); np.save('dk/near50.npy',near)
area=[g.area/1e6 for g in geoms]
pickle.dump(dict(codes=codes,names=names,area=area,geoms=geoms),open('dk/base.pkl','wb'))
json.dump({'type':'FeatureCollection','features':[{'type':'Feature','properties':{'i':i},'geometry':shapely.geometry.mapping(g)} for i,g in enumerate(geoms)]},open('dk/m.json','w'))
subprocess.run('node/node_modules/.bin/mapshaper dk/m.json snap snap-interval=2 -clean snap-interval=2 gap-fill-area=200000 -simplify weighted 32% keep-shapes -filter-islands min-area=50000 remove-empty -o dk/m.topo.json format=topojson no-quantization',shell=True,check=True)
t=json.load(open('dk/m.topo.json')); print(len(t['arcs']),sum(len(x) for x in t['arcs']))
use=np.zeros(len(t['arcs']),int)
polys=[None]*98
for g in t['objects']['m']['geometries']:
    P=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
    polys[g['properties']['i']]=P
    for p in P:
        for r in p:
            for k in r: use[k if k>=0 else ~k]+=1
def q(p): return [round((p[0]-X0)/(X1-X0)*65535),round((Y1-p[1])/(Y1-Y0)*65535)]
pts=[]; arcs=[]
off=[]
for x in t['arcs']:
    qq=[q(p) for p in x]; o=[qq[0]]
    for p in qq[1:]:
        if p!=o[-1]: o.append(p)
    if len(o)<2:o.append(o[0])
    pts+=o; off.append(len(o))
b64=lambda a:base64.b64encode(np.asarray(a,dtype='<u2').tobytes()).decode()
out=dict(codes=codes,names=names,area=[round(x,1) for x in area],lens=off,pts=b64(pts),inner=[int(i) for i in np.where(use==2)[0]],polys=polys)
s=json.dumps(out,separators=(',',':'),ensure_ascii=False); open('dk/shapes.json','w').write(s); print(len(s),len(pts))
