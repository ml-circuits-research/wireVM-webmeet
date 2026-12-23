"""Small synthetic loss checks with no reader, case labels, or learned policy."""
import unittest
import torch
from suffix import targets, Suffix


class RemainingProgramTest(unittest.TestCase):
    def test_group_boundaries_and_repeats(self):
        rows = torch.tensor([0,0,0,0,1,1,2])
        actions = torch.tensor([1,1,2,0,2,0,0])
        x = targets(rows, actions, torch.ones(7), (7,3))
        expected = torch.tensor([[.25,.5,.25],[1/3]*3,[.5,0,.5],[1,0,0],
                                 [.5,0,.5],[1,0,0],[1,0,0]])
        torch.testing.assert_close(x,expected)

    def test_masked_future_label_is_invisible(self):
        rows = torch.tensor([0,0,0,0,1])
        mask = torch.tensor([1.,0.,1.,1.,0.])
        values = [targets(rows, torch.tensor([3,i,3,0,i]),mask,(5,4)) for i in range(4)]
        for x in values:
            torch.testing.assert_close(x,values[0])
            torch.testing.assert_close(x[0],torch.tensor([1/3,0,0,2/3]))
            self.assertEqual(x[-1].sum(),0.)

    def test_training_projection_never_reads_future_states(self):
        op = torch.nn.Linear(5,4)
        head = Suffix(op)
        x = torch.randn(4,5,requires_grad=True)
        rows = torch.tensor([0,0,0,1])
        labels = torch.tensor([2,1,0,0])
        mask = torch.tensor([1.,0.,1.,1.])
        loss = head(x,rows,labels,mask)
        self.assertEqual(loss[1],0.)
        loss.mean().backward()
        self.assertEqual(x.grad.abs().sum(),0.)
        self.assertIsNone(op.weight.grad)
        self.assertGreater(head.weight.grad.abs().sum(),0.)
        with torch.no_grad():
            head.weight.sub_(head.weight.grad)
        x.grad.zero_()
        head(x,rows,labels,mask)[0].backward()
        self.assertGreater(x.grad[0].abs().sum(),0.)
        self.assertEqual(x.grad[1:].abs().sum(),0.)

if __name__ == '__main__':
    unittest.main()
