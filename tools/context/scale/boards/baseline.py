"""Export the exact initial weights of each long-context drawing condition, via pworker."""
from pathlib import Path
import json
import sys
import torch
from stream import initialize,load,pack_weights,PINS,digest

def main(source,dest):
    dest.mkdir(parents=True)
    torch.set_num_threads(1)
    ledger={}
    for mode,arms in [('wireVSS',('copied','relative','split')),('toolVSS',('sum',))]:
        windows,state,meta=load(mode,source,False)
        codec=windows.codec
        previous=None
        for arm in arms:
            model=initialize(mode,arm,codec,state)
            weights=model.state_dict()
            if previous is not None:
                assert weights.keys()==previous.keys()
                assert all(torch.equal(value,previous[k]) for k,value in weights.items())
            previous=weights
            path=dest/(mode+'-'+arm+'.zip')
            pack_weights(path,weights,dict(mode=mode,variant='twice',context=arm,
                dataset=codec.menu['dataset'],roles=codec.roles,positions=4096,
                **({'keyCache':'exact-prefix'} if mode=='wireVSS' else {})))
            ledger[path.name]=dict(sha256=digest(path),parents=PINS[mode],schedule=meta['index'],
                trainingUpdates=0,roles=len(codec.roles),seed=731,positions=4096)
    (dest/'manifest.json').write_text(json.dumps(ledger,indent=2)+'\n')

if __name__=='__main__':
    main(Path(sys.argv[1]),Path(sys.argv[2]))
