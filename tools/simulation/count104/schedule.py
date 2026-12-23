"""Add verified count104 training families to the exact pairs96 quantity projection."""
from collections import Counter
from pathlib import Path
import sys

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from count104.collect import (assets, blend, collection, control, control_hash, digest, here, logs,
                              menu_digest, overlay_digest, read, root, runs, shards, stage, verify_files)
from count104.pack import packs, pins
from quantity100.adapter import Training, contract


def compose():
    out, header = assets()
    projected = Training()
    assert projected.original == out['sources'] and projected.header == header
    assert projected.parents == out['parents'] and projected.stage == out['parent'] == 'order74'
    assert out['stage'] == 'pairs96' and out['prior'] == digest(logs / 'order74/schedule.json')
    assert out['parents']['wireVSS'] == digest(runs / 'mass38/wireVSS-mass38-order74-731.zip')
    accepted, additions = read(collection), read(packs)
    assert additions['control'] == digest(control) == control_hash
    assert additions['stage'] == additions['source'] == additions['zone'] == stage
    assert additions['collection'] == digest(collection)
    assert additions['coverage'] == accepted['ledger'] == digest(runs / stage / 'ledger.jsonl.gz')
    assert additions['packing'] == pins()
    verify_files(root, accepted['tools'])
    assert additions['reader'] == out['reader'] and additions['menu'] == out['menu']
    assert additions['contract'] == projected.menu['dataset'] == contract
    assert additions['quantity'] == dict(menu=menu_digest, overlay=overlay_digest)
    forbidden = set(additions['excludedParents']) | set(additions['developmentParents'])
    assert set(out['excludedParents']) <= forbidden
    assert not forbidden.intersection(additions['families'])
    assert stage not in out['zones'] and not out['sources'].keys() & additions['sources'].keys()
    assert tuple(additions['sources']) == tuple('mass38/'+s for s in shards)
    operations, classes, bound = Counter(), Counter(), Counter()
    for key, spec in additions['sources'].items():
        path = runs / key
        assert spec['writer'] == spec['zone'] == stage
        assert spec['encoder'] == digest(here.parent / 'fit31/encode.mjs')
        verify_files(path, {'input4.json':spec['metadata'], 'input4.jsonl':spec['trace'],
                            'input4.npz':spec['packed'], 'proof.json':additions['proofs'][key],
                            'overlap.json':spec['overlap']})
        projected.check_new(read(path / 'input4.json'))
        proof = read(path / 'proof.json')
        assert proof['entry'] == spec and proof['collection'] == additions['collection']
        assert proof['implementation'] == additions['packing'] and proof['key'] == key
        assert proof['operations']['STOP'] == spec['rows']
        assert not set(proof['families']).intersection(forbidden)
        assert digest(runs / Path(key).name / 'scene.jsonl') == spec['accepted']
        operations.update(proof['operations'])
        classes.update(proof['classes'])
        bound.update(proof['bound'])
    summary = additions['summary']
    assert summary['attempts'] == 3000
    assert summary['verified'] == accepted['counts']['all']['whole']
    rows = summary['turns']
    assert rows == additions['rows'] == summary['retained'] == accepted['counts']['train']['whole']
    assert rows == sum(s['rows'] for s in additions['sources'].values())
    assert operations == summary['operations'] == additions['operations']
    assert operations['STOP'] == rows == classes.total()
    assert operations.total() == additions['decisions'] == summary['decisions']
    assert classes == summary['classes'] and bound == summary['bound']
    assert classes['count'] == bound['vm.num'] and classes['remark'] == operations['tool.dialog-reply']
    assert bound.total() == operations['tool.draw-node']
    # Keep historical physical metadata unchanged. The dedicated loader
    # augments the 122 parent sources, then reads the three new files natively.
    out['stage'] = stage
    out['control'] = control_hash
    out['quantity'] = {**additions['quantity'], 'selection':digest(packs)}
    out['contrast'] = dict(controlRows=out['rows'], added=rows, decisions=operations.total(),
                           coverage=additions['coverage'], implementation=digest(Path(__file__)),
                           previous=out['contrast'], publicQuarantine=additions['excludedParents'],
                           oldTopicExposure=additions['inheritedTrainingRows'], internal=additions['developmentParents'],
                           selection=digest(packs), unit='One original message, one completed transaction.',
                           scope='Keep inherited weights and masks. Only new whole training rows are appended.')
    out['sources'].update(additions['sources'])
    out['zones'][stage] = summary
    out['finals'][stage] = rows
    out['replayReports'][stage] = additions['collection']
    out['operations'] = Counter(out['operations']) + operations
    out['rows'] += rows
    out['added'] += rows
    out['decisionsAdded'] += operations.total()
    assert sum(v['turns'] for v in out['zones'].values()) == out['added']
    assert sum(v['decisions'] for v in out['zones'].values()) == out['decisionsAdded']
    assert read(logs / 'compose71/schedule.json')['rows'] + out['added'] == out['rows']
    out['missing'] = [k for k in projected.menu['ops'][1:] if not out['operations'][k]]
    return out


if __name__ == '__main__':
    assert len(sys.argv) == 1
    blend.verify(compose())
