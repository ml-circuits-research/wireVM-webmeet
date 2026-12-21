"""Check supplemental drawing labels against both original menus without fitting a model."""
import json
import sys
import subprocess
from pathlib import Path
from hashlib import sha256
import numpy as np

root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'models'))
from common.training.batches import read,replay_batches,bind
from common.training.data import HERE

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

assert sys.argv[2:] in ([],['--counted'])
counted='--counted' in sys.argv
split=json.loads((root/'models/splits.json').read_text())['countedShapes' if counted else 'linkedDiagrams']
source=root.parent/split['source']/'verified/verified.jsonl'
groups=[json.loads(line) for line in source.read_text().splitlines()]
assert [g[0]['session'] for g in groups]==split['train']
assert all(len(g) in ((1,2) if counted else (3,)) and all(r['session']==g[0]['session'] and r['turn']==i and
  r['split']=='train' and r['module']=='diagram' for i,r in enumerate(g)) for g in groups)
assert not set(split['train'])&set(split['excluded'])
audit=json.loads((source.parent/'overlap.json').read_text())
assert not audit['developmentMatches' if counted else 'matchedTurns']
if counted:assert not audit['otherSupplementMatches']
dest=Path(sys.argv[1])
dest.mkdir()
report={'source':digest(source),'sessions':len(groups),'models':{}}
for mode in ['toolVSS','wireVSS']:
    full=root/'runs/editor-verified-prep-v1'/mode
    meta=json.loads((full/'manifest.json').read_bytes())
    assert meta['recipe']['mode']==mode and meta['recipe']['experiment']=='verified'
    assert digest(full/'edges.npy')==meta['arrays']['edges']
    original=np.unique(np.load(full/'edges.npy',mmap_mode='r')[:,1])
    with subprocess.Popen(['node','--v8-pool-size=1',HERE/'replay.mjs',mode],
                          stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        header=read(child)
        menu=header['config']
        assert menu==meta['menu']
        keys={'[0,[[0,0,0]],[]]':0}
        for symbol in header['constants']:keys[symbol]=len(keys)
        assert len(keys)==menu['constants']+1
        lengths=[]
        wires=[]
        labels=[]
        for result in replay_batches([child],iter(groups)):
            assert not any(result['dev']) and set(result['domains'])=={'diagram'}
            remap=np.fromiter((keys.setdefault(s,len(keys)) for s in result['symbols']),np.int32)
            wires.append(remap[result['ids']])
            gold=np.array(result['gold'],dtype=np.int32)
            gold[:,0]+=len(lengths)
            labels.append(gold)
            lengths.extend(result['lens'])
        types,sizes,edges,offset,pairs=[],[],[],[0],[]
        for key in keys:
            kind,features,links=json.loads(key)
            types.append(kind)
            sizes.append(len(features))
            edges.extend(links)
            offset.append(len(edges))
            pairs.extend(features)
        features=np.asarray(pairs,dtype=np.uint32)
        sizes=np.asarray(sizes,dtype=np.int32)
        vectors=bind(child,features,np.cumsum(sizes)-sizes,menu['dim'])
        child.stdin.close()
        assert child.wait()==0
    edges=np.asarray(edges)
    roles=np.unique(edges[:,1])
    missing=np.setdiff1d(roles,original)
    arrays=dict(dev=np.zeros(len(lengths),dtype=bool),wire=np.concatenate(wires),
                gold=np.concatenate(labels),lens=np.asarray(lengths,np.int32),types=np.asarray(types,np.int32),
                sizes=sizes,vectors=vectors,terms=features[:,2],offset=np.asarray(offset),edges=edges)
    assert len(lengths)==sum(map(len,groups))
    decisions=arrays['gold']
    assert len(decisions)==sum(len(r['calls'].split('tool.')) for g in groups for r in g)
    assert np.all(decisions[np.cumsum(np.bincount(decisions[:,0]))-1,2]==0)
    target=dest/mode
    target.mkdir()
    hashes={}
    for k,v in arrays.items():
        path=target/(k+'.npy')
        np.save(path,v,allow_pickle=False)
        hashes[k]=digest(path)
    report['models'][mode]=dict(menu=digest(full/'manifest.json'),turns=len(lengths),
      decisions=len(decisions),longest=max(lengths),limit=menu['positions'],originalRoles=len(original),
      roles=len(roles),missingRoleCodes=missing.tolist(),arrays=hashes)
    print(mode,len(lengths),len(decisions),missing.tolist(),flush=True)
(dest/'report.json').write_text(json.dumps(report,indent=2)+'\n')
