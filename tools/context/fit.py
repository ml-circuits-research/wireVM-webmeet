"""Fit the wireVSS editor with long supervised prefixes. No development input."""
from pathlib import Path
from hashlib import sha256
from collections import Counter
import json,sys,subprocess,zipfile,time
import torch
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'models'))
from train import MODELS,objective
from common.training.batches import Batches,bind,read,request
from common.training.export import pack_weights

digest=lambda path:sha256(path.read_bytes()).hexdigest()

def unpack(file):
    with zipfile.ZipFile(file) as z:
        info=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    state={}
    for k,t in info['tensors'].items():
        rows,*dims=t['shape']
        at=t['offset']
        x=np.frombuffer(body,dtype='<f4',count=rows,offset=at).copy()
        if dims:
            d,=dims
            q=np.frombuffer(body,dtype='i1',count=rows*d,offset=at+rows*4).reshape(rows,d)
            x=x[:,None]*q
        state[k]=torch.from_numpy(x)
    return info,state

def pack(child,header,groups,memory=None,current_values=None,*,retain_atoms=False,skipped=None):
    menu=header['config']
    keys={'[0,[[0,0,0]],[]]':0}
    for s in header['constants']:keys[s]=len(keys)
    assert len(keys)==1+menu['constants']
    wires=[];gold=[];lens=[]
    for i,group in enumerate(groups):
        data=request(child,group)
        if 'skipped' in data:
            # A row that the tools of today do not carry out as recorded: left out and told, where the caller asks for it.
            skipped.append(data)
            continue
        if memory is not None:
            assert len(data['memory'])==len(data['lens'])
            memory.extend(data['memory'])
        if current_values is not None:
            assert len(data['currentValues'])==len(data['lens'])
            current_values.extend(data['currentValues'])
        remap=np.fromiter((keys.setdefault(s,len(keys)) for s in data['symbols']),np.int32)
        wires.append(remap[data['ids']])
        labels=np.array(data['gold'],np.int32)
        labels[:,0]+=len(lens)
        gold.append(labels)
        lens.extend(data['lens'])
        if i%16==0:print('Replayed',i+1,len(lens),len(keys),flush=True)
    types=[];sizes=[];edges=[];offset=[0];pairs=[]
    for s in keys:
        kind,features,links=json.loads(s)
        types.append(kind)
        sizes.append(len(features))
        edges.extend(links)
        offset.append(len(edges))
        pairs.extend(features)
    pairs=np.array(pairs,dtype=np.uint32)
    sizes=np.array(sizes,np.int32)
    vectors=bind(child,pairs,np.cumsum(sizes)-sizes,menu['dim'])
    arrays=dict(wire=np.concatenate(wires),gold=np.concatenate(gold),lens=np.array(lens,np.int32),
        dev=np.zeros(len(lens),bool),types=np.array(types,np.int32),sizes=sizes,offset=np.array(offset),
        terms=pairs[:,2],vectors=vectors,edges=np.array(edges))

    if retain_atoms:
        arrays['atoms']=pairs[:,:2]
    return arrays

def remap_roles(batches,roles):
    # Retain even the original role weights which this particular sample never uses.
    union=list(roles)+[r for r in batches.roles if r not in roles]
    index=np.array([0]+[union.index(r)+1 for r in batches.roles],np.int32)
    batches.edges[:,1]=index[batches.edges[:,1]]
    batches.roles=union

def load_policy(menu,batches,info,state,factory=None):
    remap_roles(batches,info['roles'])
    model=(factory or MODELS[info['mode']])(menu,batches.roles)
    current=model.state_dict()
    with torch.no_grad():
        for k,src in state.items():
            dst=current[k]
            if src.shape==dst.shape:dst.copy_(src)
            elif k in ['messages.weight','op.weight','op.bias','role.weight'] and len(src)<len(dst):
                dst[:len(src)].copy_(src)
            else:raise ValueError(f'Cannot transfer {k}: {src.shape} into {dst.shape}')
    assert set(current)==set(state)
    return model

def main(data,source,out):
    assert not out.exists()
    t0=time.monotonic()
    torch.manual_seed(731);torch.set_num_threads(3)
    info,state=unpack(source)
    assert info['mode']=='wireVSS' and state['pos.weight'].shape==(4096,192)
    assert info['contextExperiment']['trained']==False
    counts=Counter();ids={}
    def rows():
        with data.open() as f:
            for line in f:
                r=json.loads(line)
                assert r['level'] in (0,230,480,1000,2000) and len(r['calls'])==1
                counts[r['level']]+=1
                ids.setdefault(r['id'],[]).append((r['level'],r['syntax']))
                yield r
    with subprocess.Popen(['node',Path(__file__).with_name('encode.mjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        header=read(child)
        menu=header['config']
        assert menu['dataset']==info['dataset'] and menu['positions']==4096
        arrays=pack(child,header,rows())
        child.stdin.close()
        if child.wait():raise RuntimeError('Editor replay failed')
    assert len(ids)==128 and counts[0]==128
    assert all(len(pair)==2 and min(pair)[0]==0 and max(pair)[0]>0 and pair[0][1]==pair[1][1] for pair in ids.values())
    assert torch.cuda.is_available()
    batches=Batches(menu,arrays,'cuda',2)
    model=load_policy(menu,batches,info,state).cuda()
    config=dict(positions=4096,source=digest(source),data=digest(data),seed=731,passes=3,
                lr=0.00005,trainCounts=dict(counts),lengths=[int(min(batches.lens)),int(max(batches.lens))])
    print('Training',config,flush=True)
    optimizer=torch.optim.AdamW(model.parameters(),lr=config['lr'])
    log=[]
    for epoch in range(config['passes']):
        model.train()
        total=0;num=0
        for i,idx in enumerate(batches.order(False,epoch)):
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                loss,n=objective(model,batches.batch(idx))
            if not torch.isfinite(loss):raise RuntimeError('Non-finite objective')
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
            optimizer.step()
            total+=float(loss.detach())*n
            num+=n
            if i%32==0:print('Pass',epoch+1,i,total/num,flush=True)
        log.append(dict(epoch=epoch+1,decisions=num,trainLoss=total/num,elapsed=time.monotonic()-t0))
        print(log[-1],flush=True)
    pack_weights(out,{k:v.cpu() for k,v in model.state_dict().items()},
        dict(mode=info['mode'],dataset=info['dataset'],variant='twice',roles=batches.roles,
            contextExperiment=dict(config,trained=True)))
    out.with_suffix('.json').write_text(json.dumps(dict(config=config,log=log,sha256=digest(out)),indent=2)+'\n')

if __name__=='__main__':main(*map(Path,sys.argv[1:]))
