"""Test operation and slot integration with a frozen policy, without saving weights."""
from argparse import ArgumentParser
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import torch

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143.contract import dims
from edges143.layers import Directions
from edges143.prepare import VERSION
from position133.adapter import AddressContext
from position133.features import VERSION as POS,WIDTH,N_CONTEXT,EMBED,HIDDEN,BINS
from position133.probe import MemoryArchive
from roles103.probe import load_fit
from roles103.registry import digest,dump,read,root,runs


def archives(destination,control):
    fit=load_fit()
    with ZipFile(control) as z:
        info=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    assert info.get('inputProjection')=='pointer'
    assert info['argumentContext']=='prefix' and info['simulation']['inputCondition']=='input4'
    torch.manual_seed(731)
    ops,width=info['tensors']['op.weight']['shape']
    cases=[]
    for name,meta,proj in [
            ('position',dict(version=POS,features=WIDTH,contexts=N_CONTEXT,embedding=EMBED,
                             hidden=HIDDEN,bins=BINS),AddressContext(width)),
            ('directions',dict(version=VERSION,objective='original',**dims),Directions(width,ops))]:
        for nonzero in (False,True):
            if nonzero:
                with torch.no_grad():
                    for label in ('query','operation','previous') if name=='directions' else ('query',):
                        p=getattr(proj,label).weight
                        p.copy_(((torch.arange(p.numel()).view_as(p)%19)-9)/256)
            mem=MemoryArchive()
            fit.pack_weights(mem,{name+'.'+k:v for k,v in proj.state_dict().items()},
                             dict(mode='wireVSS',dataset='smoke'))
            with ZipFile(mem) as z:
                extra=json.loads(z.read('manifest.json'))['tensors']
                weights=z.read('weights')
            for t in extra.values():
                t['offset']+=len(body)
            headers=dict(info,tensors={**info['tensors'],**extra},
                         simulation={**info['simulation'],name:meta})
            assert not set(info['tensors'])&set(extra)
            path=destination/(name+str(int(nonzero))+'.zip')
            from common.training.export import archive
            archive(path,{'manifest.json':json.dumps(headers).encode(),'weights':body+weights})
            cases.append(path)
    return cases


if __name__=='__main__':
    args=ArgumentParser()
    args.add_argument('output',type=Path)
    out=args.parse_args().output
    assert not out.exists()
    control=runs/'mass38/wireVSS-mass38-paths100-731.zip'
    assert digest(control)=='32f9f36eaaa8ffaf6dcc1888560261f54a22dced18552aa6a6ed3c1babdfd7c7'
    with TemporaryDirectory(dir='/dev/shm') as directory:
        cases=archives(Path(directory),control)
        doc=json.loads(subprocess.check_output(['node',here/'smoke.mjs',control,*cases]))
        doc['control']=digest(control)
        doc['methods']={str(p.relative_to(root)):digest(p) for p in (
            root/'models/common/network.mjs',here/'smoke.py',here/'smoke.mjs',here/'runtime.mjs',
            here/'features.mjs',here/'layers.py',here.parent/'position133/runtime.mjs')}
        print(doc)
        print(dump(out,doc))
