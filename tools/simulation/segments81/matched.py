"""Keep the order74 sampling plan and assign the verified segment pointers."""
from pathlib import Path
from collections import Counter
import json,sys
import numpy as np
from repack import destination,load,parent,runs,digest,schedule,sources
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'contrasts74'))
from schedule import verify

def matched():
    selected=sources()
    out={**parent,'stage':'segments81','sources':{},'refreshed':{},'control':digest(schedule)}
    counts,operations,reasons=Counter(),Counter(),Counter()
    versions=None
    for k,data in parent['sources'].items():
        if k not in selected:
            out['sources'][k]=data
            continue
        new=destination(k)
        proof=load(runs/new/'segments.json')
        assert proof['parent']==out['control'] and proof['source']==k
        assert proof['rows']==data['rows'] and proof['old']==data['trace']
        assert digest(runs/k/'input4.jsonl')==proof['old']
        assert digest(runs/new/'input4.jsonl')==proof['trace']
        assert digest(runs/k/'input4.npz')==data['packed']
        assert proof['implementation']==(versions or proof['implementation'])
        versions=proof['implementation']
        with np.load(runs/k/'input4.npz') as old,np.load(runs/new/'input4.npz') as current:
            # Steps move as new values are added. Per-example operations, stop
            # targets and change masks must be identical to the control.
            a,b=old['gold'],current['gold']
            assert np.array_equal(a[:,(0,2)],b[:,(0,2)])
            assert np.array_equal(old['dev'],current['dev'])
            assert 'mask' not in old and 'mask' not in current
            assert np.all(old['lens']<=current['lens'])
        counts.update(proof['counts'])
        operations.update(proof['changes'])
        reasons.update(proof['attempts'])
        out['refreshed'][new]=dict(original=k,proof=digest(runs/new/'segments.json'),
                                   rows=proof['rows'],counts=proof['counts'],trace=proof['trace'])
        out['sources'][new]={**data,'original':k,'trace':proof['trace'],'packed':proof['packed']}
    assert out['menu']==parent['menu']
    assert len(selected)==len(out['refreshed'])
    out['segments']=dict(rows=sum(x['rows'] for x in selected.values()),counts=counts,
                         operations=operations,attemptReasons=reasons,implementation=versions)
    print(out['segments']['rows'],dict(counts),dict(operations),flush=True)
    verify(out)
if __name__=='__main__':matched()
