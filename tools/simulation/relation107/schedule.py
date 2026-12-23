"""Pair exactly with paths100, retaining every source and family in order."""
from collections import Counter
from pathlib import Path
import sys

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from quantity100.training import parent_hash
from relation107.adapter import Training, contract, menu_digest, overlay_digest
from relation107.pack import (baseline, blend, control, control_hash, digest, here, logs,
                               original_hash, packs, pins, read, runs, stage, verify_files, work)


def compose():
    previous = baseline()
    out = read(control)
    projected = Training()
    graph = read(packs)
    assert out['control'] == parent_hash and out['stage'] == 'paths100'
    assert out['parents'] == projected.parents and out['parent'] == projected.stage == 'order74'
    assert out['prior'] == digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert graph['control'] == control_hash and graph['original'] == original_hash
    assert graph['stage'] == graph['zone'] == stage and graph['packing'] == pins()
    assert graph['forced'] and not graph['policyInference']
    assert graph['relation'] == dict(menu=menu_digest, overlay=overlay_digest)
    assert graph['contract'] == projected.menu['dataset'] == contract
    assert graph['menu'] == out['menu'] == digest(logs/'product38/menu.json')
    assert graph['reader'] == out['reader']
    for field in ('families', 'rows', 'collection', 'coverage', 'overlap',
                  'excludedParents', 'developmentParents', 'inheritedTrainingRows'):
        assert graph[field] == previous[field]
    for lane, earlier in previous['lanes'].items():
        current = graph['lanes'][lane]
        assert earlier['families'] == current['families']
        assert earlier['rows'] == current['rows']
    forbidden = set(graph['excludedParents']) | set(graph['developmentParents'])
    assert not forbidden.intersection(graph['families'])
    assert set(out['excludedParents']) <= forbidden
    assert out['sources'] == {**projected.original, **projected.native}
    assert list(out['sources']) == [*projected.original, *projected.native]
    sources = dict(projected.original)
    operations, bound = Counter(), Counter()
    for key, old in projected.native.items():
        suffix = key.removeprefix('mass38/paths100-')
        new = 'mass38/relation107-'+suffix
        entry = graph['sources'][new]
        assert entry['rows'] == old['rows'] and entry['zone'] == entry['writer'] == stage
        assert entry['encoder'] == digest(here.parent/'fit31/encode.mjs')
        path = runs/new
        verify_files(path, {'input4.json': entry['metadata'], 'input4.npz': entry['packed'],
                            'input4.jsonl': entry['trace'], 'overlap.json': entry['overlap'],
                            'proof.json': graph['proofs'][new]})
        projected.check_new(read(path/'input4.json'))
        proof = read(path/'proof.json')
        assert proof['implementation'] == graph['packing'] and proof['key'] == new
        assert proof['entry'] == entry and proof['source'] == Path(key).name
        assert not forbidden.intersection(proof['families'])
        location = work/'replay'/suffix
        assert proof['replay'] == graph['replays'][new] == digest(location/'proof.json')
        assert digest(location/'scene.jsonl') == entry['accepted']
        assert read(location/'proof.json')['source'] == old['accepted']
        assert digest(runs/key/'input4.npz') == old['packed']
        sources[new] = entry
        operations.update(proof['operations'])
        bound.update(proof['bound'])
    assert len(projected.original) == 122 and len(projected.native) == len(graph['sources']) == 10
    assert len(sources) == len(out['sources'])
    assert operations == graph['operations'] and operations.total() == graph['decisions']
    assert bound == graph['bound'] and bound.total() == 2*operations['tool.draw-arrow']
    lost = Counter(previous['operations'])
    lost.subtract(operations)
    assert lost == Counter({'tool.draw-node':bound['vm.new-end'], 'tool.draw-find':bound['vm.value']})
    assert len(graph['retained']) == 3 and graph['stats']['retained'] == 3
    assert out['rows'] == sum(s['rows'] for s in sources.values())
    out['sources'] = sources
    out['stage'], out['control'] = stage, control_hash
    out['relation'] = {**graph['relation'], 'selection':digest(packs)}
    out['contrast'] = dict(selection=digest(packs), controlRows=out['rows'], added=0, replaced=graph['rows'],
                           decisions=graph['decisions'], removed=dict(+lost), coverage=graph['coverage'],
                           previous=out['contrast'], implementation=digest(Path(__file__)),
                           adapter=digest(here/'adapter.py'), publicQuarantine=graph['excludedParents'],
                           oldTopicExposure=graph['inheritedTrainingRows'], internal=graph['developmentParents'],
                           lanes=list(graph['lanes']), originalRowsRetained=graph['retained'],
                           unit='Same intact messages and complete multi-step episodes as paths100.',
                           scope='Ordered inputs expose typed aliases. Changed graph programs use recorded replies. '
                                 'The common pairs96 labels, all family assignments and source order are fixed.')
    assert out['zones'].pop('paths100') == previous['summary']
    assert out['finals'].pop('paths100') == graph['rows']
    assert out['replayReports'].pop('paths100') == graph['collection']
    out['zones'][stage] = graph['summary']
    out['finals'][stage] = graph['rows']
    out['replayReports'][stage] = digest(packs)
    out['operations'] = Counter(out['operations'])
    out['operations'].subtract(lost)
    out['decisionsAdded'] -= lost.total()
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    assert read(logs/'compose71/schedule.json')['rows']+out['added'] == out['rows']
    out['missing'] = [k for k in projected.menu['ops'][1:] if not out['operations'][k]]
    return out


if __name__ == '__main__':
    assert len(sys.argv) == 1
    blend.verify(compose())
