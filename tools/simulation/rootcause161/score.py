"""Score run.mjs. Names compare case-insensitively, without a leading article."""
import json,sys,re
from collections import defaultdict
sys.path.insert(0,__file__.rsplit('/',1)[0])
gold=json.loads(sys.stdin.read())
key=lambda s:re.sub(r'^(the|a|an) ','',(s or '?').lower().strip())
d=json.load(open(sys.argv[1]))
tot=defaultdict(lambda:defaultdict(int));lines=[]
for r in d['rows']:
    g=gold[r['id']];N={key(n) for n in g['nodes']};E={(key(a),key(b)) for a,b in g['edges']}
    verdict={}
    for arm,x in r['arms'].items():
        n={key(v) for v in x['nodes']};e={(key(a),key(b)) for a,b in x['edges']}
        k=('arrows' if E else 'nodes only',arm)
        t=tot[k];t['requests']+=1
        ok=n==N and e==E;t['exact']+=ok
        t['all nodes']+=N<=n;t['extra node']+=bool(n-N)
        t['wanted edges']+=len(E);t['right edges']+=len(E&e);t['reversed']+=len({(b,a) for a,b in e}&E-e)
        t['other edges']+=len(e-E-{(b,a) for a,b in E})
        t['no arrow call']+=bool(E) and not any(c['type'] in('tool.draw-arrow','tool.draw-pair') for s in x['steps'] for c in s.get('calls',[]))
        verdict[arm]='OK' if ok else ','.join(sorted(n))+' | '+' '.join(a+'>'+b for a,b in sorted(e))
    lines.append((r,verdict))
for k in sorted(tot):print(k,dict(tot[k]))
if len(sys.argv)>2:
    for r,v in lines:
        print('\n'+r['id'],r['group'],r['text'],'\n   parts:',r['parts'])
        for a,x in v.items():print('   ',a.ljust(7),x)
