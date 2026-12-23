"""Additional narrow argument keys learned inside wireVSS, shared by all slots."""
import numpy as np
import torch
from torch import nn

from position133.contract import metadata, validate
from position133.features import BINS, EMBED, HIDDEN, N_CONTEXT, VERSION, WIDTH
from position133.prepare import dest
from roles103.registry import digest, runs


class AddressContext(nn.Module):
    def __init__(self,width):
        super().__init__()
        self.embed=nn.Embedding(BINS+1,EMBED,padding_idx=0)
        self.input=nn.Linear(WIDTH+N_CONTEXT*EMBED,HIDDEN)
        self.query=nn.Linear(width,HIDDEN,bias=False)
        nn.init.zeros_(self.query.weight)

    def forward(self,q,data):
        size,owner,addr,tokens,numbers=data
        keys=torch.tanh(self.input(torch.cat((numbers,self.embed(tokens).flatten(1)),dim=-1)))
        query=self.query(q)
        # For every legal or illegal slot the score has identical semantics.
        # The ordinary signature and visibility mask is applied afterwards.
        values=(query[owner]*keys[:,None,:]).sum(-1).float()/(HIDDEN**.5)
        flat=values.new_zeros((len(q)*size,q.shape[1]))
        flat.index_copy_(0,owner*size+addr,values)
        return flat.reshape(len(q),size,q.shape[1]).transpose(1,2)


def install(model,description):
    assert description['version']==VERSION and description['hidden']==HIDDEN
    assert hasattr(model,'previous') and not hasattr(model,'position')
    assert not any(hasattr(model,k) for k in ('outcomes','progress','intent'))
    with torch.random.fork_rng(devices=[]):
        torch.random.default_generator.manual_seed(731)
        model.position=AddressContext(model.keys.out_features)


def frozen_arguments(model,description,state):
    # Calibration of public constant slots has no dynamic vm.value candidates.
    install(model,description)
    model.load_state_dict(state,strict=True)
    del model.position
    assert set(state)-set(model.state_dict())=={
        'position.embed.weight','position.input.weight','position.input.bias','position.query.weight'}


def batch_features(data,ids,size,device):
    start,lookup,addresses,words,static,prefix=data
    starts=start[ids]
    sizes=start[ids+1]-starts
    owner=np.repeat(np.arange(len(ids)),sizes)
    sub=np.arange(len(owner))-np.repeat(np.cumsum(sizes)-sizes,sizes)
    k=starts[owner]+sub
    at=lookup[ids[owner]]+sub
    addr=addresses[at].astype(np.int64)
    assert np.all(addr<size)
    x=np.concatenate((static[at],prefix[k]),axis=1)
    tokens=words[at].astype(np.int64)
    return (size,*(torch.as_tensor(t,device=device) for t in (owner,addr,tokens,x)))


def read_pack(proof,name,tag):
    path=dest/tag/name/'arrays.npz'
    assert digest(path)==proof['cache']
    with np.load(path,allow_pickle=False) as z:
        cols=tuple(z[k] for k in ('start','lookup','addr','tokens','static','prefix'))
    start,lookup,addresses,words,static,prefix=cols
    assert len(start)==1+proof['choices'] and len(lookup)==proof['choices']
    assert start[-1]==len(prefix)==proof['occurrences']
    assert len(words)==len(static)==len(addresses)==proof['optionRows']
    assert sum(v.nbytes for v in cols)==proof['cpuBytes']
    return cols


class Training:
    def __init__(self,audit,specs,info,parent):
        self.doc=validate(audit,specs)
        assert self.doc['parent']==parent and self.doc['roles']==info['roles']
        assert info['argumentContext']=='prefix' and info['mode']=='wireVSS'
        self.description=metadata(self.doc)
        self.packs={}

    def add(self,name,batch):
        proof=self.doc['packs'][name]
        assert digest(runs/name/'input4.npz')==proof['packed']
        assert batch.roles==self.doc['roles'] and len(batch.lens)==proof['rows']
        assert len(batch.gold)==proof['choices']
        self.packs[name]=read_pack(proof,name,self.doc['tag'])

    def attach(self,name,indices,batch):
        encoding,inputs,types,rows,labels=batch
        assert len(inputs)==2 and len(indices)==len(rows)
        terms=batch_features(self.packs[name],indices,types.shape[1],types.device)
        return encoding,(*inputs,terms),types,rows,labels
