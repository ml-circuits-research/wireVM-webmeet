"""Archive checks shared by the matched continuation and export."""
from pathlib import Path

from outcomes118.features import VERSION
from roles103.registry import digest, read, root, token

controls = {'outcomes118':'pairs96', 'paths118':'paths100'}
here = Path(__file__).resolve().parent


def methods():
    return {str(path.relative_to(root)):digest(path)
            for path in (here/f for f in ('schedule.py','contract.py','adapter.py','features.py','runtime.mjs'))}


def metadata(doc):
    return dict(version=VERSION,features=doc['features'],registry=token(doc))


def validate(audit,spec):
    doc = read(audit/'packs.json')
    base = controls[spec['stage']]
    assert doc['version']==VERSION and doc['control']==base and doc['methods']==methods()
    assert doc['schedule']==spec['control']==digest(audit.parent/base/'schedule.json')
    assert doc['parent']==spec['parents']['wireVSS']
    assert doc['sources']==token(spec['sources']) and list(doc['packs'])==list(spec['sources'])
    assert doc['rows']==spec['rows'] and doc['features']
    assert spec['outcomes']['selection']==digest(audit/'packs.json')
    assert spec['outcomes']['runtime']==digest(here/'runtime.mjs')
    assert spec['outcomes']['reference']==doc['reference']
    assert spec['outcomes']['epochs']==doc['epochs']
    return doc


def exported(audit,spec,manifest):
    doc = validate(audit,spec)
    sim = manifest['simulation']
    assert sim['outcomes']==sim['joint']['outcomes']==metadata(doc)
    assert sim['joint']['source']==doc['parent'] and sim['joint']['schedule']==doc['epochs']
    assert manifest['mode']=='wireVSS' and manifest['roles']==doc['roles']
    t = manifest['tensors']
    arity = t['role.weight']['shape'][0]//t['op.weight']['shape'][0]
    assert t['outcomes.weight']['shape']==[len(doc['features'])+arity-1,t['keys.weight']['shape'][0]]
