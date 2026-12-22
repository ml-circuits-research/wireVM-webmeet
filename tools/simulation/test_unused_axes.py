"""Offline tests of partial supervision, run with pworker."""
import unittest
import numpy as np
import torch
from fit import operation_loss
from unused_axes import prefixes, select, log_unused, remaining


class Unused(unittest.TestCase):
    def test_prefix_resets_and_ignores_later_calls(self):
        menu = dict(slots=[[], ["axis"], ["axis"]], constants=10)
        rows = np.array([[0, 1, 1, 3], [0, 2, 2, 4], [0, 3, 0, -1], [1, 1, 0, -1]])
        before = prefixes(menu, rows, [1, 2], [True, True, False, False])
        self.assertEqual(before, {2: (3, 4)})
        self.assertEqual(select(before, [0, 2, 3]), [(1, (3, 4))])
        self.assertIsNone(select(before, [0, 3]))

    def test_joint_probability_and_gradient(self):
        # Three equally likely operations. 1/3 for the verified action plus
        # 1/3 times 1/2 and 1/3 times 1/4 for the two unobserved alternatives.
        x = torch.tensor([[[1., 1., 100.], [3., 1., 100.]]]).log().requires_grad_()
        legal = torch.tensor([[[True, True, False]]]).expand_as(x)
        seen = torch.tensor([[True, False, False]])
        mass = log_unused(x, legal, seen)
        ops = torch.zeros(2, 3, requires_grad=True)
        loss = operation_loss(ops, torch.tensor([0, 0]), torch.tensor([0, 1]), torch.tensor([1, 2]),
                              (torch.tensor([0]), mass))
        torch.testing.assert_close(loss.exp().reciprocal(), torch.tensor([7/12, 1/3]))
        loss.sum().backward()
        self.assertTrue((x.grad[..., 0] > 0).all())
        self.assertTrue((x.grad[..., 1] < 0).all())
        self.assertTrue((x.grad[..., 2] == 0).all())

    def test_live_queries_and_domains(self):
        from types import SimpleNamespace
        model = SimpleNamespace(arity=2, role=torch.nn.Embedding(6, 4), query=torch.nn.Linear(8, 4),
                                domain=torch.ones(3, 2, 2, dtype=torch.bool))
        model.domain[:, :, 0] = False
        state = torch.randn(3, 4)
        keys = torch.randn(3, 5, 4)
        available = torch.tensor([[True, True, True, True, False]]*3)
        types = torch.tensor([[1, 0, 1, 1, 1]]*3)
        ops = torch.tensor([1, 2])
        rows, mass = remaining(model, ops, [(2, (0, 2))], state, keys, available, types)
        self.assertEqual(rows.tolist(), [2])
        for i, op in enumerate(ops):
            q = model.query(torch.cat([state[2], model.role(op*2)]))
            scores = (keys[2, [0, 2, 3]] @ q)/2
            torch.testing.assert_close(mass[0, i], scores.log_softmax(0)[2])


if __name__ == "__main__":
    unittest.main()
