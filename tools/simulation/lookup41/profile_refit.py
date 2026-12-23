"""Fit the existing SOP-value pointer projection for two score slots. Run via pworker."""
from collections import Counter
from pathlib import Path
import argparse
import json
import sys
import time

import numpy as np
import torch
from torch.nn.functional import cross_entropy

from profile_audit import digest, path_for, SCORE_OPS, decode, OPS, MENU
from profile_prepare import save

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fit import Batches, pack_weights, unpack
from refit import frozen_roles
from train import MODELS


def groups(work):
    ready = json.loads((work/'ready.json').read_bytes())
    source = work/'current.jsonl'
    assert digest(source) == ready['selected']
    assert digest(work/'excluded.jsonl') == ready['removed']
    rows = list(map(json.loads, source.read_bytes().splitlines()))
    assert len(rows) == ready['kept'] == len({r['text'] for r in rows})
    assert len({tuple(sorted(r['current'])) for r in rows}) == len(rows)
    assert ready['byPack'] == Counter(r['pack'] for r in rows)
    for name, count in ready['byPack'].items():
        prefix = work/name if name.startswith('tables-') else path_for(name)
        spec = ready['packs'][name]
        assert digest(prefix.with_suffix('.json')) == spec['config']
        assert digest(prefix.with_suffix('.npz')) == spec['sha256']
        menu = json.loads(prefix.with_suffix('.json').read_bytes())['menu']
        example = [r for r in rows if r['pack'] == name]
        assert count == len(example)
        with np.load(prefix.with_suffix('.npz'), allow_pickle=False) as z:
            assert not z['dev'].any()
            d = {k:z[k] for k in ('gold','dev','lens','types','terms','vectors','edges','offset','sizes','wire')}
        # Reconstruct the real prefix at the target operation. Other calls
        # are retained in the circuit but have no loss in this intervention.
        gold = d['gold'][[r['index'] for r in example]]
        assert np.all(np.diff(gold[:,0]) > 0)
        for x,y in zip(example,gold,strict=True):
            op,args = decode(menu,y)
            assert int(y[0]) == x['turn'] and op == x['op']
            assert args == dict(axis='axis.'+x['axis'],score='score.'+str(x['score']))
            assert menu['slots'][int(y[2])][x['slot']] == 'score'
        d['gold'] = gold
        yield name, menu, example, d


@torch.no_grad()
def collect(work, info, state, device):
    all_rows, base, keys, role_log = [], [], [], {}
    model = None
    for name, menu, rows, arrays in groups(work):
        if info['simulation'].get('targetHints'):
            from targets94.contract import score_menu
            assert not info['simulation'].get('endpointHints')
            menu=score_menu(info,menu)
        if info['simulation'].get('endpointHints'):
            from endpoints91.contract import score_menu
            menu=score_menu(info,menu)
        if info['simulation'].get('quantityMenu'):
            from quantity100.adapter import score_menu
            menu=score_menu(info,menu)
        if info['simulation'].get('relationMenu'):
            from relation107.adapter import score_menu
            menu=score_menu(info,menu)
        assert menu['dataset'] == info['dataset']
        assert menu['ops'][1:] == OPS[1:]
        if model is None:
            model = MODELS[info['mode']]({**menu,'context':info['context']}, info['roles'])
            if info.get('argumentContext')=='prefix':
                model.enable_argument_context(prefix=True)
            if 'intentTable' in info:
                model.enable_intents(info['intentTable'])
            if info['simulation'].get('outcomes'):
                from outcomes118.adapter import extend,install,select
                install(model,info['simulation']['outcomes'])
            model.load_state_dict(state, strict=True)
            model.requires_grad_(False)
            model.eval().to(device)
            expected = menu
        assert expected == menu
        b = Batches(menu,arrays,device,12)
        role_log[name] = frozen_roles(b,info['roles'])
        if hasattr(model,'outcomes'):
            prefixes = select(b,info['simulation']['outcomes']['features'])
        turns = np.array([r['turn'] for r in rows])
        order = np.argsort(b.lens[turns],kind='stable')
        ids = [i for i,c in enumerate(MENU['constants']) if c['type'] == 'profile.score']
        assert [MENU['constants'][i]['id'] for i in ids] == ['score.'+str(i) for i in range(1,6)]
        for i in range(0,len(order),12):
            selected = order[i:i+12]
            enc,inp,types,positions,targets = b.batch(turns[selected])
            assert len(targets) == len(selected)
            if hasattr(model,'outcomes'):
                inp = extend(inp,types,prefixes,selected)
            assert torch.equal(positions,torch.arange(len(selected),device=device))
            previous=targets[:,3:-1] if info.get('argumentContext')=='prefix' else None
            _,logits,_,k,available = model(model.embed(*enc),inp,types,positions,targets[:,1],
                                          targets[:,2],previous=previous,training_features=True)
            chosen = [rows[j] for j in selected]
            slots = torch.tensor([r['slot'] for r in chosen], device=device)
            domain = model.domain[targets[:,2],slots].gather(1, types.long()) & available
            assert (domain.sum(1) == 5).all() and domain[:,ids].all()
            raw = logits[positions,slots][:,ids]
            sliced = k[:,ids] / k.shape[-1]**.5
            base.append(raw.double())
            keys.append(sliced.double())
            all_rows.extend(chosen)
        print(name, len(rows), len(all_rows), 'active primary score prefixes', flush=True)
        del b, arrays
    return expected, all_rows, torch.cat(base), torch.cat(keys), role_log


def balance(rows,device):
    # Give the observed scores of each axis equal weight within an operation.
    # Preserve the total number of examples for observe and infer separately.
    cells = Counter((r['op'],r['axis'],r['score']) for r in rows)
    counts = Counter(r['op'] for r in rows)
    cell_counts = Counter(op for op,_,_ in cells)
    weights = [counts[op]/cell_counts[op]/cells[op,a,n] for op,a,n in
               ((r['op'],r['axis'],r['score']) for r in rows)]
    assert abs(sum(weights)-len(rows)) < 1e-6
    return torch.tensor(weights, dtype=torch.double, device=device), cells


def solve(variable, fn):
    # Same regularized L-BFGS objective as refit.py and gain.py with
    # sample weights shared between the embedding fit and slot fit.
    optimizer = torch.optim.LBFGS([variable], line_search_fn='strong_wolfe', max_iter=500,
                                 tolerance_grad=1e-8, tolerance_change=1e-11, history_size=10)
    trace = []
    def closure():
        optimizer.zero_grad(set_to_none=True)
        loss = fn()
        assert torch.isfinite(loss)
        loss.backward()
        trace.append(float(loss.detach()))
        if len(trace)%25 == 0:
            print(len(trace), 'evaluations', trace[-1], flush=True)
        return loss
    optimizer.step(closure)
    closure()
    assert trace[-1] < trace[0]
    return dict(iterations=optimizer.state[variable]['n_iter'], losses=trace)


def fit(menu, rows, base, keys):
    device = keys.device
    weights, cells = balance(rows,device)
    y = torch.tensor([r['score']-1 for r in rows],device=device)
    vocabulary = sorted({x for r in rows for x in r['current']})
    assert 0 < min(vocabulary) and max(vocabulary) < menu['bins']
    columns = {k:j for j,k in enumerate(vocabulary)}
    coordinates = torch.tensor([(i,columns[x]) for i,r in enumerate(rows) for x in r['current']],
                               device=device,dtype=torch.long).T
    counts = torch.sparse_coo_tensor(coordinates, torch.ones(coordinates.shape[1],device=device,dtype=torch.double),
                                     (len(rows),len(vocabulary))).coalesce()
    # Both operations use the same learned current-answer representation.
    penalty = (keys-keys.mean(1,keepdim=True)).square().sum(2).mean()
    w = torch.zeros((len(vocabulary),keys.shape[-1]),dtype=torch.double,device=device,requires_grad=True)
    def delta(terms):
        pooled = torch.sparse.mm(counts,terms)
        return torch.bmm(keys,pooled.unsqueeze(-1)).squeeze(-1)
    def ce(scores):
        return (weights*cross_entropy(scores,y,reduction='none')).sum()
    learn = solve(w,lambda:ce(base+delta(w))+.5*penalty*w.square().sum())
    current = torch.zeros((menu['bins'],keys.shape[-1]),dtype=torch.float32)
    current[vocabulary] = w.detach().cpu().float()
    # Optimize slot gains against exactly the row-wise int8 table that will
    # be served in JS, including the float32 per-row dequantization factors.
    raw = current[vocabulary].numpy()
    scale = np.maximum(abs(raw).max(1,keepdims=True),1e-12)/127
    quantized = np.rint(raw/scale).clip(-127,127)*scale
    slope = delta(torch.tensor(quantized,device=device,dtype=torch.double))
    stride = max(map(len,menu['slots']))
    active = [menu['ops'].index(op)*stride + menu['slots'][menu['ops'].index(op)].index('score')
              for op in SCORE_OPS]
    indices = torch.tensor([SCORE_OPS.index(r['op']) for r in rows],device=device)
    coef = torch.zeros(2,device=device,dtype=torch.double,requires_grad=True)
    tune = solve(coef,lambda:ce(base+slope*coef[indices,None])+.5*coef.square().sum())
    gain = torch.zeros(stride*len(menu['ops']),dtype=torch.float32)
    gain[active] = coef.detach().cpu().float()
    assert torch.nonzero(gain).flatten().tolist() == active
    assert torch.isfinite(current).all() and torch.isfinite(gain).all()
    assert not current[0].any()
    report = dict(learn=learn,tune=tune,vocabulary=len(vocabulary),gains=dict(zip(SCORE_OPS,gain[active].tolist())),
                  slots=active, counts={'/'.join(map(str,k)):n for k,n in sorted(cells.items())},
                  penalty=float(penalty), weightRange=[float(weights.min()),float(weights.max())])
    return current, gain, quantized, report


def main(work, source, destination, device):
    assert source.suffix == destination.suffix == '.zip'
    assert source.resolve() != destination.resolve()
    destination.parent.mkdir(exist_ok=True,parents=True)
    assert not destination.exists() and not destination.with_suffix('.json').exists()
    torch.manual_seed(731)
    torch.set_num_threads(2)
    torch.set_num_interop_threads(1)
    clock = time.monotonic()
    info, state = unpack(source)
    audit = json.loads(source.with_suffix('.json').read_bytes())
    assert audit['sha256'] == digest(source)
    assert info['simulation']['inputCondition'] == 'input4'
    assert info['simulation']['arm'] == 'frozen'
    assert 'inputProjection' not in info and 'current.weight' not in state and 'gain.weight' not in state
    assert info.get('argumentContext') in (None,'prefix')
    assert not any(k in info for k in ('binding','argumentOrder'))
    ready = json.loads((work/'ready.json').read_bytes())
    menu, rows, base, keys, role_log = collect(work,info,state,device)
    elapsed = time.monotonic()-clock
    assert len(rows) == ready['kept'] == len(keys) == len(base)
    current, gain, quantized, log = fit(menu,rows,base,keys)
    assert digest(source) == audit['sha256']
    inherited = {k:info['simulation'][k] for k in ('arm','inputCondition','acknowledgement','projection','nominalSpans','relabel','partialResults','discussionFocus','sourceOrder','reader','argumentContext','segmentValues','intentTable','intentLabels','composeKnowledge','inheritedPrefix','endpointHints','endpointMenu','targetHints','targetMenu','quantityMenu','quantityOverlay','relationMenu','relationOverlay','agreement','outcomes','unitCases') if k in info['simulation']}
    params = dict(inherited, corpus='profile43', source=audit['sha256'], seed=731,
                  context=info['context'], menu=menu['dataset'],
                  inputProjection='pointer', scoreSlots=log['slots'], approved=len(rows),
                  prepared=ready['selected'], sourcePacks=digest(work/'ready.json'),
                  balance='equal observed axis-score cells within operation', frozen=True)
    drawing_studies=json.loads((Path(__file__).resolve().parents[1]/"mass38/drawing-studies.json").read_bytes())
    combined=info['simulation'].get('corpus') in ('mass38-trunk59','mass38-align66','mass38-compose71','mass38-base77','mass38-reading77','mass38-order74','mass38-segments81','mass38-intents85','mass38-opening86','mass38-blend86',*('mass38-'+k for k in drawing_studies))
    if combined:
        assert info['simulation']['nominalSpans'] and info['simulation']['acknowledgement']
        params.update(corpus=info['simulation']['corpus'],parent=info['simulation']['source'],
                      profileTraining='profile43',joint=info['simulation'])
    extra = {k:v for k,v in info.items() if k not in ('simulation','tensors')}
    extra.update(simulation=params,inputProjection='pointer')
    pack_weights(destination,{**state,'current.weight':current,'gain.weight':gain},extra)
    header, saved = unpack(destination)
    assert header['simulation'] == params
    assert set(saved) == set(state) | {'current.weight','gain.weight'}
    assert all(torch.equal(saved[k],v) for k,v in state.items())
    assert torch.equal(saved['gain.weight'],gain)
    vocab = sorted({v for r in rows for v in r['current']})
    assert np.array_equal(saved['current.weight'][vocab].numpy(),quantized)
    assert not torch.count_nonzero(saved['current.weight'][0])
    report = dict(name=destination.stem,mode=info['mode'],params=params,log=log,trace=ready,
                  seconds=dict(prefixes=elapsed,total=time.monotonic()-clock),
                  roles=role_log,torch=torch.__version__,device=device,sha256=digest(destination))
    if combined:
        report.update({k:audit[k] for k in ('coverage','ops','missing')})
        report['jointLog']=audit['log']
    save(destination.with_suffix('.json'),report)
    print(destination,log['gains'],report['seconds'],report['sha256'],flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    parser.add_argument('--device',choices=['cuda','cpu'],default='cuda')
    main(**vars(parser.parse_args()))
