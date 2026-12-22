"""Verify and stream the archived schedule manifests, training labels and their receipts."""
from collections import Counter
from hashlib import sha256
import json
import math
from pathlib import Path

from evidence import HERE, INSPECT, arrays, Graph, programs, annotate, board, syntax, transfer

ROOT = HERE.parents[2]
LOG = ROOT / 'tests/lineage/simulation'
RUNS = ROOT / 'runs'
PINS = dict(blend86='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46',
            units91='b5e69911efbefe9adb8e2bbd7d32ac65817b7cd5dd8ca78245f48084b7dc3e96',
            endpoints91='347e2e697bd0264d7c907274c6a598597128c0f3bfe649ed2e1ac314c65b4aac')


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for buf in iter(lambda: stream.read(1024*1024), b''):
            h.update(buf)
    return h.hexdigest()


class Sources:
    def __init__(self, stage):
        self.files = {}
        self.stage = stage
        self.logs = LOG / stage
        self.s = self.load(self.logs / 'schedule.json', PINS[stage])
        assert self.s['stage'] == stage
        assert self.load(self.logs / 'inventory.json')['schedule'] == PINS[stage]
        parent = LOG / self.s['parent']
        self.check(parent / 'schedule.json', self.s['prior'])
        archives = self.load(parent / 'audit.json')['archives']
        for policy, expected in self.s['parents'].items():
            assert archives[policy]['archive'] == expected
        self.product = self.load(LOG/'product38/menu.json', self.s['menu'])
        self.ops = {m['op']: m for m in self.product['operations']}
        self.base = self.load(LOG/'coverage/classes.json')
        self.datasets = {self.base['dataset']}
        self.endpoint = self.units = None
        self.control = self.load(LOG/'blend86/schedule.json', PINS['blend86'])
        if stage == 'endpoints91':
            spec = self.s['endpoints']
            assert spec['dataSelection'] == PINS['blend86']
            selection = self.load(self.logs/'selection.json', spec['selection'])
            self.endpoint = self.load(self.logs/'menu.json', selection['endpointMenu'])
            assert self.endpoint['endpointDigest'] == spec['endpointDigest']
            assert self.base['classes'] == self.endpoint['classes']
            self.datasets.add(self.endpoint['menu']['dataset'])
        if stage == 'units91':
            units = self.s['units']
            self.units = self.load(self.logs/'components.json', units['record'])
            assert self.units['base'] == PINS['blend86'] and self.units['manifest'] == units['manifest']
            self.check(ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/circuit91/manifest.json',
                       units['manifest'])
        for dep in [INSPECT, HERE/'audit.py', HERE/'packs.py', HERE/'evidence.py',
                    ROOT/'models/common/encoder.mjs', ROOT/'wireVMTools/diagram/lookup.mjs',
                    ROOT/'wireVMTools/diagram/draw.mjs', ROOT/'models/common/exchanges.mjs',
                    ROOT/'tools/simulation/mass38/train.py', ROOT/'tools/simulation/fit31/encode.mjs',
                    ROOT/'tools/simulation/contrasts74/schedule.py', ROOT/'tools/simulation/circuit91/weights.py',
                    ROOT/'tools/simulation/connect87/relabel.mjs', ROOT/'tools/simulation/endpoints91/schedule.py',
                    ROOT.parent/'soplang-nlu/schemas/syntax/schema.sop',
                    ROOT.parent/'sop-llm-dataset/schemas/diagram/worlds/editor/drawing.sop']:
            self.check(dep)
        self.operations = Counter()
        self.masked = Counter()
        self.packs = {}
        self.weighted = 0.
        self.transfers = 0
        self.episodes = Counter()

    def check(self, path, expected=None):
        name = path.relative_to(ROOT.parent).as_posix()
        if name not in self.files:
            self.files[name] = dict(sha256=digest(path), bytes=path.stat().st_size)
        if expected is not None:
            assert self.files[name]['sha256'] == expected, name
        return path

    def load(self, path, expected=None):
        return json.loads(self.check(path, expected).read_bytes())

    def register(self):
        return dict(stage=self.stage, hashes='sha256', base='directory containing the repositories',
                    modelParent=self.s['parents'], schedule=PINS[self.stage], parent=self.s['prior'],
                    control=PINS['blend86'], files=self.files)

    def packed(self, key, e):
        path = RUNS/key
        meta = self.load(path/'input4.json', e.get('metadata'))
        log = self.check(path/'input4.jsonl', e['trace'])
        assert meta['rows'] == e['rows'] and meta['trace'] == e['trace']
        if not e['rows']:
            assert not log.stat().st_size
            return
        menu = meta['menu']
        assert menu['dataset'] in self.datasets
        if e.get('endpointSource'):
            assert self.endpoint and menu == self.endpoint['menu']
        else:
            assert menu['dataset'] == self.base['dataset']
        assert menu['constants'] == len(self.product['constants'])
        for i, op in enumerate(menu['ops']):
            if op:
                spec = self.ops[op]
                assert spec['index'] == i and menu['slots'][i] == [s['key'] for s in spec['slots']]
        g = Graph(arrays(self.check(path/'input4.npz', e.get('packed'))),
                  self.base['classes'], self.product['constants'])
        assert len(g.memory) == len(g.lens) == e['rows']
        with log.open('rb') as f:
            for (i, calls), line in zip(programs(g, menu), f, strict=True):
                record = json.loads(line)
                ctx = record.get('context', record)
                assert ctx['condition'] == 'input4' and g.memory[i] == ctx['world']
                yield i, g, calls, record, ctx

    def rows(self):
        for key, e in self.s['sources'].items():
            info = dict(rows=e['rows'], trace=e['trace'], zone=e.get('zone'), campaign=e.get('writer'),
                        weighted='weights' in e, packedPinned='packed' in e, sourceScene=e.get('accepted'))
            self.packs[key] = info
            weight = None
            if 'weights' in e:
                weight = memoryview(self.check(LOG/e['weightFile'], e['weights']).read_bytes()).cast('f')
                assert len(weight) == e['rows'] and all(math.isfinite(f) and f > 0 for f in weight)
            parent = None
            transfers = 0
            if 'endpointSource' in e:
                name = e['endpointSource']
                plan = self.s['endpoints']['byPack'][name]
                proof = self.load(RUNS/key/'proof.json', e['endpointProof'])
                assert plan['proof'] == e['endpointProof'] and plan['receipt'] == proof['receipt']
                assert plan['original'] == self.control['sources'][name]
                parent = self.packed(name, plan['original'])
                info['endpointSource'] = name
            unit = self.units is not None and key in self.units['byPack']
            if unit:
                expected = self.units['byPack'][key]
                self.check(RUNS/key/'units.json', expected['sourceProof'])
                info['componentOf'] = expected['original']
            decisions = masked = n = 0
            mass = 0.
            for i, g, calls, trace, ctx in self.packed(key, e):
                assert i == n
                n += 1
                state, focus = board(g)
                annotate(g, calls, focus)
                if parent is not None:
                    idx, old, initial, reference, _ = next(parent)
                    assert i == idx
                    if (trace.get('relabel') or {}).get('changes'):
                        annotate(old, initial, set(focus))
                    transfers += transfer(old, initial, g, calls, trace, reference)
                    del old
                if unit:
                    chunk = trace['circuit91']
                    episode = chunk['episode']
                    assert chunk['unit'] == self.episodes[episode]
                    assert len(chunk['indices']) == len(calls)
                    self.episodes[episode] += 1
                self.operations['STOP'] += 1
                decisions += 1
                for c in calls:
                    op = c['op']
                    ident = op if op.startswith('tool.') else 'tool.draw-' + op
                    c['full'] = ident
                    c['owner'] = self.ops[ident]['owner'] or 'unassigned'
                    if c['keep']:
                        self.operations[ident] += 1
                        decisions += 1
                    else:
                        self.masked[ident] += 1
                        masked += 1
                w = float(weight[i]) if weight is not None else 1.
                mass += w * (len(calls) + 1)
                yield key, i, trace, ctx, calls, w, g, state, syntax(g, ctx)
                del g
            assert n == e['rows']
            if weight is not None:
                self.weighted += mass
            if parent is not None:
                assert next(parent, None) is None and transfers == plan['totals']['removedLookups']
                self.transfers += transfers
            info.update(supervisedDecisions=decisions, maskedDecisions=masked, allDecisionMass=mass,
                        linkedParentLookups=transfers)
        assert self.operations == Counter(self.s['operations'])
        assert self.operations['STOP'] == self.s['rows']
        # This is the schedule's own integer accounting for packs with row scales.
        assert abs(self.weighted - self.s['weightedDecisions']) < 1
        if self.units is not None:
            assert self.episodes.total() == self.s['zones']['units']['turns']
            assert len(self.episodes) == sum(row['episodes'] for row in self.units['byPack'].values())
        if self.endpoint:
            assert self.transfers == self.s['endpoints']['counts']['removedLookups']
