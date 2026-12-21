"""Feed verified whole training sessions and independent training donors to the offline VM."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import random
import subprocess
import sys
import time

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / 'models'))
from common.training.data import PIN, training_groups

SEED = 731
TOTAL = 672557
MODULES = ['diagram', 'profiling', 'knowledge']
STRESS = (1, 8, 32, 128, 512, 1993)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def sessions(counts=None):
    ordinal = 0
    for g in training_groups(MODULES, splits=('train',)):
        assert all(r['split'] == 'train' for r in g)
        if g[0]['source'] in PIN['weak_labels']:
            if counts is not None:
                counts['weakTurns'] += len(g)
            continue
        turns = []
        for i, row in enumerate(g):
            if row.get('example') == 'context':
                if counts is not None:
                    counts['contextOnly'] += 1
            else:
                turns.append((i, ordinal))
                ordinal += 1
        if turns:
            yield g, turns
    if ordinal != TOTAL:
        raise ValueError(f'Unexpected verified train target count {ordinal}')


class Reservoir:
    def __init__(self, size, salt):
        self.size = size
        self.rng = random.Random(SEED + salt)
        self.seen = 0
        self.items = []

    def offer(self, item):
        self.seen += 1
        if self.seen <= self.size:
            self.items.append(item)
        else:
            at = self.rng.randrange(self.seen)
            if at < self.size:
                self.items[at] = item


def kind(calls):
    ops = [s for s in calls.split() if s.startswith('tool.')]
    if ops == ['tool.draw-set']:
        return 'set'
    if ops == ['tool.draw-arrow']:
        return 'arrow'
    if any(t.startswith('tool.knowledge-') for t in ops):
        return 'knowledge'
    if any(t in ('tool.draw-all', 'tool.draw-count') for t in ops):
        return 'global'


def collect(pilot):
    chosen = set(random.Random(SEED).sample(range(TOTAL), 128))
    draws = []
    extras = {k: Reservoir(len(STRESS), 10 + i)
              for i, k in enumerate(('set', 'arrow', 'knowledge', 'global'))}
    scale = 1 if pilot else 4
    boards = {'edges': Reservoir(4096 * scale, 1), 'nodes': Reservoir(12288 * scale, 2)}
    stats = Counter()
    for group, turns in sessions(stats):
        first = group[0]
        stats['sessions'] += 1
        stats['targets'] += len(turns)
        state = first.get('initial_world', '')
        if ' draw.node ' in state:
            category = 'edges' if ' draw.edge ' in state else 'nodes'
            boards[category].offer([first['source'], first['session'], state])
        if not pilot:
            continue
        for i, index in turns:
            if index in chosen:
                draws.append((index, group, i, 'uniform', None))
            else:
                stratum = kind(group[i]['calls'])
                if stratum:
                    extras[stratum].offer((index, group, i, stratum))
    if pilot:
        for res in extras.values():
            draws.extend((*item, n) for item, n in zip(res.items, STRESS, strict=True))
        assert len(draws) == len(set(items[0] for items in draws)) == 152
    pool = [item for b in boards.values() for item in b.items]
    h = hashlib.sha256()
    for source, name, world in pool:
        h.update((source+'\0'+name+'\0'+world+'\n').encode())
    return pool, sorted(draws), dict(
        counts=dict(stats), poolSha256=h.hexdigest(),
        donorSessions={k: dict(eligible=b.seen, sampled=len(b.items)) for k, b in boards.items()},
        stressEligible={k: b.seen for k, b in extras.items()} if pilot else {})


def jobs(draws, shard, parts):
    if draws:
        for index, group, turn, cohort, size in draws:
            yield dict(group=group, targets=[dict(index=index, turn=turn, cohort=cohort, size=size)])
    else:
        for j, (group, turns) in enumerate(sessions()):
            if j % parts == shard:
                yield dict(group=group, targets=[dict(index=index, turn=i, cohort='full')
                                                 for i, index in turns])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('output', type=Path)
    action = cli.add_mutually_exclusive_group(required=True)
    action.add_argument('--pilot', action='store_true')
    action.add_argument('--full', action='store_true')
    cli.add_argument('--shard', default='0/1', help='zero-based whole-session partition I/N')
    cli.add_argument('--pack', default='0', help='number of accepted rows to store per mode, or all')
    opts = cli.parse_args()
    shard, parts = map(int, opts.shard.split('/'))
    if not (0 <= shard < parts) or opts.pilot and parts != 1:
        cli.error('Expect 0 <= I < N. Pilot is unsharded.')
    if opts.pack != 'all' and (not opts.pack.isdigit() or int(opts.pack) < 0):
        cli.error('--pack needs all or a nonnegative integer')
    out = opts.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    start = time.monotonic()
    pool, draws, stats = collect(opts.pilot)
    files = [HERE / name for name in ['PILOT.md', 'prepare.py', 'mix.mjs', 'replay.mjs']]
    files.extend([ROOT / name for name in [
        'models/common/training/data.py', 'models/common/training/sources.json',
        'models/common/training/translate.mjs', 'models/common/assets/manifest.json',
        'tools/context/encode.mjs', 'wireVMTools/common/vm.mjs',
        'wireVMTools/common/inference.mjs', 'wireVMTools/common/policy-contract.mjs',
        'wireVMTools/common/state.mjs', 'wireVMTools/diagram/scene.mjs']])
    meta = dict(**stats, edition=PIN['edition']['manifest'], seed=SEED, modules=MODULES,
                split='train', pilot=opts.pilot, shard=opts.shard, pack=opts.pack,
                python=sys.version, setupSeconds=time.monotonic()-start,
                files={str(p.relative_to(ROOT)): digest(p) for p in files})
    with (out / 'source.json').open('x') as f:
        json.dump(meta, f, indent=2)
        f.write('\n')
    print(f"Verified {stats['counts']}, selected {len(pool)} donor sessions", flush=True)
    with subprocess.Popen(['node', HERE/'replay.mjs', out], stdin=subprocess.PIPE,
                          text=True, encoding='utf-8') as child:
        def emit(msg):
            child.stdin.write(json.dumps(msg, ensure_ascii=False, separators=(',', ':'))+'\n')
        for donor in pool:
            emit(dict(donor=donor))
        emit(dict(ready=True))
        for job in jobs(draws, shard, parts):
            emit(job)
        child.stdin.close()
        if child.wait():
            raise RuntimeError('VM replay incomplete, retain diagnostics')
    print(f'Complete in {time.monotonic()-start:.2f} seconds', flush=True)


if __name__ == '__main__':
    main()
