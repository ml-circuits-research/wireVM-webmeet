"""Why requests failed. For developer-visible sets only: it prints texts."""
import json,collections,sys
Q={}
for l in open(sys.argv[1]):
    q=json.loads(l);Q[q['id']]=q
R=json.load(open(sys.argv[2]))['rows']
def n(s):
    s=s.lower().strip()
    for a in('the ','a ','an '):s=s.removeprefix(a)
    return s
c=collections.Counter();lab=collections.defaultdict(lambda:[0,0]);k=0
for r in R:
    q=Q[r['id']];new=[x for x in q['nodes'] if x not in q['board']['nodes']];right={n(x) for x in q['nodes']}
    miss=[x for x in new if n(x) not in r['got']];extra=[g for g in r['got'] if g not in right]
    for x in new:lab[x][0]+=1;lab[x][1]+=x in miss
    if r['exact']:continue
    c['error' if r.get('error') else 'no error']+=1
    if miss:
        c['missing and wrong label' if extra else 'missing, omitted']+=1
        for x in miss:c['missing position %d of %d'%(new.index(x)+1,len(new))]+=1
    elif extra:c['only extra']+=1
    else:c['nodes right, links wrong']+=1
    for e in extra:c['extra holds a right name' if any(x in e for x in right) else 'extra is part of a name' if any(e in x for x in right) else 'extra is another word']+=1
    k+=1
    if k%4==0:print(q['text'],'| miss',miss,'extra',extra,'links',r['links'],r.get('error','')and'ERR',[(x['type'].split('-')[-1],[v.replace('literal.','').replace('_20',' ') for v in x['args'].values()]) for x in (r.get('calls') or [])])
for a,b in c.most_common(30):print(b,a)
print(sorted(((round(v[1]/v[0],2),v,x) for x,v in lab.items()),reverse=True)[:32])
