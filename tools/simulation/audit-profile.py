#!/usr/bin/env python3
"""Recount the first adaptive profile cohort from frozen logs. No model runs here."""
from collections import Counter
from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
from pathlib import Path
import gzip
import json
import math
import os
import runpy
import sys

if not __debug__:
    raise RuntimeError('Verification requires assertions')
HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
DATA = Path(os.environ.get('SOP_LLM_DATASET', ROOT.parent / 'sop-llm-dataset')).resolve()
HOME = DATA / 'datasets/profiling/interview-v6'
RAW = HOME / 'adaptive'
DEV = HOME / 'development'
ARCHIVE = DATA / 'datasets/common/simulation/batches/profile-v1'
OUT = DATA / 'datasets/common/simulation/audits/profile-v1'
OVERLAP = ROOT / 'tools/pattern-overlap.py'
# Explicit writer jobs keep the snapshot independent of future adaptive waves.
JOBS = ['job-85111f74fbfa', 'job-3137c0c89d2b', 'job-c26e88e55545', 'job-136da51bf6c5']
FILES = {}


def digest(s):
    return sha256(s.encode() if isinstance(s, str) else s).hexdigest()


def read(path):
    raw = path.read_bytes()
    key = ('sop-llm-dataset/' + str(path.relative_to(DATA)) if path.is_relative_to(DATA)
           else 'wireVM-webmeet/' + str(path.relative_to(ROOT)))
    FILES[key] = digest(raw)
    return raw


def lines(path):
    return [json.loads(line) for line in read(path).splitlines()]


def index(rows, field):
    mapping = {r[field]: r for r in rows}
    assert len(mapping) == len(rows), field
    return mapping


def counts(values):
    return dict(sorted(Counter(values).items()))


def summary(values):
    numbers = sorted(values)
    return dict(min=numbers[0], median=numbers[math.ceil(len(numbers)*.5)-1],
                p95=numbers[math.ceil(len(numbers)*.95)-1], max=numbers[-1],
                mean=round(sum(numbers)/len(numbers), 4))


def patterns():
    # The canonical CLI runs at import. Give it empty inputs, then reuse its
    # actual normalization function with full messages, including line breaks.
    read(OVERLAP)
    old = sys.argv
    try:
        sys.argv = [str(OVERLAP), os.devnull, os.devnull]
        with redirect_stdout(StringIO()):
            return runpy.run_path(str(OVERLAP))['pattern']
    finally:
        sys.argv = old


def overlap(train, dev):
    pattern = patterns()
    templates = {pattern(t) for t in train}
    exact = set(train)

    def compare(answers):
        return dict(replies=len(answers), distinct=len(set(answers)),
                    distinctPatterns=len(set(map(pattern, answers))),
                    exactMatches=sum(a in exact for a in answers),
                    samePattern=sum(pattern(a) in templates for a in answers))

    return dict(trainReplies=len(train), trainDistinct=len(exact), trainDistinctPatterns=len(templates),
                trainShort=sum(len(t.split()) <= 12 for t in train),
                development=compare(dev), developmentShort=compare([t for t in dev if len(t.split()) <= 12]))


def sources(plan):
    sessions, jobs, attempts, failures, interrupted = {}, {}, [], [], []
    for job in JOBS:
        info = json.loads(read(RAW / (job + '.json')))
        assert info['job'] == job
        rater = info['rater']
        judge = json.loads(read(RAW / (rater + '.json')))
        ratings = index(lines(RAW / (rater + '.jsonl')), 'input')
        raw_turns = index(lines(RAW / (job + '.turns.jsonl')), 'input')
        assert ratings.keys() == raw_turns.keys()
        author = info['model']
        base = dict(job=job, author=author, reader=info['reader'])
        entries = lines(RAW / (job + '.sessions.jsonl'))
        partial = RAW / (job + '.attempts.jsonl')
        extra = lines(partial) if partial.exists() else []
        writer = RAW / (job + '.author.jsonl')
        log = lines(writer) if writer.exists() else []
        seen = set()
        for retry, row in [(False, r) for r in entries] + [(True, r) for r in extra]:
            visitor = row['id']
            assert row['split'] == 'train' and visitor in info['visitors']
            assert plan[visitor]['background'] == digest(row['brief'])
            assert plan[visitor]['prompt'] == digest(row['turns'][0]['prompt'])
            assert plan[visitor]['axis'] == row['bank'][0] == row['turns'][0]['axis']
            attempt = dict(**base, visitor=visitor, accepted=row['accepted'], interrupted=retry,
                           requested=len(row['turns']), replies=0, readable=0, observations=0)
            attempts.append(attempt)
            for i, turn in enumerate(row['turns']):
                assert turn['i'] == i
                if 'failure' in turn:
                    assert retry and not row['accepted'] and i == len(row['turns'])-1
                    interrupted.append(dict(**base, visitor=visitor, turn=i+1, reason=turn['failure']))
                    continue
                key = turn['input']
                assert key == digest(turn['say'])
                attempt['replies'] += 1
                if not turn.get('syntax'):
                    assert not row['accepted'] and i == len(row['turns'])-1 and 'trace' not in turn
                    failures.append(dict(**base, visitor=visitor, turn=i+1, reason=row['reason'], input=key))
                    continue
                assert key not in seen
                seen.add(key)
                attempt['readable'] += 1
                raw = raw_turns[key]
                assert raw['id'] == visitor and raw['turn'] == i
                assert all(raw[k] == turn[k] for k in ['syntax', 'say', 'after'])
                assert ratings[key]['model'] == judge['options']['model'] == 'gpt-6.2-sol'
                trace = turn['trace']
                kept = [c for c in trace['calls'] if 'axis' in c['args']]
                proposed = Counter((axis, score) for axis, score, _, _ in ratings[key]['scores'])
                retained = Counter((c['args']['axis'].split('.')[1], int(c['args']['score'].split('.')[1])) for c in kept)
                rejected = Counter((r['id'], r['score']) for r in trace['rejected'])
                assert proposed == retained + rejected
                attempt['observations'] += len(kept)
            if not retry:
                assert visitor not in sessions
                sessions[visitor] = row
                assert row['accepted'] or row.get('reason')
        assert seen == ratings.keys()
        if log:
            assert len(log) == sum(len(r['turns']) for r in entries + extra)
            assert all(r['model'] == author for r in log)
            assert sum('error' in r for r in log) == len(extra)
        jobs[job] = dict(**base, rater=rater, raterModel=judge['options']['model'],
                         calibration=judge['calibration'], ratings=len(ratings),
                         authorStops=counts(r['stop'] for r in log) if log else None,
                         sessions=len(entries), accepted=sum(r['accepted'] for r in entries),
                         scheduledWithoutAttempt=sorted(set(info['visitors'])-{r['id'] for r in entries+extra}))
    assert sessions.keys() == plan.keys()
    for a in interrupted:
        a['retryAccepted'] = sessions[a['visitor']]['accepted']
    return sessions, jobs, attempts, failures, interrupted


def attempt_stats(attempts):
    return dict(visitors=len(set(a['visitor'] for a in attempts)), attempts=len(attempts),
                accepted=sum(a['accepted'] for a in attempts), interrupted=sum(a['interrupted'] for a in attempts),
                writerRequests=sum(a['requested'] for a in attempts), replies=sum(a['replies'] for a in attempts),
                readerFailures=sum(a['replies']-a['readable'] for a in attempts),
                readerSuccess=sum(a['readable'] for a in attempts),
                sessionLengths=counts(a['replies'] for a in attempts if not a['interrupted']),
                discardedReadable=sum(a['readable'] for a in attempts if not a['accepted']),
                discardedObservations=sum(a['observations'] for a in attempts if not a['accepted']),
                archivedReplies=sum(a['replies'] for a in attempts if a['accepted']),
                archivedObservations=sum(a['observations'] for a in attempts if a['accepted']))


def records(sessions, axes):
    manifest = json.loads(read(ARCHIVE / 'manifest.json'))
    raw = gzip.decompress(read(ARCHIVE / 'records.jsonl.gz'))
    assert digest(raw) == manifest['digest'] and manifest['policyDecisions'] is False
    checks = index(manifest['reports'], 'visitor')
    assert set(checks) == {k for k, v in sessions.items() if v['accepted']}
    archive = index([json.loads(line) for line in raw.splitlines()], 'visitor')
    assert archive.keys() == checks.keys() and len(archive) == manifest['accepted'] == manifest['sessions']
    accepted = []
    by_axis = {k: dict(low=0, neutral=0, high=0, stated=0, inferred=0) for k in axes}
    for line in raw.splitlines():
        r = json.loads(line)
        vid = r['visitor']
        source = sessions[vid]
        assert r['accepted'] and r['split'] == 'train' and r['source'] == vid
        assert checks[vid]['hash'] == digest(line) and source['bank'] == r['seed']
        assert len(r['turns']) == len(source['labels']) == len(source['turns']) == 5
        for i, t in enumerate(r['turns']):
            turn = source['turns'][i]
            assert t['say'] == turn['say'] and t['syntax'] == turn['syntax']
            assert t['open']['prompt'] == turn['prompt'] and t['index'] == i+1
            if i:
                previous = r['turns'][i-1]
                assert previous['after'] == t['before'] and previous['response'] == t['open']['prompt']
            calls = [step['call'] for step in t['steps']]
            assert calls == turn['trace']['calls']
            assert calls[0]['type'] == 'tool.profile-close' and calls[-1]['type'] == 'tool.profile-ask'
            position = t['start']
            assert position == 1 + sum(map(len, t['visible'].values()))
            for step in t['steps']:
                assert step['at'] == position == step['target'][0]+1
                position += len(step['outputs'])+1
            assert t['stop'][0]+1 == position and t['stop'][1] == 0
            labels = source['labels'][i]
            assert labels['visitor'] == vid and labels['input'] == turn['input']
            assert len(labels['axes']) == len(calls)-2
            direct = 0
            for c, (axis, zero_based, basis, _) in zip(calls[1:-1], labels['axes'], strict=True):
                key, score = axes[axis], zero_based+1
                assert c['type'] == ['tool.profile-observe','tool.profile-infer'][basis]
                assert c['args']['axis'] == 'axis.'+key and c['args']['score'] == 'score.'+str(score)
                assert key in turn['intended'] and (source['reference'][key]-3)*(score-3) > 0
                by_axis[key]['low' if score < 3 else 'high'] += 1
                by_axis[key]['inferred' if basis else 'stated'] += 1
                direct += int(not basis)
            accepted.append(dict(id=vid, turn=i+1, say=t['say'], question=t['open']['prompt'],
                                 start=t['start'], stop=position, calls=len(calls), direct=direct,
                                 scores=len(calls)-2, absent=turn['absent'], rejected=turn['trace']['rejected']))
    return archive, accepted, by_axis


def statistics(rows):
    scores = sum(r['scores'] for r in rows)
    direct = sum(r['direct'] for r in rows)
    calls = sum(r['calls'] for r in rows)
    reasons = counts(o['reason'] for r in rows for o in r['rejected'])
    return dict(replies=len(rows), distinctReplies=len({r['say'] for r in rows}),
                visitorWords=summary(len(r['say'].split()) for r in rows),
                calls=calls, decisionsIncludingStop=calls+len(rows),
                startPositions=summary(r['start'] for r in rows),
                stopPositions=summary(r['stop'] for r in rows),
                stopExceeds={str(n):sum(r['stop']>n for r in rows) for n in (256,512,1024,2048,4096)},
                retained=scores, stated=direct, inferred=scores-direct,
                noObservation=sum(not r['scores'] for r in rows),
                noObservationWhenAbsenceRequested=sum(not r['scores'] and r['absent'] for r in rows),
                absenceRequested=sum(r['absent'] for r in rows),
                observationsPerReply=counts(r['scores'] for r in rows), meanObservations=round(scores/len(rows),5),
                meanStated=round(direct/len(rows),5), meanInferred=round((scores-direct)/len(rows),5),
                proposals=scores+sum(reasons.values()), rejected=reasons)


def development():
    schedule = index(lines(DEV / 'balanced.jsonl'), 'id')
    responses, authors = {}, {}
    for letter in 'abc':
        filename = 'dev-' + letter + '.jsonl'
        rows = index(lines(DEV / filename), 'id')
        authors[filename] = dict(visitors=len(rows), replies=sum(len(r['answers']) for r in rows.values()))
        assert not rows.keys() & responses.keys()
        responses.update(rows)
    assert responses.keys() == schedule.keys() == {f'dev-{i:03}' for i in range(1,109)}
    answers = {(id_, i+1):a for id_,row in responses.items() for i,a in enumerate(row['answers'])}
    assert all(len(row['answers']) == len(schedule[k]['turns']) == 5 for k,row in responses.items())
    reads = lines(DEV / 'readings/rvss.jsonl')
    seen = set()
    for r in reads:
        key = (r['id'], r['turn'])
        assert key not in seen and r['input'] == digest(answers[key])
        assert bool(r['syntax']) != bool(r.get('error'))
        seen.add(key)
    assert seen == answers.keys()
    return dict(visitors=len(responses), authors=authors, replies=len(answers),
                readerAttempts=counts(r['reader'] for r in reads),
                readerFailures=[r for r in reads if r.get('error')]), schedule, list(answers.values())


def main():
    split = json.loads(read(ROOT / 'models/splits.json'))['adaptiveInterviews']
    assert split['unit'] == 'visitor' and split['additionalDevelopment']['train'] is False
    starts = json.loads(read(HOME / 'briefs/starts.json'))['rows']
    plan = index([r for r in starts if r['wave'] == 0], 'id')
    assert len(plan) == len({(r['axis'],r['side']) for r in plan.values()}) == split['cohorts'][0] == 108
    axes = [a['id'] for group in json.loads(read(DATA / 'worlds/profiling/discovery/axes.json')) for a in group['axes']]
    assert len(set(axes)) == len(axes) == 54
    manual = index(lines(OUT / 'situations.jsonl'), 'id')
    assert manual.keys() == plan.keys()
    sessions, jobs, attempts, failed, interrupted = sources(plan)
    archive, rows, directions = records(sessions, axes)
    dev, schedule, answers = development()
    assert not set(schedule).intersection(r['id'] for r in starts)
    groups = {}
    for group in sorted({r['group'] for r in manual.values()}):
        ids = {k for k,v in manual.items() if v['group'] == group}
        used = ids & archive.keys()
        groups[group] = dict(visitors=len(ids), accepted=len(used), readerFailures=len(ids-used),
                            attemptedShare=round(len(ids)/len(sessions),6),
                            acceptedShare=round(len(used)/len(archive),6),
                            replies=sum(r['id'] in used for r in rows),
                            observations=sum(r['scores'] for r in rows if r['id'] in used))
    authors = {}
    for model in sorted({a['author'] for a in attempts}):
        per_author = [a for a in attempts if a['author']==model]
        ids = {a['visitor'] for a in per_author if a['accepted']}
        authors[model] = dict(**attempt_stats(per_author), readerErrors=counts(f['reason'] for f in failed if f['author']==model),
                              retained=statistics([r for r in rows if r['id'] in ids]))
    by_turn = {i:statistics([r for r in rows if r['turn']==i]) for i in range(1,6)}
    accepted = statistics(rows)
    later = statistics([r for r in rows if r['turn']>1])
    empty = {}
    for r in rows:
        if not r['scores']:
            empty.setdefault(r['id'], []).append(r['turn'])
    assert sum(map(len,empty.values())) == accepted['noObservation']
    assert len(archive) + len(failed) == len(plan)
    assert len(rows) == sum(t['accepted'] * t['readable'] for t in attempts)
    assert len(rows) == sum(g['replies'] for g in groups.values())
    assert accepted['retained'] == sum(g['observations'] for g in groups.values())
    report = dict(
        cohort='profile-v1', unit='whole fictional visitor', wave=0, decisions='archived teaching labels',
        jobs=jobs, byAuthor=authors, attempts=attempt_stats(attempts), authorInterruptions=interrupted,
        readerFailures=failed, discardedSessions=[a for a in attempts if not a['accepted']],
        acceptedLength=counts(len(r['turns']) for r in archive.values()),
        retained=accepted, byTurn=by_turn, turnsWithoutObservations=empty,
        afterFirst={k:dict(count=later[k], total=accepted[k], share=round(later[k]/accepted[k],6))
                    for k in ('replies','calls','decisionsIncludingStop','retained')},
        directions=directions, missingDirections=[k+'.'+p for k,v in directions.items() for p in ('low','high') if not v[p]],
        noScores=[k for k,v in directions.items() if not v['low']+v['high']],
        bySituation=groups,
        development=dev, sharedVisitorIDs=0,
        sharedQuestionTexts=len({r['question'] for r in rows} & {t['question'] for r in schedule.values() for t in r['turns']}),
        overlap=overlap([r['say'] for r in rows], answers),
        limitations=['Question bank permutations and intended poles were assigned before writing.',
                     'SOL saw the current reply and public definitions, without the actual prompt or private brief.',
                     'No policy or reader is run by this audit. Results describe stored training labels and traces.',
                     'Situation groups are editorial judgements by a Codex agent. No sealed data are used.'],
        inputsSha256=dict(sorted(FILES.items())))
    file = OUT / 'report.json'
    text = json.dumps(report, indent=2, ensure_ascii=False)+'\n'
    if sys.argv[1:] == ['--check']:
        assert read(file) == text.encode(), 'The saved audit differs from the raw records'
    else:
        assert not sys.argv[1:], 'Use no arguments to write or --check to verify'
        file.write_text(text,encoding='utf-8')
    print(file, digest(text))
    print(report['attempts'], accepted, report['overlap'])


if __name__ == '__main__':
    main()
