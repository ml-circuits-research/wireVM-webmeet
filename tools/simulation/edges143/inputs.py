"""Materialize only the observed prefix and occurrence coordinates for each policy choice."""
import numpy as np
import torch

from edges143.prepare import dest
from roles103.registry import digest


def load(folder,record):
    path=folder/'arrays.npz'
    assert digest(path)==record['cache']
    with np.load(path,allow_pickle=False) as data:
        arrays={key:data[key] for key in data.files}
    assert sum(x.nbytes for x in arrays.values())==record['cpuBytes']
    assert len(arrays['step_ptr'])==record['rows']+1 and arrays['step_ptr'][-1]==record['choices']
    assert len(arrays['dynamic_ptr'])==record['choices']+1
    for key,v in record['counts'].items():
        assert len(arrays[key])==arrays[key+'_ptr'][-1]==v
    return arrays


def offsets(lengths):
    return np.cumsum(lengths,dtype=np.int64)-lengths


def expand(lengths):
    owners=np.repeat(np.arange(len(lengths)),lengths)
    return owners,np.arange(len(owners))-offsets(lengths)[owners]


def section(data,key,ids):
    ptr=data[key+'_ptr']
    starts=ptr[ids]
    lengths=ptr[ids+1]-starts
    who,ordinal=expand(lengths)
    return data[key][starts[who]+ordinal],who,ordinal,lengths


def feed(data,ids,within,which,size,device):
    """Batch samples can repeat. No outcome of a future event enters its own decision."""
    objects,row,unit,length=section(data,'addr',ids)
    occ,orow,_,mlen=section(data,'occ',ids)
    # All source positions are local to an observed reading. The occurrence
    # pair map does not encode the requested relation in either direction.
    uid=offsets(length)[orow]+occ['index']
    m0=offsets(mlen)
    owners,linear=expand(mlen*mlen)
    widths=mlen[owners]
    oi=m0[owners]+linear//widths
    oj=m0[owners]+linear%widths
    # Logarithmic spacing (signed gap in entries) is independent of the
    # number of positions allowed by the model. int32 offsets need 32 bits.
    lo=occ['a'].astype(np.int64)
    hi=occ['b'].astype(np.int64)
    fwd=(lo[oj]>=hi[oi])
    rev=(lo[oi]>=hi[oj])
    gap=np.maximum(0,np.maximum(lo[oj]-hi[oi],lo[oi]-hi[oj]))
    bucket=np.where(fwd|rev,1+np.floor(np.log2(1+gap)).astype(np.int64)+32*rev,0)
    assert len(bucket)==0 or bucket.max()<=64
    pairs=length**2
    p0=offsets(pairs)
    group=p0[owners]+length[owners]*occ['index'][oi]+occ['index'][oj]
    # Dynamic tables are segmented by decision, even within a single row.
    address,row_choice,local,n=section(data,'dynamic',which)
    assert np.array_equal(n,length[within])
    assert (not len(ids) or (which>=data['step_ptr'][ids[within]]).all() and
            (which<data['step_ptr'][ids[within]+1]).all())
    d0=offsets(n)
    index=offsets(length)[within[row_choice]]+local
    issued,issued_at,_,_=section(data,'edge',which)
    alias,alias_at,_,_=section(data,'alias',which)
    # Normalize each pointer across its possible origins. In particular a
    # named object may have both its title and a previous lookup phrase.
    owners=np.r_[row_choice,alias_at]
    key=np.r_[objects[index].astype(np.int64),alias[:,0].astype(np.int64)]
    assert np.all(key<size)
    physical=owners*size+key
    local_id=np.r_[np.arange(len(index)),d0[alias_at]+alias[:,1]]
    fraction=1/np.bincount(physical)[physical].astype(np.float32)
    # Use a physical address itself only when it maps unambiguously.
    # The general contribution above always retains all alternatives.
    unique=np.flatnonzero(fraction==1)
    inverse=np.full(len(which)*size,-1,dtype=np.int64)
    inverse[physical[unique]]=local_id[unique]-d0[owners[unique]]
    powner,code=expand(n*n)
    starts=offsets(n*n)
    visible=p0[within[powner]]+code
    left=d0[powner]+code//n[powner]
    right=d0[powner]+code%n[powner]
    seen=starts[issued_at]+n[issued_at]*issued[:,0]+issued[:,1]
    assert (seen<starts[issued_at]+n[issued_at]**2).all()
    def tensor(array,typ=torch.long):
        return torch.as_tensor(np.ascontiguousarray(array),device=device,dtype=typ)
    return dict(size=size,batch=len(which),units=len(objects),pairs=int(pairs.sum()),
        x=tensor(occ['x'],torch.float32),words=tensor(occ['words']),uid=tensor(uid),
        oi=tensor(oi),oj=tensor(oj),bucket=tensor(bucket),group=tensor(group),
        step=tensor(row_choice),visible=tensor(visible),index=tensor(index),
        history=tensor(address,torch.float32),powner=tensor(powner),left=tensor(left),right=tensor(right),
        seen=tensor(seen),start=tensor(starts),n=tensor(n),owners=tensor(owners),
        local=tensor(local_id),ordinal=tensor(local_id-d0[owners]),physical=tensor(physical),
        inverse=tensor(inverse.reshape(len(which),size)),fraction=tensor(fraction))
