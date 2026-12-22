"""Lease unstarted packet indices to additional workers. Each retained directory owns its final receipt."""
from prepare import scratch,ledger,allocation,save
import json
def assign(frozen,width,name):
    groups=[[] for i in range(width)]
    for k,i in enumerate(sorted(frozen,key=lambda n:(n%4,n))):
        groups[k%width].append(i)
    for i in frozen:
        path=scratch/f'packet-{i}.jsonl.gz'
        path.mkdir(exist_ok=True)
        assert path.is_dir()
    save(ledger/name,(json.dumps(groups,indent=2)+'\n').encode())
    print([len(g) for g in groups])
if __name__=='__main__':
    slots=range(allocation['packets'])
    assign([i for i in slots if (i>=40 or i in (24,32)) and i%8 not in (1,2)],6,'shards.json')
    assign([i for i in slots if i>=81 and i%8 in (1,2)],2,'balance.json')
