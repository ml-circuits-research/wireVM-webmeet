"""Reproduce the public menu counts offline from existing training receipts."""
import json
from collections import Counter
import cuts
import families
from recount import Audit,Census,sources,save,tsv,LEDGER,read,HERE,RUN,verify

def main():
    a=Audit()
    c=Census(a)
    data=sources(a)
    for args in data:
        c.scan(*args)
    assert c.mask=={'tool.profile-ask':477}
    # Reconcile the story contributions against the previous audit.
    p=LEDGER/'coverage/scene.json'
    a.pin(p)
    old=read(p)
    for i,op in enumerate(c.ops):
        assert old['operations'][op]==dict(chosen=c.hit['stories35'][i],available=c.possible['stories35'][i])
    families.main(c,data)
    alt,_,_=verify(a,'requestOrder','order32/request',RUN/'order32/request.jsonl','input1')
    assert [r['id'] for r in alt]==[r['id'] for r in data[1][2]]
    alternate,_,_,_=families.inspect('requestOrder',alt)
    tsv('alternative-order.tsv',alternate)
    cases=cuts.panels(c)
    perSource={s:d[start:] for s,_,d,start in data if s!='exchange'}
    tsv('properties.tsv',cuts.breakdown({**perSource,**cases}))
    graph,edits=cuts.structures(c,cases)
    menu=c.report(graph,edits)
    for file in ('audit.py','tranches.py'):
        a.pin(HERE.parent/'shape35'/file)
    a.pin(HERE.parent/'topology36/census.py')
    stats=dict(cohorts=c.cohorts,masked=c.mask,menu=Counter(r['verdict'] for r in menu),
        excludedOperations=[],missingOperations=[x['operation'] for x in menu if not x['observed']],
        methods=Counter(r['verdict'] for r in c.ref_table()),
        adjacent=Counter(r['verdict'] for r in c.adjacent()),verifiedSHA256=a.sources)
    save('inputs.json',json.dumps(stats,sort_keys=True,indent=2)+'\n')
    print(stats['menu'],stats['missingOperations'])

if __name__=='__main__':
    main()
