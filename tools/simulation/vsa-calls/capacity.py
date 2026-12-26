"""capacity.py ROWS.jsonl [N]: how much of a request can be read back from one vector, with no learning at all.
Every wire of the syntax becomes the sum of field * value (codes of +1 and -1), bound to the code of its place; the request is
the sum of its wires. A field is read back by unbinding place and field and taking the most alike code among the words of all
the requests. The same for a call: tool and arguments in one vector, read back among the 74 tools and the values of the row."""
import sys, json, re, numpy as np, collections, glob
rows=[];seen=set()
for f in sorted(glob.glob(sys.argv[1])):
    for l in open(f):
        d=json.loads(l)
        if d['say'] in seen or not d['calls']: continue
        seen.add(d['say']); rows.append(d)
rng=np.random.default_rng(1); rng.shuffle(rows); rows=rows[:int(sys.argv[2])]
field=re.compile(r'([\w.]+)=("(?:[^"\\]|\\.)*"|\$?\w+)')
def wires(s):
    out=[]
    for line in s.split('\n'):
        if not line.startswith('@'): continue
        name,kind,*rest=line.split(' ',2); c=collections.Counter(); w=[('type',kind)]
        for k,v in field.findall(rest[0] if rest else ''): w.append((k+str(c[k]),v)); c[k]+=1
        out.append(w)
    return out
messages=[wires(d['syntax']) for d in rows]; values=sorted({v for m in messages for w in m for _,v in w}); fields=sorted({k for m in messages for w in m for k,_ in w})
tools=sorted({c['type'] for d in rows for c in d['calls']}); args=sorted({k for d in rows for c in d['calls'] for k in c['args']}); given=sorted({str(v) for d in rows for c in d['calls'] for v in c['args'].values()})
size=np.array([sum(map(len,m)) for m in messages]); print('requests',len(rows),'values',len(values),'fields in a request: middle',int(np.median(size)),'nine in ten under',int(np.quantile(size,.9)),'most',size.max())
for D in (1024,2048,4096,8192,16384):
    code=lambda n:rng.choice(np.array([-1,1],np.float32),(n,D)); V=code(len(values)); F=code(len(fields)); P=code(max(map(len,messages))); at={v:i for i,v in enumerate(values)}; fa={v:i for i,v in enumerate(fields)}
    good=total=whole=0; by=collections.defaultdict(list)
    for m in messages:
        keys=np.stack([P[i]*F[fa[k]] for i,w in enumerate(m) for k,_ in w]); want=np.array([at[v] for w in m for _,v in w])
        s=(keys*V[want]).sum(0); got=((keys*s)@V.T).argmax(1); ok=(got==want); good+=ok.sum(); total+=len(ok); whole+=ok.all(); by['short' if len(ok)<=15 else 'middle' if len(ok)<=40 else 'long'].append(ok.all())
    T=code(len(tools)); A=code(len(args)+1); G=code(len(given)); ta={v:i for i,v in enumerate(tools)}; aa={v:i+1 for i,v in enumerate(args)}; ga={v:i for i,v in enumerate(given)}; cg=cn=0
    for d in rows:
        for c in d['calls']:
            k=[(aa[a],ga[str(v)]) for a,v in c['args'].items()]; s=A[0]*T[ta[c['type']]]+sum((A[a]*G[v] for a,v in k),np.zeros(D,np.float32))
            cg+=((A[0]*s)@T.T).argmax()==ta[c['type']] and all(((A[a]*s)@G.T).argmax()==v for a,v in k); cn+=1
    print(D,'fields read back',round(100*good/total,1),'whole requests',round(100*whole/len(messages),1),{k:(round(100*np.mean(v)),len(v)) for k,v in by.items()},'whole calls',round(100*cg/cn,2),cn,flush=True)
