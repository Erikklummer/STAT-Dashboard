# Official number of people per municipality, from Eurostat's yearly LAU lists.
from lib import *
import json
r=json.load(open('pop/lau25.json')); r0=json.load(open('pop/lau20.json'))
p25={x[5]:x[7] for x in r[1:] if x and x[5]}; p20={x[3]:x[5] for x in r0[1:] if x and x[3]}
AL={'Copenhagen':'København','Høje Taastrup':'Høje-Taastrup'}
json.dump(dict(P=[p25[AL.get(n,n)] for n in B['names']],P0=[p20[AL.get(n,n)] for n in B['names']]),open('pop/muni.json','w'))
print('people',sum(p25.values()))
