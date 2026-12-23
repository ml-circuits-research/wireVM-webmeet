"""Translate pre-verified arrow labels to directed loss targets, never policy inputs."""
from pathlib import Path
import numpy as np

from roles103.registry import digest, read, lineage, runs

PROOF='0976316ccaf8a22d63177059916c19fd022dc541f6984b6f83795f9fc475ecc6'
bindings=runs/'bindings141/a'


def index():
    file=lineage/'bindings141/manifest.json'
    assert digest(file)==PROOF==digest(bindings/'manifest.json')
    return read(file)['packs']


def convert(data,lab):
    steps=lab['steps']
    assert np.array_equal(steps,data['step_ptr'])
    samples=len(steps)-1
    decisions=steps[-1]
    rows=np.repeat(np.arange(samples),np.diff(steps))
    n=np.diff(data['addr_ptr'])
    a=data['addr']
    # Use address identity, never a lexical comparison. Repeated occurrences
    # already share one offered literal, including ambiguous overlapping spans.
    addr_rows=np.repeat(np.arange(samples),n)
    scale=int(a.max(initial=0))+1
    key=addr_rows*scale+a
    ix=np.argsort(key)
    ordered=key[ix]
    assert np.all(ordered[1:]>ordered[:-1])
    owner=np.repeat(np.arange(decisions),np.diff(lab['offsets']))
    assert len(owner)==len(lab['pairs'])
    episode=rows[owner]
    values=lab['pairs'].astype(np.int64)
    assert not len(values) or (len(a) and values.min()>=0 and values.max()<scale)
    target=episode[:,None]*scale+values
    loc=np.searchsorted(ordered,target)
    # A missing covered address is an alignment failure. Never turn it into
    # a negative sample or silently drop it.
    assert (loc<len(ordered)).all() and np.array_equal(ordered[loc],target)
    pair=ix[loc]-data['addr_ptr'][episode,None]
    assert ((pair>=0)&(pair<n[episode,None])).all()
    cell=pair[:,0]*n[episode]+pair[:,1]
    active=lab['active'].astype(bool)&lab['opmask'].astype(bool)
    safe=lab['safe_negative'].astype(bool)
    assert not np.any(safe&~active) and not np.any(safe&(lab['unknown']>0))
    assert not np.any(safe&(lab['other']>0))
    assert len(cell)==len(lab['drawn']) and (lab['drawn']>=owner).all()
    assert np.array_equal(np.diff(data['dynamic_ptr']),n[rows])
    assert not len(cell) or cell.max()<=np.iinfo(np.int32).max
    return dict(cells=cell.astype(np.int32),ptr=lab['offsets'],safe=safe,active=active,
                steps=steps)


def load(key,meta,data,gold):
    path=bindings/key/'relations.npz'
    assert digest(path)==meta['cache']
    with np.load(path,allow_pickle=False) as lab:
        assert np.array_equal(lab['markers'],gold[:,1])
        assert np.array_equal(lab['steps'][1:]-1,np.flatnonzero(gold[:,2]==0))
        return convert(data,lab)
