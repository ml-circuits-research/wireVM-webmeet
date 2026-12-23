"""Freeze a progress122 continuation against the complete paths100 schedule."""
from pathlib import Path

from progress122.features import HIDDEN, VERSION
from roles103.registry import digest, read, root, runs, token

here = Path(__file__).resolve().parent
stage = 'progress122'
base = 'paths100'


def methods():
    return {str(path.relative_to(root)):digest(path)
            for path in (here/f for f in ('schedule.py','contract.py','adapter.py','features.py','runtime.mjs'))}


def cache(key):
    return runs/stage/'columns'/key/'progress.npz'


def metadata(doc):
    width = (len(doc['features'])+7)//8*8
    assert 0 < width <= 2048 and doc['features']==sorted(set(doc['features']))
    return dict(version=VERSION,features=doc['features'],width=width,hidden=HIDDEN,registry=token(doc))


def validate(audit,spec):
    doc = read(audit/'packs.json')
    control = audit.parent/base/'schedule.json'
    assert spec['stage']==stage and doc['control']==base
    assert {k:v for k,v in spec.items() if k not in ('stage','control','progress')}=={
        k:v for k,v in read(control).items() if k not in ('stage','control')}
    assert doc['version']==VERSION and doc['methods']==methods()
    assert doc['schedule']==spec['control']==digest(control)
    assert doc['parent']==spec['parents']['wireVSS']
    assert doc['sources']==token(spec['sources']) and list(doc['packs'])==list(spec['sources'])
    assert doc['rows']==spec['rows'] and doc['choices']==sum(p['choices'] for p in doc['packs'].values())
    assert spec['progress']==dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                                  reference=doc['reference'],epochs=doc['epochs'])
    metadata(doc)
    return doc


def exported(audit,spec,manifest):
    doc = validate(audit,spec)
    sim = manifest['simulation']
    assert sim['progress']==sim['joint']['progress']==metadata(doc)
    assert sim['joint']['source']==doc['parent'] and sim['joint']['schedule']==doc['epochs']
    assert manifest['mode']=='wireVSS' and manifest['roles']==doc['roles']
    t = manifest['tensors']
    n = t['op.weight']['shape'][0]
    assert t['progress.0.weight']['shape']==[HIDDEN,sim['progress']['width']]
    assert t['progress.0.bias']['shape']==[HIDDEN]
    assert t['progress.2.weight']['shape']==[n,HIDDEN]
    assert t['progress.2.bias']['shape']==[n]
