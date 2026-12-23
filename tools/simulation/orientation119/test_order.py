"""Synthetic fixtures for query binding, prefix identity and ambiguity reporting."""
import unittest

import numpy as np

from audit import collisions, hash_prefix, order, orientation


class Orientation(unittest.TestCase):
    def test_roles_follow_actual_object_links(self):
        for ids, expected in [([3,4],'from'),([4,3],'to'),([4,5],'mismatch'),([4,None],'unresolved'),
                              ([4],'one'),([3,4,5],'many'),([],'none')]:
            self.assertEqual(orientation(ids,[3,4]),expected)
        self.assertEqual(orientation([4,4],[4,4]),'self')

    def test_unstable_mentions_stay_separate(self):
        self.assertEqual(order([[[1,2]],[[4,6]]]),'from')
        self.assertEqual(order([[[4,6]],[[1,2]]]),'to')
        self.assertEqual(order([[[4,6]],[[1,4]]]),'overlap')
        self.assertEqual(order([[[4,6],[7,9]],[[1,4]]]),'repeated')
        self.assertEqual(order([[],[[1,4]]]),'unavailable')

    def test_distinguishes_role_conventions_from_contradictory_examples(self):
        row=dict(source='one',id='a',row=3,step=2,weight=1,prefix='p',order='from',
                 ends=[5,6],findQueries=[9,8],fromToQueries=[9,8])
        inverse=dict(row,id='b',order='to',findQueries=[8,9])
        self.assertEqual(collisions([row,inverse])['counts']['sameDirectionAndOperands'],1)
        self.assertEqual(collisions([row,dict(inverse,ends=[6,5])])['counts']['sameDirectionAndOperands'],0)
        self.assertEqual(collisions([row,dict(inverse,prefix='q')])['details'],[])
        self.assertEqual(collisions([row,dict(inverse,weight=0)])['details'],[])

    def test_prefix_matches_content_across_dictionaries(self):
        a=dict(sizes=np.array([1,1]),offset=np.array([0,0,1]),types=np.array([0,1]),
               atoms=np.array([[1,2,3],[4,5,6]]),edges=np.array([[0,13]]))
        b=dict(a,types=a['types'][::-1],atoms=a['atoms'][::-1],offset=np.array([0,1,1]))
        left=np.array([0,1])
        right=left[::-1]
        self.assertEqual(hash_prefix(a)(left),hash_prefix(b)(right))
        self.assertNotEqual(hash_prefix(a)(left),hash_prefix(b)(left))
        c=dict(b,edges=np.array([[0,14]]))
        self.assertNotEqual(hash_prefix(a)(left),hash_prefix(c)(right))


if __name__=='__main__':
    unittest.main()
