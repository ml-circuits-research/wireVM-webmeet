"""Read-only structural tests. No encoder, reader, weights or user messages."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import sys
import unittest

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from targets94.contract import directory, edits, find, read, verify
from targets94.product import Outputs, Product, body, declarations, prior
from targets94.coverage import TraceCounts, changes_at, tables, trace_row
from targets94.merge import contraction
from targets94.repack import candidates, group


def signature(calls):
    return sha256(body(calls)).hexdigest()


class TargetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.header=read(directory/'menu.json')
        cls.product=Product(cls.header,declarations())
        cls.menu=cls.header['menu']

    def test_contract(self):
        old,new=verify(self.header)
        vm=self.header['classes'].index('vm.value')
        actual=np.argwhere(np.array(old['domain'])!=np.array(new['domain'])).tolist()
        self.assertEqual(actual, sorted([[new['ops'].index(k),0,vm] for k in edits]))
        self.assertEqual(self.product.header(old),'original')
        for k in ('currentSlots','domain','classes','roles'):
            broken=deepcopy(self.header)
            m=broken['menu']
            i=m['ops'].index('tool.draw-arrow')
            if k=='currentSlots': m[k][i][0]=True
            elif k=='domain': m[k][i][0][vm]=True
            elif k=='classes': broken[k].reverse()
            else: m['slots'][i].reverse()
            with self.assertRaises(AssertionError):
                verify(broken)

    def test_full_product(self):
        previous,_=prior('blend86',self.product)
        self.assertTrue(previous.keys() <= {r[:3] for r in self.product.plans})
        subjects={r['key'] for r in self.product.patterns
                  if r['op'] in edits and r['refs'].get('target')=='vm.value'}
        self.assertEqual(len(subjects),len(edits))
        options=[d for p,k,t,d,s in self.product.domain_rows() if p in subjects and k=='target']
        self.assertEqual(options,['@vm.value']*len(edits))

    def fixture(self):
        calls=[dict(type=find,args=dict(query='q')),
               dict(type='tool.draw-rename',args=dict(target='n',name='b')),
               dict(type=find,args=dict(query='z')),
               dict(type='tool.draw-scale',args=dict(target='m',direction='d'))]
        final=[dict(type='tool.draw-rename',args=dict(target='q',name='b')), *calls[2:]]
        audit=dict(originalLabels=signature(calls),labels=signature(final),proposed=1,patched=[],
            changes=[dict(step=1,removed=1,target='n',args=final[0]['args'],
                          clause=dict(id='c',target=['c'],name=['c']),evidence=dict(target=['a'],name=['b']))])
        n=self.menu['constants']
        f,r,s=[self.menu['ops'].index(op) for op in [find,'tool.draw-rename','tool.draw-scale']]
        before=np.array([[0,16,f,n+8,-1,-1,-1],[0,20,r,n,n+9,-1,-1],[0,24,f,n+10,-1,-1,-1],
                         [0,28,s,n+1,1,-1,-1],[0,32,0,-1,-1,-1,-1]])
        after=np.array([[0,16,r,n+8,n+9,-1,-1],[0,20,f,n+10,-1,-1,-1],
                        [0,24,s,n+1,1,-1,-1],[0,28,0,-1,-1,-1,-1]])
        return calls, audit, before, after

    def test_selection_and_partial_replacement(self):
        calls,audit,before,after=self.fixture()
        ids,_,adjacent=candidates(before,self.menu)
        self.assertEqual((list(ids),sum(adjacent.values())),([0],2))
        final,kinds,clauses=contraction(calls,audit,before,after,self.menu)
        self.assertEqual(final[1:],calls[2:])
        self.assertEqual(kinds,{'tool.draw-rename':1})
        self.assertEqual(clauses.total(),1)
        parts={k:dict(candidateRows=i,selected=bool(i)) for i,k in enumerate('abcde')}
        self.assertEqual(sorted(sum((group(parts,i,3) for i in range(3)),[])),list('bcde'))

    def test_reject_invalid_changes(self):
        for kind in ('clause','ambiguous','proof','scope','target','name','stop','hash'):
            calls,audit,before,after=self.fixture()
            change=audit['changes'][0]
            if kind=='clause': change['clause']['name']=['other']
            elif kind=='ambiguous': change['clause']['target'].append('other')
            elif kind=='proof': del change['evidence']['target']
            elif kind=='scope': before[0,3]=after[0,3]=1
            elif kind=='target': after[0,3]+=1
            elif kind=='name': after[0,4]+=1
            elif kind=='stop': after[-1,2]=before[0,2]
            else: audit['labels']='wrong'
            with self.subTest(kind=kind),self.assertRaises(AssertionError):
                contraction(calls,audit,before,after,self.menu)

    def packed(self):
        p=self.product
        n=self.menu['constants']
        i=p.classes.index
        name=self.menu['ops'].index('tool.draw-rename')
        source=next(tag for tag,kind in p.tags.items() if kind=='syntax.nominal')
        tags=np.array([0,0,0,source,0,0,0])
        types=np.array([i('draw.node'),0,i('channel.turn'),0,i('vm.value'),i('vm.value'),0])
        gold=np.array([[0,6,name,n+4,n+5,-1,-1],[0,7,0,-1,-1,-1,-1]])
        links=(np.array([0,0,0,0,0,1,2,2]),np.array([[n+3,0],[n+3,0]]),tags)
        data=dict(gold=gold,types=types,links=links,memory=[1],mask=[True,True])
        trace=dict(context=dict(world=1,history=1,turns=['assistant']),relabel=self.fixture()[1])
        return data,trace

    def test_packed_sources_and_control(self):
        data,trace=self.packed()
        counts=TraceCounts(self.product)
        trace_row(self.product,counts,data,0,0,2,np.arange(7),trace,True)
        self.assertEqual(counts.direct,{'tool.draw-rename':1})
        self.assertEqual(counts.signs,{'tool.draw-rename(name,target)':1})
        self.assertEqual(counts.role_sources.total(),2)
        self.assertEqual(counts.candidates.total(),2)
        self.assertEqual(counts.operations['STOP'],1)
        self.assertEqual(counts.histories['assistant','diagram>STOP'],1)
        out=Outputs(directory)
        tables(out,self.product,counts)
        self.assertIn('product/target-sources.tsv',out.files)
        self.assertIn('product/target-scope.tsv',out.files)
        self.assertIn('product/transitions.tsv',out.files)
        self.assertIn('product/control.tsv',out.files)

    def test_missing_proofs_and_illegal_sources(self):
        for cause in ('public','history','result','missing','unlinked','untyped','mask','menu'):
            data,trace=self.packed()
            if cause=='public':
                data['gold'][0,3]=next(i for i,c in enumerate(self.product.constants) if c['type']=='vm.value')
            elif cause=='history': data['links'][1][0,0]=self.menu['constants']+1
            elif cause=='result': data['links'][1][1,0]=self.menu['constants']+6
            elif cause=='missing': trace['relabel']['changes']=[]
            elif cause=='unlinked': data['links'][0][5]=0
            elif cause=='untyped': data['links'][2][3]=0
            elif cause=='mask': data['mask'][0]=False
            with self.subTest(cause=cause),self.assertRaises(AssertionError):
                trace_row(self.product,TraceCounts(self.product),data,0,0,2,np.arange(7),trace,cause!='menu')

    def test_multiple_change_indexes(self):
        trace=dict(relabel=dict(changes=[dict(step=s,removed=1) for s in [1,3,7]]))
        self.assertEqual(list(changes_at(trace)),[0,1,4])
        trace['relabel']['changes'][1]['step']=2
        with self.assertRaises(AssertionError):
            changes_at(trace)


if __name__=='__main__':
    unittest.main()
