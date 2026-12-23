"""Coordinates of a current literal at the prefix where it is still visible."""
from collections import defaultdict
import gzip
import json
from pathlib import Path
from subprocess import Popen, PIPE
from tempfile import TemporaryFile

import numpy as np

from progress122.features import decoder, LABEL, INPUT, TEXT, NODE, NAME, EVENT, STATE
from roles103.registry import runs, encode, digest

VERSION = 'sop-address-context.v1'
WIDTH, N_CONTEXT, BINS, EMBED, HIDDEN = 64, 8, 8192, 8, 48
FEATURE = np.dtype([('id','<u4'),('tokens','<u2',N_CONTEXT),('x','<f4',WIDTH)])
here = Path(__file__).resolve().parent


def prefixes(order, rows, constants):
    """Only the first visible frame and previously executed blocks.

    No gold tensor, operation name, teacher hint or natural language request
    is needed by this projection. A rejected step may add no references.
    """
    begin = rows.index(None)
    assert rows[-1] is None
    values = defaultdict(list)
    for i,r in enumerate(rows[:begin]):
        kind,origin,_,_,tag = r
        if kind == LABEL and origin == INPUT and tag and tag[0] == TEXT:
            values[tag[1]].append(constants+i)
    available = {j for j,_ in order['spans']}
    assert available <= {j for v in values.values() for j in v}
    board, blocks = [], []
    for row in rows[:begin]:
        kind,origin,_,_,tag = row
        if kind == NODE and origin == STATE and tag and tag[0] == NAME:
            board.extend(values[tag[1]])
    first = True
    refs,labels = [],[]
    for row in rows[begin+1:]:
        if row is None:
            blocks.append(dict(refs=refs,labels=labels))
            refs,labels = [],[]
            first = True
            continue
        kind,origin,links,_,tag = row
        assert origin == EVENT
        if first:
            refs.extend(constants+j for j,_ in links if constants+j in available)
            first = False
        if kind == NODE and tag and tag[0] == NAME:
            labels.extend(values[tag[1]])
    return dict(order=order,board=board,blocks=blocks)


def extract(key, meta, cache):
    packed = runs/key/'input4.npz'
    assert digest(packed) == meta['packed']
    menu = json.loads(packed.with_suffix('.json').read_bytes())['menu']
    constants = int(menu['constants'])
    with np.load(packed,allow_pickle=False) as z:
        assert not z['dev'].any()
        wire,lens,atoms,sizes,edges,offset = (z[k] for k in ('wire','lens','atoms','sizes','edges','offset'))
    decode = decoder(atoms,sizes,edges,offset,constants)
    assert digest(cache)==meta['coordinates'] and len(lens)==meta['rows']
    decisions, at, rows, targets, published = [],0,0,0,0
    with TemporaryFile(dir='/dev/shm') as data:
        with gzip.open(cache,'rb') as records, Popen(['node',here/'cache.mjs'],stdin=PIPE,stdout=data) as proc:
            for line,n in zip(records,lens.tolist(),strict=True):
                order=json.loads(line)
                item=prefixes(order,list(map(decode,wire[at:at+n].tolist())),constants)
                at+=n
                rows+=1
                decisions.extend([len(order['spans'])]*(1+len(item['blocks'])))
                targets += sum(len(t['refs']) for t in item['blocks'])
                published += sum(len(t['labels']) for t in item['blocks'])
                proc.stdin.write(encode(item)+b'\n')
            proc.stdin.close()
            assert proc.wait()==0
        assert at==len(wire) and rows==len(lens) and len(decisions)==np.count_nonzero(sizes[wire]==1)
        counts=np.asarray(decisions,dtype=np.int32)
        assert data.tell()==4*len(counts)+FEATURE.itemsize*int(counts.sum())
        data.seek(0)
        # Unframe variable-length rows without padding whole packs to the
        # widest message. Each record starts with its visible address count.
        feature=np.empty(int(counts.sum()),dtype=FEATURE)
        view=memoryview(feature).cast('B')
        start=0
        for n in decisions:
            assert int.from_bytes(data.read(4),'little')==n
            stop=start+n*FEATURE.itemsize
            if stop>start:assert data.readinto(view[start:stop])==stop-start
            start=stop
        assert start==len(view) and not data.read(1)
    assert np.isfinite(feature['x']).all() and np.all(feature['tokens']<=BINS)
    assert (feature['id']>=constants).all()
    return counts, feature, dict(rows=rows,choices=len(counts),occurrences=len(feature),
        empty=int(np.count_nonzero(counts==0)),maxOptions=max(decisions,default=0),
        referenced=targets,published=published,packed=meta['packed'],coordinates=meta['coordinates'])
