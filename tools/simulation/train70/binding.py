"""Which requested colours and targets appeared together in actual model decisions?"""
from collections import Counter
from pathlib import Path
import gzip
import json
import sys
from hashlib import sha256

base = Path(__file__).resolve().parents[3]/'tests/lineage/simulation/lookup41'
fixture = (base/'transfer.jsonl').read_bytes()
assert sha256(fixture).hexdigest() == 'e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170'
cases = {r['id']:r for r in map(json.loads,fixture.splitlines())}
for stage in sys.argv[1:]:
    for mode in (['wireVSS','toolVSS'] if stage in ('trunk59','align66') else ['wireVSS']):
        name = mode+'-'+stage+'-transfer'
        body = gzip.decompress((base/(name+'.jsonl.gz')).read_bytes())
        log = list(map(json.loads,body.splitlines()))
        assert list(cases)==[r['id'] for r in log]
        groups = {}
        for row in log:
            case = cases[row['id']]
            own = row['base']
            goals = case['goals']
            # Analyze only requests that consist entirely of one to three colour edits.
            if any(g['action']!='colour' for g in goals):
                continue
            gold = [('obj'+str(g['target']+1),'literal.'+g['value']) for g in goals]
            actual = [(c['args'].get('target'),c['args'].get('value')) for c in own['calls']
                      if c['type']=='tool.draw-set' and c['args'].get('property')=='p.colour']
            targets = lambda pairs:Counter(x[0] for x in pairs)
            values = lambda pairs:Counter(x[1] for x in pairs)
            correct = lambda a,b:sum((a&b).values())
            target = targets(actual)==targets(gold)
            value = values(actual)==values(gold)
            pair = Counter(actual)==Counter(gold)
            result = groups.setdefault(str(len(goals)),Counter())
            result.update(rows=1,wanted=len(goals),attempted=len(actual),
                          exact=own['flags']['pass'],sameCount=len(gold)==len(actual),
                          matchedTargets=correct(targets(gold),targets(actual)),
                          matchedValues=correct(values(gold),values(actual)),
                          matchedPairs=correct(Counter(gold),Counter(actual)),
                          targetSet=target,valueSet=value,bothSets=target and value,
                          permutedOnly=target and value and not pair,exactSet=pair)
        print(name, {k:tuple(v[f] for f in ['rows','wanted','attempted','matchedTargets','matchedValues','matchedPairs','permutedOnly','exact']) for k,v in groups.items()})
        data = dict(source=name,raw=sha256(body).hexdigest(),groups=groups)
        path=base/(name+'-binding.json')
        if path.exists():
            assert json.loads(path.read_bytes())==data
        else:
            path.write_text(json.dumps(data,indent=2)+'\n')
