"""Audit free-decoding results against the immutable, source-stratified sample."""
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import statistics
import sys

base = Path(__file__).resolve().parents[3]/'tests/lineage/simulation/train70'
read = lambda p: json.loads(p.read_bytes())
digest = lambda b: sha256(b).hexdigest()

def count(rows):
    summary = dict(rows=len(rows))
    for field in ('exact','sameState','sameScene','equivalent','failed','unchangedInput'):
        summary[field] = sum(bool(row[field]) for row in rows)
    summary['equivalentOtherPlan'] = sum(r['equivalent'] and not r['exact'] for r in rows)
    bad = [r for r in rows if not r['equivalent']]
    errors = Counter(r['first']['error'] if r['first'] else 'state' for r in bad)
    summary['firstDifferenceOnFailure'] = dict(sorted(errors.items()))
    summary['interruption'] = sum(r['first'] is not None and r['first'].get('got')=='interruption' for r in bad)
    summary['failedArguments'] = dict(Counter(s for r in bad for s in (r['first'] or {}).get('slots',[])).most_common())
    summary['medianMs'] = round(statistics.median(r['duration'] for r in rows),2)
    return summary

def recount(mode,stage,cohort,option,parts):
    key = '-'.join((mode,stage,cohort,option))
    expected = [r['uid'] for r in read(base/f'sample-{cohort}.json')['rows']]
    inputs = digest(gzip.decompress((base/f'inputs-{cohort}.jsonl.gz').read_bytes()))
    audit = read(base.parent/stage/'audit.json')
    if 'archives' in audit:
        archive = audit['archives'][mode]['archive']
    else:
        assert mode=='wireVSS'
        archive = audit['archive']
    data, receipts = {}, {}
    for i in range(parts):
        name = key+'-'+str(i)+'-'+str(parts)
        rec = read(base/(name+'.json'))
        raw = gzip.decompress((base/(name+'.jsonl.gz')).read_bytes())
        assert rec['archiveId']==archive and rec['inputs']==inputs and rec['raw']==digest(raw)
        rows = list(map(json.loads,raw.splitlines()))
        assert [r['uid'] for r in rows]==expected[i::parts]
        tally = count(rows)
        assert all(rec[k]==tally[k] for k in set(rec)&set(tally))
        data.update({r['uid']:r for r in rows})
        receipts[name] = dict(raw=rec['raw'],script=rec['script'])
    assert len(data)==len(expected)
    rows = [data[uid] for uid in expected]
    result = dict(mode=mode,stage=stage,cohort=cohort,option=option,archive=archive,inputs=inputs,
                  receipts=receipts,overall=count(rows))
    for group in ('count','reference','source','disjoint','history'):
        partitions=defaultdict(list)
        for r in rows:
            k = bool(r[group]) if group=='history' else r[group]
            partitions[str(k)].append(r)
        result[group] = {key:count(g) for key,g in sorted(partitions.items())}
    dest = base/(key+'-report.json')
    if dest.exists():
        assert read(dest)==result
    else:
        dest.write_text(json.dumps(result,indent=2)+'\n')
    print(key, *(result['overall'][k] for k in ('rows','exact','equivalent','sameState','failed','firstDifferenceOnFailure')))
    if option=='live':
        print('  number of edits',[(k,v['rows'],v['exact'],v['equivalent']) for k,v in result['count'].items()])
        print('  references',[(k,v['rows'],v['exact'],v['equivalent']) for k,v in result['reference'].items()])

if __name__=='__main__':
    stage,cohort,option,parts=sys.argv[1:]
    modes=('wireVSS','toolVSS') if stage in ('trunk59','align66') else ('wireVSS',)
    for mode in modes:
        recount(mode,stage,cohort,option,int(parts))
