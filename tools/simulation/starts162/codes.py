"""Word codes discovered from use, for wireVSS. No word list and no label.
A word is described by the slots it fills in SOP syntax readings and by the words linked to it there.
usage: codes.py OUT.npz [BATCH_TO_LEAVE_OUT ...]"""
import sys
import glob,json,gzip,re,collections,time
from concurrent.futures import ProcessPoolExecutor
import numpy as np, torch
from pathlib import Path
B=str(Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches')+'/'
slot=re.compile(r'([a-zA-Z]+)=(?:"((?:[^"\\]|\\.)*)"|\$(\w+)|(\S+))')
def read(p):
    out={}
    def walk(o):
        if isinstance(o,dict):
            s=o.get('syntax');t=o.get('say') or o.get('text')
            if isinstance(s,str) and s.startswith('@'): out[t or s]=s
            for v in o.values():
                if isinstance(v,(dict,list)): walk(v)
        elif isinstance(o,list):
            for v in o: walk(v)
    try:
        for l in (gzip.open(p,'rt') if p.endswith('.gz') else open(p)):
            if 'syntax' in l: walk(json.loads(l))
    except Exception: pass
    return list(out.items())
def pairs(item):
    s=item; words={};refs=[]
    for l in s.split('\n'):
        m=re.match(r'@(\w+) (\S+) ?(.*)',l)
        if not m: continue
        i,t,r=m.groups();words[i]=[]
        for k,a,ref,v in slot.findall(r):
            if ref: refs.append((i,k,ref,t))
            elif a or v: words[i].append((t.split('.')[-1]+'.'+k,(a or v).lower()))
    out=[]
    for ws in words.values():
        for a,(r,w) in enumerate(ws):
            out.append((w,'@'+r))
            for b,(q,x) in enumerate(ws):
                if a!=b: out.append((w,q+'='+x))
    for i,k,j,t in refs:
        for r,w in words.get(i,()):
            for q,x in words.get(j,()):
                out.append((w,k+'>'+q+'='+x)); out.append((x,k+'<'+r+'='+w))
    return out
def chunk(ss):
    c=collections.Counter()
    for s in ss: c.update(set(pairs(s)))
    return c
if __name__=='__main__':
    t=time.time(); files=[p for p in glob.glob(B+'*/**/*.jsonl*',recursive=True) if p[len(B):].split('/')[0] not in sys.argv[2:]]
    with ProcessPoolExecutor(10) as ex:
        seen={}
        for o in ex.map(read,files,chunksize=2): seen.update(o)
        S=sorted(set(seen.values())); print('distinct readings',len(S),round(time.time()-t))
        c=collections.Counter()
        for x in ex.map(chunk,[S[i::40] for i in range(40)]): c.update(x)
    wc=collections.Counter();cc=collections.Counter()
    for (w,x),n in c.items(): wc[w]+=n;cc[x]+=n
    W=[w for w,n in wc.items() if n>=10];X=[x for x,n in cc.items() if n>=5]
    wi={w:i for i,w in enumerate(W)};xi={x:i for i,x in enumerate(X)}
    r=[(wi[w],xi[x],n) for (w,x),n in c.items() if w in wi and x in xi]
    I=np.array([a[0] for a in r]);J=np.array([a[1] for a in r]);D=np.array([a[2] for a in r],np.float32)
    tot=D.sum();rw=np.bincount(I,D,len(W));cl=np.bincount(J,D,len(X))**.75;cl*=tot/cl.sum()
    v=np.log(D*tot/(rw[I]*cl[J]));k=v>0
    P=torch.sparse_coo_tensor(torch.tensor(np.stack([I[k],J[k]])),torch.tensor(v[k],dtype=torch.float32),(len(W),len(X))).coalesce()
    torch.manual_seed(7);u,s,_=torch.svd_lowrank(P,64,niter=4);U=(u*s.sqrt()).numpy()
    norm=lambda A:A/np.maximum(np.linalg.norm(A,axis=1,keepdims=True),1e-6)
    U=norm(U); np.savez_compressed(sys.argv[1],words=np.array(W),codes=(U*127).astype(np.int8))
    print('words',len(W),'contexts',len(X),round(time.time()-t))
    for q in ['draw','sketch','add','need','rename','connect','feeds','remember','delete','blue','large','nobody','they','kitchen','because','box']:
        if q not in wi: print(q,'-');continue
        print(q.ljust(9),' '.join(W[i] for i in np.argsort(-U@U[wi[q]])[1:9]))
