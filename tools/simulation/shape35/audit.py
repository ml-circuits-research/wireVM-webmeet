"""R33.5. Recount training programs and typed object references without inference."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'models'))
from common.training import data

DATA = ROOT.parent / 'sop-llm-dataset'
assert data.ROOT == DATA
BATCH = DATA / 'datasets/common/simulation/batches'
BACK = BATCH / 'backward31'
RUN = ROOT / 'runs'
LEDGER = ROOT / 'tests/lineage/simulation'
OUT = LEDGER / 'shape35'
CATALOG = DATA / 'worlds/diagram/editor/catalog.sop'
VALUES = DATA / 'worlds/diagram/editor/values.sop'
EFFECTS = DATA / 'worlds/diagram/editor/effects.sop'


def sha(raw):
    return sha256(raw).hexdigest()


def digest(path):
    return sha(path.read_bytes())


def read(path):
    return json.loads(path.read_bytes())


def js(x):
    return json.dumps(x, separators=(',', ':'), ensure_ascii=False).encode()


def rows(path):
    with (gzip.open(path) if path.suffix == '.gz' else path.open('rb')) as stream:
        for line in stream:
            yield json.loads(line)


def value(row, field):
    return row.split(' '+field+'="', 1)[1].split('"', 1)[0]


# Use the editor's registered aliases. The scoring categories never inspect visitor text.
SHAPES = {value(r, 'name'): value(r, 'content') for r in CATALOG.read_text().splitlines()
          if ' category="shape" ' in r}
CONSTANTS = {r.split()[0][1:]: value(r, 'text') for r in VALUES.read_text().splitlines()
             if ' vm.value ' in r}
CREATES = {part.split('"')[0] for line in EFFECTS.read_text().splitlines()
           if any(' must="draw.'+k+'"' in line for k in ('node', 'edge', 'group'))
           for part in line.split(' call="')[1:]}


def literal(address):
    if address in CONSTANTS:
        return CONSTANTS[address]
    if not address.startswith('literal.'):
        return None
    # SOP handles escape each nonalphanumeric UTF-8 byte as underscore and two hex digits.
    parts = address[len('literal.'):].split('_')
    raw = bytearray(parts[0].encode('ascii'))
    for part in parts[1:]:
        raw.append(int(part[:2], 16))
        raw.extend(part[2:].encode('ascii'))
    return raw.decode()


def parse(program):
    """Decode only the typed SOP action table, retaining JS parseProgram field order."""
    calls = []
    for t in program.split():
        if t.startswith('@'):
            assert t == '@t'+str(len(calls)+1)
            calls.append(dict(args={}))
        elif 'type' not in calls[-1]:
            assert t.startswith('tool.')
            calls[-1]['type'] = t
        else:
            k, addr = t.split('=$')
            assert k not in calls[-1]['args']
            calls[-1]['args'][k] = addr
    assert calls
    return calls


def typed(row):
    raw = row['calls']
    return parse(raw) if isinstance(raw, str) else raw


def population(row):
    if 'scene' in row:
        s = row['scene']
        return s['serial'], {o['id'] for o in s['objects'] if o['kind'] == 'node'}
    world = row.get('initial_world')
    if not world:
        return None, set()
    serial = int(world.split(' draw.canvas serial=', 1)[1].split()[0])
    # These are only the public object handles before this turn, never natural language.
    ids = {part.split()[0] for part in world.split(' @')[1:]
           if ' draw.node id="' in part}
    return serial, ids


def origin(row, calls, i):
    serial, prior = population(row)
    target = calls[i]['args']['target']
    if target in prior:
        return 'existing', 'before'
    if serial is None:
        return 'unresolved', 'missing world'
    # Object handles are sequentially allocated by the scene serial. Check each earlier
    # producer explicitly. A preceding draw-node alone does not prove which node changed.
    for call in calls[:i]:
        if call['type'] in CREATES:
            serial += 1
            if target == 'obj'+str(serial):
                if 'after' in row:
                    assert any(o['id'] == target and o['kind'] == 'node' for o in row['after']['objects'])
                return 'new', call['type']
    return 'unresolved', 'unverified pointer'


def role(row, calls, i):
    call = calls[i]
    op, a = call['type'], call['args']
    if op == 'tool.draw-set' and a['property'] != 'p.shape':
        assert literal(a['property']) != 'shape', 'Another shape property address needs a separate count'
    producer = None
    if op == 'tool.draw-node':
        action, address = 'label', a['name']
    elif op == 'tool.draw-shape':
        action, address = 'primitive', a['shape']
    elif op == 'tool.draw-set' and a['property'] == 'p.shape':
        action, producer = origin(row, calls, i)
        address = a['value']
    elif op == 'tool.draw-rename' or (op == 'tool.draw-set' and a['property'] == 'p.label'):
        action, address = 'relabel', a.get('name', a.get('value'))
    else:
        return None
    word = literal(address)
    alias = word.lower() if word else None
    if alias not in SHAPES:
        if action in ('label', 'relabel') and word is not None:
            return None
        alias = 'unresolved'
    return dict(kind=action, value=address, alias=alias, producer=producer)


class Count:
    def __init__(self, name, audit):
        self.name, self.audit = name, audit
        self.total = Counter()
        self.literals = defaultdict(Counter)
        self.aliases = defaultdict(Counter)
        self.how = defaultdict(Counter)
        self.positions = defaultdict(Counter)
        self.producers = defaultdict(Counter)
        self.sources = defaultdict(Counter)

    def add(self, row, index, calls=None):
        assert row.get('split', 'train') == 'train'
        if calls is None:
            calls = typed(row)
        self.total['turns'] += 1
        if not any(c['type'].startswith('tool.draw-') for c in calls):
            return
        self.total['drawTurns'] += 1
        events = []
        for i, call in enumerate(calls):
            if call['type'] == 'tool.draw-node':
                self.total['allNodeLabels'] += 1
            entry = role(row, calls, i)
            if entry is None:
                continue
            k = entry['kind']
            how = row.get('how') or 'unrecorded'
            source = row.get('source') or row.get('writer', 'unrecorded')
            self.total[k] += 1
            self.literals[entry['value']][k] += 1
            self.aliases[entry['alias']][k] += 1
            self.how[k][how] += 1
            self.positions[k][str(i+1)] += 1
            self.sources[source][k] += 1
            if entry['producer']:
                self.producers[k][entry['producer']] += 1
            events.append(dict(step=i+1, how=how, source=source, **entry))
        if events:
            self.total['affectedTurns'] += 1
            self.audit.emit(self.name, row, index, calls, events)

    def report(self):
        both = [v for v, c in self.literals.items() if c['existing'] and c['label']]
        return dict(total=dict(self.total), aliases=dict(self.aliases), literals=dict(self.literals),
                    sharedLiteralIDs=sorted(both), how=dict(self.how), step=dict(self.positions),
                    origin=dict(self.producers), source=dict(self.sources))


class Audit:
    def __init__(self):
        self.counts = {}
        self.sources = {}
        self.notes = {}
        self.raw = bytearray()

    def count(self, name):
        if name not in self.counts:
            self.counts[name] = Count(name, self)
        return self.counts[name]

    def pin(self, path):
        key = str(path.relative_to(ROOT.parent))
        h = digest(path)
        assert self.sources.setdefault(key, h) == h
        return h

    def emit(self, name, row, index, calls, events):
        record = dict(tranche=name, index=index, id=row.get('id'), parent=row.get('parent'),
                      session=row.get('session'), turn=row.get('turn'), calls=calls, events=events)
        self.raw.extend(js(record)+b'\n')

    def save(self, prefix, write):
        result = dict(catalog=SHAPES, creators=sorted(CREATES), evidenceSHA256=sha(self.raw),
                      counts={k: v.report() for k, v in self.counts.items()},
                      sources=self.sources, notes=self.notes)
        text = json.dumps(result, indent=2, sort_keys=True)+'\n'
        dest, trace = OUT/(prefix+'.json'), OUT/(prefix+'.jsonl.gz')
        if write and not dest.exists() and not trace.exists():
            OUT.mkdir(parents=True, exist_ok=True)
            with dest.open('x') as f:
                f.write(text)
            with trace.open('xb') as f:
                f.write(gzip.compress(self.raw, mtime=0))
        else:
            assert dest.read_text() == text
            assert gzip.decompress(trace.read_bytes()) == self.raw
        for name, values in self.counts.items():
            print(name, dict(values.total), flush=True)


def accepted():
    return {'original': BACK/'accepted.jsonl', **{name: BACK/'subscription'/name/'accepted.jsonl'
            for name in ('retry','multiple','timeline','memory','control','balanced','stories')}}


def pairs(audit, cohort):
    path = BACK/'subscription/balanced/goals.jsonl'
    audit.pin(path)
    goals = {r['parent']: r for r in rows(path)}
    assert len(cohort) == len({r['parent'] for r in cohort})
    seen = {r['parent']: r for r in cohort}
    total, aliases, how = Counter(), Counter(), Counter()
    events = []
    for parent, row in seen.items():
        other = goals[parent].get('sibling')
        if not other or row['how'] != 'creation':
            continue
        ref = seen[other]
        assert goals[other]['sibling'] == parent
        assert row['scene'] == ref['scene'] and row['focus'] == ref['focus']
        a, b = row['calls'], ref['calls']
        assert len(a) == len(b) == 1
        assert a[0]['type'] == 'tool.draw-node' and b[0]['type'] == 'tool.draw-set'
        slot = b[0]['args']['property']
        assert a[0]['args']['name'] == b[0]['args']['value']
        total[slot] += 1
        if slot == 'p.shape':
            assert origin(ref,b,0)[0] == 'existing'
            assert role(row,a,0)['kind'] == 'label'
            aliases[a[0]['args']['name']] += 1
            how[ref['how']] += 1
            events.append(dict(label=row['id'], edit=ref['id'], address=a[0]['args']['name'],
                               how=ref['how'], scene=sha(js(row['scene']))))
    audit.notes['balancedSiblings'] = dict(all=total, literalIDs=aliases, how=how, pairs=events)


def sources(audit):
    for path in (CATALOG, VALUES, EFFECTS, data.DATA/'manifest.csv', data.DATA/'edition.json'):
        audit.pin(path)
    legacy = audit.count('editor.train')
    context = audit.count('editor.context')
    for i, (_, row) in enumerate(data.rows(splits=('train',))):
        (context if row['example'] == 'context' else legacy).add(row, i)
    assert legacy.total['turns'] == 895889 and context.total['turns'] == 40425
    for tag, path in accepted().items():
        audit.pin(path)
        cohort = list(rows(path))
        block = audit.count('backward31.'+tag)
        for n, item in enumerate(cohort):
            block.add(item, n)
        if tag == 'balanced':
            pairs(audit, cohort)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Write a new ledger without replacing any file')
    parser.add_argument('--runs', action='store_true', help='Also verify local optimizer inputs')
    opts = parser.parse_args()
    audit = Audit()
    sources(audit)
    audit.save('sources', opts.write)
    if opts.runs:
        from tranches import recount
        trained = Audit()
        recount(trained)
        trained.save('training', opts.write)


if __name__ == '__main__':
    main()
