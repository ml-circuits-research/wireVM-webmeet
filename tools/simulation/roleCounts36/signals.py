"""Record exposure of each candidate to completed earlier argument slots."""
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import json
import sys

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'storyPointer35'))
from pool import root,digest,read,rows,emit,scene,work as base
from exposure import check as shared_gate,skew

work=root/'runs/roleCounts36'
ledger=root/'tests/lineage/simulation/roleCounts36'


def audit_inputs():
    gates=shared_gate()
    shared=read(scene.parent/'coverage.json')
    pool=read(base/'pool.json')
    assert shared['turns']==pool['roleRows']==read(scene/'input4.json')['rows']
    assert shared['accepted']==pool['roleData']
    slots=rows(base/'slots.jsonl')
    order=read(base/'schedules.json')['full']
    assert order==[i for i,c in enumerate(slots) if c['peers']]
    assert len(order)==pool['roleSlots']
    assert digest(base/'slots.jsonl')==pool['slots']
    assert digest(base/'schedules.json')==pool['schedules']
    return gates,pool,slots,order


def traces(slots,width):
    # Every candidate here has an immutable object type. Every earlier use
    # of that address must therefore also occur in this complete object ledger.
    objects=set(read(base/'classes.json')['objects'])
    previous=defaultdict(Counter)
    trace=[]
    for c in slots:
        assert set(c['kinds'])<=objects
        indices=[c['good']]+c['peers']
        counts=[]
        for address in indices:
            seen=previous[c['t'],address]
            counts.append([sum(n for (step,role),n in seen.items()
                               if step<c['action'] and role==j) for j in range(width)])
        trace.append(counts)
        previous[c['t'],c['good']][c['action'],c['slot']]+=1
    return trace


def audit():
    work.mkdir(exist_ok=True,parents=True)
    gates,pool,slots,order=audit_inputs()
    menu=read(scene/'input4.json')['menu']
    width=max(map(len,menu['slots']))
    prior=traces(slots,width)
    table=defaultdict(Counter)
    positions={c['slot'] for c in slots}
    schedule=sha256()
    for i in order:
        c=slots[i]
        op,slot=c['op'],c['slot']
        key=menu['ops'][op]+'.'+menu['slots'][op][slot]
        label,*peers=prior[i]
        for bad,rival in zip(c['peers'],peers,strict=True):
            schedule.update(json.dumps([c['t'],c['step'],op,slot,c['good'],bad]).encode())
            for j,(a,b) in enumerate(zip(label,rival,strict=True)):
                for name in ('all',key):
                    counts=table[name,j]
                    counts['pairs']+=1
                    counts['higher' if a>b else 'lower' if a<b else 'same']+=1
                    counts['chosenPresent']+=a>0
                    counts['rivalPresent']+=b>0
                    counts['chosenMultiple']+=a>1
                    counts['rivalMultiple']+=b>1
    missing=[]
    records=[]
    for (key,j),totals in sorted(table.items()):
        n=totals['pairs']
        assert n==totals['higher']+totals['lower']+totals['same']
        counts={k:totals[k] for k in ('higher','lower','same','chosenPresent','rivalPresent','chosenMultiple','rivalMultiple')}
        policy='unused' if j not in positions else 'conditional' if key!='all' else 'active'
        verdicts={k:policy if k in ('higher','lower') else 'frequency' for k,v in counts.items() if skew(v,n)}
        if policy=='active' and min(counts['higher'],counts['lower'])==0:
            missing.append(j)
        records.append(dict(target=key,earlierSlot=j,pairs=n,counts=counts,verdicts=verdicts))
    assert all(table['all',j]['pairs']==pool['comparisons'] for j in range(width))
    with (work/'counts.jsonl').open('x') as f:
        for q in prior:f.write(json.dumps(q,separators=(',',':'))+'\n')
    report=dict(**gates,pool=digest(base/'pool.json'),slots=pool['slots'],schedules=pool['schedules'],
        treatment='full',roleSlots=pool['roleSlots'],comparisons=pool['comparisons'],pairsSHA=schedule.hexdigest(),
        counts=digest(work/'counts.jsonl'),width=width,records=records,missing=missing,
        reasons=dict(unused='Possible and not wanted in this study. No admitted operation used an object in that earlier slot.',
                     active='Possible and wanted. Each used earlier slot must contribute differences of both signs.',
                     conditional='Possible and not required in every operation. The registered schedule fixes the per-operation distribution.',
                     frequency='Possible and not required here. A repeated address can be absent or common for structural reasons. Keep its actual count.'))
    report['pass']=not missing
    emit(work/'coverage.json',report)
    print(report['pass'],report['pairsSHA'],records[:width])


def check():
    gates,pool,slots,order=audit_inputs()
    report=read(work/'coverage.json')
    assert report['pass'] and not report['missing']
    assert all(report[k]==v for k,v in gates.items()) and report['pool']==digest(base/'pool.json')
    assert report['counts']==digest(work/'counts.jsonl')
    prior=rows(work/'counts.jsonl')
    assert prior==traces(slots,report['width'])
    return gates,pool,slots,order,report,prior


if __name__=='__main__':
    if '--check' in sys.argv:check()
    else:audit()
