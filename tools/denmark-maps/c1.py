from kit import *
# ---------- addresses: cached with municipality ----------
a=q("select (bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat,postcode,number,street,postal_city from 'raw/address.parquet' where bbox.xmin>8 and bbox.ymin>54.5 and length(postcode)=4")
a['x'],a['y']=proj(a.lon,a.lat); a['m']=muni(a.x,a.y); a=a[a.m>=0].reset_index(drop=True); a.to_pickle('cache/addr.pkl'); print('addr',len(a))
b=q("select (bbox.xmin+bbox.xmax)/2 lon,(bbox.ymin+bbox.ymax)/2 lat,class,subtype,height,num_floors,names.primary name,(bbox.xmax-bbox.xmin)*(bbox.ymax-bbox.ymin) a from 'raw/building.parquet' where bbox.xmin>8 and bbox.ymin>54.5")
b['x'],b['y']=proj(b.lon,b.lat); b['m']=muni(b.x,b.y,True); b=b[b.m>=0].reset_index(drop=True); b.to_pickle('cache/bld.pkl'); print('bld',len(b)); print(b.height.notna().sum(), b.num_floors.notna().sum()); print(b.sort_values('height',ascending=False)[['name','class','height']].head(30).to_string())
