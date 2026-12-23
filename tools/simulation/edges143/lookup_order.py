"""Reconcile two consecutive outcomes with fully supervised lookup witnesses."""
from collections import Counter
import gzip
import json
from pathlib import Path
import sys
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143.labels import bindings,index
from outcomes118.census import slot
from roles103.registry import digest,read,source,lineage,dump


def read_outcomes(a,y,start,i):
    first,second=slot(0),slot(1)
    found=None
    row=y[i,0]
    for w in a['wire'][start[row]+y[i,1]+1:start[row]+y[i+1,1]]:
        for value,k in a['edges'][a['offset'][w]:a['offset'][w+1]]:
            if k==second:return None
            if k==first:
                assert found is None
                found=int(value)
    return found


def audit():
    record=lineage/'outcomes118/train-paths100.json'
    earlier=read(record)
    path=lineage/'paths100/schedule.json'
    assert digest(path)==earlier['schedule']
    spec=read(path)
    targets=index()
    parts={}
    counts=Counter()
    for key,pack in earlier['packs'].items():
        count=pack['counts'].get('reverseOrder',0)
        if not count:continue
        a,m,p=source(key,spec['sources'][key])
        assert p['packed']==pack['sha256']==targets[key]['packed']
        proof=bindings/key/'proof.jsonl.gz'
        assert digest(proof)==targets[key]['proof']
        y=a['gold']
        start=np.cumsum(a['lens'])-a['lens']
        find,arrow=(m['ops'].index('tool.draw-'+k) for k in ('find','arrow'))
        out=[]
        with gzip.open(proof) as f:
            for r in map(json.loads,f):
                for e in r['edges']:
                    i=e['decision']
                    if i<2 or y[i-2,0]!=y[i,0] or list(y[i-2:i+1,2])!=[find,find,arrow]:continue
                    if not r['active'][i-r['offset']]:continue
                    src,dst=map(int,y[i,3:5])
                    last=[read_outcomes(a,y,start,k) for k in (i-2,i-1)]
                    if src==dst or last!=[dst,src]:continue
                    reason=e['losses'][0] if e['losses'] else 'both current'
                    counts[reason]+=1
                    out.append(dict(row=r['row'],decision=i,outcomes=last,arrow=[src,dst],
                                    losses=e['losses'],evidence=e['evidence'],status=e['status']))
        assert len(out)==count,(key,len(out),count)
        parts[key]=out
    assert sum(counts.values())==earlier['totals']['reverseOrder']
    return dict(census=digest(record),counts=counts,packs=parts)


if __name__=='__main__':
    doc=audit()
    print(doc['counts'])
    dump(Path(sys.argv[1]),doc)
