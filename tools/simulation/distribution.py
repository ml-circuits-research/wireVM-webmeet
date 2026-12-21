"""Audit turn and action variety from complete supervised sessions only."""
from collections import Counter
from pathlib import Path
from hashlib import sha256
import gzip,json,sys

home=Path(__file__).resolve().parents[3]/'sop-llm-dataset/datasets/common/simulation'
output={}
for batch in ('profile-v1','live-v1','live-v2'):
    base=home/'batches'/batch
    manifest=json.loads((base/'manifest.json').read_text())
    body=gzip.decompress((base/'records.jsonl.gz').read_bytes())
    assert sha256(body).hexdigest()==manifest.get('sha256',manifest.get('digest'))
    rows=[json.loads(x) for x in body.splitlines()]
    assert len(rows)==len(manifest['reports'])
    sessions=[r.get('pack',r) for r in rows if r.get('completed',True)]
    assert all(r['accepted'] and r['split']=='train' for r in sessions)
    turns=[t for s in sessions for t in s['turns']]
    def ops(t):return tuple(x['call']['type'] for x in t['steps'])
    def personal(t):return 'tool.profile-close' in ops(t)
    def count(t):return sum(k in ('tool.profile-observe','tool.profile-infer') for k in ops(t))
    def counts(seq):return dict(sorted(Counter(seq).items()))
    replies=[t for t in turns if personal(t)]
    output[batch]=dict(rows=len(rows),whole=len(sessions),lengths=counts(len(s['turns']) for s in sessions),
        turns=len(turns),personal=len(replies),observations=sum(map(count,replies)),
        observationsPerPersonalReply=sum(map(count,replies))/len(replies),scores=counts(map(count,replies)),
        tokensByWhitespace=counts(len(t['say'].split()) for t in turns),
        personalTokensByWhitespace=counts(len(t['say'].split()) for t in replies),
        targetsByTurn=counts(i+1 for s in sessions for i,t in enumerate(s['turns']) for _ in range(len(t['steps'])+1)),
        sequences=counts(' '.join((*ops(t),'STOP')) for t in turns))
    print(batch,len(turns),len(replies),sum(map(count,replies)),sum(len(t['say'].split())<=5 for t in replies),len(output[batch]['sequences']))
path=home/'audits/distribution.json'
out=json.dumps(output,indent=2)+'\n'
if '--write' in sys.argv:
    with path.open('x') as f:f.write(out)
else:assert out==path.read_text()
