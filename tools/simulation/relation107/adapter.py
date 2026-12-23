"""One additional learned graph role on the original order74 parent."""
from hashlib import sha256
import numpy as np

from quantity100.training import compact, digest, lineage, read, runs
from relation107.overlay import Overlay, contract, menu_digest
from relation107.patch import role

overlay_digest = '9689e142f58500d4c967a71bc18f0b0858a9afb46eb5f56584c4ae5e0c070d36'
folder = runs/'relation107/pairs96'


def score_menu(info, physical, path=folder/'menu.json'):
    """Only for the old, fixed calibration prefixes lacking new aliases."""
    assert info['simulation']['relationMenu'] == digest(path) == menu_digest
    assert info['simulation']['relationOverlay'] == overlay_digest
    header = read(path)
    assert physical == header['baseline'] and info['roles'][-1] == role
    assert info['dataset'] == header['menu']['dataset'] == contract
    return {k: v for k, v in header['menu'].items() if k != 'classes'}


def expand(info, state, header):
    """A zero-initialized direction pair. Existing rows stay byte-identical."""
    assert info['dataset'] == header['baseline']['dataset']
    assert header['menu']['dataset'] == contract and header['role'] == role
    assert info['variant'] == 'twice' and 'intentTable' not in info
    roles = info['roles']
    assert role not in roles and len(roles) == len(set(roles))
    tensor = state['messages.weight']
    assert tensor.ndim == 2 and tensor.shape[0] == (len(roles)+1)*2
    size = len(header['menu']['ops'])
    stride = max(map(len, header['menu']['slots']))
    assert tuple(state['op.weight'].shape) == (size, tensor.shape[1])
    assert tuple(state['role.weight'].shape) == (size*stride, tensor.shape[1])
    if isinstance(tensor, np.ndarray):
        result = np.pad(tensor, ((0, 2), (0, 0)))
    else:
        result = tensor.new_zeros((len(tensor)+2, tensor.shape[1]))
        result[:len(tensor)].copy_(tensor.detach())
    meta = {k: v for k, v in info.items() if k != 'tensors'}
    return ({**meta, 'roles': [*roles, role], 'dataset': contract},
            {**state, 'messages.weight': result})


def bind_roles(batch, roles):
    assert roles[-1] == role and len(set(roles)) == len(roles)
    codes = {key: i+1 for i, key in enumerate(roles)}
    mapping = np.array([0]+[codes.get(key, 0) for key in batch.roles], dtype=np.int32)
    if role in batch.roles:
        assert mapping[batch.roles.index(role)+1] == len(roles)
    batch.edges[:, 1] = mapping[batch.edges[:, 1]]
    batch.roles = roles
    return batch


class Training:
    def __init__(self, folder=folder, expected=overlay_digest):
        assert expected == overlay_digest
        self.overlay = Overlay(folder, expected)
        self.header = self.overlay.header
        self.menu = {k: v for k, v in self.overlay.menu.items() if k != 'classes'}
        self.original = self.overlay.parent['sources']
        self.stage = self.overlay.parent['parent']
        self.parents = self.overlay.parent['parents']
        self.classes = self.overlay.menu['classes']
        assert self.classes[-1] == 'vm.new-end'
        assert self.menu['constants'] == len(self.header['catalog'])
        assert all(len(v) == len(self.classes) for op in self.menu['domain'] for v in op)
        assert contract == sha256(compact(self.header['checks']).encode()).hexdigest()
        control = lineage/'paths100/packs.json'
        assert digest(control) == '66e2559c153f4f8e6f7ae322185e23856cc76e8ec2ede88074b776245f5e45cf'
        self.native = read(control)['sources']

    def parent(self, info, state, digest):
        assert digest == self.parents[info['mode']]
        return expand(info, state, self.header)

    def lengths(self, key):
        """Bucket every example by its original, uncontracted sequence."""
        if key not in self.original:
            assert key.startswith('mass38/relation107-')
            key = key.replace('mass38/relation107-', 'mass38/paths100-', 1)
            assert digest(runs/key/'input4.npz') == self.native[key]['packed']
        with np.load(runs/key/'input4.npz', allow_pickle=False) as original:
            return original['lens']

    def data(self, key, info, batches, device='cuda', batch_size=12):
        assert info['dataset'] == contract and key in self.original
        a = self.overlay.arrays(key)
        a.pop('memory', None)
        b = bind_roles(batches(self.menu, a, device, batch_size), info['roles'])
        proof = self.overlay.summary['packs'][key]
        meta = {**read(runs/key/'input4.json'), 'menu': self.menu, 'relation': {
            'parentHeader': proof['header'], 'parentPacked': proof['packed'],
            'overlay': self.overlay.hash, 'choices': proof['evidence']}}
        return b, meta, a.get('mask')

    def check_new(self, metadata):
        assert metadata['menu'] == self.menu
        assert metadata['rows'] > 0 and metadata['trace']
