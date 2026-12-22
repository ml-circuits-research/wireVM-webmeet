"""Make every unexpected board edit on the named transfer panel easy to review."""
from pathlib import Path
import gzip,json,sys
root=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/lookup41'
rows={r['id']:r for r in map(json.loads,(root/'transfer.jsonl').read_bytes().splitlines())}
stage=sys.argv[1]
def save(name,text):
    path=root/name
    if path.exists():assert path.read_text().rstrip()==text.rstrip()
    else:
        with path.open('x') as f:f.write(text.rstrip()+'\n')
def change(before,after):
    names={'obj'+str(i+1):x['label'] for i,x in enumerate(before)}
    result=[]
    for item in after:
        k=item['id']
        if k not in names:
            if item['kind']=='edge':result.append('Added '+names.get(item['start'],item['start'])+' → '+names.get(item['end'],item['end']))
            else:result.append('Added '+item['label'])
            continue
        original={**before[int(k[3:])-1],'size':'medium','background':''}
        for field,value in original.items():
            if item.get(field)!=value:result.append(f"{names[k]} · {field} {value} → {item.get(field)}")
    for k in names.keys()-{o['id'] for o in after}:result.append('Removed '+names[k])
    return ', '.join(result) or 'Other board change, see raw state'
page=['# Unrequested edits by '+stage,'',
'Each row below is an actual committed change after a remark or inspection question on the [visible transfer panel](transfer.md). Rows sharing a parent differ in label assignment or storage order. A rejected action leaves the board unchanged and cannot count as a successful response. Detailed calls and complete resulting boards are in the linked logs.','']
for mode in ['toolVSS','wireVSS']:
    key=f'{mode}-{stage}-transfer'
    counts=json.loads((root/(key+'.json')).read_bytes())['totals']
    records=list(map(json.loads,gzip.open(root/(key+'.jsonl.gz'))))
    page.extend([f'## {mode}','','[Counts and hashes]('+key+'.json) · [Raw decisions]('+key+'.jsonl.gz)',''])
    for name in ['remark','inspect']:
        c=counts['base/single-'+name]
        page.append(f"Of {c['n']} {name} trials, {c['changed']} changed the board, {c['failed']} failed and {c['pass']} passed.")
    page.extend(['','| Case | Visitor | Calls | Board change |','|---|---|---|---|'])
    for record in records:
        case=rows[record['id']]
        r=record['base']
        if len(case['goals'])!=1 or case['goals'][0]['action'] not in ('remark','inspect'):continue
        if not r['flags']['changed']:continue
        assert not r.get('error')
        ops=' → '.join(t['type'].removeprefix('tool.') for t in r['calls'])
        page.append(f"| {record['id']} | {case['text']} | {ops} | {change(case['objects'],r['after']['objects'])} |")
    page.append('')
save(stage+'-unrequested.md','\n'.join(page)+'\n')
