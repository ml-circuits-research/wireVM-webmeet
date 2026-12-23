"""Training-only name and cardinality probe. Emits scores, never tool calls."""
import gzip
from collections import Counter
from argparse import ArgumentParser
from pathlib import Path
import hashlib
import json
import sys

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from spelling159.prepare import directory,internal,proofs,schedule
from roles103.registry import digest,dump,read,root,runs
from edges143.layers import total,best,marginal

arms=('numeric','shape','folded')
seed=731


def expand(lengths):
    offsets=lengths.cumsum(0)-lengths
    index=torch.repeat_interleave(torch.arange(len(lengths)),lengths)
    return offsets,index,torch.arange(len(index))-offsets[index]


class Data:
    def __init__(self,folder,pinned):
        path=folder/'index.json'
        assert digest(path)==pinned
        index=self.index=read(path)
        assert all(digest(root/f)==v for f,v in index['methods'].items())
        assert index['schedule']==schedule and index['titleProof']==proofs['titles']
        self.records=[]
        cols={}
        base=0
        for key,shard in index['packs'].items():
            path=folder/shard['file']
            assert digest(path)==shard['generated']
            self.records.extend((key,i,r) for i,r in enumerate(shard['rows']))
            with np.load(path,allow_pickle=False) as z:
                for name in z.files:
                    value=z[name]
                    if name in ('p','q'):
                        value=np.diff(value)
                    if name=='uid':
                        value=value.astype('i8')+base
                    if value.dtype.kind in ('i','u'):
                        value=value.astype('i8')
                    cols.setdefault(name,[]).append(torch.as_tensor(value))
            base+=shard['units']
        self.cols={k:torch.cat(v) for k,v in cols.items()}
        self.fit=torch.tensor([i for i,(_,_,r) in enumerate(self.records) if not internal(r['parent'])])
        self.test=torch.tensor([i for i,(_,_,r) in enumerate(self.records) if internal(r['parent'])])
        self.classes=self.cols['count'][self.fit].unique().sort().values
        for key in ('p','q'):
            counts=self.cols[key]
            self.cols['start_'+key]=counts.cumsum(0)-counts
        assert len(self.records)==len(self.fit)+len(self.test)==6731
        assert len(self.cols['addr'])==base==416805

    def batch(self,ids,arm):
        c=self.cols
        n=c['p'][ids]
        low,owner,order=expand(n)
        offsets=c['start_p'][ids]
        addr=offsets[owner]+order
        _,group,local=expand(c['q'][ids])
        ix=c['start_q'][ids][group]+local
        link=c['uid'][ix]-offsets[group]+low[group]
        assert torch.equal(owner[link],group)
        observed=c['geom'][ix],c['shape'][ix],c['folded' if arm=='folded' else 'words'][ix]
        inputs=(observed[0],observed[1] if arm!='numeric' else torch.zeros_like(observed[1]),
                observed[2],link,owner,n)
        target=(c['y'][addr],c['first'][ids]+low,c['count'][ids])
        return inputs,target,(addr,low)


class Probe(nn.Module):
    def __init__(self,classes):
        super().__init__()
        self.embed=nn.Embedding(8193,12,padding_idx=0)
        self.proj=nn.Linear(40+64+8*12,64)
        self.shared=nn.Linear(64,48)
        self.score=nn.Linear(48,2)
        self.count=nn.Linear(48*2+1,len(classes))
        self.register_buffer('classes',classes)

    def forward(self,x,shape,words,link,owner,n):
        # All mentions participate in their offered address. Cross-address
        # pooling is symmetric, with no privileged input sequence or count.
        z=self.proj(torch.cat([x,shape,self.embed(words).flatten(1)],1)).tanh()
        ones=z.new_ones(len(link))
        addr=total(z,link,len(owner))/total(ones,link,len(owner))[:,None]
        h=self.shared(addr).tanh()
        member,first=self.score(h).unbind(1)
        group=total(h,owner,len(n))/n.sqrt()[:,None]
        high=best(h,owner,len(n))
        amount=total(member.sigmoid(),owner,len(n)).log1p()[:,None]
        return member,first,self.count(torch.cat([group,high,amount],1))

    def loss(self,inputs,labels):
        member,initial,size=self(*inputs)
        y,first,counts=labels
        owner,n=inputs[-2:]
        logp=marginal(initial,owner,len(n))-initial[first]
        occupancy=F.binary_cross_entropy_with_logits(member,y.float(),reduction='none')
        sizes=F.cross_entropy(size,torch.searchsorted(self.classes,counts),reduction='none')
        return (total(occupancy,owner,len(n))/n+logp+sizes).mean()


@torch.inference_mode()
def evaluate(model,data,arm):
    c=data.cols
    for ids in data.test.split(32):
        inputs,(wanted,first,quantity),(address,base)=data.batch(ids,arm)
        member,next_score,size=model(*inputs)
        estimates=model.classes[size.argmax(1)]
        for j,i in enumerate(ids.tolist()):
            key,row,r=data.records[i]
            n=int(quantity[j])
            pred=int(estimates[j])
            a=int(base[j])
            b=a+int(inputs[-1][j])
            rank=member[a:b].argsort(descending=True,stable=True)
            actual=int(next_score[a:b].argmax())
            t=wanted[a:b]
            correct=t.nonzero().flatten()
            assert n==len(correct) and t[int(first[j])-a]
            assert torch.isfinite(member[a:b]).all() and torch.isfinite(next_score[a:b]).all()
            def hits(count):
                return int(t[rank[:count]].sum())
            k=min(pred,b-a)
            matched=hits(pred)
            yield dict(id=r['id'],parent=r['parent'],source=key,row=row,offered=b-a,expected=n,predicted=pred,
                exactCount=pred==n,first=actual==int(first[j])-a,anyTitle=bool(t[actual]),
                exactFirst=int(first[j])-a,chosenFirst=actual,labels=correct.tolist(),
                ranked=rank[:max(n,pred)].tolist(),topKnown=hits(n),topExact=hits(n)==n,
                topPredicted=matched,predictedExact=n==matched==pred,
                omissions=n-matched,extras=k-matched,excessOverOffers=pred-k,
                items=[dict(local=p,uppercase=bool(c['case'][address[a+p]]),repeat=bool(c['repeated'][address[a+p]]),
                    known=bool((rank[:n]==p).any()),predicted=bool((rank[:pred]==p).any())) for p in correct.tolist()])


def scores(rows):
    total=Counter()
    sections={}
    for r in rows:
        for key in ('all','asked/'+str(r['expected'])):
            part=sections.setdefault(key,Counter())
            part['requests']+=1
            for name in ('expected','predicted','first','anyTitle','exactCount','topKnown','topExact',
                         'topPredicted','predictedExact','omissions','extras','excessOverOffers'):
                part[name]+=int(r[name])
        for x in r['items']:
            for key in (('withUpper' if x['uppercase'] else 'noUpper'),('repeated' if x['repeat'] else 'once')):
                total[key]+=1
                total[key+'Known']+=int(x['known'])
                total[key+'Predicted']+=int(x['predicted'])
    return dict(sections=sections,names=total)


def fit(tag,arm,pin):
    torch.set_num_threads(1)
    torch.manual_seed(seed)
    torch.use_deterministic_algorithms(True)
    data=Data(directory(tag),pin)
    model=Probe(data.classes)
    opt=torch.optim.AdamW(model.parameters(),lr=.001)
    random=torch.Generator().manual_seed(seed)
    plan=hashlib.sha256()
    trace=[]
    for epoch in range(12):
        total_loss=0.
        batches=data.fit[torch.randperm(len(data.fit),generator=random)].split(32)
        for ids in batches:
            plan.update(ids.numpy().astype('<i8').tobytes())
            inputs,target,_=data.batch(ids,arm)
            opt.zero_grad(set_to_none=True)
            loss=model.loss(inputs,target)
            assert torch.isfinite(loss)
            loss.backward()
            opt.step()
            total_loss+=float(loss.detach())*len(ids)
        trace.append(total_loss/len(data.fit))
        print(epoch+1,trace[-1],flush=True)
    model.eval()
    rows=list(evaluate(model,data,arm))
    assert len({r['id'] for r in rows})==len(data.test)
    out=runs/'spelling159'/tag/arm
    out.mkdir(parents=True,exist_ok=False)
    raw=out/'internal.jsonl.gz'
    with raw.open('xb') as f:
        f.write(gzip.compress(b''.join((json.dumps(r,separators=(',',':'))+'\n').encode() for r in rows),mtime=0))
    state={k:hashlib.sha256(v.detach().numpy().tobytes()).hexdigest() for k,v in model.state_dict().items()}
    result=dict(arm=arm,features=pin,seed=seed,plan=plan.hexdigest(),loss=trace,classes=data.classes.tolist(),
        source=digest(here/'probe.py'),layers=digest(here.parent/'edges143/layers.py'),states=state,
        population=data.index['summary'],predictions=digest(raw),**scores(rows))
    dump(out/'probe.json',result)
    print(result['sections']['all'])


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('arm',choices=arms)
    cli.add_argument('pin')
    args=cli.parse_args()
    fit(args.tag,args.arm,args.pin)
