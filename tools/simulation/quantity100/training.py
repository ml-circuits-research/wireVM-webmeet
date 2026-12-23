"""Match retained pairs96 training rows to their original serialized SOP readings."""
import gzip
import json
from collections import Counter
from hashlib import sha256
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[2]
lineage = root / 'tests/lineage/simulation'
runs = root / 'runs'
datasets = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
parent = lineage / 'pairs96/schedule.json'
parent_hash = '47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc'


def digest(path):
    h = sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def compact(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def sha(body):
    return sha256(body).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def prior():
    assert digest(parent) == parent_hash
    doc = read(parent)
    assert doc['stage'] == 'pairs96' and doc['rows'] == 223984
    return doc


def traces(key, entry):
    path = runs/key/'input4.jsonl'
    assert digest(path) == entry['trace']
    rows = list(map(json.loads, path.open()))
    assert len(rows) == entry['rows']
    return rows


def identifier(row):
    value = row.get('input', row.get('syntax'))
    assert isinstance(value, str) and len(value) == 64
    return value


def hashes(text):
    yield sha(text.encode())
    yield sha(compact(text).encode())


def legacy_files():
    yield runs/'lexical-v1/rehearsal.jsonl'
    yield runs/'interleaved-sources/cases.jsonl'
    for name in ('consensus-v1', 'tables-v1-008', 'tables-v1-016'):
        yield datasets/name/'records.jsonl.gz'
    for name in ('conversationPlans38', 'response48'):
        yield from sorted((datasets/name).glob('*/records.jsonl.gz'))
    for name in ('stories35', 'drawPlans38', 'factsPlans38', 'drawFill39', 'name39-balanced',
                 'name39-fresh', 'rename39', 'drawSchema39', 'pairs39-revision', 'openings86-earlier',
                 *(f'pairs39-{i:02}' for i in range(8))):
        yield runs/name/'scene.jsonl'


def original(entries):
    """Inspect only training records and only keep exact hashes from the frozen schedule."""
    wanted = Counter()
    for key, entry in entries.items():
        if 'accepted' not in entry:
            wanted.update(map(identifier, traces(key, entry)))
    result, sources = {}, {}
    if not wanted:
        return result, sources
    for path in legacy_files():
        location = str(path.relative_to(root.parent))
        sources[location] = digest(path)
        with (gzip.open if path.suffix == '.gz' else open)(path, 'rb') as stream:
            for line in stream:
                doc = json.loads(line)
                cases = doc if isinstance(doc, list) else doc.get('commands', [doc])
                for case in cases:
                    if case.get('split') != 'train' or not case.get('accepted', True):
                        continue
                    turns = case['turns'] if isinstance(case.get('turns'), list) else [case]
                    for turn in turns:
                        text = turn['syntax']
                        for code in hashes(text):
                            if code in wanted:
                                assert result.setdefault(code, text) == text
    return result, sources


def ordered(key, entry, rows, sources):
    pack = runs/key
    meta = read(pack/'input4.json')
    path = runs/meta.get('selection', {}).get('scene', Path(key).name+'/scene.jsonl')
    assert digest(path) == entry['accepted'] == meta['accepted']
    sources[str(path.relative_to(root.parent))] = entry['accepted']
    lock = read(pack/'overlap.json')
    assert digest(pack/'overlap.json') == meta['overlap'] and lock['accepted'] == entry['accepted']
    blocked = set(lock['excludeParents'])
    index = 0
    for group in map(json.loads, path.open()):
        if group['parent'] in blocked:
            continue
        assert group['split'] == 'train'
        row = rows[index]
        assert all(row[k] == group[k] for k in ('id', 'parent', 'writer'))
        assert identifier(row) in hashes(group['syntax']), (key, index)
        index += 1
        yield group['syntax']
    assert index == entry['rows']


def recover(key, entry, lookup, sources):
    rows = traces(key, entry)
    if 'accepted' in entry:
        return rows, list(ordered(key, entry, rows, sources))
    missing = [i for i, r in enumerate(rows) if identifier(r) not in lookup]
    assert not missing, (key, len(missing), missing[:5])
    return rows, [lookup[identifier(r)] for r in rows]


if __name__ == '__main__':
    entries = prior()['sources']
    lookup, sources = original(entries)
    for key, entry in entries.items():
        if 'accepted' in entry:
            continue
        missing = [i for i, row in enumerate(traces(key, entry)) if identifier(row) not in lookup]
        if missing:
            print(key, 'unrecovered', len(missing), missing[:3])
    print('Distinct recovered hashes', len(lookup), 'source artifacts', len(sources))
