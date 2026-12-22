"""Reconcile a complete replay lane and pack its surviving new views using fit31."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import os
from pathlib import Path
import sys
from zipfile import ZipFile

from prepare import HERE, ROOT, RUNS, array_view, digest, fingerprint, jsonline, output, records, save
from verify import CURRENT, STAGE, ZONE, control, load, mode_for, observations, proposals


def code_hashes():
    return {path.relative_to(ROOT).as_posix(): digest(path) for path in [
        HERE / 'prepare.py', HERE / 'position.mjs', HERE / 'replay.mjs', HERE / 'verify.py', HERE / 'pack.py',
        HERE.parent / 'fit31/prepare.py', HERE.parent / 'fit31/encode.mjs', HERE.parent / 'fit.py',
        ROOT / 'tools/context/encode.mjs', ROOT / 'tools/context/fit.py', ROOT / 'models/common/encoder.mjs',
        ROOT / 'wireVMTools/common/policy-contract.mjs']}


def files_for(path):
    return {name: digest(path / name) for name in ['ledger.jsonl.gz', 'scene.jsonl', 'overlap.json',
                                                  'input4.json', 'input4.jsonl', 'input4.npz']}


def ledger_row(record, source, new, row, index):
    result = dict(source=source, group=record['group'], project=record['project'],
                  reproduced=record['reproduced'], accepted=bool(row),
                  placement=record.get('placement'), caseCount=len(record['cases']),
                  originalWeight=source['weight'] / (2 if row else 1), extraWeight=0.)
    if not row:
        result.update(omission=record['failure']['reason'], phase=record['failure']['stage'])
        return result
    result.update(variant=row['id'], variantIndex=index, extraWeight=source['weight'] / 2,
                  moved=record['change']['move'], initial=record['change']['rebuilt'],
                  tries=len(record['attempts']), gold=new['labels'], context=new['context'],
                  before=new['before'], outcome=new['outcome'], originalLinks=None)
    return result


def assemble(work, replay, path, index, frozen):
    ref, prepared = proposals(work, replay, index, frozen)
    count = Counter()
    summary = defaultdict(Counter)
    original, alternate = defaultdict(Counter), defaultdict(Counter)
    families, unique, groups = set(), set(), set()
    with (path / 'scene.jsonl').open('xb') as scene, output(path / 'ledger.jsonl.gz') as add:
        for record, source, before, after, row in prepared:
            assert source['family'] == record['family'] and source['split'] == 'train'
            assert source['source'] not in unique
            unique.add(source['source'])
            groups.add(record['group'])
            count['sourceRows'] += 1
            count['sourceDecisions'] += len(source['mask'])
            count['reproduced'] += int(record['reproduced'])
            label = mode_for(source['edits'])
            summary['sourceEdits'][label] += 1
            summary['sourcePrograms'][str(source['edits'])] += 1
            summary['sourceProject'][record['project']] += 1
            summary['startingContexts'][source['opening']] += 1
            entry = ledger_row(record, source, after, row, count['admitted'])
            if row is None:
                count['retainedOnly'] += 1
                summary['omittedByReason'][entry['phase'] + '/' + entry['omission']] += 1
                summary['retainedOnlyEdits'][label] += 1
            else:
                assert entry['source']['mask'] == [1.] * len(entry['gold'])
                scene.write((jsonline(row) + '\n').encode())
                observations(original, before)
                observations(alternate, after)
                entry['originalLinks'] = before['links']
                entry['variantLinks'] = after['links']
                entry['basis'] = [r['basis'] for r in before['lookups']]
                entry['profileQuestions'] = before['prior']
                entry['oldFocus'] = before['focusBefore']
                entry['newFocus'] = after['focusBefore']
                entry['oldFinalFocus'] = before['focusAfter']
                entry['newFinalFocus'] = after['focusAfter']
                count['admitted'] += 1
                count['withHistory'] += int(bool(row['history']))
                count['finals'] += int(row['isFinal'])
                count['decisions'] += len(entry['gold'])
                count['reordered'] += 1
                count['moved'] += int(entry['moved'])
                count['fallback'] += int(entry['tries'] > 1)
                summary['admittedProject'][record['project']] += 1
                summary['boardIntervention']['new positions' if entry['moved'] else 'exact geometry'] += 1
                summary['placementReason'][entry['placement']] += 1
                summary['admittedPrograms'][str(source['edits'])] += 1
                summary['admittedEdits'][label] += 1
                summary['admittedContexts'][source['opening']] += 1
                summary['writers'][source['writer']] += 1
                summary['operations'].update([*source['actions'], 'STOP'])
                summary['families'][source['family']] += 1
                summary['admittedSourcePacks'][source['pack']] += 1
                families.add(source['family'])
            assert entry['extraWeight'] + entry['originalWeight'] == source['weight']
            add(entry)
    assert count['admitted'] == summary['operations']['STOP'] > 0
    assert count['sourceRows'] == count['retainedOnly'] + count['admitted']
    assert count['decisions'] == summary['operations'].total()
    assert count['sourceRows'] == len(unique)
    assert not set(frozen['excludedParents']).intersection(families)
    count.update(groups=len(groups), families=len(families))
    overlap = dict(accepted=digest(path / 'scene.jsonl'), rows=count['admitted'],
                   excludeParents=frozen['excludedParents'], control=CURRENT, split='train',
                   reader=ref['reader'], alreadyFiltered=True, ledger=digest(path / 'ledger.jsonl.gz'),
                   input=ref['prepared'], replay=ref['raw'])
    save(path / 'overlap.json', overlap)
    return dict(provenance=ref, totals=count, summary=summary, original=original, alternate=alternate)


def verify_pack(path, frozen, proof):
    count = proof['totals']
    selected = proof['summary']
    files = files_for(path)
    meta = load(path / 'input4.json')
    lock = load(path / 'overlap.json')
    sample = 'mass38/connections86-0'
    menu = load(RUNS / sample / 'input4.json', frozen['sources'][sample]['metadata'])['menu']
    assert meta['menu'] == menu and meta['input'] == 'input4'
    assert meta['accepted'] == files['scene.jsonl'] == lock['accepted']
    assert meta['rows'] == count['admitted'] == lock['rows'] and meta['parents'] == count['families']
    assert meta['trace'] == files['input4.jsonl'] and meta['overlap'] == files['overlap.json']
    assert meta['encoder'] == digest(HERE.parent / 'fit31/encode.mjs') and not meta['excluded']
    assert meta['writer'] == selected['writers'] and meta['withHistory'] == count['withHistory']
    assert lock['ledger'] == files['ledger.jsonl.gz'] and lock['split'] == 'train'
    assert lock['excludeParents'] == frozen['excludedParents']
    with ZipFile(path / 'input4.npz') as z:
        assert 'mask.npy' not in z.namelist()
        dev = array_view(z, 'dev', '|b1')
        assert len(dev) == meta['rows'] and not any(dev)
        gold = array_view(z, 'gold', '<i4', 7)
        memory = array_view(z, 'memory', '<i8')
    assert len(gold) == 7 * meta['decisions'] == 7 * count['decisions']
    assert len(memory) == meta['rows']
    entries = (v for v in records(path / 'ledger.jsonl.gz') if v['accepted'])
    scenes = records(path / 'scene.jsonl')
    traces = records(path / 'input4.jsonl')
    ops, families = Counter(), Counter()
    pos = n = 0
    for i, (t, row, entry) in enumerate(zip(traces, scenes, entries, strict=True)):
        q = entry['source']
        assert i == entry['variantIndex'] and t['id'] == row['id'] == entry['variant']
        assert t['parent'] == row['parent'] == q['family'] and t['writer'] == row['writer'] == q['writer']
        assert t['context'] == entry['context'] and t['context']['world'] == memory[i]
        assert t['labels'] == fingerprint(row['calls']) and t['input'] == fingerprint(row['syntax'])
        assert t['before'] == fingerprint(row['scene']) == entry['before']
        assert t['after'] == row['afterDigest'] == entry['outcome']
        assert not t['excluded'] and not t['candidates'] and 'relabel' not in t
        assert len(row['history']) == t['turns'] and t['prefix'] == len(row['calls']) - 1
        assert q['orderHash'] == fingerprint(row['sourceOrder']) and row['position98']['mask'] == q['mask']
        assert q['actions'] == [x['type'] for x in row['calls']]
        assert q['mask'] == [1.] * len(entry['gold'])
        assert [t['step'], t['operation']] == entry['gold'][-2][:2]
        for label, op in zip(entry['gold'], [*q['actions'], None], strict=True):
            assert list(gold[pos:pos + 7]) == [i, *label], ('packed target drift', i, op)
            assert menu['ops'][gold[pos + 2]] == op
            ops[op or 'STOP'] += 1
            pos += 7
        n += 1
        families[t['parent']] += 1
    assert pos == len(gold) and n == meta['rows']
    assert ops == selected['operations'] and families == selected['families']
    key = path.relative_to(RUNS).as_posix()
    entry = dict(rows=n, trace=files['input4.jsonl'], accepted=files['scene.jsonl'], packed=files['input4.npz'],
                 overlap=files['overlap.json'], metadata=files['input4.json'], encoder=meta['encoder'],
                 writer=STAGE, zone=ZONE)
    return dict(key=key, entry=entry, files=files, implementation=code_hashes())


def pack(work, replay, packs, index, check):
    assert __debug__ and index >= 0
    frozen = control()
    path = packs.resolve() / f'lane-{index}'
    assert path.is_relative_to(RUNS / STAGE)
    if not check:
        path.mkdir(parents=True, exist_ok=False)
        origin = code_hashes()
        proof = assemble(work, replay, path, index, frozen)
        assert not os.environ.get('RELABEL54')
        os.environ.update(WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_NOMINAL_SPANS='1',
                          WEBMEET_TARGETS='0', WEBMEET_ENDPOINTS='0', WEBMEET_SEGMENTS='0',
                          WEBMEET_CIRCUIT_REPLAY='0', WEBMEET_COMPOSE_KNOWLEDGE='1')
        sys.path.insert(0, str(HERE.parent))
        from fit31.prepare import prepare
        prepare('input4', path / 'scene.jsonl', path, joint=True)
        proof.update(verify_pack(path, frozen, proof))
        assert proof['implementation'] == origin
        save(path / 'proof.json', proof)
    else:
        proof = load(path / 'proof.json')
        for k, v in verify_pack(path, frozen, proof).items():
            assert proof[k] == v
        assert proof['provenance'] == proposals(work, replay, index, frozen)[0]
    print(jsonline(dict(lane=index, counts=proof['totals'], operations=proof['summary']['operations'],
                        sha256=digest(path / 'proof.json'))))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Use the interpreter with assertions enabled')
    parser = ArgumentParser(description=__doc__)
    for key in ['work', 'replay', 'packs']:
        parser.add_argument(key, type=Path)
    parser.add_argument('lane', type=int)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    pack(args.work, args.replay, args.packs, args.lane, args.check)
