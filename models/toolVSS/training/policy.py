import torch
from torch import nn
from common.training.policy import EditorPolicy, WIDTH

class ToolVSS(EditorPolicy):
    mode='toolVSS'
    learning_rate=.0016

    def configure(self,catalog):
        self.project=nn.Sequential(nn.Linear(WIDTH,WIDTH*2),nn.GELU(),nn.Linear(WIDTH*2,WIDTH))
        self.read=nn.Sequential(nn.LayerNorm(WIDTH*2),nn.Linear(WIDTH*2,WIDTH*2),nn.GELU(),
                                nn.Linear(WIDTH*2,WIDTH),nn.LayerNorm(WIDTH))

    def represent(self,w):
        # toolVSS uses a set of bound features plus the current decision marker.
        summed=self.project(w).float().cumsum(1)
        norm=torch.arange(1,w.shape[1]+1,device=w.device).float().rsqrt()
        return self.read(torch.cat([summed*norm[None,:,None],w],-1)),w
