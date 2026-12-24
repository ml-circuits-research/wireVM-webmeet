"""store-converted.py CONVERT_FOLDER: the rows written by convert.sh, into batch repair112 of sop-llm-dataset.
Each NAME.read.jsonl (every row read again, whether it packs for a version or not) is stored as
converted/NAME.jsonl.gz, with its hashes and rows under "converted" in manifest.json. Run again after another
source is converted: files already stored with the same text are left as they are."""
from pathlib import Path
import gzip, hashlib, json, sys
folder = Path(sys.argv[1])
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/repair112'
out = batch/'converted'; out.mkdir(exist_ok=True)
manifest = json.loads((batch/'manifest.json').read_text())
stored = manifest.setdefault('converted', {})
sha = lambda b: hashlib.sha256(b).hexdigest()
for path in sorted(folder.glob('*.read.jsonl')):
    name = path.name[:-len('.read.jsonl')]
    # A source still being read has no check file yet.
    if not (folder/f'{name}.kept.jsonl').exists() or not path.stat().st_size: continue
    text = path.read_bytes(); key = f'converted/{name}.jsonl.gz'
    if stored.get(key, {}).get('plainSha256') == sha(text): continue
    with open(out/f'{name}.jsonl.gz', 'wb') as raw, gzip.GzipFile(fileobj=raw, mode='wb', compresslevel=9, mtime=0) as z: z.write(text)
    stored[key] = dict(sha256=sha((out/f'{name}.jsonl.gz').read_bytes()), rows=text.count(b'\n'), plainSha256=sha(text),
                       source=name.replace('-', '/', 1) if name != 'factsPlans38' else 'factsPlans38/accepted.jsonl.gz')
    print(key, stored[key]['rows'], 'rows', round((out/f'{name}.jsonl.gz').stat().st_size/2**20, 2), 'MiB')
(batch/'manifest.json').write_text(json.dumps(manifest, indent=1)+'\n')
print('converted files', len(stored), 'rows', sum(v['rows'] for v in stored.values()))
