"""Count exact predicted programs whose final state differs from the archived state."""
from collections import Counter
import sys,json,gzip
from schedule import logs,dump

stage,cohort=sys.argv[1:]
folder=logs/'train70'
prefix='wireVSS-'+stage+'-'+cohort+'-partial'
baseline=json.loads((folder/(prefix+'-report.json')).read_bytes())
targets={r['uid']:r for r in map(json.loads,gzip.open(folder/('inputs-'+cohort+'.jsonl.gz')))}
diff=[]
for f in baseline['receipts']:
    for r in map(json.loads,gzip.open(folder/(f+'.jsonl.gz'))):
        label=targets.pop(r['uid'])['label']
        if not r['exact'] or r['equivalent']:continue
        a,b=label['after'],r['after']
        changes=[key for key in sorted(set(a)|set(b)) if a.get(key)!=b.get(key)]
        diff.append(dict(uid=r['uid'],keys=changes,prior=a.get('focus'),current=b.get('focus')))
assert not targets
rec=dict(stage=stage,cohort=cohort,source=baseline['receipts'],difference=diff,
         changes=Counter(','.join(r['keys']) for r in diff))
dump(logs/stage/('state-'+cohort+'.json'),rec)
print(cohort,rec['changes'])
