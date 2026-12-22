"""Validate complete writer packets, retain every replay, then encode only the requested shard.

Use 'check <source> 0 1 ...' for a read-only packet check. 'assemble <source>' needs
the whole campaign. An explicit '--version <name> --packets 0 1 ...' writes a
separate snapshot. 'encode <source> 0 1 ...' runs through pworker.
"""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RUNS = ROOT / 'runs'
DATA = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
SOURCES = {'twins88': ('twins', 3), 'interleave88': ('joint', 6)}


def read(path):
    return json.loads(path.read_bytes())


def digest(content):
    return sha256(content).hexdigest()


def encoded(row):
    return (json.dumps(row, ensure_ascii=False, separators=(',', ':')) + '\n').encode()


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        with path.open('xb') as writer:
            writer.write(data)
    assert path.read_bytes() == data, f'Existing output differs at {path}. Use a new version.'


def destination(source, version):
    folder = DATA / source / 'replayed'
    if version:
        assert re.fullmatch(r'[a-z][a-z0-9-]*', version), version
        return folder / version, source + '-' + version
    return folder, source


def submissions(source, indices):
    # Share the immutable packet, writer, request body, ordered IDs, dispatch claims
    # and JSON correction checks with replay. This does not invoke the writer.
    code = """
import { packet } from './tools/simulation/author38/submitted.mjs'
const [source,...indices] = process.argv.slice(1)
for (const i of indices) {
  const p = packet(source,Number(i))
  if (!p) throw Error('No writer receipt for packet '+i)
  console.log(JSON.stringify(p))
}
"""
    output = subprocess.check_output(['node', '--input-type=module', '-e', code, source, *map(str, indices)],
                                     cwd=ROOT, env={**os.environ, 'SOP_LLM_DATASET':str(ROOT.parent/'sop-llm-dataset')})
    return list(map(json.loads, output.split(b'\n')[:-1]))


def signature(calls):
    """Only typed operations and their ordered slot names, never a literal value."""
    return tuple(c['type']+'('+','.join(sorted(c['args']))+')' for c in calls)


class Author:
    def __init__(self):
        self.models = Counter()
        self.lengths = Counter()
        self.forms = Counter()
        self.sequences = Counter()
        self.openings = Counter()
        self.category = defaultdict(Counter)
        self.spoken = set()
        self.n = self.accepted = self.calls = 0

    def add(self, item, say):
        self.n += 1
        self.models[item['writer']] += 1
        if say:
            # Same two-word convention as contrasts74/opening_counts.py.
            # This is descriptive and independent of replay success.
            first = ' '.join(re.findall(r"[\w'’]+", say.casefold())[:2])
            self.spoken.add(' '.join(say.casefold().split()))
            self.openings[first] += 1
            self.category[item['category']][first] += 1
            self.lengths[len(say.split())] += 1
        if item['accepted']:
            self.accepted += 1
            forms = signature(item['row']['calls'])
            self.forms.update(forms)
            self.sequences[forms] += 1
            self.calls += len(forms)

    def report(self):
        def opening(counter):
            first, n = counter.most_common(1)[0] if counter else ('', 0)
            return dict(n=counter.total(), distinct=len(counter), mostCommon=first, count=n)
        lengths = sorted(self.lengths.elements())
        words = dict(counts=dict(sorted(self.lengths.items())), total=sum(lengths))
        if lengths:
            words.update(min=lengths[0], median=(lengths[(len(lengths)-1)//2]+lengths[len(lengths)//2])/2,
                         max=lengths[-1])
        return dict(models=self.models, assignments=self.n, authored=len(lengths), distinctMessages=len(self.spoken),
                    verified=self.accepted, rejected=self.n-self.accepted, lengths=words,
                    openings=opening(self.openings),
                    byCategory={k:opening(v) for k,v in sorted(self.category.items())},
                    calls=self.calls, distinctForms=len(self.forms), typedForms=dict(sorted(self.forms.items())),
                    distinctTypedSequences=len(self.sequences))


def verify_turn(source, p, row, proof, say):
    assert row['say'] == say and say and say.strip()
    assert row['scene'] == p['scene'] and row['focus'] == p['focus']
    assert row['split'] == 'train' and row['calls'] and proof
    assert signature(row['calls']) == signature(p['calls']), p['id']
    for key in ('expectedStart','afterDigest','exchange'):
        assert re.fullmatch('[0-9a-f]{64}', row[key])
    assert row['syntax'] and row['sourceOrder'] and row['replySyntax'] and row['reply']
    if source == 'twins88':
        assert not row['history'] and row.get('openingAxis') == p.get('openingAxis')
        assert row['afterDigest'] == p['trail'][0]['effect']
        assert row['reply'] == p['reply']
        # A recorded spelling or lemma change may alter the input term only.
        if p['category'] == 'knowledge':
            proof = {**proof, 'subject':p['proof']['subject']}
        assert proof == p['proof']
    else:
        assert proof == p['proof']
        assert row['composeKnowledge'] is True and row['opening'] == p['context']['kind']
        assert row['afterDigest'] == p['proof']['after']
        assert len(row['history']) == int(row['opening'] == 'visitor')
        assert bool(row.get('initialQuestion')) == (row['opening'] == 'assistant')
        if row['opening'] != 'board':
            assert row['openingAxis'] == p['context']['q']['id']
        for prior in row['history']:
            assert prior['syntax'] and prior['sourceOrder'] and prior['replySyntax'] and prior['reply']
            assert prior['calls'] and prior['afterDigest'] and prior['expectedStart']


def verify_packet(source, number, receipt, allocation, reader, plans, authors):
    slug = SOURCES[source][0]+'-'+str(number)
    path = RUNS / source / 'probe' / slug
    header = read(path.with_suffix('.json'))
    assert header['slug'] == slug and header['plans'] == allocation['sha256'] and header['reader'] == reader
    for k in ('sourceHash','campaign','part','writer'):
        assert header[k] == receipt[k], (slug, k)
    assert header.get('receiptCorrections') == receipt.get('edits')
    body = gzip.decompress(path.with_suffix('.jsonl.gz').read_bytes())
    assert digest(body) == header['raw'] and body.endswith(b'\n')
    records = list(map(json.loads, body.splitlines()))
    assert len(records) == len(plans) == 100
    assert [p['id'] for p in plans] == receipt['ids'] == [r['id'] for r in records]
    # Missing or repeated author keys cannot contribute a target.
    wording = {}
    for item in receipt['items']:
        key = item.get('key')
        if type(key) is int and 0 <= key < 100:
            wording[key] = None if key in wording else item.get('say')
    counts, errors = defaultdict(lambda:dict(n=0,accepted=0)), Counter()
    for j, (p, item) in enumerate(zip(plans, records, strict=True)):
        assert item['index'] == number*100+j and item['parent'] == p['family'], p['id']
        assert item['writer'] == receipt['writer']
        assert item['category'] == p.get('scope',p.get('category'))
        assert isinstance(item['accepted'],bool)
        say = wording.get(j)
        counts[item['category']]['n'] += 1
        if item['accepted']:
            row = item['row']
            assert all(row[k] == item[k] for k in ('id','parent','category','writer'))
            assert 'error' not in item
            verify_turn(source, p, row, item['proof'], say)
            counts[item['category']]['accepted'] += 1
        else:
            assert item['error'] and not item.get('row')
            if isinstance(say,str):
                assert item['say'] == say
            errors[re.split('[:\n]',item['error'])[0]] += 1
        authors[receipt['campaign']].add(item,say if isinstance(say,str) else None)
    assert dict(counts) == header['counts'] and dict(errors) == header['errors'], slug
    return header, body, records


def assemble(source, indices=None, *, version=None, check=False):
    total = 10*SOURCES[source][1]
    selected = sorted(indices) if indices else list(range(total))
    assert selected and len(set(selected)) == len(selected) and selected[0] >= 0 and selected[-1] < total
    assert check or version or selected == list(range(total)), 'Partial campaign requires a fresh named version.'
    folder, prefix = destination(source, version)
    src = DATA / source
    proof = read(src/'allocation.json')
    reader = read(ROOT.parent/'soplang-nlu/tests/fixtures/webmeet/source-order.json')
    reader = {k:reader[k] for k in ('bundle','model')}
    assert proof.get('reader',reader) == reader
    raw = gzip.decompress((src/'plans.jsonl.gz').read_bytes())
    assert digest(raw) == proof['sha256']
    plans = list(map(json.loads,raw.splitlines()))
    del raw
    order = list(map(json.loads,(src/'order.jsonl').open('rb')))
    registry = list(map(json.loads,(src/'assignments.jsonl').open('rb')))
    assert len(order) == len({(p['campaign'],p['part']) for p in order}) == total
    assert len(plans) == len(registry) == proof['count'] == total*100
    assert len(plans) == len({p['id'] for p in plans}) == len({p['key'] for p in plans})
    for i, (p,r) in enumerate(zip(plans,registry,strict=True)):
        assert all(p[k] == r[k] for k in ('id','key','family')) and p['split'] == 'train'
        assert all(order[i//100][k] == r[k] for k in ('campaign','part'))
        if source == 'interleave88':
            assert p['verified'] is True
    headers, errors, sizes, opening = [], Counter(), Counter(), Counter()
    authors = defaultdict(Author)
    replay, scenes = bytearray(), defaultdict(bytearray)
    families = {}
    for i, receipt in zip(selected, submissions(source,selected),strict=True):
        h, raw, rows = verify_packet(source,i,receipt,proof,reader,plans[100*i:100*(i+1)],authors)
        headers.append(h)
        errors.update(h['errors'])
        replay.extend(raw)
        for item in rows:
            if not item['accepted']:
                continue
            row = item['row']
            # A stable hash maps every occurrence of a family to a single shard,
            # independent of packet order, failures and writer.
            parent = row['parent']
            shard = int(digest(parent.encode()),16) % SOURCES[source][1]
            slug = prefix + '-' + str(shard)
            assert slug == families.setdefault(parent,slug)
            scenes[slug].extend(encoded(row))
            sizes[slug] += 1
            opening[row.get('opening','board')] += 1
    attempts = 100*len(selected)
    assert attempts == sizes.total()+errors.total() == sum(author.n for author in authors.values())
    assert sizes.total() == sum(author.accepted for author in authors.values())
    info = dict(lane='contrast', source=source, plans=proof['sha256'], reader=reader, attempts=attempts,
                verified=sizes.total(), errors=errors, packets=headers, raw=digest(replay), turns=sizes,
                families=len(families), partition='sha256(UTF-8 family) modulo '+str(SOURCES[source][1]),
                openings=opening, authorLedgers={who:a.report() for who,a in sorted(authors.items())},
                scenes={name:digest(text) for name,text in sorted(scenes.items())})
    if version:
        info.update(version=version, packetIndices=selected, complete=len(selected)==total)
    if not check:
        assert version or len(scenes) == SOURCES[source][1]
        for name, body in sorted(scenes.items()):
            save(RUNS/name/'scene.jsonl',body)
        save(folder/'contrast.jsonl.gz',gzip.compress(bytes(replay),compresslevel=5,mtime=0))
        save(folder/'contrast.json',(json.dumps(info,indent=2)+'\n').encode())
    print('checked' if check else 'assembled',prefix,attempts,info['verified'],dict(sizes),dict(errors),flush=True)
    return info


def encode(source, shards, *, version=None):
    """Only call through pworker. Validate immutable existing encodings instead of rebuilding them."""
    os.environ.update(WEBMEET_ACK='1', WEBMEET_NOMINAL_SPANS='1', WEBMEET_ORDERED='1',
                      WEBMEET_COMPOSE_KNOWLEDGE='1')
    assert not os.environ.get('RELABEL54') and os.environ.get('WEBMEET_SEGMENTS') != '1'
    folder, prefix = destination(source, version)
    info = read(folder / 'contrast.json')
    assert info['source'] == source and info['lane'] == 'contrast'
    assert info['plans'] == read(DATA/source/'allocation.json')['sha256']
    assert info.get('version') == version
    assert digest(gzip.decompress((folder/'contrast.jsonl.gz').read_bytes())) == info['raw']
    assert sum(info['turns'].values()) == info['verified'] == info['attempts'] - sum(info['errors'].values())
    line = HERE.parent/'fit31/encode.mjs'
    assert 'WEBMEET_COMPOSE_KNOWLEDGE' in line.read_text()
    spec = spec_from_file_location('mass38pack',HERE.parent/'mass38/pack.py')
    base = module_from_spec(spec)
    spec.loader.exec_module(base)
    assert len(set(shards)) == len(shards)
    for shard in shards:
        assert 0 <= shard < SOURCES[source][1]
        slug = prefix+'-'+str(shard)
        path = RUNS / slug / 'scene.jsonl'
        assert info['scenes'][slug] == digest(path.read_bytes())
        out = RUNS / 'mass38' / slug
        if not (out/'input4.json').exists():
            base.run(slug)
        summary = read(out/'input4.json')
        overlap = read(out/'overlap.json')
        assert summary['accepted'] == overlap['accepted'] == info['scenes'][slug]
        assert summary['trace'] == digest((out/'input4.jsonl').read_bytes())
        assert summary['overlap'] == digest((out/'overlap.json').read_bytes())
        assert (out/'input4.npz').stat().st_size > 0
        assert summary['input'] == 'input4'
        assert info['turns'][slug] == overlap['rows']
        excluded = set(overlap['excludeParents'])
        with path.open('rb') as stream, (out/'input4.jsonl').open('rb') as log:
            used = (r for r in map(json.loads,stream) if r['parent'] not in excluded)
            n = turns = decisions = 0
            for row, trace in zip(used,map(json.loads,log),strict=True):
                assert all(row[k] == trace[k] for k in ('id','parent','writer'))
                assert trace['after'] == row['afterDigest'] and trace['turns'] == len(row['history'])
                assert trace['prefix']+1 == len(row['calls'])
                assert trace['context']['condition'] == 'input4'
                if row.get('initialQuestion'):
                    assert trace['context']['turns'] and set(trace['context']['turns']) == {'assistant'}
                n += 1
                turns += bool(row['history'])
                decisions += len(row['calls'])+1
        assert summary['rows'] == n and summary['decisions'] == decisions and summary['withHistory'] == turns
        print(slug,'verified',n,'decisions',decisions,'history',turns,'excluded families',len(excluded),
              'trace',summary['trace'],flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    for action in ('assemble','check','encode'):
        command = sub.add_parser(action)
        command.add_argument('source',choices=sorted(SOURCES))
        if action != 'check':
            command.add_argument('--version')
        if action == 'assemble':
            command.add_argument('--packets',nargs='+',type=int)
        elif action == 'encode':
            command.add_argument('shards',nargs='+',type=int)
        else:
            command.add_argument('packets',nargs='+',type=int)
    options = parser.parse_args()
    if options.action == 'encode':
        encode(options.source,options.shards,version=options.version)
    elif options.action == 'check':
        assemble(options.source,options.packets,check=True)
    else:
        if options.packets and not options.version:
            parser.error('Use --version to keep any subset separate from the complete campaign')
        assemble(options.source,options.packets,version=options.version)
