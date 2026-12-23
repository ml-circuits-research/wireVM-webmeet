"""Add a single learned residual to the operation head for all actions."""
import numpy as np
import torch
from torch import nn

from progress122.contract import cache, metadata, validate
from progress122.features import HIDDEN, VERSION
from roles103.registry import digest, runs

LOG = np.log1p(np.arange(65536,dtype=np.float64)).astype(np.float32)


def install(model,description):
    assert description['version']==VERSION and description['hidden']==HIDDEN
    width = description['width']
    assert width == (len(description['features'])+7)//8*8 and 0 < width <= 2048
    assert hasattr(model,'previous') and not hasattr(model,'progress')
    assert not hasattr(model,'intent') and not hasattr(model,'outcomes')
    # Keep the existing optimizer order and RNG. Only the final projection
    # starts at zero so that the first backward pass can learn.
    with torch.random.fork_rng(devices=[]):
        torch.random.default_generator.manual_seed(731)
        model.progress = nn.Sequential(nn.Linear(width,HIDDEN),nn.Tanh(),
                                       nn.Linear(HIDDEN,model.op.out_features))
        nn.init.zeros_(model.progress[2].weight)
        nn.init.zeros_(model.progress[2].bias)


def frozen_arguments(model,description,state):
    # The inherited score calibration only consumes pointer scores for
    # supplied actions. Check every archived tensor before retaining exactly
    # the pointer model for this temporary calculation. Archive stays intact.
    install(model,description)
    model.load_state_dict(state,strict=True)
    del model.progress
    assert set(state)-set(model.state_dict()) == {
        'progress.0.weight','progress.0.bias','progress.2.weight','progress.2.bias'}


class Training:
    def __init__(self,audit,specs,info,parent):
        self.doc = validate(audit,specs)
        assert self.doc['parent']==parent and self.doc['roles']==info['roles']
        assert info['argumentContext']=='prefix' and info['mode']=='wireVSS'
        self.description = metadata(self.doc)
        self.packs = {}
        self.vocab = {key:i for i,key in enumerate(self.description['features'])}

    def add(self,name,batch):
        proof = self.doc['packs'][name]
        assert digest(runs/name/'input4.npz')==proof['packed']
        assert batch.roles==self.doc['roles'] and len(batch.lens)==proof['rows']
        path = cache(name)
        assert digest(path)==proof['cache']
        with np.load(path,allow_pickle=False) as z:
            columns = np.array([self.vocab[k] for k in z['columns'].tolist()],dtype=np.int32)
            x = z['counts']
        assert x.shape==(proof['choices'],proof['terms'])==(len(batch.gold),len(columns))
        assert x.dtype==np.uint16 and len(set(columns))==len(columns)
        self.packs[name] = columns,x

    def attach(self,name,indices,batch):
        encoding,inputs,types,rows,labels = batch
        assert len(inputs)==2 and len(rows)==len(indices)
        columns,x = self.packs[name]
        matrix = np.zeros((len(indices),self.description['width']),dtype=np.float32)
        matrix[:,columns] = LOG[x[indices]]
        terms = torch.as_tensor(matrix,device=types.device)
        return encoding,(*inputs,terms),types,rows,labels
