from hd import *
LA=np.arange(578,593)/4-90; LO=np.arange(744,786)/4-180
Y=range(2012,2022)
def load(v,k=0): return np.mean([[np.load(f'era/{v}_{y}_{la}.npy').astype(float)[k] for la in range(578,593)] for y in Y],0)
from scipy.interpolate import RegularGridInterpolator as RGI
rr,cc=np.where(land(300)); gx=X0+(cc+.5)*300; gy=Y1-(rr+.5)*300; ins=(gx>700000)&(gy>6345000)
lo,la=T.transform(gx-np.where(ins,BX,0),gy-np.where(ins,BY,0),direction='INVERSE'); gm=muni(gx,gy)
def clim(id,title,sub,f,br,labs,unit,big,fact,dec=0,suf='',**k):
    v=RGI((LA,LO),f,method='cubic')(np.column_stack([la,lo])); m=np.array(pd.Series(v[gm>=0]).groupby(gm[gm>=0]).mean().reindex(range(98)))
    idx=np.zeros((1200,1200),int); idx[rr,cc]=np.digitize(v,br)+1; print(id,np.percentile(v,[0,5,25,50,75,95,100]).round(2),v.mean())
    hi,lw=NM[int(np.argmax(m))],NM[int(np.argmin(m))]; f_=lambda x:f'{x:,.{dec}f}{suf}'
    grid(id,title,sub,'Weather',unit,idx,labs,m,[f'{v.mean():,.{dec}f}{suf}',big],fact.format(hi=hi,lw=lw,mx=f_(m.max()),mn=f_(m.min())),dec=dec,suf=suf,source='ERA5 weather model (Copernicus and ECMWF), average of 2012 to 2021',date='2012–2021',note='The model works in squares of about 28 km, so local differences are smoothed out.')
import sys
def lab(br,u): return [f'Under {br[0]:g}{u}']+[f'{br[i]:g} to {br[i+1]:g}{u}' for i in range(len(br)-1)]+[f'Over {br[-1]:g}{u}']
p=load('precipitation'); b=[680,740,800,880]; clim('rain','Where it rains the most','Rain and snow in a year',p,b,lab(b,' mm'),'of rain a year','of rain a year on average','{hi} is the wettest with {mx} and {lw} the driest with {mn}. The west wind drops most of its rain over western Jutland.',suf=' mm')
s=load('shortwave_radiation')/1000; b=[1055,1070,1090,1115]; clim('sunshine','Where the sun gives the most','Energy from the sun on one flat square metre in a year',s,b,lab(b,' kWh'),'per m² a year','of sun on each square metre a year','{hi} gets the most: {mx}. {lw} gets the least: {mn}. The coasts and islands have fewer clouds.',suf=' kWh')
t=load('temperature_2m'); b=[9.0,9.2,9.4,9.6]; clim('temperature','The average temperature','Average for the whole year, day and night',t,b,lab(b,' °C'),'over the year','over the whole year','{hi} is the warmest ({mx}) and {lw} the coldest ({mn}).',dec=1,suf=' °C')
n=load('snowfall_water_equivalent'); print('snow',n.mean())
w=[]
for y in Y:
    w.append(np.mean([np.stack([np.hypot(np.load(f'era/wind_u_component_100m_{y}_{la}.npy').astype(float),np.load(f'era/wind_v_component_100m_{y}_{la}.npy').astype(float)).mean(1)]) for la in range(578,593)],1) if 0 else np.stack([np.hypot(np.load(f'era/wind_u_component_100m_{y}_{la}.npy').astype(float),np.load(f'era/wind_v_component_100m_{y}_{la}.npy').astype(float)).mean(1) for la in range(578,593)]))
w=np.mean(w,0); b=[7.3,7.6,8,8.5]; clim('wind-speed','Where it blows the most','Average wind 100 m up, the height of a wind turbine',w,b,lab(b,' m/s'),'100 m up','average wind 100 m up','{hi} is the windiest: {mx}. {lw} is the calmest: {mn}. Compare it with the map of every wind turbine.',dec=1,suf=' m/s')
