"""Compare the next operation after a published drawing event. No wording or model."""
from collections import Counter, defaultdict

ADD, FIND, ARROW = ('tool.draw-' + s for s in ('node', 'find', 'arrow'))
LOOKUP = ('found', 'missing', 'ambiguous', 'conflict')


def observe(counts, rows, end, *, initial_zero=False):
    """One invocation of the policy, never join across independently read parts."""
    def bump(axis, key, n=1):
        counts[axis][key] += int(n)
    created = set()
    unresolved = rejected = False
    bump('base', 'parts')
    for i, row in enumerate(rows):
        op, status, args = row['op'], row['status'], row['args']
        later = rows[i+1:]
        next_op = later[0]['grade'] if later else end
        bump('base', 'calls')
        if unresolved:
            bump('afterUnresolved', row['grade'])
        if rejected:
            bump('afterRejected', row['grade'])
        if op == ARROW:
            if args.get('from') == args.get('to'):
                bump('arrows', 'sameEndpoint')
            else:
                bump('arrows', 'distinct')
            introduced = sum(args.get(k) in created for k in ('from','to'))
            bump('arrowPublishedEndpoints', str(introduced))
            bump('arrowStatus', status)
        if row['rejected']:
            rejected = True
            bump('rejected', status)
            bump('rejectedOperations', op)
            bump('nextAfterRejection.'+status, next_op)
        if op == FIND:
            bump('lookups', status)
            bump('nextAfterLookup.'+status, next_op)
            if row['grade'] != op:
                bump('ungradedLookups', status)
            if status == 'found':
                bump('lookupFound', 'newNode' if row.get('object') in created else 'other')
            if status in LOOKUP[1:]:
                unresolved = True
                context = 'afterCreation' if created else 'beforeCreation'
                bump('unresolved', context)
                bump('unresolved', 'total')
                if initial_zero:
                    bump('unresolved', 'zeroInitialNodes')
                if status == 'missing':
                    bump('missingByContext.'+context, next_op)
                query = args.get('query')
                assert query is not None
                matches = [e for e in later if e['op'] == ADD and e['args'].get('name') == query]
                if matches:
                    bump('unresolved', 'samePointerCreateAttempt')
                if any(e['nodes'] and e['grade'] == ADD for e in matches):
                    bump('unresolved', 'samePointerPublished')
                if any(e['nodes'] for e in later):
                    bump('unresolved', 'anyLaterNode')
                if any(e['op'] == ARROW for e in later):
                    bump('unresolved', 'anyLaterArrowAttempt')
                if any(e['op'] == ARROW and e['status'] == 'changed' for e in later):
                    bump('unresolved', 'anyLaterArrowPublication')
                if any(e['op'] == FIND and e['args'].get('query') == query for e in later):
                    bump('unresolved', 'sameQueryRepeated')
        created.update(row['nodes'])
    bump('ends', end)
    if unresolved:
        bump('base', 'partsWithUnresolved')
        bump('endAfterUnresolved', end)
    if rejected:
        bump('base', 'partsWithRejection')
        bump('endAfterRejection', end)
    if unresolved and rejected:
        bump('base', 'partsWithBoth')
    if any(r['op']==FIND for r in rows):
        bump('base', 'partsWithLookup')
    if any(r['op']==ARROW for r in rows):
        bump('base', 'partsWithArrow')
    if any(r['op']==ADD for r in rows):
        bump('base', 'partsWithNode')


def table():
    return defaultdict(Counter)


def aggregate(groups):
    combined = table()
    for g in groups:
        for k, values in g.items():
            combined[k].update(values)
    return combined
