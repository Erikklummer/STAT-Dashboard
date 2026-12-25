# People per municipality now and five years ago, out of the StatBank file, for c9.py.
import json
p=json.load(open('dst/dst.json'))['d']['pop21']; now,then=sorted(p,reverse=True)
json.dump(dict(P=p[now][1:],P0=p[then][1:]),open('pop/muni.json','w')); print(now,then,sum(p[now][1:]))
