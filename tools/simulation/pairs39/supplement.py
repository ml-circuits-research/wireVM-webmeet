"""Export the distinct first-revision repair cohort without changing the main or pilot streams."""
from archive import receipt
from prepare import scratch,author,ledger,digest,data,save,compress
import gzip,json
def supplement():
    proofs={q['id']:q for q in json.loads((ledger/'revision-audit.json').read_bytes())['changes']}
    packets=sorted(int(p.name.split('-')[1].split('.')[0]) for p in scratch.glob('corrected-*.jsonl.gz'))
    accepted={}
    for i in packets:
        source=digest((author/f'part-{i}.jsonl').read_bytes())
        with gzip.open(receipt(i),'rb') as f:
            originals={r['id']:r for r in map(json.loads,f)}
        with gzip.open(scratch/f'corrected-{i}.jsonl.gz','rb') as f:
            for raw in f:
                r=json.loads(raw)
                k=r['id']
                correction=proofs[k]
                old=originals[k]
                assert old['status']=='failed' and old['stage']=='pointer' and old['error'].endswith('.revision')
                assert r['status']=='accepted' and r['calls']==correction['calls']
                assert r['original']==correction['original'] and r['correction']==correction['replayed']
                assert r['source']==source and k not in accepted
                for field in ('source','parent','reader','menu','writerModel','receipt','say','syntax'):
                    assert old[field]==r[field]
                accepted[k]=raw
    assert accepted.keys()==proofs.keys()
    packed=compress(accepted[k] for k in sorted(accepted))
    out=data/'supplement-revision.jsonl.gz'
    save(out,packed)
    result={'packets':packets,'accepted':len(accepted),'archive':digest(packed),
            'scene':digest(gzip.decompress(packed)),'source':'failed.jsonl.gz','includedInBase':False}
    save(ledger/'supplement-revision.json',(json.dumps(result,indent=2)+'\n').encode())
    print(result)
if __name__=='__main__':
    supplement()
