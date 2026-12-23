"""Sparse additive key vectors on top of the same operation-conditioned query."""
import numpy as np
import torch
from torch import nn

from outcomes118.features import VERSION, select
from outcomes118.contract import metadata, validate
from roles103.registry import digest, runs


class OutcomeKeys(nn.Module):
    def __init__(self,model,description):
        super().__init__()
        assert description['version']==VERSION
        self.terms = len(description['features'])
        self.arity = model.arity
        # Direct construction preserves the training RNG. The last rows
        # score equality to each earlier address in this one decision.
        self.weight = nn.Parameter(model.keys.weight.new_zeros((self.terms+self.arity-1,
                                                               model.keys.out_features)))

    def forward(self,q,previous,links):
        n,a,width = q.shape
        assert a==self.arity and previous.shape==(n,a-1)
        size,events = links
        assert events.ndim==2 and events.shape[1]==4
        # Keys are shared. Compute one dot product per coordinate and
        # operation-conditioned query, then gather by sparse occurrences.
        terms = nn.functional.linear(q,self.weight).float().transpose(1,2) / width**.5
        score = terms.new_zeros((n*size,a))
        if len(events):
            row,column,plain,ordered = events.T
            # Unknown coordinates have neutral contribution, as in JavaScript.
            values = (terms[row,plain.clamp_min(0)]*(plain>=0)[:,None] +
                      terms[row,ordered.clamp_min(0)]*(ordered>=0)[:,None])
            score.index_add_(0,row*size+column,values)
        # At slot j, only slots strictly before it have been selected.
        earlier = torch.arange(a,device=q.device)
        allowed = (earlier[:-1,None]<earlier[None,:]) & (previous>=0)[:,:,None]
        target = torch.arange(n,device=q.device)
        location = target[:,None]*size+previous.clamp_min(0)
        score.index_add_(0,location.flatten(),(terms[:,self.terms:]*allowed).flatten(0,1))
        return score.view(n,size,a).transpose(1,2)


def install(model,description):
    assert not hasattr(model,'outcomes') and hasattr(model,'previous')
    model.outcomes = OutcomeKeys(model,description)


def extend(inputs,types,prefixes,indices):
    assert len(inputs)==2
    links = torch.as_tensor(prefixes.take(indices),dtype=torch.long,device=types.device)
    return (*inputs,(types.shape[1],links))


class Training:
    def __init__(self,audit,specs,info,parent):
        self.doc = validate(audit,specs)
        assert self.doc['parent']==parent and self.doc['roles']==info['roles']
        assert info['argumentContext']=='prefix' and info['mode']=='wireVSS'
        self.description = metadata(self.doc)
        self.packs = {}

    def add(self,name,batch):
        check = self.doc['packs'][name]
        assert digest(runs/name/'input4.npz')==check['packed']
        assert batch.roles==self.doc['roles'] and len(batch.lens)==check['rows']
        packed = select(batch,self.description['features'])
        assert len(packed.start)==check['choices'] and len(packed.columns)==check['occurrences']
        assert not len(packed.columns) or np.min(packed.columns[:,1:])>=0
        self.packs[name] = packed

    def attach(self,name,indices,batch):
        encoding,inputs,types,rows,labels = batch
        assert len(rows)==len(indices)
        return encoding,extend(inputs,types,self.packs[name],indices),types,rows,labels
