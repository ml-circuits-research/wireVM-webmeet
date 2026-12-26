"""The structure words of version 2 of execution: words that come back in at least three written requests of
starts162, outside the name slots. Any other word is encoded as a numbered placeholder (models/common/placeholders.mjs).
usage: words.py --write                 writes tests/lineage/simulation/starts162/structure-words.json
       words.py --write NAME.json LEAST the same rule on the requests of today with another least count, for a new version
A version of execution pins the hash of its list. A new list is for a new version, never for a model already fitted."""
from collections import Counter
from pathlib import Path
import hashlib, json, re, sys
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162/authored'
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
WORD = re.compile(r"[A-Za-z0-9]+(?:[-'’][A-Za-z0-9]+)*")
def met():
    """In how many written requests each lower-case word comes back, outside the name slots. One request in twelve
    is kept apart for testing."""
    seen = Counter()
    for f in sorted(batch.glob('*.jsonl')):
        for l in f.open():
            r = json.loads(l)
            if part('starts162-'+r['id']) % 12 == 0: continue
            text = ' '.join([r['text']] if 'text' in r else [s['text'] for t in r['turns'] for s in t])
            seen.update({w.lower() for w in WORD.findall(re.sub(r'\{[A-H]\}', ' ', text)) if not re.search(r'\d', w)})
    return seen
def structure(least=3):
    """Words that come back in at least three different written requests, outside the name slots. A word met once
    or twice is as much an accident of one sentence as a name is."""
    return {w for w, n in met().items() if n >= least}
words_file = Path(__file__).resolve().parents[3]/'tests/lineage/simulation/starts162/structure-words.json'
if __name__ == '__main__' and sys.argv[1:2] == ['--write']:
    # The list a model is trained and run with. models/common/encoder.mjs reads it through config.words.
    least = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    if len(sys.argv) > 2: words_file = words_file.with_name(sys.argv[2])
    assert not words_file.exists() or len(sys.argv) == 2, 'A version pins its list: write a new name'
    found = sorted(structure(least))
    words_file.write_text(json.dumps(dict(rule='lower-case words met in at least '+{3: 'three', 10: 'ten'}.get(least, str(least))+' written requests of starts162, outside the name slots; '
        'requests kept apart for testing are left out', least=least, words=found), indent=0)+'\n')
    print(len(found), 'words', hashlib.sha256(words_file.read_bytes()).hexdigest()); sys.exit()
