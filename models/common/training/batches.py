"""Tensor packing only. JS supplies observations, labels, role edges and the bipolar basis."""
import base64
import json
import subprocess
from collections import Counter
from itertools import islice
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import numpy as np
import torch

from .data import HERE,PIN,training_groups


def read(child):
    line=child.stdout.readline()
    if not line:raise RuntimeError('The JS replay worker failed')
    return json.loads(line)


def request(child,value):
    child.stdin.write(json.dumps(value,separators=(',',':'))+'\n')
    child.stdin.flush()
    return read(child)


def replay_batches(children,stream):
    # Never shard a conversation. Consume results in source order so symbol
    # addresses, labels and optimizer batches are independent of worker count.
    with ThreadPoolExecutor(max_workers=len(children)) as pool:
        while True:
            pending=[]
            for child in children:
                batch=list(islice(stream,64))
                if not batch:break
                expected=[r['split']=='dev' for group in batch for r in group if r.get('example')!='context']
                pending.append((pool.submit(request,child,batch),expected))
            if not pending:return
            for job,expected in pending:
                result=job.result()
                if result['dev']!=expected:raise ValueError('Replay changed target order or split')
                if expected:yield result


def prepare(mode,probe,workers=1,experiment='withWeak'):
    policy=json.loads((HERE.parents[1]/'splits.json').read_text())
    spec=policy['training']
    include_weak=spec['experiments'][experiment]['includeWeak']
    splits=(spec['split'],policy['development']['checkpointSplit'])
    if splits!=('train','dev') or policy['sealed']['readableByTrainer'] or policy['newConversations']:
        raise ValueError('Expected original training and development sources only')
    if workers<1:raise ValueError('Expected a positive worker count')
    with ExitStack() as stack:
        children=[stack.enter_context(subprocess.Popen(
            ['node','--v8-pool-size=1',HERE/'replay.mjs',mode],stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,text=True,encoding='utf-8')) for _ in range(workers)]
        child=children[0]
        header=read(child)
        headers=[read(other) for other in children[1:]]
        if header['enabled']!=policy['modules'] or any(h!=header for h in headers):
            raise ValueError('Mismatched module manifest or replay worker')
        menu=header['config']
        keys={'[0,[[0,0,0]],[]]':0}
        for symbol in header['constants']:keys[symbol]=len(keys)
        if len(keys)!=menu['constants']+1:raise ValueError('Ambiguous constant')
        stream=training_groups(header['enabled'],splits=splits,probe=probe)
        if not include_weak:
            stream=(g for g in stream if g[0]['source'] not in PIN['weak_labels'])
        lens,ids,labels,dev=[],[],[],[]
        totals=Counter()
        for result in replay_batches(children,stream):
            remap=np.fromiter((keys.setdefault(s,len(keys)) for s in result['symbols']),np.int32)
            ids.append(remap[result['ids']])
            gold=np.array(result['gold'],dtype=np.int32)
            gold[:,0]+=len(lens)
            labels.append(gold)
            lens.extend(result['lens'])
            dev.extend(result['dev'])
            totals.update(zip(result['domains'],result['dev']))
            if len(labels)%200==0:print(mode,len(lens),'verified turns',flush=True)
        for other in children[1:]:
            other.stdin.close()
            if other.wait():raise RuntimeError('Replay failed')
        print(mode,'counts by module and development flag',dict(totals),flush=True)
        if not any(dev) or all(dev):raise ValueError('Empty split')
        types,sizes,edges,offset,pairs=[],[],[],[0],[]
        for key in keys:
            kind,features,links=json.loads(key)
            types.append(kind)
            sizes.append(len(features))
            edges.extend(links)
            offset.append(len(edges))
            pairs.append(np.asarray(features,dtype=np.uint32))
        del keys
        features=np.concatenate(pairs)
        del pairs
        sizes=np.asarray(sizes,dtype=np.int32)
        vectors=bind(child,features,np.cumsum(sizes)-sizes,menu['dim'])
        child.stdin.close()
        if child.wait():raise RuntimeError('Replay failed')
    return menu,dict(dev=np.asarray(dev,bool),wire=np.concatenate(ids),gold=np.concatenate(labels),
                     lens=np.asarray(lens,np.int32),types=np.asarray(types,np.int32),sizes=sizes,
                     vectors=vectors,terms=features[:,2],offset=np.array(offset),edges=np.array(edges))


def basis_for(child,pairs,D):
    # Distinct, full 32-bit seeds for the VSA. The learned term in column 2
    # is the only quantity indexed by the smaller embedding table.
    cache={}
    seeds,indices=np.unique(pairs[:,:2],return_inverse=True)
    missing=[int(k) for k in seeds if int(k) not in cache]
    for i in range(0,len(missing),4096):
        part=missing[i:i+4096]
        raw=base64.b64decode(request(child,{'seeds':part}),validate=True)
        bits=np.frombuffer(raw,dtype=np.uint8).reshape(len(part),D//8)
        vectors=2*np.unpackbits(bits,axis=1,bitorder='little').astype(np.int8)-1
        for k,v in zip(part,vectors,strict=True):
            cache[k]=v if k else np.zeros(D,dtype=np.int8)
    return np.stack([cache[int(k)] for k in seeds]),indices.astype(np.int32).reshape(-1,2)


def bind(child,pairs,starts,D):
    basis,indices=basis_for(child,pairs,D)
    maximum=int(np.diff(np.append(starts,len(indices))).max())
    if maximum>np.iinfo(np.int16).max:
        raise ValueError('Bundle exceeds signed 16-bit storage')
    vectors=np.empty((len(starts),D),dtype=np.int8 if maximum<=127 else np.int16)
    def fill(i):
        j=min(len(starts),i+512)
        block=indices[starts[i]:starts[j] if j<len(starts) else len(indices)]
        bound=basis[block[:,0]]*basis[block[:,1]]
        vectors[i:j]=np.add.reduceat(bound,starts[i:j]-starts[i],axis=0,dtype=vectors.dtype)
    if len(starts)<=512:
        fill(0)
    else:
        for i in range(0,len(starts),512):fill(i)
    return vectors



class Batches:
    def __init__(self,menu,d,device,batch_size):
        self.device=device
        self.batch_size=batch_size
        self.constants=menu['constants']
        self.offset=d['offset']
        edge=d['edges']
        codes,index=np.unique(edge[:,1],return_inverse=True)
        self.roles=codes.tolist()
        self.edges=np.stack([edge[:,0],index+1],axis=-1).astype(np.int32)
        self.dev=d['dev']
        self.lens=d['lens']
        self.starts=np.cumsum(self.lens)-self.lens
        self.wire=d['wire']
        self.gold=d['gold']
        self.actions=np.bincount(self.gold[:,0])
        self.before=np.cumsum(self.actions)-self.actions
        self.types=d['types']
        self.sizes=d['sizes']
        self.vectors=torch.from_numpy(d['vectors']).to(device)
        big=np.zeros((len(self.sizes),max(self.sizes)),np.int16)
        start=np.cumsum(self.sizes)-self.sizes
        for i in range(big.shape[1]):
            mask=self.sizes>i
            big[mask,i]=d['terms'][start[mask]+i]
        self.terms=torch.from_numpy(big).to(device)

    def indices(self,valid,epoch):
        return np.flatnonzero(self.dev==valid)

    def order(self,valid,epoch):
        rng=np.random.default_rng(331+epoch)
        idx=self.indices(valid,epoch)
        if not len(idx):raise ValueError('Empty batch schedule')
        rng.shuffle(idx)
        idx=idx[np.argsort(self.lens[idx]//8,kind='stable')]
        groups=[idx[i:i+self.batch_size] for i in range(0,len(idx),self.batch_size)]
        rng.shuffle(groups)
        return groups

    def batch(self,idx):
        S=self.constants
        n=self.lens[idx]
        grid=np.arange(max(n))
        ids=self.wire[np.where(grid<n[:,None],self.starts[idx,None]+grid,0)]
        ids[grid>=n[:,None]]=0
        keys,inv=np.unique(np.concatenate([np.arange(S+1),ids.ravel()]),return_inverse=True)
        inv=inv[S+1:].reshape(ids.shape)
        kinds=np.concatenate([np.broadcast_to(self.types[1:S+1],(len(ids),S)),self.types[ids]],axis=1)
        length=self.actions[idx]
        a,j=np.where(np.arange(max(length))<length[:,None])
        labels=self.gold[self.before[idx[a]]+j]
        def tensor(x):
            return torch.as_tensor(x,dtype=torch.long,device=self.device)
        where=tensor(keys)
        encoded=(self.vectors[where],self.terms[where].long(),tensor(self.sizes[keys]))

        # A separate snapshot for each choose position. Include only the
        # existing prefix. No incoming edges from calls not yet executed.
        row=a
        count=self.constants+labels[:,1]
        width=self.constants+ids.shape[1]
        wires=np.broadcast_to(np.arange(1,width+1),(len(row),width)).copy()
        grid=np.arange(ids.shape[1])
        wires[:,self.constants:]=self.wire[np.where(grid<labels[:,1,None],self.starts[idx[row],None]+grid,0)]
        wires[np.arange(width)>=count[:,None]]=0
        start=self.offset[wires]
        lengths=(self.offset[wires+1]-start).reshape(-1)
        ix=np.flatnonzero(lengths)
        length=lengths[ix]
        src=np.repeat(ix,length)
        edge=np.repeat(start.reshape(-1)[ix]-(length.cumsum()-length),length)+np.arange(len(src))
        dest,role=self.edges[edge].T
        if np.any(dest>=count[src//width]):raise ValueError('Reference to a future result')
        # Which links start at a call or a result of this request: a wire at or after its first choose position.
        # A policy with marks on keys (policy.py) lets such a wire send nothing back into the sequence.
        late=src%width>=(self.constants+self.gold[self.before[idx[row]],1])[src//width]
        dest=dest+src//width*width
        graph=torch.as_tensor(np.stack((src,dest,role,late)),device=self.device,dtype=torch.long)
        return encoded,(tensor(inv),graph),tensor(kinds),tensor(a),tensor(labels)
