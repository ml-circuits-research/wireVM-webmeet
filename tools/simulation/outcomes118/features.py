"""Numeric execution prefixes. No words, object IDs, operation names or target arguments."""
from dataclasses import dataclass

import numpy as np

VERSION = 'visible-outcome-reference.v1'


def offsets(lengths):
    return np.cumsum(lengths,dtype=np.int64)-lengths


def expand(lengths):
    index = np.repeat(np.arange(len(lengths)),lengths)
    return index,np.arange(len(index))-offsets(lengths)[index]


def events(wire,lens,sizes,offset,edges,constants):
    # The ordinary encoder gives a choose token exactly one feature.
    # Every stored/input/returned wire has a type, source and address.
    assert len(wire)==lens.sum() and (wire>0).all() and (lens>0).all()
    if not len(lens):
        return (np.array([],np.int64),)*5
    starts = offsets(lens)
    markers = np.flatnonzero(sizes[wire]==1)
    row = np.searchsorted(starts,markers,side='right')-1
    assert np.array_equal(markers[np.r_[np.flatnonzero(np.diff(row)),len(row)-1]],starts+lens-1)
    # Completed operation i published all wires strictly between choices i and i+1.
    lengths = np.where(np.diff(row)==0,np.diff(markers)-1,0)
    producer,ordinal = expand(lengths)
    absolute = markers[producer]+1+ordinal
    event = wire[absolute]
    assert (sizes[event]>=3).all()
    address = absolute-starts[row[producer]]+constants
    owner,j = expand(offset[event+1]-offset[event])
    target,role = edges[offset[event[owner]]+j].T
    assert (role>=0).all() and (target>=0).all()
    # 0 means the address was produced. The inherited unknown role and
    # known role indices take 1 and above. No guesses about unnamed roles.
    published = np.concatenate((producer,producer[owner]))
    targets = np.concatenate((address,target))
    roles = np.concatenate((np.zeros(len(event),np.int32),role+1))
    # An emitted address or reference appears only at subsequent choices
    # of the same request. Nothing in this calculation reads a later target.
    ends = np.cumsum(np.bincount(row))
    repeat = ends[row[published]]-1-published
    item,dist = expand(repeat)
    when = published[item]+dist+1
    assert (row[when]==row[published[item]]).all()
    assert (targets[item]<constants+markers[when]-starts[row[when]]).all()
    return markers,when,targets[item],roles[item],dist+1


def coordinates(event):
    _,_,_,roles,lag = event
    if not len(roles):
        return set()
    stride = int(lag.max())+1
    return {divmod(int(n),stride) for n in np.unique(roles*stride+lag)}


def vocabulary(pairs):
    # Each role has an order-independent use count in addition to the
    # exact observed distances. Longer histories still use the count.
    return sorted(pairs|{(role,0) for role,_ in pairs})


def remap(edges,roles):
    table = {int(r):i+1 for i,r in enumerate(roles)}
    keys,idx = np.unique(edges[:,1],return_inverse=True)
    converted = edges.copy()
    converted[:,1] = np.array([table.get(int(r),0) for r in keys],dtype=np.int32)[idx]
    return converted


@dataclass
class Prefixes:
    start: np.ndarray
    size: np.ndarray
    columns: np.ndarray

    def take(self,indices):
        row,j = expand(self.size[indices])
        x = self.columns[self.start[indices[row]]+j]
        return np.column_stack((row,x))


def compress(event,coordinates):
    markers,when,target,roles,lag = event
    n = len(markers)
    if not len(when):
        zero = np.zeros(n,np.int64)
        return Prefixes(zero,zero,np.empty((0,3),np.int32))
    shape = max(int(roles.max()),max(r for r,_ in coordinates))+1,max(int(lag.max()),max(d for _,d in coordinates))+1
    lookup = np.full(shape,-1,np.int32)
    for i,(role,distance) in enumerate(coordinates):
        lookup[role,distance] = i
    sizes = np.bincount(when,minlength=n)
    columns = np.column_stack((target,lookup[roles,0],lookup[roles,lag])).astype(np.int32)
    return Prefixes(offsets(sizes),sizes,columns[np.argsort(when,kind='stable')])


def select(batch,coordinates):
    # A frozen score refit retains just one supervised target per selected
    # scene. The actual choose markers still include its complete prefix.
    event = events(batch.wire,batch.lens,batch.sizes,batch.offset,batch.edges,batch.constants)
    markers = event[0]
    chosen = batch.starts[batch.gold[:,0]]+batch.gold[:,1]
    locations = np.searchsorted(markers,chosen)
    assert np.array_equal(markers[locations],chosen)
    packed = compress(event,coordinates)
    return Prefixes(packed.start[locations],packed.size[locations],packed.columns)
