"""Training only. Join archived labels to verified edges143 arrays after feature preparation."""
import numpy as np

from nodes146.audit import SCHEDULE, VERSION, methods
from roles103.registry import digest, lineage, read, runs, subpath


def directory(tag):
    if not __debug__ or not tag.isalnum():
        raise ValueError('Checks must be enabled and tags alphanumeric')
    return runs/'nodes146'/tag


def index(expected_sha256, tag='a'):
    """Require a caller-pinned manifest. Never derive the expected digest from the candidate."""
    path = directory(tag)/'manifest.json'
    assert digest(path) == expected_sha256
    doc = read(path)
    assert doc['version'] == VERSION and doc['methods'] == methods()
    schedule = lineage/'sketch127/schedule.json'
    assert digest(schedule) == SCHEDULE == doc['schedule']
    sources = read(schedule)['sources']
    assert list(doc['packs']) == list(sources)
    for key, pack in doc['packs'].items():
        assert pack['key'] == key
        assert all(pack[k] == sources[key][k] for k in ('rows','trace'))
        assert pack['weights'] == sources[key].get('weights')
    return doc['packs']


def convert(data, lab, gold):
    """Use the pre-existing candidate order. A missing positive is a hard alignment error."""
    steps = lab['steps']
    assert np.array_equal(steps,data['step_ptr'])
    assert np.array_equal(steps[1:]-1,np.flatnonzero(gold[:,2]==0))
    assert np.array_equal(lab['markers'],gold[:,1])
    row = np.repeat(np.arange(len(steps)-1),np.diff(steps))
    assert np.array_equal(row,gold[:,0])
    width = np.diff(data['addr_ptr'])[row]
    assert np.array_equal(width,np.diff(data['dynamic_ptr']))
    ptr, cells = lab['offsets'], lab['cells']
    assert len(ptr)==len(row)+1 and ptr[0]==0 and ptr[-1]==len(cells)
    assert (np.diff(ptr)>=0).all()
    decision = np.repeat(np.arange(len(row)),np.diff(ptr))
    assert np.all((cells>=0)&(cells<width[decision]))
    assert np.array_equal(data['addr'][data['addr_ptr'][row[decision]]+cells],lab['addresses'])
    assert (lab['drawn']>=decision).all() and (lab['drawn']<steps[row[decision]+1]).all()
    assert np.array_equal(gold[lab['drawn'],3],lab['addresses'])
    active = lab['active'].astype(bool)&lab['opmask'].astype(bool)
    safe = lab['safe_negative'].astype(bool)
    assert not np.any(safe & (~active | (lab['unknown']>0) | (lab['other']>0)
                             | lab['fragment'][row].astype(bool) | (width==0)))
    return dict(cells=cells,ptr=ptr,safe=safe,active=active,steps=steps,width=width,
                next_local=lab['next_local'])


def load(key, meta, data, gold, feature_sha256, tag='a'):
    """Pass the validated feature cache digest that edges143.inputs.load just checked."""
    assert meta['key'] == key and meta['features'] == feature_sha256
    path = subpath(directory(tag),key)/'nodes.npz'
    assert digest(path) == meta['cache']
    with np.load(path,allow_pickle=False) as z:
        lab = {k:z[k] for k in z}
    return convert(data,lab,gold)


def select(lab, which):
    """Sparse batch membership in observed-address order, including repeated sample indices.

    For decision i the local interval in the flattened logits starts at start[i].
    owner and cells index unique, supervised positives only. safe allows all
    other current-address cells in the same prefix to be labelled negative.
    Empty positive lists do not imply a null target without safe.
    """
    which = np.asarray(which)
    if which.ndim != 1 or (which.size and which.dtype.kind not in 'iu'):
        raise ValueError('Expected a vector of decision indices')
    assert ((which>=0)&(which<len(lab['active']))).all()
    which = which.astype(np.int64,copy=False)
    n = lab['width'][which].astype(np.int64,copy=False)
    active = lab['active'][which] & (n>0)
    safe = lab['safe'][which]
    assert not (safe&~active).any()
    start = np.cumsum(n,dtype=np.int64)-n
    lo, hi = lab['ptr'][which], lab['ptr'][which+1]
    lens = (hi-lo)*active
    owner = np.repeat(np.arange(len(n)),lens)
    pos = np.arange(len(owner))-(np.cumsum(lens)-lens)[owner]
    local = lab['cells'][lo[owner]+pos]
    assert ((local>=0)&(local<n[owner])).all()
    # A deleted then recreated name is still one membership vote in the prefix.
    cells = start[owner]+local
    _,first = np.unique(cells,return_index=True)
    take = np.sort(first)
    owner,cells = owner[take],cells[take]
    num = np.bincount(owner,minlength=len(n))
    next_local = np.where(active,lab['next_local'][which],-1)
    assert not (safe & ((num>0)!=(next_local>=0))).any()
    return dict(owner=owner,cells=cells,num=num,safe=safe,active=active,n=n,start=start,
                next_local=next_local,null=safe&(num==0))
