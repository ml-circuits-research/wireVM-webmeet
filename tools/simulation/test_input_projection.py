"""Check zero parity and the scope of a single current-value gradient via pworker."""
import unittest
import torch
import fit  # shared model path
from toolVSS.training.policy import ToolVSS
from common.training.policy import WIDTH


class Projection(unittest.TestCase):
    def test_values_and_pointer(self):
        menu = dict(slots=[[], ["p"]], constants=2, dim=16, bins=31,
                    domain=[[[False,False]],[[False,True]]])
        for path in ("values", "pointer"):
            torch.manual_seed(731)
            model = ToolVSS(menu, [])
            empty = torch.empty(3, 0, dtype=torch.long)
            arguments = (torch.randn(6, WIDTH), (torch.tensor([[3,4,5],[3,4,5]]), empty),
                         torch.ones(2,5,dtype=torch.long), torch.tensor([0,1]),
                         torch.tensor([2,2]), torch.tensor([1,1]))
            op, scores = model(*arguments)
            model.enable_input_projection(31, path)
            values = torch.tensor([[2,2],[0,0]])
            ops, pointers = model(*arguments,current_values=values)
            torch.testing.assert_close(ops, op)
            torch.testing.assert_close(pointers, scores)
            (ops.sum()+pointers.sum()).backward()
            assert model.current.weight.grad.any(1).nonzero().flatten().tolist()==[2]
            with torch.no_grad():
                model.current.weight[2].normal_()
            changed, after = model(*arguments,current_values=values)
            self.assertEqual(torch.equal(changed[0], op[0]),path=="pointer")
            self.assertFalse(torch.equal(after[0], scores[0]))
            torch.testing.assert_close(changed[1], op[1])
            torch.testing.assert_close(after[1], scores[1])


if __name__ == "__main__":
    unittest.main()
