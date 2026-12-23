"""CPU-only integration checks with synthetic arrays, no model loading."""
import unittest
from types import SimpleNamespace

import numpy as np

if __package__:
    from .adapter import Training, contract, menu_digest, role, score_menu
    from .controls import parent_manifest
else:
    from adapter import Training, contract, menu_digest, role, score_menu
    from controls import parent_manifest


def fake_batch(menu, data, device, batch_size):
    """Only the CPU dictionary indexing used by Batches.__init__."""
    assert device == 'cpu' and batch_size == 12
    assert menu['dataset'] == contract
    assert 'atoms' not in data and 'memory' not in data
    codes, index = np.unique(data['edges'][:, 1], return_inverse=True)
    return SimpleNamespace(roles=codes.tolist(),
                           edges=np.stack([data['edges'][:, 0], index+1], axis=-1).astype('i4'),
                           lens=data['lens'], wire=data['wire'], types=data['types'], offset=data['offset'])


class Adapter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.q = Training()
        cls.spec = parent_manifest(cls.q)
        cls.source = cls.q.parents['wireVSS']

    def migrate(self):
        state = {}
        for k in ('messages.weight', 'op.weight', 'role.weight'):
            shape = self.spec['tensors'][k]['shape']
            state[k] = np.arange(np.prod(shape), dtype=np.float32).reshape(shape)
        info, migrated = self.q.parent(self.spec, state, self.source)
        return info, state, migrated

    def test_frozen_parent_and_shape(self):
        info, state, migrated = self.migrate()
        self.assertEqual(info['dataset'], contract)
        self.assertNotIn('tensors', info)
        self.assertEqual(info['roles'], [*self.spec['roles'], role])
        self.assertEqual(info['roles'].index(role)+1, 383)
        self.assertIs(migrated['op.weight'], state['op.weight'])
        self.assertIs(migrated['role.weight'], state['role.weight'])
        messages = migrated['messages.weight']
        self.assertEqual(messages.shape, (768, 192))
        np.testing.assert_array_equal(messages[:-2], state['messages.weight'])
        self.assertFalse(messages[-2:].any())
        self.assertFalse(np.shares_memory(messages, state['messages.weight']))
        with self.assertRaises(AssertionError):
            self.q.parent(info, migrated, self.source)
        with self.assertRaises(AssertionError):
            self.q.parent(self.spec, state, 'other')

    def test_actual_pack_reaches_the_new_role_only_through_current_options(self):
        name = 'mass38/contrasts96-1'
        info, _, _ = self.migrate()
        b, meta, _ = self.q.data(name, info, fake_batch, 'cpu')
        self.q.check_new(meta)
        self.assertEqual(b.roles, info['roles'])
        self.assertEqual(meta['quantity']['overlay'], self.q.overlay.hash)
        original = self.q.lengths(name)
        start = np.cumsum(b.lens)-b.lens
        added = np.zeros_like(original)
        for row in self.q.overlay.records(name):
            i = row['row']
            added[i] = len(row['choices'])
            for j, choice in enumerate(row['choices']):
                symbol = b.wire[start[i]+row['first']+j]
                self.assertEqual(self.q.classes[b.types[symbol]], 'vm.num')
                self.assertEqual(b.edges[b.offset[symbol]:b.offset[symbol+1]].tolist(),
                                 [[choice['address'], len(b.roles)]])
        np.testing.assert_array_equal(b.lens, original+added)
        self.assertEqual(added.sum(), int((b.types[b.wire] == self.q.classes.index('vm.num')).sum()))

    def test_frozen_score_compatibility_is_explicit(self):
        info, _, _ = self.migrate()
        old = self.q.header['baseline']
        info = {**info, 'simulation': {'quantityMenu': menu_digest}}
        current = score_menu(info, old)
        self.assertEqual(current, self.q.menu)
        with self.assertRaises(AssertionError):
            score_menu(info, {**old, 'dataset': 'changed'})
        for i, op in enumerate(old['ops']):
            for j, bits in enumerate(old['domain'][i]):
                extra = current['domain'][i][j]
                self.assertEqual(extra[:-1], bits)
                self.assertEqual(extra[-1], op=='tool.draw-node' and j==0)


if __name__ == '__main__':
    unittest.main()
