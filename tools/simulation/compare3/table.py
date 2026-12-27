# table.py FOLDER...      the results of measure.sh, one line a set, one column a model
import glob,json,sys
from pathlib import Path
RARE={'undo','redo','clear','reverse','redirect','reconnect','swap','place','move','copy','stretch','dimensions','group','ungroup','help'}
SETS=['taught-phrasings','graph-requests','references','turns','heldout-wordings']
def read(o):
    load=lambda p:[json.load(open(f)) for f in sorted(glob.glob(f'{o}/{p}'))]
    t={}
    rows=lambda s:[r for d in load(s+'.[0-9]*.json') for r in d['rows']]
    whole=[r for s in SETS for r in rows(s)]
    for s in SETS:r=rows(s);t[s]=(sum(bool(x.get('exact')) for x in r),len(r))
    t['whole drawings']=(sum(bool(x.get('exact')) for x in whole),len(whole))
    t['whole drawings right, a call refused']=(sum(bool(x.get('exact') and (x.get('error') or x.get('refusals'))) for x in whole),len(whole))
    t['a node lost']=(sum(bool(x.get('lostNode')) for x in whole),len(whole))
    r=rows('edits');t['edits']=(sum(bool(x.get('exact')) for x in r),len(r))
    for p,name in (('held-*.json','rare operations'),('ends-*.json','kept-out messages'),('outside.json','impossible requests')):
        k={}
        for d in load(p):
            for m in d.values():
                for a,v in m['kinds'].items():k.setdefault(a,[0,0,0]);k[a]=[x+v[f] for x,f in zip(k[a],('right','messages','destroyed'))]
        if name=='rare operations':
            s=[sum(k[a][j] for a in RARE if a in k) for j in range(3)];t[name]=(s[0],s[1])
            if 'all' in k:t['ordinary ones beside them']=(k['all'][0]-s[0],k['all'][1]-s[1])
        else:t[name]=tuple(k.get('cancel' if p=='outside.json' else 'all',[0,0])[:2])
        if name!='impossible requests' and 'all' in k:t[name+': a node destroyed']=(k['all'][2],k['all'][1])
    n=[d for d in load('negated.json')]
    if n:
        a=(n[0].get('total') or n[0].get('totals') or {}).get('all',{});t['negations']=(a.get('exact'),a.get('cases'));t['negations: the excluded node changed']=(a.get('excluded'),a.get('cases'))
    c=load('calls-*.json')
    if c:
        t['calls written']=(sum(x['calls'] for x in c),sum(x['decisions'] for x in c))
        bad={}
        for x in c:
            for a,v in x['malformed'].items():bad[a]=bad.get(a,0)+v
        t['malformed']=(sum(bad.values()),sum(x['decisions'] for x in c));t['malformed, by kind']=bad
        t['milliseconds a decision']=round(sum(x['milliseconds'] for x in c)/max(1,sum(x['decisions'] for x in c)))
    return t
if __name__=='__main__':
    all=[(Path(o).name,read(o)) for o in sys.argv[1:]]
    print(''.ljust(40)+''.join(n.rjust(24) for n,_ in all))
    for k in dict.fromkeys(k for _,t in all for k in t):
        print(k.ljust(40)+''.join((f'{v[0]} of {v[1]}'+(f' {100*v[0]/v[1]:.1f}%' if v[1] and v[0] is not None else '') if isinstance(v:=t.get(k,''),tuple) else str(v)).rjust(24) for _,t in all))
