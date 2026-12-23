"""Load a training-only companion batch beside a frozen repair112 minibatch."""
from pathlib import Path
import numpy as np
import torch

from .prepare import TOKEN, EXCLUSION_TOKEN, CONTROL, directory, digest, read, runs, shards
from .transport import GOLD, SHARED, COMPLETE


def _ranges(starts, lengths):
    total = lengths.sum()
    return np.repeat(starts - (lengths.cumsum() - lengths), lengths) + np.arange(total)


class Paired:
    def __init__(self, teacher, indices, *, packed_ids=False):
        self.packed_ids = packed_ids
        self.teacher = teacher
        self.lookup = indices['teacher']
        self.actions = indices['actions']
        self.negative = indices['negative']
        self.starts = indices['starts']
        self.addresses = indices['addresses']
        self.original = np.flatnonzero(self.lookup >= 0)
        assert self.lookup.shape == self.actions.shape == self.negative.shape
        assert np.all(self.lookup >= -1) and np.all(self.actions > 0)
        assert np.array_equal(self.lookup[self.original], np.arange(len(teacher.actions)))
        assert np.array_equal(self.actions[self.original], teacher.actions)
        assert self.addresses.shape == (self.starts[-1], 4) and self.starts[0] == 0
        assert len(self.starts) == len(teacher.gold)+1 and np.all(np.diff(self.starts) >= 0)

    def select(self, ids, labels=None):
        """Return the independent view in original minibatch order. No new steps.

        labels, if supplied, is the full batch's 2-D gold tensor. The first
        column records global pack IDs for Batches, local offsets for readers
        emitting a local stream. Explicitly bind this convention at load time.
        """
        ids = np.asarray(ids)
        if not len(ids):
            return None
        assert ids.ndim == 1 and ids.dtype.kind in 'iu' and len(np.unique(ids)) == len(ids)
        assert np.all((ids >= 0) & (ids < len(self.lookup)))
        in_batch = np.flatnonzero(self.lookup[ids] >= 0)
        if len(in_batch) == 0:
            return None
        rows = ids[in_batch]
        other = self.lookup[rows]
        actions = self.actions[ids]
        lengths = self.actions[rows]
        full = _ranges((actions.cumsum()-actions)[in_batch], lengths)
        bare = _ranges(self.teacher.before[other], lengths)
        offsets = self.starts[bare]
        sizes = self.starts[bare+1]-offsets
        table = self.addresses[_ranges(offsets, sizes)]
        decision = np.repeat(np.arange(len(bare)), sizes)
        device = self.teacher.device

        def tensor(a):
            return torch.as_tensor(a, dtype=torch.long, device=device)

        # Each address row carries one teacher address, one full address or
        # both. Keep unpaired alternatives separate to prevent negative indexing.
        matrix = tensor(np.column_stack((decision, table)))
        matches = np.flatnonzero((table[:,1] >= 0) & (table[:,2] >= 0))
        # Construct each slice on CPU. No data-dependent GPU synchronisation.
        selected = matrix[tensor(matches)]
        flags = selected[:,4]
        info = dict(decision=selected[:,0], slot=selected[:,1], bare=selected[:,2], full=selected[:,3],
                    shared=(flags & SHARED) != 0, complete=(flags & COMPLETE) != 0, gold=(flags & GOLD) != 0,
                    bareOnly=matrix[tensor(np.flatnonzero(table[:,2] < 0)), :3],
                    fullOnly=matrix[tensor(np.flatnonzero(table[:,1] < 0))][:, [0,1,3]])
        batch = self.teacher.batch(other)
        selection = dict(batch=batch, full=tensor(full), sourceRows=tensor(rows), bareRows=tensor(other),
                         edits=torch.as_tensor(np.repeat(~self.negative[rows], lengths), device=device),
                         slots=info)
        if labels is not None:
            position = rows if self.packed_ids else in_batch
            if self.packed_ids:
                # Labels retain the pack row ID. batch[3] is the local row.
                assert torch.equal(batch[-1][:,0], tensor(np.repeat(other, lengths)))
                assert torch.equal(batch[3], tensor(np.repeat(np.arange(len(other)), lengths)))
            check_labels(selection, labels, tensor(np.repeat(position, lengths)))
        return selection


def check_labels(selection, labels, positions=None):
    """Optional audit for a real minibatch. No score or model output is required."""
    student = labels[selection['full']]
    teacher = selection['batch'][-1]
    assert student.shape == teacher.shape
    if positions is not None:
        assert torch.equal(student[:,0], positions)
    assert torch.equal(student[:,2], teacher[:,2])
    edges = teacher[1:,0] != teacher[:-1,0]
    assert torch.equal(edges, student[1:,0] != student[:-1,0])
    assert torch.equal(edges, teacher[:-1,2] == 0) and teacher[-1,2] == 0
    assert torch.all(edges | (selection['edits'][1:] == selection['edits'][:-1]))
    a = selection['slots']
    ii, jj = a['decision'][a['gold']], a['slot'][a['gold']]
    assert torch.equal(torch.stack((ii,jj),dim=1), torch.nonzero(teacher[:,3:] >= 0))
    assert torch.equal(teacher[ii,3+jj], a['bare'][a['gold']])
    assert torch.equal(student[ii,3+jj], a['full'][a['gold']])
    assert torch.equal(teacher[:,3:] >= 0, student[:,3:] >= 0)


def aligned_probabilities(selection, bare_logits):
    """Normalise teacher mass over the mapped legal domain of each original slot.

    This is a diagnostic. Callers choose the loss. Raw winners and retained mass
    include every teacher-only competitor. Full-only addresses must remain in
    the student's softmax. Addresses and weights share the order of slots.bare.
    """
    a = selection['slots']
    labels = selection['batch'][-1]
    d, width, _ = bare_logits.shape
    assert (d, width) == labels[:,3:].shape
    i, j, k = a['decision'], a['slot'], a['bare']
    logits = bare_logits.detach().float()
    scores = logits[i,j,k]
    group = i*width+j
    maximum = scores.new_full((d*width,), -torch.inf)
    maximum.scatter_reduce_(0, group, scores, reduce='amax', include_self=True)
    mass = torch.exp(scores-maximum[group])
    total = scores.new_zeros(d*width).scatter_add_(0, group, mass)
    probabilities = mass / total[group]
    logz = torch.logsumexp(logits, dim=-1)
    gold = labels[:,3:]
    legal = gold >= 0
    retained = torch.exp(maximum.view(d,width)-logz.masked_fill(~legal, 0)) * total.view(d,width)
    correct = legal & (logits.argmax(-1) == gold)
    complete = legal.clone()
    only = a['bareOnly']
    complete[only[:,0], only[:,1]] = False
    return dict(weights=probabilities, retained=retained, complete=complete, correct=correct, legal=legal)


def load(tag, source, data, origin):
    """Pass the same data loader and origin role table used by mass38/train.py."""
    if source not in {'mass38/'+slug for slug in shards}:
        return None
    home = directory(tag)
    lock = read(home/'packs.json')
    assert lock['control'] == TOKEN == digest(CONTROL)
    assert lock['trainingOnly'] and not lock['policyInference'] and lock['exclusions'] == EXCLUSION_TOKEN
    assert lock['input'] == digest(home/'input.json')
    folder = home/'packs'/Path(source).name
    assert digest(folder/'proof.json') == lock['sources'][source]['proof']
    proof = read(folder/'proof.json')
    assert proof['source'] == source and proof['control'] == TOKEN
    assert proof['original'] == read(CONTROL)['sources'][source]
    assert digest(runs/source/'input4.npz') == proof['original']['packed']
    assert all(digest(folder/k) == v for k,v in proof['files'].items())
    b, meta, mask = data(folder/'input4', origin)
    assert mask is None and meta['menu'] == read(runs/source/'input4.json')['menu']
    assert not b.dev.any() and meta['rows'] == proof['counts']['paired']
    with np.load(folder/'transport.npz', allow_pickle=False) as arrays:
        return Paired(b, arrays, packed_ids=True)
