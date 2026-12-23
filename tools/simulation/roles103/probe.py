"""pworker CPU probe only. Grade one registered training batch at update zero.

Measure one gradient step on the appended message rows in memory. No checkpoint
is saved and no development example, model prediction or user text selects the
batch. Teacher-forced grades are diagnostics, not autonomous diagram scores.
"""
import argparse
import importlib.util
from pathlib import Path

import numpy as np

if __package__:
    from .expand import inherit
    from .registry import digest, dump, here, lineage, parent_path, read, runs, token, validate, weights
    from .selection import choose, javascript, prefix
else:
    from expand import inherit
    from registry import digest, dump, here, lineage, parent_path, read, runs, token, validate, weights
    from selection import choose, javascript, prefix


def load_fit():
    script = here.parent/'web31/continue.py'
    spec = importlib.util.spec_from_file_location('continuation', script)
    fit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fit)
    return fit


def expected_edges(a, menu, labels, width, doc):
    old = {r:i+1 for i, r in enumerate(doc['before'])}
    new = {r:i+1 for i, r in enumerate(doc['roles'])}
    result = []
    for j, (r, step, *_) in enumerate(labels):
        graph = prefix(a, menu, r, step)
        result.extend([x+j*width, y+j*width, old.get(k,0), new.get(k,0)] for x,y,k in graph['edges'])
    return np.array(result, dtype=np.int64)


def paired_batches(fit, chart, doc, old, new, a, menu, entry, js):
    import torch
    key = chart['pack']
    ids = np.array(chart['rows'], dtype=np.int64)
    with np.load(runs/key/'input4.npz', allow_pickle=False) as pack:
        assert not pack['dev'].any()
        arrays = {k:pack[k] for k in pack.files if k not in ('atoms','memory')}
    # The historical continuation loader is CUDA-only. Use the real Batches
    # gather on CPU and duplicate exactly its dictionary-to-archive mapping.
    b = fit.Batches(menu, arrays, 'cpu', 12)
    local = b.edges[:, 1].copy()
    local_roles = list(b.roles)

    def batch(info):
        role_id = {r:i+1 for i, r in enumerate(info['roles'])}
        table = np.array([0]+[role_id.get(k,0) for k in local_roles], dtype=np.int32)
        b.edges[:, 1] = table[local]
        b.roles = list(info['roles'])
        return b.batch(ids)

    before, after = batch(old), batch(new)
    left, right = before[1][1], after[1][1]
    assert torch.equal(left[:2], right[:2])
    for x, y in zip([*before[0], before[1][0], *before[2:]],
                    [*after[0], after[1][0], *after[2:]], strict=True):
        assert torch.equal(x,y)
    actual = torch.stack((left[0], left[1], left[2], right[2]), dim=1).numpy()
    width = before[2].shape[1]
    labels = before[-1].tolist()
    expected = expected_edges(a, menu, labels, width, doc)
    assert np.array_equal(actual, expected)
    chosen = next(i for i,row in enumerate(labels) if row[0] == chart['first']['row'])
    subset = actual[actual[:,0]//width == chosen].copy()
    subset[:, :2] -= chosen*width
    assert token(subset.tolist()) == js['prefix']['mapping']
    rows, offsets = np.where(np.arange(max(b.actions[ids]))<b.actions[ids,None])
    indices = b.before[ids[rows]]+offsets
    assert np.array_equal(arrays['gold'][indices], np.array(labels))
    mask = arrays.get('mask', np.ones(len(b.gold), np.float32))[indices]
    mass = weights(key,entry)[ids[rows]]
    assert np.isfinite(mass).all() and np.all(mass>0)
    stats = dict(edges=len(actual), changedRoleEdges=int((actual[:,2]!=actual[:,3]).sum()),
                 addresses=token(actual[:, :2].tolist()), labels=token(labels),
                 symbols=token(before[1][0].tolist()), classes=token(before[2].tolist()),
                 maskedOperations=int((mask==0).sum()), batchWidth=int(width))
    assert stats['changedRoleEdges'] > 0
    return before, after, torch.tensor(mass), torch.tensor(mask,dtype=torch.float32), stats


def policy(fit, info, state, menu):
    import torch
    # Match mass38 initial joint weights, before the separate calibrated
    # projection is reattached. No profile target is in the chosen batch.
    if 'inputProjection' in info:
        assert info['inputProjection']=='pointer' and {'gain.weight','current.weight'}<=state.keys()
        state = {k:v for k,v in state.items() if k not in ('current.weight','gain.weight')}
    model = fit.MODELS[info['mode']]({**menu,'context':info['context']},info['roles'])
    assert info.get('argumentContext') in (None,'prefix')
    if info.get('argumentContext') == 'prefix':
        model.enable_argument_context(prefix=True)
    model.load_state_dict(state,strict=True)
    model.eval().requires_grad_(False)
    model.messages.weight.requires_grad_(True)
    assert torch.equal(model.messages.weight, state['messages.weight'])
    return model


def scores(model, batch, mask):
    import torch
    with torch.no_grad():
        encoding, ids, types, rows, y = batch
        previous = y[:,3:-1] if hasattr(model, 'previous') else None
        op, ptr = model(model.embed(*encoding),ids,types,rows,y[:,1],y[:,2],previous=previous)
        assert torch.isfinite(op).all() and torch.isfinite(ptr).all()
        guesses, hints = op.argmax(-1), ptr.argmax(-1)
        used = y[:,3:]>=0
        graded = mask>0
        selected = ptr.gather(2,y[:,3:].clamp_min(0).unsqueeze(-1)).squeeze(-1)
        assert (selected[used] != -1e4).all()
        ok = (guesses==y[:,2]) | ~graded
        exact = (hints==y[:,3:]) | ~used
        summary = dict(operations=int(graded.sum()), operationCorrect=int((ok&graded).sum()),
                       arguments=int(used.sum()), argumentCorrect=int((exact&used).sum()),
                       exactSteps=int((ok & exact.all(1)).sum()), steps=len(y),
                       operationChoices=token(guesses.tolist()), pointerChoices=token(hints[used].tolist()))
    return op, ptr, summary


def graded_loss(fit, model, batch, mass, mask):
    import torch
    value = fit.loss(model,batch,mass,operation_mask=mask)
    assert torch.isfinite(value)
    return value


def measure(fit, doc, chart, x, y, before, after, mass, mask):
    import torch
    logits, pointers, marks = scores(x,before,mask)
    new_logits, new_pointers, expanded = scores(y,after,mask)
    assert torch.equal(logits,new_logits) and torch.equal(pointers,new_pointers) and marks==expanded
    a = graded_loss(fit,x,before,mass,mask)
    b = graded_loss(fit,y,after,mass,mask)
    assert torch.equal(a,b)
    a.backward()
    b.backward()
    old_grad, gradient = x.messages.weight.grad, y.messages.weight.grad
    assert torch.isfinite(gradient).all() and torch.isfinite(old_grad).all()
    depth = len(old_grad)
    contributions = gradient[depth:].reshape(-1,2,gradient.shape[1])
    summed = gradient[:2].double() + contributions.double().sum(0)
    shared_error = (summed-old_grad[:2].double()).abs().max().item()
    previous_error = (gradient[2:depth]-old_grad[2:]).abs().max().item()
    earlier = y.messages.weight.detach().clone()
    assert torch.equal(earlier[:depth],x.messages.weight)
    assert torch.equal(earlier[depth:],earlier[:2].repeat(len(doc['added']),1))
    # One explicit gradient update at the registered learning rate. Keep
    # inherited weights fixed and exclude decay so dormant keys cannot move.
    opt = torch.optim.AdamW([y.messages.weight],lr=chart['lr'],weight_decay=0.)
    gradient[:depth].zero_()
    torch.nn.utils.clip_grad_norm_([y.messages.weight],1.,error_if_nonfinite=True)
    opt.step()
    delta = y.messages.weight.detach()-earlier
    assert not torch.count_nonzero(delta[:depth])
    ids = after[1][1][2]
    effects = []
    for i, code in enumerate(doc['added']):
        role = len(doc['before'])+i+1
        occurrences = int((ids==role).sum())
        first, last = role*2,role*2+2
        if not occurrences:
            assert not torch.count_nonzero(delta[first:last])
            continue
        effects.append(dict(code=code,index=role,occurrences=occurrences,
                            gradientNorm=gradient[first:last].norm(dim=1).tolist(),
                            changeNorm=delta[first:last].norm(dim=1).tolist()))
    updated_logits, updated_ptrs, updated = scores(y,after,mask)
    with torch.no_grad():
        final = graded_loss(fit,y,after,mass,mask)
    return dict(initial=marks, afterOneStep=updated, lossBefore=a.item(), lossAfter=final.item(),
                exactLogitsAtZero=True, exactLossAtZero=True, oldGradientMaxDelta=previous_error,
                sharedGradientSumMaxDelta=shared_error, activeAdded=effects,
                operationLogitsMaxDelta=(updated_logits-logits).abs().max().item(),
                argumentLogitsMaxDelta=(updated_ptrs-pointers).abs().max().item(),
                addedDirectionsChanged=int(delta[depth:].any(dim=1).sum()),
                distinctAddedUpdates=len(torch.unique(delta[depth:].view(-1,2*delta.shape[1]),dim=0)),
                step=dict(optimizer='AdamW', learningRate=chart['lr'], clip=1., decay=0.,
                          trainable='appended graph message rows only'))


def run(path, parent=None):
    doc = validate(read(path))
    assert doc['added']
    chart, initial, arrays, menu, entry = choose(doc)
    js = javascript(path, doc, initial)
    specs = read(lineage/doc['stage']/'schedule.json')
    checkpoint = parent or parent_path(specs, doc['mode'])
    assert digest(checkpoint)==doc['parent']
    assert menu['dataset'] == doc['dataset']
    fit = load_fit()
    import torch
    torch.manual_seed(chart['seed'])
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.use_deterministic_algorithms(True)
    info, state = fit.unpack(checkpoint)
    mapped, enlarged = inherit(doc,info,state,digest(checkpoint))
    before,after,mass,mask,observed = paired_batches(fit,chart,doc,info,mapped,arrays,menu,entry,js)
    x = policy(fit,info,state,menu)
    y = policy(fit,mapped,enlarged,menu)
    proof = measure(fit,doc,chart,x,y,before,after,mass,mask)
    return dict(kind='teacher-forced-training-gradient', mode=doc['mode'], device='cpu',
                torch=str(torch.__version__), registry=digest(path), parent=doc['parent'],
                selection=chart, addresses=observed, javascript=js, probe=proof,
                code={p.name:digest(p) for p in sorted(here.iterdir()) if p.suffix in ('.mjs','.py')})


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('registry',type=Path)
    cli.add_argument('output',type=Path)
    cli.add_argument('--parent',type=Path)
    args = cli.parse_args()
    assert not args.output.exists()
    doc = run(args.registry,args.parent)
    print(dump(args.output,doc),doc['probe'],flush=True)
