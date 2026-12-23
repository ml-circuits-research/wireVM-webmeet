"""CPU-only address audit. Exercise the actual loader without a model or optimizer."""
import argparse
from collections import Counter
from pathlib import Path
import sys

import numpy as np
import torch

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
sys.path.insert(0, str(here.parents[2]/'models'))
from common.training.batches import Batches
from consistency114.adapter import load, aligned_probabilities
from consistency114.prepare import CONTROL, directory, read, runs


def cpu_data(path, origin):
    assert origin is None
    meta = read(path.with_suffix('.json'))
    with np.load(path.with_suffix('.npz'), allow_pickle=False) as archive:
        arrays = {k: archive[k] for k in archive.files if k not in ('memory', 'atoms')}
    assert 'mask' not in arrays
    return Batches(meta['menu'], arrays, 'cpu', 12), meta, None


def uniform(probe, menu):
    # A uniform distribution over the actual bare domain tests the transport
    # without predicting anything. All padding is inaccessible.
    _, _, types, rows, labels = probe['batch']
    roles = torch.tensor(menu['domain'],dtype=torch.bool)[labels[:,2]]
    choices = types[rows].long()
    allowed = roles.gather(2, choices[:,None,:].expand(-1,roles.size(1),-1))
    limits = menu['constants']+labels[:,1]
    allowed &= torch.arange(choices.size(1))[None,None,:] < limits[:,None,None]
    logits = torch.zeros(allowed.shape).masked_fill(~allowed,-torch.inf)
    report = aligned_probabilities(probe, logits)
    valid = report['legal']
    a = probe['slots']
    assert torch.equal(allowed.any(-1), valid)
    transport = torch.zeros_like(logits)
    transport[a['decision'], a['slot'], a['bare']] = report['weights']
    assert torch.allclose(transport.sum(-1), valid.float(), atol=2e-6)
    assert not transport[~allowed].any()
    counts = (transport > 0).sum(-1)
    expected = counts / allowed.sum(-1).clamp_min(1)
    assert torch.allclose(report['retained'], expected, atol=2e-6)
    assert torch.equal(report['complete'], valid & (counts == allowed.sum(-1)))
    assert torch.equal(report['complete'][a['decision'],a['slot']], a['complete'])
    assert torch.equal(valid.sum(), a['gold'].sum())


def verify(tag):
    torch.set_num_threads(1)
    spec = read(CONTROL)
    evidence = read(directory(tag)/'packs.json')
    # Membership and local order match the first pass of mass38. The final
    # shuffle changes only the order in which the groups would be submitted.
    rng = np.random.default_rng(731)
    tally = Counter()
    for key, entry in spec['sources'].items():
        order = rng.permutation(entry['rows'])
        reader = load(tag,key,cpu_data,None)
        if reader is None:
            assert key not in evidence['sources']
            continue
        primary, metadata, _ = cpu_data(runs/key/'input4',None)
        menu = metadata['menu']
        assert np.array_equal(primary.actions, reader.actions)
        assert reader.select(np.flatnonzero(reader.lookup < 0)) is None
        order = order[np.argsort(primary.lens[order]//48, kind='stable')]
        seen = set()
        for k in range(0, len(order), 24):
            ids = order[k:k+24]
            labels = primary.batch(ids)[-1]
            probe = reader.select(ids, labels)
            if probe is None:
                assert (reader.lookup[ids] < 0).all()
                continue
            uniform(probe, menu)
            local = probe['sourceRows'].numpy()
            assert not seen.intersection(local.tolist())
            seen.update(local.tolist())
            assert np.array_equal(local, ids[reader.lookup[ids] >= 0])
            ops = [menu['ops'][i] for i in labels[probe['full'],2].tolist()]
            for edit, op in zip(probe['edits'].tolist(),ops,strict=True):
                if op is not None:
                    assert edit == op.startswith('tool.draw-')
                    assert edit or op == 'tool.dialog-reply'
            tally.update(batches=1, paired=len(local), decisions=len(ops),
                         negative=int(reader.negative[local].sum()), slots=int(probe['slots']['gold'].sum()))
        assert sorted(seen) == reader.original.tolist()
    assert all(evidence['counts'][k] == tally[k] for k in ('paired','negative','decisions','slots'))
    print('First-pass input4 controls and uniform legal domains', dict(tally))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag')
    verify(parser.parse_args().tag)
