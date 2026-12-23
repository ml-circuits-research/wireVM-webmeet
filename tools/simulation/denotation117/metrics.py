"""Report the selected query and its observed lookup separately from the operation."""
from collections import Counter, defaultdict


def result(q, winner, action, prefix, probability, tool):
    assert len(probability) and abs(sum(probability)-1.) < 1e-4
    addresses = [x[0] for x in q['choices']]
    assert len(addresses) == len(set(addresses)) and winner in addresses
    at = addresses.index(winner)
    _, origin, anchor, category = q['choices'][at]
    mass = dict(zip(addresses, probability, strict=True))
    assert mass[winner] == max(probability)
    exact = winner == q['gold']
    compatible = q['canonical'] == 'target-strict'
    narrow = compatible and (exact or winner in q['aliases'])
    strict = category == 'target-strict'
    assert not narrow or strict
    return dict(winner=winner,action=action,requested=action == tool,priorExact=prefix,
                category=category,source=origin,anchor=anchor,exact=exact,narrow=narrow,strict=strict,
                winnerP=mass[winner],goldP=mass[q['gold']],
                narrowP=(mass[q['gold']]+sum(mass[a] for a in q['aliases'])) if compatible else 0.,
                strictP=sum(mass[a] for a in q['strict']))


def tally(rows, factors):
    scores, comparison, origins = defaultdict(Counter), defaultdict(Counter), defaultdict(Counter)
    for row in rows:
        step = 'second' if row['step'] else 'first'
        pair = Counter(count=1)
        for outcome in ('exact','narrow','strict'):
            left, right = row['full'][outcome], row['bare'][outcome]
            pair[outcome+'/both'] += int(left and right)
            pair[outcome+'/fullOnly'] += int(left and not right)
            pair[outcome+'/bareOnly'] += int(right and not left)
            pair[outcome+'/neither'] += int(not left and not right)
        for key in factors(row,row):
            comparison[key].update(pair)
        for view in ('full','bare'):
            d = row[view]
            requested = d['requested']
            causal = requested and d['priorExact']
            stat = Counter(count=1,requested=int(requested),priorExact=int(d['priorExact']),cleanQuery=int(causal),
                           differentSameTarget=int(not d['exact'] and d['strict']),
                           differentNarrow=int(not d['exact'] and d['narrow']),
                           weakTarget=int(d['category']=='target-weak'))
            for measure in ('exact','narrow','strict'):
                stat[measure] += int(d[measure])
                stat['requested/'+measure] += int(requested and d[measure])
                stat['cleanQuery/'+measure] += int(causal and d[measure])
            for measure in ('goldP','strictP','narrowP'):
                stat['sum/'+measure] += d[measure]
            stat['status/'+d['category']] += 1
            stat['origin/'+d['source']] += 1
            stat['anchor/'+d['anchor']] += 1
            for key in factors(row,row):
                scores[view+'/'+key].update(stat)
            origins['/'.join([view,step,row['cell'],d['source'],d['anchor']])].update(stat)
    return dict(groups=dict(sorted(scores.items())),paired=dict(sorted(comparison.items())),
                origins=dict(sorted(origins.items())))
