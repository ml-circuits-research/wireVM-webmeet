"""One registered training run for the portable source-gap network. Use pworker."""
import argparse
import base64
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import time

import numpy as np
import torch
from torch import nn
from torch.nn.utils.rnn import pack_padded_sequence, pad_packed_sequence, pad_sequence


here = Path(__file__).resolve().parent
root = here.parents[2]
version = 'span99.bigru.v1'


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def encoded(data):
    return (json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode()


def save(path, body):
    with path.open('xb') as stream:
        stream.write(body)
    return sha(path)


def load(run, lexical):
    inputs = run / 'inputs.json'
    meta = json.loads(inputs.read_bytes())
    assert meta['version'] == version
    for path, expected in meta['files'].items():
        assert sha(root / path) == expected, path
    path = run / 'features.jsonl.gz'
    assert sha(path) == meta['rows']
    width = len(meta['features'])
    folds = {'train': [], 'development': []}
    ids, families = set(), {}
    words, trigrams = set(), set()
    with gzip.open(path, 'rb') as stream:
        for line in stream:
            r = json.loads(line)
            n, fold = r['n'], r['fold']
            assert n > 0 and r['id'] not in ids
            ids.add(r['id'])
            assert families.setdefault(r['parent'], fold) == fold
            raw = base64.b64decode(r.pop('matrix'), validate=True)
            matrix = np.frombuffer(raw, dtype='<f4').reshape(n, width).copy()
            assert np.isfinite(matrix).all()
            r['x'] = torch.from_numpy(matrix)
            assert len(r['word']) == len(r['grams']) == n
            if lexical and fold == 'train':
                words.update(r['word'])
                trigrams.update(g for group in r['grams'] for g in group)
            labels = np.zeros(n-1, dtype=np.int64)
            for i in r['cuts']:
                assert 0 < i < n and labels[i-1] == 0
                labels[i-1] = 1
            r['y'] = torch.from_numpy(labels)
            folds[fold].append(r)

    # Both dictionaries use the training fold exclusively. Zero is the unknown
    # row and also padding. Its vector stays zero and never contributes to a mean.
    word_ids = {key: i+1 for i, key in enumerate(sorted(words))}
    gram_ids = {key: i+1 for i, key in enumerate(sorted(trigrams))}
    for fold, rows in folds.items():
        counts = meta['byFold'][fold]
        assert len(rows) == counts['messages']
        assert sum(r['n']-1 for r in rows) == counts['gaps']
        assert sum(len(r['cuts']) for r in rows) == counts['cuts']
        assert len({r['parent'] for r in rows}) == counts['parents']
        for r in rows:
            tokens = r.pop('word')
            grams = r.pop('grams')
            if not lexical:
                continue
            r['token'] = torch.tensor([word_ids.get(k, 0) for k in tokens], dtype=torch.long)
            offsets = [0]
            flat = []
            for group in grams:
                flat.extend(gram_ids[k] for k in group if k in gram_ids)
                offsets.append(len(flat))
            r['g'] = torch.tensor(flat, dtype=torch.long)
            r['offsets'] = torch.tensor(offsets, dtype=torch.long)
    return meta, sha(inputs), folds, {'words': list(word_ids), 'trigrams': list(gram_ids)}


class Boundary(nn.Module):
    def __init__(self, config, dictionary):
        super().__init__()
        self.lexical = config['lexical']
        d, h = config['projection'], config['state']
        width = config['numeric']
        if self.lexical:
            self.word = nn.Embedding(len(dictionary['words'])+1, config['word'], padding_idx=0)
            self.gram = nn.EmbeddingBag(len(dictionary['trigrams'])+1, config['gram'], mode='mean',
                                        include_last_offset=True, padding_idx=0)
            width += config['word'] + config['gram']
        self.input = nn.Linear(width, d)
        self.drop = nn.Dropout(config['dropout'])
        self.gru = nn.GRU(d, h, batch_first=True, bidirectional=True)
        self.gap = nn.Linear(2*(d+h), config['gap'])
        self.out = nn.Linear(config['gap'], 2)

    def forward(self, rows, device):
        lengths = [r['n'] for r in rows]
        x = pad_sequence([r['x'] for r in rows], batch_first=True).to(device)
        if self.lexical:
            word = pad_sequence([r['token'] for r in rows], batch_first=True).to(device)
            width = x.size(1)
            offsets = torch.empty((len(rows), width), dtype=torch.long)
            base = 0
            for i, r in enumerate(rows):
                offsets[i, :r['n']] = r['offsets'][:-1] + base
                base += len(r['g'])
                offsets[i, r['n']:] = base
            positions = torch.cat([offsets.reshape(-1), torch.tensor([base])]).to(device)
            grams = torch.cat([r['g'] for r in rows]).to(device)
            subword = self.gram(grams, positions).reshape(len(rows), width, -1)
            x = torch.cat([x, self.word(word), subword], dim=-1)
        x = self.drop(torch.tanh(self.input(x)))
        packed = pack_padded_sequence(x, lengths, batch_first=True, enforce_sorted=False)
        y, _ = self.gru(packed)
        y, _ = pad_packed_sequence(y, batch_first=True)
        forward, backward = y.chunk(2, dim=-1)
        # The left state ends at i-1. The right state starts at i.
        context = torch.cat([forward[:, :-1], backward[:, 1:], x[:, :-1], x[:, 1:]], dim=-1)
        return self.out(self.drop(torch.tanh(self.gap(context))))


def export(model):
    payload = {}
    for key, value in model.state_dict().items():
        data = value.detach().cpu().numpy().astype('<f4')
        assert np.isfinite(data).all()
        payload[key] = dict(shape=list(data.shape), data=base64.b64encode(data.tobytes()).decode('ascii'))
    return payload


def batches(rows, count):
    for start in range(0, len(rows), count):
        yield rows[start:start+count]


@torch.no_grad()
def diagnose(model, rows, args):
    model.eval()
    records = []
    by_goals = {}
    for batch in batches(rows, args.batch):
        scores = model(batch, args.device).cpu()
        for row, raw in zip(batch, scores, strict=True):
            logits = raw[:row['n']-1]
            assert torch.isfinite(logits).all()
            cuts = row['cuts']
            chosen = [i+1 for i, tag in enumerate(logits.argmax(dim=-1).tolist()) if tag]
            entry = {k: row[k] for k in ('id', 'parent', 'n', 'cuts')}
            records.append(encoded(dict(entry, predicted=chosen, logits=logits.tolist())))
            stats = by_goals.setdefault(len(cuts)+1, Counter())
            stats.update(messages=1, gaps=row['n']-1, assigned=len(cuts), selected=len(chosen),
                         exact=int(chosen == cuts), extra=len(set(chosen)-set(cuts)),
                         missed=len(set(cuts)-set(chosen)), matched=len(set(cuts)&set(chosen)))
    return gzip.compress(b''.join(records), mtime=0), by_goals


def run(args):
    started = time.monotonic()
    assert args.epochs > 0 and args.batch > 0 and args.threads > 0
    out = args.output
    out.mkdir(parents=True, exist_ok=True)
    for name in ['weights.json', 'fit.json', 'development.jsonl.gz', 'receipts.jsonl.gz', 'parity.json']:
        assert not (out/name).exists(), ('Use a fresh output directory', out/name)
    torch.set_num_threads(args.threads)
    torch.manual_seed(args.seed)
    rng = np.random.default_rng(args.seed)
    if args.device == 'cuda':
        assert torch.cuda.is_available()
        torch.backends.cuda.matmul.allow_tf32 = False
        torch.backends.cudnn.allow_tf32 = False
        torch.backends.cudnn.deterministic = True
    lexical = not args.structural_only
    meta, source, folds, dictionary = load(args.input, lexical)
    config = dict(lexical=lexical, numeric=len(meta['features']), word=12 if lexical else 0,
                  gram=8 if lexical else 0, projection=48, state=32, gap=32, dropout=0.1)
    model = Boundary(config, dictionary).to(args.device)
    count = sum(p.numel() for p in model.parameters())
    # A one-entry message has no gap. It remains in the manifest and diagnostics.
    train = [r for r in folds['train'] if r['n'] > 1]
    assert train and folds['development']
    rate = 0.003
    opt = torch.optim.AdamW(model.parameters(), lr=rate)
    curve = []
    print('span99', config, 'parameters', count, 'training messages', len(train), flush=True)
    for epoch in range(args.epochs):
        model.train()
        ordered = [train[i] for i in rng.permutation(len(train))]
        total, gaps = 0., 0
        for batch in batches(ordered, args.batch):
            target = pad_sequence([r['y'] for r in batch], batch_first=True, padding_value=-100).to(args.device)
            opt.zero_grad(set_to_none=True)
            logits = model(batch, args.device)
            loss = nn.functional.cross_entropy(logits.flatten(0, 1), target.flatten(), ignore_index=-100)
            loss.backward()
            opt.step()
            n = sum(r['n']-1 for r in batch)
            total += n*float(loss.detach())
            gaps += n
        assert gaps == meta['byFold']['train']['gaps'] and np.isfinite(total)
        item = dict(epoch=epoch+1, trainGapNLL=total/gaps)
        print(item, flush=True)
        curve.append(item)
    # Export before the single diagnostic pass. Held rows never enter the
    # optimizer, dictionaries, stopping criterion or a checkpoint selection.
    method = sha(here/'train.py')
    weights = dict(version=version, inputs=source, method=method, seed=args.seed, epochs=args.epochs,
                   config=config, features=meta['features'], dictionary=dictionary,
                   layout='little-endian float32', tensors=export(model), parameters=count)
    body = encoded(weights)
    token = save(out/'weights.json', body)
    predictions, development = diagnose(model, folds['development'], args)
    scores = save(out/'development.jsonl.gz', predictions)
    fit = dict(version=version, inputs=source, source=meta['source'], featureFiles=meta['files'],
               inputsMeta=meta['byFold'], crossFoldOccurrences=meta['crossFoldOccurrences'],
               method=method, weights=token, scores=scores, config=config, parameters=count,
               bytes=len(body), compressedBytes=len(gzip.compress(body, mtime=0)), tensorBytes=4*count,
               device=args.device, torch=torch.__version__, seed=args.seed, epochs=args.epochs,
               batch=args.batch, threads=args.threads, learningRate=rate, optimizer='AdamW',
               trainingMessages=len(train), noGapTraining=len(folds['train'])-len(train), curve=curve,
               development=development, seconds=time.monotonic()-started)
    save(out/'fit.json', (json.dumps(fit, indent=2, allow_nan=False)+'\n').encode())
    print('held diagnostics', development, 'weights', token, flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('input', type=Path)
    cli.add_argument('output', type=Path)
    cli.add_argument('--structural-only', action='store_true')
    cli.add_argument('--device', choices=('cpu', 'cuda'), default='cpu')
    cli.add_argument('--seed', type=int, default=731)
    cli.add_argument('--epochs', type=int, default=16)
    cli.add_argument('--batch', type=int, default=64)
    cli.add_argument('--threads', type=int, default=4)
    run(cli.parse_args())
