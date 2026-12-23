"""Run in a pworker CPU job against the activated overlay. No weight files."""
from argparse import ArgumentParser
from base64 import b64encode
from copy import deepcopy
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace
from zipfile import ZipFile

import numpy as np
import torch

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from progress122.adapter import Training, frozen_arguments, install
from progress122.contract import base, stage
from progress122.features import decoder, snapshots
from roles103.probe import load_fit, policy, scores
from roles103.registry import digest, dump, lineage, parent_path, read, root, runs, token, weights
from roles103.selection import first_epoch


class MemoryArchive(BytesIO):
    """Use the ordinary model exporter without saving a synthetic checkpoint."""
    def stat(self):
        return SimpleNamespace(st_size=len(self.getbuffer()))

    def read_bytes(self):
        return self.getvalue()


def portable(fit,projection):
    buf = MemoryArchive()
    ws = {'progress.'+k:v for k,v in projection.state_dict().items()}
    fit.pack_weights(buf,ws,dict(mode='wireVSS',dataset='progress122-probe'))
    with ZipFile(buf) as archive:
        tensors = json.loads(archive.read('manifest.json'))['tensors']
        body = archive.read('weights')
    # Feed the identical row-wise int8 tensors to PyTorch and portable WASM.
    restored = {}
    for key,spec in tensors.items():
        n,*tail = spec['shape']
        start = spec['offset']
        x = np.frombuffer(body,dtype='<f4',count=n,offset=start)
        if tail:
            q = np.frombuffer(body,dtype='i1',count=n*tail[0],offset=start+4*n)
            x = x[:,None]*q.reshape(n,-1)
        restored[key.removeprefix('progress.')] = torch.tensor(x)
    reference = deepcopy(projection)
    reference.load_state_dict(restored,strict=True)
    return reference,tensors,b64encode(body).decode('ascii')


def prefixes(a,batch,raw,extended,description):
    sizes,edges,offset,atoms = (a[k] for k in ('sizes','edges','offset','atoms'))
    starts = np.cumsum(sizes)-sizes
    decode = decoder(atoms,sizes,edges,offset,raw.constants)
    # Read every prefix independently, including its current marker only.
    # Compare it with the snapshot selected from the complete physical pack.
    xs = extended[1][2].numpy()
    assert np.array_equal(extended[-1].numpy(),batch[-1].numpy())
    for i,(row,step,*_) in enumerate(batch[-1].tolist()):
        start = int(raw.starts[row])
        syms = a['wire'][start:start+step+1].tolist()
        assert sizes[syms[-1]]==1
        visible = list(snapshots(map(decode,syms)))[-1]
        expected = {description['features'][j]:n for j,n in enumerate(
            np.rint(np.expm1(xs[i].astype(np.float64))).astype(int).tolist()) if n}
        assert expected==visible, (row,step,visible,expected)
        # Only numeric packed features and references go to JS, never a gold
        # operation, the full request length, or an answer after this choice.
        yield dict(features=[atoms[starts[s]:starts[s]+sizes[s]].tolist() for s in syms],
                   edges=[edges[offset[s]:offset[s+1]].tolist() for s in syms],expected=expected)


def parity(fit,model,description,raw,examples,x):
    reference,tensors,weights64 = portable(fit,model.progress)
    request = dict(description=description,constants=raw.constants,operations=model.op.out_features,
                   tensors=tensors,weights=weights64,prefixes=examples)
    expected = reference(x)
    result = json.loads(subprocess.check_output(['node',str(here/'parity.mjs')],
                        input=json.dumps(request,separators=(',',':')).encode()))
    actual = torch.tensor(result,dtype=expected.dtype)
    torch.testing.assert_close(actual,expected,rtol=2e-5,atol=1e-5)
    assert torch.count_nonzero(expected[:,0]) and torch.count_nonzero(expected[:,1:])
    return dict(prefixes=len(examples),operations=model.op.out_features,exactCounts=True,
                independentTruncation=True,portableInt8=True,
                maxAbs=float((actual-expected).abs().max()))


def check_batch(fit,factory,spec,info,state,index,key,ids):
    folder = runs/key
    menu = read(folder/'input4.json')['menu']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a = {k:z[k] for k in z.files if k!='memory'}
    assert not a['dev'].any()
    raw = fit.Batches(menu,a,'cpu',12)
    roles = {k:i+1 for i,k in enumerate(info['roles'])}
    raw.edges[:,1] = np.asarray([0]+[roles.get(k,0) for k in raw.roles])[raw.edges[:,1]]
    raw.roles = info['roles']
    factory.add(key,raw)
    batch = raw.batch(ids)
    samples,j = np.where(np.arange(max(raw.actions[ids]))<raw.actions[ids,None])
    indices = raw.before[ids[samples]]+j
    extended = factory.attach(key,indices,batch)
    assert np.array_equal(extended[-1].numpy(),raw.gold[indices])
    assert all(left is right for left,right in zip(extended[1][:2],batch[1],strict=True))
    assert all(extended[i] is batch[i] for i in (0,2,3,4))
    mask = torch.tensor(a.get('mask',np.ones(len(raw.gold),np.float32))[indices]).float()
    mass = torch.tensor(weights(key,spec['sources'][key])[ids[samples]]).float()
    model = policy(fit,info,state,menu)
    old = scores(model,batch,mask)
    calibration = deepcopy(model)
    rng = torch.random.get_rng_state()
    install(model,factory.description)
    assert torch.equal(rng,torch.random.get_rng_state())
    zero = scores(model,extended,mask)
    assert torch.equal(old[0],zero[0]) and torch.equal(old[1],zero[1])
    loss = fit.loss(model,extended,mass,operation_mask=mask)
    loss.backward()
    grad = model.progress[2].weight.grad
    assert torch.isfinite(grad).all()
    assert torch.count_nonzero(grad[0]) and torch.count_nonzero(grad[1:])
    assert not torch.count_nonzero(model.progress[0].weight.grad)
    gradients = dict(stop=int(torch.count_nonzero(grad[0])),
                     actions=int(torch.count_nonzero(grad[1:])))
    # A fixed, nonzero test tensor is independent of text and labels.
    with torch.no_grad():
        w = model.progress[2].weight
        w.copy_(((torch.arange(w.numel()).view_as(w)%19)-9)/256)
        changed = scores(model,extended,mask)
        assert torch.equal(old[1],changed[1]) and not torch.equal(old[0],changed[0])
        assert not torch.equal(old[0][:,0],changed[0][:,0])
        frozen_arguments(calibration,factory.description,model.state_dict())
        assert torch.equal(scores(calibration,batch,mask)[1],changed[1])
        examples = list(prefixes(a,batch,raw,extended,factory.description))
        js = parity(fit,model,factory.description,raw,examples,extended[1][2])
    model.zero_grad(set_to_none=True)
    fit.loss(model,extended,mass,operation_mask=mask).backward()
    hidden = model.progress[0].weight.grad
    assert torch.isfinite(hidden).all() and torch.count_nonzero(hidden)
    gradients['hiddenAfterNonzero'] = int(torch.count_nonzero(hidden))
    return dict(order=index,pack=key,physical=factory.doc['packs'][key]['packed'],
                rows=ids.tolist(),choices=len(indices),labels=token(extended[-1].tolist()),
                zeroLogitsEqual=True,fixedActionPointersEqual=True,frozenRefitPointersEqual=True,
                rngPreserved=True,gradients=gradients,parity=js,loss=float(loss.detach()))


def check():
    torch.set_num_threads(1)
    torch.manual_seed(731)
    audit = lineage/stage
    spec = read(audit/'schedule.json')
    path = parent_path(spec,'wireVSS')
    fit = load_fit()
    info,state = fit.unpack(path)
    factory = Training(audit,spec,info,digest(path))
    params,report,plan = first_epoch(dict(factory.doc,stage=base,mode='wireVSS'))
    assert params['schedule']==factory.doc['epochs']
    keys = list(factory.doc['packs'])
    positions = {0}
    for lane in ('whole','pieces'):
        positions.add(next(i for i,(k,_) in enumerate(plan)
                           if keys[k].startswith('mass38/paths100-'+lane+'-')))
    reports = []
    for i in sorted(positions):
        k,ids = plan[i]
        result = check_batch(fit,factory,spec,info,state,i,keys[k],ids)
        reports.append(result)
        print(result,flush=True)
    return dict(stage=stage,parent=digest(path),schedule=digest(audit/'schedule.json'),
                registry=digest(audit/'packs.json'),controlJoint=report,
                firstEpoch=params['schedule'][0],batches=reports,
                purpose='CPU structural and gradient parity on registered training prefixes',
                wasm=digest(root/'models/common/assets/kernels.wasm'),
                code={name:digest(here/name) for name in ('probe.py','parity.mjs')})


if __name__=='__main__':
    cli = ArgumentParser()
    cli.add_argument('result',type=Path)
    dest = cli.parse_args().result
    if dest.exists():
        raise FileExistsError(dest)
    print(dump(dest,check()))
