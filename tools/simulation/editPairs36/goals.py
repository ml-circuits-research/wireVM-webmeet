"""Select minimum-length witnesses for visible changes, without reading visitor language."""
from collections import Counter
from hashlib import sha256
import gzip
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT/'tests/lineage/simulation/editPairs36'
RAW = OUT/'witnesses.json.gz'
TRAIN = ROOT/'runs/editPairs36'


def stable(value):
    return json.dumps(value,sort_keys=True,separators=(',',':'))


def effect(board):
    # Keep node IDs and all their properties. Two coincident arrows in the same
    # direction count once for the visible task. Opposite directions are distinct.
    nodes, edges = [], set()
    for obj in board['objects']:
        if obj['kind'] == 'node':
            nodes.append(obj)
        else:
            assert obj['kind'] == 'edge'
            edges.add(stable({k:v for k,v in obj.items() if k!='id'}))
    return stable([nodes,sorted(edges),board.get('layout'),board.get('bars')])


def write(file,data):
    if '--write' in sys.argv:
        file.parent.mkdir(exist_ok=True,parents=True)
        with file.open('xb') as stream:
            stream.write(data)
    else:
        assert file.read_bytes()==data
    print(file.name,sha256(data).hexdigest())


def jsonl(items):
    return b''.join((json.dumps(item,separators=(',',':'))+'\n').encode() for item in items)


def derive():
    raw = gzip.decompress(RAW.read_bytes())
    d = json.loads(raw)
    assert d['script'] == sha256((HERE/'enumerate.mjs').read_bytes()).hexdigest()
    board,inventory = d['board'],d['inventory']
    assert len(inventory)==18
    records = {tuple(t['indexes']):t for t in d['records']}
    assert len(records)==len(d['records'])==342
    assert list(records)==[(i,) for i in range(18)]+[(i,j) for i in range(18) for j in range(18)]
    origin = effect(board)
    retained, reasons, errors = {}, Counter(), Counter()
    unique = {}
    for ids,t in records.items():
        if 'rejection' in t:
            assert len(ids)==2 and t['rejection']['step']==2
            reasons['rejected'] += 1
            errors[t['rejection']['message']] += 1
            t['outcome']='rejected'
            continue
        goal = effect(t['scene'])
        if goal==origin:
            reason='unchanged'
        elif len(ids)==2 and any(goal==effect(records[(i,)]['scene']) for i in ids):
            reason='oneStepRedundant'
        elif goal in retained:
            reason='sameEffectDifferentOrder'
        else:
            reason='single' if len(ids)==1 else 'pair'
            steps = [inventory[i] for i in ids]
            retained[goal]=dict(id=f'ep36-{len(retained)+1:03}',scene=board,calls=[s['call'] for s in steps],
                                goal=t['scene'],steps=steps,indexes=list(ids))
        if goal!=origin:
            assert goal in retained
            t['representative']=retained[goal]['id']
            unique.setdefault(t['representative'],[]).append(list(ids))
        t['outcome']=reason
        reasons[reason]+=1
    assert reasons['single']==18
    for plan in retained.values():
        indexes = plan['indexes']
        if len(indexes)==2:
            assert all(effect(records[(i,)]['scene'])!=effect(plan['goal']) for i in indexes)
    return d,list(retained.values()),dict(job='gpu-4fce517d1380',sha256=sha256(raw).hexdigest(),
        reasons=reasons,errors=errors,equivalents=unique)


if __name__=='__main__':
    data,plans,stats=derive()
    print(stats['reasons'],stats['errors'])
    projection=jsonl(plans)
    write(OUT/'plans.jsonl',projection)
    write(OUT/'selection.json',(json.dumps(stats,indent=2,sort_keys=True)+'\n').encode())
    if '--publish' in sys.argv:
        dest=TRAIN/'plans.jsonl'
        if not dest.exists():
            TRAIN.mkdir(exist_ok=True,parents=True)
            with dest.open('xb') as stream:
                stream.write(projection)
        assert dest.read_bytes()==projection
