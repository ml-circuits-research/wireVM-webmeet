"""Extra supervised objective on ordered pairs from completed training traces only."""
import numpy as np
import torch
from torch.nn import functional as F
from edges143.inputs import expand,offsets
from edges143.layers import best,total


def targets(lab,which,ids,within,data,device):
    assert np.array_equal(lab['steps'],data['step_ptr'])
    n=np.diff(data['addr_ptr'])[ids[within]]
    lo,hi=lab['ptr'][which],lab['ptr'][which+1]
    owner,j=expand(hi-lo)
    local=lab['cells'][lo[owner]+j]
    assert np.all(local<n[owner]**2)
    cells=offsets(n*n)[owner]+local
    active=lab['active'][which]&(n>0)
    safe=lab['safe'][which]
    # Give a row the same auxiliary mass irrespective of its number of
    # examples. Half on its initial decision and half evenly over all its
    # prefixes, including the initial one. A disabled label never acquires
    # weight from neighbouring decisions.
    length=np.diff(lab['steps'])[ids[within]]
    first=which==lab['steps'][ids[within]]
    importance=(first.astype(np.float32)+1./length)*.5*active/len(ids)
    def tensor(x,dtype):
        return torch.as_tensor(np.ascontiguousarray(x),device=device,dtype=dtype)
    return (tensor(owner,torch.long),tensor(cells,torch.long),tensor(hi-lo,torch.float32),
            tensor(safe,torch.bool),tensor(importance,torch.float32))


def costs(logits,group,targets):
    """Uniform target over remaining edges or a null class, explicit partial masks.

    A constant zero logit for the null class anchors the scale. Incomplete
    evidence can encourage known positives but must never suppress unknowns.
    """
    owner,cells,num,safe,_=targets
    n=len(num)
    peak=best(logits.detach(),group,n).clamp_min(0)
    logz=peak+((-peak).exp()+total((logits-peak[group]).exp(),group,n)).log()
    good=logits[cells]
    denom=num.clamp_min(1)
    complete=logz-total(good,owner,n)/denom
    partial=total(F.softplus(-good),owner,n)/denom
    return torch.where(safe,complete,partial)


def objective(memory,targets,mass):
    logits,group=memory
    value=costs(logits,group,targets)
    assert value.shape==mass.shape==targets[-1].shape
    return (value*mass*targets[-1]).sum()
