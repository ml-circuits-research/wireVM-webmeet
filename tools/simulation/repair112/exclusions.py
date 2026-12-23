"""Deny exact normalized copies of visible requests and their isolated bodies.

Only the digests flow to the optional consistency experiment. No development
target, trace, board or prompt is exported. No changes to existing split locks.
"""
import gzip
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from rectangle108.collect import blend, checked, digest, document, read, runs, sha

path = runs / 'rectangle108/order108-full/cache'
visible, index = blend.public_messages()
assert visible == read(runs/'rectangle108/overlap.json')['files']
exclude = set(index)
files = dict(visible)
ids = set()
for i in range(120):
    source = path/f'part-{i}.grade.jsonl.gz'
    files[str(source.relative_to(runs))] = digest(source)
    with gzip.open(source) as f:
        for line in f:
            item = json.loads(line)
            assert item['id'] not in ids
            ids.add(item['id'])
            for value in (item.get('message') or {}).values():
                if value:
                    assert isinstance(value, str)
                    exclude.add(sha(blend.normalized(value).encode()))
assert len(ids) == 2767
data = dict(version=1, hashes=sorted(exclude), files=files)
out = runs/'consistency114/exclusions.json'
out.parent.mkdir(exist_ok=True)
lock = checked(out, document(data), out.exists())
print('Public hashes',len(index),'All hashes', len(exclude),'Output',lock)
