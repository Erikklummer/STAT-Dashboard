from hd import *
exec(open('c3.py').read().split('# ---- ferries')[0].split('import *',1)[1])
bl=pd.read_pickle('cache/bld.pkl')
def bc(c): return bl[bl['class'].isin(c)]
simple('churches','Every church','One dot per church, cathedral or chapel building','Culture','churches',dd(bc(['church','cathedral']),50))
simple('bunkers','Bunkers','Most were built by the German army in the Second World War, along the west coast','Culture','bunkers',bc(['bunker']))
simple('greenhouses','Greenhouses','One dot per greenhouse','Farming','greenhouses',bc(['greenhouse']))
simple('slurry-tanks','Slurry tanks','One dot per round tank that stores manure from pigs and cows','Farming','slurry tanks',bc(['slurry_tank']))
simple('blocks-of-flats','Blocks of flats','One dot per block of flats','Homes','blocks of flats',bc(['apartments']))
simple('terraced-houses','Terraced houses','One dot per terraced house marked as one','Homes','terraced houses',bc(['terrace','semidetached_house']))
simple('petrol-shelters','Shelters','x','Culture','shelters',bc(['shelter'])); os.remove('out/petrol-shelters.json')
