"""Join only scheduled, supervised train rows to their author-independent board and typed task."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from contextlib import ExitStack, contextmanager
import gzip
from hashlib import sha256
import json
from pathlib import Path
import runpy
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RUNS = ROOT / 'runs'
ARCHIVE = ROOT / 'tests/lineage/simulation'
DATA = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
CONTROL = '919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'
PAIRS = '7d76527d93cbf3a40f8074967609eeea6a4cc4d851e392068173010652aef6ea'
PROJECTS = ['connections86', 'renames86', 'contrasts96']
CODEC = HERE.parent / 'effects92/inspect.py'
array_view = runpy.run_path(str(CODEC))['array_view']
EDITS = {'tool.draw-arrow', 'tool.draw-set', 'tool.draw-scale', 'tool.draw-rename', 'tool.draw-node'}
READS = {'tool.draw-find', 'tool.draw-inspect', 'tool.dialog-reply'}


def jsonline(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def fingerprint(v):
    return sha256(jsonline(v).encode()).hexdigest()


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def save(path, doc):
    with path.open('x', encoding='utf8') as stream:
        json.dump(doc, stream, ensure_ascii=False, indent=2, sort_keys=True, allow_nan=False)
        stream.write('\n')


def records(path):
    with (gzip.open(path, 'rb') if path.suffix == '.gz' else path.open('rb')) as stream:
        yield from map(json.loads, stream)


@contextmanager
def output(path):
    with path.open('xb') as raw:
        with gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0, compresslevel=3) as stream:
            yield lambda x: stream.write((jsonline(x) + '\n').encode())


class Inputs:
    def __init__(self):
        self.files = {}
        self.blend = self.read(ARCHIVE / 'blend86/schedule.json', CONTROL)
        self.pairs = self.read(ARCHIVE / 'pairs96/packs.json', PAIRS)
        assert self.pairs['control'] == CONTROL and self.pairs['reader'] == self.blend['reader']
        assert self.pairs['menu'] == self.blend['menu']
        self.sources = {k: e for k, e in self.blend['sources'].items() if e.get('writer') in PROJECTS[:2]}
        assert self.sources.keys().isdisjoint(self.pairs['sources'])
        self.sources.update(self.pairs['sources'])
        self.check(CODEC)
        self.check(HERE / 'prepare.py')

    def check(self, file, expected=None):
        rel = file.relative_to(ROOT.parent).as_posix()
        if rel not in self.files:
            self.files[rel] = dict(sha256=digest(file), bytes=file.stat().st_size)
        assert expected is None or self.files[rel]['sha256'] == expected, rel
        return file

    def read(self, file, expected=None):
        return json.loads(self.check(file, expected).read_bytes())

    def plans(self, project):
        directory = DATA / project
        allocation = self.read(directory / 'allocation.json')
        content = gzip.decompress(self.check(directory / 'plans.jsonl.gz').read_bytes())
        assert sha256(content).hexdigest() == allocation['sha256']
        plans = {}
        for plan in map(json.loads, content.splitlines()):
            assert plan['split'] == 'train' and plan['id'] not in plans
            plans[plan['id']] = plan
        assert len(plans) == allocation['count']
        return plans

    def rows(self, key, entry, plans):
        folder = RUNS / key
        meta = self.read(folder / 'input4.json', entry['metadata'])
        assert entry['rows'] == meta['rows'] and entry['trace'] == meta['trace']
        log = self.check(folder / 'input4.jsonl', entry['trace'])
        blocked = set(self.read(folder / 'overlap.json', entry['overlap'])['excludeParents'])
        scene = self.check(RUNS / Path(key).name.removeprefix('blend86-') / 'scene.jsonl', entry['accepted'])
        assert meta['accepted'] == entry['accepted']
        data = self.check(folder / 'input4.npz', entry['packed'])
        with ZipFile(data) as pack:
            dev = array_view(pack, 'dev', '|b1')
            assert len(dev) == entry['rows'] and not any(dev)
            gold = array_view(pack, 'gold', '<i4', 7)
            mask = array_view(pack, 'mask', '<f4') if 'mask.npy' in pack.namelist() else None
        weights = None
        if 'weights' in entry:
            weights = memoryview(self.check(ARCHIVE / entry['weightFile'], entry['weights']).read_bytes()).cast('f')
            assert len(weights) == len(dev)
        selected = (s for s in records(scene) if s['parent'] not in blocked)
        n = start = 0
        for i, (row, t) in enumerate(zip(selected, records(log), strict=True)):
            plan = plans[row['situation']]
            assert row['split'] == plan['split'] == 'train'
            assert t['parent'] == row['parent'] == plan['family'] and row['id'] == t['id']
            assert row['writer'] == t['writer'] and row['sourceOrder'] and t['turns'] == len(row['history'])
            # Inspect commits the same scene with re-ordered JSON keys. fit31 uses
            # the actual preceding commit, while pack.py stores the source object.
            assert row['scene'] == plan['scene']
            if row['history']:
                preceding = row['history'][-1]
                assert preceding['after'] == row['scene'] and preceding['afterDigest'] == t['before']
            else:
                assert fingerprint(row['scene']) == t['before']
            assert fingerprint(row['syntax']) == t['input'] and fingerprint(row['calls']) == t['labels']
            assert row['afterDigest'] == t['after'] and t['context']['condition'] == 'input4'
            assert t['prefix'] == len(row['calls']) - 1
            actions = [c['type'] for c in row['calls']]
            assert set(actions) <= EDITS | READS
            labels = []
            for name in [*actions, None]:
                record = list(gold[7 * start:7 * (start + 1)])
                assert record[0] == i and meta['menu']['ops'][record[2]] == name
                labels.append(record[1:])
                start += 1
            supervised = list(mask[start - len(labels):start]) if mask is not None else [1.] * len(labels)
            assert len(supervised) == len(labels) and all(x in (0., 1.) for x in supervised)
            edits = sum(op in EDITS for op in actions)
            weight = float(weights[i]) if weights is not None else 1.
            assert weight > 0
            meta_row = dict(pack=key, index=i, source=row['id'], family=row['parent'], situation=row['situation'],
                            pair=row.get('pair'), writer=row['writer'], opening=row.get('opening', 'board'),
                            zone=row['zone'], split='train', weight=weight, mask=supervised, order=row['sourceOrder'],
                            gold=labels, actions=actions, edits=edits, trace=t)
            n += 1
            yield plan, meta_row, row
        assert n == entry['rows'] and 7 * start == len(gold)


def build(out, lanes):
    assert __debug__ and lanes >= 1
    inputs = Inputs()
    out.mkdir(parents=True, exist_ok=False)
    counts = defaultdict(Counter)
    keys = {k: v['rows'] for k, v in inputs.sources.items()}
    paths = [out / f'work-{i}.jsonl.gz' for i in range(lanes)]
    situations = set()
    totals = [Counter() for _ in paths]
    with ExitStack() as scope:
        writers = [scope.enter_context(output(path)) for path in paths]
        for project in PROJECTS:
            plans = inputs.plans(project)
            grouped = defaultdict(dict)
            for key, entry in inputs.sources.items():
                if entry['writer'] != project:
                    continue
                for plan, source, row in inputs.rows(key, entry, plans):
                    case = plan['id']
                    assert plan['family'] not in inputs.pairs['excludedParents']
                    group = plan.get('pair', case)
                    if case not in grouped[group]:
                        assert case not in situations
                        situations.add(case)
                        grouped[group][case] = dict(plan=plan, rows=[])
                    grouped[group][case]['rows'].append(dict(source=source, row=row))
                    counts[project]['rows'] += 1
                    counts[project][str(source['edits']) + '-edits'] += 1
                    counts[project]['with-mask'] += int(not all(source['mask']))
            for group, cases in sorted(grouped.items()):
                families = {item['plan']['family'] for item in cases.values()}
                assert len(families) == 1
                family = next(iter(families))
                for item in cases.values():
                    turns = item['rows']
                    plan = item['plan']
                    assert len(turns) == len(plan['trail'])
                    for i, (entry, step) in enumerate(zip(turns, plan['trail'], strict=True)):
                        row = entry['row']
                        assert row['isFinal'] == (i == len(turns) - 1)
                        assert row['afterDigest'] == step['effect']
                        assert entry['source']['actions'] == [c['type'] for c in step['calls']]
                    if project == 'contrasts96':
                        assert len(turns) == 1
                        assert turns[0]['row']['pairComplete'] == (len(cases) == 2)
                        assert turns[0]['row']['pair'] == group
                lane = int(fingerprint([project, family])[:12], 16) % lanes
                work = dict(project=project, group=group, family=family, cases=list(cases.values()), split='train')
                writers[lane](work)
                totals[lane]['groups'] += 1
                totals[lane]['rows'] += sum(len(x['rows']) for x in cases.values())
                counts[project]['groups'] += 1
                counts[project]['situations'] += len(cases)
            del plans, grouped
    assert sum(keys.values()) == sum(t['rows'] for t in totals)
    assert counts['contrasts96']['rows'] == inputs.pairs['rows']
    save(out / 'sources.json', dict(base='parent of four repositories', sha256=True, files=inputs.files))
    manifest = dict(stage='position98', split='train', blend86=CONTROL, pairs96=PAIRS, reader=inputs.blend['reader'],
                    controlRows=inputs.blend['rows'] + inputs.pairs['rows'], sources=keys,
                    sourceRegister=digest(out / 'sources.json'), scope=sum(keys.values()), counts=counts,
                    lanes=[dict(**t, file=f.name, sha256=digest(f)) for f, t in zip(paths, totals, strict=True)])
    save(out / 'manifest.json', manifest)
    print(jsonline(dict(counts=counts, rows=manifest['scope'], lanes=totals)))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Use the interpreter with assertions enabled')
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('out', type=Path)
    cli.add_argument('lanes', type=int)
    args = cli.parse_args()
    build(args.out, args.lanes)
