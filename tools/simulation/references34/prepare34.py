"""Replay matched additional history controls using the unchanged fit31 input4 encoder."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'references32'))
import prepare as original
from prepare import load, write, digest, pack, read, bench, data, key, summarise, ROOT

campaign = data/'subscription/control'
out = ROOT/'runs/references34'
ledger = ROOT/'tests/lineage/simulation/references34'


def controls():
    base, prior = original.collect(False)
    assert json.loads(json.dumps(prior)) == json.loads((ledger.parent/'references32/sources.json').read_bytes())
    index = {(x['parent'],x['history'][0]['calls'][0]['args']['target']):i for i,x in enumerate(base)}
    assert len(index) == len(base)
    accepted = load(campaign/'accepted.jsonl')
    verifies = load(campaign/'verification.jsonl')
    checked = {x['id']:x for x in verifies if x['accepted']}
    assert set(checked) == {x['id'] for x in accepted} and len(accepted) == len(checked)
    held = {key(r['say']) for r in load(bench/'clutter/requests.jsonl')}
    for r in load(bench/'references31/pairs.jsonl'):
        held.update(key(v) for v in [r['last'],r.get('detour'),*(b.get('request') for b in r['branches'])] if v)
    parents = defaultdict(list)
    for t in accepted:
        flag = checked[t['id']]
        assert flag['matched'] and flag['reachable'] and not flag['overlap']
        assert flag['manner'] == flag['how'] == 'name'
        assert t['split'] == 'train' and t['parent'].startswith('control-')
        assert len(t['history']) == len(t['calls']) == 1
        parents[t['parent']].append(t)
    combined = list(base)
    repeated = list(range(len(base)))
    excluded, previous = [],set()
    phrasing = Counter()
    substitutions = []
    for parent, branches in parents.items():
        a,b = branches
        assert all(a[k] == b[k] for k in ('scene','focus','say','syntax','calls','after'))
        inspected = {r['history'][0]['calls'][0]['args']['target'] for r in branches}
        assert len(inspected) == 2 and a['calls'][0]['args']['target'] not in inspected
        if any(key(v) in held for t in branches for v in [t['say'],t['history'][0]['say']]):
            excluded.append(parent)
            continue
        phrasing[key(a['say'])] += 1
        for r in branches:
            previous_id = r['parent'].removeprefix('control-')
            prev_target = r['history'][0]['calls'][0]['args']['target']
            i = index[previous_id,prev_target]
            original_row = base[i]
            assert i not in previous
            previous.add(i)
            assert all(r[k] == original_row[k] for k in ('scene','focus','history','size'))
            old, new = original_row['calls'][0], r['calls'][0]
            assert old['type'] == new['type'] and set(old['args']) == set(new['args'])
            assert old['args']['target'] == prev_target != new['args']['target']
            assert original_row['after'] != r['after']
            substitutions.append(dict(memory=original_row['id'],control=r['id'],original=i,extra=len(combined)))
            repeated.append(i)
            combined.append(r)
    assert len(previous) == 2*(len(parents)-len(excluded)) > 0
    manifest = dict(base=digest(ledger.parent/'references32/sources.json'),original=len(base),
                    source=digest(campaign/'accepted.jsonl'),verification=digest(campaign/'verification.jsonl'),
                    verifiedParents=len(parents),excluded=excluded,added=len(previous),total=len(combined),
                    messages=summarise(phrasing),substitutions=substitutions,
                    statuses=Counter(v['status'] for v in verifies),
                    extraOperations=Counter(t['calls'][0]['type'] for t in combined[len(base):]),
                    extraSizes=Counter(t['size'] for t in combined[len(base):]))
    return combined,repeated,manifest


def turns(rows):
    for r in rows:
        before = {k:r[k] for k in ('split','parent','writer')}
        yield dict(before,**r['history'][0],history=[],id=r['id']+'/inspect')
        yield r


def pack_rows(directory, combined, repetition, source, smoke):
    directory.mkdir(parents=True,exist_ok=False)
    manifest = {**source,'smoke':smoke,'rowIds':[t['id'] for t in combined],'repeat':repetition}
    write(directory/'sources.json',manifest)
    script = here.parent/'fit31/encode.mjs'
    trace = directory/'input4.jsonl'
    rows = list(turns(combined))
    with subprocess.Popen(['node',script,'input4',trace],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as child:
        cfg = read(child)
        arrays = pack(child,cfg,rows)
        child.stdin.close()
        if child.wait():
            raise RuntimeError('Training replay failed')
    observed = load(trace)
    assert len(observed) == len(rows) == len(arrays['lens'])
    assert np.array_equal(arrays['gold'][:,0],np.repeat(np.arange(len(rows)),2))
    starts = np.cumsum(arrays['lens'])-arrays['lens']
    def wire(j):
        return arrays['wire'][starts[j]:starts[j]+arrays['lens'][j]]
    for j,r in enumerate(observed):
        assert r['id'] == rows[j]['id'] and r['turns'] == j%2
        assert r['context']['turns'] == (['user','assistant'] if j%2 else [])
        action,stop = arrays['gold'][2*j:2*j+2]
        assert stop[2] == 0 and action[2] == r['operation']
        assert r['prefix'] == 0
        other = 2*repetition[j//2]+j%2
        comparison = arrays['gold'][2*other]
        assert action[2] == comparison[2]
        assert np.array_equal(action[3:]>=0,comparison[3:]>=0)
        if j%2 == 0:
            assert np.array_equal(wire(j),wire(other))
            assert np.array_equal(action[1:],comparison[1:])
        elif other != j:
            slot = cfg['config']['slots'][action[2]].index('target')
            assert action[3+slot] != comparison[3+slot]
    if not smoke:
        # The original data, in order, must still encode identically.
        with np.load(ROOT/'runs/references32/input4.npz',allow_pickle=False) as old:
            for field in ('lens','gold','wire','types','terms','vectors','edges'):
                assert np.array_equal(old[field],arrays[field][:len(old[field])]), field
    filename = directory/'input4.npz'
    with filename.open('xb') as f:
        np.savez(f,**arrays)
    report = dict(trace=digest(trace),menu=cfg['config'],rows=len(combined),data=digest(directory/'sources.json'),
                  encoder=digest(script),pack=digest(filename),smoke=smoke)
    write(directory/'input4.json',report)
    print({k:v for k,v in report.items() if k!='menu'},flush=True)


if __name__ == '__main__':
    if len(sys.argv)>1:
        assert sys.argv[1].startswith('references34-smoke-')
        fixture = [x for x in original.collect(False)[0] if x['parent'].startswith('b32-memory')][:8]
        pack_rows(out.parent/sys.argv[1],fixture,list(range(len(fixture))),{},True)
    else:
        pack_rows(out,*controls(),False)
