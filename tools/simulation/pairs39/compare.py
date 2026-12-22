"""Compare regenerated immutable arguments with the original typed archive, including rejected attempts."""
from collections import Counter
from prepare import data,ledger,digest,scratch,save
import gzip,json,sys
from pathlib import Path
def report(folder):
    proof={q['id']:q for q in json.loads((ledger/'revision-audit.json').read_bytes())['changes']}
    revised=set()
    totals=Counter()
    logs=[]
    for kind in ['typed','attempts']:
        for i in range(3):
            path=f'{kind}-{i}.jsonl.gz'
            with gzip.open(data/path,'rb') as old,gzip.open(folder/path,'rb') as new:
                for a,b in zip(old,new,strict=True):
                    totals[kind]+=1
                    if a==b:
                        totals[kind+'Identical']+=1
                        continue
                    orig=json.loads(a)
                    fresh=json.loads(b)
                    A=orig['calls']
                    B=fresh['calls']
                    assert [q['type'] for q in A]==[q['type'] for q in B]
                    assert A[0]['args']['revision']==A[1]['args']['revision']=='d1'
                    assert B[0]['args']['revision']=='rev'
                    A[0]['args']['revision']='rev'
                    if kind=='typed':
                        key=orig['id']
                        record=proof[key]
                        assert record['original']==digest(a.rstrip())
                        assert record['replayed']==digest(b.rstrip())
                        revised.add(key)
                    elif orig['stage']=='ok':
                        record=proof[orig['parent']+'-'+str(orig['v'])]
                        assert orig['witness']==record['original']
                        orig['witness']=record['replayed']
                    else:
                        logs.append(dict(parent=orig['parent'],variant=orig['v'],trial=orig['trial'],reason=orig['reason']))
                    assert orig==fresh
                    totals[kind+'Revised']+=1
    assert revised==proof.keys()
    out={'counts':totals,'affectedRejectedLogs':logs,'differencesOutsideFirstRevision':0}
    save(ledger/'alias-check.json',(json.dumps(out,indent=2,sort_keys=True)+'\n').encode())
    print(totals)
if __name__=='__main__':
    report(Path(sys.argv[1]) if len(sys.argv)>1 else scratch/'regenerated')
