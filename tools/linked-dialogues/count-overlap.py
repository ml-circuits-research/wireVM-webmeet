"""Audit the new count-only training proposals against the frozen pattern partition."""
from pathlib import Path
import gzip,json,sys
from hashlib import sha256
root=Path(__file__).resolve().parents[3]
scripts=root/'nlu-demo/benchmarks/webmeet/scripts/continuity'
sys.path.insert(0,str(scripts))
from unseen import load_pattern,hashed
pattern=load_pattern()
dataset=root/'sop-llm-dataset/datasets/diagram'
panel=scripts.parents[1]/'results/continuity/unseen/split.jsonl.gz'
dev={json.loads(line)[-1] for line in gzip.open(panel,'rt')}
def rows(name):
    return [json.loads(line) for line in (dataset/name/'verified/verified.jsonl').read_text().splitlines()]
old={hashed(pattern(r['text'])) for g in rows('linked-dialogues-v1') for r in g}
patterns={}
for g in rows('counted-shapes-v1'):
    assert all(r['split']=='train' and r['session']==g[0]['session'] for r in g)
    patterns[g[0]['session']]=[hashed(pattern(r['text'])) for r in g]
def hits(known):
    return {k:[i for i,p in enumerate(ps) if p in known] for k,ps in patterns.items() if known.intersection(ps)}
print(json.dumps(dict(development=sha256(panel.read_bytes()).hexdigest(),sessions=len(patterns),
    turns=sum(map(len,patterns.values())),distinctPatterns=len(set().union(*patterns.values())),
    developmentMatches=hits(dev),otherSupplementMatches=hits(old)),indent=2))
