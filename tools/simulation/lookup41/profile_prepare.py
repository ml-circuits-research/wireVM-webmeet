"""Build frozen input4 score prefixes. Run with pworker on CPU, no policy fit."""
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

from profile_audit import (BATCHES, ROOT, OUT, SCORE_OPS, SLOTS, aligned, archive, checksum,
                           decode, digest, path_for)

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from fit import pack, read


def save(path, obj):
    with path.open('x') as f:
        json.dump(obj, f, indent=2)
        f.write('\n')


def extension(work, suffix, expected):
    name = 'tables-v1-' + suffix
    src = BATCHES / name / 'records.jsonl.gz'
    assert digest(src) == expected
    docs = list(archive(src))
    assert all(d['accepted'] and d['split'] == 'train' for d in docs)
    prefix = work / name
    values = []
    with subprocess.Popen(['node', HERE/'profile_input.mjs', 'tables'], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as child:
        header = read(child)
        arrays = pack(child, header, docs, current_values=values)
        child.stdin.close()
        assert child.wait() == 0
    path = prefix.with_suffix('.npz')
    with path.open('xb') as f:
        np.savez(f, **arrays)
    save(prefix.with_suffix('.json'), dict(menu=header['config'], src=expected, packed=digest(path)))
    source = [(t['open']['axis'], t['say'], t['syntax'], [s['call'] for s in t['steps']])
              for doc in docs for t in doc['turns']]
    assert len(source) == len(values)
    return name, prefix, [(i, *row) for i,row in enumerate(source)], values


def inputs(rows, bins):
    proc = ['node', HERE/'profile_input.mjs', 'values']
    lines = [dict(inputs=[r[3] for r in rows[j:j+200]], bins=bins) for j in range(0, len(rows), 200)]
    data = '\n'.join(json.dumps(row) for row in lines) + '\n'
    result = subprocess.run(proc, input=data, text=True, check=True, stdout=subprocess.PIPE)
    return [ids for line in result.stdout.splitlines() for ids in json.loads(line)]


def extract(name, prefix, rows, current, audit):
    meta = json.loads(prefix.with_suffix('.json').read_bytes())
    menu = meta['menu']
    path = prefix.with_suffix('.npz')
    sha = digest(path)
    if 'packed' in meta:
        assert sha == meta['packed']
    with np.load(path, allow_pickle=False) as f:
        assert not f['dev'].any()
        gold = f['gold']
        active = f['mask'] != 0 if 'mask' in f else np.ones(len(gold), bool)
        count = len(f['lens'])
    if name in audit['packed']:
        old = audit['packed'][name]
        assert old['trace'] == meta['trace']
        assert old['gold'] == hashlib.sha256(gold.tobytes()).hexdigest()
        assert old['active'] == hashlib.sha256(active.tobytes()).hexdigest()
    if current is None:
        current = inputs(rows, menu['bins'])
    assert len(current) == len(rows)
    lengths = np.bincount(gold[:,0])
    assert len(lengths) == count
    base = np.cumsum(lengths) - lengths
    offered = []
    for (turn, asked, say, syntax, calls), ids in zip(rows, current, strict=True):
        assert lengths[turn] == len(calls)+1
        before = len(offered)
        for step, c in enumerate(calls):
            if c['type'] not in SCORE_OPS:
                continue
            index = int(base[turn] + step)
            op, args = decode(menu, gold[index])
            assert active[index] and op == c['type'] and args.items() <= c['args'].items()
            if args['axis'] != 'axis.' + asked:
                continue
            assert ids and all(0 < x < menu['bins'] for x in ids)
            offered.append(dict(pack=name, turn=turn, index=index, slot=SLOTS[op].index('score'), op=op,
                                axis=asked, score=int(args['score'].split('.')[1]), current=ids,
                                text=checksum(' '.join(say.lower().split())), syntax=checksum(syntax)))
        assert len(offered)-before <= 1
    return offered, dict(rows=count, aligned=len(rows), targets=len(offered), sha256=sha,
                         config=digest(prefix.with_suffix('.json')), dataset=menu['dataset'])


def select(all_rows):
    # Preserve order. Interrupted rows take priority over their direct parents.
    # The projection sees a sum, so permutations of the same values also tie.
    groups = defaultdict(set)
    def keys(row):
        return [('text', row['text']), ('syntax', row['syntax']), ('sum', tuple(sorted(row['current'])))]
    for row in all_rows:
        for key in keys(row):
            groups[key].add(row['score'])
    seen = set()
    accepted, removed = [], []
    for row in all_rows:
        addresses = keys(row)
        duplicate = next((key[0] for key in addresses if key in seen), None)
        if any(len(groups[key]) > 1 for key in addresses):
            reason = 'conflictingScores'
        elif duplicate:
            reason = 'duplicate-' + duplicate
        else:
            seen.update(addresses)
            accepted.append(row)
            continue
        removed.append(dict(pack=row['pack'], turn=row['turn'], text=row['text'], reason=reason))
    return accepted, removed


def prepare(work):
    work.mkdir(parents=True, exist_ok=False)
    audit = json.loads((OUT / 'profile-audit.json').read_bytes())
    ref = json.loads((ROOT / audit['lineage']['toolVSS']['refit100']['archive']).with_suffix('.json').read_bytes())['params']
    assert digest(BATCHES / 'consensus-v1/records.jsonl.gz') == ref['trainingRecords']
    for key in ('008','016'):
        assert digest(BATCHES / ('tables-v1-'+key) / 'records.jsonl.gz') == ref['tableShas'][key]
    offers, packs = [], {}
    def collect(name, prefix, rows, values=None):
        found, packs[name] = extract(name, prefix, rows, values, audit)
        offers.extend(found)
        print(name, packs[name], flush=True)
    collect('exchanges-v1', path_for('exchanges-v1'), list(aligned('exchanges-v1')))
    for suffix in ['036','056','076','100']:
        collect(*extension(work, suffix, ref['tableShas'][suffix]))
    assert len(offers) == ref['approved'] == 3029
    assert hashlib.sha256(json.dumps([r['current'] for r in offers]).encode()).hexdigest() == ref['inputSHA']
    collect('interrupted39', path_for('interrupted39'), list(aligned('interrupted39')))
    assert packs['interrupted39']['rows'] == 4270 and packs['interrupted39']['targets'] == 2118
    for k, pack_meta in audit['packed'].items():
        if k.startswith('conversationPlans38/') and 'all' in pack_meta:
            collect(k, path_for(k), list(aligned(k)))
    assert len({p['dataset'] for p in packs.values()}) == 1
    active, rejects = select(offers)
    selected = work / 'current.jsonl'
    with selected.open('x') as f:
        for record in active:
            f.write(json.dumps(record)+'\n')
    with (work/'excluded.jsonl').open('x') as f:
        for record in rejects:
            f.write(json.dumps(record)+'\n')
    counts = Counter(r['pack'] for r in active)
    result = dict(packs=packs, oldInput=ref['inputSHA'], prepared=len(offers), kept=len(active),
                  byPack=counts, excluded=Counter(r['reason'] for r in rejects),
                  byScore={k:Counter(r['score'] for r in active if r['op']==k) for k in SCORE_OPS},
                  selected=digest(selected), removed=digest(work/'excluded.jsonl'))
    save(work/'ready.json', result)
    print(result, flush=True)


if __name__ == '__main__':
    prepare(Path(sys.argv[1]))
