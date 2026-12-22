"""Paired offline analysis of recorded development outcomes and SOP projections."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import itertools
import json
from math import comb
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RESULTS = ROOT.parent/'nlu-demo/benchmarks/webmeet/results/context/decomposition90'
LINEAGE = ROOT/'tests/lineage/simulation/stability97'
DEFAULT = ('boundary92:goals95', 'intact:boundary92', 'boundary92:joint93', 'boundary92:overlap95')
SUITES = ('independent', 'dependent', 'controls')
ALTERNATIVES = ('intact', 'components', 'shared93', 'boundary92', 'goals95', 'joint93', 'overlap95')
WRITES = {'arrow', 'node', 'set', 'scale', 'rename', 'copy', 'delete', 'shape'}
METRICS = ('success', 'exact', 'clean', 'unexpected', 'allEffects', 'aligned')
SHARED = ('weights', 'cases', 'readings', 'reader', 'grader')


def sha(b):
    return sha256(b).hexdigest()


def encode(v):
    return json.dumps(v, separators=(',', ':'), sort_keys=True, ensure_ascii=False).encode()


def save(path, b):
    if path.exists():
        if path.read_bytes() != b:
            raise ValueError('Different evidence already exists at ' + str(path))
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as f:
            f.write(b)


def load(folder, name, label, sources, meta_name=None):
    meta = (folder/((meta_name or name)+'.json')).read_bytes()
    compressed = (folder/(name+'.jsonl.gz')).read_bytes()
    raw = gzip.decompress(compressed)
    header = json.loads(meta)
    assert header['raw'] == sha(raw), label
    sources[label] = dict(header=sha(meta), archived=sha(compressed), raw=header['raw'])
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == len({row['id'] for row in rows}) == header.get('n', len(rows))
    return header, {row['id']: row for row in rows}


def exact_test(lost, gained):
    """Two-sided conditional exact paired sign test, discarding ties."""
    n = lost + gained
    if not n:
        return None
    return min(1., 2*sum(comb(n, k) for k in range(min(lost, gained)+1)) / (1 << n))


def outcome(x, y):
    return ('retained' if y else 'lost') if x else ('gained' if y else 'neither')


def paired(flags, test=False):
    counts = Counter(outcome(bool(x), bool(y)) for x, y in flags)
    r = {k: counts[k] for k in ('retained', 'lost', 'gained', 'neither')}
    r.update(n=counts.total(), old=r['retained']+r['lost'], new=r['retained']+r['gained'])
    if test:
        r['twoSidedP'] = exact_test(r['lost'], r['gained'])
    return r


def read_run(base, stage, variant, maps, provenance):
    rows, headers = {}, {}
    for suite in SUITES:
        h, data = load(base/stage/variant, suite, f'{stage}/{variant}/{suite}', provenance)
        assert h['stage'] == stage and h['suite'] == suite and h['variant'] == variant
        assert h.get('mode', 'wireVSS') == 'wireVSS'
        assert h.get('condition', 'input4') == 'input4'
        assert h['n'] == len(data) == 100
        assert h['success'] == sum(x['success'] for x in data.values())
        assert h['achieved'] == sum(sum(x['hits']) for x in data.values())
        assert h['unexpected'] == sum(bool(x['unexpected']) for x in data.values())
        assert h['exact'] == sum(x['exact'] and x['invoked'] for x in data.values())
        for key in ('reader', 'cases'):
            assert h[key] == maps['readings'][suite][key]
        assert h['readings'] == maps['readings'][suite]['raw']
        assert not rows.keys() & data.keys()
        for x in data.values():
            assert x['success'] == (x['exact'] and x['clean'])
            assert len(x['hits']) == len(x['effects'])
            x['_suite'] = suite
        rows.update(data)
        headers[suite] = h
    assert len({v['weights'] for v in headers.values()}) == 1
    return rows, headers


def cuts(projection, record):
    positions = projection['cuts']
    gold = record['gold']
    matched = set()
    for lo, hi in positions:
        possible = [q for q in gold if lo <= q <= hi]
        assert len(possible) <= 1 and not matched.intersection(possible)
        matched.update(possible)
    missed, extra = len(gold) - len(matched), len(positions) - len(matched)
    label = ('both' if extra else 'missed') if missed else ('extra' if extra else 'aligned')
    return dict(cuts=positions, shape=label, missed=missed, extra=extra)


def calls(row):
    for step_no, step in enumerate(row['steps'], 1):
        receipts = {r['position']:r for r in step.get('receipts', [])}
        for position, call in enumerate(step['calls'], 1):
            receipt = receipts.get(position, {})
            assert not receipt or receipt['type'] == call['type']
            resolution = receipt.get('resolution') or {}
            yield dict(step=step_no, position=position, op=call['type'].removeprefix('tool.draw-'),
                       args=call['args'], status=receipt.get('status', 'unrecorded'),
                       targets=receipt.get('matches', []), override=bool(resolution.get('overrode')),
                       guessed=bool(resolution.get('guessed')), rule=resolution.get('rule'))


def write(call):
    return call['op'] in WRITES or call['status'] == 'changed'


def summarize(x, projection, gold):
    assert len(x['steps']) == len(projection['parts']) or x.get('failure')
    c = list(calls(x))
    writes = [k for k in c if write(k)]
    stages = [s for s in x['steps']]
    boundary = cuts(projection, gold)
    rollback = [i for i, step in enumerate(stages, 1) if step.get('error')]
    partial = [i for i, step in enumerate(stages, 1) if step.get('partial') and not step.get('error')]
    stopped = [i for i, step in enumerate(stages, 1) if step.get('interrupted')]
    return dict(success=x['success'], exact=x['exact'], clean=x['clean'], invoked=x['invoked'],
                unexpected=bool(x['unexpected']), extra=x['unexpected'], wrongValues=x['wrongValues'],
                hits=x['hits'], allEffects=all(x['hits']) if x['hits'] else None,
                aligned=boundary['shape']=='aligned', boundary=boundary, runs=len(stages),
                enteredProfile=bool(x.get('newProfile')), rollback=rollback, partial=partial,
                interrupted=stopped, runtimeFailure=bool(x.get('failure')),
                wholeRollback=bool(x.get('error')), changed=sum(k['status']=='changed' for k in c),
                writes=len(writes), overrides=sum(k['override'] for k in c),
                guessed=sum(k['guessed'] for k in c),
                unresolved=sum(k['op']=='find' and k['status'] in ('ambiguous','missing') for k in c),
                failed=sum(k['status']=='failed' for k in c),
                program=[[t['type'].removeprefix('tool.draw-') for t in s['calls']] for s in stages],
                _calls=c, _edits=writes, _groups=projection['parts'])


def point(c):
    return [c['step'], c['position'], c['op'], c['status']] if c else None


def divergence(good, bad):
    # First *recorded* difference, using the successful trace only as a comparator.
    # No language, expected argument or alternate gold call program is inferred.
    for k, (x, y) in enumerate(itertools.zip_longest(good, bad), 1):
        detail = dict(index=k, successful=point(x), unsuccessful=point(y))
        if x is None or y is None:
            return dict(detail, kind='endedEarlier' if y is None else 'continuedFurther')
        if x['op'] != y['op']:
            return dict(detail, kind='operation')
        diff = sorted(t for t in (x['args'].keys() | y['args'].keys()) if x['args'].get(t) != y['args'].get(t))
        if diff:
            return dict(detail, kind='typedHints', keys=diff)
        if (x['status'],x['targets'],x['override']) != (y['status'],y['targets'],y['override']):
            return dict(detail, kind='receipt')
    return dict(kind='identicalRecordedSequence')


def typed(sequence):
    return [(k['op'], k['args']) for k in sequence]


def first_problem(x):
    for item in x['_calls']:
        if item['status'] in ('missing','ambiguous','failed','skipped','incomplete','question'):
            return dict(status=item['status'], at=point(item))
    if x['runtimeFailure']:
        return dict(status='runtimeFailure')
    if x['rollback']:
        return dict(status='rollback', step=x['rollback'][0])
    if x['partial'] or x['interrupted']:
        return dict(status='partial')
    if x['unexpected']:
        return dict(status='extra')
    if x['wrongValues']:
        return dict(status='wrongValue')
    if not x['exact']:
        return dict(status='otherBoardMismatch')
    return dict(status='otherUnclean')


def transition(x, y):
    if x['boundary']['cuts'] == y['boundary']['cuts']:
        return 'identical' if x['_groups'] == y['_groups'] else 'sameCutsDifferentSOP'
    if x['runs'] == y['runs']:
        return 'moved'
    return 'more' if y['runs'] > x['runs'] else 'fewer'


def witnesses(good, alternatives):
    output = {}
    for variant, other in alternatives.items():
        if not other['success']:
            continue
        output[variant] = dict(sameInput=other['_groups'] == good['_groups'],
                               sameTypedWrites=typed(good['_edits']) == typed(other['_edits']),
                               sameTypedCalls=typed(good['_calls']) == typed(other['_calls']))
    return output


def compare(row, x, y, alternatives, gold):
    movement = outcome(x['success'],y['success'])
    obs = dict(id=row['id'], suite=row['_suite'], relation=row.get('relation'),
               effects=[e[0] for e in row['effects']], gold=gold['gold'], sameWidths=gold['sameWidths'],
               transition=transition(x,y), complete=movement,
               old={k:v for k,v in x.items() if not k.startswith('_')},
               new={k:v for k,v in y.items() if not k.startswith('_')},
               sameCalls=typed(x['_calls']) == typed(y['_calls']),
               sameWrites=typed(x['_edits']) == typed(y['_edits']))
    if movement in ('lost','gained'):
        good, bad = (x,y) if movement == 'lost' else (y,x)
        obs['evidence'] = dict(firstCall=divergence(good['_calls'], bad['_calls']),
                               firstEdit=divergence(good['_edits'], bad['_edits']),
                               firstProblem=first_problem(bad),
                               otherSuccesses=witnesses(good, alternatives))
    return obs


def flips(rows):
    def count(fn):
        return sum(bool(fn(r)) for r in rows)
    def states(fn):
        return Counter(fn(r) for r in rows)
    def good(r):
        return r['old'] if r['complete']=='lost' else r['new']
    def bad(r):
        return r['new'] if r['complete']=='lost' else r['old']
    w = Counter()
    for row in rows:
        for name in row['evidence']['otherSuccesses']:
            w[name] += 1
    return dict(n=len(rows), transition=states(lambda r:r['transition']),
                alignment=states(lambda r:r['old']['boundary']['shape']+'->'+r['new']['boundary']['shape']),
                firstCall=states(lambda r:r['evidence']['firstCall']['kind']),
                firstEdit=states(lambda r:r['evidence']['firstEdit']['kind']),
                firstProblem=states(lambda r:r['evidence']['firstProblem']['status']),
                winningChangedCountMatchesEffects=count(lambda r:good(r)['changed']==len(r['effects'])),
                winningOverrides=count(lambda r:good(r)['overrides']),
                winningGuesses=count(lambda r:good(r)['guessed']),
                losingUnresolvedLookup=count(lambda r:bad(r)['unresolved']),
                losingPartial=count(lambda r:bad(r)['partial']),
                losingAnyRollback=count(lambda r:bad(r)['rollback']),
                losingWholeRollback=count(lambda r:bad(r)['wholeRollback']),
                losingBoardExactButUnclean=count(lambda r:bad(r)['exact'] and not bad(r)['clean']),
                losingAllEffects=count(lambda r:bad(r)['allEffects']), alternatives=w,
                confirmedOnDifferentInput=count(lambda r:any(not s['sameInput'] for s in
                                                    r['evidence']['otherSuccesses'].values())),
                sameWritesOnDifferentInput=count(lambda r:any(not s['sameInput'] and s['sameTypedWrites']
                                                    for s in r['evidence']['otherSuccesses'].values())))


def aggregate(rows):
    metrics = {k:paired([(r['old'][k], r['new'][k]) for r in rows if r['old'][k] is not None], k=='success')
               for k in METRICS}
    by_effect = defaultdict(list)
    for row in rows:
        for name, a, b in zip(row['effects'],row['old']['hits'],row['new']['hits'],strict=True):
            by_effect[name].append((a,b))
    observed = dict(metrics=metrics, effects=paired(list(itertools.chain.from_iterable(by_effect.values()))),
                    byEffect={k:paired(v) for k,v in sorted(by_effect.items())},
                    sameCalls=sum(r['sameCalls'] for r in rows), sameWrites=sum(r['sameWrites'] for r in rows))
    for side in ('old','new'):
        observed[side] = dict(missed=sum(r[side]['boundary']['missed'] for r in rows),
                              extra=sum(r[side]['boundary']['extra'] for r in rows),
                              uninvoked=sum(not r[side]['invoked'] for r in rows),
                              rollback=sum(bool(r[side]['rollback']) for r in rows),
                              partial=sum(bool(r[side]['partial']) for r in rows),
                              exactUnclean=sum(r[side]['exact'] and not r[side]['clean'] for r in rows),
                              requestedCuts=sum(len(r['gold']) for r in rows),
                              keptCuts=sum(len(r[side]['boundary']['cuts']) for r in rows))
    return observed


def code_sources(header):
    return {**header.get('sources', {}), **((header.get('projector') or {}).get('extra') or {})}


def source_delta(left, right):
    old, new = code_sources(left), code_sources(right)
    return dict(changed={k:[old[k],new[k]] for k in old.keys() & new.keys() if old[k] != new[k]},
                removed=sorted(old.keys()-new.keys()), added=sorted(new.keys()-old.keys()),
                rules=[left.get('rules'),right.get('rules')], runners=[left.get('runner'),right.get('runner')],
                conditions=[h.get('condition') for h in (left,right)], modes=[h.get('mode') for h in (left,right)])


def groups(evidence):
    for suite in SUITES:
        yield suite, [e for e in evidence if e['suite'] == suite]
    for kind in ('one','none'):
        yield 'controls.'+kind, [e for e in evidence if e['suite']=='controls' and e['relation']==kind]
    for status in sorted({e['transition'] for e in evidence}):
        yield 'projection.'+status, [e for e in evidence if e['transition']==status]
    yield 'matchedCoordinateWidths', [e for e in evidence if e['sameWidths']]


def internal(folder, sources):
    out = {}
    for name in ('boundary92','goals95'):
        path = folder/name/'fit.json'
        if not path.is_file():
            continue
        payload = path.read_bytes()
        doc = json.loads(payload)
        sources['fit/'+name] = sha(payload)
        metrics = (doc['reports'][doc['choice']]['curve'] if name=='boundary92' else doc['curve'])[-1]
        out[name] = dict(boundaries=doc['internal'],weights=doc['weights'],epoch=doc['passes'],**metrics)
    if len(out) == 2:
        for k in ('boundaries','messages','epoch'):
            assert out['boundary92'][k] == out['goals95'][k]
    return out


def run(args):
    provenance = dict(implementation=sha(Path(__file__).read_bytes()))
    cuts_meta, mapped = load(args.maps, 'cuts', 'cuts', provenance)
    structure, labels = load(args.input_root/'structure', 'records', 'structure', provenance, 'summary')
    assert mapped.keys() == labels.keys() and len(mapped) == 300
    for suite, reader in cuts_meta['readings'].items():
        assert reader['raw'] == structure['sources'][suite]['readings']
    assert cuts_meta['sources']['models/common/circuits.mjs'] == structure['projection']
    assert cuts_meta['sources']['models/common/training/translate.mjs'] == structure['translate']
    study = internal(args.lineage, provenance)
    for name in study:
        assert study[name]['weights'] == cuts_meta['sources'][f'tests/lineage/simulation/{name}/weights.json']
    pairs = [tuple(x.split(':')) for x in (args.pair or DEFAULT)]
    assert all(len(p) == 2 and p[0]!=p[1] for p in pairs)
    for stage in args.stage or ['blend86']:
        sources = dict(provenance)
        required = set(itertools.chain.from_iterable(pairs))
        options = args.witness if args.witness is not None else ALTERNATIVES
        names = required | {v for v in options if (args.input_root/stage/v/'controls.json').exists()}
        runs, headers, logs = {}, {}, {}
        for name in sorted(names):
            runs[name], headers[name] = read_run(args.input_root,stage,name,cuts_meta,sources)
            assert runs[name].keys() == labels.keys()
            alias = {'whole':'intact','circuits':'components','lookup92':'components',
                     'intactlookup92':'intact'}.get(name, name)
            assert alias in cuts_meta['aliases'], f'No measured projection for {name}'
            for suite, h in headers[name].items():
                base = next(iter(headers.values()))[suite]
                for key in SHARED:
                    assert base.get(key) == h.get(key), (name,suite,key)
                assert h.get('sources') == headers[name]['controls'].get('sources')
                for k, v in code_sources(h).items():
                    if k in cuts_meta['sources'] and k != 'tools/simulation/shared93/variants.mjs':
                        assert v == cuts_meta['sources'][k], (name,k,v)
            logs[name] = {}
            for k, row in runs[name].items():
                assert labels[k]['suite'] == row['_suite'] == mapped[k]['suite']
                origin = next(iter(runs.values()))[k]
                for field in ('before','expected','effects'):
                    assert origin[field] == row[field], (name,k,field)
                logs[name][k] = summarize(row, mapped[k]['maps'][alias], labels[k])
        for left,right in pairs:
            evidence = []
            for k in sorted(labels):
                others = {v:logs[v][k] for v in logs if v not in (left,right)}
                evidence.append(compare(runs[left][k],logs[left][k],logs[right][k],others,labels[k]))
            body = b''.join(encode(r)+b'\n' for r in evidence)
            folder = args.output_root/stage
            name = left+'-'+right
            a,b = headers[left]['controls'],headers[right]['controls']
            summary = dict(stage=stage, old=left, new=right, weights=a['weights'], reader=a['reader'],
                           internal=study, sourceDelta=source_delta(a,b), totals=aggregate(evidence),
                           groups={k:aggregate(v) for k,v in groups(evidence)},
                           flips={k:flips([e for e in evidence if e['complete']==k]) for k in ('lost','gained')},
                           alternatives=sorted(names-{left,right}), raw=sha(body), sources=sources,
                           scope='Seen development. Outcomes are frozen. Structural cuts reconstructed by worker. '
                                 'The first differing call in a successful trace is diagnostic, not a gold program.')
            save(folder/(name+'.jsonl.gz'),gzip.compress(body,compresslevel=6,mtime=0))
            save(folder/(name+'.json'),json.dumps(summary,sort_keys=True,indent=2).encode()+b'\n')
            t = summary['totals']
            print(stage,name,'complete',t['metrics']['success'],'effects',t['effects'],
                  'cuts',t['metrics']['aligned'])


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Enable assertions')
    reader = argparse.ArgumentParser(description=__doc__)
    reader.add_argument('--stage', action='append', help='Repeat to compare multiple stages')
    reader.add_argument('--pair', action='append', help='Repeat old:new for archived variants')
    reader.add_argument('--witness', action='append', help='Optional additional archived variants')
    reader.add_argument('--input-root', type=Path, default=RESULTS)
    reader.add_argument('--maps', type=Path, default=LINEAGE)
    reader.add_argument('--lineage', type=Path, default=LINEAGE.parent)
    reader.add_argument('--output-root', type=Path, default=LINEAGE)
    run(reader.parse_args())
