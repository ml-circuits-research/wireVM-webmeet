"""Offline arithmetic and split checks on the registered, training-only experiment."""
from pathlib import Path
from hashlib import sha256
import json
import gzip
from collections import Counter
import sys

me = Path(__file__).resolve().parent
default = me.parents[2]/'tests/lineage/simulation/spelling159'


def report(root):
    index = gzip.decompress((root/'index.json.gz').read_bytes())
    inputs = json.loads(index)
    source = {}
    groups = [set(), set()]
    for pack, data in inputs['packs'].items():
        for i, r in enumerate(data['rows']):
            assert r['id'] not in source
            source[r['id']] = (pack, i, r['parent'])
            test = int(sha256(r['parent'].encode()).hexdigest(), 16) % 5 == 0
            assert test == r['test']
            groups[test].add(r['parent'])
    assert not groups[0].intersection(groups[1])
    assert list(map(len, groups)) == inputs['summary']['parents']
    ids = {key for key, (_, _, parent) in source.items() if parent in groups[1]}
    assert [len(source)-len(ids), len(ids)] == inputs['summary']['rows']
    outputs = {}
    matched = {}
    for arm in ['numeric', 'shape', 'folded']:
        run = root/arm
        res = json.loads((run/'probe.json').read_bytes())
        assert res['arm'] == arm and res['features'] == sha256(index).hexdigest()
        assert res['population'] == inputs['summary']
        assert res['source'] == sha256((me/'probe.py').read_bytes()).hexdigest()
        for key in ['plan', 'seed', 'source', 'layers', 'classes']:
            assert matched.setdefault(key, res[key]) == res[key]
        raw = (run/'internal.jsonl.gz').read_bytes()
        assert res['predictions'] == sha256(raw).hexdigest()
        values = {}
        stats, names = Counter(), Counter()
        for line in gzip.decompress(raw).splitlines():
            r = json.loads(line)
            uid = r['id']
            assert uid not in values and source[uid] == (r['source'], r['row'], r['parent'])
            labels = set(r['labels'])
            a, b = r['expected'], r['predicted']
            assert len(labels) == a and r['exactFirst'] in labels
            assert len(set(r['ranked'])) == min(max(a,b),r['offered'])
            assert max(r['ranked'] + r['labels'] + [r['chosenFirst']]) < r['offered']
            known, free = set(r['ranked'][:a]), set(r['ranked'][:b])
            c, d = len(labels & known), len(labels & free)
            measured = dict(expected=a, predicted=b, first=r['chosenFirst']==r['exactFirst'],
                anyTitle=r['chosenFirst'] in labels, exactCount=a==b,
                topKnown=c, topExact=c==a, topPredicted=d, predictedExact=a==b==d,
                omissions=a-d, extras=len(free)-d, excessOverOffers=b-len(free))
            assert all(r[k] == v for k, v in measured.items())
            stats.update(measured)
            stats['requests'] += 1
            assert [x['local'] for x in r['items']] == r['labels']
            for x in r['items']:
                assert x['known'] == (x['local'] in known)
                assert x['predicted'] == (x['local'] in free)
                for group in ('repeated' if x['repeat'] else 'once', 'withUpper' if x['uppercase'] else 'noUpper'):
                    names[group] += 1
                    names[group+'Known'] += x['known']
                    names[group+'Predicted'] += x['predicted']
            values[uid] = r
        assert set(values) == ids
        assert dict(stats) == res['sections']['all'] and dict(names) == res['names']
        outputs[arm] = values
    diff = {}
    for a, b in [('numeric','shape'), ('numeric','folded'), ('shape','folded')]:
        delta = {}
        for uid in sorted(ids):
            left, right = outputs[a][uid], outputs[b][uid]
            for k in ('labels', 'exactFirst', 'offered'):
                assert left[k] == right[k]
            for k in ('first', 'exactCount', 'topExact', 'predictedExact', 'anyTitle'):
                key = ('both' if left[k] else 'gain') if right[k] else ('loss' if left[k] else 'neither')
                delta.setdefault(k, Counter())[key] += 1
            for old, new in zip(left['items'], right['items'], strict=True):
                assert all(old[k]==new[k] for k in ('local','repeat','uppercase'))
                for k in ('predicted','known'):
                    key = ('both' if old[k] else 'gain') if new[k] else ('loss' if old[k] else 'neither')
                    delta.setdefault(k+'Labels', Counter())[key] += 1
        diff[a+' to '+b] = delta
    return dict(summary=inputs['summary'], matched=matched, changes=diff)


if __name__ == '__main__':
    print(json.dumps(report(Path(sys.argv[1]) if len(sys.argv)>1 else default), indent=2))
