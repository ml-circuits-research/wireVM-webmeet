"""Verify native equality edges and exact pre-update agreement on an existing training batch."""
from pathlib import Path
from subprocess import Popen, PIPE
import sys
import json
import numpy as np
import torch

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.probe import load_fit, policy, scores
from roles103.registry import parent_path, lineage, read, dump, digest, runs
from match110.adapter import Training
from match110.links import boundaries


def check_js(factory, key, a, c):
    item = factory.doc['packs'][key]
    with np.load(factory.folder/item['file'],allow_pickle=False) as p:
        sizes, edges = p['sizes'], p['edges']
    starts, stops = boundaries(a)
    index = np.cumsum(a['sizes'])-a['sizes']
    pos = 0
    process = Popen(['node',str(here/'parity.mjs')],stdin=PIPE,stdout=PIPE,text=True)
    for i,world in enumerate(a['memory']):
        stop = a['gold'][stops[i],1]
        w = a['wire'][starts[i]:starts[i]+stop]
        f = [a['atoms'][index[s]:index[s]+a['sizes'][s]].tolist() for s in w]
        e = [a['edges'][a['offset'][s]:a['offset'][s+1]].tolist() for s in w]
        k = edges[pos:pos+sizes[i]].tolist()
        pos += sizes[i]
        line = dict(f=f,e=e,w=int(world),c=c,k=k,roles=factory.doc['roles'])
        process.stdin.write(json.dumps(line,separators=(',',':'))+'\n')
    process.stdin.close()
    result = json.load(process.stdout)
    assert process.wait() == 0 and result == dict(rows=len(starts), links=len(edges))
    return result


def check():
    torch.set_num_threads(1)
    torch.manual_seed(731)
    audit = lineage/'match110'
    spec = read(audit/'schedule.json')
    path = parent_path(spec,'wireVSS')
    fit = load_fit()
    info, state = fit.unpack(path)
    factory = Training(audit,spec,info,state,digest(path))
    key = 'mass38/contrasts96-0'
    folder = runs/key
    menu = read(folder/'input4.json')['menu']
    with np.load(folder/'input4.npz',allow_pickle=False) as p:
        a = {k:p[k] for k in p.files}
    assert not a['dev'].any()
    pair = check_js(factory,key,a,menu['constants'])
    b = fit.Batches(menu,a,'cpu',12)
    roles = {k:i+1 for i,k in enumerate(info['roles'])}
    b.edges[:,1] = np.array([0]+[roles.get(k,0) for k in b.roles])[b.edges[:,1]]
    b.roles = list(info['roles'])
    factory.add(key,b)
    # A fixed, non-consecutive training minibatch with repeated prefixes.
    ids = np.arange(24)[::-1]*7
    before = b.batch(ids)
    source = np.repeat(np.arange(len(ids)),b.actions[ids])
    assert np.array_equal(source,before[3].numpy())
    after = factory.attach(key,ids,source,before)
    assert before[-1] is after[-1] and before[2] is after[2]
    new_edges = after[1][1][:,before[1][1].shape[1]:].numpy()
    assert len(new_edges[0])
    width = before[2].shape[1]
    delta = []
    edges,sizes,loc = factory.packs[key]
    for q,r in enumerate(ids[source]):
        shift = q*width+b.constants
        wanted = edges[loc[r]:loc[r]+sizes[r]]
        for i,j,k in wanted:
            assert i < before[-1][q,1] and j < a['memory'][r]
            delta.append([i+shift,j+shift,k])
    assert np.array_equal(np.asarray(delta).T,new_edges)
    mask = torch.ones(len(before[3]))
    left = policy(fit,info,state,menu)
    trained = policy(fit,factory.info,factory.state,menu)
    original = scores(left,before,mask)
    altered = scores(trained,after,mask)
    assert torch.equal(original[0],altered[0]) and torch.equal(original[1],altered[1])
    loss = fit.loss(trained,after,mask,operation_mask=mask)
    loss.backward()
    added = trained.messages.weight.grad[len(left.messages.weight):]
    assert torch.isfinite(added).all() and torch.count_nonzero(added)
    return dict(parent=digest(path),key=key,programs=ids.tolist(),purpose='zero-update and gradient checks',
                javascript=pair,extraEdges=len(delta),steps=len(mask),identicalLogits=True,
                nonzeroGradients=int(torch.count_nonzero(added)),loss=float(loss.detach()),
                sources={p.name:digest(p) for p in sorted(here.iterdir()) if p.suffix in ('.py','.mjs')})


if __name__ == '__main__':
    print(dump(Path(sys.argv[1]),check()))
