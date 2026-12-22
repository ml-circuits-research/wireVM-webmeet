"""Two role-channel pretraining runs. No base logit in the training loss."""
from hashlib import sha256
import json
import gzip
import torch
from binding import ROOT, Batches, Channels, collect, digest, load, pack_weights, unpack
from role_probe import pairs


def export(objective,folder,arm,hashes):
    vector,log = objective.fit()
    for mode,ctx in [('toolVSS','sum'),('wireVSS','copied')]:
        prefix=ROOT/'models'/mode/'weights/candidates/interleaved-v1'
        source=prefix/(mode+'-interleaved-'+ctx+'.zip')
        info,state=unpack(source)
        assert info['dataset']==hashes['menu']
        assert digest(source)==json.loads(source.with_suffix('.json').read_bytes())['sha256']
        old=info['simulation']
        assert old['tableShas']==hashes['tableShas'] and old['interruptDigest']==hashes['interruptDigest']
        dest=folder/(mode+'-'+arm+'-'+ctx+'.zip')
        assert not dest.exists()
        params=dict(**hashes,arm='frozen',corpus=arm,context=ctx,source=digest(source),
                    trainingRecords=old['trainingRecords'],seed=731,torch=torch.__version__)
        pack_weights(dest,{**state,'binding.weight':vector},
                     dict(mode=mode,variant='twice',roles=info['roles'],context=ctx,dataset=info['dataset'],
                          simulation=params,binding=list(objective.keys),
                          **({'keyCache':'exact-prefix'} if mode=='wireVSS' else {})))
        _,restored=unpack(dest)
        assert torch.equal(restored['binding.weight'],vector)
        assert all(torch.equal(restored[k],v) for k,v in state.items())
        with dest.with_suffix('.checks.json').open('x') as f:
            json.dump(objective.examples,f)
            f.write('\n')
        with dest.with_suffix('.json').open('x') as f:
            json.dump(dict(mode=mode,params=params,log=log,sha256=digest(dest)),f,indent=2)
            f.write('\n')


def fit():
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    folder=ROOT/'runs/role-fit-v1'
    folder.mkdir(exist_ok=False)
    menu,arrays,memory,_,_,turns,tables=load('toolVSS','interleaved',retain_atoms=True)
    assert len(memory)==9822 and turns==1372 and len(arrays['gold'])==29871
    hashes=dict(menu=menu['dataset'],targetsSHA=sha256(arrays['gold'].tobytes()).hexdigest(),
                tableShas=tables,interruptDigest=arrays['interruptDigest'],decisions=29871,totalTurns=len(memory))
    objective=collect(None,menu,Batches(menu,arrays,'cpu',1),memory,Channels(arrays))
    for mode,ctx in [('toolVSS','sum'),('wireVSS','copied')]:
        directory=ROOT/'models'/mode/'weights/candidates/binding-v1'
        name=mode+'-binding16-'+ctx
        earlier=json.loads((directory/(name+'.json')).read_bytes())
        assert all(earlier['params'][k]==v for k,v in hashes.items())
        assert objective.schedule.hexdigest()==earlier['log']['pairsSHA'] and len(objective.gaps)==48318
        check=json.loads((directory/(name+'.checks.json')).read_bytes())
        for sample in check:
            sample.pop('gap')
        assert check==json.loads(json.dumps(objective.examples))
    del arrays
    export(objective,folder,'solo16',hashes)
    with gzip.open(ROOT/'runs/boards-v1/part-00/wireVSS.jsonl.gz') as f:
        original=json.loads(f.readline())['config']
    # Match the typed operation and slot identity. Local addresses and operation
    # numbers do not transfer between the two catalogs.
    alignment={}
    for action,slot,features in pairs(True,folder):
        if (action,slot) not in alignment:
            op=menu['ops'].index(original['ops'][action])
            index=menu['slots'][op].index(original['slots'][action][slot])
            alignment[action,slot]=(op,index)
        op,index=alignment[action,slot]
        objective.add_terms(len(objective.gaps),op,index,features)
        objective.gaps.append(0.)
    extra=json.loads((folder/'training.json').read_bytes())
    old=json.loads((ROOT/'tests/lineage/context/boards/role-peers-v1/training.json').read_bytes())
    assert extra==old
    assert len(objective.gaps)==48318+65578+9750
    objective.schedule.update(extra['extendedDigest'].encode())
    hashes.update(extraBoard=extra,aligned=[[i,j,a,b] for (i,j),(a,b) in sorted(alignment.items())])
    export(objective,folder,'wide16',hashes)


if __name__=='__main__':
    fit()
