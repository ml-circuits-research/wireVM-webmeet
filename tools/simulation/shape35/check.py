"""Offline consistency check over the committed R33.5 evidence. No candidate or cache needed."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path

HOME = Path(__file__).resolve().parents[3] / 'tests/lineage/simulation/shape35'


def checked(name):
    meta = json.loads((HOME/(name+'.json')).read_bytes())
    raw = gzip.decompress((HOME/(name+'.jsonl.gz')).read_bytes())
    assert sha256(raw).hexdigest() == meta['evidenceSHA256']
    counts = defaultdict(Counter)
    literals = defaultdict(lambda: defaultdict(Counter))
    how = defaultdict(lambda: defaultdict(Counter))
    position = defaultdict(lambda: defaultdict(Counter))
    for line in raw.splitlines():
        row = json.loads(line)
        name = row['tranche']
        counts[name]['affectedTurns'] += 1
        for e in row['events']:
            key = e['kind']
            counts[name][key] += 1
            literals[name][e['value']][key] += 1
            how[name][key][e['how']] += 1
            position[name][key][str(e['step'])] += 1
            call = row['calls'][e['step']-1]
            if key in ('new','existing'):
                assert call['type']=='tool.draw-set' and call['args']['property']=='p.shape'
                assert (key=='existing') == (e['producer']=='before')
            else:
                assert key in ('relabel','primitive','label')
            assert e['alias'] in meta['catalog']
            assert e['value'] in call['args'].values()
    for name, agg in meta['counts'].items():
        assert counts[name]=={k:v for k,v in agg['total'].items() if k not in ('turns','drawTurns','allNodeLabels')}
        assert agg['literals']==literals[name]
        assert agg['how']==how[name]
        assert agg['step']==position[name]
    return meta


def tables(sources,training):
    a = sources['counts']
    b = training['counts']
    assert sources['catalog']==training['catalog']
    fields = [(a['editor.train'],['label','primitive','new','existing']),
              (b['exchange'],['label','primitive','new','existing']),
              (b['order32.scene'],['existing']),
              (a['backward31.balanced'],['label','existing']),
              (b['stories35.scene'],['existing'])]
    yield '# R33.5 literal addresses'
    yield ''
    yield 'Each row preserves the exact case and address. Counts are typed action occurrences before epoch repetition. L means an explicit node label, P a standalone shape primitive, N a shape edit on a just-created node and E a shape edit on a pre-existing one. Relabelling is recorded separately in the JSON. The last column counts the expanded story input, including retained originals.'
    yield ''
    yield '| Literal | Editor L | P | N | E | Exchange L | P | N | E | Order32 E | Balanced supplement L | E | Stories E |'
    yield '| --- |'+' ---: |'*12
    for key in sorted(set().union(*(r['literals'] for r,_ in fields)),key=lambda k:(k.lower(),k)):
        nums = [r['literals'].get(key,{}).get(k,0) for r,keys in fields for k in keys]
        yield '| '+key+' | '+' | '.join(map(str, nums))+' |'
    yield ''
    yield '## Supervised action occurrences across three passes'
    yield ''
    yield 'Each row combines the full continuation data repeated three times with the recorded rehearsal sample for that seed. Both policies used the same sample. Order32 uses scene order. Order33 uses request order. The repeated controls have their own counts in training.json. The exchange parent and the argument-only fit are separate stages.'
    yield ''
    yield '| Continuation | Seed | Turns presented | L | P | N | E | Existing edits recorded as named |'
    yield '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'
    for study in ('order32','order33','balanced34'):
        new = b[study+('.request' if study=='order33' else '.scene')]
        for seed in (731,732,733):
            rehearsal = b[f'{study}.exchangeReplay.{seed}']
            totals = [3*new['total'].get(k,0)+rehearsal['total'].get(k,0)
                      for k in ('turns','label','primitive','new','existing')]
            totals.append(3*new['how']['existing'].get('name',0)+rehearsal['how']['existing'].get('name',0))
            yield '| '+study+' | '+str(seed)+' | '+' | '.join(map(str, totals))+' |'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Create the address table once')
    args = parser.parse_args()
    sources, training = checked('sources'), checked('training')
    table = '\n'.join(tables(sources,training))+'\n'
    dest = HOME/'literals.md'
    if args.write:
        with dest.open('x') as f:
            f.write(table)
    else:
        assert dest.read_text() == table
    print('Validated all audited actions, address and reference counts, and the exposure table.')
