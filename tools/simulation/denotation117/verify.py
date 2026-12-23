"""Inventory raw VM results for the exact paired training rows. No policy execution."""
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from consistency114.prepare import (TOKEN, CONTROL, blend, compressed, directory, digest, document,
                                    line, read, root, runs, save, sha, shards)
from consistency114.transport import Domain

PAIRS = '13cf53927dd26145662fdac4bd39f8f815fa82b11afc5ecacab56561e5e45cc4'
VIEWS = ('full', 'bare')


def folder(tag):
    return runs/'denotation117'/directory(tag).name


def factors(row, item):
    step, expect = item['step'], item['expected']
    scope = 'first' if step == 0 else 'second'
    yield 'all'
    yield scope
    for name, value in (('cell',row['cell']), ('role',expect['role']), ('method',expect['mode']),
                        ('writer',row['writer']), ('source',row['source']), ('operation',row['operation']),
                        ('focus','target' if expect['inFocus'] else 'other' if row['focus'] else 'none')):
        yield scope+'/'+name+'/'+value
    yield scope+'/cell/'+row['cell']+'/role/'+expect['role']
    yield scope+'/cell/'+row['cell']+'/method/'+expect['mode']


def slim(q):
    expected, gold = q['expected'], q['gold']
    canonical = [x for x in q['choices'] if x['address'] == gold]
    assert len(canonical) == 1 and q['canonical'] == canonical[0]['category']
    strict, narrow, codes = [], [], []
    for x in q['choices']:
        if x['status'] == 'found':
            assert len(x['objects']) == 1
            target = x['objects'][0]
            match = 'target' if target == expected['id'] else 'opposite' if target == expected['other'] else 'other'
            strength = 'weak' if x['guessed'] or x['skipped'] else 'strict'
            assert x['category'] == match+'-'+strength
        else:
            assert x['category'] == x['status'] and x['status'] in ('missing','ambiguous','rejected')
        if x['category'] == 'target-strict':
            strict.append(x['address'])
            if (x['address'] != gold and x['basis'] == canonical[0]['basis'] and
                all(s['source']=='body' and s['anchor']=='reference' and len(s['spans'])==1 and
                    s['category']=='target-strict' for s in (x,canonical[0]))):
                narrow.append(x['address'])
        codes.append([x['address'],x['source'],x['anchor'],x['category']])
    assert strict == q['strict'] and narrow == q['aliases']
    return dict(step=q['step'],expected=expected,gold=gold,canonical=q['canonical'],basisChanged=q['basisChanged'],
                strict=strict,aliases=narrow,choices=codes)


def domains(home, source, original, proof):
    primary = runs/source
    secondary = home/'packs'/Path(source).name
    assert digest(primary/'input4.npz') == original['packed']
    assert digest(primary/'input4.json') == original['metadata']
    assert all(digest(secondary/k) == v for k,v in proof['files'].items())
    menu = read(primary/'input4.json')['menu']
    assert menu['slots'][menu['ops'].index('tool.draw-find')] == ['query']
    found = {}
    for view, path in [('full',primary),('bare',secondary)]:
        _, steps, starts = blend.packed(path, menu)
        found[view] = Domain(path,menu,steps,starts)
    with np.load(secondary/'transport.npz',allow_pickle=False) as z:
        found['teacher'] = z['teacher']
        found['negative'] = z['negative']
    found['find'] = menu['ops'].index('tool.draw-find')
    return found


def validate(row, original, stored, dm):
    assert row['row'] == original['index'] and row['cell'] == original['orderCell']
    assert all(row[k] == original[k] for k in ('id','source','writer','parent','kind','operation','program'))
    assert original['purpose'] == 'pair' and original['outcome'] == 'paired'
    assert dm['teacher'][row['row']] == original['bareIndex']
    assert dm['negative'][row['row']] == (row['kind']=='remark')
    n = 0 if row['kind']=='remark' else 2 if row['operation']=='arrow' else 1
    assert all(len(row[v]) == n for v in VIEWS)
    for view in VIEWS:
        index = row['row'] if view=='full' else original['bareIndex']
        context = dm[view]
        steps = context.block(index)
        assert [k for k,op in enumerate(steps[:,2]) if op == dm['find']] == list(range(n))
        kinds = context.row(index)
        for step,q in enumerate(row[view]):
            assert step == q['step'] and q['gold'] == steps[step,3] and q['gold'] == q['supplied'][view=='full']
            assert q['expected']['inFocus'] == (q['expected']['id'] == row['focus'])
            choices = [c['address'] for c in q['choices']]
            assert choices == list(context.legal(kinds,steps[step],0))
            if n == 2:
                assert q['expected']['role'] == ('to' if (row['cell']=='V1') != bool(step) else 'from')
                assert q['expected']['id'] == row[view][1-step]['expected']['other']
            else:
                assert q['expected']['role'] == 'target'
        row[view] = [slim(q) for q in row[view]]
    for f,b in zip(row['full'],row['bare'],strict=True):
        assert f['expected'] == b['expected'] and f['canonical'] == b['canonical']
    stored.append(row)


def summarize(groups, origins, row):
    for view in VIEWS:
        for q in row[view]:
            choices = q['choices']
            counts = Counter(queries=1,legal=len(choices),strict=len(q['strict']),
                             additionalStrict=int(len(q['strict'])>1),
                             additionalNarrow=int(bool(q['aliases'])),narrow=len(q['aliases']),
                             changedBasis=int(q['basisChanged']),canonicalWrong=int(q['canonical']!='target-strict'))
            counts['label/'+q['canonical']] += 1
            counts.update('candidate/'+c[3] for c in choices)
            for key in factors(row,q):
                groups[view+'/'+key].update(counts)
            which = 'first' if not q['step'] else 'second'
            for address,origin,anchor,category in choices:
                tab = origins['/'.join([view,which,row['cell'],origin,anchor])]
                tab['legal'] += 1
                tab[category] += 1
                tab['canonical'] += int(address==q['gold'])
                tab['narrow'] += int(address in q['aliases'])


def verify(tag):
    home, out = directory(tag), folder(tag)
    assert digest(home/'packs.json') == PAIRS and digest(CONTROL) == TOKEN
    meta, spec = read(home/'packs.json'), read(CONTROL)
    assert meta['trainingOnly'] and not meta['policyInference'] and meta['control'] == TOKEN
    assert digest(home/'index-output.jsonl.gz') == meta['files']['index-output.jsonl.gz']
    with gzip.open(home/'index-output.jsonl.gz') as stream:
        records = {r['id']:r for r in map(json.loads,stream) if 'bareIndex' in r}
    assert len(records) == meta['counts']['paired']
    catalog, tables, receipts = {}, {}, None
    for k,v in meta['sources'].items():
        path = home/'packs'/Path(k).name/'proof.json'
        assert digest(path) == v['proof']
        proof = read(path)
        assert proof['source'] == k and proof['original'] == spec['sources'][k]
        if receipts is None:
            receipts = proof['receipts']
        assert proof['receipts'] == receipts
        catalog[k] = domains(home,k,proof['original'],proof)
        tables[k] = []
    packets, groups, origins = [], defaultdict(Counter), defaultdict(Counter)
    methods = None
    for part, receipt in enumerate(receipts):
        path = out/'audit'/f'part-{part}.json'
        report = read(path)
        assert report['trainingOnly'] and not report['policyInference'] and not report['parameterRules']
        assert report['receipt'] == receipt and report['part'] == part and report['paired'] == PAIRS
        assert report['control'] == TOKEN and report['tag'] == tag
        if methods is None:
            methods = report['methods']
            assert all(digest(root/k) == v for k,v in methods.items())
        assert methods == report['methods']
        data = path.with_suffix('.jsonl.gz').read_bytes()
        assert sha(data) == report['compressed']
        raw = gzip.decompress(data)
        assert sha(raw) == report['raw']
        rows = list(map(json.loads,raw.splitlines()))
        assert len(rows) == report['rows']
        for row in rows:
            reference = records.pop(row['id'])
            assert reference['packet'] == part
            validate(row,reference,tables[row['source']],catalog[row['source']])
            summarize(groups,origins,row)
        packets.append(digest(path))
    assert not records and len(packets) == 120
    sources = {}
    for source,rows in tables.items():
        rows.sort(key=lambda r:r['row'])
        assert len(rows) == meta['sources'][source]['counts']['paired']
        assert [r['row'] for r in rows] == np.flatnonzero(catalog[source]['teacher'] >= 0).tolist()
        path = 'index/'+Path(source).name+'.jsonl.gz'
        sources[source] = dict(file=path,digest=save(out/path,compressed(rows)),rows=len(rows))
    controls = sum(r['kind']=='remark' for rows in tables.values() for r in rows)
    assert controls == meta['counts']['negative']
    for view in VIEWS:
        assert groups[view+'/first']['queries'] == meta['counts']['positive']
        assert groups[view+'/second']['queries'] == sum(r['kind']=='edit' and r['operation']=='arrow'
                                                       for rows in tables.values() for r in rows)
        for scope in ('all','first','second'):
            print(view,scope,dict(groups[view+'/'+scope]),flush=True)
    result = dict(stage='denotation117',tag=tag,control=TOKEN,paired=PAIRS,packets=packets,
                  trainingOnly=True,policyInference=False,negativeControls=controls,
                  sources=sources,methods=methods,verification=digest(Path(__file__)),
                  groups=dict(sorted(groups.items())),origins=dict(sorted(origins.items())))
    print(save(out/'inventory.json',document(result)),flush=True)


if __name__ == '__main__':
    verify(sys.argv[1])
