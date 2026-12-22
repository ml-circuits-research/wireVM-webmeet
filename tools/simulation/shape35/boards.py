"""Join the verified board experiment to the exact editor programs by input ordinal."""
from heapq import merge
from audit import ROOT, RUN, data, rows, sha, js, read, typed, role, population


def recount(audit):
    path = ROOT / 'tests/lineage/context/boards/sources.json'
    audit.pin(path)
    ledger = read(path)
    manifest = ledger['manifest']
    assert manifest['split'] == 'train'
    sources = []
    for part, item in sorted(ledger['events'].items()):
        f = RUN/'boards-v1'/part/'events.jsonl'
        assert audit.pin(f) == item['sha256']
        sources.append(rows(f))
    inputs = merge(*sources, key=lambda item: item['index'])
    eligible = audit.count('editor.eligible')
    accepted = audit.count('boardExperiment.accepted')
    certified = 0
    i = 0
    for group in data.training_groups(['diagram','profiling','knowledge'],splits=('train',)):
        if group[0]['source'] in data.PIN['weak_labels']:
            continue
        for turn, row in enumerate(group):
            if row.get('example') == 'context':
                continue
            record = next(inputs)
            assert (i, row['source'], row['session'], turn) == tuple(
                record[k] for k in ('index','source','session','turn')), i
            assert record['syntaxHash'] == sha(row['syntax'].encode()), i
            calls = typed(row)
            eligible.add(row, i, calls)
            if record['accepted']:
                accepted.add(row, i, calls)
                if any(c['type'].startswith('tool.draw-') for c in calls):
                    # Original indices enter the source ledger. Verify the exact remapped
                    # program for affected rows before using the editor-side shape identity.
                    relevant = [role(row,calls,j) for j in range(len(calls))]
                    if any(relevant):
                        assert [c['type'] for c in calls] == record['ops']
                        slots = record['mix']['slots']
                        assert len(calls) == 1 and len(slots) == 1, (i, calls, slots)
                        call = calls[0]
                        _, live = population(row)
                        args = call['args'].copy()
                        assert args['target'] in live
                        args['target'] = 'obj'+str(slots[0]+1)
                        assert sha(js([dict(type=call['type'],args=args)])) == record['mix']['callsHash'], i
                        certified += 1
            i += 1
    assert next(inputs, None) is None
    assert eligible.total['turns'] == manifest['requests']
    assert accepted.total['turns'] == manifest['accepted']
    assert certified == accepted.total['affectedTurns']
    audit.notes['certifiedRemappedPrograms'] = certified
