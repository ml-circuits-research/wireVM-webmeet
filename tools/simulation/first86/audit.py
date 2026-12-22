"""Read the exact order74 training packs. No model, reader, test prompts or inference."""
import gzip
import json
import sys
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from context84.audit import (ROOT, ORDER, LINEAGE, RUNS, SCHEDULE_HASH, CHECKPOINT, WRITES,
                   NON_WRITES, digest, literal, read)

DATA = ROOT.parent / 'sop-llm-dataset/datasets'
BATCH = DATA / 'common/simulation/batches'
OUT = LINEAGE / 'first86'


def label(rows):
    """Classify editor effects and tool intent from active typed targets only."""
    if not rows:
        return 'stop'
    kinds = set()
    for op in rows:
        domain, code = op.split('-', 1)
        if domain == 'draw':
            assert code in WRITES | NON_WRITES
            kinds.add('boardWrite' if code in WRITES else 'boardRead')
        else:
            kinds.add(domain)
    if 'boardWrite' in kinds:
        kinds.discard('boardRead')
    return '+'.join(sorted(kinds))


def buckets():
    return {'rows': 0, 'maskedFirst': 0, 'classes': Counter(), 'first': Counter(),
            'massFirst': Counter(), 'marks': Counter()}


def record(bucket, labels, first, scaled, marks):
    bucket['rows'] += 1
    bucket['maskedFirst'] += first == 'masked'
    bucket['classes'][labels] += 1
    bucket['first'][first] += 1
    if first != 'masked':
        bucket['massFirst'][first] += scaled
    bucket['marks'].update(marks)


def load_archive(kind, hash_, exclude=()):
    src = BATCH / kind / 'records.jsonl.gz'
    assert digest(src) == hash_
    result = {}
    for line in gzip.open(src):
        row = json.loads(line)
        assert row['split'] == 'train'
        if row['accepted'] and row['parent'] not in exclude:
            assert len(row['turns']) == 1 and not row['policyUsed']
            t = row['turns'][0]
            result[row['id'] + '#0'] = (row['parent'], t['say'], [c['type'].removeprefix('tool.') for c in t['calls']])
    return result


def world_key(ids, atoms, boundaries):
    # Hash the complete wire features, including lengths and position addresses.
    return sha256(b''.join(int(b - a).to_bytes(4, 'little') + atoms[a:b].tobytes()
                           for a, b in zip(boundaries[ids], boundaries[ids + 1], strict=True))).hexdigest()


def browser_blank():
    folder = RUNS / 'live50/entry'
    pack = folder / 'input4.npz'
    assert digest(pack) == read(LINEAGE / 'response48/interactive.json')['entry']['packed']
    with np.load(pack, allow_pickle=False) as z:
        assert z['memory'][0] == 3
        atoms, ids, boundaries = z['atoms'], z['wire'][:3], np.r_[0, z['sizes'].cumsum()]
        assert list(atoms[boundaries[ids], 1]) == [literal('draw.' + t) for t in ('revision', 'history', 'layout')]
        return world_key(ids, atoms, boundaries)


def census():
    schedule = read(ORDER / 'schedule.json')
    manifest = RUNS / 'mass38' / (CHECKPOINT + '.json')
    model = read(manifest)
    audit = read(ORDER / 'audit.json')['archives']['wireVSS']
    assert digest(manifest) == audit['manifest'] and model['sha256'] == audit['archive']
    assert digest(ORDER / 'schedule.json') == SCHEDULE_HASH == model['params']['relabel']
    assert set(schedule['sources']) == set(model['coverage'])
    blank = browser_blank()
    entry = read(LINEAGE / 'response48/interactive.json')['entry']
    facts = read(LINEAGE / 'conversationPlans38/knowledge.json')
    archives = {**load_archive('response48/entry', entry['source'], entry['quarantine']),
                **load_archive('conversationPlans38/knowledge', facts['accepted'])}
    seen = {}
    totals, by_context, by_zone = buckets(), defaultdict(buckets), defaultdict(buckets)
    archive_counts, origins = defaultdict(Counter), Counter()
    checks = Counter()
    classes = [literal('draw.' + t) for t in ('node', 'group', 'edge', 'bar')]
    speakers = {literal(k): k[0] for k in ('user', 'assistant')}
    for name, info in schedule['sources'].items():
        root = RUNS / name
        trace, pack = root / 'input4.jsonl', root / 'input4.npz'
        meta = read(root / 'input4.json')
        proof = model['coverage'][name]
        assert digest(trace) == proof['trace'] == info['trace'] == meta['trace']
        assert meta['rows'] == info['rows'] == proof['rows']
        if 'packed' in info:
            assert digest(pack) == info['packed']
            checks['pinnedPacks'] += 1
        if not meta['rows']:
            assert not trace.stat().st_size and proof['decisions'] == 0
            continue
        scale = np.ones(meta['rows'])
        if 'weights' in info:
            weight = LINEAGE / info['weightFile']
            assert digest(weight) == info['weights']
            scale = np.fromfile(weight, dtype='<f4')
            assert len(scale) == meta['rows'] and (scale > 0).all()
        ops = [(op or 'STOP').removeprefix('tool.') for op in meta['menu']['ops']]
        with np.load(pack, allow_pickle=False) as z:
            assert not z['dev'].any()
            lens, wire, gold, mem, sizes, atoms = (z[k] for k in ('lens','wire','gold','memory','sizes','atoms'))
            keep = z['mask'] > 0 if 'mask' in z else np.ones(len(gold), bool)
        assert Counter(meta['menu']['ops'][k] or 'STOP' for k in gold[keep, 2]) == proof['operations']
        assert int((~keep).sum()) == proof['masked'] and len(gold) == proof['decisions']
        checks['decisions'] += len(gold)
        checks['masked'] += proof['masked']
        checks['nonemptyPacks'] += 1
        assert len(lens) == info['rows'] and lens.sum() == len(wire)
        cuts = np.r_[0, np.flatnonzero(np.diff(gold[:, 0])) + 1, len(gold)]
        starts, offsets = lens.cumsum() - lens, np.r_[0, sizes.cumsum()]
        tags = atoms[offsets[:-1], 1]
        channel = tags == literal('channel.turn')
        content = np.isin(tags, classes)
        assert len(cuts) == len(lens)+1
        with trace.open('rb') as f:
            for i, (line, begin, n) in enumerate(zip(f, starts, mem, strict=True)):
                row = json.loads(line)
                ctx = row.get('context', row)
                assert ctx['condition'] == 'input4' and ctx['world'] == n
                roles = ''.join(v[0] for v in ctx['turns'])
                assert bool(roles) == bool(ctx['history'])
                a, b = cuts[i:i+2]
                assert gold[a,0] == i and not gold[b-1,2] and keep[b-1]
                prefix = wire[begin:begin+gold[a,1]]
                turns = prefix[channel[prefix]]
                assert ''.join(speakers[int(atoms[offsets[t]+4,1])] for t in turns) == roles + 'u'
                world = prefix[:n]
                empty = not content[world].any()
                if roles:
                    state = 'later' if 'u' in roles else 'preset'
                    state += 'Empty' if empty else 'Populated'
                else:
                    state = 'firstPopulated'
                    if empty:
                        state = 'firstBlank' if n == 3 and world_key(world, atoms, offsets) == blank else 'firstOtherEmpty'
                chosen = [ops[k] for k in gold[a:b-1,2][keep[a:b-1]]]
                first = ops[gold[a,2]] if keep[a] else 'masked'
                kind = label(chosen)
                flags = set()
                if 'draw-node' in chosen:
                    flags.add('createsNode')
                if 'knowledge-find' in chosen:
                    flags.add('findsFact')
                if 'profile-ask' in chosen:
                    flags.add('asksProfile')
                if 'boardWrite' in kind:
                    flags.add('boardWrite')
                if any(k.startswith('draw-') for k in chosen):
                    flags.add('anyDiagramCall')
                zone = info.get('zone', 'refresh' if name in schedule['refreshed'] else 'earlier')
                uid = row.get('id')
                if uid in archives:
                    parent, text, expected = archives[uid]
                    assert uid not in seen and expected == chosen and keep[a:b].all()
                    seen[uid] = state
                    category = 'knowledge' if parent.startswith('knowledge.') else parent.split('.')[-1]
                    flags.add(category + 'Source')
                    archive_counts[category][state] += 1
                    origins[(category, name)] += 1
                for bucket in [totals, by_context[state], by_zone[zone + '/' + state]]:
                    record(bucket, kind, first, float(scale[i]), flags)
    assert totals['rows'] == schedule['rows'] == 189560
    assert checks['decisions'] == audit['decisionsPerPass']
    assert checks['masked'] == audit['maskedPerPass']
    checked = {}
    for group, counts in archive_counts.items():
        selected = [(uid,t) for uid,t in archives.items() if
                    ('knowledge' if t[0].startswith('knowledge.') else t[0].split('.')[-1]) == group]
        checked[group] = {'approved':len(selected), 'included':counts,
                          'uniqueMessagesUsed':len({t[1] for uid,t in selected if uid in seen}),
                          'sources':{k:v for (g,k),v in origins.items() if g == group}}
    for group in [totals, *by_context.values(), *by_zone.values()]:
        group['massFirst'] = {k:round(v, 4) for k,v in group['massFirst'].items()}
    return dict(checkpoint=CHECKPOINT, weights=audit['archive'], schedule=SCHEDULE_HASH,
                blankWorld=blank, checks=checks, all=totals, context=by_context, zone=by_zone,
                archived=checked, archivedNotFound=sorted(set(archives) - seen.keys()))


if __name__ == '__main__':
    assert sys.argv[1:] in ([], ['--write'])
    outfile = OUT / 'training.json'
    report = census()
    print(report['checks'], report['archived'], len(report['archivedNotFound']))
    for state, counts in report['context'].items():
        print(state, counts['rows'], dict(counts['marks']))
    body = json.dumps(report, sort_keys=True, indent=2) + '\n'
    if sys.argv[1:] and not outfile.exists():
        with outfile.open('x') as f:
            f.write(body)
    assert outfile.read_text() == body
