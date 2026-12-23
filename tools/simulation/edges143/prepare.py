"""Prepare causal policy inputs only. No gold calls, loss mask or relation labels are read."""
from argparse import ArgumentParser
from functools import lru_cache
import gzip
from io import BytesIO
import json
from pathlib import Path
import struct
from subprocess import Popen, PIPE
import sys
from tempfile import TemporaryFile
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.registry import root,runs,digest,read,encode,lineage
from order106.program import field,kind
from quantity100.patch import seed
from position133.prepare import immutable

VERSION='directed-occurrences.v1'
base='sketch127'
dest=Path('/dev/shm/webmeet-edges143')
sources=runs/'spans132/a'
pins={'paths100':'a04c4175d2e73f6dc3804d7051e892085a5e3c7820c0cbe4cc8701f0195e58a7',
      'sketch127':'a4fc3856db7e56e2a5120aa506b914bc88f59ad6cb8653904f21a762cea04e04'}
schedule='c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'
literal=seed('rvalue')
event=kind('execution')
state,input_tag=kind('state'),kind('input')
tags={kind(name):field(name,key,fmt) for name,key,fmt in [
    ('draw.node','label','str'),('draw.view','label','str'),
    ('vm.value','text','str'),('draw.outcome','status','atom')]}
occurrence=np.dtype([('index','<u4'),('a','<u4'),('b','<u4'),('words','<u2',8),('x','<f4',40)])


def methods():
    paths=[here/k for k in ('features.mjs','prepare.py','cache.mjs')]
    paths+=[root/k for k in ('models/common/encoder.mjs','tools/simulation/order106/program.py',
                            'tools/simulation/quantity100/patch.py','tools/simulation/position133/prepare.py')]
    return {str(p.relative_to(root)):digest(p) for p in paths}


def index():
    records={}
    for name,h in pins.items():
        src=sources/(name+'.json')
        assert digest(src)==h
        data=read(src)
        assert not set(data['packs'])&records.keys()
        records.update(data['packs'])
    f=lineage/base/'schedule.json'
    assert digest(f)==schedule
    source=read(f)['sources']
    assert list(records)==list(source)
    assert all(records[k]['rows']==source[k]['rows'] for k in records)
    return records


def reader(z):
    # Keep every reference role, as in space.mjs. Typed identity is the
    # full literal value hash together with its independent learner bucket.
    sizes=z['sizes'].tolist()
    start=(np.cumsum(sizes)-sizes).tolist()
    at=z['offset'].tolist()
    aa,values,ee=z['atoms'],z['terms'],z['edges']
    a,b,links=memoryview(aa),memoryview(values),memoryview(ee)
    @lru_cache(maxsize=None)
    def one(k):
        pos=start[k]
        t=a[pos,1]
        if sizes[k]==1:
            assert t==kind('choose')
            return None
        edges=[(links[i,0],links[i,1]) for i in range(at[k],at[k+1])]
        value=None
        if t in tags:
            for j in range(pos+3,pos+sizes[k],2):
                if a[j,0]==tags[t] and a[j+1,0]==literal:
                    value=str(a[j+1,1])+':'+str(b[j+1])
                    break
        return t,a[pos+1,1],edges,value
    return one


def frame(symbols,constants):
    initial,blocks=[],[]
    block=None
    for address,s in enumerate(symbols,constants):
        if s is None:
            if block is not None:
                blocks.append(block)
            block=[]
            continue
        t,origin,refs,value=s
        assert (origin in (state,input_tag) if block is None else origin==event)
        if t not in tags and block!=[]:
            continue
        (initial if block is None else block).append((address,t,refs,value))
    assert block==[]
    return initial,blocks


def offsets(counts):
    return np.cumsum([0,*counts],dtype=np.int64)


def unpack(memory):
    buf=memoryview(memory)
    dims={'addr':[],'occ':[],'step':[],'alias':[],'edge':[],'dynamic':[]}
    items,code,history,aliases,edges=[],[],[],[],[]
    p=0
    while p<len(buf):
        a,m,d=struct.unpack_from('<III',buf,p);p+=12
        assert d>=1 and m>=a
        dims['addr'].append(a);dims['occ'].append(m);dims['step'].append(d)
        items.append(np.frombuffer(buf,'<u4',count=a,offset=p));p+=4*a
        code.append(np.frombuffer(buf,occurrence,count=m,offset=p));p+=occurrence.itemsize*m
        for _ in range(d):
            n,e=struct.unpack_from('<II',buf,p);p+=8
            dims['alias'].append(n);dims['edge'].append(e);dims['dynamic'].append(a)
            if n:aliases.append(np.frombuffer(buf,'<u4',count=2*n,offset=p).reshape(n,2))
            p+=8*n
            if e:edges.append(np.frombuffer(buf,'<u4',count=2*e,offset=p).reshape(e,2))
            p+=8*e
            if a:history.append(np.frombuffer(buf,'<u2',count=a*16,offset=p).reshape(a,16))
            p+=32*a
    assert p==len(buf)
    offsets_by_key={k+'_ptr':offsets(v) for k,v in dims.items()}
    def join(values,dtype,extra=()):
        return np.concatenate(values) if values else np.empty((0,*extra),dtype=dtype)
    arrays=dict(addr=join(items,'<u4'),occ=join(code,occurrence),dynamic=join(history,'<u2',(16,)),
                alias=join(aliases,'<u4',(2,)),edge=join(edges,'<u4',(2,)))
    for k,v in arrays.items():assert len(v)==offsets_by_key[k+'_ptr'][-1]
    return dict(**offsets_by_key,**arrays)


def prepare(key,meta,tag):
    packed=runs/key/'input4.npz'
    order=sources/meta['file']
    assert digest(packed)==meta['packed'] and digest(order)==meta['coordinates']
    constants=int(read(packed.with_suffix('.json'))['menu']['constants'])
    with np.load(packed,allow_pickle=False) as z:
        assert not z['dev'].any()
        wire,lengths=z['wire'],z['lens']
        assert len(lengths)==meta['rows']
        get=reader(z)
    start=0
    counts=[]
    with TemporaryFile(dir='/dev/shm') as tmp:
        with gzip.open(order) as entries, Popen(['node',here/'cache.mjs'],stdin=PIPE,stdout=tmp) as proc:
            for line,length in zip(entries,lengths.tolist(),strict=True):
                coords=json.loads(line)
                initial,blocks=frame(map(get,wire[start:start+length].tolist()),constants)
                counts.append(1+len(blocks))
                proc.stdin.write(encode(dict(order=coords,initial=initial,blocks=blocks))+b'\n')
                start+=length
            proc.stdin.close()
            assert proc.wait()==0
        assert start==len(wire)
        tmp.seek(0)
        arrays=unpack(tmp.read())
    assert np.array_equal(arrays['step_ptr'],offsets(counts))
    total=sum(x.nbytes for x in arrays.values())
    stream=BytesIO()
    np.savez_compressed(stream,**arrays)
    folder=dest/tag/key
    proof=dict(version=VERSION,key=key,rows=meta['rows'],choices=sum(counts),
               packed=meta['packed'],coordinates=meta['coordinates'],methods=methods(),
               cpuBytes=total,cache=immutable(folder/'arrays.npz',stream.getbuffer()),
               counts={k:len(arrays[k]) for k in ('addr','occ','dynamic','alias','edge')})
    immutable(folder/'proof.json',encode(proof)+b'\n')
    print(key,proof['choices'],proof['counts'],proof['cache'])


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('part',type=int)
    cli.add_argument('stride',type=int)
    cli.add_argument('--sample',action='store_true')
    args=cli.parse_args()
    assert args.tag.isalnum() and 0<=args.part<args.stride
    baseline=methods()
    roster=index()
    keys=list(roster)
    if args.sample:keys=['mass38/paths100-whole-0','mass38/sketch127-0',keys[0]]
    for key in keys[args.part::args.stride]:
        prepare(key,roster[key],args.tag)
        assert methods()==baseline
