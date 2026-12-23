"""Pure synthetic tests. No model, training records or evaluation data."""
import unittest

from sources import node,find,arrow
from metrics import classify_title,classify_link,describe,failure,tally
from mentions import compare_spans,screen,alignment
from collect import compare
from unsplit import first_difference


def step(i,op,chosen=None,argument=0):
    s=dict(i=i,operation=op,selected=chosen or op,arguments=[])
    if op==node:
        s.update(ordinal=i+1,title='address' if not argument else 'laterTitle',sameTitle=[i])
        s['arguments'].append(dict(gold=i,selected=i+argument,rank=1+abs(argument)))
    return s


class Verify(unittest.TestCase):
    def test_classify_title(self):
        inputs={3:1,4:2,5:3,6:4,7:2}
        names=[3,4,5]
        options=['catalogue','address','earlierTitle','laterTitle','sameTitleDifferentAddress','otherInputValue']
        self.assertEqual([classify_title(a,1,names,inputs,3) for a in (0,4,3,5,7,6)],options)

    def test_link_orientation(self):
        links=[(1,2),(2,3),(2,1)]
        self.assertEqual(classify_link(1,2,0,links),'exact')
        self.assertEqual(classify_link(2,1,0,links),'laterEdge')
        self.assertEqual(classify_link(2,3,2,links),'earlierEdge')
        self.assertEqual(classify_link(3,2,1,links),'reversed')
        self.assertEqual(classify_link(1,3,1,links),'otherPair')
        self.assertEqual(classify_link(1,1,2,links),'sameEndpoint')

    def test_restored_roles(self):
        steps=[step(0,node,argument=1),step(1,node),step(2,node),step(3,'STOP')]
        r=dict(steps=steps,**describe(steps))
        self.assertEqual(r['firstError'],'wrongTitle')
        self.assertEqual(r['prefix'],0)
        self.assertFalse(steps[1]['clean'])
        self.assertEqual(steps[1]['otherNodeSlots'],[1])
        result=tally([r])
        self.assertEqual(result['thirdNodeAndTitle'],1)
        self.assertEqual(result['reachThird'],0)
        self.assertEqual(result['thirdAfterError'],{'address':1})

    def test_conditional_pointer_never_credits_wrong_operation(self):
        steps=[step(0,node),step(1,node),step(2,node,find),step(3,'STOP')]
        steps[2]['lookupTitle']='address'
        r=dict(steps=steps,**describe(steps))
        result=tally([r])
        self.assertEqual(result['thirdTitleGivenReferenceNode'],1)
        self.assertEqual(result['thirdNodeAndTitle'],0)
        self.assertEqual(result['throughThird'],0)
        self.assertEqual(result['reachThird'],1)
        self.assertEqual(result['thirdInsteadQuery'],{'address':1})

    def test_early_and_late_stop(self):
        self.assertEqual(failure(step(0,node,'STOP')),'earlyStop')
        self.assertEqual(failure(step(0,'STOP',node)),'missedStop')
        steps=[step(0,node),step(1,node),step(2,'STOP')]
        x=dict(steps=steps,**describe(steps))
        paired=compare(dict(a=[x],b=[x]))
        self.assertEqual(paired['prefixThroughStop'],{'11':1})
        self.assertEqual(paired['thirdThrough'],{})

    def test_mention_order(self):
        self.assertEqual(screen([[[3,4]],[[0,2],[9,9]]]),[1,0])
        self.assertIsNone(screen([[[0,1]],[[1,4]]]))
        self.assertIsNone(screen([[],[[0,1]]]))
        self.assertEqual(alignment(0,0,0),'both')
        self.assertEqual(alignment(0,1,1),'visitorOnly')
        self.assertEqual(alignment(1,0,1),'teacherOnly')
        self.assertEqual(alignment(0,0,None),'neither')

    def test_spans(self):
        self.assertEqual(compare_spans([[0,0]],[[0,2]]),'subspan')
        self.assertEqual(compare_spans([[1,3]],[[2,3]]),'superstring')
        self.assertEqual(compare_spans([[0,1]],[[1,2]]),'overlap')
        self.assertEqual(compare_spans([[0,0],[2,3]],[[0,1],[3,3]]),'ambiguous')
        self.assertEqual(compare_spans([[5,5]],[[0,0]]),'disjoint')
        self.assertEqual(compare_spans([],[[1,2]]),'unknown')

    def test_incomplete_is_not_stop(self):
        expected=[dict(type=node),dict(type=arrow)]
        submitted=dict(steps=[dict(calls=expected[:1])],clean=False)
        self.assertEqual(first_difference(submitted,expected),(None,'incomplete'))
        submitted['clean']=True
        self.assertEqual(first_difference(submitted,expected),(1,'earlyStop'))
        submitted['steps'][0]['calls']=expected
        self.assertEqual(first_difference(submitted,expected),(3,'none'))


if __name__=='__main__':
    unittest.main()
