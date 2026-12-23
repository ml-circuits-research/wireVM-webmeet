"""Immutable linkage between the training schedule, prefix data and portable model."""
from pathlib import Path
from edges143.prepare import VERSION,base,pins,methods as extractors
from edges143.labels import PROOF
from roles103.registry import digest, read, root, token

here=Path(__file__).resolve().parent
stage='edges143'
objectives={'mentions151':'original','edges143':'pairs','names152':'titles'}
proofs={'original':None,'pairs':PROOF,'titles':'328824e83ae3b1d7bcd53f14a0b3a8479f899f4d1fcefc4682c936976e4ac5a4'}
dims=dict(features=40,neighbors=8,history=16,bins=8192,embedding=12,mention=48,link=24,hidden=64)


def methods():
    files=[here/name for name in ('adapter.py','contract.py','inputs.py','labels.py','check.py',
                                  'layers.py','loss.py','schedule.py','runtime.mjs','titles.py')]
    files.extend([here.parent/'nodes146'/k for k in ('targets.py','labels.py','audit.py','index.py')])
    files.extend([here.parent/k for k in ('spans132/literals.mjs','position133/runtime.mjs','position133/geometry.mjs')])
    return {**extractors(),**{str(p.relative_to(root)):digest(p) for p in files}}


def metadata(doc):
    return dict(version=VERSION,**dims,objective=doc['objective'],registry=token(doc))


def validate(audit,spec):
    doc=read(audit/'packs.json')
    control=audit.parent/base/'schedule.json'
    assert spec['stage']==doc['stage'] and doc['control']==base
    assert doc['objective']==objectives[spec['stage']]
    assert {k:v for k,v in spec.items() if k not in ('stage','control','directions')}=={
        k:v for k,v in read(control).items() if k not in ('stage','control')}
    assert doc['version']==VERSION and doc['methods']==methods()
    assert doc['coordinates']==pins and doc['labels']==proofs[doc['objective']]
    assert doc['schedule']==spec['control']==digest(control)
    assert doc['parent']==spec['parents']['wireVSS'] and doc['tag'].isalnum()
    assert doc['sources']==token(spec['sources']) and list(doc['packs'])==list(spec['sources'])
    assert doc['rows']==spec['rows'] and doc['choices']==sum(p['choices'] for p in doc['packs'].values())
    assert doc['audit']==digest(audit.parent/'edges143/coverage.json')
    assert spec['directions']==dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                                    reference=doc['reference'],epochs=doc['epochs'])
    return doc


def exported(audit,spec,manifest):
    doc=validate(audit,spec)
    sim=manifest['simulation']
    assert sim['directions']==sim['joint']['directions']==metadata(doc)
    assert sim['joint']['source']==doc['parent'] and sim['joint']['schedule']==doc['epochs']
    assert manifest['mode']=='wireVSS' and manifest['roles']==doc['roles']
    t=manifest['tensors']
    count,width=t['op.weight']['shape']
    shapes={'words.weight':[8193,12],'distance.weight':[65,8],'published.weight':[2,8],
            'query.weight':[64,width],'previous.weight':[8,width],'operation.weight':[count,64]}
    for key,dim in dict(input=[48,136],endpoints=[50,48],bias=[1,8],unit=[64,80],pool=[64,144]).items():
        shapes[key+'.weight']=dim
        shapes[key+'.bias']=[dim[0]]
    assert {k[11:]:v['shape'] for k,v in t.items() if k.startswith('directions.')}==shapes
