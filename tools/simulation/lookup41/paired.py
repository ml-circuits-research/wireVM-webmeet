"""Compare the same 144 raw decisions. Keep failures distinct from harmless replies."""
import gzip, json, hashlib
from pathlib import Path
from collections import Counter
from itertools import product

folder = Path(__file__).resolve().parents[3] / 'tests/lineage/simulation/lookup41'
sha = lambda data: hashlib.sha256(data).hexdigest()
cases = (folder / 'transfer.jsonl').read_bytes()
rows = {r['id']:r for r in map(json.loads,cases.splitlines())}
assert len(rows) == 144 and sha(cases) == 'e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170'
variants = ('original', 'swapped', 'permuted')
roots = {r['parent'] for r in rows.values()}
assert len(roots) == 48
modes, stages = ('toolVSS','wireVSS'), ('names','lookup')
logs, meta = {}, {}
for mode, stage in product(modes,stages):
    key = mode+'-'+stage+'-transfer'
    data = gzip.decompress((folder / (key+'.jsonl.gz')).read_bytes())
    report = json.loads((folder / (key+'.json')).read_bytes())
    assert report['fixtures']==sha(cases) and report['raw']==sha(data)
    meta[mode,stage]=report
    out = {r['id']:r for r in map(json.loads,data.splitlines())}
    assert out.keys() == rows.keys()
    logs[mode,stage] = out
for k in ('fixtures','readerHash','script','books','acknowledgement'):
    assert all(m[k]==meta[modes[0],stages[0]][k] for m in meta.values())
for i in rows:
    assert all(log[i].get('syntax')==logs[modes[0],stages[0]][i].get('syntax') for log in logs.values())

def observation(r):
    return len(r['goals'])==1 and r['goals'][0]['action'] in ('remark','inspect')
def status(r):
    f=r['flags']
    assert not (f['changed'] and (f['pass'] or f['failed']))
    if f['changed']:return 'edited'
    if f['pass']:return 'correct'
    return 'rejected' if f['failed'] else 'other'
def description(r):
    calls=' → '.join(t['type'].removeprefix('tool.') for t in r['calls']) or 'no call'
    return status(r)+' · '+calls

page=['# What changed on the same requests?', '',
'Visible [development cases](transfer.md). The same reader output, operation registry, test script and five-object boards were used for both checkpoints. Each root appears three times. The model selected the calls, arguments and stopping point. The result for a remark requires one acknowledgement and no edit. Inspection requires the correct target and an unchanged board. Neither measures prose quality.', '',
'## Unrequested changes on remarks and questions', '',
'All four outcomes are exclusive. Other includes pending clarifications and successful calls that did not meet the goal. Resolved edits count previous edits now correctly handled, excluding rejections. New edits are changes on previously unchanged boards.', '',
'| Model | Kind | Stage | Cases | Edited | Correct | Rejected | Other | Resolved edits | New edits |',
'|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
for mode, kind in product(modes,('remark','inspect')):
    ids=[i for i,r in rows.items() if observation(r) and r['goals'][0]['action']==kind]
    assert len(ids)==18
    for stage in stages:
        state={i:status(logs[mode,stage][i]['base']) for i in ids}
        c=Counter(state.values())
        resolved=new='–'
        if stage==stages[0]: old=state
        else:
            resolved=sum(old[i]=='edited' and state[i]=='correct' for i in ids)
            new=sum(old[i]!='edited' and state[i]=='edited' for i in ids)
        page.append(f"| {mode} | {kind} | {stage} | {len(ids)} | {c['edited']} | {c['correct']} | {c['rejected']} | {c['other']} | {resolved} | {new} |")
page+=['','[Board changes before](names-unrequested.md) · [Board changes after](lookup-unrequested.md)','','## Complete requests by variant','',
'Each row includes the original requests, the same cases with names moved across the board, and those with only storage indices permuted. The last two columns count formerly correct originals that fail under one change. Each is a subset of the original successes.','','| Model | Stage | Goals | Roots | Original | Renamed | Reordered | All three | Lost on rename | Lost on reorder |','|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
for mode,stage in product(modes,stages):
    result=logs[mode,stage]
    for length in [1,2,3,None]:
        scores=[[result[root+'-'+variant]['base']['flags']['pass'] for variant in variants]
                for root in roots if not length or len(rows[root+'-original']['goals'])==length]
        a,b,c=map(sum,zip(*scores))
        complete=sum(all(t) for t in scores)
        if not length:assert complete==meta[mode,stage]['totals']['parents']['all']
        page.append(f"| {mode} | {stage} | {length or 'All'} | {len(scores)} | {a} | {b} | {c} | {complete} | {sum(x and not y for x,y,z in scores)} | {sum(x and not z for x,y,z in scores)} |")
for mode in modes:
    page+=['','## '+mode,'',' · '.join(f'[{s} calls and final boards]({mode}-{s}-transfer.jsonl.gz) · [{s} counts and digests]({mode}-{s}-transfer.json)' for s in stages),
           '','| ID | Visitor | names | lookup |','|---|---|---|---|']
    for i,r in rows.items():
        if not observation(r):continue
        a,b=[description(logs[mode,s][i]['base']) for s in stages]
        page.append(f"| {i} | {r['text']} | {a} | {b} |")
page+=['','The panel was visible during development. The larger fit changes several things together, including interruption examples and acknowledgements. Differences do not isolate name diversity. A single board change can recur across variants.','','']
content='\n'.join(page)
path=folder/'paired.md'
if path.exists():assert path.read_text()==content
else:
    with path.open('x') as f:f.write(content)
print('\n'.join(page[:30]))
