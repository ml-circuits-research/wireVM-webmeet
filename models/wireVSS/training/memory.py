"""Ablations of editor absolute positions and read-only graph memory."""
import torch
from torch.nn import functional as F
from torch.nn.attention.bias import causal_lower_right
from wireVSS.training.policy import WireVSS

def read_memory(block,x,prefix,world):
    # The world is not rewritten by attention. Each workspace query sees
    # every world key and the causal prefix of the workspace, including itself.
    b,t,c=x.shape
    q,k,v=block.attn(block.ln1(x)).chunk(3,dim=2)
    q=q[:,prefix:]
    q,k,v=(z.reshape(b,-1,block.heads,c//block.heads).transpose(1,2) for z in (q,k,v))
    mask=causal_lower_right(t-prefix,t)
    y=F.scaled_dot_product_attention(q,k,v,attn_mask=mask)
    rest=x[:,prefix:]+block.proj(y.transpose(1,2).reshape(b,t-prefix,c))
    rest=rest+block.mlp(block.ln2(rest))
    return torch.cat([x[:,:prefix],torch.where(world[:,prefix:,None],x[:,prefix:],rest)],dim=1)

class MemoryWireVSS(WireVSS):
    def configure(self,catalog):
        super().configure(catalog)
        self.context=catalog['context']
        if self.context not in ('relative','split'):raise ValueError(self.context)

    def represent(self,w):
        length=self.world_lengths[:,None]
        i=torch.arange(w.shape[1],device=w.device)
        world=i<length
        state=w+self.pos((i-length).clamp_min(0))*(~world[:,:,None])
        if self.context=='relative':
            state=self.blocks(state)
        else:
            for block in self.blocks:
                state=read_memory(block,state,self.shared_prefix,world)
        return self.read(state),state
