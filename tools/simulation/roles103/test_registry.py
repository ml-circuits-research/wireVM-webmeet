"""No model calls. Verify authorization, reachability and mapping on CPU."""
from copy import deepcopy
import unittest

import numpy as np

if __package__:
    from .registry import counts, lineage, read, runs, validate
    from .expand import binding, inherit, registry, verify_export
    from .selection import choose, javascript
else:
    from registry import counts, lineage, read, runs, validate
    from expand import binding, inherit, registry, verify_export
    from selection import choose, javascript


class CausalReachability(unittest.TestCase):
    def examples(self):
        # One constant. Symbol IDs 2 and 3 precede graded labels. ID 4 is
        # reachable only after the last graded decision, ID 5 has no mass
        # and ID 6 is merely a spare dictionary entry.
        return dict(dev=np.array([False,False]), lens=np.array([5,2]),
                    wire=np.array([2,0,3,0,4,5,0]),
                    gold=np.array([[0,1,1,-1], [0,3,1,1], [1,1,0,-1]]),
                    mask=np.array([1,0,1]),
                    offset=np.array([0,0,1,2,3,4,5,6]),
                    edges=np.array([[0,11],[0,12],[0,13],[0,14],[0,15],[0,16]]))

    def test_dormant_codes_do_not_extend_the_table(self):
        a = self.examples()
        live, first, empty, stats = counts(a,1,np.array([1.,0.]),[12])
        self.assertEqual(first,{11:1,12:1})
        self.assertEqual(live,{11:1,12:1,13:1})
        self.assertEqual(set(empty)-set(live),{14,15,16})
        self.assertEqual(stats,dict(supervisedRows=1, graded=2, affected=1, first=1))
        a['gold'][1,3] = -1
        later = counts(a,1,np.array([1.,0.]),[11,12])
        self.assertEqual(later[0], first)
        self.assertEqual(later[3]['affected'], 0)
        a['dev'][1] = True
        with self.assertRaises(AssertionError):
            counts(a,1,np.ones(2),[11,12])


class Pairs96(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.file = runs/'roles103/pairs96.json'
        cls.specs = read(lineage/'pairs96/schedule.json')
        cls.hash = '9e29566b8705cd2afbe1b78eea651a69aaa826dda8bde57f8a7d116d54e1dd69'
        cls.doc = registry(cls.file,cls.hash,cls.specs,rehash=False)

    def test_parent_and_append_only_order(self):
        doc = self.doc
        self.assertEqual(len(doc['before']),382)
        self.assertEqual(len(doc['added']),117)
        self.assertEqual(doc['parametersAdded'],44928)
        self.assertEqual(doc['stats']['first'],186036)
        self.assertEqual(doc['stats']['affected'],186492)
        bad = deepcopy(doc)
        bad['roles'].reverse()
        with self.assertRaises(AssertionError):
            validate(bad)
        bad = deepcopy(self.specs)
        bad['sources'].pop(next(iter(bad['sources'])))
        with self.assertRaises(AssertionError):
            registry(self.file,self.hash,bad,rehash=False)

    def test_shared_forward_and_reverse_are_copied_separately(self):
        doc = self.doc
        width = doc['width']
        previous = len(doc['before'])*2+2
        source = np.arange(width*previous, dtype=np.float32).reshape(previous,width)
        state = {'messages.weight':source,'other':object()}
        info = dict(mode=doc['mode'],dataset=doc['dataset'],roles=doc['before'])
        expanded, after = inherit(doc,info,state,doc['parent'])
        data = after['messages.weight']
        self.assertIs(state['other'],after['other'])
        self.assertFalse(np.shares_memory(data,source))
        np.testing.assert_array_equal(data[:previous], source)
        np.testing.assert_array_equal(data[previous:], np.tile(source[:2], (len(doc['added']),1)))
        data[previous,0] += 1
        self.assertEqual(data[previous+2,0],source[0,0])
        sim = dict(graphRoles=binding(doc),source=doc['parent'])
        archived = {**expanded,'simulation':{'joint':sim},
                    'tensors':{'messages.weight':{'shape':list(data.shape)}}}
        verify_export(doc,archived)
        with self.assertRaises(AssertionError):
            verify_export(doc,{**archived,'roles':doc['before']})
        with self.assertRaises(AssertionError):
            inherit(doc,info,state,'wrong parent')

    def test_exact_control_prefix_from_the_first_epoch(self):
        batch, first, _, _, _ = choose(self.doc)
        self.assertEqual(batch['index'],4)
        self.assertEqual(len(batch['rows']),24)
        self.assertEqual(sum(batch['operations'].values()),70)
        self.assertEqual(batch['pack'],'mass38/contrasts96-4')
        self.assertEqual(batch['first']['row'],733)
        proof = javascript(self.file,self.doc,first)
        self.assertEqual(proof['prefix']['links'],107)
        self.assertEqual(proof['all']['links'],500)


if __name__ == '__main__':
    unittest.main()
