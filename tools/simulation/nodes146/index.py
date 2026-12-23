"""Ordered positive addresses, verified against the independently prepared edges143 features."""
from collections import Counter, defaultdict
from itertools import combinations

import numpy as np


def geometry(stats, nodes, intervals):
    """Count occurrence ambiguities without guessing which mention the author meant."""
    g = stats['geometry']
    labels = {x['target'] for x in nodes}
    extra_intervals = [(a, b) for p, spans in intervals.items() if p not in labels for a, b in spans]
    starts, finish = [], []
    last_end = 0
    feasible = True
    for i, node in enumerate(nodes):
        spans = node['intervals']
        a, b = spans[0]
        starts.append(a)
        finish.append(b)
        options = [right for left, right in spans if left >= last_end]
        if options:
            last_end = min(options)
        else:
            feasible = False
        g['titles'] += 1
        g['mentions'] += len(spans)
        g['repeated'] += len(spans) > 1
        g['multipleTokens'] += b > a+1
        g['extraSameStart'] += any(lo == a for lo, _ in extra_intervals)
        g['extraSameEnd'] += any(hi == b for _, hi in extra_intervals)
        g['extraSameInterval'] += (a, b) in extra_intervals
        g['extraInside'] += any(a <= lo < hi <= b and (lo, hi) != (a, b) for lo, hi in extra_intervals)
        g['extraOutside'] += any(lo <= a < b <= hi and (lo, hi) != (a, b) for lo, hi in extra_intervals)
        g['extraCrossing'] += any(lo < a < hi < b or a < lo < b < hi for lo, hi in extra_intervals)
        g['extraBetweenPreviousAndThis'] += i > 0 and any(finish[i-1] <= lo and hi <= a
                                                          for lo, hi in extra_intervals)
    for first, second in combinations(nodes, 2):
        one, two = first['intervals'], second['intervals']
        earlier = one[0][0] < two[0][0]
        g['pairs'] += 1
        g['firstStartForward'] += earlier
        g['firstStartTie'] += one[0][0] == two[0][0]
        g['physicalForward'] += first['target'] < second['target']
        forward = min(b for a, b in one) <= max(a for a, b in two)
        reverse = min(b for a, b in two) <= max(a for a, b in one)
        g['bothMentionOrders'] += forward and reverse
        g['neitherMentionOrder'] += not (forward or reverse)
    if len(nodes) >= 2:
        g['multi'] += 1
        g['allPhysicalIncreasing'] += all(x['target'] < y['target'] for x, y in zip(nodes, nodes[1:]))
        g['allFirstStartsIncreasing'] += all(x < y for x, y in zip(starts, starts[1:]))
        g['allFirstSpansDisjointOrdered'] += all(x <= y for x, y in zip(finish, starts[1:]))
        g['orderedDisjointPossible'] += feasible
        g['laterMentionAfterNextTitle'] += any(n['intervals'][-1][0] >= b
                                                for n, b in zip(nodes, finish[1:]))


def alignment(data, row):
    """Match every projected address and interval to the independently built feature stream."""
    i = row['row']
    lo, hi = data['addr_ptr'][i:i+2]
    spans = row['spans']
    assert data['addr'][lo:hi].tolist() == [p for p, _ in spans]
    start, end = data['occ_ptr'][i:i+2]
    expected = [(k, a, b) for k, (_, locations) in enumerate(spans) for a, b in locations]
    assert data['occ'][start:end].tolist() == expected
    assert row['offset'] == data['step_ptr'][i]
    assert len(row['markers']) == data['step_ptr'][i+1]-data['step_ptr'][i]
    for item in row['nodes']:
        local = item['local']
        if local is not None:
            index = data['dynamic_ptr'][item['decision']]+local
            on_board, known, introduced, seen, used = data['dynamic'][index, :5].tolist()
            assert bool(on_board) == item['inInitial']
            item['history'] = dict(known=known, introduced=introduced, lookups=seen, use=used)


def observe(stats, record):
    row, nodes = stats['rows'], stats['nodes']
    items = record['nodes']
    targets = [e for e in items if e['target'] is not None]
    full = bool(items) and len(targets) == len(items) and not record['other']
    safe = not record['issues'] and not record['fragment']
    row.update(physical=1, ordered=int(record['length'] > 0), fragment=int(record['fragment']),
               withNode=int(bool(items)), withTarget=int(bool(targets)), allScorable=int(full),
               mixed=int(0 < len(targets) < len(items)), otherPublisher=int(bool(record['other'])),
               safeForNegatives=int(safe), safeNoCreation=int(safe and not items),
               safeWithCreation=int(safe and bool(items)))
    opening = stats['opening/'+record['opening']]
    opening.update(physical=1, withNode=int(bool(items)), attempts=len(items), targets=len(targets),
                   allScorable=int(full), safeWithCreation=int(safe and bool(items)),
                   safeNoCreation=int(safe and not items))
    stats['perRow'][str(len(items))] += 1
    stats['exclusions'].update(record['issues'])
    for _, _, op in record['other']:
        stats['otherPublishers'][op] += 1
    for _, op, reason in record['operationIssues']:
        stats['operationIssues'][op+'/'+reason] += 1
    if not items:
        return
    for i, item in enumerate(items):
        selected = item['target'] is not None
        nodes.update(physical=1, accepted=int(item['accepted']), exact=int(item['exact']),
                     scorable=int(selected), unscorable=int(not selected))
        stats['losses'].update(item['losses'])
        stats['primary'][item['losses'][0] if item['losses'] else 'scorable'] += 1
        stats['ordinal/'+str(i+1)].update(attempts=1, exact=int(item['exact']), scorable=int(selected))
        if not selected:
            continue
        history = item['history']
        stats['state'].update(beforeAnyNode=int(not item['objectsBefore']),
                              priorKnown=int(bool(history['known'])), priorIntro=int(bool(history['introduced'])),
                              priorUse=int(bool(history['use'])), priorLookup=int(bool(history['lookups'])),
                              stillNamed=int(item['stillNamed']), usedByArrow=int(bool(item['laterEdges'])),
                              usedByLaterCall=int(bool(item['usedIn'])), repeatedUse=int(len(item['usedIn']) > 1),
                              reusedAsLiteral=int(any(d > item['decision'] for d, _, _ in item['sameAddressUses'])))
    # Extra labels are identifiable only when all publishers are accounted for.
    if full:
        candidate = stats['candidates']
        candidate.update(rows=1, targets=len(set(n['target'] for n in items)))
        for key in ('offered', 'legal', 'eligible', 'initialKnown', 'extras', 'extrasOnBoard',
                    'extrasOtherArgument', 'extrasUnused'):
            candidate[key] += record[key]
        geometry(stats, items, dict(record['spans']))


def build(records, data, proof):
    stats = defaultdict(Counter)
    steps, offsets, initial_ptr = [0], [0], [0]
    markers, active, opmask, lengths, eligible = [], [], [], [], []
    cells, drawn, addresses, unknown, other, safe, complete, next_local, initial = ([] for _ in range(9))
    partial = []
    for i, r in enumerate(records):
        assert i == r['row'] and r['offset'] == steps[-1]
        alignment(data, r)
        observe(stats, r)
        if r['nodes'] or r['other']:
            proof(r)
        lengths.append(r['length'])
        eligible.append(r['eligible'])
        partial.append(r['fragment'])
        markers.extend(r['markers'])
        active.extend(r['active'])
        opmask.extend(r['opmask'])
        steps.append(len(markers))
        initial.extend([item['target'], item['local'], item['decision']]
                       for item in r['nodes'] if item['target'] is not None)
        initial_ptr.append(len(initial))
        for d in range(steps[-2], steps[-1]):
            others = [q for q, _, _ in r['other'] if q >= d]
            future = [item for item in r['nodes'] if item['decision'] >= d]
            next_known = (future and future[0]['target'] is not None and
                          (not others or future[0]['decision'] < others[0]))
            next_local.append(future[0]['local'] if next_known else -1)
            missing = 0
            for item in future:
                if item['target'] is None:
                    missing += 1
                else:
                    addresses.append(item['target'])
                    cells.append(item['local'])
                    drawn.append(item['decision'])
            offsets.append(len(cells))
            unknown.append(missing)
            other.append(len(others))
            complete.append(not r['issues'])
            safe.append(not r['issues'] and not r['fragment'])
    columns = {k:np.asarray(v, dtype='<i4') for k, v in dict(
        steps=steps, markers=markers, offsets=offsets, drawn=drawn, cells=cells, addresses=addresses,
        unknown=unknown, other=other, next_local=next_local, initial_ptr=initial_ptr, length=lengths,
        eligible=eligible).items()}
    columns.update(initial=np.asarray(initial,dtype='<i4').reshape((-1, 3)),
                   active=np.asarray(active,dtype='u1'), opmask=np.asarray(opmask,dtype='u1'),
                   fragment=np.asarray(partial,dtype='u1'), complete=np.asarray(complete,dtype='u1'),
                   safe_negative=np.asarray(safe,dtype='u1'))
    n = np.diff(columns['offsets'])
    safe = columns['safe_negative'].astype(bool)
    active = columns['active'].astype(bool) & columns['opmask'].astype(bool)
    count = columns['eligible'][np.repeat(np.arange(len(steps)-1), np.diff(steps))]
    stats['prefixes'].update(physical=len(markers), active=int(active.sum()), positives=len(cells),
                             withTargets=int((n>0).sum()), futureTargets=int((n>1).sum()),
                             unknownOrOther=int(((columns['unknown']+columns['other'])>0).sum()),
                             mixed=int(((n>0)&((columns['unknown']+columns['other'])>0)).sum()),
                             completed=int(sum(complete)), safeForNegatives=int(safe.sum()),
                             safeEmpty=int((safe & (n==0)).sum()), safeOccupied=int((safe & (n>0)).sum()),
                             safePositives=int(n[safe].sum()), safeNegatives=int((count[safe]-n[safe]).sum()),
                             safeEmptyNegatives=int(count[safe & (n==0)].sum()),
                             firstKnown=int((columns['next_local']>=0).sum()))
    return columns, {k:dict(v) for k,v in stats.items()}


def verify(a, data, gold, constants, add, active, opmask):
    """Rebuild each suffix from physical teacher decisions and independently aligned addresses."""
    rows, decisions = len(a['length']), len(gold)
    for name, end, size in (('steps', decisions, rows), ('offsets', len(a['cells']), decisions),
                            ('initial_ptr', len(a['initial']), rows)):
        v = a[name]
        assert v.shape == (size+1,) and v[0] == 0 and v[-1] == end
        assert np.all(np.diff(v) >= int(name == 'steps'))
    assert np.array_equal(a['steps'],data['step_ptr'])
    for key in ('active','opmask','complete','safe_negative'):
        assert a[key].shape == (decisions,) and np.all((a[key]==0)|(a[key]==1))
    assert np.array_equal(a['active'],active) and np.array_equal(a['opmask'],opmask)
    assert np.array_equal(a['markers'],gold[:,1])
    assert np.array_equal(np.flatnonzero(gold[:,2]==0),a['steps'][1:]-1)
    lengths = np.diff(a['steps'])
    index = np.repeat(np.arange(rows),lengths)
    assert np.array_equal(index,gold[:,0])
    width = np.diff(data['addr_ptr'])
    assert np.array_equal(width[index],np.diff(data['dynamic_ptr']))
    assert (a['eligible'] <= width).all()
    end = np.repeat(a['steps'][1:],lengths)

    def suffix(mask):
        start = np.r_[0,np.cumsum(mask)]
        return start[end]-start[:-1]

    count = np.diff(a['offsets'])
    assert np.all(a['other']>=0) and np.all(a['unknown']>=0)
    assert np.array_equal(count+a['unknown'],suffix(gold[:,2]==add))
    assert np.array_equal(count[a['steps'][:-1]],np.diff(a['initial_ptr']))
    born = a['initial'][:,2]
    assert np.all((born>=0)&(born<decisions)) and np.all(np.diff(born)>0)
    assert np.array_equal(index[born],np.repeat(np.arange(rows),np.diff(a['initial_ptr'])))
    assert (gold[born,2]==add).all() and active[born].all() and opmask[born].all()
    assert np.array_equal(gold[born,3],a['initial'][:,0])
    assert np.array_equal(count,suffix(np.bincount(born,minlength=decisions)))
    d = np.repeat(np.arange(decisions),count)
    pos = np.arange(len(d))-a['offsets'][d]
    pick = a['initial_ptr'][index[d]+1]-count[d]+pos
    triples = np.column_stack((a['addresses'],a['cells'],a['drawn']))
    assert np.array_equal(a['initial'][pick],triples)
    assert np.all(a['drawn']>=d)
    assert np.all((a['cells']>=0)&(a['cells']<width[index[d]]))
    assert np.array_equal(data['addr'][data['addr_ptr'][index[d]]+a['cells']],a['addresses'])
    assert np.all((a['addresses']>=constants)&(a['addresses']<constants+a['markers'][a['steps'][index[d]]]))
    safe = a['safe_negative'].astype(bool)
    complete = a['complete'].astype(bool)
    assert np.array_equal(complete,complete[a['steps'][index]])
    assert np.array_equal(safe,complete & ~a['fragment'][index].astype(bool))
    assert not np.any(complete & (~active|~opmask|(a['unknown']>0)|(a['other']>0)))
    assert (a['length'][index[complete]]>0).all() and (width[index[complete]]>0).all()
    assert np.array_equal(a['eligible'][index[complete]],width[index[complete]])
    assert np.all(count[complete]<=width[index[complete]])
    next_known = a['next_local']>=0
    assert not (next_known & (count==0)).any()
    assert np.array_equal(a['next_local'][next_known],a['cells'][a['offsets'][:-1][next_known]])
    assert not np.any(complete & ((count>0) != next_known))
