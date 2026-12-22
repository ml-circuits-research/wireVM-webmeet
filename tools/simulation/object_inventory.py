"""Inspect all direct references to board objects in the original joint training calls."""
from collections import Counter
from hashlib import sha256
import json
import sys
from fit import ROOT
from mixed import load


def count(rows):
    stats=Counter()
    identifiers=Counter()
    programs=Counter()
    for trace in rows:
        if len(trace)!=2 or not all(op.startswith('tool.draw-') for op,_,_ in trace):
            continue
        (a,first,created1),(b,second,created2)=trace
        assert not created1
        left,right=first.keys(),second.keys()
        group=('oneOrBothEmpty' if not first or not second else
               'identical' if left==right else 'overlap' if left&right else 'disjoint')
        stats[group]+=1
        stats['total']+=1
        stats['referencesNewObject']+=bool(created2)
        stats['multipleExisting']+=len(left|right)>1
        stats['oneDifferentObjectEach']+=len(first)==len(second)==1 and left!=right
        stats['bothTargetDifferent']+=('target' in first.values() and 'target' in second.values() and not left&right)
        identifiers.update(first.values())
        identifiers.update(second.values())
        programs[a+' '+b+' '+group]+=1
    return dict(counts=stats,slots=identifiers,programs=programs)


if __name__=='__main__':
    menu,arrays,memory,_,_,_,_=load('toolVSS','interleaved')
    source=ROOT/'tests/lineage/simulation/program-inventory.json'
    previous=json.loads(source.read_bytes())['interleaved']
    assert previous['digest']==sha256(arrays['gold'].tobytes()).hexdigest()
    # The typed catalog defines which wire classes are board entities. Use that
    # domain for every argument, regardless of the operation or slot spelling.
    i=menu['ops'].index('tool.draw-set')
    types=menu['domain'][i][menu['slots'][i].index('target')]
    assert sum(types)==4
    traces=[[] for _ in memory]
    first_end={}
    start=arrays['lens'].cumsum()-arrays['lens']
    for turn,step,op,*args in arrays['gold'].tolist():
        if not op:
            continue
        first_end.setdefault(turn,step)
        existing,new={},{}
        for slot,j in enumerate(args):
            index=j-menu['constants']
            if index<0:
                continue
            assert index<step
            kind=arrays['types'][arrays['wire'][start[turn]+index]]
            if types[kind]:
                table=existing if index<first_end[turn] else new
                table[index]=menu['slots'][op][slot]
        traces[turn].append((menu['ops'][op],existing,new))
    sections=dict(all=count(traces),interviews=count(traces[:1372]),
                  interruptions=count(traces[1372:1752]),rehearsal=count(traces[1752:5787]),
                  rehearsalWithQuestion=count(traces[5787:]))
    assert sections['rehearsal']==sections['rehearsalWithQuestion']
    assert sections['all']['counts']['total']==previous['all']['lengths']['2']
    output=dict(split='train',digest=previous['digest'],objectClasses=[i for i,m in enumerate(types) if m],**sections)
    path=source.with_name('object-inventory.json')
    if '--check' in sys.argv:
        assert output==json.loads(path.read_bytes())
    else:
        with path.open('x') as f:
            json.dump(output,f,indent=2,sort_keys=True)
            f.write('\n')
    print(output['all']['counts'])
