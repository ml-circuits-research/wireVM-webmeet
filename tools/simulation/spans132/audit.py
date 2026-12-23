"""Structural drawing diagnostics on the training curriculum, after alignment."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
import json

import numpy as np

from sources import (archive_hash, catalogue, digest, encode, folder, here, inventory,
                     lineage, menu_hash, methods, pack, read, save, selected, token)
from prepare import partition, version
from measure import draw, node, rename, session
from quantity100.patch import boundaries
from roles103.registry import graded, weights
from progress122.features import decoder

fields=('atoms','sizes','edges','offset','lens','wire','types','gold','mask','dev')
scopes=('paths100','repair112','sketch127')
files=[here/'measure.py',here/'audit.py',here.parent/'progress122/features.py']


def manifests(out):
    entries,coordinates,pins={},{},{}
    for scope in scopes:
        path=out/(scope+'.json')
        data=read(path)
        pin,physical=inventory(scope)
        assert data['code']==methods() and data['selection']==pin and data['version']==version
        assert data['menu']==menu_hash and data['archive']==archive_hash
        assert list(data['packs'])==list(physical) and not entries.keys() & physical.keys()
        entries.update(physical)
        coordinates.update(data['packs'])
        pins[scope]=digest(path)
    return entries,coordinates,pins


def group(key,i,chosen):
    if (key,i) in chosen:
        return 'prefix128'
    for k,label in [('paths100-whole-','wholeOther'),('paths100-pieces-','pieces'),
                    ('contrasts96-','contrasts'),('sketch127-','sketch')]:
        if key.startswith('mass38/'+k):
            return label
    return 'otherNameRows'


def inspect(out,key,entry,coord,chosen):
    path=out/coord['file']
    assert digest(path)==coord['coordinates'] and coord['file']==key+'/positions.jsonl.gz'
    menu,a,proof=pack(key,entry,fields)
    assert all(coord[f]==v for f,v in proof.items())
    c=menu['constants']
    weight=weights(key,entry)
    live,_=graded(a,weight)
    active=a.get('mask',np.ones(len(a['gold']),dtype=bool))>0
    actual=Counter(menu['ops'][op] or 'STOP' for op in a['gold'][active,2])
    labels=a['gold'].tolist()
    assert actual['STOP']==entry['rows']
    stats=Counter()
    stats['rows']=entry['rows']
    stats['zeroWeight']=int((weight==0).sum())
    stats['allNodeLabels']=actual[node]
    stats['allRenameLabels']=actual[rename]
    tables=defaultdict(lambda:defaultdict(Counter))
    if entry['rows']:
        decode=decoder(a['atoms'],a['sizes'],a['edges'],a['offset'],c)
        fixed=a['types'][1:c+1].tolist()
        starts,steps=boundaries(a)
        classes=a['types'].tolist()
        allWire=a['wire'].tolist()
        domain=menu['domain'][menu['ops'].index(node)][0]
        stats['fixedNameChoices']=sum(domain[v] for v in fixed)
        with gzip.open(path) as sidecar:
            for i,(start,raw) in enumerate(zip(starts,sidecar,strict=True)):
                l,r=steps[i:i+2]
                choices=labels[l:r]
                eligible=live[l:r].tolist()
                current=[menu['ops'][x[2]] for x,ok in zip(choices,eligible) if ok and x[2]]
                if not any(op.startswith(draw) for op in current):
                    continue
                stats['drawingRows']+=1
                mode=group(key,i,chosen)
                if mode=='otherNameRows' and node not in current and rename not in current:
                    continue
                stats['measuredRows']+=1
                ids=allWire[start:start+a['lens'][i]]
                rows=list(map(decode,ids))
                levels=fixed+[classes[v] for v in ids]
                order=json.loads(raw)
                assert all(domain[levels[j]] for j,_ in order['spans'])
                if mode=='prefix128':
                    assert order['length'] and current.count(node)>=2 and draw+'arrow' in current
                session(rows,order,c,levels,menu,choices,eligible,tables[mode])
        decode.cache_clear()
    result={g:{name:{k:int(value) for k,value in block.items()} for name,block in table.items()}
            for g,table in tables.items()}
    return dict(counts=stats,groups=result,active=actual,coordinates=coord['coordinates'])


def main():
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('worker',type=int)
    cli.add_argument('n',type=int)
    x=cli.parse_args()
    out=folder(x.tag)
    entries,coordinates,pins=manifests(out)
    chosen=selected()
    receipt=dict(code=methods(files),manifests=pins,worker=x.worker,n=x.n,packs={})
    for k in partition(entries,x.worker,x.n):
        data=inspect(out,k,entries[k],coordinates[k],chosen)
        receipt['packs'][k]=data
        print(k,dict(data['counts']),flush=True)
    assert receipt['code']==methods(files)
    print(save(out/'audit'/f'{x.worker}.json.gz',gzip.compress(encode(receipt)+b'\n',mtime=0)))


if __name__=='__main__':
    main()
