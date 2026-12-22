"""Build a training-only pack. Run with the pinned rVSS reader through pworker."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import unicodedata

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from fit import ROOT, pack, read, digest

data = ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
bench = ROOT.parent/'nlu-demo/benchmarks/webmeet/cases/context'


def load(p):
    return list(map(json.loads, p.read_bytes().splitlines()))


def write(p, value):
    with p.open('x') as f:
        json.dump(value, f, indent=2)
        f.write('\n')


def key(s):
    return ' '.join(unicodedata.normalize('NFC', s).split()).lower()


def summarise(counts):
    return dict(unique=len(counts), repeated=sum(n > 1 for n in counts.values()),
                excess=sum(counts.values())-len(counts), maxCopies=max(counts.values()))


def collect(smoke):
    # Only overlap screening reads visible case strings. No case enters the packer.
    a, b = bench/'clutter/requests.jsonl', bench/'references31/pairs.jsonl'
    clutter, pairs = load(a), load(b)
    assert len(clutter) == 300 and len(pairs) == 48
    held = {key(t['say']) for t in clutter}
    for r in pairs:
        held.update(key(s) for s in [r['last'], r.get('detour'), *(t.get('request') for t in r['branches'])] if s)
    rows, excluded, sources = [], [], {}
    counts = defaultdict(Counter)
    for directory in ('', 'subscription/retry', 'subscription/memory'):
        if smoke and directory == 'subscription/memory':
            continue
        accepted = data/directory/'accepted.jsonl'
        verification = data/directory/'verification.jsonl'
        checked = {r['id']: r for r in load(verification) if r['accepted']}
        all_rows = load(accepted)
        assert len(all_rows) == len(checked)
        by_parent = defaultdict(list)
        for r in all_rows:
            if not r['history']:
                continue
            v = checked[r['id']]
            assert v['parent'] == r['parent'] and r['split'] == 'train'
            assert v['matched'] and v['reachable'] and not v['overlap']
            assert len(r['history']) == len(r['calls']) == 1
            by_parent[r['parent']].append(r)
        sources[directory or 'base'] = dict(accepted=digest(accepted), verification=digest(verification),
                                             available=len(by_parent), total=len(all_rows))
        if not directory:
            assert len(by_parent) == 23
        for i, (parent, siblings) in enumerate(by_parent.items()):
            if smoke and i >= 2:
                break
            left, right = siblings
            assert all(left[k] == right[k] for k in ('scene','focus','say','syntax'))
            assert left['after'] != right['after']
            prior = [r['history'][0] for r in siblings]
            assert prior[0]['say'] != prior[1]['say'] and prior[0]['reply'] != prior[1]['reply']
            if any(key(r['say']) in held for r in siblings + prior):
                excluded.append(parent)
                continue
            rows.extend(siblings)
            counts['finalPerParent'][key(left['say'])] += 1
            for r, p in zip(siblings, prior, strict=True):
                counts['previous'][key(p['say'])] += 1
                signature = json.dumps([p['scene'],p['focus'],key(p['say']),p['reply'],key(r['say'])],sort_keys=True)
                counts['trajectory'][sha256(signature.encode()).hexdigest()] += 1
    assert len(rows) == len({r['id'] for r in rows}) > 0
    assert len({r['parent'] for r in rows})*2 == len(rows)
    report = dict(smoke=smoke, sources=sources, held={a.name:digest(a), b.name:digest(b)},
                  excludedParents=excluded, parents=len(rows)//2, branches=len(rows),
                  duplicateCounts={k:summarise(v) for k,v in counts.items()},
                  writers=Counter(r['writer'] for r in rows), bySize=Counter(r['size'] for r in rows),
                  operations=Counter(r['calls'][0]['type'] for r in rows),
                  orderedIds=[r['id'] for r in rows])
    return rows, report


def prepare(output, smoke):
    output.mkdir(parents=True, exist_ok=False)
    rows, report = collect(smoke)
    prefix = output/'input4'
    trace = prefix.with_suffix('.jsonl')
    write(output/'sources.json', report)
    encoder = here/'encode.mjs'
    with subprocess.Popen(['node',encoder,trace], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as child:
        header = read(child)
        arrays = pack(child,header,rows)
        child.stdin.close()
        if child.wait():
            raise RuntimeError('Replay failure')
    audit = load(trace)
    assert len(audit) == len(rows)
    assert len(arrays['lens']) == 2*len(rows) and not arrays['dev'].any()
    assert np.array_equal(arrays['gold'][:,0],np.repeat(np.arange(2*len(rows)),2))
    for i, r in enumerate(audit):
        assert r['id'] == rows[i]['id']
        assert arrays['gold'][4*i:4*i+4,1:].tolist() == r['previous']['targets'] + r['final']['targets']
    npz = prefix.with_suffix('.npz')
    with npz.open('xb') as f:
        np.savez(f, **arrays)
    summary = dict(trace=digest(trace), menu=header['config'], rows=len(rows), data=digest(output/'sources.json'),
                   encoder=digest(encoder), pack=digest(npz), smoke=smoke)
    write(prefix.with_suffix('.json'),summary)
    print({k:v for k,v in summary.items() if k != 'menu'})


if __name__ == '__main__':
    smoke = '--smoke' in sys.argv
    dest = sys.argv[1] if smoke else 'references32'
    assert dest == 'references32' or dest.startswith('references32-smoke-')
    prepare(ROOT/'runs'/dest, smoke)
