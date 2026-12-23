"""Synthetic training tests. No saved model or benchmark messages are read."""
import math
import unittest
import numpy as np
import torch
from edges143 import labels,loss
from edges143.inputs import feed
from edges143.layers import Directions
from edges143.prepare import occurrence


def fixture():
    # The same visible name appears twice. Both mentions precede distinct
    # events. The public alias is available at the second decision only.
    o=np.zeros(3,dtype=occurrence)
    o['index']=[1,0,1]
    o['a']=[0,2,7]
    o['b']=[1,4,8]
    h=np.zeros((4,16),dtype=np.uint16)
    h[2,1]=1
    return dict(step_ptr=np.array([0,2,3]),occ_ptr=np.array([0,3,3]),occ=o,
        addr_ptr=np.array([0,2,2]),addr=np.array([2,9],dtype=np.uint32),
        dynamic_ptr=np.array([0,2,4,4]),dynamic=h,
        edge_ptr=np.array([0,0,1,1]),edge=np.array([[1,0]],dtype=np.uint32),
        alias_ptr=np.array([0,0,1,1]),alias=np.array([[14,0]],dtype=np.uint32))


def supervision():
    return dict(steps=np.array([0,2,3]),pairs=np.array([[9,2]],dtype=np.int32),
        drawn=np.array([0]),offsets=np.array([0,1,1,1]),active=np.array([1,1,1]),
        opmask=np.array([1,1,1]),safe_negative=np.array([1,1,0]),
        other=np.array([0,0,0]),unknown=np.array([0,0,0]))


class TestDirectedTargets(unittest.TestCase):
    def test_null_has_finite_gradient_on_large_negative(self):
        s=torch.tensor([-1000.,-1100.],requires_grad=True)
        x=(torch.empty(0,dtype=torch.long),torch.empty(0,dtype=torch.long),
           torch.tensor([0.,0.]),torch.tensor([True,False]),torch.ones(2))
        costs=loss.costs(s,torch.tensor([0,0]),x)
        self.assertTrue(torch.equal(costs,torch.zeros(2)))
        costs.sum().backward()
        self.assertTrue(torch.isfinite(s.grad).all())

    def test_known_empty_prefix_can_suppress_a_hallucinated_edge(self):
        r=torch.tensor([99.,100.],requires_grad=True)
        x=(torch.empty(0,dtype=torch.long),torch.empty(0,dtype=torch.long),
           torch.zeros(1),torch.ones(1,dtype=torch.bool),torch.ones(1))
        z=loss.costs(r,torch.zeros(2,dtype=torch.long),x)
        self.assertAlmostEqual(float(z.detach()[0]),100+math.log1p(math.exp(-1)),places=5)
        z.sum().backward()
        self.assertTrue((r.grad>0).all())

    def test_incomplete_row_cannot_penalize_unspecified_pairs(self):
        r=torch.tensor([9.,1.,7.,-3.,2.],requires_grad=True)
        t=(torch.tensor([0,0]),torch.tensor([1,3]),torch.tensor([2.,0.]),
           torch.tensor([False,False]),torch.ones(2))
        z=loss.objective((r,torch.tensor([0,0,0,0,1])),t,torch.ones(2))
        z.backward()
        self.assertTrue(torch.equal(r.grad[[0,2,4]],torch.zeros(3)))
        self.assertTrue((r.grad[[1,3]]<0).all())

    def test_episode_balance_and_duplicates(self):
        a=fixture()
        lab=labels.convert(a,supervision())
        ix,rows,which=np.array([0,0,1]),np.array([0,0,1,1,2]),np.array([0,1,0,1,2])
        owner,cells,num,safe,weights=loss.targets(lab,which,ix,rows,a,'cpu')
        self.assertEqual(owner.tolist(),[0,2])
        # The repeated row starts after two 2x2 grids, including the STOP that the first expectation missed.
        self.assertEqual(cells.tolist(),[2,10])
        self.assertEqual(num.tolist(),[1,0,1,0,0])
        self.assertEqual(safe.tolist(),[True,True,True,True,False])
        torch.testing.assert_close(weights,torch.tensor([.75,.25,.75,.25,0])/3)

    def test_directed_label_is_not_an_occurrence(self):
        lab=supervision()
        lab['pairs'][0,1]=5
        with self.assertRaises(AssertionError):labels.convert(fixture(),lab)

    def test_operation_mask_cannot_be_resurrected(self):
        a=fixture()
        spec=supervision()
        spec['safe_negative'][0]=spec['opmask'][0]=0
        t=labels.convert(a,spec)
        y=loss.targets(t,np.array([0,1]),np.array([0]),np.array([0,0]),a,'cpu')
        self.assertEqual(float(y[-1][0]),0)


class TestPolicy(unittest.TestCase):
    def test_none_visible(self):
        x=feed(fixture(),np.array([1]),np.array([0]),np.array([2]),24,'cpu')
        p=Directions(8,3)
        ops,mem=p.incorporate(x)
        arg=p.keys(torch.ones(1,2,8),torch.tensor([[2]]),mem)
        self.assertTrue(torch.equal(ops,torch.zeros_like(ops)))
        self.assertTrue(torch.equal(arg,torch.zeros_like(arg)))
        (ops.sum()+arg.sum()).backward()

    def test_no_future_membership_or_leakage(self):
        a=fixture()
        together=feed(a,np.array([0]),np.array([0,0]),np.array([0,1]),24,'cpu')
        first=feed(a,np.array([0]),np.array([0]),np.array([0]),24,'cpu')
        self.assertEqual(first['seen'].numel(),0)
        self.assertEqual(first['physical'].tolist(),[2,9])
        self.assertEqual(together['seen'].tolist(),[6])
        self.assertEqual(together['bucket'].numel(),9)
        torch.manual_seed(731)
        p=Directions(8,3)
        for h in (p.query,p.previous,p.operation):
            torch.nn.init.normal_(h.weight)
        op,mem=p.incorporate(together)
        prev=torch.full((2,1),2)
        arg=p.keys(torch.ones(2,2,8),prev,mem)
        one,single=p.incorporate(first)
        single_arg=p.keys(torch.ones(1,2,8),prev[:1],single)
        torch.testing.assert_close(arg[0],single_arg[0])
        torch.testing.assert_close(op[0],one[0])
        self.assertTrue((arg[0,:,14]==0).all())
        self.assertTrue((arg[1,:,14]!=0).all())
        self.assertTrue((arg[:,:,:2]==0).all())

    def test_previous_does_not_affect_its_own_slot(self):
        x=feed(fixture(),np.array([0]),np.array([0]),np.array([0]),24,'cpu')
        p=Directions(8,3)
        with torch.no_grad():p.previous.weight.fill_(.1)
        _,mem=p.incorporate(x)
        q=torch.ones(1,2,8)
        l=p.keys(q,torch.tensor([[2]]),mem)
        r=p.keys(q,torch.tensor([[9]]),mem)
        self.assertTrue(torch.equal(l[:,0],r[:,0]))
        self.assertFalse(torch.equal(l[:,1],r[:,1]))


if __name__=='__main__':
    unittest.main()
