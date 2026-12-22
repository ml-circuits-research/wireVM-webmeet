"""Train only the shared 71-operation decision layer on verified cached prefixes."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import sys
import time

import numpy as np
import torch
import torch.nn.functional as F

from patch32 import BASE, AUDIT, PARENTS, LEDGER, digest, compact, save
spec = importlib.util.spec_from_file_location('prior_fit',BASE/'train.py')
prior = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prior)


def cached(mode):
    menu,arrays,terms,details = prior.inputs(mode)
    source = prior.source(mode)
    info,weights = prior.unpack(source)
    batch = prior.Batches(menu,arrays,'cpu',4)
    details['roles'] = prior.frozen_roles(batch,info['roles'])
    assert details == json.loads((LEDGER/(mode+'-packed.json')).read_bytes())
    model = prior.load_policy({**menu,'context':info['context']},batch,info,weights).eval()
    model.requires_grad_(False)
    hidden,*_ = prior.representations(model,batch,details['scores'])
    accepted = [r for r in details['decisions'] if r.get('accepted')]
    kind = []
    for idx,t in enumerate(terms):
        k = t['kind']
        if idx<len(accepted):
            row = accepted[idx]
            assert k==row['kind']
            if k=='opening':
                label = row['calls'][0]['type']
                assert label in ('tool.profile-ask','tool.draw-node')
                k='social' if label=='tool.profile-ask' else 'drawing'
        else:
            assert k=='rehearsal'
        kind.append(k)
    assert kind.count('social')==42 and kind.count('drawing')==14
    return menu, batch, model, hidden, terms, kind


def schedule(batch,seed):
    rng = np.random.default_rng(seed)
    passes = []
    starts, lengths = batch.before,batch.actions
    for _ in range(40):
        order = rng.permutation(len(lengths))
        passes.append([torch.tensor(np.concatenate([np.arange(starts[i],starts[i]+lengths[i])
                                      for i in order[j:j+16]]),dtype=torch.long)
                       for j in range(0,len(order),16)])
    return passes


def run(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    menu,batch,model,hidden,terms,kind=cached(mode)
    first = torch.as_tensor(batch.before[:len(kind)],dtype=torch.long)
    gold = torch.as_tensor(batch.gold,dtype=torch.long)
    assert torch.equal(gold[first,0],torch.arange(len(kind)))
    seq = gold[:,0]
    labels = gold[:,2]
    active = torch.tensor([k in ('direction','rehearsal','drawing') for k in kind])[seq]
    social = torch.tensor([k=='social' for k in kind])[seq]
    for seed in [731,732,733]:
        parent = f'{mode}-directions-{seed}'
        path = PARENTS/(parent+'.zip')
        summary = json.loads((LEDGER/(parent+'.json')).read_bytes())
        assert digest(path.read_bytes())==summary['sha256']
        manifest,params = prior.unpack(path)
        assert manifest['inputProjection']=='values'
        assert not summary['params']['groupValues']
        for k,w in model.state_dict().items():
            if k not in ('op.weight','op.bias'):
                assert torch.equal(w,params[k])
        lookup = torch.nn.utils.rnn.pad_sequence(
            [torch.tensor(t['values'],dtype=torch.long) for t in terms],batch_first=True)
        current = params['current.weight']
        assert not torch.count_nonzero(current[0])
        vectors = hidden+current[lookup].sum(1)[seq]
        order = schedule(batch,seed)
        tag = digest(compact([[b.tolist() for b in e] for e in order]))
        for arm,boost in [('control',0.),('ordinary',1.),('balanced',float(active.sum())/float(social.sum()))]:
            name = f'{mode}-{arm}-{seed}'
            started = time.monotonic()
            head = deepcopy(model.op).requires_grad_(True)
            head.load_state_dict({k:params['op.'+k] for k in ('weight','bias')})
            weight = active.float()+social.float()*boost
            weight /= weight.mean()
            opt = torch.optim.AdamW(head.parameters(),lr=.002)

            @torch.no_grad()
            def training(layer):
                pred = layer(vectors).argmax(-1)
                return {k:dict(total=kind.count(k),
                    firstCorrect=sum(int(pred[first[i]]==labels[first[i]]) for i,x in enumerate(kind) if x==k))
                    for k in sorted(set(kind))}

            initial=training(head)
            losses=[]
            for epoch in order:
                total=0.
                for ids in epoch:
                    opt.zero_grad(set_to_none=True)
                    loss = F.cross_entropy(head(vectors[ids]),labels[ids],reduction='none')
                    loss = (loss*weight[ids]).mean()
                    loss.backward()
                    torch.nn.utils.clip_grad_norm_(head.parameters(),1.,error_if_nonfinite=True)
                    opt.step()
                    total+=float(loss.detach())*len(ids)
                losses.append(total/len(gold))
            metadata = dict(mode=mode,arm='frozen',fit=arm,seed=seed,parent=parent,source=summary['sha256'],
                order=tag,training=digest(Path(__file__).read_bytes()),menu=menu['dataset'],
                context=manifest['context'],corpus='profile32',socialWeight=boost,
                turns=len(kind),activeDecisions=int((weight>0).sum()),torch=torch.__version__)
            record=save(name,metadata,head)
            record.update(firstBefore=initial,firstBeforeQuantization=training(head),
                          lossPerDecision=losses,fitSeconds=time.monotonic()-started)
            with (AUDIT/(name+'.json')).open('x') as f:
                json.dump(record,f,indent=2)
                f.write('\n')
            print(name,initial['social'],training(head)['social'],losses[-1],flush=True)


if __name__=='__main__':
    run(sys.argv[1])
