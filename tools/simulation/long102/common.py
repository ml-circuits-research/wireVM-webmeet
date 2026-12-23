"""Train-only archive IO for long102. Never overwrite a previous result."""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RUNS = ROOT / 'runs'
LOG = ROOT / 'tests/lineage/simulation'
DATA = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
BASE = LOG / 'blend86/schedule.json'
PIN = '919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'
REGISTER = {}


def compact(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False, allow_nan=False)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(obj):
    return sha(compact(obj).encode())


def checksum(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def check(path, expected=None):
    file = path.relative_to(ROOT.parent).as_posix()
    if file not in REGISTER:
        REGISTER[file] = checksum(path)
    if expected:
        assert REGISTER[file] == expected, file
    return path


def read(path, expected=None):
    return json.loads(check(path, expected).read_bytes())


def rows(path, expected=None):
    src = gzip.open if path.suffix == '.gz' else open
    with src(check(path, expected), 'rb') as stream:
        yield from map(json.loads, stream)


def frozen(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        assert checksum(path) == sha(data), f'{path} already contains other evidence'
    else:
        with path.open('xb') as stream:
            stream.write(data)
    return sha(data)


def write_json(path, obj):
    return frozen(path, (json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False) + '\n').encode())


def write_rows(path, items):
    payload = b''.join((compact(x) + '\n').encode() for x in items)
    if path.suffix == '.gz':
        payload = gzip.compress(payload, compresslevel=6, mtime=0)
    return frozen(path, payload)


def aggregate(rows):
    return dict(rows=len(rows), distribution=Counter(r['group'] for r in rows),
                operations=Counter(op for r in rows for op in r['operations']),
                sources=Counter(r['source'] for r in rows),
                history=Counter(len(r['roles']) for r in rows),
                families=len({r['parent'] for r in rows if r.get('parent')}),
                blank=sum(r['board'] == 'empty' for r in rows),
                weight=sum(r['weight'] for r in rows))
