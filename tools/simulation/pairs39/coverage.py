"""Account for every typed pattern through teacher replay, separately from archive repairs."""
from collections import Counter,defaultdict
import csv,gzip,json,io
from prepare import data,ledger,save,compress,digest
def read(path):
    with gzip.open(path,'rb') as f:
        yield from map(json.loads,f)
def run():
    inventory={r['parent']:r for r in read(ledger/'coverage.jsonl.gz')}
    fields=['accepted','failed','action-only','supplement-revision']
    metrics=defaultdict(Counter)
    failures=defaultdict(Counter)
    counts=defaultdict(Counter)
    operations=defaultdict(Counter)
    unique=defaultdict(set)
    status={}
    repairs=set()
    for field in fields:
        for q in read(data/(field+'.jsonl.gz')):
            parent=q['parent']
            key=q['id']
            if field=='supplement-revision':
                assert status[key]=='failed' and key not in repairs
                repairs.add(key)
            else:
                assert key not in status and q['status']==field
                status[key]=field
            metrics[parent][field]+=1
            if field=='accepted':
                unique[parent].add(' '.join(q['say'].split()).lower())
            if field in ('failed','action-only'):
                reason=q['error'] if q['stage']=='pointer' else q['stage']
                failures[parent][reason]+=1
    assert len(status)==sum(r['accepted'] for r in inventory.values())
    output=[]
    reasons=Counter()
    for p,r in inventory.items():
        offered=r['accepted']
        c=metrics[p]
        assert offered==sum(c[k] for k in fields[:3])
        k=r['first'],r['second']
        o=operations[k]
        o['patterns']+=1
        o['offered']+=offered
        o['witnessed']+=int(offered>0)
        o['accepted patterns']+=int(c['accepted']>0)
        o['accepted or corrected patterns']+=int(c['accepted']+c[fields[-1]]>0)
        o.update(c)
        counts['acceptedLabelsPerPattern'][c['accepted']]+=1
        counts['normalisedDistinctLabelsPerPattern'][len(unique[p])]+=1
        if offered==0:
            reasons[r['status']]+=1
        elif not c['accepted']:
            reasons['teacher replay failed for the whole pattern']+=1
        row={'parent':p,'first':k[0],'second':k[1],'typedDisposition':r['status'],'offered':offered,
             **{field:c[field] for field in fields},'distinctAcceptedText':len(unique[p]),'failures':failures[p]}
        output.append((json.dumps(row,separators=(',',':'))+'\n').encode())
    assert len(operations)==2025 and len(output)==6080
    final=compress(output)
    save(ledger/'teacher-coverage.jsonl.gz',final)
    rows=io.StringIO()
    table=csv.writer(rows,delimiter='\t',lineterminator='\n')
    header=['patterns','witnessed','offered','accepted patterns','accepted or corrected patterns',*fields]
    table.writerow(['first','second',*header])
    for (a,b),o in sorted(operations.items()):
        table.writerow([a,b,*[o[k] for k in header]])
    source=rows.getvalue().encode()
    save(ledger/'operations.tsv',source)
    summary={'patterns':digest(final),'operations':digest(source),'counts':counts,
             'signatures':{key:sum(c[key] for c in operations.values()) for key in header},
             'orders':{key:sum(int(c[key]>0) for c in operations.values()) for key in header},
             'noMainLabel':reasons,'failureOccurrences':sum(failures.values(),Counter())}
    save(ledger/'teacher.json',(json.dumps(summary,sort_keys=True,indent=2)+'\n').encode())
    print(summary['signatures'],summary['orders'],counts)
if __name__=='__main__':
    run()
