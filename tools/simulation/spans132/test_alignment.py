"""Synthetic numeric bridge and browser parity. No training or evaluation rows."""
import json
import subprocess
import unittest

import numpy as np

from prepare import bridge, current_keys, dimensions, empty, field, here, kind, seed


class Coordinates(unittest.TestCase):
    def test_selected_prefix_and_portable_hashes(self):
        bins=16384
        pairs,sizes=[],[]
        values=['Ñandú','R','R G','G']
        def pair(name,v):
            bucket=1+seed(json.dumps([name,v],separators=(',',':'),ensure_ascii=False))%(bins-1)
            return seed('r'+name),kind(v),bucket
        def append(origin,v):
            pairs.extend([pair('type','vm.value'),pair('source',origin),pair('address','input'),
                          (field('vm.value','text','str'),kind(v),0),pair('value',v)])
            sizes.append(5)
        append('state','R')
        for v in values:
            append('input',v)
        sizes.append(1)
        pairs.append(pair('control','choose'))
        append('execution','Ñandú')
        # An adversarial later input behind the marker must also be ignored.
        append('input','R')
        f=np.asarray(pairs,dtype=np.uint32)
        a=dict(sizes=np.array(sizes),atoms=f[:,:2],terms=f[:,2],
               lens=np.array([len(sizes)]),wire=np.arange(len(sizes)))
        keys,=list(current_keys(a,239))
        self.assertEqual(keys,[[240+i,*pair('value',v)[1:]] for i,v in enumerate(values)])
        sop=[dict(value='R'),dict(value='G'),dict(value='Ñandú',literal=True,boundary=True),
             dict(value='R',symbol=True)]
        with subprocess.Popen(['node',here/'align.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as child:
            answer=bridge(child,bins,[dict(keys=keys,order=sop),dict(keys=keys,order=None)])
            child.stdin.close()
            self.assertEqual(child.wait(),0)
        data=answer[0]['data']
        dimensions(data,keys)
        self.assertEqual(answer[1]['data'],empty)
        self.assertEqual(data,dict(length=4,tokens=[kind(p['value']) for p in sop],flags=[8,0,6,17],
                                   spans=[[240,[[2,3]]],[241,[[0,1],[3,4]]],[242,[[0,2]]],[243,[[1,2]]]]))


if __name__=='__main__':
    unittest.main()
