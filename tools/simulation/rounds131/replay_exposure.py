"""Index physical pre-decision inputs of the inherited schedule. CPU only."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from clauses99.collect import checked, digest, document, logs, read, runs, sha
from clauses99.pack import menu_from_control

area = runs/'rounds131/exposure'
menu_control = 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'


def fingerprints(path):
    """The JS fingerprint hashes linked feature triples and directed edges in source order."""
    with np.load(path/'input4.npz', allow_pickle=False) as z:
        assert not z['dev'].any()
        wire, lens, memory, gold = (z[k] for k in ('wire','lens','memory','gold'))
        if not len(lens):
            assert not len(wire) and not len(gold) and not len(memory)
            return
        types, sizes, offsets, edges = (z[k] for k in ('types','sizes','offset','edges'))
        atoms, terms = z['atoms'], z['terms']
    assert len(types)==len(sizes)==len(offsets)-1
    assert len(atoms)==len(terms)==int(sizes.sum())
    assert len(lens)==len(memory) and int(lens.sum())==len(wire)
    assert offsets[0]==0 and offsets[-1]==len(edges)
    assert edges.size==0 or (edges.min()>=0 and edges.max()<2**32)
    assert wire.min()>=0 and wire.max()<len(types)
    offset = np.r_[0,sizes.cumsum()]
    positions = np.r_[0,lens.cumsum()]
    first = np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1]
    assert np.array_equal(gold[first,0],np.arange(len(lens)))
    lengths = gold[first,1]
    assert ((memory>=0)&(lengths>=memory)&(lengths<lens)).all()
    # The repeated wire IDs in a pack are local. Hash content once per
    # symbol and gather in physical order, independent of table numbering.
    triples = np.column_stack((atoms,terms)).astype('<u4',copy=False)
    links = edges.astype('<u4',copy=False)
    hashes = np.empty(len(types),dtype='V32')
    for i in np.flatnonzero(np.bincount(wire)):
        a,b = offsets[i:i+2]
        h = sha256(struct.pack('<III',types[i],sizes[i],b-a))
        h.update(triples[offset[i]:offset[i+1]].tobytes())
        h.update(links[a:b].tobytes())
        hashes[i] = h.digest()
    for start,world,n in zip(positions[:-1],memory,lengths,strict=True):
        h = sha256(struct.pack('<II',world,n))
        h.update(hashes[wire[start:start+n]].tobytes())
        yield dict(world=int(world),length=int(n),sha256=h.hexdigest())


def index(key,spec,menu,create=False):
    location = runs/key
    meta,trace,payload = (location/('input4.'+ext) for ext in ('json','jsonl','npz'))
    data = read(meta)
    assert data['menu']==menu and data['input']=='input4'
    assert data['rows']==spec['rows'] and data['trace']==spec['trace']==digest(trace)
    before = dict(key=key,rows=data['rows'],trace=data['trace'],packed=digest(payload),metadata=digest(meta),
                  implementation=digest(Path(__file__)))
    for k in ['packed','metadata']:
        if k in spec:
            assert before[k]==spec[k]
    stem = area/sha(key.encode())
    values,header = stem.with_suffix('.sha256'),stem.with_suffix('.json')
    if create and not header.exists():
        body = b''.join(bytes.fromhex(e['sha256']) for e in fingerprints(location))
        assert len(body)==32*data['rows']
        token = checked(values,body)
        checked(header,document(dict(before,identity=token)))
    saved = read(header)
    body = values.read_bytes()
    assert saved==dict(before,identity=sha(body))
    assert len(body)==32*data['rows']
    return digest(header),body


def origins(base):
    """Yield a verified source and physical input per original trace row."""
    menu = menu_from_control()
    for key,spec in base['sources'].items():
        token,body = index(key,spec,menu)
        with (runs/key/'input4.jsonl').open('rb') as f:
            for i,line in zip(range(spec['rows']),f,strict=True):
                yield key,token,i,json.loads(line),body[32*i:32*(i+1)].hex()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('control',choices=['paths100','sketch127'])
    cli.add_argument('first',type=int,nargs='?',default=0)
    cli.add_argument('stride',type=int,nargs='?',default=1)
    cli.add_argument('--stop',type=int)
    a = cli.parse_args()
    parent = logs/'paths100/schedule.json'
    assert digest(parent)==menu_control
    base = read(logs/a.control/'schedule.json')
    if a.control=='sketch127':
        assert base['control']==menu_control
        assert all(base['sources'][k]==v for k,v in read(parent)['sources'].items())
    keys = list(base['sources'])
    stop = len(keys) if a.stop is None else a.stop
    assert 0<=a.first<stop<=len(keys) and a.stride>0
    menu = menu_from_control()
    total = 0
    for k in keys[a.first:stop:a.stride]:
        token,body = index(k,base['sources'][k],menu,True)
        total+=len(body)//32
        print(k,len(body)//32,token,flush=True)
    print('Verified prefixes',total,flush=True)


if __name__=='__main__':
    main()
