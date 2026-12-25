# people: official counts per municipality (Eurostat LAU list, numbers from Statistics Denmark), 1 January 2025
from hd import *
z=json.load(open('pop/muni.json')); P=np.array(z['P'],float); P0=np.array(z['P0'],float)
SRC='Statistics Denmark via Eurostat (population of local units, 1 January 2025)'; D_='1 January 2025'
hi=lambda v:NM[int(np.argmax(v))]; lo=lambda v:NM[int(np.argmin(v))]
d=P/AREA
areas('population-density','Population density by municipality','People per km² of land in each municipality','People','people per km²',d,[50,100,250,1000],[f'{5992734/AREA.sum():.0f}','people per km² in the whole country'],f"{hi(d)} is the most crowded: {fi(d.max())} people per km². {lo(d)} has the most room: {fi(d.min())}.",source=SRC,date=D_,dec=0,ml='Lowest')
areas('population','How many people live where?','People in each municipality','People','people',P,[25000,45000,60000,100000],['5,992,734','people live in Denmark'],f"{hi(P)} has the most: {fi(P.max())}. {lo(P)} has the fewest: {fi(P.min())}.",source=SRC,date=D_,dec=0,ml='Lowest')
g=(P/P0-1)*100
areas('population-change','Growing and shrinking places','Change in the number of people from January 2020 to January 2025','People','since 2020',g,[-2,0,2,5],[f'{(5992734/5822763-1)*100:+.1f}%','more people in Denmark in five years'],f"{(g>0).sum()} municipalities grew and {(g<0).sum()} shrank. {hi(g)} grew the most ({g.max():.1f}%) and {lo(g)} lost the most ({abs(g.min()):.1f}%).",source=SRC.replace('1 January 2025','1 January 2020 and 2025'),date='2020 to 2025',dec=1,suf='%',ml='Lowest')
a=pd.read_pickle('cache/addr.pkl'); a=a[a.m>=0].reset_index(drop=True); u=np.bincount(a.m,minlength=98); w=(P/u)[a.m.values]
R4=300; L=land(R4); c=cells(a.x,a.y,R4,w)
SP=SRC+' and the Danish address register via Overture Maps'; NT="An estimate: the people of each municipality are spread evenly over its addresses. Areas with many summer houses or offices look fuller than they are."
print('sum',c.sum())
grid('people-grid','Population density','People per km², in squares of 300 × 300 m','People','people per km² of land',np.where(c>0,steps(c/.09,[20,100,500,2500]),0),['Under 20 per km²','20 to 100','100 to 500','500 to 2,500','Over 2,500 per km²'],d,[f'{(c[L]*0+ (c[L]/.09>500)).mean()*100:.0f}%','of the land has more than 500 people per km²'],f"About {c[c/.09>500].sum()/c.sum()*100:.0f}% of the population lives on it.",source=SP,date=D_,note=NT)
v=np.sort(c.ravel())[::-1]; cs=np.cumsum(v)/v.sum(); n50=int(np.searchsorted(cs,.5)); th=v[n50]; h=(c>=th)&(c>0)
inh=np.bincount(a.m,weights=w*h[((Y1-a.y.values)/R4).astype(int),((a.x.values-X0)/R4).astype(int)],minlength=98)/P*100
grid('half-of-denmark','Half of Denmark lives here','The most crowded squares of 300 × 300 m, until they hold half the population','People','live in the dark squares',np.where(h,1,0),['Half of the population'],inh,[f'{h.sum()/L.sum()*100:.1f}%','of the land holds half of the people'],f"The other half is spread over the remaining {100-h.sum()/L.sum()*100:.1f}%. {(inh==0).sum()} municipalities have no dark square at all.",cat=True,suf='%',source=SP,date=D_,note=NT)
rng=np.random.default_rng(2026); pick=[]
for i in range(98):
    ix=np.where(a.m.values==i)[0]; pick.append(rng.choice(ix,int(round(P[i]/100)),replace=False))
e=a.loc[np.concatenate(pick)]
dots('hundred-people','One dot for every 100 people','One dot per 100 people, placed at random addresses','People','dots of 100 people',e,[fi(len(e)),'dots, each for 100 people'],f"{hi(P)} gets {fi(round(P.max()/100))} dots and {lo(P)} only {fi(round(P.min()/100))}.",source=SP,date=D_,note=NT)
# per person
def per(id,src,title,sub,theme,unit,fn,big,fact,dec=0,br=None,**k):
    o=json.load(open(OUT+src+'.json')); m=np.array([x or 0 for x in o['m']],float); 
    with np.errstate(divide='ignore'): r=fn(m)
    r=np.where(np.isfinite(r),r,np.nan); ok=np.isfinite(r); T=m.sum()
    areas(id,title,sub,theme,unit,r,br or nice(r),big(T),fact(NM[int(np.nanargmax(r))],np.nanmax(r),NM[int(np.nanargmin(r))],np.nanmin(r)),source=o['source']+'. People: '+SRC,date='2025 and 2026',dec=dec,ml='Lowest',**k)
S=P.sum()
per('people-per-church','churches','People per church','People in each municipality for every church building','Culture','people per church',lambda m:P/m,lambda T:[fi(S/T),'people for every church'],lambda a,x,b,y:f"{a} has the most people to share each church: {fi(x)}. On {b} there is one for every {fi(y)}." if b in('Læsø','Samsø','Ærø','Fanø','Bornholm') else f"{a} has the most people to share each church: {fi(x)}. {b} has one for every {fi(y)}.")
per('hairdressers-per-person','hairdressers','Hairdressers per 10,000 people','Hairdressers and barbers compared with the population','Shops and food','per 10,000 people',lambda m:m/P*1e4,lambda T:[f'{T/S*1e4:.1f}','hairdressers for every 10,000 people'],lambda a,x,b,y:f"{a} has the most ({x:.1f}) and {b} the fewest ({y:.1f}).",dec=1)
per('pizza-per-person','pizzerias','Pizzerias per 10,000 people','Pizza places compared with the population','Shops and food','per 10,000 people',lambda m:m/P*1e4,lambda T:[f'{T/S*1e4:.1f}','pizzerias for every 10,000 people'],lambda a,x,b,y:f"{a} has the most ({x:.1f}) and {b} the fewest ({y:.1f}).",dec=1,br=[2.5,3,3.5,4.5])
per('pitches-per-person','football-pitches','Football pitches per 10,000 people','Pitches compared with the population','Culture','per 10,000 people',lambda m:m/P*1e4,lambda T:[f'{T/S*1e4:.0f}','football pitches for every 10,000 people'],lambda a,x,b,y:f"{a} has the most ({x:.0f}) and {b} the fewest ({y:.0f}).",dec=1)
per('buildings-per-person','every-building','Buildings per person','Every building from houses to sheds, compared with the population','Homes','buildings per person',lambda m:m/P,lambda T:[f'{T/S:.1f}','buildings for every person'],lambda a,x,b,y:f"{a} has the most ({x:.1f}) and {b} the fewest ({y:.2f}).",dec=2)
