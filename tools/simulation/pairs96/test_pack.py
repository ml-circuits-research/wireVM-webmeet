"""Unit tests on typed fixtures. The optional replay audit opens no model."""
from copy import deepcopy
import os
from pathlib import Path
import sys
import unittest

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pairs96.collect import alternatives,blend,overlap,partition,sha,verify_turn
from pairs96.pack import program,training_index,verified_inputs


def fixture(pair,family,edit,remark):
    return [dict(pair=pair,family=family,packet=0,packetIndex=j,cell='cell',id=pair+'-'+kind,
                 kind=kind,accepted=accepted,scene=dict(parent=family,situation=pair+'-'+kind))
            for j,(kind,accepted) in enumerate([('edit',edit),('remark',remark)])]


class PackedAlternatives(unittest.TestCase):
    def test_independent_replay_acceptance(self):
        rows=sum([fixture(k,k,a,b) for k,a,b in
                  [('a',True,True),('b',True,False),('c',False,True),('d',False,False)]],[])
        pairs,kept=alternatives(rows,set())
        self.assertEqual([p['status'] for p in pairs],['complete','edit-only','remark-only','both-rejected'])
        self.assertEqual([p['situation'] for p in kept],['a-edit','a-remark','b-edit','c-remark'])
        self.assertEqual([p['pairComplete'] for p in kept],[True,True,False,False])
        for bad in (rows[1:],rows[::-1],[rows[0],rows[3]]):
            with self.assertRaises(AssertionError):
                alternatives(bad,set())

    def test_exact_message_overlap_reserves_the_whole_family(self):
        rows=fixture('a','shared',True,False)+fixture('b','shared',True,True)+fixture('c','safe',True,True)
        for r in rows:
            r['say']='longer title with extra words'
        # The rejected alternative is still writer exposure.
        rows[1]['say']='  Longer\tTITLE\n'
        key=sha(b'longer title')
        index={key:{('sample.jsonl',3,1,'not returned')}}
        hits,blocked=overlap(rows,index,set())
        self.assertEqual(hits,[dict(id='a-remark',family='shared',caseIds=['sample.jsonl#3.1'])])
        self.assertEqual(blocked,{'shared'})
        pairs,kept=alternatives(rows,blocked)
        self.assertEqual([p['split'] for p in pairs],['development','development','train'])
        self.assertEqual([p['situation'] for p in kept],['c-edit','c-remark'])
        with self.assertRaises(AssertionError):
            overlap(rows,index,{'safe'})

    def test_family_partition_preserves_order(self):
        rows=[dict(parent=family,index=i) for i,family in enumerate('cdabbbafgadcdh')]
        groups=partition(rows,5)
        self.assertEqual(groups,partition(rows,5))
        self.assertEqual(sorted(r['index'] for g in groups for r in g),list(range(len(rows))))
        seen=set()
        for g in groups:
            parents={r['parent'] for r in g}
            self.assertTrue(g)
            self.assertFalse(seen&parents)
            seen.update(parents)
            self.assertEqual(g,[r for r in rows if r['parent'] in parents])

    def test_replay_cannot_shift_the_edit_or_drop_reply_evidence(self):
        key='00'*32
        calls=[dict(type='tool.draw-find',args=dict(query='hint')),
               dict(type='tool.draw-rename',args=dict(target='box',name='new'))]
        step=dict(focus='box',effect='effect',calls=calls)
        plan=dict(id='a',kind='edit',pair='pair',family='family',zone='P',split='train',trail=[step],
                  proof=dict(transaction=step),focus='')
        t=dict(say='test',verified=True,syntax='syn',sourceOrder=[1],reply='done',replySyntax='rsp',
               context=dict(condition='input4',history=0,turns=[]),focus='',nextFocus='box',after='effect',
               calls=deepcopy(calls),start=key,exchange=key)
        t['calls'][0]['args']['query']='current-syntax-hint'
        trace=dict(id='a',kind='edit',parent='family',pair='pair',zone='P',mentions=dict(absent=[]),
                   accepted=True,turns=[t])
        verify_turn(trace,plan,'test')
        for k,bad in [('nextFocus','other'),('after','wrong'),('replySyntax',''),('sourceOrder',[])]:
            broken=deepcopy(trace)
            broken['turns'][0][k]=bad
            with self.subTest(field=k),self.assertRaises(AssertionError):
                verify_turn(broken,plan,'test')
        for k in ('target','name'):
            broken=deepcopy(trace)
            broken['turns'][0]['calls'][1]['args'][k]='wrong'
            with self.subTest(slot=k),self.assertRaises(AssertionError):
                verify_turn(broken,plan,'test')

    def test_packed_decisions_need_stop_and_signature(self):
        key='11'*32
        calls=[dict(type='tool.dialog-reply',args=dict(choice='speech.ack',source='user'))]
        row=dict(id='x',parent='p',writer='w',split='train',isFinal=True,history=[],sourceOrder=[1],
                 replySyntax='reply',reply='yes',syntax='syn',expectedStart=key,exchange=key,
                 scene={},afterDigest=key,calls=calls)
        trace=dict(id='x',parent='p',writer='w',turns=0,context=dict(history=0,turns=[],condition='input4'),
                   excluded=[],candidates=[],input=blend.encoded(row['syntax']),after=key,
                   before=blend.encoded({}),labels=blend.encoded(calls),prefix=0,query=key,step=12,operation=1)
        menu={'ops':[None,'tool.dialog-reply']}
        steps=np.array([[0,12,1,7,9,-1,-1],[0,20,0,-1,-1,-1,-1]])
        self.assertEqual(program(row,trace,steps,menu),['tool.dialog-reply','STOP'])
        for broken in (steps[:1],steps[::-1],np.vstack((steps,steps[-1]))):
            with self.assertRaises(AssertionError):
                program(row,trace,broken,menu)
        with self.assertRaises(AssertionError):
            program(row,dict(trace,labels=key),steps,menu)

    @unittest.skipUnless(os.environ.get('WEBMEET_PAIRS96_REPLAY')=='1','requires archived writer receipts')
    def test_all_replay_assignments(self):
        record,manifest,_,lock=verified_inputs()
        expected=training_index(manifest,lock)
        self.assertEqual(len(expected),record['rows'])
        self.assertEqual(len(expected),sum(g['rows'] for g in record['shards'].values()))
        self.assertFalse(set(k[4] for k in expected.values())&set(record['excludedParents']))


if __name__=='__main__':
    unittest.main()
