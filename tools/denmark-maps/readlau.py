import sys,openpyxl,json
f=sys.argv[1]
wb=openpyxl.load_workbook(f,read_only=True)
n=[s for s in wb.sheetnames if s.strip()=='DK' or 'DK' in s]
ws=wb[n[0]]
rows=[list(r) for r in ws.iter_rows(values_only=True)]
json.dump([[None if c is None else (c if isinstance(c,(int,float,str)) else str(c)) for c in r] for r in rows],open(f[:-5]+'.json','w'))
print(f,n,len(rows)); [print(r[:14]) for r in rows[:3]]
