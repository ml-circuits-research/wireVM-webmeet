"""Read saved predictions only. Verify the same syntax and controls for all three fits."""
from pathlib import Path
from hashlib import sha256
import gzip,json
from itertools import product

root=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/lookup41'
out=root/'balanced45'
stages=('authored','lookup','balanced45')
modes=('toolVSS','wireVSS')
totals={}
def digest(data):return sha256(data).hexdigest()
def save(path,text):
    if path.exists():assert path.read_text()==text
    else:
        with path.open('x') as f:f.write(text)
def unpack(mode,stage,panel):
    folder=root if stage=='balanced45' else root/'reader44'
    key=mode+'-'+stage+'-'+panel
    raw=gzip.decompress((folder/(key+'.jsonl.gz')).read_bytes())
    meta=json.loads((folder/(key+'.json')).read_bytes())
    assert meta['raw']==digest(raw) and meta['fixtures']==digest((root/(panel+'.jsonl')).read_bytes())
    assert meta['mode']==mode and meta['stage']==stage and meta['acknowledgement']
    return {r['id']:r for r in map(json.loads,raw.splitlines())},meta,str((folder/(key+'.jsonl.gz')).relative_to(root))
def step(row,book):
    return row[book]['flags']
index={p:{r['id']:r for r in map(json.loads,(root/(p+'.jsonl')).read_bytes().splitlines())} for p in ('cases','transfer')}
for mode,panel in product(modes,index):
    records={s:unpack(mode,s,panel) for s in stages}
    base,receipt,_=records['lookup']
    for stage,(rows,meta,link) in records.items():
        assert rows.keys()==base.keys()==index[panel].keys()
        for name in ['script','fixtures','readerHash','books']:assert receipt[name]==meta[name]
        assert all(r.get('syntax')==base[k].get('syntax') for k,r in rows.items())
        pkg=root.parents[3]/'models'/mode/'weights/candidates/mass38'/(mode+'-mass38-'+stage+'-731.zip')
        assert digest(pkg.read_bytes())==meta['weights']
        data=totals.setdefault(mode,{}).setdefault(stage,{})
        for book in meta['books']:
            report=meta['totals'][book]
            ids=list(rows)
            def diff(ids):
                before={k for k in ids if step(base[k],book)['pass']}
                now={k for k in ids if step(rows[k],book)['pass']}
                return dict(total=len(ids),passed=len(now),gained=sorted(now-before),lost=sorted(before-now))
            result=dict(raw=link,sha256=meta['raw'],**diff(ids))
            assert result['passed']==report['pass']
            if panel=='transfer':
                def control(k):
                    g=index[panel][k]['goals']
                    return len(g)==1 and g[0]['action'] in ('remark','inspect')
                checks=[k for k in ids if control(k)]
                edits=[k for k in ids if not control(k)]
                assert len(checks)==36 and len(edits)==108
                result.update(checks=diff(checks),other=diff(edits),
                    unrequested=[k for k in checks if step(rows[k],book)['changed']],
                    two=meta['totals']['base/goals-2'],three=meta['totals']['base/goals-3'],
                    stable=meta['totals']['parents']['all'],goals=report['goals'],succeeded=report['succeeded'])
            else:result.update({k:report[k] for k in ['available','firstLookup','fullHint','exactLookup']})
            data[panel+'-'+book]=result
save(out/'outcomes.json',json.dumps(totals,indent=2)+'\n')
page=['# Does the new writing help on the same drawing requests?', '',
'Opus contributed 28,989 newly admitted messages and an independent agent contributed 84. No new programmatic messages. Balanced retains all 38,702 earlier scripted messages and all 9,360 previous Opus messages. Authored keeps only the previous 9,360 in the lookup supplement. All three continue the names parent with three passes and seed 731. [Exposure and recipe](../../../../../tools/simulation/lookup41/balanced45.md).', '',
'The same portable reader, rVSS weights, syntax, vocabulary and grader are verified for each panel. All cases were visible during development. [Paired changes by ID](outcomes.json) compare each fit with lookup. The 144 requests are three variants of 48 cases. Stable means all variants of one case passed. The separate 56 requests include justified clarifications and have a vocabulary extension available only for evaluation.', '',
'| Policy and raw log | Correct /144 | Gained / lost vs lookup | Stable /48 | Two goals /42 | Three /30 | Individual goals /246 | Unrequested edits /36 | Main /56 | Extended /56 |',
'|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
for mode,stage in product(modes,stages):
    row=totals[mode][stage]
    t=row['transfer-base']
    a,e=row['cases-base'],row['cases-extended']
    page.append(f"| [{mode} {stage}](../{t['raw']}) | {t['passed']} | {len(t['gained'])} / {len(t['lost'])} | {t['stable']} | {t['two']['pass']} | {t['three']['pass']} | {t['succeeded']} | {len(t['unrequested'])} | [{a['passed']}](../{a['raw']}) | {e['passed']} |")
page+=['','[Failure analysis](similarity.md) · [Transfer requests](../transfer.md) · [Descriptions](../cases.md) · [Unrequested changes](../balanced45-unrequested.md) · [Autonomous stories and short edits](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38/own44)','',
'The two older comparison runs use a fresh replay of their unchanged weights with the current spelling reader. Their training tensors still have their original projections. More writing, more updates and new weights per example change together. These figures cannot isolate any one cause. A task-specific pass is not an independent estimate of the quality of an entire dialogue.']
save(out/'README.md','\n'.join(page)+'\n')
print('\n'.join(page[8:14]))
