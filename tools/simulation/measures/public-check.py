# The files of the public page against the checked build, by hash.
import json,hashlib,urllib.request,concurrent.futures as c,time,sys
U='https://ml-circuits-research.github.io/nlu-demo/'
F=json.load(open(sys.argv[1] if len(sys.argv)>1 else '/home/salboaie/work/sopworlds/wireVM-webmeet/runs/page/release-182/stage.json'))['files']
def g(p):
    try:return hashlib.sha256(urllib.request.urlopen(U+urllib.request.quote(p)+'?x='+str(time.time()),timeout=25).read()).hexdigest()
    except Exception as e:return str(e)[:60]
t=time.time()
while time.time()-t<170:
    if g('build/manifest.mjs')==F['build/manifest.mjs']:break
    time.sleep(8)
else:sys.exit('not live yet')
K=[k for k in F if not k.startswith('benchmark/')]
with c.ThreadPoolExecutor(8) as x:R=dict(zip(K,x.map(g,K)))
bad={k:v for k,v in R.items() if v!=F[k]}
print('live',time.strftime('%H:%M:%S'),'files',len(K),'different',len(bad),list(bad.items())[:4])
