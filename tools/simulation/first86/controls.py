"""Offline provenance of blank openings and eligibility of the train-only knowledge supplement."""
from collections import Counter
import csv
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import sys
from urllib.parse import unquote

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from context84.audit import ROOT, ORDER, LINEAGE, RUNS, SCHEDULE_HASH, digest, read

DATA = ROOT.parent / 'sop-llm-dataset/datasets'
BATCH = DATA / 'common/simulation/batches'
OUT = LINEAGE / 'first86'


def guide(schedule):
    src = BATCH / 'contrasts74/revision77'
    plan_hash = read(src / 'allocation.json')['sha256']
    h = sha256()
    assignments = {}
    with gzip.open(src / 'plans.jsonl.gz') as stream:
        for raw in stream:
            h.update(raw)
            p = json.loads(raw)
            if p['zone'] == 'F' and p['split'] == 'train':
                assignments[p['id']] = p['guide']['opening']
    assert h.hexdigest() == plan_hash
    scene = RUNS / 'order74-F-contrast/scene.jsonl'
    pack = RUNS / 'mass38/order74-F-contrast'
    meta = schedule['sources']['mass38/order74-F-contrast']
    assert digest(scene) == meta['accepted'] and not read(pack / 'overlap.json')['excludeParents']
    assert digest(pack / 'input4.jsonl') == meta['trace']
    actual = Counter()
    tracked = set()
    with scene.open('rb') as rows, (pack / 'input4.jsonl').open('rb') as trace:
        for raw, packed in zip(rows, trace, strict=True):
            r = json.loads(raw)
            assert r['id'] == json.loads(packed)['id'] and r['situation'] not in tracked
            assert r['split'] == 'train' and not r['history'] and r['sourceOrder']
            assert r['calls'][0]['type'] == 'tool.draw-node'
            actual[assignments[r['situation']]] += 1
            tracked.add(r['situation'])
    assert len(tracked) == meta['rows']
    return {'plans':plan_hash,'scenes':meta['accepted'],'assigned':Counter(assignments.values()),'used':actual}


def archives(schedule, census):
    duplicates = read(LINEAGE / 'relabel57/duplicates.json')
    omitted = {r['omit'] for r in duplicates if r['source'] == 'live50/entry'}
    assert sorted(omitted) == census['archivedNotFound']
    included = Counter()
    hashes = {}
    first_turns = {}
    for key in ['flows','returns','knowledge']:
        raw = BATCH / 'conversationPlans38' / key / 'records.jsonl.gz'
        hashes[key] = digest(raw)
        assert hashes[key] == read(LINEAGE / 'conversationPlans38' / (key+'.json'))['accepted']
        with gzip.open(raw) as src:
            for line in src:
                row = json.loads(line)
                assert row['split'] == 'train'
                if row['accepted']:
                    first_turns[row['id']+'#0'] = key, row['turns'][0]['calls']
    for key, state in schedule['sources'].items():
        if not key.startswith('trunk59/') or not state['rows']:
            continue
        src = RUNS / key
        assert digest(src / 'input4.jsonl') == state['trace']
        ops = read(src / 'input4.json')['menu']['ops']
        with np.load(src / 'input4.npz',allow_pickle=False) as z:
            gold = z['gold']
            keep = z['mask'] > 0 if 'mask' in z else np.ones(len(gold), bool)
        indices = np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1]
        with (src / 'input4.jsonl').open('rb') as rows:
            for i, raw in zip(indices, rows, strict=True):
                op = ops[gold[i,2]]
                if op not in ('tool.knowledge-find','tool.profile-ask'):
                    continue
                row = json.loads(raw)
                ctx = row.get('context',row)
                if ctx['turns']:
                    continue
                assert keep[i] and ctx['world'] == 3
                if key == 'trunk59/s1/bound54-exchanges-v1':
                    assert op == 'tool.knowledge-find'
                    included['exchanges-v1'] += 1
                elif key == 'trunk59/s1/live50-entry':
                    assert op == 'tool.profile-ask'
                    included['response48/entry'] += 1
                else:
                    origin, calls = first_turns[row['id']]
                    assert row['key'] == 'conversationPlans38/'+origin
                    assert row['origin'] == 'opening' and op == calls[0]['type']
                    included[row['key']] += 1
    starts = census['context']['firstBlank']['first']
    assert included['exchanges-v1']+included['conversationPlans38/knowledge'] == starts['knowledge-find']
    assert sum(included.values()) == starts['profile-ask'] + starts['knowledge-find']
    return {'firstLabelsByOrigin':included, 'archiveHashes':hashes, 'entryDuplicateIds':len(omitted)}


def supplement(schedule):
    split = read(ROOT / 'models/splits.json')
    assert 'knowledge' in split['supplements'] and 'sop-llm-dataset/datasets/*/joint-v1' in split['excluded']
    menu = LINEAGE / 'product38/menu.json'
    assert digest(menu) == schedule['menu']
    values = {w['id'] for w in read(menu)['constants']}
    src = DATA / 'knowledge/assistant/editor-capabilities-v1/knowledge'
    manifest = src / 'manifest.csv'
    assert digest(manifest) == read(ROOT / 'models/common/training/sources.json')['supplements']['knowledge']
    train, selected = Counter(), Counter()
    sessions, subjects, prompts = set(), set(), set()
    shapes = Counter()
    with manifest.open() as f:
        for part in csv.DictReader(f):
            if part['split'] != 'train':
                continue
            raw = gzip.decompress((src / part['path']).read_bytes())
            assert sha256(raw).hexdigest() == part['sha256']
            rows = list(csv.DictReader(io.StringIO(raw.decode())))
            assert len(rows) == int(part['rows'])
            for r in rows:
                assert r['split'] == 'train'
                sessions.add(r['session'])
                train[r['turn']+'/'+r['op']] += 1
                if r['turn'] != '0' or r['op'] == 'store':
                    continue
                t1, find, q, s, t2, get, batch, field, direction = r['calls'].split()
                assert [t1,find,t2,get,batch] == ['@t1','tool.knowledge-find','@t2','tool.knowledge-get','batch=$batch.t1']
                assert q.startswith('query=$literal.') and r['expected']
                subject = unquote(q.removeprefix('query=$literal.').replace('_','%'),errors='strict')
                assert r['text'].count(subject) == 1 and r['text'] not in prompts
                # Count literal-substitution frames as a diversity diagnostic only.
                shapes[r['text'].replace(subject, '{}')] += 1
                subjects.add(subject)
                prompts.add(r['text'])
                refs = [e.split('$',1)[1] for e in (s,field,direction)]
                assert set(refs) <= values
                selected[' '.join(refs)] += 1
    known = set()
    with gzip.open(BATCH / 'conversationPlans38/knowledge/records.jsonl.gz') as archive:
        for line in archive:
            row = json.loads(line)
            if row['accepted']:
                known.add(row['turns'][0]['say'])
    return dict(manifest=digest(manifest), trainRows=train, sessions=len(sessions),
                initialFactRequests=len(prompts), distinctSubjects=len(subjects),
                typedSignatures=selected, literalFrames=len(shapes), frameSizes=sorted(shapes.values(), reverse=True),
                exactMatchesWith118=len(known & prompts))


if __name__ == '__main__':
    assert sys.argv[1:] in ([], ['--write'])
    outfile = OUT / 'controls.json'
    schedule = read(ORDER / 'schedule.json')
    coverage = read(OUT / 'training.json')
    assert digest(ORDER / 'schedule.json') == SCHEDULE_HASH == coverage['schedule']
    report = dict(schedule=SCHEDULE_HASH, coverage=digest(OUT / 'training.json'),
                  zoneF=guide(schedule), sources=archives(schedule, coverage), candidates=supplement(schedule))
    body = json.dumps(report, sort_keys=True, indent=2) + '\n'
    if sys.argv[1:] and not outfile.exists():
        with outfile.open('x') as f:
            f.write(body)
    assert outfile.read_text() == body
    print(body)
