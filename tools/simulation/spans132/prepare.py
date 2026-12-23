"""Build training-only numeric coordinates. No model, reader or labels."""
from argparse import ArgumentParser
from collections import Counter
import gzip
import json
from pathlib import Path
import subprocess

import numpy as np

from sources import (archive_hash, digest, encode, field, folder, here, inventory,
                     kind, menu_hash, methods, order, pack, read, save, seed, token)

version='spans132.order.v1'
columns=('wire','sizes','lens','atoms','terms')
empty=dict(length=0,tokens=[],flags=[],spans=[])


def current_keys(a,c):
    """Read vm.value inputs only before the first choose marker in each row."""
    size=a['sizes']
    pos=np.cumsum(size)-size
    atoms=a['atoms']
    assert len(atoms)==len(a['terms'])==sum(map(int,size))
    origin=atoms[np.minimum(pos+1,len(atoms)-1),1]
    literal=(atoms[pos,1]==kind('vm.value')) & (origin==kind('input'))
    keys={}
    for code in np.flatnonzero(literal):
        j=pos[code]+3
        assert size[code]>=5 and atoms[j,0]==field('vm.value','text','str')
        assert atoms[j+1,0]==seed('rvalue') and atoms[j+1,1]==atoms[j,1]
        keys[int(code)]=(int(atoms[j+1,1]),int(a['terms'][j+1]))
    choices=size==1
    start=0
    for n in a['lens']:
        codes=a['wire'][start:start+n]
        first=int(np.flatnonzero(choices[codes])[0])
        p=pos[codes[first]]
        assert atoms[p].tolist()==[seed('rcontrol'),kind('choose')]
        current=codes[:first]
        yield [[c+j,*keys[int(current[j])]] for j in np.flatnonzero(literal[current]).tolist()]
        start+=n
    assert start==len(a['wire'])


def bridge(proc,bins,items):
    proc.stdin.write(encode(dict(bins=bins,rows=items))+b'\n')
    proc.stdin.flush()
    output=proc.stdout.readline()
    assert output,'SOP coordinate worker failed'
    answer=json.loads(output)
    assert len(answer)==len(items)
    return answer


def batches(proc,bins,orders,keys):
    for start in range(0,len(keys),32):
        rows=[dict(order=o,keys=k) for o,k in zip(orders[start:start+32],keys[start:start+32],strict=True)]
        if not any(r['order'] for r in rows):
            yield from (dict(data=empty,counts={}) for _ in rows)
        else:
            yield from bridge(proc,bins,rows)


def dimensions(data,keys):
    n=data['length']
    assert len(data['tokens'])==len(data['flags'])==n
    assert all(type(t)==int and 0<t<2**32 for t in data['tokens'])
    assert all(type(f)==int and 0<=f<32 for f in data['flags'])
    if not n:
        assert data==empty
        return
    assert data['flags'][0]&8 and data['flags'][-1]&16
    addresses={k[0] for k in keys}
    prev=-1
    for address,ranges in data['spans']:
        assert address in addresses and address>prev and ranges
        assert ranges==sorted(ranges) and all(0<=a<b<=n for a,b in ranges)
        prev=address


def prepare(key,entry,proc,out):
    menu,a,receipt=pack(key,entry,columns)
    orders=order(key,entry,receipt)
    keys=list(current_keys(a,menu['constants'])) if entry['rows'] else []
    assert len(orders)==len(keys)==entry['rows']
    body=bytearray()
    totals=Counter()
    for source,items,answer in zip(orders,keys,batches(proc,menu['bins'],orders,keys),strict=True):
        data,counts=answer['data'],answer['counts']
        dimensions(data,items)
        n=data['length']
        totals['rows']+=1
        totals['addresses']+=len(items)
        if source:
            assert n==len(source)
            assigned=len(data['spans'])
            assert assigned+sum(counts.values())==len(items)
            totals['ordered']+=1
            totals['orderedAddresses']+=len(items)
            totals['aligned']+=assigned
            totals['tokens']+=n
            totals['multipleMentions']+=sum(len(r)>1 for _,r in data['spans'])
            totals['complete' if assigned==len(items) and items else 'partial' if assigned else 'unmapped']+=1
            totals.update(counts)
        else:
            totals['unavailable']+=1
            totals['unavailableAddresses']+=len(items)
            assert data==empty
        body.extend(encode(data)+b'\n')
    assert totals['rows']==receipt['rows']
    receipt['counts']=dict(totals)
    path=out/key/'positions.jsonl.gz'
    receipt['file']=str(path.relative_to(out))
    receipt['coordinates']=save(path,gzip.compress(bytes(body),compresslevel=3,mtime=0))
    return receipt


def partition(sources,worker,n):
    assert 0<=worker<n
    # Put each whole training shard up front to surface any corpus issue early.
    keys=sorted(sources,key=lambda k:0 if k.startswith('mass38/paths100-whole-') else 1)
    return keys[worker::n]


def manifest(scope,worker,n):
    pin,sources=inventory(scope)
    fields=dict(scope=scope,selection=pin,version=version,archive=archive_hash,menu=menu_hash,
                code=methods(),worker=worker,n=n)
    return fields,{k:sources[k] for k in partition(sources,worker,n)}


def collect(tag,scope,n):
    out=folder(tag)
    packs={}
    for worker in range(n):
        path=out/'workers'/scope/f'{worker}.json'
        receipt=read(path)
        fields,selection=manifest(scope,worker,n)
        items=receipt.pop('packs')
        assert receipt==fields and list(items)==list(selection)
        for key,p in items.items():
            assert p['rows']==selection[key]['rows'] and p['trace']==selection[key]['trace']
            assert p['file']==key+'/positions.jsonl.gz' and digest(out/p['file'])==p['coordinates']
            assert key not in packs
            packs[key]=p
    pin,sources=inventory(scope)
    assert packs.keys()==sources.keys()
    ordered={k:packs[k] for k in sources}
    doc=dict(version=version,scope=scope,selection=pin,archive=archive_hash,menu=menu_hash,code=methods(),
             rows=sum(p['rows'] for p in ordered.values()),packs=ordered)
    return save(out/(scope+'.json'),encode(doc)+b'\n'),doc


def main():
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('worker',help='integer worker index, or collect')
    cli.add_argument('n',type=int)
    cli.add_argument('scope',choices=['paths100','repair112','sketch127'])
    x=cli.parse_args()
    out=folder(x.tag)
    if x.worker=='collect':
        pin,doc=collect(x.tag,x.scope,x.n)
        print(x.scope,doc['rows'],len(doc['packs']),pin)
        return
    worker=int(x.worker)
    receipt,selection=manifest(x.scope,worker,x.n)
    packs=receipt['packs']={}
    with subprocess.Popen(['node',here/'align.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        for k,e in selection.items():
            p=packs[k]=prepare(k,e,proc,out)
            print(k,p['counts'],p['coordinates'],flush=True)
        proc.stdin.close()
        assert proc.wait()==0
    assert methods()==receipt['code']
    path=out/'workers'/x.scope/f'{worker}.json'
    print(path,save(path,encode(receipt)+b'\n'))


if __name__=='__main__':
    main()
