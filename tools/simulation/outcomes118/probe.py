"""pworker only. Matched full-policy logits at zero, gradients and portable feature parity."""
from pathlib import Path
import json
import subprocess
import sys

import numpy as np
import torch

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from outcomes118.adapter import Training,install
from outcomes118.features import select
from roles103.probe import load_fit, policy, scores
from roles103.registry import digest, dump, lineage, parent_path, read, runs, token


def javascript(model, factory, a, batch, raw, width):
    enc, inputs, types, samples, labels = batch
    links = inputs[2]
    n,arity = len(labels),model.arity
    sparse = links[1].numpy()
    steps = []
    for i,label in enumerate(labels.tolist()):
        r,step,_,*args = label
        symbols = a['wire'][raw.starts[r]:raw.starts[r]+step+1]
        edges = [a['edges'][a['offset'][s]:a['offset'][s+1]].tolist() for s in symbols]
        steps.append(dict(sizes=a['sizes'][symbols].tolist(),edges=edges,arguments=args,
                          expected=sparse[sparse[:,0]==i,1:].tolist()))
    request = dict(description=factory.description,roles=factory.doc['roles'],constants=raw.constants,
                   width=width,arity=arity,batch=steps)
    answer = json.loads(subprocess.check_output(['node',str(here/'parity.mjs')],
                           input=json.dumps(request,separators=(',',':')).encode()))
    # Nonzero, exactly representable fixtures exercise every candidate.
    w = model.outcomes.weight
    w.copy_(((torch.arange(w.numel()).view_as(w)%17)-8)/32)
    query = ((torch.arange(n*arity*width).view(n,arity,width)%11)-5)/16
    previous = labels[:,3:-1]
    expected = model.outcomes(query,previous,links)
    difference = 0.
    for i,step in enumerate(answer):
        width_at_i = raw.constants+int(labels[i,1])+1
        observed = torch.tensor(step,dtype=torch.float64)
        target = expected[i,:,:width_at_i]
        assert observed.shape==target.shape
        gap = float((observed-target.double()).abs().max())
        difference=max(difference,gap)
        torch.testing.assert_close(observed.float(),target,rtol=2e-5,atol=1e-5)
        assert not torch.count_nonzero(expected[i,:,width_at_i:])
    # Changing an argument cannot alter its own or earlier logits.
    for i in range(arity-1):
        test = previous.clone()
        test[:,i] = 0
        changed = model.outcomes(query,test,links)
        assert torch.equal(changed[:,:i+1],expected[:,:i+1])
    return dict(maxAbs=difference,prefixes=n,occurrences=len(sparse),causal=True)


def check(stage):
    torch.set_num_threads(1)
    torch.manual_seed(731)
    audit = lineage/stage
    spec = read(audit/'schedule.json')
    path = parent_path(spec,'wireVSS')
    fit = load_fit()
    info,state = fit.unpack(path)
    factory = Training(audit,spec,info,digest(path))
    key = 'mass38/connections86-0'
    folder = runs/key
    menu = read(folder/'input4.json')['menu']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a = {k:z[k] for k in z.files if k not in ('atoms','memory')}
    assert not a['dev'].any()
    b = fit.Batches(menu,a,'cpu',12)
    roles = {k:i+1 for i,k in enumerate(info['roles'])}
    b.edges[:,1] = np.asarray([0]+[roles.get(k,0) for k in b.roles])[b.edges[:,1]]
    b.roles = info['roles']
    factory.add(key,b)
    ids = np.random.default_rng(731).permutation(len(b.lens))[:24]
    original = b.batch(ids)
    source,j = np.where(np.arange(max(b.actions[ids]))<b.actions[ids,None])
    indices = b.before[ids[source]]+j
    extended = factory.attach(key,indices,original)
    assert np.array_equal(extended[-1].numpy(),b.gold[indices])
    mask = torch.tensor(a.get('mask',np.ones(len(b.gold),np.float32))[indices])
    model = policy(fit,info,state,menu)
    old = scores(model,original,mask)
    install(model,factory.description)
    assert not torch.count_nonzero(model.outcomes.weight)
    zero = scores(model,extended,mask)
    assert torch.equal(old[0],zero[0]) and torch.equal(old[1],zero[1])
    loss = fit.loss(model,extended,torch.ones(len(indices)),operation_mask=mask)
    loss.backward()
    grad = model.outcomes.weight.grad
    assert torch.isfinite(grad).all()
    groups = {}
    for i,(_,lag) in enumerate(factory.description['features']):
        group = 'ordered' if lag else 'counted'
        groups[group] = groups.get(group,0)+int(torch.count_nonzero(grad[i]))
    groups['earlier'] = int(torch.count_nonzero(grad[model.outcomes.terms:]))
    assert set(groups)=={'ordered','counted','earlier'} and min(groups.values())>0
    # The calibration loader selects one target per scene. Reconstruct
    # exactly those prefixes using a thinned gold table and full inputs.
    first = b.before[ids]+b.actions[ids]-1
    b.gold = b.gold[first]
    single = select(b,factory.description['features'])
    assert np.array_equal(single.take(np.arange(len(ids))),factory.packs[key].take(first))
    with torch.no_grad():
        js = javascript(model,factory,a,extended,b,model.keys.out_features)
        shifted = scores(model,extended,mask)
        assert torch.equal(old[0],shifted[0]) and not torch.equal(old[1],shifted[1])
        assert torch.equal((old[1]==-1e4),(shifted[1]==-1e4))
    return dict(stage=stage,parent=digest(path),physical=factory.doc['packs'][key]['packed'],
                pack=key,rows=ids.tolist(),choices=len(indices),labels=token(extended[-1].tolist()),
                purpose='Structural and gradient parity on training data only',zeroLogitsEqual=True,
                legalityPreserved=True,operationsPreserved=True,calibrationPrefixesEqual=True,
                gradients=groups,parity=js,loss=float(loss.detach()),
                code={name:digest(here/name) for name in ['probe.py','parity.mjs']})


if __name__=='__main__':
    result = check(sys.argv[1])
    print(dump(sys.argv[2],result),result)
