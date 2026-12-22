"""CPU parity check for the opt-in pointer mask. No gradient or optimizer."""
from pathlib import Path
from hashlib import sha256
import sys,json
import torch
from contract import root,lineage,tables,digest,read
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fit import unpack
from train import MODELS

directory=lineage/'endpoints91'
menu_hash=digest(directory/'menu.json')
old,menu=tables('endpoints91',menu_hash)
path=root/'runs/mass38/wireVSS-mass38-order74-731.zip'
info,state=unpack(path)
assert info['dataset']==old['dataset']
assert sha256(path.read_bytes()).hexdigest()==read(lineage/'order74/audit.json')['archives']['wireVSS']['archive']
state={k:v for k,v in state.items() if k not in ('current.weight','gain.weight')}
models=[]
for contract in (old,menu):
    model=MODELS['wireVSS']({**contract,'context':info['context']},info['roles'])
    model.enable_argument_context(prefix=True)
    model.load_state_dict(state,strict=True)
    assert all(torch.equal(x,state[k]) for k,x in model.state_dict().items())
    models.append(model)
op=menu['ops'].index('tool.draw-arrow')
classes=read(directory/'menu.json')['classes']
values=classes.index('vm.value')
nodes=classes.index('draw.node')
ids=torch.tensor([values,values,nodes])
assert torch.argwhere(models[0].domain!=models[1].domain).tolist()==[[op,0,values],[op,1,values]]
chosen=torch.tensor([op]*3)
mask=models[1].domain[chosen].gather(2,ids[None,None,:].expand(3,models[1].arity,-1))
mask[:,:,:1]&=~models[1].current_slots[chosen,:,None]
assert torch.all(mask[:,:2,1:]) and not torch.any(mask[:,:,0])
print(json.dumps(dict(parent=digest(path),source=old['dataset'],target=menu['dataset'],
  header=menu_hash,slots=menu['slots'][op],unchangedTensors=len(state),checked=[False,True,True])))
