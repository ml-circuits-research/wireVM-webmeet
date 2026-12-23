"""Synthetic checks only. No author, reader, model or real message data."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from contrast138 import collect as c
from contrast138.pack import trace_selection


def example(n, kind, *, fold='train', valid=True, blocked=False, text=True):
    peer='edit' if kind=='remark' else 'remark'
    uid=f'{n}-{kind}'
    role='quarantine' if blocked else fold
    return dict(id=uid,twin=f'{n}-{peer}',pair=str(n),parent='f'+uid,kind=kind,
                writer='author',packet=0,index=n,fold=fold,role=role,quarantine=blocked,
                retained=role=='train' and valid,verified=dict(whole=valid,delivered=valid),
                operation='shape',orderCell='V1',aside='affirmative',question=False,
                board='board'+uid,program='program'+uid,category='reported',text=uid if text else None)


class TestPairs(unittest.TestCase):
    def test_shuffled_partial_pairs_and_independent_rows(self):
        rows=[example(1,'remark',valid=False,text=False),example(2,'edit'),
              example(3,'edit',fold='development'),example(1,'edit'),
              example(4,'remark'),example(5,'edit',valid=False),example(4,'edit',blocked=True),
              example(3,'remark',fold='development'),example(2,'remark'),example(5,'remark',valid=False)]
        counts,details=c.pairs_report(rows)
        self.assertEqual(counts['all']['assigned'],5)
        self.assertEqual(counts['all']['both'],3)
        self.assertEqual(counts['train']['neither'],1)
        self.assertEqual(counts['train']['editOnly'],1)
        self.assertEqual(counts['train']['retainedSingly'],2)
        self.assertEqual(counts['train']['rowsRetained'],4)
        self.assertEqual(counts['train']['bothRetained'],1)
        self.assertEqual(counts['all']['missingOneOrBoth'],1)
        self.assertEqual(counts['all']['eitherQuarantined'],1)
        self.assertEqual(counts['byCategory']['train/reported']['assigned'],4)
        self.assertEqual(counts['byCategory']['development/reported']['both'],1)
        self.assertEqual(counts['development']['rowsRetained'],0)
        self.assertEqual([x['pair'] for x in details],list('12345'))

    def test_incompatible_twins(self):
        left,right=example(1,'edit'),example(1,'remark')
        for faults in (dict(board=left['board']),dict(twin='foreign'),
                       dict(fold='development'),dict(program=left['program'])):
            with self.assertRaises(AssertionError):
                c.pairs_report([left,dict(right,**faults)])

    def test_exact_words_distinct_features_and_label_conflict(self):
        a=dict(id='a',role='train',input=dict(sha256='w1'),word='x',labels='y')
        b=dict(a,id='b',role='development',input=dict(sha256='w2'))
        self.assertEqual(c.duplicates([a,b],'word')['distinct'],1)
        self.assertEqual(c.duplicates([a,b],'input')['distinct'],0)
        d=dict(a,id='c',role='development',labels='z')
        report=c.duplicates([a,b,d],'input')
        self.assertEqual(report['distinct'],1)
        self.assertEqual(report['conflicts'][0]['labels'],{'a':'y','c':'z'})
        self.assertEqual(report['hits'][0]['development'],['c'])
        d['role']='quarantine'
        self.assertEqual(c.duplicates([a,d],'input')['distinct'],0)

    def test_full_and_detached_public_hashes(self):
        visible={c.sha(s.encode()):[('fixture',1,i)] for i,s in enumerate(['aa bb','bb'])}
        with patch.object(c.blend,'public_messages',return_value=({},visible)):
            lock=c.common.overlap([dict(id='a',family='f1')],
                                  [dict(items=[dict(say='Aa ||| BB')])],set())
        self.assertEqual([r['part'] for r in lock['hits']],[0,2])
        self.assertEqual(lock['excludeParents'],['f1'])
        p=dict(family='f2',goal=dict(references=[dict(source='f3')]),
               sources=dict(nameFamily='f1',rename=dict(family='f1')))
        self.assertEqual(c.source_families(p),['f1','f2','f3'])
        p['sources']['rename']=None
        self.assertEqual(c.source_families(p),['f2','f3'])

    def test_only_selected_verified_leg_can_reach_pack(self):
        r=example(0,'edit')
        targets=[[5,1,0],[6,0,-1]]
        r.update(receipt='receipt',input=dict(sha256='input'),board=c.encoded({}),
                 labels=c.encoded([q[1:] for q in targets]))
        p=dict(id=r['id'],family=r['parent'],key=r['program'],scene={},fold='train',
               alternative=dict(program='other'))
        raw=dict(input=r['input'],whole=dict(verified=True,result=dict(scene={}),
                                            context={},targets=targets))
        row=c.training(p,raw,r)
        self.assertFalse({'alternative','twin','pair'}.intersection(row))
        self.assertEqual(row['program'],p['key'])
        self.assertFalse(row['history'])
        pairs={'all':dict(rowsRetained=1)}
        trace_selection([r],[row],pairs)
        for scenes in ([],[dict(row,program='other')],[dict(row,targets=targets[:-1])]):
            with self.assertRaises(AssertionError):
                trace_selection([r],scenes,pairs)
        with self.assertRaises(AssertionError):
            c.training(dict(p,fold='development'),raw,r)


if __name__=='__main__':
    unittest.main()
