"""CPU rehearsal of the registered diagnostic fits. Submit with pworker."""
import sys
import json
from pathlib import Path

import torch

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.probe import load_fit, policy, choose, javascript, paired_batches, scores
from roles103.registry import parent_path, lineage, read, digest
from modifiers104.binding import prepare
from modifiers104.suffix import Suffix


def probe():
    # Reuse the first training batch already selected by role presence.
    receipt = lineage/'roles103/pairs96.json'
    doc = read(receipt)
    selection, initial, arrays, menu, entry = choose(doc)
    js = javascript(receipt, doc, initial)
    parent = parent_path(read(lineage/'pairs96/schedule.json'),'wireVSS')
    assert digest(parent)==doc['parent']
    fit=load_fit()
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    torch.manual_seed(selection['seed'])
    info,state=fit.unpack(parent)
    changes={}
    for stage in ['roles103','lexical104','suffix105']:
        audit=lineage/stage
        spec=read(audit/'schedule.json')
        changes[stage]=prepare(audit,spec,info,state,doc['parent'])
    expanded=changes['roles103'][2]
    before,after,mass,mask,addresses=paired_batches(fit,selection,doc,info,expanded,arrays,menu,entry,js)
    out=dict(kind='training loss and tensor checks only',parent=doc['parent'],selection=selection,
             addresses=addresses,variants={},code={str(p.relative_to(here.parent)):digest(p) for p in
                   (Path(__file__),here/'binding.py',here/'suffix.py',here.parent/'fit.py',here.parent/'mass38/train.py')})
    reference=None
    for stage in ['pairs96','roles103','lexical104','suffix105']:
        attached=stage=='suffix105'
        data=after if stage=='roles103' else before
        header,weights=(info,state) if stage=='pairs96' else changes[stage][2:]
        net=policy(fit,header,weights,menu)
        net.train().requires_grad_(True)
        if stage!='lexical104':
            net.words.requires_grad_(False)
            net.lexical.requires_grad_(False)
        suffix=Suffix(net.op) if attached else None
        params=[p for p in net.parameters() if p.requires_grad]
        opt=torch.optim.AdamW([*params,*(suffix.parameters() if suffix else [])],lr=selection['lr'])
        op,arg,summary=scores(net,data,mask)
        if reference is None:reference=op,arg
        else:
            assert torch.equal(op,reference[0]) and torch.equal(arg,reference[1])
        main=fit.loss(net,data,mass,operation_mask=mask)
        loss=fit.loss(net,data,mass,operation_mask=mask,suffix=suffix)
        assert torch.isfinite(loss)
        if not attached:assert torch.equal(main,loss)
        else:assert loss>main
        loss.backward()
        torch.nn.utils.clip_grad_norm_(params,1.,error_if_nonfinite=True)
        if suffix:
            torch.nn.utils.clip_grad_norm_(suffix.parameters(),1.,error_if_nonfinite=True)
            assert suffix.weight.grad.abs().sum()>0
        opt.step()
        assert not any(k.startswith('suffix.') for k in net.state_dict())
        updated=sorted(k for k,t in net.state_dict().items() if
                       k.startswith(('words.','lexical.')) and not torch.equal(t,weights[k]))
        assert updated==(['lexical.bias','lexical.weight','words.weight'] if stage=='lexical104' else [])
        out['variants'][stage]=dict(initial=summary,main=float(main.detach()),objective=float(loss.detach()),
                                  lexicalChanged=updated,trainingOnly=int(suffix is not None))
    return out


if __name__=='__main__':
    result=probe()
    with open(sys.argv[1],'x') as f:
        json.dump(result,f,indent=2)
        f.write('\n')
    for name,v in result['variants'].items():
        print(name,v['main'],v['objective'],v['lexicalChanged'])
