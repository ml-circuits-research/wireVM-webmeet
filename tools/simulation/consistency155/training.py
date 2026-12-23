"""Count actual training publications, legal addresses and next targets in signed input4 packs."""
import argparse
from pathlib import Path
import json
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from bindings141.audit import inventory, physical
from bindings141.labels import (FIELDS, NODE, OUTCOME, RESULT, CHANGED, FOUND, STATE, EVENT,
                                VALUE, NAME, TEXT, decoder, ref, field, kind, boundaries)
from roles103.registry import digest, dump, graded, lineage, read, weights, root
from prefix import ADD, FIND, ARROW, LOOKUP, observe, table, aggregate

REJECT = kind('host.rejection')
STATUS = {kind(t):t for t in (*LOOKUP,'changed','answer','question','unchanged','failed','skipped','incomplete')}
TARGETS = (FIND, ADD, ARROW)
SCHEDULES = ('blend86', 'paths100', 'sketch127')


def episode(counts, menu, code, syms, classes, acts, flags, marks):
    c = menu['constants']
    initial = acts[0][1]
    assert acts[-1][2] == 0 and acts[-1][1]+1 == len(syms)
    assert all(s[2] > 0 for s in acts[:-1])
    assert all(syms[x[1]] is None for x in acts)
    initial_zero = not any(w.type == NODE for w in syms[:initial])
    grade = [code[a[2]] if f and m else 'MASKED' for a,f,m in zip(acts,flags,marks,strict=True)]
    rows = []
    for i, (a,b) in enumerate(zip(acts,acts[1:])):
        pos, op = a[1], a[2]
        name = code[op]
        args = dict(zip(menu['slots'][op], a[3:]))
        start, end = pos+1, b[1]
        publ = syms[start:end]
        assert all(w.origin == EVENT for w in publ)
        bad = any(w.type == REJECT for w in publ)
        status, obj = 'noPublication', None
        nodes = [c+j for j in range(start,end) if syms[j].type == NODE]
        if bad:
            status = 'rejected'
        elif name in TARGETS:
            assert publ and publ[0].type == kind(name)
            for j,(slot, pointer) in enumerate(args.items()):
                legal = 0 <= pointer < c+pos and menu['domain'][op][j][classes[pointer]]
                linked = ref(publ[0], name, slot) == pointer
                counts['operand.'+name+'.'+slot]['causalLinked' if legal and linked else 'mismatch'] += 1
                if not legal:
                    counts['unreachable'][name+'.'+slot] += 1
                    continue
                if name == ARROW:
                    key = 'public'
                    if pointer >= c:
                        w = syms[pointer-c]
                        key = 'wrongType' if not w or w.type != NODE else 'initial' if w.origin == STATE else 'published'
                    counts['arrowAddressOrigin'][key] += 1
            typ, role = (OUTCOME, FOUND) if name == FIND else (RESULT, CHANGED)
            outcomes = [w for w in publ if w.type == typ]
            if len(outcomes)==1:
                w = outcomes[0]
                status = STATUS.get(w.fields.get(role, (None,))[0], 'unknownStatus')
                obj = ref(w, 'draw.outcome' if name == FIND else 'draw.result', 'object')
                assert ref(w, 'draw.outcome' if name == FIND else 'draw.result', 'by') == c+start
            if name == ADD:
                k = args['name']
                if k < c or k >= c+pos or syms[k-c] is None or syms[k-c].type != VALUE:
                    norm = 'noDynamicName'
                elif len(nodes) != 1 or obj != nodes[0]:
                    norm = 'noUniquePublication'
                else:
                    norm = ('nameEqual' if syms[nodes[0]-c].fields[NAME] == syms[k-c].fields[TEXT]
                            else 'nameDifferent')
                counts['nodePublication'][norm] += 1
        rows.append(dict(op=name, grade=grade[i], args=args, status=status,
                         object=obj, rejected=bad, nodes=nodes))
    observe(counts, rows, grade[-1], initial_zero=initial_zero)


def run_pack(key, data, signed):
    folder, _, menu, pin = physical(key, data, signed)
    assert not menu.get('currentSlots')
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a = {k:z[k] for k in FIELDS if k in z}
    mass = weights(key,data[1])
    active,_ = graded(a,mass)
    masks = (a.get('mask', np.ones(len(active),dtype=bool))>0).tolist()
    c = menu['constants']
    ops = ['STOP', *menu['ops'][1:]]
    decode = decoder(a)
    starts, steps = boundaries(a)
    choices = a['gold'].tolist()
    flags = active.tolist()
    counts = table()
    assert len(starts)==pin['rows']
    counts['mask'].update(positions=len(active), active=int(active.sum()), maskedOperation=masks.count(False),
                          zeroMass=int(np.sum(mass==0)))
    constants = a['types'][1:c+1].tolist()
    for i,start in enumerate(starts):
        ix = a['wire'][start:start+a['lens'][i]]
        symbols = list(map(decode, ix.tolist()))
        lo,hi = steps[i:i+2]
        episode(counts, menu, ops, symbols, constants+a['types'][ix].tolist(),
                choices[lo:hi], flags[lo:hi], masks[lo:hi])
    decode.cache_clear()
    assert counts['base']['parts']==pin['rows']
    assert counts['base']['calls']+pin['rows']==len(active)
    return dict(pin=pin, counts=counts)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    index,signed = inventory(True)
    schedules, evidence = {}, {}
    for mode in SCHEDULES:
        path = lineage/mode/'schedule.json'
        d = read(path)
        assert d['stage']==mode and all(index[k][1] == rec for k,rec in d['sources'].items())
        schedules[mode] = dict(hash=digest(path), rows=d['rows'], keys=list(d['sources']))
    assert list(index)==schedules['sketch127']['keys']
    sources = [here/'prefix.py', here/'training.py']
    sources.extend(here.parent/p for p in ('bindings141/audit.py','bindings141/labels.py',
                    'roles103/registry.py','quantity100/patch.py','order106/program.py'))
    checks = {str(p.relative_to(root)):digest(p) for p in sources}
    for i,(key,data) in enumerate(index.items()):
        evidence[key] = run_pack(key,data,signed[data[0]])
        if (i+1)%20==0:
            print(i+1,'of',len(index),flush=True)
    summaries = {}
    for mode,s in schedules.items():
        t = aggregate(evidence[k]['counts'] for k in s['keys'])
        assert t['base']['parts']==s['rows']
        summaries[mode] = t
    for group in ('paths100-whole','paths100-pieces','sketch127'):
        summaries[group+'Only'] = aggregate(v['counts'] for k,v in evidence.items()
                                              if Path(k).name.startswith(group+'-'))
    doc = dict(version='consistency155.training.v1', code=checks, signed=signed, schedules=schedules,
               packs=evidence, summaries=summaries)
    print('sha256',dump(args.output,doc))
    for mode,t in summaries.items():
        print(mode,json.dumps({k:t.get(k,{}) for k in ('base','lookups','unresolved','rejected','unreachable',
                                                  'nodePublication','arrowAddressOrigin')}))


if __name__ == '__main__':
    main()
