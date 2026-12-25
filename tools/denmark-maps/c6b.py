from hd import *
dem=np.load('dk/dem100.npy'); L=land(100)
print('ok')
# elevation, 300 m
e=np.where(np.isfinite(dem)&L,dem,np.nan); 
m1=np.kron(L,np.ones((2,2),bool)); lab=M50[::2,::2]; 
def zmean(a,ok=None):
    ok=(lab>0)&np.isfinite(a); return np.bincount(lab[ok],weights=a[ok],minlength=99)[1:]/np.maximum(1,np.bincount(lab[ok],minlength=99)[1:])
def dn(a,f=3):
    n=a.shape[0]//f; x=a[:n*f,:n*f].reshape(n,f,n,f); 
    import warnings; warnings.simplefilter('ignore'); return np.nanmean(x,(1,3))
h=dn(e); L3=land(300); idx=np.where(L3,steps(np.nan_to_num(h),[10,25,50,90]),0); m=zmean(e)
DS='Copernicus DEM (satellite height model, 30 m)'
grid('height','How high is Denmark?','Height above the sea','Nature','above the sea on average',idx,['Under 10 m','10 to 25 m','25 to 50 m','50 to 90 m','Over 90 m'],m,[f'{np.nanmean(e[lab>0]):.0f} m','above the sea on average'],f"{NM[int(np.argmax(m))]} is highest on average ({m.max():.0f} m) and {NM[int(np.argmin(m))]} lowest ({m.min():.0f} m). The top, Møllehøj, is 170.86 m.",source=DS,date='2021',suf=' m')
lo=e<5; ok=np.isfinite(e); sh=zmean(np.where(ok,(lo).astype(float),np.nan))*100; hh=h
idx=np.where(L3&(hh<5),np.where(hh<1,1,np.where(hh<2.5,2,3)),0)
print('share<5',lo[ok].mean(),(e<2.5)[ok].mean(),(e<1)[ok].mean())
grid('low-land','The lowest land','Land less than 5 m above the sea','Nature','of the land lies below 5 m',np.where(idx>0,4-idx,0)+np.where(idx>0,2,0),['','','2.5 to 5 m','1 to 2.5 m','Under 1 m'],sh,[f'{lo[ok].mean()*100:.0f}%','of Denmark lies less than 5 m above the sea'],f"{NM[int(np.argmax(sh))]} has the largest share: {sh.max():.0f}%. Dikes protect much of it. The heights come from satellites and can be a metre or two off.",source=DS,date='2021',suf='%')
gy,gx=np.gradient(nd.gaussian_filter(np.nan_to_num(e),1),100); sl=np.degrees(np.arctan(np.hypot(gx,gy))); sl=np.where(ok,sl,np.nan); s3=dn(sl); m=zmean(sl)
grid('steepness','Flat and hilly Denmark','How steep the ground is','Nature','slope on average',np.where(L3,steps(np.nan_to_num(s3),[0.5,1,1.8,3]),0),['Almost flat (under 0.5°)','0.5 to 1°','1 to 1.8°','1.8 to 3°','Hilly (over 3°)'],m,[f'{np.nanmean(sl[lab>0]):.1f}°','average slope'],f"{NM[int(np.argmax(m))]} is the hilliest and {NM[int(np.argmin(m))]} the flattest.",source=DS,date='2021',dec=1,suf='°')
