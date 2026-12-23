"""Tiny artificial address domains. No training data, model weights or SOP read."""
from pathlib import Path
import sys
import unittest

import numpy as np
import torch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from consistency114.adapter import Paired, aligned_probabilities
from consistency114.transport import slot_rows, GOLD, COMPLETE


class Batch:
    device = 'cpu'
    actions = np.array([2,2])
    before = np.array([0,2])
    gold = np.array([[0,6,1,1],[0,8,0,-1],[1,7,2,0],[1,9,0,-1]])

    def batch(self, ids):
        data = self.gold[(self.before[ids,None] + np.arange(2)).ravel()].copy()
        data[:,0] = np.repeat(np.arange(len(ids)),2)
        return (torch.as_tensor(data),)


def paired():
    indices = dict(teacher=np.array([0,-1,1]), actions=np.array([2,3,2]),
                   negative=np.array([False,False,True]), starts=np.array([0,3,3,5,5]),
                   addresses=np.array([[0,1,3,GOLD|COMPLETE],[0,2,2,COMPLETE],[0,-1,0,COMPLETE],
                                       [0,0,2,GOLD],[0,1,-1,0]]))
    return Paired(Batch(),indices)


class TestAlignment(unittest.TestCase):
    def test_legal_mismatch(self):
        meta=dict(pairs=[[1,2]],gold=0,shared=[],bareOnly=[],fullOnly=[3],complete=True,reason=None)
        kinds = ({1:2},{2:2,3:2})
        self.assertEqual(slot_rows(0,meta,kinds,(1,2)),[(0,1,2,5),(0,-1,3,4)])
        with self.assertRaises(AssertionError):
            slot_rows(0,meta,({1:2},{2:3,3:2}),(1,2))
        with self.assertRaises(AssertionError):
            slot_rows(0,meta,kinds,(1,3))
        with self.assertRaises(AssertionError):
            slot_rows(0,meta,({1:2},{2:2}),(1,2))

    def test_unchanged_controls_and_local_offsets(self):
        reader = paired()
        self.assertIsNone(reader.select([1]))
        labels = torch.tensor([[0,10,2,2],[0,12,0,-1],[1,4,1,1],[1,6,1,0],[1,7,0,-1],
                               [2,11,1,3],[2,13,0,-1]])
        data = reader.select([2,1,0],labels)
        self.assertEqual(data['full'].tolist(), [0,1,5,6])
        self.assertEqual(data['sourceRows'].tolist(), [2,0])
        self.assertEqual(data['edits'].tolist(), [False,False,True,True])
        self.assertEqual(data['slots']['bareOnly'].tolist(), [[0,0,1]])
        self.assertEqual(data['slots']['fullOnly'].tolist(), [[2,0,0]])
        with self.assertRaises(AssertionError):
            reader.select([1,1])
        labels[5,3] = 2
        with self.assertRaises(AssertionError):
            reader.select([2,1,0],labels)

    def test_normalization_preserves_unmatched_mass_and_unrestricted_winner(self):
        selection = paired().select([0,1,2])
        logits = torch.full((4,1,4),-torch.inf)
        logits[0,0,1:3] = 0
        logits[2,0,0:2] = torch.tensor([0.,3.])
        probabilities = aligned_probabilities(selection, logits.requires_grad_())
        self.assertFalse(probabilities['weights'].requires_grad)
        self.assertEqual(probabilities['weights'].tolist(), [.5,.5,1.])
        self.assertEqual(probabilities['complete'].flatten().tolist(), [True,False,False,False])
        self.assertEqual(probabilities['correct'].flatten().tolist(), [True,False,False,False])
        expected = torch.tensor([1.,0.,1/(1+np.exp(3)),0.],dtype=torch.float32)
        self.assertTrue(torch.allclose(probabilities['retained'].flatten(),expected))


if __name__ == '__main__':
    unittest.main()
