"""Validate coverage and record feature cost before any optimization."""
from argparse import ArgumentParser
from pathlib import Path
import sys
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143 import prepare,labels
from roles103.registry import read,digest,runs,dump


def verify(key,tag,meta,target):
    folder=prepare.dest/tag/key
    p=read(folder/'proof.json')
    packed=runs/key/'input4.npz'
    assert p['methods']==prepare.methods()
    assert p['coordinates']==meta['coordinates']==target['coordinates']
    assert p['packed']==meta['packed']==target['packed']==digest(packed)
    assert p['rows']==meta['rows']==target['rows']
    assert p['choices']==target['decisions'] and p['cache']==digest(folder/'arrays.npz')
    with np.load(packed,allow_pickle=False) as z:
        assert not z['dev'].any()
        gold=z['gold']
    with np.load(folder/'arrays.npz',allow_pickle=False) as z:
        a={k:z[k] for k in ('addr','addr_ptr','occ_ptr','dynamic_ptr','step_ptr')}
    lab=labels.load(key,target,a,gold)
    a_count=np.diff(a['addr_ptr'])
    m_count=np.diff(a['occ_ptr'])
    c_count=np.diff(a['step_ptr'])
    cells=np.diff(lab['ptr'])
    first=lab['steps'][:-1]
    valid=(np.diff(a['dynamic_ptr'])>0)&lab['active']
    complete=lab['safe']&valid
    partial=(~lab['safe'])&valid&(cells>0)
    assert (m_count>=a_count).all() and (c_count>0).all()
    assert not np.any((cells>0)&(np.diff(a['dynamic_ptr'])==0))
    return {k:int(v) for k,v in dict(rows=len(first),choices=len(gold),cpuBytes=p['cpuBytes'],
        maxAddresses=a_count.max(initial=0),maxOccurrences=m_count.max(initial=0),
        maxChoicePairs=(a_count**2*c_count).max(initial=0),staticPairs=(m_count**2).sum(),
        dynamicPairs=(a_count**2*c_count).sum(),firstPairs=cells[first].sum(),
        labeledPairs=cells.sum(),complete=complete.sum(),partial=partial.sum(),
        completeWithPairs=(complete&(cells>0)).sum(),firstComplete=complete[first].sum(),
        firstPartial=partial[first].sum(),firstWithoutInput=(a_count==0).sum()).items()}


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('output',type=Path)
    args=cli.parse_args()
    assert args.tag.isalnum()
    inp=prepare.index()
    target=labels.index()
    assert set(inp)==set(target)
    rows={}
    for key,meta in inp.items():
        rows[key]=verify(key,args.tag,meta,target[key])
        print(key,rows[key]['firstPairs'],rows[key]['maxAddresses'],flush=True)
    summary={k:(max if k.startswith('max') else sum)(p[k] for p in rows.values())
             for k in next(iter(rows.values()))}
    doc=dict(features=prepare.methods(),code={p:digest(here/p) for p in ('check.py','labels.py')},
             tag=args.tag,proof=labels.PROOF,packs=rows,totals=summary)
    dump(args.output,doc)
    print(summary)
