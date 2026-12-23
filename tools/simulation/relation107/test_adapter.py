"""CPU-only checks on metadata, synthetic tensors and real frozen packs."""
from pathlib import Path
from types import SimpleNamespace
import sys
import unittest

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from quantity100.controls import parent_manifest
from quantity100.training import runs
from relation107.adapter import Training, contract, menu_digest, overlay_digest, role, score_menu


def batch(menu, arrays, device, batch_size):
    assert device == 'cpu' and batch_size == 12 and menu['dataset'] == contract
    assert 'atoms' not in arrays and 'memory' not in arrays
    raw = arrays['edges']
    codes, index = np.unique(raw[:, 1], return_inverse=True)
    edges = np.stack((raw[:, 0], index+1), axis=1).astype('i4')
    return SimpleNamespace(**{**arrays, 'roles':codes.tolist(), 'edges':edges})


class Adapter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.loader = Training()
        cls.spec = parent_manifest(cls.loader)
        cls.parent = cls.loader.parents['wireVSS']

    def migration(self):
        state = {}
        for key in ('op.weight','messages.weight','role.weight'):
            shape = self.spec['tensors'][key]['shape']
            state[key] = np.arange(np.prod(shape), dtype=np.float32).reshape(shape)
        new, updated = self.loader.parent(self.spec, state, self.parent)
        return state, new, updated

    def test_old_messages_and_heads_are_preserved(self):
        state, new, updated = self.migration()
        self.assertEqual(new['roles'], [*self.spec['roles'], role])
        self.assertEqual(new['dataset'], contract)
        self.assertIs(state['op.weight'], updated['op.weight'])
        self.assertIs(state['role.weight'], updated['role.weight'])
        np.testing.assert_array_equal(updated['messages.weight'][:-2], state['messages.weight'])
        self.assertFalse(updated['messages.weight'][-2:].any())
        with self.assertRaises(AssertionError):
            self.loader.parent(new, updated, self.parent)
        with self.assertRaises(AssertionError):
            self.loader.parent(self.spec, state, 'changed')

    def test_aliases_bind_only_the_declared_role(self):
        _, spec, _ = self.migration()
        key = 'mass38/contrasts96-1'
        b, meta, _ = self.loader.data(key, spec, batch, 'cpu')
        self.loader.check_new(meta)
        self.assertEqual(meta['relation']['overlay'], overlay_digest)
        kind = self.loader.classes.index('vm.new-end')
        symbols = np.flatnonzero(b.types == kind)
        self.assertGreater(len(symbols), 0)
        refs = b.edges[b.offset[symbols]]
        self.assertTrue((refs[:, 1] == len(spec['roles'])).all())
        self.assertEqual(np.count_nonzero(b.edges[:, 1] == len(spec['roles'])), len(symbols))
        self.assertEqual(np.count_nonzero(b.types[b.wire] == kind), int((b.lens-self.loader.lengths(key)).sum()))
        self.assertEqual(b.roles, spec['roles'])
        self.assertTrue((b.lens <= self.loader.menu['positions']).all())

    def test_native_packs_keep_original_buckets(self):
        for lane in ('whole','pieces'):
            key = 'mass38/paths100-'+lane+'-0'
            with np.load(runs/key/'input4.npz', allow_pickle=False) as control:
                np.testing.assert_array_equal(control['lens'], self.loader.lengths(key.replace('paths100','relation107')))

    def test_calibration_mask_delta_is_scoped(self):
        _, info, _ = self.migration()
        info['simulation'] = {'relationMenu':menu_digest, 'relationOverlay':overlay_digest}
        old = self.loader.header['baseline']
        menu = score_menu(info, old)
        self.assertEqual(menu, self.loader.menu)
        with self.assertRaises(AssertionError):
            score_menu({**info, 'simulation':dict(info['simulation'], relationOverlay='other')}, old)
        for i, op in enumerate(old['ops']):
            for j, base in enumerate(old['domain'][i]):
                target = list(base)
                allow = op == 'tool.draw-arrow' and j < 2
                if allow:
                    target[self.loader.classes.index('vm.value')] = True
                self.assertEqual(menu['domain'][i][j], [*target, allow])
                self.assertEqual(menu['currentSlots'][i][j], allow)


if __name__ == '__main__':
    unittest.main()
