"""Register the sparse coordinates seen in training, with exactly the control's rows."""
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from outcomes118.contract import controls, methods, validate
from outcomes118.features import VERSION, coordinates, events, offsets, remap, vocabulary
from roles103.registry import parent_info, source, token
from paths100.schedule import control, logs, digest, read, runs


def prepare(stage):
    base = controls[stage]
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
    for key,entry in spec['sources'].items():
        a,menu,proof = source(key,entry)
        with np.load(runs/key/'input4.npz',allow_pickle=False) as data:
            sizes = data['sizes']
        y = a['gold']
        linked = remap(a['edges'],inherited['roles'])
        e = events(a['wire'],a['lens'],sizes,a['offset'],linked,menu['constants'])
        # Independently confirm the structural boundaries, including STOP.
        assert np.array_equal(e[0],offsets(a['lens'])[y[:,0]]+y[:,1])
        assert report['coverage'][key]['decisions']==len(e[0])
        terms = coordinates(e)
        features.update(terms)
        packs[key] = dict(**proof,choices=len(e[0]),occurrences=len(e[1]),terms=len(terms))
    doc = dict(version=VERSION, control=base, schedule=digest(path), parent=joint['source'],
               reference=report['sha256'],epochs=joint['schedule'], roles=inherited['roles'],
               sources=token(spec['sources']), rows=spec['rows'], methods=methods(),packs=packs,
               features=[list(key) for key in vocabulary(features)])
    audit = logs/stage
    control.dump(audit/'packs.json',doc)
    binding = dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                   reference=doc['reference'],epochs=doc['epochs'])
    out = dict(spec,stage=stage,control=digest(path),outcomes=binding)
    assert validate(audit,out)==doc
    control.verify(out)
    print(stage, 'features',len(doc['features']),'occurrences',sum(p['occurrences'] for p in packs.values()))


if __name__=='__main__':
    prepare(sys.argv[1])
