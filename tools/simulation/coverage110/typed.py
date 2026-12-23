"""Rebuild the same operation and pair inventory from an extended typed menu."""
from collections import Counter
import gzip
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'contrasts74'))
from schedule import digest, logs, read, save, dump
sys.path.insert(0, str(here.parent / 'product38'))
import exposures as e
import inventory as registry

stages = {'count104': ('quantity100', 'quantity'), 'relation107': ('relation107', 'relation')}


def extend(folder, lock):
    path = logs/folder
    assert lock['menu'] == digest(path/'menu.json')
    assert lock['overlay'] == digest(path/'overlay.json')
    header = read(path/'menu.json')
    baseline, live = header['baseline'], header['menu']
    assert live['classes'][:-1] == e.classes
    assert all(live[k] == baseline[k] for k in ('constants','ops','slots'))
    old = {item['key'] for item in e.registered}
    # Existing packs keep their class IDs. Extend a process-local registry
    # only for domains that differ in the new authenticated schema.
    for op in registry.menu['operations'][1:]:
        i = op['index']
        assert op['op'] == live['ops'][i]
        for j, field in enumerate(op['slots']):
            assert field['key'] == live['slots'][i][j]
            before = {k for k, on in zip(e.classes, baseline['domain'][i][j], strict=True) if on}
            after = [k for k, on in zip(live['classes'], live['domain'][i][j], strict=True) if on]
            if before != set(after):
                assert before == set(field['types']) and before < set(after)
                field['types'] = after
    e.classes = live['classes']
    table = registry.catalog()
    assert old < {item['key'] for item in table}
    e.patternsByKey = {(v['op'],tuple(v['slots'].values())): v for v in table}
    return list(registry.plan_stream(table)), old


def main(stage):
    folder, purpose = stages[stage]
    path = logs/stage
    spec = read(path/'schedule.json')
    assert spec['stage'] == stage and spec['menu'] == digest(logs/'product38/menu.json')
    lock = spec[purpose]
    assert lock['selection'] == digest(path/'packs.json')
    table, old = extend(folder, lock)
    train, masked, dev = Counter(), Counter(), Counter()
    sources = {}

    def observe(rows, destination):
        for j, (part, active) in enumerate(rows):
            (destination if active else masked)[e.signature(part)] += 1
            if j:
                item, prior = rows[j-1]
                (destination if active and prior else masked)[e.signature(item,part)] += 1

    for name, entry in spec['sources'].items():
        if entry['rows']:
            for row in e.packed(name, name+'/input4', sources):
                observe(row, train)
        else:
            sources[name] = dict(source=name+'/input4', rows=0, trace=entry['trace'], excludedPrefix=0)
        assert sources[name]['rows'] == entry['rows'] and sources[name]['trace'] == entry['trace']
    for _, row in e.panels(sources):
        observe(row, dev)
    keys = {(a,b,i) for a,b,i,_,_ in table}
    assert len(table) == len(keys)
    assert all(keys.issuperset(c) for c in (train, masked, dev))
    assert sum(n for (a,b,i),n in train.items() if b == '-') == sum(spec['operations'].values())-spec['rows']
    rows = ['first\tsecond\tidentity\ttrain\tmasked\tvisibleControls']
    extended = {}
    for a,b,i,_,_ in table:
        key = (a,b,i)
        rows.append('\t'.join(map(str, (*key, train[key], masked[key], dev[key]))))
        if b == '-' and a not in old:
            extended[a] = extended.get(a,0) + train[key]
    save(path/'patterns.tsv.gz', gzip.compress(('\n'.join(rows)+'\n').encode(), mtime=0))
    report = dict(menu=spec['menu'], extension=lock, addedTypes=extended, method=digest(Path(__file__)),
                  schedule=digest(path/'schedule.json'), sources=sources,
                  controls='short300 and stories84 frozen cases. Counts of typed contracts, no inference.',
                  total=len(keys), seen=len(train), empty=len(keys-train.keys()), visible=len(dev),
                  visibleOnly=len(dev.keys()-train.keys()))
    dump(path/'inventory.json', report)
    print(stage, len(keys), len(train), report['empty'], report['visibleOnly'], extended)


if __name__ == '__main__':
    main(sys.argv[1])
