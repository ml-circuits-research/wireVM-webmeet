"""Training-only audit. Count actual operation sequences and distinct target addresses."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
from fit import ROOT, digest
from mixed import load


def count(rows):
    lengths=Counter()
    patterns=Counter()
    total=drawings=only=0
    for ops in rows:
        total+=1
        if not any(k.startswith('tool.draw-') for k in ops):
            continue
        drawings+=1
        only+=int(all(k.startswith('tool.draw-') for k in ops))
        lengths[len(ops)]+=1
        patterns[' '.join(ops)]+=1
    return dict(total=total,drawing=drawings,drawingOnly=only,
                lengths={str(k):v for k,v in sorted(lengths.items())},
                programs=dict(patterns.most_common()))


def audit_joint():
    ref=ROOT/'models/toolVSS/weights/candidates/binding-v1/toolVSS-binding16-sum.json'
    control=json.loads(ref.read_bytes())['params']
    menu,a,memory,_,_,_,hashes=load('toolVSS','interleaved')
    actual=sha256(a['gold'].tobytes()).hexdigest()
    assert actual==control['targetsSHA'] and hashes==control['tableShas']
    assert len(memory)==9822 and len(a['gold'])==29871
    traces=[[] for _ in memory]
    for turn,position,op,*args in a['gold'].tolist():
        traces[turn].append((op,args))
    assert all(t[-1][0]==0 and all(row[0] for row in t[:-1]) for t in traces)
    operations=[]
    targets=Counter()
    for trace in traces:
        ops=[menu['ops'][op] for op,args in trace[:-1]]
        operations.append(ops)
        if len(ops)!=2 or not all(k.startswith('tool.draw-') for k in ops):
            continue
        pointers=[]
        for op,args in trace[:-1]:
            slots=menu['slots'][op]
            if 'target' in slots:
                j=args[slots.index('target')]
                assert j>=0
                pointers.append(j)
        targets['missingTargetSlot' if len(pointers)<2 else 'same' if pointers[0]==pointers[1] else 'different']+=1
    return dict(digest=actual,reference=digest(ref),all=count(operations),
                twoDrawingTargetAddresses=targets,
                interviews=count(operations[:1372]),interruptions=count(operations[1372:1752]),
                rehearsal=count(operations[1752:5787]),rehearsalWithQuestion=count(operations[5787:]))


def board_parts():
    path=ROOT/'tests/lineage/context/boards/sources.json'
    ledger=json.loads(path.read_bytes())
    assert ledger['manifest']['split']=='train'
    first=[]
    def rows():
        for part,meta in sorted(ledger['events'].items()):
            f=ROOT/'runs/boards-v1'/part/'events.jsonl'
            assert digest(f)==meta['sha256']
            for line in f.open('rb'):
                event=json.loads(line)
                if event['accepted']:
                    if part=='part-00':
                        first.append(event['ops'])
                    yield event['ops']
    whole=count(rows())
    assert whole['total']==ledger['manifest']['accepted']==497405 and len(first)==15539
    return dict(reference=digest(path),all=whole,extra=count(first))


if __name__=='__main__':
    value={'split':'train','interleaved':audit_joint(),'verifiedBoards':board_parts()}
    path=ROOT/'tests/lineage/simulation/program-inventory.json'
    if '--check' in sys.argv:
        assert value==json.loads(path.read_bytes())
    else:
        with path.open('x') as f:
            json.dump(value,f,indent=2)
            f.write('\n')
    print('Counts verified',flush=True)
