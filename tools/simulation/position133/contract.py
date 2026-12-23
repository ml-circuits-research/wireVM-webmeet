"""Pin the feature encoder, complete input roster and unmodified argument mask."""
from pathlib import Path
from position133.features import BINS, EMBED, HIDDEN, N_CONTEXT, VERSION, WIDTH
from position133.prepare import methods as coordinates, receipt
from roles103.registry import digest, read, root, token

here=Path(__file__).resolve().parent
stage='position133'
base='paths100'


def methods():
    files=[here/name for name in ('contract.py','adapter.py','schedule.py','runtime.mjs')]
    files.extend([here.parent/'spans132/literals.mjs',root/'models/common/encoder.mjs'])
    return {**coordinates(),**{str(p.relative_to(root)):digest(p) for p in files}}


def metadata(doc):
    return dict(version=VERSION,features=WIDTH,hidden=HIDDEN,embedding=EMBED,
                bins=BINS,contexts=N_CONTEXT,registry=token(doc))


def validate(audit,spec):
    doc=read(audit/'packs.json')
    control=audit.parent/base/'schedule.json'
    assert spec['stage']==stage and doc['control']==base
    assert {k:v for k,v in spec.items() if k not in ('stage','control','position')}=={
        k:v for k,v in read(control).items() if k not in ('stage','control')}
    assert doc['version']==VERSION and doc['methods']==methods() and doc['coordinates']==receipt
    assert doc['schedule']==spec['control']==digest(control)
    assert doc['parent']==spec['parents']['wireVSS'] and doc['tag'].isalnum()
    assert doc['sources']==token(spec['sources']) and list(doc['packs'])==list(spec['sources'])
    assert doc['rows']==spec['rows'] and doc['choices']==sum(p['choices'] for p in doc['packs'].values())
    assert spec['position']==dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                                  reference=doc['reference'],epochs=doc['epochs'])
    return doc


def exported(audit,spec,manifest):
    doc=validate(audit,spec)
    sim=manifest['simulation']
    assert sim['position']==sim['joint']['position']==metadata(doc)
    assert sim['joint']['source']==doc['parent'] and sim['joint']['schedule']==doc['epochs']
    assert manifest['mode']=='wireVSS' and manifest['roles']==doc['roles']
    t=manifest['tensors']
    assert t['position.embed.weight']['shape']==[BINS+1,EMBED]
    assert t['position.input.weight']['shape']==[HIDDEN,WIDTH+N_CONTEXT*EMBED]
    assert t['position.input.bias']['shape']==[HIDDEN]
    assert t['position.query.weight']['shape']==[HIDDEN,t['op.weight']['shape'][1]]
