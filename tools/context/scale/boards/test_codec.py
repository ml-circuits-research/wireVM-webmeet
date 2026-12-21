"""CPU-only codec checks. No model, policy, reader, training or fitted weights."""
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
import zipfile

os.environ['CUDA_VISIBLE_DEVICES'] = ''
os.environ['OMP_NUM_THREADS'] = '1'
os.environ['OPENBLAS_NUM_THREADS'] = '1'
import numpy as np
import torch
from torch.nn import functional as F

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT/'models'))
sys.path.insert(0, str(HERE))
from common.training import batches
from codec import RaggedCodec, atom_bytes, bind, layout_roles, sum_terms

JS = """
import {atomBytes,seed} from './models/common/encoder.mjs'
import {createInterface} from 'node:readline'
for await(const line of createInterface({input:process.stdin})){
  const {seeds,count}=JSON.parse(line)
  if(count){
    console.log(JSON.stringify(Array.from({length:count},(_,i)=>
      seed('r'+JSON.stringify(['draw.layout','order','ref',i])))))
  }else console.log(JSON.stringify(Buffer.concat(seeds.map(k=>atomBytes(k,1024))).toString('base64')))
}
"""


def pilot(mode):
    with gzip.open(ROOT/'runs/board-cost-v1'/(mode+'.jsonl.gz'), 'rt') as f:
        header = json.loads(next(f))
        rows = list(map(json.loads, f))
    with zipfile.ZipFile(ROOT/f'runs/editor-full-{mode}-1/{mode}-pass1.zip') as z:
        roles = json.loads(z.read('manifest.json'))['roles']
    return RaggedCodec(header, roles), rows, roles


def reference(js, codec, rows):
    # Rebuild the original dense Batches arrays independently, only on
    # the bounded test slice. The JS encoder supplies its own atom bytes.
    keys = {s:i for i,s in enumerate(codec.constants)}
    wires, labels = [], []
    for j, item in enumerate(rows):
        lookup = [keys.setdefault(symbol, len(keys)) for symbol in item['symbols']]
        wires.extend(lookup[i] for i in item['ids'])
        labels.extend([j, *gold[1:]] for gold in item['gold'])
    kinds, offsets, sizes, edges, features = [], [0], [], [], []
    for symbol in keys:
        kind, terms, links = json.loads(symbol)
        kinds.append(kind)
        sizes.append(len(terms))
        features.extend(terms)
        edges.extend(links)
        offsets.append(len(edges))
    sizes = np.asarray(sizes, np.int32)
    features = np.asarray(features, np.uint32)
    vectors = batches.bind(js, features, np.cumsum(sizes)-sizes, codec.menu['dim'])
    data = dict(dev=np.zeros(len(rows), bool), wire=np.asarray(wires, np.int32),
                gold=np.asarray(labels, np.int32),
                lens=np.array([item['lens'][0] for item in rows], np.int32),
                types=np.asarray(kinds, np.int32), sizes=sizes,
                vectors=vectors, terms=features[:, 2], offset=np.asarray(offsets),
                edges=np.asarray(edges))
    b = batches.Batches(codec.menu, data, 'cpu', len(rows))
    mapping = np.array([0] + [codec.roles.index(code)+1 for code in b.roles])
    b.edges[:, 1] = mapping[b.edges[:, 1]]
    return b


class TestCodec(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(1)
        cls.js = subprocess.Popen(['node', '--input-type=module', '-e', JS], cwd=ROOT,
                                  text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    @classmethod
    def tearDownClass(cls):
        cls.js.stdin.close()
        cls.js.stdout.close()
        assert cls.js.wait() == 0

    def test_atoms_and_roles(self):
        import base64
        rng = np.random.default_rng(731)
        seeds = [0, 1, 2**31-1, 2**31, 2**32-1, *rng.integers(0, 2**32, 512).tolist()]
        data = base64.b64decode(batches.request(self.js, dict(seeds=seeds)))
        self.assertEqual(data, atom_bytes(seeds, 1024).tobytes())
        self.assertEqual(layout_roles(4096), batches.request(self.js, dict(count=2048)))
        for widths in ([1, 7, 27], [1, 3, 127, 129, 3985]):
            sizes = np.array(widths)
            pairs = rng.choice(seeds, (sum(widths), 3)).astype(np.uint32)
            pairs[0] = 0
            pairs[1, 1] = 0
            np.testing.assert_array_equal(bind(pairs, sizes, 1024),
                batches.bind(self.js, pairs, np.cumsum(sizes)-sizes, 1024))

    def test_chunks(self):
        for mode in ['wireVSS', 'toolVSS']:
            codec, rows, parent = pilot(mode)
            self.assertEqual(len(rows), 115)
            self.assertEqual(codec.roles[:len(parent)], parent)
            observed = set()
            for start in range(0, len(rows), 16):
                chunk = codec.pack(rows[start:start+16])
                observed.update(np.unique(chunk.edges[:, 1]).tolist())
                self.assertEqual(chunk.indices.tolist(), [r['index'] for r in rows[start:start+16]])
                self.assertEqual(chunk.world.tolist(), [r['worldCount'] for r in rows[start:start+16]])
                self.assertEqual(len(chunk.terms), chunk.sizes.sum())
                # Exercise every decision boundary, including large layouts.
                for i in range(len(chunk.lens)):
                    encoding, (_, graph), _, _, labels = chunk.batch([i])
                    self.assertEqual(encoding[1].numel(), encoding[2].sum().item())
                    self.assertEqual(len(labels), chunk.actions[i])
                    self.assertTrue(torch.all(graph[2] > 0))
            novel = {codec.roles[i-1] for i in observed if i > len(parent)}
            self.assertEqual(novel, set(layout_roles(2*1989)))
            print(mode, len(parent), 'original roles,', len(novel), 'distinct added roles')

    def test_dense_parity(self):
        for mode in ['wireVSS', 'toolVSS']:
            codec, rows, _ = pilot(mode)
            # Non-contiguous order, mixed lengths, multi-call, a full 4k board.
            rows = [rows[0], rows[1], next(r for r in rows if len(r['gold']) > 2)]
            chunk = codec.pack(rows)
            old = reference(self.js, codec, rows)
            np.testing.assert_array_equal(old.vectors, chunk.vectors)
            for idx in (np.array([2, 0]), np.array([1, 0, 2])):
                (u, t, s), (i, g), k, r, y = chunk.batch(idx)
                (v, q, z), (j, h), l, a, x = old.batch(idx)
                for actual, expected in [(u,v), (s,z), (i,j), (g,h), (k,l), (r,a), (y,x)]:
                    self.assertTrue(torch.equal(actual, expected))
                self.assertEqual(t.numel(), z.sum().item())
                # Compare the unpadded term rows without materialising another
                # full dense mask or any dense word embedding.
                offsets = (z.cumsum(0)-z).tolist()
                for row, (offset, size) in enumerate(zip(offsets, z.tolist())):
                    self.assertTrue(torch.equal(t[offset:offset+size], q[row, :size]))

    def test_term_sums_and_gradient(self):
        # Plain integer-valued CPU tensors make both reductions exact.
        weight = torch.arange(72, dtype=torch.float32).reshape(9, 8).requires_grad_()
        weight.data[0].zero_()
        terms, sizes = torch.tensor([0, 2, 3, 2, 8, 1, 3]), torch.tensor([1, 3, 3])
        dense = torch.tensor([[0, 0, 0], [2, 3, 2], [8, 1, 3]])
        a = sum_terms(weight, terms, sizes)
        b = F.embedding(dense, weight, padding_idx=0).sum(-2)
        self.assertTrue(torch.equal(a, b))
        for_u = lambda t: torch.autograd.grad(t.square().sum(), weight)[0]
        self.assertTrue(torch.equal(for_u(a), for_u(b)))

    def test_bad_inputs(self):
        codec, rows, _ = pilot('wireVSS')
        example = rows[0]
        with self.assertRaisesRegex(ValueError, 'worldCount'):
            codec.pack([{**example, 'worldCount': example['worldCount']-1}])
        symbol = json.loads(example['symbols'][0])
        for dest, role, message in [(0, 0, 'Undeclared role'),
                                    (codec.menu['constants']+example['gold'][0][1],
                                     codec.roles[0], 'future result')]:
            symbol[2] = [[dest, role]]
            tampered = [json.dumps(symbol), *example['symbols'][1:]]
            with self.assertRaisesRegex(ValueError, message):
                codec.pack([{**example, 'symbols': tampered}]).batch()


if __name__ == '__main__':
    unittest.main()
