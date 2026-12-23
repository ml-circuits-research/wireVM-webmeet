"""Small numerical fixtures for ties, address reuse and execution prefix checks."""
from collections import Counter, defaultdict
from itertools import product
import unittest

from measure import (INPUT, EVENT, EVIDENCE, LABEL, NAME, NODE, TEXT, TURN,
                     current, field, kind, nominal, node, pair_counts, selected_features, session)


def fixture():
    # Two addresses share the same first syntax member. An unrelated address
    # is linked to two members, including that one, via an evidence node.
    c=1
    rows=[(TURN,INPUT,((1,0),(2,1)),(),None),
          (nominal,INPUT,(),(),None),(nominal,INPUT,(),(),None),
          (EVIDENCE,INPUT,((0,0),(1,2),(2,3)),(),None),
          (LABEL,INPUT,((1,1),),(),(TEXT,10)),
          (LABEL,INPUT,((1,1),),(),(TEXT,20)),
          (LABEL,INPUT,((3,1),),(),(TEXT,30))]
    coords=dict(length=4,spans=[[c+4,[[1,2]]],[c+5,[[0,1],[3,4]]],[c+6,[[0,2]]]])
    return c,rows,coords


class Measurements(unittest.TestCase):
    def test_orientation_matches_exhaustive_unordered_pairs(self):
        left={i:x for i,x in enumerate((4,2,1,2,1,4,4))}
        right={i:x for i,x in enumerate((0,1,4,0,2,3))}
        brute=Counter()
        for i,j in product(right,repeat=2):
            if i>=j:
                continue
            a,b=left[i]-left[j],right[i]-right[j]
            brute['baseTied' if not a else 'tied' if not b else 'agree' if a*b>0 else 'reverse']+=1
        self.assertEqual(brute,pair_counts(left,right))

    def test_shared_support_and_history_are_distinct(self):
        c,rows,coords=fixture()
        counts=defaultdict(Counter)
        f=current(rows,coords,c,counts)
        self.assertEqual(f['support'],{4:(0,),5:(0,),6:(0,1)})
        self.assertEqual(f['unique']['firstStart'],{4})
        self.assertEqual(f['unique']['firstSpan'],{4,5,6})
        self.assertEqual(f['unique']['support'],{6})
        self.assertEqual(counts['valuesPerSource'],Counter({'3':1,'1':1}))
        tags=selected_features(f,6,[5],[5],{20},True)
        self.assertTrue(tags['otherAddressIntersectsPriorName'])
        self.assertFalse(tags['priorNameByValue'])
        self.assertFalse(tags['priorUseByAddress'])
        self.assertTrue(tags['containsShorter'])
        tags=selected_features(f,5,[5],[5],{20},True)
        self.assertTrue(tags['priorNameByValue'])
        self.assertTrue(tags['priorUseByAddress'])
        self.assertTrue(tags['publishedNodeLabel'])
        self.assertTrue(tags['multipleMentions'])

    def test_observed_history_is_not_a_teacher_label(self):
        c,rows,coords=fixture()
        menu=dict(ops=[None,node],slots=[[],['name']],domain=[[],[[True]]])
        target=[]
        # The label at step one is intentionally different from the actual
        # typed call. Step two can observe only the real earlier event.
        for j,(address,label) in enumerate([(5,20),(5,20)]):
            expected=4 if j==0 else 5
            target.append([0,len(rows),1,c+expected])
            rows.extend([None,(kind(node),EVENT,((address,field(node,'name','ref')),),(),None),
                         (NODE,EVENT,(),(),(NAME,label))])
        target.append([0,len(rows),0,-1])
        rows.append(None)
        tables=defaultdict(Counter)
        session(rows,coords,c,[0]*(len(rows)+c),menu,target,[True]*3,tables)
        self.assertEqual(tables['events']['matchingRoleAddress'],1)
        self.assertEqual(tables['events']['titleReappearsInNode'],1)
        self.assertFalse(tables['title1']['priorUseByAddress'])
        self.assertTrue(tables['title2']['priorUseByAddress'])
        self.assertTrue(tables['title2']['publishedNodeLabel'])
        self.assertEqual(tables['creationOrder']['firstStart/reverse'],1)

    def test_unavailable_has_no_positional_winner(self):
        c,rows,_=fixture()
        counts=defaultdict(Counter)
        f=current(rows,dict(length=0,spans=[]),c,counts)
        tags=selected_features(f,5,[],[],set(),False)
        self.assertTrue(tags['noOrder'])
        self.assertFalse(tags['aligned'])
        self.assertEqual(counts['distinctions']['firstSpan/available'],0)
        self.assertEqual(counts['order_packed']['agree'],0)


if __name__=='__main__':
    unittest.main()
