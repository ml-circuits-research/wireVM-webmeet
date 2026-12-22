"""Compare the verified Opus contrasts against unchanged blend86 training.

The command checks every inherited source and every typed call and STOP in
the added packs. It cannot invoke a writer, alter a row or see a test grade.
"""
from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

here = Path(__file__).resolve().parent
module = spec_from_file_location('paired_controls', here.parent/'contrasts74/schedule.py')
control = module_from_spec(module)
module.loader.exec_module(control)
logs, runs = control.logs, control.runs
digest, read = control.digest, control.read
base = logs/'blend86/schedule.json'
stage = 'pairs96'
current = logs/stage


def compose():
    out = read(base)
    addition = read(current/'packs.json')
    assert addition['stage'] == stage
    assert addition['control'] == digest(base)
    assert addition['menu'] == out['menu'] == digest(logs/'product38/menu.json')
    assert addition['reader'] == out['reader']
    assert addition['collection'] == digest(current/'collection.json')
    assert out['stage'] == 'blend86' and out['parent'] == 'order74'
    assert out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert set(addition['excludedParents']) == set(out['excludedParents'])
    assert not set(addition['families']).intersection(out['excludedParents'])
    assert not addition['inheritedTrainingRows']
    z = addition['zone']
    assert z not in out['zones'] and not out['sources'].keys() & addition['sources'].keys()
    for key, item in addition['sources'].items():
        folder = runs/key
        assert item['zone'] == z
        assert item['metadata'] == digest(folder/'input4.json')
        assert item['encoder'] == digest(here.parent/'fit31/encode.mjs')
        assert digest(folder/'proof.json') == addition['proofs'][key]
    counts = Counter(addition['operations'])
    rows = counts['STOP']
    assert sum(counts.values()) == addition['decisions'] == addition['summary']['decisions']
    assert rows == addition['rows'] == addition['summary']['turns']
    assert rows == sum(item['rows'] for item in addition['sources'].values())
    assert addition['summary']['attempts'] == read(current/'collection.json')['counts']['attempts']
    out['contrast'] = dict(selection=digest(current/'packs.json'), controlRows=out['rows'],
        added=rows, decisions=sum(counts.values()), coverage=addition['coverage'],
        pairs=addition['pairs'], implementation=digest(Path(__file__)),
        unit='One new supervised turn per verified alternative, including verified singletons.',
        scope='Keep all base rows, original parent, masked calls, source weights and reader unchanged.')
    out['stage'] = stage
    out['control'] = digest(base)
    out['sources'].update(addition['sources'])
    out['zones'][z] = addition['summary']
    out['finals'][addition['source']] = rows
    out['replayReports'][addition['source']] = addition['collection']
    out['operations'] = Counter(out['operations']) + counts
    out['rows'] += rows
    out['added'] += rows
    out['decisionsAdded'] += addition['decisions']
    assert read(logs/'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    out['missing'] = [op for op in read(folder/'input4.json')['menu']['ops'][1:] if not out['operations'][op]]
    return out


if __name__ == '__main__':
    control.verify(compose())
