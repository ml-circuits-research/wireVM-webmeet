"""Synthetic physical-address checks. No writer, reader or inference."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sketch127.pack import seed, verify_level


def literal(origin,kind,field,name):
    role = json.dumps([kind,field,'str',0],separators=(',',':'))
    return [(seed('rtype'),seed('v'+kind)),(seed('rsource'),seed('v'+origin)),(0,0),
            (seed('r'+role),seed('v'+name)),(seed('rvalue'),seed('v'+name))]


class Physical(unittest.TestCase):
    def setUp(self):
        self.menu = dict(constants=1,slots=[[],['name'],['from','to']])
        self.row = dict(names=[dict(call=0,address=1,label='a'),dict(call=1,address=2,label='B')],
                        calls=[dict(type='tool.draw-node'),dict(type='tool.draw-node'),
                               dict(type='tool.draw-arrow',args={'from':'obj2','to':'obj1'})])
        self.steps = np.asarray([[0,2,1,1,-1],[0,5,1,2,-1],[0,8,2,8,5],[0,10,0,-1,-1]],dtype='i4')
        self.words = [[(0,0)],literal('input','vm.value','text','a'),literal('input','vm.value','text','B'),
                      literal('execution','draw.node','label','a'),literal('execution','draw.node','label','B')]

    def verify(self):
        symbols = np.array([1,2,0,0,3,0,0,4,0,0,0],dtype='i4')
        atoms = np.asarray([pair for row in self.words for pair in row],dtype='u4')
        sizes = np.array(list(map(len,self.words)),dtype='i4')
        verify_level(self.row,self.steps,symbols,self.menu,atoms,sizes,sizes.cumsum()-sizes)

    def test_two_emitted_handles_in_reverse_order(self):
        self.verify()

    def test_repeated_pointer(self):
        self.steps[2,3]=5
        with self.assertRaises(AssertionError):
            self.verify()

    def test_wrong_name_case(self):
        self.row['names'][1]['label']='b'
        with self.assertRaises(AssertionError):
            self.verify()

    def test_current_input_cannot_supply_an_object(self):
        self.words[3]=literal('input','draw.node','label','a')
        with self.assertRaises(AssertionError):
            self.verify()

    def test_missing_new_publication(self):
        self.words[4]=deepcopy(self.words[3])
        with self.assertRaises(AssertionError):
            self.verify()


if __name__=='__main__':
    unittest.main()
