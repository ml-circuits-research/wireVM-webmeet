"""A learned directed relation inside the wireVSS operation and pointer policy.

All memberships describe offered addresses and completed effects only.
No training labels enter these functions.
"""
import torch
from torch import nn
import torch.nn.functional as F

SIZE=48
LINK=24
HIDDEN=64
WORD=12
BINS=8192


def total(value,owner,n):
    out=value.new_zeros((n,*value.shape[1:]))
    return out.index_add_(0,owner,value)


def best(value,owner,n):
    out=value.new_full((n,*value.shape[1:]),-torch.inf)
    index=owner if value.ndim==1 else owner[:,None].expand_as(value)
    return out.scatter_reduce_(0,index,value,reduce='amax',include_self=True)


def marginal(value,owner,n):
    # Every address has at least one occurrence. Grouping happens after
    # directional scoring and is stable even for large absolute logits.
    peak=best(value.detach(),owner,n)
    return peak+total((value-peak[owner]).exp(),owner,n).log()


class Directions(nn.Module):
    def __init__(self,width,actions):
        super().__init__()
        self.words=nn.Embedding(BINS+1,WORD,padding_idx=0)
        self.input=nn.Linear(40+8*WORD,SIZE)
        self.endpoints=nn.Linear(SIZE,2*(LINK+1))
        self.distance=nn.Embedding(65,8)
        self.published=nn.Embedding(2,8,padding_idx=0)
        self.bias=nn.Linear(8,1)
        self.unit=nn.Linear(SIZE+16+16,HIDDEN)
        self.pool=nn.Linear(HIDDEN*2+16,HIDDEN)
        self.operation=nn.Linear(HIDDEN,actions,bias=False)
        self.query=nn.Linear(width,HIDDEN,bias=False)
        self.previous=nn.Linear(width,8,bias=False)
        for module in (self.operation,self.query,self.previous):
            nn.init.zeros_(module.weight)

    def static(self,t):
        h=self.input(torch.cat([t['x'],self.words(t['words']).flatten(1)],-1)).tanh().float()
        uid=t['uid']
        count=total(h.new_ones(len(h)),uid,t['units'])
        hidden=total(h,uid,t['units'])/count[:,None]
        src,dst=self.endpoints(h).float().chunk(2,-1)
        i,j=t['oi'],t['oj']
        score=(src[i,:LINK]*dst[j,:LINK]).sum(-1)/LINK**.5+src[i,-1]+dst[j,-1]
        # Evaluate the signed interval embedding once for each gap class.
        score=score+self.bias(self.distance.weight).float().flatten()[t['bucket']]
        return hidden,marginal(score,t['group'],t['pairs'])

    def incorporate(self,t):
        addr,initial=self.static(t)
        step,source,target=t['step'],t['left'],t['right']
        hist=t['history']
        count=len(hist)
        cases=t['batch']
        published=t['visible'].new_zeros(len(source))
        published.index_fill_(0,t['seen'],1)
        adjustment=F.linear(self.published.weight,self.bias.weight).flatten().float()
        rel=initial[t['visible']]+adjustment[published]
        strength=rel.sigmoid()
        incident=[]
        for own,other in ((source,target),(target,source)):
            # Directional support, including relation to the most recently
            # referenced visible addresses. No lookup order is assumed.
            mass=total(strength,own,count)
            incident.extend([best(rel,own,count),marginal(rel,own,count),mass.log1p(),
                total(strength*hist[other,5],own,count),
                total(strength*hist[other,6],own,count),
                total(strength*hist[other,1],own,count).log1p(),
                total(strength*hist[other,2],own,count).log1p(),
                total(strength*published,own,count).log1p()])
        d=torch.stack(incident,-1)
        h=self.unit(torch.cat([addr[t['index']],hist.log1p(),d],-1)).tanh().float()
        normal=t['n'].clamp_min(1).float().sqrt()[:,None]
        average=total(h,step,cases)/normal
        peak=best(h,step,cases).clamp_min(-1)
        # Total evidence of directed uses and recent calls can influence any
        # next operation including STOP. A zero initialization preserves the
        # entire inherited policy before the first update.
        counts=total(torch.cat([d[:,[2,3,4,5,6,7,10,11,12,13,14,15]],
                               hist[:,[0,1,2,4]]],-1),step,cases).log1p()
        pooled=self.pool(torch.cat([average,peak,counts],-1)).tanh()
        msg=self.operation(pooled).float()*(t['n']>0)[:,None]
        return msg,(t,h,rel)

    def keys(self,q,previous,memory):
        t,h,rel=memory
        slots=q.shape[1]
        owner=t['owners']
        linked=t['local']
        keys=h[linked]
        score=(keys[:,None,:]*self.query(q)[owner]).sum(-1).float()/HIDDEN**.5
        if slots>1 and len(owner):
            prior=t['inverse'].gather(1,previous.clamp_min(0).long())
            prior=torch.where(previous>=0,prior,-1)[owner]
            valid=prior>=0
            first=prior.clamp_min(0)
            other=t['ordinal'][:,None]
            n=t['n'][owner,None]
            start=t['start'][owner,None]
            forward=rel[start+first*n+other]
            reverse=rel[start+other*n+first]
            delta=forward-reverse
            extra=torch.stack([forward,reverse,forward.sigmoid(),reverse.sigmoid(),
                               delta,delta.tanh(),(other==first).float(),torch.ones_like(forward)],-1)
            weight=self.previous(q[:,1:])[owner]
            pair=(weight*extra).sum(-1).float()/8**.5
            score=score+F.pad(pair*valid,(1,0))
        fused=total(score*t['fraction'][:,None],t['physical'],len(q)*t['size'])
        return fused.reshape(len(q),t['size'],slots).transpose(1,2)
