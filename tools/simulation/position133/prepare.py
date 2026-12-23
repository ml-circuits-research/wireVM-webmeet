"""Cache per-address coordinates outside the packed execution memory."""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from position133.features import extract, WIDTH, VERSION
from roles103.registry import read, token, root, runs, digest, encode, lineage

training='paths100'
receipt='a04c4175d2e73f6dc3804d7051e892085a5e3c7820c0cbe4cc8701f0195e58a7'
sources=runs/'spans132/a'
dest=Path('/dev/shm/webmeet-position133')


def immutable(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    h = sha256(data).hexdigest()
    if path.exists():
        assert digest(path)==h,str(path)
    else:
        with path.open('xb') as f:f.write(data)
    return h


def methods():
    paths=[here/name for name in ('geometry.mjs','cache.mjs','features.py','prepare.py')]
    paths.extend([here.parent/'progress122/features.py',here.parent/'quantity100/patch.py'])
    return {str(p.relative_to(root)):digest(p) for p in paths}


def indices(lengths):
    return np.r_[0,np.cumsum(lengths)].astype(np.int32)


def fold(counts,features):
    # Adjacent prefixes may use identical tables, but each query
    # keeps its own row. Deduplicate only equal static rows.
    sizes=indices(counts)
    assert sizes[-1]==len(features) and features['x'].shape==(len(features),WIDTH)
    starts=np.flatnonzero(np.r_[True,counts[1:]!=counts[:-1]]) if len(counts) else []
    original=np.ones(len(counts),dtype=bool)
    for i in range(1,len(counts)):
        a,b,c=sizes[i-1:i+2]
        if b-a==c-b and np.array_equal(features['id'][a:b],features['id'][b:c]) and \
            np.array_equal(features['tokens'][a:b],features['tokens'][b:c]) and \
            np.array_equal(features['x'][a:b,:48],features['x'][b:c,:48]):
            original[i]=False
    headers=indices(counts[original])
    lookup=headers[np.cumsum(original)-1] if len(original) else headers[:-1]
    unique=np.repeat(original,counts)
    assert (original[starts]).all()
    assert len(lookup)==len(counts)
    assert (features['id']<2**16).all()
    return dict(start=sizes,lookup=lookup,addr=features['id'][unique].astype(np.uint16),
                tokens=features['tokens'][unique],static=features['x'][unique,:48],
                prefix=features['x'][:,48:].copy())


def main(args):
    src=sources/(training+'.json')
    assert digest(src)==receipt and args.tag.isalnum()
    raw=read(src)
    assert raw['selection']==digest(lineage/training/'schedule.json')
    assert all(digest(root/k)==v for k,v in raw['code'].items())
    index=read(lineage/training/'schedule.json')
    assert list(index['sources'])==list(raw['packs'])
    script=methods()
    keys=list(raw['packs'])
    if args.smoke:
        keys=['mass38/paths100-whole-0',keys[0]]
    assert 0<=args.part<args.stride
    for key in keys[args.part::args.stride]:
        row=raw['packs'][key]
        counts,a,proof=extract(key,row,sources/row['file'])
        assert proof['rows']==index['sources'][key]['rows']
        cols=fold(counts,a)
        del a
        stream=BytesIO()
        np.savez_compressed(stream,**cols)
        d=dest/args.tag/key
        proof.update(version=VERSION,methods=script,source=receipt,
                     cache=immutable(d/'arrays.npz',stream.getbuffer()),
                     cpuBytes=sum(v.nbytes for v in cols.values()),optionRows=len(cols['static']))
        immutable(d/'proof.json',encode(proof)+b'\n')
        print(key,proof['choices'],proof['occurrences'],proof['referenced'],
              proof['published'],proof['cpuBytes'],proof['cache'])
        del cols,stream
    assert script==methods()


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('part',type=int)
    cli.add_argument('stride',type=int)
    cli.add_argument('--smoke',action='store_true')
    main(cli.parse_args())
