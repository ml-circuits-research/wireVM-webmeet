"""Add preassigned edit contexts to the control and to both prior drawing campaigns."""
from collections import Counter
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from paths100.schedule import control, read, digest, logs, runs, base

pack = logs / 'rectangle108/packs.json'
parents = {'rectangle108': 'pairs96', 'stack108': 'combined100'}


def compose(name):
    source = logs / parents[name] / 'schedule.json'
    out, graph, original = read(source), read(pack), read(base)
    assert out['stage'] == parents[name] and graph['stage'] == graph['zone'] == 'rectangle108'
    assert graph['control'] == digest(base)
    assert graph['collection'] == digest(logs/'rectangle108/collection.json')
    assert graph['menu'] == out['menu'] == original['menu'] == digest(logs/'product38/menu.json')
    assert graph['reader'] == out['reader'] == original['reader']
    assert graph['packing']['tools/simulation/paths100/recorded.mjs'] == digest(here.parent/'paths100/recorded.mjs')
    assert out['parent'] == 'order74' and out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert source == base or out['control'] == digest(logs/'clauses99/schedule.json')
    assert all(out['sources'][k] == v for k,v in original['sources'].items())
    blocked = set(graph['excludedParents']) | set(graph['developmentParents'])
    assert not blocked.intersection(graph['families'])
    assert set(original['excludedParents']) <= set(graph['excludedParents'])
    for earlier in (('clauses99', 'paths100') if name == 'stack108' else ()):
        # Earlier pre-campaign training themes can recur. These two campaigns
        # use an identical fold and neither can contribute the other's holdout.
        first = read(logs/earlier/'packs.json')
        assert not set(graph['developmentParents']).intersection(first['families'])
        assert not set(first['developmentParents']).intersection(graph['families'])
        assert not set(first['excludedParents']).intersection(graph['families'])
        assert not set(graph['excludedParents']).intersection(first['families'])
    assert graph['summary']['attempts'] == graph['counts']['all']['attempts'] == 12000
    assert graph['zone'] not in out['zones']
    assert not graph['sources'].keys() & out['sources'].keys()
    assert len(graph['sources']) == 5
    for key, meta in graph['sources'].items():
        assert key.startswith('mass38/rectangle108-') and meta['zone'] == graph['zone']
        path = runs / key
        assert digest(path/'proof.json') == graph['proofs'][key]
        assert digest(path/'input4.json') == meta['metadata']
        assert read(path/'proof.json')['implementation'] == graph['packing']
        assert meta['encoder'] == graph['packing']['tools/simulation/fit31/encode.mjs']
    counts = Counter(graph['operations'])
    n = graph['rows']
    assert n == graph['summary']['turns'] == counts['STOP']
    assert n == sum(m['rows'] for m in graph['sources'].values())
    assert counts.total() == graph['decisions'] == graph['summary']['decisions']
    assert counts['tool.draw-find'] and counts['tool.draw-set'] and counts['tool.dialog-reply']
    control.save(logs/name/'packs.json', pack.read_bytes())
    out['contrast'] = dict(selection=digest(pack), controlRows=out['rows'], added=n,
        decisions=counts.total(), coverage=graph['coverage'], implementation=digest(Path(__file__)),
        lanes=['whole'], previous=out['contrast'], publicQuarantine=graph['excludedParents'],
        oldTopicExposure=graph['inheritedTrainingRows'], internal=graph['developmentParents'],
        unit='One verified edit or observation per message, with writer-supplied ordering.',
        scope='Hold the initial family and all its formulations in one fold.')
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
