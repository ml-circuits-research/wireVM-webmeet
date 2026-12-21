"""Verify existing lineage and count literal reuse. Read no sealed examples."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
import sys
from pathlib import Path

MODELS = Path(__file__).resolve().parents[1] / 'models'
sys.path.insert(0, str(MODELS / 'common/training'))
from data import PIN, DATA, extras, groups, training_groups

POLICY = MODELS / 'splits.json'
SPLITS = json.loads(POLICY.read_text())
WORKSPACE = MODELS.parents[1]


def digest(text):
    return sha256(text.encode()).digest()


def signature(turns):
    return digest(json.dumps(turns, ensure_ascii=False, separators=(',', ':')))


def inspector():
    plan = SPLITS
    assert PIN == json.loads((MODELS / plan['pins']).read_text())
    assert plan['supplements'] == list(PIN['supplements'])
    assert DATA == (WORKSPACE / plan['base']).resolve()
    assert not plan['sealed']['readableByTrainer']
    assert plan['newConversations'] == [], 'Register new lineage checks before adding variants'
    train = plan['training']['split']
    dev = plan['development']['checkpointSplit']
    test = plan['development']['continuitySplit']
    assert [train, dev, test] == ['train', 'dev', 'test']
    counts = defaultdict(Counter)
    sessions, messages = set(), set()
    sources = defaultdict(Counter)
    lengths = defaultdict(Counter)
    actions = defaultdict(Counter)

    def record(name, texts, learn=False):
        stats = counts[name]
        stats['sessions'] += 1
        stats['turns'] += len(texts)
        group = signature(texts)
        words = [digest(t) for t in texts]
        if learn:
            sessions.add(group)
            messages.update(words)
        else:
            stats['sameEntireTextSequenceAsTrain'] += group in sessions
            stats['sameIndividualTextAsTrain'] += sum(h in messages for h in words)

    for name, split in [('train', train), ('checkpoint', dev)]:
        for g in training_groups(plan['modules'], [split]):
            source = g[0]['source']
            weak = source in PIN['weak_labels']
            tag = 'weak' if weak else name
            assert all(r['split'] == split and r['source'] == source for r in g)
            assert not weak or split == train
            record(tag, [r['text'] for r in g], split == train)
            for r in g:
                if r.get('example') == 'context':
                    continue
                sources[tag][source] += 1
                types = [v for v in r['calls'].split() if v.startswith('tool.')]
                actions[tag].update(set(types))
                lengths[tag][len(types)] += 1
    for g in groups([test]):
        if g[0]['source'] not in PIN['weak_labels']:
            record('continuity', [r['text'] for r in g])
    for key in plan['supplements']:
        for g in extras(key, [test]):
            record('continuity', [r['text'] for r in g])
    cases = WORKSPACE / plan['development']['additional'][1]
    for s in json.loads((cases/'clarifications/branches.json').read_text()):
        for answer, _ in s['answers']:
            record('clarifications', [t for t in (s['open'], s.get('detour'), answer, s.get('recall')) if t])
    for s in json.loads((cases/'model-only/visitors.json').read_text()):
        record('visitors', [t['say'] for t in s['turns']])
    for line in (cases/'continuity/paired.jsonl').read_text().splitlines():
        record('twelveTurns', json.loads(line)['texts'])
    print(json.dumps(dict(policy=sha256(POLICY.read_bytes()).hexdigest(), counts=counts,
                          targetsBySource=sources, labelledCallsBeforeTranslation=lengths,
                          targetsContainingToolBeforeTranslation=actions), indent=2, sort_keys=True))


if __name__ == '__main__':
    inspector()
