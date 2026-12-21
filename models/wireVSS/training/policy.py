import torch
from torch import nn
from common.training.policy import EditorPolicy, WIDTH
from torch.nn import functional as F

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

class WireVSS(EditorPolicy):
    mode='wireVSS'
    learning_rate=.0008

    def configure(self,catalog):
        self.pos=nn.Embedding(catalog['positions'],WIDTH)
        nn.init.normal_(self.pos.weight,std=.02)
        self.blocks=nn.Sequential(*(Block(WIDTH,WIDTH//64) for _ in range(DEPTH)))
        self.read=nn.LayerNorm(WIDTH)

    def represent(self,w):
        pos=torch.arange(w.shape[1],device=w.device)
        h=self.blocks(w+self.pos(pos))
        return self.read(h),h
