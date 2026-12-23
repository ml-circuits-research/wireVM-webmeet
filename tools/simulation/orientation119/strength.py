"""Check the original auxiliary strict counter against actual skipped string slots.

This independent receipt never changes the order audit, plans, labels or packs.
"""
from argparse import ArgumentParser
from collections import Counter
import gzip
import json
from pathlib import Path

import numpy as np

from audit import catalogue, destination, digest, encode, field, kind, read, runs, save
from quantity100.patch import boundaries

signed='f86463234aead7e454f953d4af984fb90ab83402f925df45b976f8d09db5efba'


def strength(folder,report,key):
    source=report['sources'][key]
    proof=folder/source['file']
    assert digest(proof)==source['digest']
    data=read(proof)
    assert data['source']==key and data['trainingOnly']
    trace=proof.with_suffix('.jsonl.gz')
    assert data['trace']==digest(trace)
    with gzip.open(trace) as stream:
        rows=[r for r in map(json.loads,stream) if r['order'] in ('from','to')]
    stats=Counter(ordered=len(rows))
    if not rows:
        return stats,[]
    file=runs/key/'input4.npz'
    assert data['receipt']['packed']==digest(file)
    with np.load(file,allow_pickle=False) as z:
        assert not z['dev'].any()
        a={k:z[k] for k in ('wire','lens','gold','sizes','atoms')}
    starts,steps=boundaries(a)
    offsets=np.cumsum(a['sizes'])-a['sizes']
    kinds=a['atoms'][offsets,1]
    skipped=field('draw.outcome','skipped','str')
    guessed=field('draw.outcome','guessed','atom')
    before=field('draw.outcome','skipped','atom')
    corrections=[]
    for r in rows:
        i=r['row']
        start=starts[i]
        action=a['gold'][steps[i]:steps[i+1]]
        flags=set()
        for j in (r['first'],r['first']+1):
            wires=a['wire'][start+action[j,1]+1:start+action[j+1,1]]
            ids=wires[kinds[wires]==kind('draw.outcome')]
            assert len(ids)==1
            s=ids[0]
            codes=a['atoms'][offsets[s]+3:offsets[s]+a['sizes'][s]:2,0]
            for key_,role in (('guessed',guessed),('skippedString',skipped),('skippedAtom',before)):
                if role in codes:
                    flags.add(key_)
        assert r['strict']==(not flags.intersection(('guessed','skippedAtom')))
        stats.update(flags)
        stats['verifiedStrict/'+r['order']]+=int(not flags)
        stats['originalStrict/'+r['order']]+=int(r['strict'])
        if r['strict'] and flags:
            corrections.append(dict(source=key,row=i,step=r['step'],id=r['id'],order=r['order']))
    stats['overstated']=len(corrections)
    return stats,corrections


def check(tag):
    folder=destination(tag)
    assert digest(folder/'report.json')==signed
    report=read(folder/'report.json')
    groups,packs=catalogue()
    by_key={}
    corrections=[]
    for name in packs:
        by_key[name],affected=strength(folder,report,name)
        corrections.extend(affected)
    stages={}
    for stage, (keys,_) in groups.items():
        result=stages[stage]=Counter()
        for key in keys:
            result.update(by_key[key])
        for role in ('from','to'):
            assert result['originalStrict/'+role]==report['results'][stage]['counts']['strict/'+role]
        print(stage,dict(result),flush=True)
    doc=dict(audit=signed,method=digest(Path(__file__)),trainingOnly=True,stages=stages,
             sources=by_key,corrections=corrections)
    print(save(folder/'strength.json',encode(doc)+b'\n'))


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    check(cli.parse_args().tag)
