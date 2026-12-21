"""Check partial labels without reading any candidate or development outcomes."""
import unittest
import torch
from mixed import supervision
from fit import operation_loss

class Supervision(unittest.TestCase):
    def test_boundary(self):
        calls=[dict(type='tool.profile-'+op) for op in ['close','observe','infer','ask']]
        self.assertEqual(supervision(calls),[True,True,True,False,True])
        self.assertEqual(supervision(calls,True),[True]*5)
        self.assertEqual(supervision(calls[:1]),[True,False])
        self.assertEqual(supervision(calls[:1]+calls[-1:]),[True,False,True])

    def test_marginal(self):
        p=torch.tensor([[.1,.2,.3,.4],[.1,.2,.3,.4]])
        x=p.log().requires_grad_()
        y=torch.tensor([0,0])
        mask=torch.tensor([0.,1.])
        actual=operation_loss(x,y,mask,torch.tensor([1,2]))
        torch.testing.assert_close(actual,-torch.tensor([.6,.1]).log())
        actual.sum().backward()
        torch.testing.assert_close(x.grad,p-torch.tensor([[1/6,2/6,3/6,0.],[1.,0.,0.,0.]]))
        torch.testing.assert_close(operation_loss(x,y,mask),-torch.tensor([1.,.1]).log())
        torch.testing.assert_close(operation_loss(x,y),-torch.tensor([.1,.1]).log())

if __name__=='__main__':unittest.main()
