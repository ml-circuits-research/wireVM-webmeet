"""Extract counts once per immutable training pack. Never read case text."""
from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from progress122.contract import base, cache, metadata, methods, stage, validate
from progress122.features import VERSION, extract
from roles103.registry import parent_info, source, token
from paths100.schedule import control, logs, digest, read, runs


def summarize(key,entry,observed,write):
    a,menu,proof = source(key,entry)
    with np.load(runs/key/'input4.npz',allow_pickle=False) as data:
        sizes,atoms = data['sizes'],data['atoms']
    # The extractor never sees even the indices of expected decisions.
    markers,columns,x = extract(a['wire'],a['lens'],atoms,sizes,a['edges'],a['offset'],menu['constants'])
    y = a['gold']
    assert np.array_equal(markers,(np.cumsum(a['lens'])-a['lens'])[y[:,0]]+y[:,1])
    assert observed['decisions']==len(markers) and observed['rows']==len(a['lens'])
    assert x.shape==(len(markers),len(columns)) and len(columns)==len(set(columns))
    info = dict(**proof,choices=len(markers),terms=len(columns),maximum=int(x.max(initial=0)),
                positive=int(np.count_nonzero(x)), uncompressed=x.nbytes)
    if write:
        path = cache(key)
        data = BytesIO()
        np.savez_compressed(data,counts=x,columns=np.asarray(columns,dtype='U'))
        control.save(path,data.getvalue())
        info['cache'] = digest(path)
    return columns,info


def prepare(smoke):
    path = logs/base/'schedule.json'
    spec = read(path)
    inherited = parent_info(spec,'wireVSS')
    assert spec['stage']==base and inherited['argumentContext']=='prefix'
    reference = runs/'mass38'/('wireVSS-mass38-'+base+'-731.json')
    report = read(reference)
    assert digest(reference.with_suffix('.zip'))==report['sha256']
    joint = report['params']['joint']
    assert joint['source']==spec['parents']['wireVSS'] and joint['relabel']==digest(path)
    assert list(report['coverage'])==list(spec['sources'])
    packs,features = {},set()
    if smoke:
        keys = [next(iter(spec['sources'])),'mass38/paths100-whole-0','mass38/paths100-pieces-0']
    else:
        keys = list(spec['sources'])
    for i,key in enumerate(keys):
        columns,info = summarize(key,spec['sources'][key],report['coverage'][key],not smoke)
        features.update(columns)
        packs[key] = info
        print(i,key,info['rows'],info['choices'],info['terms'],len(features),flush=True)
    if smoke:
        print('Smoke only. No registration or files written.')
        return
    doc = dict(version=VERSION,control=base,schedule=digest(path),parent=joint['source'],
               reference=report['sha256'],epochs=joint['schedule'],roles=inherited['roles'],
               sources=token(spec['sources']),rows=spec['rows'],methods=methods(),packs=packs,
               choices=sum(p['choices'] for p in packs.values()),features=sorted(features))
    description = metadata(doc)
    audit = logs/stage
    control.dump(audit/'packs.json',doc)
    binding = dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                   reference=doc['reference'],epochs=doc['epochs'])
    out = dict(spec,stage=stage,control=digest(path),progress=binding)
    assert validate(audit,out)==doc
    control.verify(out)
    print(stage,'columns',len(features),'width',description['width'],'choices',doc['choices'],
          'cache RAM',sum(p['uncompressed'] for p in packs.values()))


if __name__=='__main__':
    cli = ArgumentParser()
    cli.add_argument('--smoke',action='store_true')
    prepare(cli.parse_args().smoke)
