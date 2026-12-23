"""Small synthetic wire checks. No reader, policy, jobs or registered packs."""
import sys
from pathlib import Path
import unittest

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from bindings141.test_bindings import A,B,C,Example,MENU
from bindings141.labels import ADD, CHANGED, EVENT, ID, NAME, TITLE, kind
from nodes146.audit import check_counts
from nodes146.labels import extract
from nodes146.index import build, verify
from nodes146.targets import convert, select


def fixture(x, *, order=None, mass=1, mask=None, fragment=False, mismatch=False):
    z = x.packed()
    gold = z['gold']
    mask = np.ones(len(gold),bool) if mask is None else np.asarray(mask,bool)
    z['mask'] = mask
    coords = x.reading() if order is None else order
    spans = coords['spans']
    addresses = [p for p, _ in spans]
    occ = [(i,a,b) for i,(_,ls) in enumerate(spans) for a,b in ls]
    feature = dict(addr_ptr=np.array([0,len(addresses)]),addr=np.asarray(addresses),
                   occ_ptr=np.array([0,len(occ)]),occ=np.asarray(occ,dtype=[('index','i'),('a','i'),('b','i')]),
                   step_ptr=np.array([0,len(gold)]),dynamic_ptr=np.arange(len(gold)+1)*len(addresses),
                   dynamic=np.zeros((len(addresses)*len(gold),5),dtype=np.uint16))
    if mismatch:
        feature['occ'][0]['b'] += 1
    records = list(extract(z,MENU,[coords],np.array([mass]),fragment))
    columns,stats = build(records,feature,lambda _:None)
    active = ((gold[:,3:]>=0).any(axis=1)|mask)&(mass>0)
    verify(columns,feature,gold,MENU['constants'],MENU['ops'].index(ADD),active,mask)
    check_counts(stats,columns,gold,MENU['ops'].index(ADD))
    return records[0],columns,stats


class TestNodes(unittest.TestCase):
    def test_repeated_occurrences_and_direction(self):
        x = Example(nodes=(),literals=(A,B,C))
        x.spans[0][1].append([6,7])
        first = x.create(x.values[1])
        second = x.create(x.values[0])
        x.arrow(second,first)
        r,a,s = fixture(x)
        self.assertEqual('empty',r['opening'])
        self.assertEqual([[2,'to']],r['nodes'][0]['laterEdges'])
        self.assertEqual([[2,'from']],r['nodes'][1]['laterEdges'])
        self.assertEqual([1,0,0],a['cells'].tolist())
        self.assertEqual([1,0,-1,-1],a['next_local'].tolist())
        self.assertEqual([0,2,3,3,3],a['offsets'].tolist())
        self.assertTrue(a['safe_negative'].all())
        self.assertEqual(9,s['prefixes']['safeNegatives'])
        self.assertEqual(1,s['geometry']['bothMentionOrders'])
        self.assertEqual(0,s['geometry']['allFirstStartsIncreasing'])
        self.assertEqual(1,s['geometry']['orderedDisjointPossible'])
        self.assertEqual(1,s['candidates']['extrasUnused'])

    def test_mixed_targets_keep_positive(self):
        x = Example(nodes=(),literals=(A,A,B))
        x.create(x.values[0])
        x.create(x.values[2])
        r,a,s = fixture(x)
        self.assertTrue(r['nodes'][0]['accepted'])
        self.assertIn('ambiguousAddresses',r['nodes'][0]['losses'])
        self.assertEqual([2,2],a['cells'].tolist())
        self.assertEqual([-1,2,-1],a['next_local'].tolist())
        self.assertEqual([1,0,0],a['unknown'].tolist())
        self.assertFalse(a['safe_negative'].any())
        self.assertEqual(1,s['prefixes']['mixed'])

    def test_inconsistent_view_is_not_an_accepted_creation(self):
        x = Example(nodes=())
        x.create(x.values[0])
        x.rows[-2].fields[TITLE] = C
        r,a,_ = fixture(x)
        self.assertFalse(r['nodes'][0]['accepted'])
        self.assertEqual('inconsistentPublishedTitle',r['nodes'][0]['failure'])
        self.assertFalse(a['safe_negative'].any())

    def test_changed_status_and_link_required(self):
        x = Example(nodes=())
        x.create(x.values[0])
        x.rows[-1].fields[CHANGED] = (kind('question'),0)
        r,a,_ = fixture(x)
        self.assertIn('noCommittedNode',r['nodes'][0]['losses'])
        self.assertFalse(a['safe_negative'].any())
        x = Example(nodes=())
        x.create(x.values[0])
        x.gold[0][3] = x.values[1]
        r,a,_ = fixture(x)
        self.assertEqual('unlinkedCall',r['nodes'][0]['failure'])
        self.assertEqual([],a['cells'].tolist())

    def test_live_conflict_and_other_publisher(self):
        x = Example(nodes=(A,))
        x.create(x.values[0])
        r,a,_ = fixture(x)
        self.assertIn('existingTitle',r['nodes'][0]['losses'])
        self.assertFalse(a['safe_negative'].any())
        x = Example()
        x.find(x.values[0],x.nodes[0])
        x.add('draw.node',EVENT,fields={ID:(766,1),NAME:C})
        _,a,_ = fixture(x)
        self.assertEqual([1,0],a['other'].tolist())
        self.assertFalse(a['safe_negative'].any())

    def test_masks_and_no_order(self):
        for kwargs in [dict(mass=0),dict(mask=[0,1]),dict(order=dict(length=0,spans=[]))]:
            x = Example(nodes=())
            x.create(x.values[1])
            r,a,_ = fixture(x,**kwargs)
            self.assertTrue(r['nodes'][0]['exact'])
            self.assertEqual([],a['cells'].tolist())
            self.assertFalse(a['safe_negative'].any())
        x = Example(nodes=())
        x.create(x.values[1])
        _,a,_ = fixture(x,fragment=True)
        self.assertTrue(a['complete'].all())
        self.assertFalse(a['safe_negative'].any())
        self.assertEqual([1],a['cells'].tolist())

    def test_verified_no_creation_and_unresolved_lookup(self):
        for guessed in (False,True):
            x = Example()
            x.find(x.values[0],x.nodes[0],guessed=guessed)
            _,a,s = fixture(x)
            self.assertEqual(0 if guessed else 2,s['prefixes']['safeEmpty'])
            self.assertEqual(0,len(a['cells']))

    def test_wrong_feature_alignment_stops(self):
        x = Example(nodes=())
        x.create(x.values[1])
        with self.assertRaises(AssertionError):
            fixture(x,mismatch=True)

    def test_sampled_labels_repeat_decisions_and_zero_width(self):
        x = Example(nodes=())
        x.create(x.values[1])
        x.create(x.values[0])
        _,a,_ = fixture(x)
        data = dict(step_ptr=np.array([0,3]),addr_ptr=np.array([0,2]),
                    dynamic_ptr=np.array([0,2,4,6]),addr=np.array(x.values))
        lab = convert(data,a,np.array(x.gold))
        selected = select(lab,[2,0,1,0])
        self.assertEqual([True,False,False,False],selected['null'].tolist())
        self.assertEqual([0,2,4,6],selected['start'].tolist())
        self.assertEqual([3,2,4,7,6],selected['cells'].tolist())
        self.assertEqual([1,1,2,3,3],selected['owner'].tolist())
        self.assertEqual([0,2,1,2],selected['num'].tolist())
        self.assertEqual([],select(lab,[])['num'].tolist())
        with self.assertRaises(AssertionError):
            convert(dict(data,addr=data['addr'][::-1]),a,np.array(x.gold))
        with self.assertRaises(AssertionError):
            select(lab,[-1])
        x = Example(nodes=())
        x.create(x.values[1])
        _,a,_ = fixture(x,order=dict(length=0,spans=[]))
        data = dict(step_ptr=np.array([0,2]),addr_ptr=np.array([0,0]),
                    dynamic_ptr=np.array([0,0,0]),addr=np.array([]))
        selection = select(convert(data,a,np.array(x.gold)),[0,1])
        self.assertFalse(selection['null'].any())
        self.assertFalse(selection['active'].any())

    def test_membership_uses_unique_supervised_positives(self):
        lab = dict(ptr=np.array([0,3,4,4]),cells=np.array([5,5,1,0]),
                   safe=np.array([False,False,False]),active=np.array([True,False,True]),
                   width=np.array([6,3,0]),next_local=np.array([5,0,-1]))
        selected = select(lab,[0,1,2])
        self.assertEqual([5,1],selected['cells'].tolist())
        self.assertEqual([2,0,0],selected['num'].tolist())
        self.assertFalse(selected['safe'].any())
        self.assertFalse(selected['null'].any())
        self.assertEqual([5,-1,-1],selected['next_local'].tolist())


if __name__=='__main__':
    unittest.main()
