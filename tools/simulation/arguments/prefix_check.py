"""Check causal conditioning and create zero-initialized parity fixtures. No fit."""
import json
from pathlib import Path
import sys
import torch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fit import ROOT, unpack, pack_weights
from common.training.policy import EditorPolicy, WIDTH

torch.manual_seed(731)
torch.set_num_threads(1)
model=EditorPolicy.__new__(EditorPolicy)
torch.nn.Module.__init__(model)
model.keys=torch.nn.Linear(WIDTH,WIDTH)
model.arity=4
model.enable_argument_context(prefix=True)
keys=torch.randn(2,10,WIDTH,requires_grad=True)
roles=torch.randn(2,4,WIDTH,requires_grad=True)
pointers=torch.tensor([[1,7,2],[4,-1,-1]])
first=model.conditioned_roles(roles,keys,pointers)
assert torch.equal(first,roles)
first.square().sum().backward()
layers=[model.previous,*model.earlier]
assert len(layers)==model.arity-1
for layer in layers:
    assert torch.count_nonzero(layer.weight.grad)
with torch.no_grad():
    for i,layer in enumerate(layers):
        layer.weight.copy_(torch.eye(WIDTH)*(i+1))
    result=model.conditioned_roles(roles,keys,pointers)
    for row in range(len(result)):
        for slot in range(model.arity):
            want=roles[row,slot].clone()
            for prior in reversed(range(slot)):
                address=pointers[row,prior]
                if address>=0:
                    want.add_(keys[row,address]*(slot-prior))
            assert torch.equal(result[row,slot],want)
    for prior in range(3):
        modified=pointers.clone()
        modified[0,prior]=5
        output=model.conditioned_roles(roles,keys,modified)
        assert torch.equal(output[1],result[1])
        assert torch.equal(output[0,:prior+1],result[0,:prior+1])
        assert ((output[0,prior+1:]!=result[0,prior+1:]).any(-1)).all()
print('All prefix matrices have gradients. Earlier keys affect only strictly later roles.')
dest=Path(sys.argv[1])
dest.mkdir(exist_ok=True,parents=True)
for mode in ['wireVSS']:
    source=ROOT/'models'/mode/'weights/candidates/mass38'/f'{mode}-mass38-align66-731.zip'
    info,state=unpack(source)
    assert 'argumentContext' not in info
    meta={k:v for k,v in info.items() if k!='tensors'}
    for fixture in ('zero','identity'):
        for i,k in enumerate(['previous.weight','earlier.0.weight','earlier.1.weight']):
            state[k]=torch.eye(WIDTH)*(0 if fixture=='zero' else i+1)
        path=dest/f'{mode}-{fixture}.zip'
        pack_weights(path,state,dict(meta,argumentContext='prefix'))
        _,actual=unpack(path)
        assert all(torch.equal(actual[k],v) for k,v in state.items())
