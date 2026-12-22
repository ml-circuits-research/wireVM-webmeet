"""One additional pass over the common, VM-validated enlarged training boards.

Use the same order and step sizes for all four policies. Wire models share
only the CPU data loader and the input tensors. Their gradients, weights and
optimizer histories are independent.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import time
from types import MethodType
import zlib
import numpy as np
import torch
from torch.utils.data import DataLoader, Dataset
from codec import RaggedCodec, ragged_embed
from reblock import read, check, MODES
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent.parent))
from scale.train import (ROOT, PINS, digest, MODELS, MemoryWireVSS, unpack, objective, pack_weights)

def groups(chunk,offset):
    # Use the maximum of the two encoded lengths, including the final decision.
    # Group inside an already shuffled window, then shuffle the updates too.
    length=chunk[:,1]
    decisions=chunk[:,2]
    order=np.argsort(length,kind='stable')
    splits=[]
    start=0
    while start<len(order):
        rest=order[start:]
        cost=length[rest]*np.cumsum(decisions[rest])
        size=max(1,int(np.searchsorted(cost,24576,side='right')))
        splits.append(rest[:size])
        start+=size
    np.random.default_rng(731+offset).shuffle(splits)
    return splits

class Windows(Dataset):
    width=128
    def __init__(self,path,mode,codec):
        self.path,self.mode,self.codec=path,mode,codec
        self.schedule=np.load(path/'schedule.npy')
        self.files={}
    def __len__(self):
        return (len(self.schedule)+self.width-1)//self.width
    def read_row(self,entry):
        i,n,d,part=map(int,entry[:4])
        a=4+2*MODES.index(self.mode)
        start,size=map(int,entry[a:a+2])
        if part not in self.files:
            p=self.path/f'part-{part:02d}'/(self.mode+'.bin')
            self.files[part]=os.open(p,os.O_RDONLY)
        x=json.loads(zlib.decompress(os.pread(self.files[part],size,start)))
        check(x['index']==i and x['lens'][0]<=n and len(x['gold'])==d,i)
        return x
    def __getitem__(self,j):
        entries=self.schedule[j*self.width:(j+1)*self.width]
        chunk=self.codec.pack(map(self.read_row,entries))
        out=[]
        for ix in groups(entries,j):
            batch=chunk.batch(ix)
            lengths=torch.from_numpy(chunk.world[ix])[batch[3]]
            out.append((chunk.indices[ix].tolist(),lengths,int(lengths.min()),batch))
        return j,out

def load(mode,root,test):
    manifest=read(root/'manifest.json')
    check(manifest['split']=='train' and manifest['pilot']==test,'Wrong partition')
    source=ROOT/('runs/editor-full-'+mode+'-1')/(mode+'-pass1.zip')
    cache=ROOT/'runs/editor-verified-prep-v1'/mode/'manifest.json'
    check((digest(cache),digest(source))==PINS[mode],'Wrong parent')
    header=root/'part-00'/(mode+'.json')
    check(digest(header)==manifest['headers'][mode],mode)
    info,state=unpack(source)
    codec=RaggedCodec(read(header),info['roles'])
    menu=codec.menu
    check({**read(cache)['menu'],'positions':4096}==menu,'Unexpected editor menu')
    check(info['mode']==mode and info['dataset']==menu['dataset'],'Wrong parent menu')
    if mode=='wireVSS':
        check(len(state['pos.weight'])==256,'Unexpected parent positions')
        state['pos.weight']=state['pos.weight'].repeat(16,1)
    windows=Windows(root,mode,codec)
    check(hashlib.sha256(windows.schedule.tobytes()).hexdigest()==manifest['index'],'Schedule mismatch')
    return windows,state,manifest

def initialize(mode,context,codec,state):
    torch.manual_seed(731)
    factory=MODELS[mode] if context in ('copied','sum') else MemoryWireVSS
    model=factory({**codec.menu,'context':context},codec.roles)
    model.embed=MethodType(ragged_embed,model)
    target=model.state_dict()
    check(set(target)==set(state),'Parameter keys')
    with torch.no_grad():
        for name,w in state.items():
            if name=='messages.weight':
                check(target[name].shape[0]>len(w),'Expected new layout roles')
                target[name][:len(w)].copy_(w)
            else:
                check(target[name].shape==w.shape,name)
                target[name].copy_(w)
    return model

def build(mode,context,codec,state):
    model=initialize(mode,context,codec,state)
    model.train().cuda()
    return model,torch.optim.AdamW(model.parameters(),lr=.00015)

def cuda(x):
    return x.cuda() if isinstance(x,torch.Tensor) else tuple(cuda(v) for v in x)

def step(pair,batch,lengths,shared):
    model,opt=pair
    model.world_lengths=lengths
    model.shared_prefix=shared
    opt.zero_grad(set_to_none=True)
    with torch.autocast('cuda',dtype=torch.bfloat16):
        loss,n=objective(model,batch)
    if not torch.isfinite(loss):raise ValueError('Nonfinite loss')
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
    opt.step()
    return float(loss.detach())*n

def identity(value):
    return value

def fit(mode,source,dest,pilot,workers,resume):
    torch.set_num_threads(2)
    torch.backends.cuda.matmul.allow_tf32=True
    dest.mkdir(parents=True,exist_ok=False)
    def report(**data):
        line=json.dumps(data)
        print(line,flush=True)
        with (dest/'events.jsonl').open('a') as f:f.write(line+'\n')
    windows,state,meta=load(mode,source,pilot)
    codec=windows.codec
    contexts=['copied','relative','split'] if mode=='wireVSS' else ['sum']
    recipe=dict(mode=mode,contexts=contexts,parents=PINS[mode],schedule=meta['index'],seed=731,
                learningRate=.00015,clip=1,pilot=pilot,workers=workers,gpu=torch.cuda.get_device_name(),
                files={name:digest(HERE/name) for name in ['codec.py','stream.py','reblock.py']})
    report(**recipe)
    models={arm:build(mode,arm,codec,state) for arm in contexts}
    progress=dict(nextWindow=0,turns=0,decisions=0,updates=0,losses=dict.fromkeys(contexts,0.))
    seen=set()
    order=bytes(32)
    if resume:
        ck=torch.load(resume,map_location='cpu',weights_only=True)
        check(ck['recipe']==recipe,'Resume recipe differs')
        for arm,(model,opt) in models.items():
            model.load_state_dict(ck['models'][arm])
            opt.load_state_dict(ck['optimizers'][arm])
        progress=ck['progress']
        order=bytes.fromhex(ck['order'])
        seen=set(map(int,windows.schedule[:windows.width*progress['nextWindow'],0]))
        report(resumed=str(resume),sha256=digest(resume),**progress)
    loader=DataLoader(windows,batch_size=None,collate_fn=identity,
        sampler=range(progress['nextWindow'],len(windows)),num_workers=workers,
        **(dict(multiprocessing_context='spawn',prefetch_factor=1) if workers else {}))
    start=last=time.monotonic()
    for j,blocks in loader:
        check(j==progress['nextWindow'],j)
        for indices,lengths,shared,batch in blocks:
            check(not seen.intersection(indices) and len(set(indices))==len(indices),'Duplicate')
            seen.update(indices)
            order=hashlib.sha256(order+np.asarray(indices,dtype='<i4').tobytes()).digest()
            tensors=cuda(batch)
            del batch
            for arm,pair in models.items():
                progress['losses'][arm]+=step(pair,tensors,lengths.cuda(),shared)
            progress['decisions']+=len(tensors[3])
            progress['turns']+=len(indices)
            progress['updates']+=1
            del tensors
        progress['nextWindow']=j+1
        now=time.monotonic()
        if not pilot and (j+1)%512==0:
            path=dest/f'window-{j+1}.pt'
            torch.save(dict(recipe=recipe,order=order.hex(),progress=progress,
                models={a:m.state_dict() for a,(m,_) in models.items()},
                optimizers={a:o.state_dict() for a,(_,o) in models.items()}),path)
            report(recovery=path.name,sha256=digest(path))
        if now-last>=60 or not j or j+1==len(windows):
            report(**progress,seconds=now-start,order=order.hex(),peakMiB=torch.cuda.max_memory_allocated()/2**20)
            last=now
    check(seen==set(map(int,windows.schedule[:,0])) and len(seen)==meta['accepted'],'Coverage')
    check(progress['decisions']==meta['decisions'],'Decision count')
    for arm,(model,_) in models.items():
        if not pilot:
            file=dest/(mode+'-'+arm+'.zip')
            pack_weights(file,{k:v.cpu() for k,v in model.state_dict().items()},
                    dict(mode=mode,variant='twice',context=arm,dataset=codec.menu['dataset'],
                         roles=codec.roles,positions=4096,**({'keyCache':'exact-prefix'} if mode=='wireVSS' else {})))
            report(archive=file.name,sha256=digest(file))
    report(complete=True,order=order.hex(),**progress)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=MODES)
    p.add_argument('source',type=Path)
    p.add_argument('dest',type=Path)
    p.add_argument('--pilot',action='store_true')
    p.add_argument('--workers',type=int,default=4)
    p.add_argument('--resume',type=Path)
    fit(**vars(p.parse_args()))
