"""The structure words of version 3 of execution: words met outside names in at least three different written
requests of the training text. Any other word is encoded as a numbered placeholder (models/common/placeholders.mjs).
Training text: the written requests of starts162 that are trained on, outside their name slots, and every message of
the batch repair112, without the words of the labels on its drawing before or after.
usage: words.py --write     writes tests/lineage/simulation/starts162/structure-words-wide.json and prints its hash
A version of execution pins the hash of its list. A new list is for a new version, never for a model already fitted.
The list of version 2, structure-words.json, came from the written requests of starts162 alone, by the same rule."""
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import gzip, hashlib, json, re, sys
batches = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches'
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
WORD = re.compile(r"[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*")
plain = lambda text: {w.lower() for w in WORD.findall(text) if not re.search(r'\d', w)}

def written():
    # One request in twelve is kept apart for testing.
    found = {}
    for f in sorted((batches/'starts162/authored').glob('*.jsonl')):
        for l in f.open():
            r = json.loads(l)
            if part('starts162-'+r['id']) % 12 == 0: continue
            text = ' '.join([r['text']] if 'text' in r else [s['text'] for t in r['turns'] for s in t])
            found['starts162-'+r['id']] = plain(re.sub(r'\{[A-H]\}', ' ', text))
    return found

def executed(path):
    # Words of each message outside the labels of its own drawing, gathered by the written request it comes from.
    found = {}
    for l in gzip.open(path, 'rt'):
        r = json.loads(l)
        labels = {w for key in ('scene', 'after') for o in (r.get(key) or {}).get('objects', []) if o.get('label') for w in plain(o['label'])}
        found.setdefault(str(r.get('parent') or r['id']), set()).update(plain(r.get('say') or '')-labels)
    return found

def structure(least=3):
    seen = Counter(); requests = written()
    with ProcessPoolExecutor(10) as pool:
        for found in pool.map(executed, sorted((batches/'repair112/episodes').glob('*.jsonl.gz'))):
            for parent, words in found.items(): requests.setdefault(parent, set()).update(words)
    for words in requests.values(): seen.update(words)
    return {w for w, n in seen.items() if n >= least}, len(requests)

words_file = Path(__file__).resolve().parents[3]/'tests/lineage/simulation/starts162/structure-words-wide.json'
if __name__ == '__main__' and sys.argv[1:] == ['--write']:
    found, requests = structure()
    words_file.write_text(json.dumps(dict(rule='lower-case words without a digit, met outside names in at least three written requests of the training '
        'text: starts162 (requests kept apart for testing left out) and the batch repair112', least=3, requests=requests, words=sorted(found)), indent=0)+'\n')
    print(len(found), 'words from', requests, 'written requests', hashlib.sha256(words_file.read_bytes()).hexdigest())
