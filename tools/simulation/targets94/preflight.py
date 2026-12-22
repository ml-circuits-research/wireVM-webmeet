"""CPU-only checkpoint and argument-mask parity for the paired target test.

Dispatch through pworker. This command reads the checkpoint without fitting
or exporting any weights. The complete packed-data audit is in coverage.py.
"""
from pathlib import Path
import json
import sys

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from targets94.contract import directory, digest, edits, lineage, read, root, tables, value


def main():
    import torch
    from fit import unpack
    from train import MODELS
    from targets94.product import declarations

    torch.set_num_threads(1)
    target=read(directory/'menu.json')
    token=digest(directory/'menu.json')
    assert declarations()[0]==target['targetDigest']
    old,new=tables('targets94',token)
    control=read(lineage/'blend86/schedule.json')
    assert control['parent']=='order74'
    path=root/'runs/mass38/wireVSS-mass38-order74-731.zip'
    assert digest(path)==control['parents']['wireVSS']==read(lineage/'order74/audit.json')['archives']['wireVSS']['archive']
    info,weights=unpack(path)
    assert info['dataset']==old['dataset'] and info['argumentContext']=='prefix'
    state={k:v for k,v in weights.items() if k not in ('gain.weight','current.weight')}
    assert len(state)==len(weights)-2
    models=[]
    for menu in (old,new):
        model=MODELS['wireVSS']({**menu,'context':info['context']},info['roles'])
        model.enable_argument_context(prefix=True)
        model.load_state_dict(state,strict=True)
        assert all(torch.equal(v,state[k]) for k,v in model.state_dict().items())
        models.append(model)
    a,b=models
    classes=target['classes']
    v=classes.index(value)
    codes=sorted(new['ops'].index(op) for op in edits)
    assert torch.argwhere(a.domain!=b.domain).tolist()==[[op,0,v] for op in codes]
    assert torch.argwhere(b.current_slots).tolist()==[[op,0] for op in codes]
    assert a.current_slots is None
    # The first position is public. Every possible local wire class follows.
    types=torch.tensor([v,*range(len(classes))],dtype=torch.long)
    mask=b.domain.index_select(2,types)
    mask[:,:,:1]&=~b.current_slots[:,:,None]
    for op in codes:
        assert not mask[op,0,0] and mask[op,0,v+1]
        assert torch.equal(mask[op,0,1:][a.domain[op,0]],torch.ones_like(a.domain[op,0][a.domain[op,0]]))
        assert torch.equal(mask[op,1:,0],a.domain[op,1:,v])
    print(json.dumps(dict(parent=digest(path),source=old['dataset'],target=new['dataset'],header=token,
          targetDigest=target['targetDigest'],unchangedTensors=len(state),
          slots=[new['ops'][k]+'.target' for k in codes],publicTargetAllowed=False,localValueAllowed=True)))


if __name__=='__main__':
    main()
