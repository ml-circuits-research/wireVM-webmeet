"""Synthetic codec and accounting checks. No training files, policy or network."""
import unittest

import numpy as np

import board
import default
import report
import typed
import wording


class StructuralTests(unittest.TestCase):
    def test_typed_state_only(self):
        atoms,sizes=[],[]
        for w, origin, slots in [('draw.revision','state',[('number','0')]),
                                 ('draw.history','state',[('undo','0'),('redo','0')]),
                                 ('draw.node','input',[]),('draw.edge','execution',[])]:
            row=[[0,typed.kind(w)],[0,typed.kind(origin)],[0,0]]
            for key,value in slots:
                row.extend([[typed.field(w,key,'atom'),typed.kind(value)],[0,0]])
            atoms.extend(row)
            sizes.append(len(row))
        a=dict(lens=np.array([4]),sizes=np.array(sizes),atoms=np.array(atoms),wire=np.arange(4))
        result=board.columns(a).tolist()[0]
        self.assertEqual(result,[0]*4+[1,1,0,0,0,0]+[1]*6)
        self.assertEqual(board.classify(result),'pristine')
        result[9]=1
        self.assertEqual(board.classify(result),'emptyWithState')
        result[0]=1
        self.assertEqual(board.classify(result),'unknown')
        result[6]=1
        self.assertEqual(board.classify(result),'occupied')
        result[0]=result[6]=0
        result[3]=1
        self.assertEqual(board.classify(result),'occupied')

    def test_fresh_emissions_only(self):
        n,e=typed.nodes,typed.edges
        types=[n,0,n,n,e,0,e,0]
        self.assertEqual(typed.occurrences(types,[1,5,7],n),[0,0])
        self.assertEqual(typed.occurrences(types,[1,5,7],e),[0,1])

    def test_default_row_requires_no_prior_revision_or_manual_layout(self):
        atoms,sizes=[],[]
        for w, slots in [('draw.revision',[('number','atom','0')]),
                         ('draw.history',[('undo','atom','0'),('redo','atom','0')]),
                         ('draw.layout',[('axis','str','row'),('manual','atom','false')])]:
            row=[[0,typed.kind(w)],[0,typed.kind('state')],[0,0]]
            for key,typ,value in slots:
                row.extend([[typed.field(w,key,typ),typed.kind(value)],[0,0]])
            atoms.extend(row)
            sizes.append(len(row))
        a=dict(lens=np.array([3]),sizes=np.array(sizes),atoms=np.array(atoms),wire=np.arange(3))
        self.assertTrue(default.default_layout(a)[0])
        a['atoms'][-2,1]=typed.kind('true')
        self.assertFalse(default.default_layout(a)[0])
        a['atoms'][-2,1]=typed.kind('false')
        a['atoms'][3,1]=typed.kind('1')
        self.assertFalse(default.default_layout(a)[0])

    def test_history(self):
        self.assertEqual(typed.history({}),'unresolved')
        self.assertEqual(typed.history(dict(context=dict(history=0,turns=[]))),'opening')
        self.assertEqual(typed.history(dict(turns=['assistant'],history=3)),'assistantOnly')
        self.assertEqual(typed.history(dict(turns=['user','assistant'],history=4)),'priorVisitor')
        self.assertEqual(typed.history(dict(turns=2,context=dict(history=0,turns=[]))),'priorVisitor')


class WordingTests(unittest.TestCase):
    def test_requested_census_only(self):
        self.assertEqual(wording.measure('→ Node-1, “DRAW”, arrow. Connect')[0],'exact')
        self.assertEqual(wording.measure('drawn, connecting nodes and arrows')[0],'inflectedOnly')
        self.assertEqual(wording.measure('drawings connection node2 arrowhead redraw')[0],'neither')
        self.assertEqual(wording.measure('')[0],'unknown')
        item=wording.recorded(dict(say='nodes',sourceOrder=[dict(value='node')]))
        self.assertEqual((item['wording'],item['ordered']),('inflectedOnly','exact'))

    def test_no_ambiguous_surface_guess(self):
        candidates=[dict(messages=tuple(wording.hashes(raw)),id=str(i),source=[i],
                         evidence=wording.recorded(dict(say=raw)))
                    for i,raw in enumerate(('draw', 'drew'))]
        self.assertEqual(wording.select({},candidates)['wording'],'unknown')
        self.assertEqual(wording.select({'id':'1'},candidates)['wording'],'inflectedOnly')
        self.assertEqual(wording.select({'message':'unrelated'},candidates)['wording'],'unknown')
        self.assertEqual(wording.select({},[])['wording'],'unknown')


class AccountingTests(unittest.TestCase):
    def test_edge_after_profile_question(self):
        example=dict(ops=[report.ask,report.node,report.node,report.find,report.arrow,'STOP'],
                     masked=[0],weight=1,history='opening',unit='whole',wording='neither',
                     ordered='neither',node=[1,2,4],edge=[4])
        f=report.fact(example,'pristine','trainingExample')
        self.assertEqual(f.first,report.ask)
        self.assertEqual(f.active,report.node)
        self.assertEqual(f.target,'graph')
        self.assertEqual(f.third,'afterLookup')
        self.assertEqual(f.thirdDirect,'notReached')
        self.assertIn('intactGraphThreePlus',report.groupnames(f))
        self.assertIn('opening',report.scopes(f))
        self.assertIn('withoutExact',report.wording(f))
        c=report.Cell()
        c.n=2
        c.text.add(1)
        counter=report.Stats()
        counter.add(f,c,True)
        self.assertEqual(counter.report()['firstAskWithEdge'],2)
        self.assertEqual(counter.report()['uniqueTexts']['intact'],1)
        example.update(initialQuestion=True,unit='pieces')
        f=report.fact(example,'pristine','trainingExample')
        self.assertIn('pieceGraph',report.groupnames(f))
        self.assertNotIn('intactGraph',report.groupnames(f))
        self.assertNotIn('opening',report.scopes(f))

    def test_third_node_order_and_probe_prefix(self):
        self.assertEqual(report.third([1,1,2],3),'beforeLookup')
        self.assertEqual(report.third([1,1,2],None),'noLookup')
        self.assertEqual(report.third([0,1],2),'notReached')
        f=report.fact(dict(ops=[report.node,report.node,report.find,report.find,report.arrow,'STOP'],
                            masked=[],weight=0,history='opening',unit='ordinary',wording='unknown',
                            ordered='unknown',node=[0,1],edge=[4]),'pristine','test')
        self.assertEqual(f.active,'noLoss')
        self.assertEqual(f.activeNodes,0)
        self.assertNotIn('withoutExact',report.wording(f))
        c=report.Cell()
        c.n=1
        counter=report.Stats()
        counter.add(f,c)
        self.assertEqual(counter.report()['twoNodesThenTwoFinds'],1)


if __name__=='__main__':
    unittest.main()
