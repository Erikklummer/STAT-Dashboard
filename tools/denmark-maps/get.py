import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, time, os, sys
theme,typ,cols=sys.argv[1],sys.argv[2],(sys.argv[3].split(',') if len(sys.argv)>3 else None)
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',connect_timeout=30,request_timeout=120, proxy_options=os.environ.get('HTTPS_PROXY'), tls_ca_file_path=os.environ.get('SSL_CERT_FILE',''))
t=time.time()
d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/',filesystem=s3)
if not cols: print(d.schema); 
f=(pc.field('bbox','xmin')<15.3)&(pc.field('bbox','xmax')>7.3)&(pc.field('bbox','ymin')<57.85)&(pc.field('bbox','ymax')>54.5)
sc=d.scanner(columns=cols,filter=f,batch_size=20000)
w=None;n=0
for b in sc.to_batches():
    if b.num_rows==0: continue
    if w is None: w=pq.ParquetWriter(f'raw/{typ}.parquet',b.schema)
    w.write_batch(b); n+=b.num_rows
w.close(); print(typ,n,round(time.time()-t))
