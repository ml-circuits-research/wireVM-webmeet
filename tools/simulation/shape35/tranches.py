"""Audit stored training inputs, including ordered labels and the exact continuation schedule."""
from collections import Counter
import json

import numpy as np
from audit import ROOT, RUN, LEDGER, BACK, BATCH, read, rows, digest, js, sha, typed, accepted, role


def masks(base, meta):
    with np.load(base.with_suffix('.npz'), allow_pickle=False) as z:
        gold = z['gold']
        assert not np.any(z['dev'])
        lengths = np.bincount(gold[:, 0])
        starts = np.cumsum(lengths)-lengths
        assert np.all(gold[starts+lengths-1, 2] == 0)
        assert np.all(lengths > 1)
        mask = z['mask'] if 'mask' in z.files else np.ones(len(gold))
        complete = np.flatnonzero(np.minimum.reduceat(mask, starts)>0)
        if 'weights' in z.files:
            draw = np.array([(meta['menu']['ops'][i] or '').startswith('tool.draw-') for i in gold[:,2]])
            assert np.all(mask[draw]>0) and np.all(z['weights'][draw]>0)
    ops = meta['menu']['ops']
    actions = [[ops[n] for n in gold[a:a+k-1,2]] for a,k in zip(starts,lengths)]
    return lengths, complete, actions


def exchange(audit):
    interrupts = RUN/'interleaved-sources/cases.jsonl'
    rehearsal = RUN/'lexical-v1/rehearsal.jsonl'
    assert audit.pin(interrupts) == '6eea2e530655be323b57ba7d906fd64ea4df1db4367a6082e78acac96601350a'
    assert audit.pin(rehearsal) == read(ROOT/'tests/lineage/lexical-v1/rehearsal.json')['sha256']
    commands = [t for episode in rows(interrupts) for t in episode['commands']]
    controls = [t for g in rows(rehearsal) for t in g if t.get('example') != 'context']
    assert len(commands) == 380 and len(controls) == 4035
    # The 1,372 interview rows have no draw actions. This is checked on the packed
    # operation IDs below. Never reconstruct a missing interview program from prose.
    source = [None]*1372 + commands + controls*2
    baseline = None
    for condition in ('input1', 'input4'):
        folder = RUN/'exchanges-v1'/condition
        path = folder.with_suffix('.json')
        meta = read(path)
        audit.pin(path)
        assert audit.pin(folder.with_suffix('.jsonl')) == meta['trace']
        for mode, context in (('toolVSS','sum'), ('wireVSS','copied')):
            model = ROOT/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-{condition}-{context}.json'
            trained = read(model)['params']
            assert trained['passes']==5 and trained['trace']==meta['trace']
        trace = list(rows(folder.with_suffix('.jsonl')))
        lengths, complete, actions = masks(folder, meta)
        assert len(source) == len(trace) == len(actions) == 9822
        for i,(row,ops,log) in enumerate(zip(source,actions,trace)):
            has_drawing = any(op.startswith('tool.draw-') for op in ops)
            if row is None:
                assert not has_drawing
                continue
            calls = typed(row)
            assert has_drawing == any(c['type'].startswith('tool.draw-') for c in calls)
            if has_drawing:
                assert ops == [c['type'] for c in calls]
                assert sha(js(calls)) == log['labels']
                assert sha(row['syntax'].encode()) == log['syntax']
        if baseline is not None:
            assert actions == baseline[0]
            assert np.array_equal(complete, baseline[1])
        else:
            baseline = actions, complete
    controls = [t if t is not None else dict(calls=[]) for t in source]
    for i,t in enumerate(controls):
        audit.count('exchange').add(t, i)
    assert audit.count('exchange').total['drawTurns'] == 4655
    audit.notes['exchange'] = dict(turns=len(source), decisions=int(sum(lengths)), fullyMaskedIn=len(complete),
                                   interruptions=len(commands), controls=4035, controlCopies=2)
    return controls, complete


def verify(audit, tag, path, source, condition='input1'):
    base = RUN/path/condition
    meta = read(base.with_suffix('.json'))
    audit.pin(base.with_suffix('.json'))
    assert audit.pin(source) == meta['accepted']
    assert audit.pin(base.with_suffix('.jsonl')) == meta['trace']
    before = list(rows(source))
    blocked = read(base.parent/'overlap.json')['excludeParents']
    training = [r for r in before if r['parent'] not in blocked]
    logged = list(rows(base.with_suffix('.jsonl')))
    lengths, complete, ops = masks(base, meta)
    assert len(training) == len(logged) == meta['rows'] == len(ops) == len(complete)
    for i,(r,t) in enumerate(zip(training,logged)):
        assert r['split']=='train' and r['id']==t['id']
        assert sha(js(r['calls'])) == t['labels']
        live = r['history'][-1]['after'] if r['history'] else r['scene']
        # The prior result and the next input can use different SOP object field orders.
        assert live == r['scene']
        assert t['before'] in (sha(js(live)), sha(js(r['scene'])))
        assert ops[i] == [item['type'] for item in r['calls']]
        audit.count(tag).add(r, i)
    audit.notes.setdefault('inputs', {})[tag] = dict(condition=condition,accepted=meta['accepted'],
        trace=meta['trace'], rows=len(training), excludedParents=blocked, decisions=int(sum(lengths)))
    return training, lengths, meta


def schedule(seed, study, n, lengths, complete):
    # This repeats only the deterministic index allocation in order32/train.py.
    # Every resulting schedule is compared against both archived policy digests.
    rng = np.random.default_rng(seed)
    batches = []
    pools = {k:np.flatnonzero(lengths[:n]==k) for k in (2,3)}
    prior = None
    if study == 'order33':
        prior = np.array(list(range(n))+[t['original'] for t in rows(RUN/study/'order.jsonl') if 'skip' not in t])
    for _ in range(3):
        normal = rng.permutation(len(lengths))
        repeats = prior[normal] if prior is not None else np.array([
            j if j<n else rng.choice(pools[lengths[j]]) for j in normal])
        assert np.array_equal(lengths[normal],lengths[repeats])
        replay = rng.choice(complete, size=len(normal), replace=False)
        epoch = []
        for i in range(0,len(normal),12):
            s = slice(i,i+12)
            epoch.extend([(False,normal[s],repeats[s]),(True,replay[s],replay[s])])
        rng.shuffle(epoch)
        batches.append(epoch)
    return batches


def continuation(audit,study,source,lengths,meta,exchange_data):
    old, complete = exchange_data
    labels = RUN/study
    n = read(labels/'summary.jsonl')['base']
    audit.pin(labels/'summary.jsonl')
    audit.pin(labels/'order.jsonl')
    for seed in (731,732,733):
        batches = schedule(seed,study,n,lengths,complete)
        plan = [[[k,a.tolist(),b.tolist()] for k,a,b in epoch] for epoch in batches]
        checksum = sha(json.dumps(plan,sort_keys=True).encode())
        for mode in ('toolVSS','wireVSS'):
            file = labels/f'{mode}-{study}-scene-{seed}.json'
            audit.pin(file)
            params = read(file)['params']
            assert params['schedule']==checksum and params['passes']==3
            assert params['training']==meta['trace']
            if study in ('order32','order33'):
                key = 'scene' if study=='order32' else 'request'
                transfer = RUN/'transfer33'/f'{mode}-transfer33-{study}-{seed}.json'
                audit.pin(transfer)
                p = read(transfer)['params']
                assert p['corpus']==key and p['schedule']==checksum
                assert p['training']==read(labels/key/'input1.json')['trace']
        count = audit.count(f'{study}.exchangeReplay.{seed}')
        repeat = audit.count(f'{study}.repeatControl.{seed}')
        for epoch in batches:
            for flag,ids,repeats in epoch:
                for j in repeats:
                    (count if flag else repeat).add((old if flag else source)[j],int(j))
        assert count.total['turns']==repeat.total['turns']==3*len(source)
        audit.notes.setdefault('schedules',{})[f'{study}.{seed}']=checksum


def slots(audit,tag,path,group,meta):
    menu = meta['menu']
    items = {t['id']:t for t in group}
    histogram = Counter()
    audit.pin(path)
    for item in rows(path):
        row = items[item['id']]
        call = row['calls'][item['action']]
        assert menu['ops'][item['op']]==call['type']
        slot = menu['slots'][item['op']][item['slot']]
        e = role(row,row['calls'],item['action'])
        histogram['all'] += 1
        if e:
            histogram[e['kind']+'.'+slot] += 1
    audit.notes.setdefault('pointerContrasts',{})[tag]=histogram


def references(audit):
    source = RUN/'references34/sources.json'
    audit.pin(source)
    config = read(source)
    by_id = {}
    for name in ('original','retry','memory','control'):
        for t in rows(accepted()[name]):
            if t['history']:
                assert len(t['history']) == 1 and t['id'] not in by_id
                by_id[t['id']] = t
    group = [by_id[i] for i in config['rowIds']]
    trace = RUN/'references34/input4.jsonl'
    assert audit.pin(trace) == read(trace.with_suffix('.json'))['trace']
    records = list(rows(trace))
    assert len(records)==2*len(group)
    for i,t in enumerate(group):
        for j,step in enumerate([t['history'][0],t]):
            observed = records[2*i+j]
            assert observed['labels']==sha(js(step['calls']))
            live = t['history'][0]['after'] if j else step['scene']
            assert live==step['scene'] and observed['before']==sha(js(live))
            if j==0:
                assert len(step['calls'])==1 and step['calls'][0]['type']=='tool.draw-inspect'
        audit.count('references34.explicitFollowup').add(t,i)
        audit.count('references34.repeatFollowup').add(group[config['repeat'][i]],i)


def mixed(audit):
    path = BATCH/'mixed35/records.jsonl.gz'
    audit.pin(path)
    for group in rows(path):
        assert group['split']=='train' and group['complete']
        state = group['initial']
        for t in group['turns']:
            assert t['before']==sha(js(state))
            after = t['after']
            audit.count('mixed35.recorded').add(dict(t,scene=state['scene'],after=after['scene']),t['turn'])
            state = after


def recount(audit):
    base = exchange(audit)
    verify(audit,'fit31','fit31',BACK/'accepted.jsonl')
    role_rows,_,role_meta = verify(audit,'roles32.expanded','roles32/expanded',RUN/'roles32/expanded/train.jsonl')
    frozen = LEDGER/'roles32/expanded/toolVSS-expanded-731.slots.jsonl'
    for mode in ('toolVSS','wireVSS'):
        path = ROOT/f'models/{mode}/weights/candidates/transfer32/{mode}-transfer32-expanded-linked.json'
        audit.pin(path)
        cfg = read(path)['params']
        assert cfg['roleTrace']==role_meta['trace'] and cfg['roleData']==role_meta['accepted']
        assert cfg['slots']==digest(frozen)
    slots(audit,'transfer32.expanded',frozen,role_rows,role_meta)
    for study in ('order32','order33','balanced34'):
        source,lengths,meta = verify(audit,study+'.scene',study+'/scene',RUN/study/'scene.jsonl')
        if study!='balanced34':
            other,_,_ = verify(audit,study+'.request',study+'/request',RUN/study/'request.jsonl')
            assert [r['id'] for r in other] == [r['id'] for r in source]
        else:
            slots(audit,'balancedPointer34.supplement',LEDGER/'balancedPointer34/supplement.slots.jsonl',source,meta)
        continuation(audit,study,source,lengths,meta,base)
    references(audit)
    verify(audit,'stories35.original','stories35/original',accepted()['stories'],'input4')
    source,_,meta = verify(audit,'stories35.scene','stories35/scene',RUN/'stories35/scene.jsonl','input4')
    repeats = RUN/'stories35/rehearsal.json'
    audit.pin(repeats)
    for j in read(repeats):
        audit.count('stories35.rehearsal').add(source[j],j)
    slots(audit,'storyPointer35',RUN/'storyPointer35/slots.jsonl',source,meta)
    mixed(audit)
    from boards import recount as boards
    boards(audit)
