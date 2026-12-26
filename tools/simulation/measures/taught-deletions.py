"""Rows of a fit whose taught calls delete a node: does the message say so? By source, with samples."""
import json,re,sys,glob,collections,random
from multiprocessing import Pool
base="delete remove erase wipe clear rid drop discard scrap trash bin ditch kill destroy eliminate purge throw thrown threw toss gone lose zap axe nuke dump chuck cancel strike cut disappear vanish scratch".split()
F={'out','away','off','go','goes','going'}
for k in base:F|={k,k+'s',k+'es',k+'d',k+'ed',k+'ing',k[:-1]+'ing',k+k[-1]+'ed',k+k[-1]+'ing'}
D={"no","not","never","without","don't","nothing","none","nobody","longer","only","dont","doesn't","isn't","can't","won't","shouldn't","neither"}
def one(f):
    n=0;out=[];verbs=collections.Counter();allv=collections.Counter()
    old='allk2' in f;gone=GONE if old else set()
    for l in open(f):
        r=json.loads(l)
        if r['parent'] in gone:continue
        n+=1;w=set(re.findall(r"[a-z']+",r['say'].lower().replace('’',"'")))
        ops=[c['type'] for c in r['calls']];nodes={o['id'] for o in r['scene']['objects'] if o['kind']=='node'}
        d=[c for c in r['calls'] if c['type'] in('tool.draw-delete','tool.draw-remove') and c['args'].get('target') in nodes]
        first=re.findall(r"[a-z']+",r['say'].lower())[:1]
        if first:allv[first[0]]+=1
        if d:
            if first:verbs[first[0]]+=1
            out.append((('word' if w&F else 'denial' if w&D else 'NONE'),r['id'],r['say'],r.get('kind',''),[c['type'][10:] for c in r['calls']]))
    return f.rsplit('/',1)[0],n,out,verbs,allv
GONE=set(open('runs/v38/replaced.txt').read().split())
if __name__=='__main__':
    S=['runs/v39/full','runs/v39/absent','runs/v39/remarks-back','runs/v38/know/rows','runs/allk2']
    with Pool(12) as p:R=p.map(one,[f for s in S for f in sorted(glob.glob(s+'/rows-*.jsonl'))],chunksize=2)
    V=collections.Counter();A=collections.Counter()
    for s in S:
        c=collections.Counter();n=0;ex=[]
        for d,m,o,v,a in R:
            if d!=s:continue
            n+=m;V+=v;A+=a
            for x in o:
                c[x[0]]+=1
                if x[0]=='NONE':ex.append(x)
        print(s,'rows',n,'that delete a node',sum(c.values()),dict(c));random.seed(4);seen=set()
        random.shuffle(ex);k=0
        for x in ex:
            if x[2] in seen:continue
            seen.add(x[2]);k+=1
            if k<=22:print('   ',x[1][:26],'|',x[2][:150].replace('\n',' / '),'|',x[4][:7])
        print('   different messages without a sign:',len(seen))
    for v in('get','take','make','same','add','drop','remove','colour','put','lose'):print(v,'rows opening with it',A[v],'delete',V[v],f'{100*V[v]/max(1,A[v]):.0f}%')
