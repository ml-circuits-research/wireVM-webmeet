"""Synthetic local controls for the common counters. No training or test data."""
import unittest

from prefix import FIND, ADD, ARROW, table, observe
from runtime import terminal, trace


def event(op, status, nodes=(), **args):
    return dict(op=op, grade=op, args=args, status=status,
                nodes=nodes, rejected=status in ('failed','skipped'))


class TestPrefixes(unittest.TestCase):
    def test_missing_then_published(self):
        t = table()
        observe(t, [event(FIND,'missing',query=11), event(ADD,'changed',[18],name=11),
                    event(ARROW,'changed',**{'from':18,'to':3})], 'STOP')
        self.assertEqual(t['unresolved']['samePointerPublished'],1)
        self.assertEqual(t['unresolved']['anyLaterArrowPublication'],1)
        self.assertEqual(t['nextAfterLookup.missing'][ADD],1)
        self.assertEqual(t['arrowPublishedEndpoints']['1'],1)

    def test_parts_are_disjoint_and_distinct_from_receipt_retries(self):
        t = table()
        observe(t,[event(FIND,'ambiguous',query=12)],'STOP')
        observe(t,[event(ADD,'changed',[20],name=12),
                   event(ARROW,'failed',**{'from':20,'to':20}),
                   event(ARROW,'skipped',**{'from':20,'to':20})],'interrupted')
        self.assertEqual(t['unresolved']['samePointerCreateAttempt'],0)
        self.assertEqual(t['base']['partsWithBoth'],0)
        self.assertEqual(t['endAfterRejection']['interrupted'],1)
        self.assertEqual(t['endAfterRejection']['STOP'],0)

    def test_missing_role_does_not_count_as_stop_or_as_complete_call(self):
        t = table()
        s = dict(calls=[], receipts=[dict(type=ARROW,status='incomplete')], observations=[],
                 decisions=1, interrupted='incomplete')
        trace(t,s,set())
        self.assertEqual(t['base']['calls'],0)
        self.assertEqual(t['ends']['incomplete'],1)
        self.assertEqual(t['incomplete'][ARROW],1)
        self.assertEqual(terminal(dict(calls=[],decisions=1,error='unrecorded')), 'failed')
        self.assertEqual(terminal(dict(calls=[],decisions=1)), 'STOP')

    def test_arrow_with_only_one_node_is_counted_once_before_retry(self):
        t = table()
        calls = [dict(type=ARROW,args={'from':'a','to':'a'})]*2
        statuses = ('failed','skipped')
        receipt = [dict(position=i+1,type=ARROW,status=s,rows=[str(i)]) for i,s in enumerate(statuses)]
        obs = [dict(type='host.rejection',id=str(i),slots=[['status','atom',s]]) for i,s in enumerate(statuses)]
        s = dict(calls=calls,receipts=receipt,observations=obs,decisions=2,interrupted='retry')
        board,rows = trace(t,s,{'a'})
        self.assertEqual(board,{'a'})
        self.assertEqual(len(rows),2)
        self.assertEqual(t['arrowLiveNodeCount.1'],{'attempt.same':1,'repeat.same':1})
        self.assertEqual(t['repeatedRejection'][ARROW],1)
        self.assertEqual(t['base']['partsWithRejection'],1)


if __name__=='__main__':
    unittest.main()
