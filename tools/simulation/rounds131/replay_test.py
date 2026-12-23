"""Structural checks for packing, with synthetic identifiers and no reader."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from rounds131.pack import Overlap, check_row, encoded, training_row


def identity(k):
    return dict(world=2,length=5,sha256=encoded(k))


def pair():
    p = dict(id='r',parent='f',family='f',fold='train',key='x',program='x',
             scene={'revision':0},focus='n',opening={'id':'a'},trail=[])
    past = dict(id='a-whole-0',after=p['scene'],afterFocus='n',exchange=encoded(0),targets=[[5,1],[7,0]])
    r = dict(id='r',parent='f',fold='train',program='x',steps=[],opening=p['opening'],
             openingInput=identity(0),say='1 ||| 2',verified={'first':True,'second':True})
    exchanges = [past['exchange']]
    for turn in (1,2):
        after = {'revision':turn}
        state = {'revision':turn-1}
        reading = dict(say=str(turn),syntax=str(turn),sourceOrder=[turn])
        calls = [dict(type='tool.draw-scale',args=dict(target='n',direction='p.grow'))]
        assigned = dict(calls=calls,intents=[dict(hints=[])],effect=encoded(after),focus='n')
        p['trail'].append(assigned)
        result = dict(reading,scene=state,focus='n',reply=str(turn),replySyntax=str(turn),
                      calls=calls,afterDigest=encoded(after),expectedStart=encoded(state),exchange=encoded(turn))
        r['steps'].append(dict(turn=turn,before=dict(scene=encoded(state),focus='n',exchanges=exchanges[:]),
             reading=reading,say=reading['say'],input=identity(turn),verified=True,after=after,afterFocus='n',
             targets=[[5,1,2,3],[7,0,-1,-1]],context=dict(world=2,history=turn,turns=['user','assistant']*turn,
             condition='input4'),result=result,calls=calls,queries=[],expectedStart=result['expectedStart'],
             receipts=[dict(type=calls[0]['type'],position=1,status='changed')]))
        exchanges.append(result['exchange'])
    return p,r,past


def pack(p,r,past):
    check_row(p,r,r['say'],past)
    prefix = [past]
    return [training_row(p,t,prefix,'A','B',0,0,'h') for t in r['steps'] if t.get('verified')]


class Packing(unittest.TestCase):
    def test_continuation(self):
        p,r,past = pair()
        first,second = pack(p,r,past)
        self.assertEqual([first['id'],second['id']],['r-followup-1','r-followup-2'])
        self.assertEqual(first['history'],[past])
        self.assertEqual(second['history'][0],past)
        self.assertEqual(second['history'][1]['replySyntax'],first['replySyntax'])
        self.assertEqual(second['history'][1]['after'],second['scene'])
        self.assertEqual((first['isFinal'],second['isFinal']),(False,True))

    def test_keep_first(self):
        p,r,past = pair()
        r['steps'][1]={k:v for k,v in r['steps'][1].items() if k in ('turn','before','say','input','reading')}
        r['steps'][1].update(phase='execution',error='Rejected')
        r.update(error='Rejected',phase='second-execution')
        r['verified']['second']=False
        self.assertEqual([t['turn'] for t in pack(p,r,past)],[1])

    def test_empty_assignment(self):
        p,r,past = pair()
        r.update(steps=[],phase='envelope',error='Missing')
        r.pop('say')
        r['verified']={'first':False,'second':False}
        check_row(p,r,None,past)

    def test_reject_stale_prefixes(self):
        p,r,past = pair()
        for alter in (lambda t:t['before'].update(focus='x'),
                      lambda t:t['before']['exchanges'].pop(),
                      lambda t:t['after'].update(revision=8),
                      lambda t:t['context'].update(turns=['user']),
                      lambda t:t['input'].update(length=7)):
            q=deepcopy(r)
            alter(q['steps'][1])
            with self.assertRaises(AssertionError):
                pack(p,q,past)

    def test_lookup_must_return_expected_handle(self):
        p,r,past = pair()
        step=r['steps'][0]
        first = dict(type='tool.draw-find',args={'query':'q'})
        expected=dict(status='found',objects=['n'],phrase='1')
        p['trail'][0]['intents'][0]['hints'].append(expected)
        step['queries'].append(dict(expected=expected,via='equivalent',chosen='q'))
        step['targets'].insert(0,[5,2,4])
        step['calls'].insert(0,first)
        step['receipts'][0]['position']=2
        step['receipts'].insert(0,dict(type=first['type'],status='found',matches=['n'],position=1))
        pack(p,r,past)
        step['receipts'][0]['matches']=['x']
        with self.assertRaises(AssertionError):
            pack(p,r,past)

    def test_lexical_overlap_is_not_prefix_identity(self):
        audit = Overlap()
        audit.add('train','A','7',identity(0),True)
        audit.add('development','B','7',identity(1))
        lock = {}
        self.assertFalse(audit.finish(lock,{},set(),0))
        self.assertEqual(lock['lexicalOverlap']['trainToDevelopment'],{'opening-followup':1})
        self.assertEqual(lock['internalOverlap']['distinct'],0)
        audit.add('development','C','8',identity(0))
        self.assertTrue(audit.finish(lock,{},set(),0))
        self.assertEqual(lock['internalOverlap']['distinct'],1)


if __name__=='__main__':
    unittest.main()
