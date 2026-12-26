# Of the older rows left out of v38: those that only answer and leave the drawing as it is, and how many of them name a node of it.
import json,glob,collections,sys
from multiprocessing import Pool
rep=set(open('runs/v38/replaced.txt').read().split())
def one(f):
    C=collections.Counter();ex=[]
    for l in open(f):
        r=json.loads(l);p=r.get('parent') or r['id']
        if p not in rep:C['kept in v38']+=1;continue
        C['left out']+=1;t={c['type'] for c in r['calls']}
        if t<={'tool.dialog-reply'}:
            say=r['say'].lower();named=[o['label'] for o in r['scene']['objects'] if o['kind']=='node' and o['label'].lower() in say]
            C['only answered']+=1;C['only answered, names a node' if named else 'only answered, no node named']+=1
            if len(ex)<40:ex.append((bool(named),r['id'],r['say'][:150].replace('\n',' / ')))
    return C,ex
if __name__=='__main__':
    T=collections.Counter();E=[]
    with Pool(8) as p:
        for c,e in p.map(one,sorted(glob.glob('runs/allk2/rows-*.jsonl'))):T+=c;E+=e
    print(dict(T))
    seen=set()
    for n,i,s in E[::max(1,len(E)//26)]:print(n,i[:44],'|',s)
