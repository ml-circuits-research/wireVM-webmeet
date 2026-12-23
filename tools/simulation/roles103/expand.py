"""Strict continuation hooks for training and archive verification."""
from pathlib import Path

import numpy as np

if __package__:
    from .registry import digest, read, token, validate, lineage, subpath, runs, version
else:
    from registry import digest, read, token, validate, lineage, subpath, runs, version


def registry(path, expected, specs, *, rehash=True):
    """Require a receipt for exactly the training rows and physical arrays used."""
    assert digest(Path(path)) == expected
    doc = validate(read(path))
    prior = subpath(lineage, doc['stage'])/'schedule.json'
    assert digest(prior) == doc['schedule']
    assert specs['parents'][doc['mode']] == doc['parent']
    assert token(specs['sources']) == doc['sources'] and specs['rows'] == doc['rows']
    assert list(specs['sources']) == list(doc['packs'])
    if rehash:
        for key, proof in doc['packs'].items():
            folder = subpath(runs, key)
            assert digest(folder/'input4.npz') == proof['packed'], key
            assert digest(folder/'input4.json') == proof['header'], key
            assert digest(folder/'input4.jsonl') == proof['trace'], key
    return doc


def rows(table, count):
    """Append independent exact copies of both directions of the shared key."""
    assert count >= 0 and len(table.shape) == 2 and len(table) >= 2
    if isinstance(table, np.ndarray):
        return np.concatenate((table, np.tile(table[:2], (count, 1))), axis=0)
    data = table.detach()
    extra = data.new_empty((len(data)+2*count, data.shape[1]))
    extra[:len(data)].copy_(data)
    if count:
        extra[len(data):].view(count, 2, data.shape[1]).copy_(data[:2].expand(count, -1, -1))
    return extra


def inherit(doc, info, state, parent_hash):
    """Run before constructing Batches or instantiating the policy."""
    validate(doc)
    assert parent_hash == doc['parent'] and info['mode'] == doc['mode']
    assert info['roles'] == doc['before'] and info['dataset'] == doc['dataset']
    table = state['messages.weight']
    assert tuple(table.shape) == (2*(len(info['roles'])+1), doc['width'])
    new = rows(table, len(doc['added']))
    assert tuple(new.shape) == (2*(len(doc['roles'])+1), doc['width'])
    header = {k: v for k, v in info.items() if k != 'tensors'}
    return {**header, 'roles':list(doc['roles'])}, {**state, 'messages.weight':new}


def binding(doc):
    """Carry this record unchanged in the joint simulation metadata."""
    validate(doc)
    return dict(version=version, roles=token(doc['roles']), parent=doc['parent'],
                registry=token(doc), inherited=len(doc['before']), added=len(doc['added']))


def verify_export(doc, info):
    """Check the published shape and ordering, including post-calibration files."""
    validate(doc)
    joint = info['simulation'].get('joint', info['simulation'])
    assert joint['graphRoles'] == binding(doc) and joint['source'] == doc['parent']
    assert info['mode'] == doc['mode'] and info['roles'] == doc['roles']
    assert info['tensors']['messages.weight']['shape'] == [2*(len(doc['roles'])+1), doc['width']]
