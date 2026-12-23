"""Read only pinned whole openings. Keep visible development arrays outside mass38."""
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.registry import digest, encode, lineage, read, root, runs, token
from quantity100.patch import boundaries
from order106.program import kind, field

stage='paths100'
schedule='e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'
collection='49a6181ec13b5826d9e36f255c6908ece01d63accff39a4ac0cb06da1495dd6d'
boardArchive='284cf5cc4dc316b06afb4ce2c4eb56f543aa22c818b8e7ad04bf6f2d941a5298'
home=runs/'prefix128'
archive=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'/stage
epochs={
    'paths100':'32f9f36eaaa8ffaf6dcc1888560261f54a22dced18552aa6a6ed3c1babdfd7c7',
    'pairs96':'debc8ec233996e9bf281fabec1898ee6e1a35b2aa449d187ceaa617f1d07c124',
    'blend86':'acdc41676d8abe9d8d7cc6b1192d003e8c325727df5829ad7e1ca92201ab16a9',
    'repair112':'850429283a01207bc0bfbac30364a723a9b910ab122e565f413335e5e8368a1b',
    'order74':'8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048'}
draw='tool.draw-'
node,arrow,find=draw+'node',draw+'arrow',draw+'find'


def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        assert path.read_bytes()==data,path
    else:
        with path.open('xb') as f:
            f.write(data)
    return digest(path)


def folder(tag):
    assert Path(tag).name==tag and tag not in ('','.','..')
    return home/tag


def files(paths):
    return {p.relative_to(root).as_posix():digest(p) for p in paths}


def stage_data():
    directory=lineage/stage
    assert digest(directory/'schedule.json')==schedule
    spec=read(directory/'schedule.json')
    assert digest(directory/'packs.json')==spec['contrast']['selection']
    packs=read(directory/'packs.json')
    assert digest(directory/'collection.json')==packs['collection']==collection
    collected=read(directory/'collection.json')
    assert collected['forced'] and not collected['policyInference']
    dev=set(packs['developmentParents'])
    assert dev==set(collected['developmentParents']) and len(dev)==69
    assert not dev.intersection(packs['families']) and not dev.intersection(packs['excludedParents'])
    assert set(collected['excludedParents'])<=set(packs['excludedParents'])
    return spec,packs,collected


def selected_original():
    directory=lineage/'blank126/b'
    assert digest(directory/'manifest.json')==boardArchive
    ledger=read(directory/'manifest.json')
    path=directory/'default/graph.jsonl.gz'
    assert digest(path)==ledger['files']['default/graph.jsonl.gz']
    names={}
    with gzip.open(path) as stream:
        for key,i,default,source,situation,family,body in map(json.loads,stream):
            if key.startswith('mass38/paths100-whole-'):
                assert default and source=='situation'
                assert (key,i) not in names
                names[key,i]=(situation,family,body)
    assert len(names)==len(set(v[0] for v in names.values()))==732
    return names


def validate(x,split):
    assert x['kind']=='whole' and x['split']==split and x['turn']==0 and not x.get('history')
    assert x['context']['history']==0 and x['context']['turns']==[]
    assert not x['scene']['objects'] and not x['scene']['bars'] and not x['focus']
    assert x['scene']['revision']==0 and x['sourceOrder'] and x['syntax']
    calls=[c['type'] for c in x['calls']]
    assert calls.count(node)>=2 and arrow in calls
    assert set(calls)<={node,arrow,draw+'set'},(x['id'],calls)
    assert len(x['targets'])==len(calls)+1 and x['targets'][-1][1]==0


def training(i):
    spec,packs,_=stage_data()
    expected=selected_original()
    slug=f'paths100-whole-{i}'
    key='mass38/'+slug
    item=spec['sources'][key]
    assert item==packs['sources'][key]
    base=runs/key
    scene=runs/slug/'scene.jsonl'
    assert digest(scene)==item['accepted']
    assert digest(base/'input4.json')==item['metadata']
    assert digest(base/'input4.npz')==item['packed']
    assert digest(base/'input4.jsonl')==item['trace']
    assert digest(base/'overlap.json')==item['overlap']
    assert 'weights' not in item
    excluded=set(packs['developmentParents'])|set(packs['excludedParents'])
    result={}
    with scene.open('rb') as f:
        for j,row in enumerate(map(json.loads,f)):
            assert row['split']=='train' and row['parent'] not in excluded
            if (key,j) not in expected:
                continue
            assert expected[key,j]==(row['situation'],row['parent'],sha256(row['say'].encode()).hexdigest())
            validate(row,'train')
            result[j]=row
    assert j+1==item['rows'] and len(result)==sum(k[0]==key for k in expected)
    return base/'input4',result,dict(key=key,fold='train',schedule=schedule,source=item,
                                    reference=boardArchive,count=len(result))


def development(tag):
    path=folder(tag)/'development'
    report=read(path/'proof.json')
    assert report['fold']=='development' and report['collection']==collection
    assert report['encoding']==development_code()
    for k,v in report['outputs'].items():
        assert digest(path/k)==v
    with gzip.open(path/'scenes.jsonl.gz') as file:
        rows=dict(enumerate(map(json.loads,file)))
    assert len(rows)==report['accepted']
    for row in rows.values():
        validate(row,'development')
    return path/'diagnostic',rows,dict(key='networks115/paths100-whole',fold='development',
                                      proof=digest(path/'proof.json'),count=len(rows),assigned=report['assigned'])


def development_code():
    return files([here/'sources.py',here/'development.py',here/'development.mjs',
                  root/'tools/context/fit.py',root/'tools/context/encode.mjs',root/'models/common/encoder.mjs',
                  root/'wireVMTools/common/inference.mjs',root/'wireVMTools/common/policy-contract.mjs',
                  root/'wireVMTools/common/vm.mjs',root/'wireVMTools/diagram/draw.mjs',
                  here.parent/'arms.mjs',here.parent/'live55/world.mjs'])
