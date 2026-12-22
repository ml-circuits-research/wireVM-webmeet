"""Match every retained first-message training label to the exact Claude Code response."""
from collections import Counter
from hashlib import sha256
import gzip
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[3]
ledger = root / 'tests/lineage/simulation'
data = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
sub = data / 'backward31/subscription'


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def signature(value):
    return sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def verify(campaign, archive, selected, job_path):
    folder = sub / campaign
    jobs = read(job_path)
    if campaign == 'entryauthor49':
        job, = jobs['items']
        assert job['state'] == 'done' and campaign in job['script']
    else:
        job = jobs['knowledge']
        assert job['exit'] == 0 and campaign in job['command']
    packet_index = folder / 'inputs.jsonl'
    packets, authored = [], {}
    for i, line in enumerate(packet_index.open()):
        prompt = json.loads(line)
        path = folder / f'part-{i}.jsonl'
        receipt = read(path)
        assert prompt['i'] == receipt['i'] == i
        assert prompt['ids'] == receipt['ids']
        assert signature(prompt['body']) == receipt['request']
        assert receipt['provider'] == 'claude-code' and receipt['model'] == 'claude-opus-5-5'
        assert receipt['code'] == 0 and receipt['num_turns'] == 1 and receipt['subtype'] == 'success'
        raw = json.loads(receipt['raw'])['messages']
        assert len(raw) == len(receipt['ids']) == len(receipt['output'])
        answers = {m['key']: m['say'] for m in raw}
        for key, uid in enumerate(receipt['ids']):
            assert uid not in authored
            assert receipt['output'][key]['say'] == answers[key]
            authored[uid] = (i, key, answers[key])
        packets.append(dict(index=i, request=receipt['request'], receipt=digest(path), sent=len(raw), selected=0))
    matches, intents = set(), Counter()
    for line in gzip.open(archive):
        r = json.loads(line)
        key = r['id'] + '#0'
        if key not in selected:
            continue
        assert key not in matches and r['split'] == 'train' and r['accepted'] and not r['policyUsed']
        origin = r['origin']['source']
        assert origin['campaign'] == campaign
        part, index, text = authored[r['id']]
        assert origin.get('index', origin.get('part')) == part and origin['key'] == index
        assert len(r['turns']) == 1 and r['turns'][0]['say'] == text
        packets[part]['selected'] += 1
        matches.add(key)
        intents[r['parent'].split('.')[-1] if campaign == 'entryauthor49' else 'knowledge'] += 1
    assert selected == matches
    return dict(job=job['id'], jobManifest=digest(job_path), model=receipt['model'], provider=receipt['provider'],
                packets=packets, requests=digest(packet_index), archive=digest(archive),
                assigned=len(authored), retained=len(matches), exactTextMatches=len(matches), intents=intents,
                idDigest=signature(sorted(matches)))


def report():
    census = read(ledger / 'first86/training.json')
    schedule = ledger / 'order74/schedule.json'
    assert digest(schedule) == census['schedule']
    sources = read(schedule)['sources']
    selected = {'entryauthor49': set(), 'sources38': set()}
    for name in sorted({k for section in census['archived'].values() for k in section['sources']}):
        path = root / 'runs' / name / 'input4.jsonl'
        assert digest(path) == sources[name]['trace']
        for row in map(json.loads, path.open()):
            if name == 'trunk59/s1/live50-entry':
                selected['entryauthor49'].add(row['id'])
            elif row['key'] == 'conversationPlans38/knowledge':
                selected['sources38'].add(row['id'])
    entry = verify('entryauthor49', data / 'response48/entry/records.jsonl.gz',
                   selected['entryauthor49'], sub / 'entryauthor49/jobs.json')
    knowledge = verify('sources38', data / 'conversationPlans38/knowledge/records.jsonl.gz',
                       selected['sources38'], ledger / 'conversationPlans38/core-jobs.json')
    assert entry['intents'] == {'greet':448, 'interview':521} and knowledge['intents'] == {'knowledge':118}
    return dict(schedule=digest(schedule), entryauthor49=entry, sources38=knowledge)


if __name__ == '__main__':
    assert sys.argv[1:] in ([], ['--write'])
    data_out = report()
    content = json.dumps(data_out, sort_keys=True, indent=2) + '\n'
    target = ledger / 'twins88/provenance.json'
    if sys.argv[1:] and not target.exists():
        with target.open('x') as f:
            f.write(content)
    assert target.read_text() == content
    for name in ('entryauthor49','sources38'):
        r = data_out[name]
        print(name, r['job'], r['model'], r['exactTextMatches'], 'of', r['retained'])
