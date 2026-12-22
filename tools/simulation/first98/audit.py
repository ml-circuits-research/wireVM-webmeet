"""Read the actual blend86 packs. No prediction, language processing or model loads."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from effects92.inspect import (Graph, LOG, PIN, ROOT, RUNS, SCHEDULE, arrays, attached,
                               checked_input, digest, programs, read, seed)

STAGE = LOG / 'blend86'
ARCHIVE = RUNS / 'mass38/wireVSS-mass38-blend86-731.json'
PROFILE = 'tool.profile-'
SCORE = {PROFILE+'infer', PROFILE+'observe'}
CONTENT = set(map(seed, ('draw.node', 'draw.edge', 'draw.group', 'draw.bar')))
SPEAKER = {seed('user'): 'u', seed('assistant'): 'a'}


def blank_key(g):
    """Byte identity with first86's live browser board, including layout and clock."""
    h = sha256()
    for pos in range(g.base, g.world):
        i = g.symbol(pos)
        a, b = g.starts[i:i+2]
        h.update((b-a).to_bytes(4, 'little'))
        h.update(g.atoms[2*a:2*b].cast('B'))
    return h.hexdigest()


def context(g, row, blank):
    desc = row.get('context', row)
    assert desc['condition'] == 'input4' and desc['world'] == g.world-g.base
    roles = ''.join(turn[0] for turn in desc['turns'])
    assert bool(roles) == bool(desc['history'])
    # Only the prefix before the very first decision can be used for classification.
    before = range(g.base, g.limit)
    turns = [p for p in before if g.types[g.symbol(p)] == g.channel]
    assert ''.join(SPEAKER[g.value(p, 4)] for p in turns) == roles+'u'
    world = range(g.base, g.world)
    live = {p for p in world if g.kind(p) == 'profile.question'}
    asked = len(live)
    for p in world:
        if g.kind(p) == 'profile.answer':
            live.remove(g.refs(p)[0])
    assert len(live) <= 1
    active = next(iter(live), None)
    axis = None
    if active is not None:
        axis = g.constant(g.refs(active)[0])
        assert axis.startswith('axis.') and 'a' in roles
    if 'u' not in roles:
        assert not any(g.kind(p) in {'profile.observation', 'profile.retraction', 'profile.answer'} for p in world)
        assert (roles == 'a' and asked == 1 and live) or (roles == '' and not asked)
        phase = 'preset' if live else 'unprompted'
    else:
        phase = 'laterOpen' if live else 'laterClosed' if asked else 'laterNoQuestion'
    board = 'populated' if any(g.value(p) in CONTENT for p in world) else 'empty'
    if phase == 'unprompted' and board == 'empty' and g.world-g.base == 3 and blank_key(g) == blank:
        board = 'browserBlank'
    return phase, board, active, axis, turns[-1]


def measure(g, calls, question, axis, current):
    counts = Counter(rows=1)
    counts['first.'+(calls[0]['op'] if calls and calls[0]['keep'] else 'masked' if calls else 'STOP')] += 1
    scored, profiled, prompts, closed, matched = 0, 0, 0, 0, 0
    for call in calls:
        op, args = call['op'], call['args']
        if not call['keep']:
            counts['masked.'+op] += 1
            continue
        if not op.startswith(PROFILE):
            continue
        profiled += 1
        counts[op] += 1
        if op == PROFILE+'close':
            assert args['question'] == question
            closed += 1
            counts[g.constant(args['status'])] += 1
        if op in SCORE:
            scored += 1
            counts['scoredAfterClose' if closed else 'scoredBeforeClose'] += 1
            chosen, score = g.constant(args['axis']), g.constant(args['score'])
            assert chosen.startswith('axis.') and score.startswith('score.')
            counts[score] += 1
            matched += chosen == axis
            if op == PROFILE+'observe':
                p = args['source']
                assert g.scope(p) == 'input' and g.kind(p) == 'profile.live-source'
                assert len(g.refs(p)) == 1 and g.refs(p)[0] in g.refs(current)
        if op == PROFILE+'ask':
            prompts += 1
    if profiled:
        counts['profileRows'] += 1
    if scored:
        counts['scoreRows'] += 1
        counts['scoreCalls'] += scored
        counts['withAskedAxis' if matched else 'withoutAskedAxis'] += 1
        if prompts:
            counts['scoresAndAsk'] += 1
        if scored > 1:
            counts['multipleScores'] += 1
    if prompts and not scored:
        counts['askWithoutScore'] += 1
    if prompts and len(calls) == 1:
        counts['askOnly'] += 1
    if not profiled:
        counts['noProfile'] += 1
    return counts


def run():
    schedule = read(SCHEDULE, PIN)
    audit = read(STAGE/'audit.json')['archives']['wireVSS']
    model = read(ARCHIVE, audit['manifest'])
    assert model['sha256'] == audit['archive'] and model['params']['relabel'] == PIN
    assert set(model['coverage']) == set(schedule['sources'])
    vocab = read(LOG/'coverage/classes.json')
    constants = read(LOG/'product38/menu.json', schedule['menu'])['constants']
    classes = vocab['classes']
    blank = read(LOG/'first86/training.json')['blankWorld']
    prior = RUNS/'openings86-earlier/scene.jsonl'
    assert digest(prior) == read(RUNS/'mass38/openings86-earlier/input4.json')['accepted']
    earlier = list(map(json.loads, prior.open('rb')))
    ledger, by_state, by_phase, totals = {}, defaultdict(Counter), defaultdict(Counter), Counter()
    opening_sources, raw_types, axes = Counter(), Counter(), defaultdict(set)
    raw = {}
    decisions = Counter()
    for name, info in schedule['sources'].items():
        path = RUNS/name
        meta = read(path/'input4.json', info.get('metadata'))
        proof = model['coverage'][name]
        trace, pack = path/'input4.jsonl', path/'input4.npz'
        assert info['trace'] == proof['trace'] == meta['trace'] == digest(trace)
        assert info['rows'] == proof['rows'] == meta['rows']
        assert proof['data'] == meta.get('accepted')
        menu = meta['menu']
        assert menu['dataset'] == vocab['dataset'] == model['params']['menu']
        assert menu['constants'] == len(constants)
        if 'weights' in info:
            data = (LOG/info['weightFile']).read_bytes()
            assert sha256(data).hexdigest() == info['weights'] and len(data) == 4*info['rows']
            assert all(weight > 0 for weight in memoryview(data).cast('f'))
        source = ledger[name] = dict(rows=info['rows'], trace=info['trace'])
        if not info['rows']:
            assert not trace.stat().st_size and proof['decisions'] == 0
            continue
        source['packed'] = digest(pack)
        source['pinned'] = bool(info.get('packed'))
        if source['pinned']:
            assert source['packed'] == info['packed']
        g = Graph(arrays(pack), classes, constants)
        g.channel = classes.index('channel.turn')
        assert len(g.lens) == info['rows']
        local, actual = defaultdict(Counter), Counter()
        masked, decisions_here = 0, 0
        # Read originals only for packs with profile calls, after the registered
        # family exclusions. Other packs are fully checked at the packed boundary.
        has_profile = any(op.startswith(PROFILE) for op in proof['operations'])
        scenes = attached(name, info, meta, path) if has_profile and 'accepted' in info else None
        if scenes:
            source['raw'] = info['accepted']
        with trace.open('rb') as stream:
            for (i,calls), line in zip(programs(g, menu), stream, strict=True):
                row = json.loads(line)
                phase, board, question, axis, current = context(g, row, blank)
                counts = measure(g, calls, question, axis, current)
                zone = phase+'/'+board
                if axis:
                    axes[zone].add(axis)
                by_state[zone].update(counts)
                by_phase[phase].update(counts)
                totals.update(counts)
                local[zone].update({k:n for k,n in counts.items() if not k.startswith(('first.','score.'))})
                applied = [c['op'] for c in calls if c['keep']]
                actual.update((op if op.startswith('tool.') else 'tool.draw-'+op) for op in applied)
                actual['STOP'] += 1
                masked += len(calls) - len(applied)
                decisions_here += len(calls)+1
                original = next(scenes) if scenes else None
                if 'replaced' in row:
                    r = row['replaced']
                    assert r['source'] == info['original'] and r['row'] == i
                    original = earlier[r['orderedIndex']]
                if original:
                    checked_input(original,row,[c['op'] for c in calls])
                    if counts['profileRows']:
                        assert original['split'] == 'train'
                        for a,b in zip(original['calls'],calls,strict=True):
                            if a['type'] in SCORE:
                                for k in ('axis','score'):
                                    assert a['args'][k] == g.constant(b['args'][k])
                        raw_types[phase+'/'+original.get('category',original.get('zone','prior'))] += 1
                if phase == 'unprompted' and counts['profileRows']:
                    origin = row.get('key') or original and original.get('category') or 'other'
                    opening_sources[board+'/'+origin] += 1
                    if original:
                        assert not original['history'] and not original.get('initialQuestion')
                    raw.setdefault(origin, dict(pack=name,row=i,id=row.get('id'),labelHash=row['labels']))
        if scenes:
            assert next(scenes,None) is None
        assert actual == proof['operations'] and masked == proof['masked'] and decisions_here == proof['decisions']
        decisions.update(actual)
        source.update(contexts=local, masked=masked, decisions=decisions_here,maskPresent=g.mask is not None)
        del g
    assert decisions == schedule['operations'] and totals['rows'] == schedule['rows']
    assert sum(r.get('masked',0) for r in ledger.values()) == audit['maskedPerPass']
    assert sum(r.get('decisions',0) for r in ledger.values()) == audit['decisionsPerPass']
    bonus = RUNS/'retained74/profile43'
    guide = read(bonus/'ready.json', model['params']['sourcePacks'])
    assert digest(bonus/'current.jsonl') == guide['selected'] == model['params']['prepared']
    selected = Counter(json.loads(line)['pack'] for line in (bonus/'current.jsonl').open('rb'))
    assert selected == guide['byPack'] and selected.total() == audit['scoreLabels']
    return dict(schedule=PIN, manifest=audit['manifest'], archive=audit['archive'], script=digest(Path(__file__)),
                parser=digest(ROOT/'tools/simulation/effects92/inspect.py'), blank=blank,
                rawOpenings=digest(prior), totals=totals, phases=by_phase, contexts=by_state,
                distinctQuestionAxes={k:len(v) for k,v in axes.items()}, openingSources=opening_sources,
                firstReferences=raw, originalRowsMatched=raw_types, frozenScoreRefit=selected, sources=ledger)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--short',action='store_true',help='Omit the per-pack ledger and non-profile operation breakdown')
    args = parser.parse_args()
    report = run()
    if args.short:
        del report['sources']
        for row in [report['totals'],*report['contexts'].values(),*report['phases'].values()]:
            for key in list(row):
                if key.startswith('first.'):
                    del row[key]
    print(json.dumps(report,indent=2,sort_keys=True))
