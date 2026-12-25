from base import *
import pickle
m=load_muni(); print(len(m))
for k,g in list(m.items()): 
    if k[0] in('0400','0101','0411','0825'): print(k,g.bounds,g.area/1e6)
allb=so.unary_union(list(m.values())); print(allb.bounds, allb.area/1e6)
pickle.dump(m,open('dk/muni.pkl','wb'))
json.dump({'type':'FeatureCollection','features':[{'type':'Feature','properties':{'c':k[0],'n':k[1]},'geometry':shapely.geometry.mapping(g)} for k,g in m.items()]},open('dk/muni.json','w'))
