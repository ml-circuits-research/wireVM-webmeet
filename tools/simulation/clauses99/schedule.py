"""Keep the same order74 parent, prior data and menu. Vary intact vs step training."""
from argparse import ArgumentParser
from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

here = Path(__file__).resolve().parent
module = spec_from_file_location('order74_schedule', here.parent / 'contrasts74/schedule.py')
control = module_from_spec(module)
module.loader.exec_module(control)
logs, runs = control.logs, control.runs
digest, read = control.digest, control.read
base = logs / 'pairs96/schedule.json'
collection = logs / 'clauses99/collection.json'
packs = logs / 'clauses99/packs.json'
arms = {'whole99': ('whole',), 'clauses99': ('whole', 'pieces')}


def compose(stage):
    lanes = arms[stage]
    out, addition = read(base), read(packs)
    assert addition['stage'] == 'clauses99'
    assert addition['control'] == digest(base)
    assert addition['menu'] == out['menu'] == digest(logs / 'product38/menu.json')
    assert addition['reader'] == out['reader']
    assert addition['collection'] == digest(collection)
    assert out['stage'] == 'pairs96' and out['parent'] == 'order74'
    assert out['prior'] == digest(logs / 'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs / 'mass38/wireVSS-mass38-order74-731.zip')
    assert set(out['excludedParents']) <= set(addition['excludedParents'])
    forbidden = set(addition['excludedParents']) | set(addition['developmentParents'])
    assert not set(addition['families']).intersection(forbidden)
    assert set(addition['lanes']) == {'whole','pieces'}
    assert addition['counts']['attempts'] == 10000
    # The original recipes survive verbatim in both arms. A family in the new
    # internal fold can also be an old topic. Report that exposure separately.
    report = addition if len(lanes) == 2 else addition['lanes'][lanes[0]]
    zone = addition['zone']
    assert zone not in out['zones'] and not out['sources'].keys() & report['sources'].keys()
    for key, item in report['sources'].items():
        path = runs / key
        assert any(key.startswith('mass38/clauses99-' + lane + '-') for lane in lanes)
        assert item['zone'] == zone
        assert item['metadata'] == digest(path / 'input4.json')
        assert item['encoder'] == digest(here.parent / 'fit31/encode.mjs')
        assert digest(path / 'proof.json') == report['proofs'][key]
    counts = Counter(report['operations'])
    rows = counts['STOP']
    assert sum(counts.values()) == report['decisions'] == report['summary']['decisions']
    assert rows == report['rows'] == report['summary']['turns']
    assert rows == sum(item['rows'] for item in report['sources'].values())
    assert rows == sum(addition['lanes'][k]['rows'] for k in lanes)
    assert len(report['sources']) == 5 * len(lanes)
    control.save(logs / stage / 'packs.json', packs.read_bytes())
    out['contrast'] = dict(selection=digest(packs), controlRows=out['rows'], added=rows,
        decisions=sum(counts.values()), coverage=addition['coverage'], implementation=digest(Path(__file__)),
        lanes=lanes, previous=out['contrast'], publicQuarantine=addition['excludedParents'],
        oldTopicExposure=addition['inheritedTrainingRows'], internal=addition['developmentParents'],
        unit='One supervised row per verified turn. Single-goal messages are included only once.',
        scope='Keep prior rows, parent, source weights, masks and reader. Restrict the new rows by family.')
    out['stage'] = stage
    out['control'] = digest(base)
    out['sources'].update(report['sources'])
    out['zones'][zone] = report['summary']
    out['finals'][addition['source']] = rows
    out['replayReports'][addition['source']] = addition['collection']
    out['operations'] = Counter(out['operations']) + counts
    out['rows'] += rows
    out['added'] += rows
    out['decisionsAdded'] += report['decisions']
    assert read(logs / 'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    missing = [op for op in read(path / 'input4.json')['menu']['ops'][1:] if not out['operations'][op]]
    assert set(missing) <= set(out['missing'])
    out['missing'] = missing
    return out


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=arms)
    control.verify(compose(parser.parse_args().stage))
