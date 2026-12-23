"""Identical training examples, operation counts, weights and batch order to pairs96."""
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from paths100.schedule import control, logs, digest, read, runs
from match110.adapter import validate


def freeze(name):
    audit = logs/name
    doc = read(audit/'packs.json')
    base = doc['control']
    prior = logs/base/'schedule.json'
    reference = runs/'mass38'/('wireVSS-mass38-'+base+'-731.json')
    item = read(reference)
    assert item['sha256'] == digest(reference.with_suffix('.zip'))
    assert item['params']['source'] != doc['parent'] and item['params']['joint']['source'] == doc['parent']
    binding = dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                   reference=item['sha256'],epochs=item['params']['joint']['schedule'])
    spec = dict(read(prior),stage=name,control=digest(prior),agreement=binding)
    assert doc == validate(audit,spec)
    control.verify(spec)


if __name__ == '__main__':
    freeze(sys.argv[1])
