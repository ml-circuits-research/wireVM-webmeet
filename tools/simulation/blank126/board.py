"""Resolve the live board independently of the durable-document canvas marker."""
from argparse import ArgumentParser
from collections import Counter
import gzip
import numpy as np

from typed import digest, encode, field, folder, here, kind, objects, parts, pins, read, recover, runs, save, versions

markers = ('draw.revision','draw.history','draw.view','draw.focus','draw.pending','draw.layout')


def columns(a):
    size = a['sizes']
    start = np.cumsum(size)-size
    symbols = a['wire']
    origins = a['atoms'][np.minimum(start+1,len(a['atoms'])-1),1]
    isState = ((size>1) & (origins==kind('state')))[symbols]
    types = a['atoms'][start,1][symbols]
    starts = np.cumsum(a['lens']) - a['lens']
    assert len(starts) and len(symbols)==sum(a['lens']) and np.all(a['lens']>0)
    def count(mask):
        return np.add.reduceat(mask,starts)
    def slot(name,key,offset):
        role = field(name,key,'atom')
        values = a['atoms'][np.minimum(start+offset,len(a['atoms'])-1),:2]
        visible = isState & (types==kind(name)) & ((size>offset)&(values[:,0]==role))[symbols]
        return count(visible),count(visible & (values[symbols,1]==kind('0')))
    base = [count(isState & (types==k)) for k in objects]
    control = [count(isState & (types==kind(s))) for s in markers]
    slots = [slot('draw.revision','number',3),slot('draw.history','undo',3),slot('draw.history','redo',5)]
    return np.column_stack([*base,*control,*[x for pair in slots for x in pair]])


def classify(row):
    n,e,g,b,revision,history,views,focus,pending,layout,number,zero,undo,noUndo,redo,noRedo=row
    if revision!=1 or history!=1 or views!=n+e+g:
        return 'unknown'
    if n+e+g+b:
        return 'occupied'
    if focus or layout:
        return 'emptyWithState'
    if number!=1 or undo!=1 or redo!=1:
        return 'emptyUnverifiedRevision'
    return 'pristine' if zero and noUndo and noRedo and not pending else 'emptyWithState'


def corrected(tag,n):
    directory=folder(tag)/'board'
    proof=read(directory/'receipt.json')
    assert proof['n']==n and proof['pins']==pins and proof['code']==versions([here/'board.py'])
    assert digest(directory/'rows.json.gz')==proof['rows']
    with gzip.open(directory/'rows.json.gz') as stream:
        import json
        result=json.load(stream)
    assert list(result)==list(proof['packs'])
    return result


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('n',type=int)
    args=ap.parse_args()
    directory=folder(args.tag)/'board'
    entries=parts(args.tag,args.n)
    receipt=dict(n=args.n,pins=pins,code=versions([here/'board.py']),packs={})
    output={}
    for key,proof in entries.items():
        rows=recover(args.tag,proof)
        path=runs/key/'input4.npz'
        assert digest(path)==proof['packed']
        if rows:
            with np.load(path,allow_pickle=False) as z:
                assert not z['dev'].any()
                evidence=columns({k:z[k] for k in ('lens','sizes','atoms','wire')}).tolist()
        else:
            evidence=[]
        states=[]
        for x,y in zip(rows,evidence,strict=True):
            assert x['initial']==y[:4]
            states.append(classify(y))
        output[key]=states
        counts=Counter(states)
        receipt['packs'][key]=dict(typed=proof['data'],packed=proof['packed'],states=dict(counts),
            evidence=[[list(k),v] for k,v in sorted(Counter(tuple(x) for x in evidence).items())])
        print(key,dict(counts),flush=True)
    receipt['rows']=save(directory/'rows.json.gz',gzip.compress(encode(output),mtime=0))
    assert receipt['code']==versions([here/'board.py'])
    print(save(directory/'receipt.json',encode(receipt)+b'\n'))


if __name__=='__main__':
    main()
