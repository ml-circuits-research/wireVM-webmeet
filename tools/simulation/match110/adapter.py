"""Additional edges in wireVSS batches, shared across the visible prefixes."""
from pathlib import Path
import numpy as np
from match110.links import VERSION
from roles103.registry import digest, read, root, runs, token


def metadata(doc):
    return dict(version=VERSION,roles=doc['roles'],registry=token(doc))


def validate(audit, specs):
    key = specs['agreement']
    doc = read(audit/'packs.json')
    assert doc['complete'] and doc['version'] == VERSION
    assert key['selection'] == digest(audit/'packs.json')
    assert doc['schedule'] == specs['control'] == digest(audit.parent/doc['control']/'schedule.json')
    assert doc['sources'] == token(specs['sources']) and list(doc['packs']) == list(specs['sources'])
    assert doc['parent'] == specs['parents']['wireVSS']
    assert doc['counts']['rows'] == specs['rows']
    assert all(digest(root/k) == v for k,v in doc['methods'].items())
    assert key['runtime'] == digest(Path(__file__).with_name('runtime.mjs'))
    assert len(doc['roles']) and min(doc['roles']) >= 2**32
    return doc


class Training:
    def __init__(self, audit, specs, info, state, parent):
        self.doc = doc = validate(audit,specs)
        assert parent == doc['parent'] and info['mode'] == 'wireVSS'
        assert max(info['roles']) < 2**32
        roles = info['roles'] + doc['roles']
        self.info = {**info, 'roles': roles}
        self.key = {r:i+1 for i,r in enumerate(roles)}
        self.folder = runs/'match110'/doc['control']
        matrix = state['messages.weight']
        assert matrix.shape[0] == 2*(len(info['roles'])+1)
        # Zero both directions, including all reverse messages. This is an
        # additive architecture. No matching value gets a fixed preference.
        expanded = matrix.new_zeros((2*(len(roles)+1),matrix.shape[1]))
        expanded[:len(matrix)].copy_(matrix)
        self.state = {**state, 'messages.weight': expanded}
        self.packs = {}

    def add(self, name, batch):
        item = self.doc['packs'][name]
        assert digest(runs/name/'input4.npz') == item['physical']
        assert item['counts']['rows'] == len(batch.lens)
        data = self.folder/item['file']
        assert digest(data) == item['packed']
        with np.load(data,allow_pickle=False) as z:
            edges, sizes = z['edges'], z['sizes'].astype(np.int64)
        assert len(edges) == sizes.sum() and len(sizes) == len(batch.lens)
        keys, inverse = np.unique(edges[:,2], return_inverse=True)
        edges[:,2] = np.asarray([self.key[k] for k in keys],np.int64)[inverse]
        self.packs[name] = (edges, sizes, np.cumsum(sizes)-sizes)

    def attach(self, name, rows, slots, batch):
        import torch
        encoded,(ids,graph),types,sample,labels = batch
        row = rows[slots]
        extra, sizes, starts = self.packs[name]
        lengths = sizes[row]
        if not lengths.any():
            return batch
        end = np.cumsum(lengths)
        prefixes = np.repeat(np.arange(len(row)), lengths)
        indices = np.repeat(starts[row] - end + lengths, lengths)+np.arange(end[-1])
        added = extra[indices].copy()
        constant = types.shape[1]-ids.shape[1]
        added[:,:2] += (constant+prefixes*types.shape[1])[:,None]
        delta = torch.as_tensor(added.T, device=graph.device, dtype=torch.long)
        # The fourth row of a graph says which links start at a call or a result: a name link never does.
        if len(graph) > 3: delta = torch.cat((delta, delta.new_zeros((len(graph)-3, delta.shape[1]))))
        return encoded, (ids,torch.cat((graph,delta),1)), types, sample, labels
