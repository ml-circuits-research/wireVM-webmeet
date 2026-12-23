"""Continue the same order74 policy on paths100 plus intact blank-board descriptions."""
from collections import Counter
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from paths100.schedule import control, read, digest, logs, runs

name = 'sketch127'
source = logs/'paths100/schedule.json'
parent = 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'


def compose():
    assert digest(source) == parent
    out = read(source)
    path = logs/name
    pack = path/'packs.json'
    data, collection = read(pack), read(path/'collection.json')
    assert data['stage'] == data['zone'] == data['source'] == name
    assert data['collection'] == digest(path/'collection.json')
    assert collection['probe'] is None and collection['forced'] and not collection['policyInference']
    assert collection['internalOverlap']['distinct'] == 0
    assert data['coverage'] == digest(runs/name/'ledger.jsonl.gz')
    assert data['overlap'] == digest(runs/name/'overlap.json')
    assert collection['source'] == digest(here/'pack.py')
    assert data['control'] == collection['control'] == parent
    assert data['reader'] == out['reader']
    assert data['menu'] == out['menu'] == digest(logs/'product38/menu.json')
    assert out['parent'] == 'order74' and out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    old = read(logs/'paths100/packs.json')
    assert set(old['developmentParents']) == set(data['developmentParents'])
    held = set(data['excludedParents'] + data['developmentParents'])
    assert not held.intersection(data['families'])
    assert not set(data['developmentParents']).intersection(old['families'])
    assert set(out['excludedParents']) <= set(data['excludedParents'])
    assert set(old['excludedParents']) <= set(data['excludedParents'])
    assert data['summary']['attempts'] == collection['attempts'] == 9600
    assert not data['summary']['withHistory']
    assert not out['sources'].keys() & data['sources'].keys()
    assert name not in out['zones'] and len(data['sources']) == 5
    for key, meta in data['sources'].items():
        assert key.startswith('mass38/'+name+'-') and meta['zone'] == name
        folder = runs/key
        assert digest(folder/'proof.json') == data['proofs'][key]
        assert digest(folder/'input4.json') == meta['metadata']
        proof = read(folder/'proof.json')
        assert proof['implementation'] == data['packing']
        assert proof['lane'] == 'whole'
        assert meta['encoder'] == data['packing']['tools/simulation/fit31/encode.mjs']
    counts, n = Counter(data['operations']), data['rows']
    assert set(counts) == {'tool.draw-node', 'tool.draw-arrow', 'tool.draw-set', 'STOP'}
    assert n == counts['STOP'] == collection['counts']['train']['whole']
    assert n == data['summary']['turns'] == sum(m['rows'] for m in data['sources'].values())
    assert counts.total() == data['decisions'] == data['summary']['decisions']
    out['stage'], out['control'] = name, parent
    out['contrast'] = dict(selection=digest(pack), controlRows=out['rows'], added=n,
        decisions=counts.total(), coverage=data['coverage'], implementation=digest(Path(__file__)),
        lanes=['whole'], previous=out['contrast'], publicQuarantine=data['excludedParents'],
        oldTopicExposure=data['inheritedTrainingRows'], internal=data['developmentParents'],
        unit='An intact first turn with all new items and directed links.',
        scope='Same inherited family split, one writer per plan. No development row enters this fit.')
    out['sources'].update(data['sources'])
    out['zones'][name] = data['summary']
    out['finals'][name] = n
    out['replayReports'][name] = data['collection']
    out['operations'] = Counter(out['operations']) + counts
    out['rows'] += n
    out['added'] += n
    out['decisionsAdded'] += counts.total()
    assert read(logs/'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    assert not set(counts).intersection(out['missing'])
    return out


if __name__ == '__main__':
    control.verify(compose())
