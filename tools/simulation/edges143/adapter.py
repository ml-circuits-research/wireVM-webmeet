"""Attach independent causal features and supervised targets in wireVSS fits."""
import numpy as np
import torch

from edges143 import inputs,labels,loss
from edges143.prepare import dest,VERSION
from edges143.contract import validate,metadata,dims
from edges143.layers import Directions
from roles103.registry import digest,runs


def install(model,description):
    assert description['version']==VERSION and all(description[k]==v for k,v in dims.items())
    assert hasattr(model,'previous')
    assert not any(hasattr(model,k) for k in ('outcomes','progress','intent','position','directions'))
    with torch.random.fork_rng(devices=[]):
        torch.random.default_generator.manual_seed(731)
        model.directions=Directions(model.keys.out_features,model.op.out_features)


def frozen_arguments(model,description,state):
    # Score-slot calibration works only on public constants. No directed
    # contribution addresses those slots. Keep the full state in the export.
    install(model,description)
    model.load_state_dict(state,strict=True)
    del model.directions
    extra={k for k in state if k.startswith('directions.')}
    assert extra and set(state)-set(model.state_dict())==extra


class Training:
    def __init__(self,audit,specs,info,parent):
        self.doc=validate(audit,specs)
        assert self.doc['parent']==parent and self.doc['roles']==info['roles']
        assert info['argumentContext']=='prefix' and info['mode']=='wireVSS'
        self.description=metadata(self.doc)
        self.packs={}
        self.targets={}
        self.source=labels.index() if self.doc['objective']=='pairs' else None

    def add(self,name,batch):
        proof=self.doc['packs'][name]
        assert digest(runs/name/'input4.npz')==proof['packed']
        assert batch.roles==self.doc['roles'] and len(batch.lens)==proof['rows']
        assert len(batch.gold)==proof['choices']
        x=inputs.load(dest/self.doc['tag']/name,proof)
        assert np.array_equal(x['step_ptr'][:-1],batch.before)
        self.packs[name]=x
        if self.source is not None:
            assert self.source[name]['packed']==proof['packed']
            self.targets[name]=labels.load(name,self.source[name],x,batch.gold)

    def attach(self,name,ids,within,which,batch):
        return attach(self.packs[name],self.targets.get(name),ids,within,which,batch)


def attach(features,targets,ids,within,which,batch):
    encoding,observed,types,rows,gold=batch
    assert len(observed)==2 and len(which)==len(rows)
    x=inputs.feed(features,ids,within,which,types.shape[1],types.device)
    y=None if targets is None else loss.targets(targets,which,ids,within,features,types.device)
    return (encoding,(*observed,x),types,rows,gold),y


def additional(model,targets,mass):
    # Never persist a computation graph in a saved model or in another step.
    memory=model.directions.observed
    del model.directions.observed
    return 0 if targets is None else loss.objective(memory,targets,mass)
