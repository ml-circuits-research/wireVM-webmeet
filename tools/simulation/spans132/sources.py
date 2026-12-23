"""Pinned training packs and SOP source coordinates. No inputs to a policy."""
from collections import defaultdict
from functools import lru_cache
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.registry import digest, encode, lineage, read, root, runs, subpath, token
from quantity100.training import hashes, identifier
from quantity100.patch import seed
from order106.program import field, kind

archive = lineage/'blank126/b'
archive_hash = '284cf5cc4dc316b06afb4ce2c4eb56f543aa22c818b8e7ad04bf6f2d941a5298'
menu_hash = 'c36d09b037ccdbd3e6c77fad5629ed92257db5710fc0574da32284dc017c4376'
pins = dict(paths100='e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536',
            blend86='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46',
            pairs96='47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc',
            repair112='217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08')
base_files = [here/name for name in ('sources.py','prepare.py','align.mjs','literals.mjs')] + [
    root/'models/common/encoder.mjs', root/'wireVMTools/common/wires.mjs',
    root/'wireVMTools/common/source-order.mjs', here.parent/'roles103/registry.py',
    here.parent/'quantity100/training.py', here.parent/'quantity100/patch.py', here.parent/'order106/program.py']


def methods(extra=()):
    return {str(f.relative_to(root)):digest(f) for f in [*base_files,*extra]}


def folder(tag):
    assert Path(tag).name == tag and tag not in ('','.','..')
    return runs/'spans132'/tag


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        assert path.read_bytes()==data, path
    else:
        with path.open('xb') as f:
            f.write(data)
    return digest(path)


@lru_cache(maxsize=1)
def catalogue():
    manifest=archive/'manifest.json'
    assert digest(manifest)==archive_hash
    ledger=read(manifest)
    docs,union,typed,ordered,files={},{},{},{},{}
    for stage,pin in pins.items():
        path=lineage/stage/'schedule.json'
        assert digest(path)==pin
        doc=docs[stage]=read(path)
        assert doc['stage']==stage and digest(lineage/'product38/menu.json')==doc['menu']
        assert sum(e['rows'] for e in doc['sources'].values())==doc['rows']
        for k,e in doc['sources'].items():
            p=union.setdefault(k,e)
            for f in ('trace','rows','packed','weights','metadata','accepted'):
                assert p.get(f)==e.get(f),(stage,k,f)
    for category,index in [('typed',typed),('words',ordered)]:
        for j in range(4):
            name=f'{category}/{j}.json'
            assert digest(archive/name)==ledger['files'][name]
            data=read(archive/name)
            for k,e in data['packs'].items():
                if k in union:
                    assert k not in index and e['rows']==union[k]['rows']
                    assert ledger['retained'][category+'/'+e['file']]==e['data']
                    index[k]=e
            for k,v in data.get('sources',{}).items():
                assert files.setdefault(k,v)==v
    assert union.keys()==typed.keys()==ordered.keys()
    for key in union:
        assert ordered[key]['typed']==typed[key]['data']
    return docs,union,typed,ordered,files


def selected():
    """Same signed intact training situations as the prefix128 training arm."""
    manifest=archive/'manifest.json'
    assert digest(manifest)==archive_hash
    path=archive/'default/graph.jsonl.gz'
    assert digest(path)==read(manifest)['files']['default/graph.jsonl.gz']
    names={}
    with gzip.open(path) as stream:
        for key,i,default,source,situation,_,_ in map(json.loads,stream):
            if key.startswith('mass38/paths100-whole-'):
                assert default and source=='situation' and (key,i) not in names
                names[key,i]=situation
    assert len(names)==len(set(names.values()))==732
    return names


def inventory(scope):
    docs,union,*_=catalogue()
    parent=docs['paths100']['sources']
    if scope=='paths100':
        return pins[scope],parent
    if scope=='repair112':
        return pins[scope],{k:e for k,e in union.items() if k not in parent}
    assert scope=='sketch127',scope
    sketch=lineage/scope
    packs,collection=read(sketch/'packs.json'),read(sketch/'collection.json')
    assert packs['stage']==scope and packs['control']==collection['control']==pins['paths100']
    assert packs['collection']==digest(sketch/'collection.json')
    assert collection['forced'] and not collection['policyInference'] and collection['probe'] is None
    assert not set(packs['families']).intersection(packs['excludedParents']+packs['developmentParents'])
    assert set(packs['sources'])=={f'mass38/sketch127-{j}' for j in range(5)}
    assert not set(packs['sources']).intersection(union)
    return digest(sketch/'packs.json'),packs['sources']


def order(key,entry,proof):
    """Fetch only the frozen training line numbers. Never restore visitor text."""
    n=entry['rows']
    rows=[None]*n
    docs,_,_,indices,files=catalogue()
    if key.startswith('mass38/sketch127-'):
        path=runs/Path(key).name/'scene.jsonl'
        assert digest(path)==proof['accepted']==entry['accepted']
        lock=read(runs/key/'overlap.json')
        assert digest(runs/key/'overlap.json')==entry['overlap'] and lock['accepted']==entry['accepted']
        excluded=set(lock['excludeParents'])
        with path.open('rb') as f,(runs/key/'input4.jsonl').open('rb') as trace:
            for i,(source,line) in enumerate(zip(f,trace,strict=True)):
                data,item=json.loads(source),json.loads(line)
                assert data['split']==data['fold']=='train' and data['parent'] not in excluded
                assert data['id']==item['id'] and identifier(item) in hashes(data['syntax'])
                rows[i]=data['sourceOrder']
        assert all(rows)
        return rows
    entry=indices[key]
    index=runs/'blank126/b/words'/entry['file']
    assert digest(index)==entry['data']
    proof['join']=entry['data']
    wanted=defaultdict(dict)
    # The archive provides an existing syntax-hash join and a missing-order
    # marker. Its lexical counts and label categories are never used.
    with gzip.open(index) as f,(runs/key/'input4.jsonl').open('rb') as trace:
        for i,(raw,record) in enumerate(zip(f,trace,strict=True)):
            link=json.loads(raw)
            assert link['i']==i and link['syntax']==identifier(json.loads(record))
            if link['ordered']=='unknown':
                continue
            name,j=link['source']
            assert name.startswith('wireVM-webmeet/runs/') and name.endswith('/scene.jsonl')
            assert j not in wanted[name]
            wanted[name][j]=i,link['syntax']
    assert sum(map(len,wanted.values()))==n-entry['ordered'].get('unknown',0)
    proof['orders']={}
    for name,mapping in wanted.items():
        path=subpath(root.parent,name)
        assert digest(path)==files[name]
        proof['orders'][name]=files[name]
        with path.open('rb') as stream:
            for j,raw in enumerate(stream):
                if j not in mapping:
                    continue
                i,syntax=mapping[j]
                data=json.loads(raw)
                assert data['split']=='train' and syntax in hashes(data['syntax'])
                assert rows[i] is None and data['sourceOrder']
                rows[i]=data['sourceOrder']
    assert sum(bool(r) for r in rows)==sum(map(len,wanted.values()))
    return rows


def pack(key,entry,fields):
    path=subpath(runs,key)
    proof=dict(rows=entry['rows'],header=digest(path/'input4.json'),trace=digest(path/'input4.jsonl'),
               packed=digest(path/'input4.npz'))
    header=read(path/'input4.json')
    assert header['trace']==entry['trace']==proof['trace'] and header['rows']==entry['rows']
    if key in catalogue()[2]:
        original=catalogue()[2][key]
        assert all(original[k]==v for k,v in proof.items())
    for a,b in (('metadata','header'),('packed','packed')):
        if a in entry:
            assert entry[a]==proof[b]
    if 'accepted' in entry:
        assert entry['accepted']==header['accepted']
        proof['accepted']=entry['accepted']
    menu=header['menu']
    assert sha256(json.dumps(menu,sort_keys=True).encode()).hexdigest()==menu_hash
    with np.load(path/'input4.npz',allow_pickle=False) as data:
        assert len(data['dev'])==entry['rows'] and not data['dev'].any()
        arrays={k:data[k] for k in fields if k in data}
    return menu,arrays,proof
