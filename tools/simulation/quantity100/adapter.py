"""Opt-in input4 pack reader and strict parent migration for the paired fit.

This module never imports the trainer or opens weights. Pass the normal Batches
class, verified archive digest and unpacked parent from the caller's fit.
"""
from hashlib import sha256

import numpy as np

if __package__:
    from .overlay import Overlay, contract, role
    from .training import compact, digest, read, runs
else:
    from overlay import Overlay, contract, role
    from training import compact, digest, read, runs


menu_digest = 'b4843ac28818f404068c597249f6d36fec98260f1d8367556b29967114e6776f'
overlay_digest = '437532734682a0142cf107b2fb13f63e31cf3ed8391358424e640451c4da1256'


def score_menu(info, physical, path=runs/'quantity100/pairs96/menu.json'):
    """The frozen calibration prefixes have no new pointers, by design."""
    assert info['simulation']['quantityMenu'] == digest(path) == menu_digest
    data = read(path)
    assert info['dataset'] == data['menu']['dataset'] == contract
    assert physical == data['baseline'] and info['roles'][-1] == role
    return {k: v for k, v in data['menu'].items() if k != 'classes'}


def expand(info, state, header):
    """Add a zero-initialized edge direction pair, preserving previous codes."""
    menu = header['menu']
    old = info['roles']
    assert info['dataset'] == header['baseline']['dataset']
    assert menu['dataset'] == contract and header['role'] == role
    assert info['variant'] == 'twice' and role not in old and len(old) == len(set(old))
    assert 'intentTable' not in info
    a = state['messages.weight']
    assert len(a.shape) == 2 and a.shape[0] == (len(old)+1)*2
    size = len(menu['ops'])
    width = max(map(len, menu['slots']))
    assert tuple(state['op.weight'].shape) == (size, a.shape[1])
    assert tuple(state['role.weight'].shape) == (size*width, a.shape[1])
    # Loading an archive yields detached tensors. No optimizer is created
    # until after this operation, so all previous rows are kept byte for byte.
    if isinstance(a, np.ndarray):
        b = np.pad(a, ((0, 2), (0, 0)))
    else:
        b = a.new_zeros((len(a)+2, a.shape[1]))
        b[:len(a)].copy_(a.detach())
    # pack_weights rebuilds offsets and shapes for the new archive.
    descriptor = {k: v for k, v in info.items() if k != 'tensors'}
    return ({**descriptor, 'dataset': contract, 'roles': [*old, role]},
            {**state, 'messages.weight': b})


def bind_roles(batch, roles):
    """Use exactly the previous unknown-role mapping plus one declared role."""
    assert roles[-1] == role and len(set(roles)) == len(roles)
    mapping = {key: i+1 for i, key in enumerate(roles)}
    codes = np.array([0]+[mapping.get(k, 0) for k in batch.roles], dtype=np.int32)
    if role in batch.roles:
        assert codes[batch.roles.index(role)+1] == len(roles)
    batch.edges[:, 1] = codes[batch.edges[:, 1]]
    batch.roles = roles
    return batch


class Training:
    def __init__(self, folder=runs/'quantity100/pairs96', expected=overlay_digest):
        assert expected and len(expected) == 64
        self.overlay = Overlay(folder, expected)
        self.menu = {k: v for k, v in self.overlay.menu.items() if k != 'classes'}
        self.original = self.overlay.parent['sources']
        self.stage = self.overlay.parent['parent']
        self.parents = self.overlay.parent['parents']
        self.classes = self.overlay.menu['classes']
        self.header = self.overlay.header
        assert self.overlay.summary['menu'] == menu_digest
        assert self.classes[-1] == 'vm.num'
        assert self.menu['constants'] == len(self.header['catalog'])
        assert all(len(v) == len(self.classes) for op in self.menu['domain'] for v in op)
        assert contract == sha256(compact(self.header['checks']).encode()).hexdigest()

    def parent(self, info, state, digest):
        """Require the exact same initial archive as the control."""
        assert digest == self.parents[info['mode']]
        return expand(info, state, self.header)

    def lengths(self, key):
        """Retain control bucketing for the unchanged rows."""
        assert key in self.original
        with np.load(runs/key/'input4.npz', allow_pickle=False) as src:
            return src['lens']

    def data(self, key, info, batches, device='cuda', batch_size=12):
        """Identical return shape to web31/continue.data for one old pack."""
        assert info['dataset'] == contract and key in self.original
        a = self.overlay.arrays(key)
        a.pop('memory', None)
        b = bind_roles(batches(self.menu, a, device, batch_size), info['roles'])
        raw = read(runs/key/'input4.json')
        proof = self.overlay.summary['packs'][key]
        augmented = {**raw, 'menu': self.menu, 'quantity': {
            'parentHeader': proof['header'], 'parentPacked': proof['packed'],
            'overlay': self.overlay.hash, 'choices': proof['evidence']}}
        return b, augmented, a.get('mask')

    def check_new(self, metadata):
        """Additional freshly replayed packs use the standard Batches loader."""
        assert metadata['menu'] == self.menu
        assert metadata['rows'] > 0 and metadata['trace']
