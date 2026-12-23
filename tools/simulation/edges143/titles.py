"""Auxiliary ranking of verified remaining creation titles during training only.

An empty scene supplies no confirmed safe non-creation control under the
node audit. This objective is explicitly conditional on a verified new node.
It never predicts an action nor rewards a guess that the visitor wants one.
"""
import numpy as np
import torch
from torch import nn
from edges143.layers import best,total,HIDDEN
from edges143.contract import proofs
from nodes146 import targets


def registry():
    return targets.index(proofs['titles'])


def select(lab,which,rows,within,device):
    chosen=targets.select(lab,which)
    owner,cells=chosen['owner'],chosen['cells']
    num=chosen['num']
    eligible=chosen['safe'] & (num>0)
    # The next role is conditional only on the set of known positives.
    # Do not infer it across an unknown earlier publication.
    ordered=(chosen['next_local']>=0)&(num>1)
    use=np.flatnonzero(ordered)
    next_cell=(chosen['start']+chosen['next_local'])[use]
    assert not len(next_cell) or np.isin(next_cell,cells).all()
    # Equal mass for each observed creation-bearing episode. Give half to
    # its first choice and divide the rest across all of its choices.
    length=np.diff(lab['steps'])[rows[within]]
    first=which==lab['steps'][rows[within]]
    weight=.5*(1./length+first.astype(np.float64))/len(rows)
    def tensor(value,dtype=torch.long):
        return torch.as_tensor(np.ascontiguousarray(value),dtype=dtype,device=device)
    return (tensor(owner),tensor(cells),tensor(num,torch.float32),tensor(eligible,torch.bool),
            tensor(use),tensor(next_cell),tensor(weight,torch.float32))


def local_logz(value,owner,n):
    # Some decisions have no offered address or no known positive title.
    # Set their unused normalizer to zero without differentiating log(0).
    high=best(value.detach(),owner,n)
    peak=torch.where(torch.isfinite(high),high,torch.zeros_like(high))
    z=total((value-peak[owner]).exp(),owner,n)
    return peak+z.clamp_min(1.).log()


def costs(members,next_score,step,selected):
    owner,cells,num,eligible,use,first,_=selected
    n=len(num)
    membership=local_logz(members,step,n)-total(members[cells],owner,n)/num.clamp_min(1.)
    order=local_logz(next_score[cells],owner,n)[use]-next_score[first]
    later=total(order,use,n)
    both=eligible.to(members.dtype)+total(torch.ones_like(order),use,n)
    return (membership*eligible+later)/both.clamp_min(1.)


class TeachingHead(nn.Module):
    """Read a shared hidden key only during fitting. Never export this layer."""
    def __init__(self):
        super().__init__()
        with torch.random.fork_rng(devices=[]):
            torch.random.default_generator.manual_seed(731)
            self.read=nn.Linear(HIDDEN,2,bias=False)

    def forward(self,keys,step,selected,mass):
        member,sequence=self.read(keys).float().unbind(-1)
        value=costs(member,sequence,step,selected)
        assert value.shape==mass.shape==selected[-1].shape
        return (value*mass*selected[-1]).sum()
