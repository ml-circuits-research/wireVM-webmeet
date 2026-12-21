"""Estimate unobserved ratings for question selection. No raw responses are exported."""
from pathlib import Path
import csv, io, json, zipfile, hashlib, os
import torch
import numpy as np
from torch import nn

ROOT=Path(__file__).resolve().parents[4]
DEST=Path(__file__).resolve().parents[1]/'weights'
DATA=Path(os.environ.get('SOP_LLM_DATASET',ROOT/'sop-llm-dataset'))
SOURCES=Path(os.environ.get('PROFILE_SOURCES',ROOT/'local-data/webmeet-profile/sources'))
EDITION=json.loads((DATA/'datasets/profiling/discovery/sources.json').read_text())
HASHES={Path(a['file']).stem:a['sha256'] for a in EDITION['archives']}
AXES='social warmth order steady open practical inquiry creative helping enterprise systems'.split()

def rows(name,part='data'):
    path=SOURCES/(name+'.zip')
    if hashlib.sha256(path.read_bytes()).hexdigest()!=HASHES[name]:
        raise ValueError('Unexpected source edition')
    with zipfile.ZipFile(path) as z:
        with z.open(name+'/'+part+'.csv') as f:
            yield from csv.DictReader(io.TextIOWrapper(f,encoding='cp1252',errors='replace'),
                                      delimiter=',' if name=='SENTANCES1' else '\t')

def surveys():
    # Map each item to [-1,1], with positive values pointing to the named pole.
    items=[]
    for row in rows('RIASEC_data12Dec2018'):
        try:
            if not (18<=int(row['age'])<=95 and 30<=int(row['testelapse'])<=3600): continue
            values=[int(row[k+str(i)]) for k in 'RIASEC' for i in range(1,9)]
            tipi=[int(row['TIPI'+str(i)]) for i in range(1,11)]
        except (ValueError,TypeError):continue
        if min(values)<1 or max(values)>5 or len(set(values))==1:continue
        if min(tipi)<1 or max(tipi)>7 or len(set(tipi))==1:continue
        items.append(tipi+values)
    x=np.unique(np.array(items,dtype=np.float32),axis=0)
    t=(x[:,:10]-4)/3
    t=t.reshape(-1,2,5).transpose(0,2,1)*np.array([1,-1,1,-1,1])[None,:,None]*np.array([1,-1])
    first=np.zeros((len(t),11,10),np.float32)
    first[:,:5,:2]=t
    first[:,5:,:8]=(x[:,10:].reshape(-1,6,8)-3)/2
    big=[]
    for row in rows('BIG5'):
        try:
            if not 18<=int(row['age'])<=95: continue
            values=[int(row[k+str(i)]) for k in 'EACNO' for i in range(1,11)]
        except (ValueError,TypeError):continue
        if min(values)>=1 and max(values)<=5 and len(set(values))>1:big.append(values)
    b=np.unique(np.array(big,dtype=np.float32),axis=0).reshape(-1,5,10)
    flips=[[2,4,6,8,10],[1,3,5,7],[2,4,6,8],[1,3,5,6,7,8,9,10],[2,4,6]]
    for j,keys in enumerate(flips):
        b[:,j,np.array(keys)-1]=6-b[:,j,np.array(keys)-1]
    second=np.zeros((len(b),11,10),np.float32)
    second[:,:5,:]=(b-3)/2
    all_rows=np.concatenate([first,second])
    lengths=np.zeros(all_rows.shape[:2],dtype=np.int64)
    lengths[:len(first)]=[2]*5+[8]*6
    lengths[len(first):,:5]=10
    return torch.tensor(all_rows),torch.tensor(lengths),dict(riasec=len(first),big5=len(second))

def sample(x,n,k):
    # One observed item per selected dimension. The target excludes every visible item.
    chosen=(torch.rand(n.shape)+(n==0)*10).argsort().argsort()<k
    mask=chosen&(n>0)
    values=x.gather(2,(torch.rand(n.shape)*n).long().unsqueeze(-1)).squeeze(-1)*mask
    y=(x.sum(-1)-values)/(n-mask.long()).clamp(min=1)
    return torch.cat([values,mask.float()],1),y,(n>0),mask

def fit():
    torch.manual_seed(518)
    x,n,counts=surveys()
    idx=torch.randperm(len(x))
    train,test=idx[:int(.85*len(x))],idx[int(.85*len(x)):]
    model=nn.Sequential(nn.Linear(22,48),nn.Tanh(),nn.Linear(48,11),nn.Tanh())
    opt=torch.optim.AdamW(model.parameters(),lr=.003)
    for epoch in range(12):
        for ids in train[torch.randperm(len(train))].split(512):
            inp,y,ok,_=sample(x[ids],n[ids],torch.randint(1,12,(len(ids),1)))
            loss=((model(inp)-y).square()*ok).sum()/ok.sum()
            opt.zero_grad()
            loss.backward()
            opt.step()
    means=(x[train].sum(-1)/n[train].clamp(min=1)).sum(0)/(n[train]>0).sum(0)
    report=dict(adults=counts,train=len(train),heldOut=len(test),seed=518,metrics={})
    with torch.no_grad():
        for count in (5,10):
            inp,y,ok,seen=sample(x[test],n[test],count)
            pred=model(inp)
            for group,mask in [('observed',ok&seen),('unseen',ok&~seen)]:
                def rmse(v):return round(float((v-y)[mask].square().mean().sqrt())*50,3)
                report['metrics'][f'{group}_{count}']={'rmse':rmse(pred),'meanBaseline':rmse(means),'targets':int(mask.sum())}
    pack=dict(axes=AXES,means=means.tolist(),layers=[dict(weight=l.weight.detach().tolist(),bias=l.bias.detach().tolist()) for l in [model[0],model[2]]])
    DEST.mkdir(exist_ok=True)
    (DEST/'ratings.json').write_text(json.dumps(pack,separators=(',',':'))+'\n')
    print(json.dumps(report,indent=2))
    return report

if __name__=='__main__':fit()
