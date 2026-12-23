"""Read-only action counts from the actual physical input4 packs. No inference."""
from collections import Counter
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from bindings141.audit import inventory, physical
from bindings141.labels import (FIELDS, NODE, FOUND, STATE, OUTCOME, TURN, decoder, kind,
                                ADD, FIND, ARROW, boundaries)
from roles103.registry import digest, graded, lineage, read, weights


def study(key, data, proof):
    folder, _, menu, pin = physical(key, data, proof)
    with np.load(folder / 'input4.npz', allow_pickle=False) as z:
        a = {k:z[k] for k in FIELDS if k in z}
    active, _ = graded(a, weights(key,data[1]))
    masked = a.get('mask', np.ones(len(active), bool)) == 0
    code = ['STOP', *menu['ops'][1:]]
    dec = decoder(a)
    starts, cuts = boundaries(a)
    choices = a['gold'].tolist()
    constants = menu['constants']
    found, miss = kind('found'), kind('missing')
    rows = Counter()
    for i, start in enumerate(starts):
        lo, hi = cuts[i:i+2]
        acts = choices[lo:hi]
        assert acts[-1][2] == 0
        ops = [code[v[2]] for v in acts]
        rows['rows'] += 1
        if not all(active[lo:hi]) or any(masked[lo:hi]):
            rows['anyInactiveOperation'] += 1
            continue
        syms = list(map(dec, a['wire'][start:start+a['lens'][i]].tolist()))
        prefix = syms[:acts[0][1]]
        assert all(prefix)
        nodes = {j+constants for j,w in enumerate(prefix) if w.type==NODE and w.origin==STATE}
        turns = sum(w.type==TURN for w in prefix)
        labels = ['all', 'empty' if not nodes else 'populated']
        if nodes and turns>1:
            labels.append('populatedHistory')
        if len(nodes)==1 and turns>1:
            labels.append('oneNodeHistory')
        flags = ['rows','first.'+ops[0]]
        names, edges = ops.count(ADD), ops.count(ARROW)
        if names:
            flags.append('creates')
        if edges:
            flags.append('connects')
        if names and edges:
            flags.append('createsAndConnects')
            if ops[:ops.index(ARROW)].count(ADD)==names:
                flags.append('allNewNodesBeforeFirstArrow')
        if FIND in ops:
            flags.append('lookup')
        if names and edges and nodes:
            pairs = []
            for act,op in zip(acts,ops):
                if op!=ARROW:
                    continue
                src,dst = act[3:5]
                if src<constants or dst<constants:
                    continue
                assert syms[src-constants].type==syms[dst-constants].type==NODE
                if (src in nodes)!=(dst in nodes):
                    pairs.append('oldToPublished' if src in nodes else 'publishedToOld')
            if pairs:
                flags.append('mixedArrow')
                flags.extend(sorted(set(pairs)))
                flags.append('mixedFirst.'+ops[0])
        if ops[0]==FIND:
            pub = syms[acts[0][1]+1:acts[1][1]]
            results = [w.fields[FOUND][0] for w in pub if w.type==OUTCOME and FOUND in w.fields]
            if results==[found]:
                flags.extend(['firstFound','afterFound.'+ops[1]])
                if names:
                    flags.append('createsAfterFound')
                if names and edges:
                    flags.append('createsAndConnectsAfterFound')
                    if 'mixedArrow' in flags:
                        flags.append('mixedAfterFound')
            elif results==[miss]:
                flags.append('afterMissing.'+ops[1])
        for label in labels:
            rows.update(label+'.'+flag for flag in flags)
    dec.cache_clear()
    assert rows['rows']==pin['rows']==rows['all.rows']+rows['anyInactiveOperation']
    return dict(pin=pin, counts=rows)


def main():
    index, signed = inventory(True)
    runs = {}
    for i,(key,data) in enumerate(index.items()):
        runs[key] = study(key,data,signed[data[0]])
        if (i+1)%20==0:
            print(i+1,flush=True)
    stacks = {}
    for name in ['blend86','paths100','sketch127']:
        s = read(lineage/name/'schedule.json')
        assert all(index[k][1]==v for k,v in s['sources'].items())
        stacks[name] = list(s['sources'])
    for name in ['paths100-whole','paths100-pieces','sketch127']:
        stacks[name+'Only'] = [k for k in index if Path(k).name.startswith(name+'-')]
    totals = {}
    for name,keys in stacks.items():
        row = Counter()
        for k in keys:
            row.update(runs[k]['counts'])
        totals[name]=row
        print(name, row['rows'], row['oneNodeHistory.mixedArrow'],row['oneNodeHistory.mixedAfterFound'])
    out = dict(script=digest(here/'training.py'), packs=runs, totals=totals)
    with Path(sys.argv[1]).open('x') as f:
        json.dump(out,f,indent=2,sort_keys=True)
        f.write('\n')


if __name__ == '__main__':
    main()
