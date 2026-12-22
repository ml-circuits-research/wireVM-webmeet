"""Reconstruct profile score labels from packed input4 gold. No model runs."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile
import gzip
import json
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
DATA = ROOT.parent / 'sop-llm-dataset'
BATCHES = DATA / 'datasets/common/simulation/batches'
OUT = ROOT / 'tests/lineage/simulation/lookup41'
INTERRUPTED = Path('/dev/shm/interrupted39')
MENU = json.loads((OUT.parent / 'product38/menu.json').read_bytes())
OPS = [x['op'] for x in MENU['operations']]
SCORE_OPS = ('tool.profile-observe', 'tool.profile-infer')
SLOTS = {k: [s['key'] for s in MENU['operations'][OPS.index(k)]['slots']] for k in SCORE_OPS}
AXES = {a['id']: [a['low'], a['name']] for section in json.loads(
    (DATA / 'worlds/profiling/discovery/axes.json').read_bytes()) for a in section['axes']}


def digest(path):
    with path.open('rb') as f:
        h = sha256()
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def checksum(x):
    raw = x if isinstance(x, str) else json.dumps(x, separators=(',', ':'), ensure_ascii=False)
    return sha256(raw.encode()).hexdigest()


def archive(path):
    with gzip.open(path) as f:
        yield from map(json.loads, f)


def path_for(name):
    return (INTERRUPTED if name == 'interrupted39' else ROOT / 'runs' / name) / 'input4'


def exchange_turns(groups):
    for name in groups:
        for doc in archive(BATCHES / name / 'records.jsonl.gz'):
            assert doc['accepted'] and doc['split'] == 'train'
            for t in doc['turns']:
                yield t['open']['axis'], t['say'], t['syntax'], [s['call'] for s in t['steps']]


def conversation(name, expected=None):
    path = BATCHES / 'conversationPlans38' / name / 'records.jsonl.gz'
    if expected:
        assert digest(path) == expected
    for doc in archive(path):
        if not doc['accepted']:
            continue
        assert doc['split'] == 'train' and not doc['policyUsed']
        for i, t in enumerate(doc['turns']):
            before = doc['turns'][i - 1]['after'] if i else doc['initial']
            opened = [q for q in before['profile']['questions'] if q['status'] is None]
            assert len(opened) <= 1
            yield (doc['id'], i), (opened[0]['axis'] if opened else None, t['say'], t['syntax'], t['calls'])


def aligned(name):
    """Align by archived transaction ID and verify the exact syntax and typed call list."""
    prefix = path_for(name)
    meta = json.loads(prefix.with_suffix('.json').read_bytes())
    trace = prefix.with_suffix('.jsonl')
    assert digest(trace) == meta['trace']
    rows = list(map(json.loads, trace.read_bytes().splitlines()))
    if name == 'exchanges-v1':
        src = list(exchange_turns(['consensus-v1', 'tables-v1-008', 'tables-v1-016']))
        assert len(src) == meta['turns'] == 1372
        data = enumerate(src)
        replay = (OUT.parent / 'interleaved/interleaved.jsonl').read_bytes()
        assert checksum(list(map(json.loads, replay.splitlines()))) == meta['interrupt']
        replies = [e for doc in map(json.loads, replay.splitlines()) for e in doc['events'] if e['kind'] == 'reply']
        assert len(replies) + 510 == len(src)
    elif name == 'interrupted39':
        receipts = INTERRUPTED / 'receipts.jsonl.gz'
        assert digest(receipts) == meta['accepted']
        records = {x['id']: x for x in archive(receipts)}
        assignments = {x['id']: x['visitor'] for x in archive(BATCHES / 'interrupted39/assignments.jsonl.gz')}
        sources = {k: dict(conversation(k)) for k in ['infer', 'neutral', 'refusal']}
        def interrupted(i, row):
            rec, visitor = records[row['doc']], assignments[row['doc']]
            assert rec['admitted'] and rec['trace'] == row and row['turns'] == 2
            item = sources[visitor['file']][visitor['id'], 1]
            assert item[0] == rec['axis']
            return i, item
        data = (interrupted(i, r) for i, r in enumerate(rows))
    else:
        key = name.split('/')[-1]
        expected = meta['accepted']
        if key == 'observeFast':
            parity = json.loads((OUT.parent / 'conversationPlans38/parity.json').read_bytes())
            assert all(x['encoded'] == meta['packed'] and x['trace'] == meta['trace'] for x in parity)
            assert parity[1]['compressed'] == expected and parity[0]['decoded'] == parity[1]['decoded']
            expected = parity[0]['compressed']
            key = 'observe'
        src = dict(conversation(key, expected))
        data = ((i, src[r['doc'], r['turns']]) for i, r in enumerate(rows))
    for i, (axis, text, syntax, calls) in data:
        r = rows[i]
        assert checksum(syntax) == r.get('input', r.get('syntax')), (name, i)
        if name == 'exchanges-v1' and i >= 510:
            # Detours can renumber question and evidence pointers. The historical
            # replay stores their rebased digest. Check actual score slots below.
            assert replies[i-510]['calls'] == r['labels'], (name, i)
        else:
            assert checksum(calls) == r['labels'], (name, i)
        if 'message' in r:
            assert checksum(text) == r['message']
        yield i, axis, text, syntax, calls


def decode(menu, row):
    op = menu['ops'][int(row[2])]
    assert menu['slots'][int(row[2])] == SLOTS[op]
    args = {}
    for key in ['axis', 'score']:
        code = int(row[3 + SLOTS[op].index(key)])
        assert 0 <= code < menu['constants']
        item = MENU['constants'][code]
        assert item['type'] == 'profile.' + key
        args[key] = item['id']
    return op, args


def packed(name, expected):
    prefix = path_for(name)
    meta = json.loads(prefix.with_suffix('.json').read_bytes())
    menu = meta['menu']
    assert menu['ops'][1:] == OPS[1:] and menu['constants'] == len(MENU['constants'])
    trace = digest(prefix.with_suffix('.jsonl'))
    assert trace == meta['trace']
    with np.load(prefix.with_suffix('.npz'), allow_pickle=False) as z:
        assert not z['dev'].any()
        lens, gold = z['lens'], z['gold']
        active = z['mask'] > 0 if 'mask' in z else np.ones(len(gold), bool)
    counts = Counter(menu['ops'][k] or 'STOP' for k in gold[active, 2])
    report = dict(trace=trace, rows=len(lens), decisions=len(gold), masked=int((~active).sum()),
                  gold=sha256(gold.tobytes()).hexdigest(), active=sha256(active.tobytes()).hexdigest())
    if expected is not None:
        assert counts == expected['operations'], name
        for key in ('trace', 'rows', 'decisions', 'masked'):
            assert report[key] == expected[key]
    if not any(k in counts for k in SCORE_OPS):
        return lens, report, []
    verified = {i: (a, calls) for i, a, _, _, calls in aligned(name)}
    labels = []
    start = np.cumsum(np.bincount(gold[:, 0])) - np.bincount(gold[:, 0])
    for j, row in enumerate(gold):
        if menu['ops'][row[2]] not in SCORE_OPS:
            continue
        i = int(row[0])
        step = int(j - start[i])
        assert active[j]
        op, args = decode(menu, row)
        asked, calls = verified[i]
        assert op == calls[step]['type'] and args.items() <= calls[step]['args'].items()
        axis = args['axis'].split('.')[1]
        score = int(args['score'].split('.')[1])
        assert axis in AXES and 1 <= score <= 5
        labels.append((name, i, j, step, op, axis, asked, score))
    return lens, report, labels


def tally(labels):
    out = {}
    for op in SCORE_OPS:
        c = Counter(label[-1] for label in labels if label[4] == op)
        out[op] = dict(scores=[c[i] for i in range(1, 6)], low=c[1]+c[2], middle=c[3], high=c[4]+c[5])
    return out


def group(labels):
    return {key: tally([r for r in labels if relation(r) == key]) for key in ('asked', 'other', 'noOpenQuestion')}


def relation(row):
    return 'noOpenQuestion' if row[6] is None else 'asked' if row[5] == row[6] else 'other'


def parent_metadata():
    rows, runs = {}, {}
    for mode, context in [('toolVSS', 'sum'), ('wireVSS', 'copied')]:
        base = ROOT / 'models' / mode / 'weights/candidates'
        chain = {}
        for stage, folder, stem in [('refit100', 'refit-100', 'refit100-' + context),
                                    ('gain100', 'gain-100', 'gain100-' + context),
                                    ('input4', 'exchanges-v1', 'input4-' + context),
                                    *((k, 'mass38', 'mass38-' + k + '-731') for k in ['querybase','query','pairs'])]:
            source = base / folder / (mode + '-' + stem + '.zip')
            meta = json.loads(source.with_suffix('.json').read_bytes())
            assert digest(source) == meta['sha256']
            with ZipFile(source) as z:
                manifest = json.loads(z.read('manifest.json'))
            params = manifest['simulation']
            assert params == meta['params']
            entry = dict(archive=str(source.relative_to(ROOT)), sha256=meta['sha256'], source=params['source'],
                         inputProjection=manifest.get('inputProjection'), tables=sorted(params.get('tableShas', {})),
                         passes=params.get('passes'), tensors={k: manifest['tensors'][k]['shape'] for k in
                         ('words.weight','lexical.weight','current.weight','gain.weight','binding.weight') if k in manifest['tensors']})
            if stage == 'gain100':
                stride = max(len(x['slots']) for x in MENU['operations'])
                entry['gains'] = {op: meta['log']['gains'][OPS.index(op)*stride+SLOTS[op].index('score')] for op in SCORE_OPS}
            if stage in ('querybase','query','pairs'):
                schedule = (meta['coverage'], params['schedule'], params['passes'], params['seed'])
                assert runs.setdefault(stage, schedule) == schedule
            chain[stage] = entry
        for k, old in [('gain100','refit100'),('querybase','input4'),('query','querybase'),('pairs','query')]:
            assert chain[k]['source'] == chain[old]['sha256']
        rows[mode] = chain
    return rows, runs


def check_schedule(schedule, lens):
    coverage, hashes, passes, seed = schedule
    generator = np.random.default_rng(seed)
    assert passes == len(hashes)
    for expected in hashes:
        batches = []
        for k, name in enumerate(coverage):
            index = generator.permutation(len(lens[name]))
            index = index[np.argsort(lens[name][index] // 48, kind='stable')]
            batches.extend((k, index[i:i+24].tolist()) for i in range(0, len(index), 24))
        generator.shuffle(batches)
        assert sha256(json.dumps(batches, sort_keys=True).encode()).hexdigest() == expected
    return hashes


def save(name, payload):
    path = OUT / name
    if path.exists():
        assert path.read_bytes() == payload
    else:
        with path.open('xb') as file:
            file.write(payload)


def audit():
    lineage, schedules = parent_metadata()
    packs, lengths, labels = {}, {}, {}
    for key, expected in [*schedules['pairs'][0].items(), ('interrupted39', None)]:
        lengths[key], packs[key], labels[key] = packed(key, expected)
        if labels[key]:
            packs[key].update(all=tally(labels[key]), relation=group(labels[key]))
    cumulative = []
    stages = {}
    for stage, schedule in schedules.items():
        hashes = check_schedule(schedule, lengths)
        examples = [row for key in schedule[0] for row in labels[key]]
        cumulative.extend(examples * len(hashes))
        stages[stage] = dict(schedules=hashes, perPass=tally(examples), complete=tally(examples * len(hashes)))
    full = [x for k in schedules['pairs'][0] for x in labels[k]]
    domains = dict(pairs=full, interrupted39=labels['interrupted39'])
    index = ['source\tturn\tgoldIndex\tstep\top\taxis\tquestionAxis\tscore\trelation']
    for rows in domains.values():
        for x in rows:
            index.append('\t'.join(map(str, (*x, relation(x)))))
    by_axis = {name: {a: dict(low=lo, high=hi, asked=tally([r for r in rows if r[6] == a and r[5] == a]),
                     other=tally([r for r in rows if r[5] == a and r[6] != a])) for a,(lo,hi) in AXES.items()}
               for name,rows in domains.items()}
    report = dict(lineage=lineage, packed=packs, stages=stages, cumulativeMass38=tally(cumulative),
                  relation={k: group(v) for k,v in domains.items()}, byAxis=by_axis)
    save('profile-labels.tsv.gz', gzip.compress(('\n'.join(index)+'\n').encode(), mtime=0))
    save('profile-audit.json', (json.dumps(report, indent=2)+'\n').encode())
    print(json.dumps({k: report[k] for k in ['stages','cumulativeMass38','relation']}))


if __name__ == '__main__':
    audit()
