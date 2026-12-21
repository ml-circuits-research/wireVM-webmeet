"""Chunk-local tensors for the packed, verified training boards.

    codec = RaggedCodec(header, info["roles"])
    # Construct the policy with codec.roles. Keep the old messages.weight
    # prefix including its two padding rows. Initialise only the new suffix.
    chunk = codec.pack(rows)
    batch = chunk.batch(idx, device)
    model.world_lengths = torch.as_tensor(chunk.world[idx], device=device)[batch[3]]
    model.shared_prefix = int(chunk.world[idx].min())

Use ragged_embed as the policy's embed method with the normal objective.
Layout roles are reserved once per run. Never infer their indices per chunk.
Only the active chunk owns a symbol table. Terms use flat, unpadded storage.
"""
import json
import numpy as np
import torch
from torch.nn import functional as F


def sum_terms(weight, terms, count):
    """Lengths include the padding symbol, whose term index is zero."""
    offsets = count.cumsum(0) - count
    return F.embedding_bag(terms, weight, offsets, mode='sum', padding_idx=0)


def ragged_embed(self, vectors, terms, count):
    """EditorPolicy.embed with one flat table of learned term indices.

    Integer bundles and counts match the encoder exactly. Different orders of
    floating-point summation can cause roundoff in the embedding sum.
    """
    words = sum_terms(self.words.weight, terms, count)
    n = count.float().rsqrt().unsqueeze(-1)
    return self.start(self.lexical(words*n) + self.bundle(vectors.float()*n))


def _seed(text):
    h = 2166136261
    for byte in text.encode('utf-8'):
        h = ((h ^ byte) * 16777619) & 0xffffffff
    return h or 1


def layout_roles(positions):
    """The exact encoder.mjs role seed for repeated draw.layout order slots."""
    # Every node on these boards has a handle and a view. Edges and other
    # state occupy more slots, so this bound also covers the largest layout.
    roles = [_seed('r["draw.layout","order","ref",'+str(i)+']')
             for i in range(positions//2)]
    if len(set(roles)) != len(roles):
        raise ValueError('Ambiguous layout role')
    return roles


def expanded_roles(parent_roles, positions):
    """Stable append-only expansion. Message row pair 0 stays reserved."""
    base = [int(role) for role in parent_roles]
    known = set(base)
    if len(known) != len(base) or any(r <= 0 or r > 0xffffffff for r in known):
        raise ValueError('Invalid parent role table')
    return base + [role for role in layout_roles(positions) if role not in known]


def atom_bytes(seeds, dim):
    """Vectorised unsigned JS atomBytes. Zero is the padding atom."""
    if dim <= 0 or dim % 32:
        raise ValueError('Expected complete 32-bit words')
    seeds = np.asarray(seeds, dtype=np.uint32).reshape(-1, 1)
    salts = np.arange(1, dim//32 + 1, dtype=np.uint32) * np.uint32(0x9e3779b9)
    words = seeds ^ salts
    words ^= words >> 16
    words *= np.uint32(0x7feb352d)
    words ^= words >> 15
    words *= np.uint32(0x846ca68b)
    words ^= words >> 16
    words[seeds[:, 0] == 0] = 0
    return words.astype('<u4', copy=False).view(np.uint8)


def bind(pairs, sizes, dim):
    """Exact signed bundles from packed bits, without a terms × dim table.

    Within each equal-length block, XOR is one at signed disagreements.
    The sum is the number of valid pairs minus twice the disagreement count.
    Both the XOR scratch and the unpacked bytes are bounded independently of
    the number of symbols in the chunk.
    """
    if sizes.min() < 1 or sizes.max() > np.iinfo(np.int16).max:
        raise ValueError('Invalid signed bundle length')
    seeds, inv = np.unique(pairs[:, :2].reshape(-1), return_inverse=True)
    roles, values = inv.reshape(-1, 2).T
    bits = atom_bytes(seeds, dim)
    valid = (pairs[:, 0] != 0) & (pairs[:, 1] != 0)
    dtype = np.int8 if sizes.max() <= 127 else np.int16
    vectors = np.empty((len(sizes), dim), dtype)
    starts = np.cumsum(sizes) - sizes
    for width in np.unique(sizes):
        rows = np.flatnonzero(sizes == width)
        span = np.arange(width)
        step = max(1, 8192 // int(width))
        for i in range(0, len(rows), step):
            selection = rows[i:i+step]
            ix = starts[selection, None] + span
            xor = bits[roles[ix]] ^ bits[values[ix]]
            mask = valid[ix]
            xor[~mask] = 0
            different = np.unpackbits(xor, axis=2, bitorder='little').sum(axis=1, dtype=np.int16)
            vectors[selection] = mask.sum(axis=1, dtype=np.int32)[:, None] - 2*different.astype(np.int32)
    return vectors


class RaggedCodec:
    """One codec per mode. Supply the header from that mode's gzip stream."""

    def __init__(self, header, parent_roles):
        self.menu = menu = header['config']
        self.roles = expanded_roles(parent_roles, menu['positions'])
        self.role_ids = {k: i+1 for i, k in enumerate(self.roles)}
        self.constants = ['[0,[[0,0,0]],[]]', *header['constants']]
        if len(set(self.constants)) != len(self.constants) or len(self.constants) != menu['constants']+1:
            raise ValueError('Invalid constant table')
        self.stride = 3 + max(map(len, menu['slots']))

    def pack(self, rows):
        """Encode a bounded iterable of independent, single-example records."""
        table = {key:i for i, key in enumerate(self.constants)}
        lens, world, indices, ids, gold = [], [], [], [], []
        for i, row in enumerate(rows):
            n, = row['lens']
            w = row['worldCount']
            if not 0 < w < n <= self.menu['positions'] or len(row['ids']) != n:
                raise ValueError('Invalid sequence or world length')
            local = np.fromiter((table.setdefault(s, len(table)) for s in row['symbols']), np.int32)
            wire = np.asarray(row['ids'], dtype=np.int32)
            if wire.min() < 0 or wire.max() >= len(local):
                raise ValueError('Invalid local symbol index')
            labels = np.array(row['gold'], dtype=np.int32)
            if (labels.ndim != 2 or labels.shape[1] != self.stride or
                np.any(labels[:, 0] != 0) or labels[-1, 1] != n-1 or
                labels[0, 1] < w or np.any(np.diff(labels[:, 1]) <= 0) or
                labels[-1, 2] != 0 or np.any(labels[:-1, 2] <= 0) or
                np.any(labels[:, 2] >= len(self.menu['ops']))):
                raise ValueError('Invalid decision sequence')
            pointers = labels[:, 3:]
            if (np.any(pointers < -1) or
                    np.any(pointers >= self.menu['constants']+labels[:, 1:2])):
                raise ValueError('Argument references a future wire')
            labels[:, 0] = i
            ids.append(local[wire])
            lens.append(n)
            world.append(w)
            indices.append(row['index'])
            gold.append(labels)
        if not indices:
            raise ValueError('Empty chunk')
        return Chunk(self, indices, table, lens, world, ids, gold)


class Chunk:
    """Torch-compatible board batch, with all large intermediates on CPU."""

    def __init__(self, codec, indices, table, lens, world, ids, gold):
        self.constants = codec.menu['constants']
        self.indices = np.asarray(indices, dtype=np.int64)
        self.lens = np.asarray(lens, dtype=np.int32)
        self.world = np.asarray(world, dtype=np.int64)
        self.starts = np.cumsum(self.lens) - self.lens
        self.wire = np.concatenate(ids)
        self.gold = np.concatenate(gold)
        self.actions = np.fromiter(map(len, gold), np.int32)
        self.before = np.cumsum(self.actions) - self.actions
        self.sizes = np.empty(len(table), np.int32)
        self.types = np.empty(len(table), np.int32)
        self.offset = np.zeros(len(table)+1, np.int64)
        triples, blocks, links = [], [], []
        for i, symbol in enumerate(table):
            kind, feature, edge = json.loads(symbol)
            self.types[i] = kind
            self.sizes[i] = len(feature)
            triples.extend(feature)
            links.extend(edge)
            self.offset[i+1] = len(links)
            if len(triples) >= 32768:
                blocks.append(np.asarray(triples, dtype=np.uint32))
                triples.clear()
        if triples:
            blocks.append(np.asarray(triples, dtype=np.uint32))
        pairs = np.concatenate(blocks)
        del blocks, triples
        if pairs.shape != (self.sizes.sum(), 3) or pairs[:, 2].max() >= codec.menu['bins']:
            raise ValueError('Invalid encoded terms')
        try:
            self.edges = np.asarray([(dest, codec.role_ids[code]) for dest, code in links],
                                    dtype=np.int32).reshape(-1, 2)
        except KeyError as e:
            raise ValueError(f'Undeclared role {e.args[0]} in packed stream') from e
        if len(self.edges) and self.edges[:, 0].min() < 0:
            raise ValueError('Negative reference')
        self.terms = pairs[:, 2].astype(np.int32)
        self.term_start = np.cumsum(self.sizes) - self.sizes
        # The public origin field is the second triple of every ordinary
        # circuit wire. Only the contiguous state prefix belongs in memory.
        state = np.zeros(len(table), dtype=bool)
        normal = self.sizes > 1
        state[normal] = pairs[self.term_start[normal]+1, 1] == _seed('vstate')
        if not np.array_equal(state[self.wire], np.arange(len(self.wire)) <
                              np.repeat(self.starts+self.world, self.lens)):
            raise ValueError('Incorrect worldCount for state prefix')
        self.vectors = bind(pairs, self.sizes, codec.menu['dim'])

    def batch(self, idx=None, device='cpu'):
        """Return the Batches.batch tuple with a flat learned-term buffer."""
        if idx is None:
            idx = np.arange(len(self.lens))
        idx = np.asarray(idx, dtype=np.int64)
        if idx.ndim != 1 or not len(idx) or idx.min() < 0 or idx.max() >= len(self.lens):
            raise ValueError('Invalid batch indices')

        def tensor(x):
            return torch.as_tensor(x, dtype=torch.long, device=device)

        S = self.constants
        n = self.lens[idx]
        grid = np.arange(n.max())
        ids = self.wire[np.where(grid < n[:, None], self.starts[idx, None]+grid, 0)]
        ids[grid >= n[:, None]] = 0
        keys, inverse = np.unique(np.concatenate([np.arange(S+1), ids.ravel()]), return_inverse=True)
        inverse = inverse[S+1:].reshape(ids.shape)
        kinds = np.concatenate([np.broadcast_to(self.types[1:S+1], (len(idx), S)), self.types[ids]], axis=1)
        length = self.actions[idx]
        row, j = np.where(np.arange(length.max()) < length[:, None])
        labels = self.gold[self.before[idx[row]] + j]

        # Gather only the exact slices for symbols used by this batch.
        size = self.sizes[keys]
        starts = self.term_start[keys] - (size.cumsum()-size)
        terms = self.terms[np.repeat(starts, size)+np.arange(size.sum())]
        encoded = (torch.as_tensor(self.vectors[keys], device=device), tensor(terms), tensor(size))

        # One graph per decision. Keep historical Batches flattening and
        # physical addresses, including catalog wires and hidden future steps.
        width = S+ids.shape[1]
        count = S+labels[:, 1]
        wires = np.empty((len(row), width), np.int32)
        wires[:, :S] = np.arange(1, S+1)
        wires[:, S:] = ids[row]
        wires[np.arange(width) >= count[:, None]] = 0
        offset = self.offset[wires]
        lengths = (self.offset[wires+1]-offset).reshape(-1)
        ix = np.flatnonzero(lengths)
        length = lengths[ix]
        src = np.repeat(ix, length)
        edges = np.repeat(offset.ravel()[ix]-(length.cumsum()-length), length)+np.arange(len(src))
        dest, role = self.edges[edges].T
        if np.any(dest >= count[src//width]):
            raise ValueError('Reference to a future result')
        graph = tensor(np.stack((src, dest+src//width*width, role)))
        return encoded, (tensor(inverse), graph), tensor(kinds), tensor(row), tensor(labels)
