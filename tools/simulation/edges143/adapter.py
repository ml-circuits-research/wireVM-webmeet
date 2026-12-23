"""Attach independent causal features and supervised targets in wireVSS fits."""
import numpy as np
import torch

from edges143 import inputs,labels,loss,titles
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
        self.source={'original':lambda:None,'pairs':labels.index,'titles':titles.registry}[self.doc['objective']]()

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
            if self.doc['objective']=='titles':
                self.targets[name]=titles.targets.load(name,self.source[name],x,batch.gold,proof['cache'])
            else:
                self.targets[name]=labels.load(name,self.source[name],x,batch.gold)

    def attach(self,name,ids,within,which,batch):
        return attach(self.packs[name],self.targets.get(name),ids,within,which,batch,self.doc['objective'])


def attach(features,targets,ids,within,which,batch,objective='pairs'):
    encoding,observed,types,rows,gold=batch
    assert len(observed)==2 and len(which)==len(rows)
    x=inputs.feed(features,ids,within,which,types.shape[1],types.device)
    if targets is None:
        y=None
    elif objective=='titles':
        y=titles.select(targets,which,ids,within,types.device)
    else:
        assert objective=='pairs'
        y=loss.targets(targets,which,ids,within,features,types.device)
    return (encoding,(*observed,x),types,rows,gold),y


def additional(model,targets,mass,teaching=None):
    # Never persist a computation graph in a saved model or in another step.
    memory=model.directions.observed
    del model.directions.observed
    if teaching is not None:
        return teaching(memory[2],memory[3],targets,mass)
    return 0 if targets is None else loss.objective(memory[:2],targets,mass)
