"""Models over the same live wire memory. All operators and argument domains come from editor contracts."""
import math
import torch
from torch import nn
import torch.nn.functional as F
WIDTH=192
FEATURES=80
DEPTH=5

class Block(nn.Module):
    def __init__(self, width, heads):
        super().__init__()
        self.ln1, self.ln2 = nn.LayerNorm(width), nn.LayerNorm(width)
        self.attn = nn.Linear(width, 3 * width)
        self.proj = nn.Linear(width, width)
        self.mlp = nn.Sequential(nn.Linear(width, 4 * width), nn.GELU(), nn.Linear(4 * width, width))
        self.heads = heads

    def forward(self, x, cache=None):
        """cache: None in training; in generation a list that keeps this block's keys and values, so a new
        token attends to the earlier ones without computing them again."""
        b, t, c = x.shape
        q, k, v = self.attn(self.ln1(x)).split(c, dim=2)
        q, k, v = (z.view(b, t, self.heads, c // self.heads).transpose(1, 2) for z in (q, k, v))
        if cache is not None:
            if cache:
                k, v = torch.cat([cache[0], k], dim=2), torch.cat([cache[1], v], dim=2)
            cache[:] = [k, v]
        y = F.scaled_dot_product_attention(q, k, v, is_causal=t > 1)
        x = x + self.proj(y.transpose(1, 2).reshape(b, t, c))
        return x + self.mlp(self.ln2(x))

class EditorPolicy(nn.Module):
    def __init__(self,mode,catalog,roles):
        super().__init__()
        self.mode=mode
        self.passes=2
        self.messages=nn.Embedding(2*(len(roles)+1),WIDTH)
        nn.init.normal_(self.messages.weight,std=WIDTH**-.5)
        nn.init.zeros_(self.messages.weight[:2])
        self.words=nn.Embedding(catalog['bins'],FEATURES,padding_idx=0)
        self.bundle=nn.Linear(catalog['dim'],WIDTH,bias=False)
        self.lexical=nn.Linear(FEATURES,WIDTH)
        self.start=nn.LayerNorm(WIDTH)
        self.keys=nn.Linear(WIDTH,WIDTH)
        if mode=='wireVSS':
            self.pos=nn.Embedding(catalog['positions'],WIDTH)
            nn.init.normal_(self.pos.weight,std=.02)
            self.blocks=nn.Sequential(*(Block(WIDTH,WIDTH//64) for _ in range(DEPTH)))
            self.read=nn.LayerNorm(WIDTH)
        elif mode=='toolVSS':
            self.project=nn.Sequential(nn.Linear(WIDTH,WIDTH*2),nn.GELU(),nn.Linear(WIDTH*2,WIDTH))
            self.read=nn.Sequential(nn.LayerNorm(WIDTH*2),nn.Linear(WIDTH*2,WIDTH*2),nn.GELU(),
                                    nn.Linear(WIDTH*2,WIDTH),nn.LayerNorm(WIDTH))
        else:
            raise ValueError(mode)
        slots=catalog['slots']
        self.constants=catalog['constants']
        self.arity=max(map(len,slots))
        self.op=nn.Linear(WIDTH,len(slots))
        self.role=nn.Embedding(len(slots)*self.arity,WIDTH)
        self.query=nn.Sequential(nn.Linear(WIDTH*2,WIDTH*2),nn.GELU(),nn.Linear(WIDTH*2,WIDTH))
        self.register_buffer('domain',torch.tensor(catalog['domain'],dtype=torch.bool),persistent=False)

    def embed(self,vectors,terms,count):
        # Each learned component is a hashed role-value feature. The fixed contribution
        # is the exact 1024-channel bundle of bound bipolar role and value vectors.
        n=count.float().rsqrt().unsqueeze(-1)
        words=self.words(terms).sum(-2)*n
        return self.start(self.lexical(words)+self.bundle(vectors.float()*n))

    def represent(self,table,ids):
        w=table[ids]
        if self.mode=='wireVSS':
            pos=torch.arange(w.shape[1],device=ids.device)
            h=self.blocks(w+self.pos(pos))
            return self.read(h),h
        # toolVSS uses a set of bound features plus the current decision marker.
        summed=self.project(w).float().cumsum(1)
        norm=torch.arange(1,w.shape[1]+1,device=w.device).float().rsqrt()
        return self.read(torch.cat([summed*norm[None,:,None],w],-1)),w

    def forward(self,table,inputs,types,batch,steps,actions=None):
        ids,graph=inputs
        constants=table[1:self.constants+1].expand(len(batch),-1,-1)
        x=propagate(torch.cat((constants,table[ids[batch]]),dim=1),graph,self.messages,self.passes)
        # Reuse the two native policies with a decision-specific embedding table.
        rep=x[:,self.constants:]
        local=torch.arange(rep.shape[0]*rep.shape[1],device=rep.device).view(rep.shape[:2])
        features,wires=self.represent(rep.flatten(0,1),local)
        rows=torch.arange(len(steps),device=rep.device)
        state=features[rows,steps]
        ops=self.op(state)
        chosen=ops.argmax(-1) if actions is None else actions
        roles=self.role(self.arity*chosen[:,None]+torch.arange(self.arity,device=rep.device))
        q=self.query(torch.cat([state[:,None,:].expand_as(roles),roles],dim=-1))
        keys=self.keys(torch.cat([x[:,:self.constants],wires],dim=1))
        scores=torch.bmm(q,keys.transpose(1,2))/WIDTH**.5
        available=torch.arange(scores.shape[2],device=rep.device)[None,:]<(self.constants+steps[:,None])
        allowed=self.domain[chosen].gather(2,types[batch,None,:].expand(-1,self.arity,-1).long())
        return ops,scores.masked_fill(~(allowed&available[:,None,:]),-1e4)


def propagate(original, graph, messages, passes):
    if passes not in (1,2):raise ValueError('Expected one or two graph passes')
    src,dest,role=graph
    base=original.flatten(0,1)
    state=base
    forward,inverse=messages(2*role),messages(2*role+1)
    for _ in range(passes):
        delta=torch.zeros_like(base)
        delta.index_add_(0,src,state[dest]*forward)
        delta.index_add_(0,dest,state[src]*inverse)
        # Preserve a single copy of the direct neighbours at depth two.
        # The same parameters are used in both synchronous passes.
        state=base+delta
    return state.view_as(original)
