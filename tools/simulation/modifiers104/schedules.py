"""Freeze one architecture or loss change at a time against the pairs96 schedule."""
import json
import sys
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from contrasts74.schedule import logs, runs, read, digest, dump, verify

base = 'pairs96'
stages = {
    'roles103': 'Learn a distinct pair of edge vectors for each training role missing in order74.',
    'lexical104': 'Update the inherited hashed term table and its lexical projection together with the joint policy.',
    'suffix105': 'Predict the remaining histogram of graded operations at each decision with a training-only projection.'
}


def freeze(name):
    prior = logs / base
    control = prior/'schedule.json'
    stem = 'wireVSS-mass38-'+base+'-731'
    audit = logs/name
    assert name in stages
    run = read(runs/base/(stem+'-joint.json'))
    public = here.parents[2]/'models/wireVSS/weights/candidates/mass38'
    final = read(public/(stem+'.json'))
    assert final['sha256'] == digest(public/(stem+'.zip'))
    assert final['params']['joint'] == run['params']
    assert run['params']['relabel'] == digest(control)
    fixed = read(control)
    assert fixed['stage'] == base and fixed['parents']['wireVSS'] == run['params']['source']
    assert fixed['rows'] == 223984 and len(run['params']['schedule']) == 3
    change = dict(kind=name, detail=stages[name], base=base, reference=final['sha256'],
                  epochs=run['params']['schedule'], seed=run['params']['seed'],
                  script=digest(Path(__file__)))
    if name == 'roles103':
        change['registry'] = digest(audit/'pairs96.json')
    if name == 'suffix105':
        change['objective'] = digest(here/'suffix.py')
    dump(audit/'packs.json', change)
    out = dict(fixed, stage=name, control=digest(control),
               modifier=dict(selection=digest(audit/'packs.json'), inheritedSelection=fixed['control']))
    assert out['sources'] == fixed['sources'] and out['operations'] == fixed['operations']
    verify(out)


def validate(name):
    """Independent pattern recount must be byte-identical with the matched control."""
    prior = logs/base
    archive = logs/name
    old = read(prior/'inventory.json')
    new = read(archive/'inventory.json')
    assert old['schedule'] == digest(prior/'schedule.json')
    assert new['schedule'] == digest(archive/'schedule.json')
    assert dict(old, schedule=new['schedule']) == new
    assert digest(prior/'patterns.tsv.gz') == digest(archive/'patterns.tsv.gz')
    print(name, 'matched', new['seen'], 'empty', new['empty'])


if __name__=='__main__':
    {'freeze':freeze,'validate':validate}[sys.argv[1]](sys.argv[2])
