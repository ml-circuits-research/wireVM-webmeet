"""Add whole graph requests and real step histories to two matched controls."""
from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
spec = spec_from_file_location('schedule_control', here.parent/'contrasts74/schedule.py')
control = module_from_spec(spec)
spec.loader.exec_module(control)
read, digest, logs, runs = control.read, control.digest, control.logs, control.runs
base = logs / 'pairs96/schedule.json'
pack = logs / 'paths100/packs.json'
parents = {'paths100': 'pairs96', 'combined100': 'clauses99'}


def compose(name):
    source = logs / parents[name] / 'schedule.json'
    out, graph, original = read(source), read(pack), read(base)
    assert out['stage'] == parents[name] and graph['stage'] == graph['zone'] == 'paths100'
    assert graph['control'] == digest(base)
    assert graph['collection'] == digest(logs/'paths100/collection.json')
    assert graph['menu'] == out['menu'] == original['menu'] == digest(logs/'product38/menu.json')
    assert graph['reader'] == out['reader'] == original['reader']
    assert graph['packing']['tools/simulation/paths100/recorded.mjs'] == digest(here/'recorded.mjs')
    assert out['parent'] == 'order74' and out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert source == base or out['control'] == digest(base)
    assert all(out['sources'][k] == v for k,v in original['sources'].items())
    blocked = set(graph['excludedParents']) | set(graph['developmentParents'])
    assert not blocked.intersection(graph['families'])
    assert set(original['excludedParents']) <= set(graph['excludedParents'])
    if name == 'combined100':
        # Earlier pre-campaign training themes can recur. These two campaigns
        # use an identical fold and neither can contribute the other's holdout.
        first = read(logs/'clauses99/packs.json')
        assert not set(graph['developmentParents']).intersection(first['families'])
        assert not set(first['developmentParents']).intersection(graph['families'])
        assert not set(first['excludedParents']).intersection(graph['families'])
        assert not set(graph['excludedParents']).intersection(first['families'])
    assert graph['summary']['attempts'] == graph['counts']['attempts'] == 10000
    assert graph['lanes']['pieces']['summary']['attempts'] == 5000
    assert set(graph['lanes']) == {'whole','pieces'}
    assert graph['zone'] not in out['zones']
    assert not graph['sources'].keys() & out['sources'].keys()
    assert len(graph['sources']) == 10
    for key, meta in graph['sources'].items():
        assert key.startswith('mass38/paths100-') and meta['zone'] == graph['zone']
        path = runs / key
        assert digest(path/'proof.json') == graph['proofs'][key]
        assert digest(path/'input4.json') == meta['metadata']
        assert read(path/'proof.json')['implementation'] == graph['packing']
        assert meta['encoder'] == graph['packing']['tools/simulation/fit31/encode.mjs']
    counts = Counter(graph['operations'])
    n = graph['rows']
    assert n == graph['summary']['turns'] == counts['STOP']
    assert n == sum(m['rows'] for m in graph['lanes'].values())
    assert n == sum(m['rows'] for m in graph['sources'].values())
    assert counts.total() == graph['decisions'] == graph['summary']['decisions']
    assert counts['tool.draw-arrow'] and counts['tool.draw-node'] and counts['tool.dialog-reply']
    control.save(logs/name/'packs.json', pack.read_bytes())
    out['contrast'] = dict(selection=digest(pack), controlRows=out['rows'], added=n,
        decisions=counts.total(), coverage=graph['coverage'], implementation=digest(Path(__file__)),
        lanes=list(graph['lanes']), previous=out['contrast'], publicQuarantine=graph['excludedParents'],
        oldTopicExposure=graph['inheritedTrainingRows'], internal=graph['developmentParents'],
        unit='Verified intact requests plus each step of complete multi-goal trajectories.',
        scope='Hold the initial family and all its formulations in one fold. Use committed multi-edit replies.')
    out['stage'], out['control'] = name, digest(source)
    out['sources'].update(graph['sources'])
    out['zones'][graph['zone']] = graph['summary']
    out['finals'][graph['source']] = n
    out['replayReports'][graph['source']] = graph['collection']
    out['operations'] = Counter(out['operations']) + counts
    out['rows'] += n
    out['added'] += n
    out['decisionsAdded'] += counts.total()
    assert read(logs/'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(item['turns'] for item in out['zones'].values()) == out['added']
    assert sum(item['decisions'] for item in out['zones'].values()) == out['decisionsAdded']
    out['missing'] = [op for op in out['missing'] if not counts[op]]
    return out


if __name__ == '__main__':
    control.verify(compose(sys.argv[1]))
