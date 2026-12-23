"""Small, text-free integrity tests. These do not open training packs."""
from copy import deepcopy
import unittest

from report import inspect,token
from exchanges import rejoin

def ancestor(key):
    return dict(labels=key,syntax=key,history=0,turns=[],previous=0,output='',body='',
                replySyntax=None,reply=0,request=1)

def retained(key):
    return dict(ancestor(key),relabel=dict(originalLabels=key))

def example():
    r=dict(i=12,ops=['tool.draw-arrow','STOP'],category='drawing',gold='old',status='complete',
           source='line',labels='calls',stage='verified',prefix='begin',original='begin',full='finish',
           renderChanged=False,mode='linked',remapped=[[4,1,2,3],[7,0,-1,-1]])
    r['baseline']=dict(scene='A',focus='B',pending='C',answer='D',state='E',effects='F',steps=2,
                       final='finish',presentation='spoken')
    r['current']=dict(r['baseline'],positions=8,current=4,addresses=2,moved=2,target=token(r['remapped']))
    r['projection']=dict(current=4,old=2,mapped=2,modes=['linked'])
    r['mapping']=dict(other=2,literal=0,changed=2)
    e=dict(r,masks=[],n=2,line='line')
    active=dict(positions=100,ops=[None,'tool.draw-arrow'],slots=[[],['from','to']],constants=1)
    return r,e,active

class Integrity(unittest.TestCase):
    def test_unique_stable_join(self):
        self.assertEqual(rejoin([ancestor(k)for k in 'cabac'],[retained(k)for k in 'cabc']),[0,1,2,4])

    def test_ambiguous_or_missing_antecedent(self):
        for goal in ['ca','bca','z']:
            with self.assertRaises(AssertionError):
                rejoin([ancestor(k)for k in 'cabac'],[retained(k)for k in goal])

    def test_all_receipts(self):
        r,e,a=example()
        inspect(r,e,a)
        for k in ('focus','state','effects','pending','answer','scene','target'):
            broken=deepcopy(r)
            broken['current'][k]='other'
            with self.assertRaises(AssertionError):inspect(broken,e,a)

    def test_no_unsafe_targets(self):
        r,e,a=example()
        for first in ([4,1,-1,3],[4,1,5,3],[4,1,2,8],[8,1,2,3]):
            z=deepcopy(r)
            z['remapped'][0]=first
            z['current']['target']=token(z['remapped'])
            with self.assertRaises(AssertionError):inspect(z,e,a)
        with self.assertRaises(AssertionError):inspect(r,dict(e,masks=[0]),a)

if __name__=='__main__':unittest.main()
