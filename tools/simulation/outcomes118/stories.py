"""Open post-hoc graph113 diagnosis. No training code imports this module."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip
import json
import sys


def audit(file):
    root = Path(__file__).resolve().parents[4] / 'nlu-demo/benchmarks/webmeet'
    panels = json.loads(file.read_bytes())
    assert panels['study'] == 'graph113'
    report, = (p for p in panels['reports'] if p['panel'] == 'paths100-joint105/wireVSS')
    path = 'results/context/delivery99/' + report['panel'] + '/stories.jsonl.gz'
    archive = (root / path).read_bytes()
    assert sha256(archive).hexdigest() == panels['sources'][path]
    raw = gzip.decompress(archive)
    assert sha256(raw).hexdigest() == report['trace']
    counts, first = Counter(), []
    for t, line in zip(report['turns'],raw.splitlines(),strict=True):
        r = json.loads(line)
        assert t['id'] == r['id'] and t['log']['aligned']
        nodes = {o['id']:o['label'] for o in r['before']['objects'] if o['kind']=='node'}
        goals = [e for e in t['observations'] if e['action']=='arrow']
        missing = [e for e in goals if not e['hit']]
        previous = None
        for event in t['log']['trail']:
            op, args, status = event['action'],event['args'],event['status']
            assert op in ('node','rename','find','ask','scale','set','arrow')
            if op == 'node' and status == 'changed':
                key, = event['created']
                assert key not in nodes
                nodes[key] = event['resolved']['name']
            if op == 'rename' and status == 'changed':
                assert args['target'] in nodes
                nodes[args['target']] = event['resolved']['name']
            if op == 'arrow':
                assert set(args.values()) <= nodes.keys()
                counts['proposed'] += 1
                if args['from'] == args['to']:
                    counts['same'] += 1
                    counts[status] += 1
                    if status == 'skipped':
                        assert previous['status'] == 'failed' and previous['action'] == 'arrow'
                        assert previous['args'] == args and previous.get('circuit') == event.get('circuit')
                    elif status == 'failed':
                        viable = [e['i'] for e in missing if set(e['pair']) <= set(nodes.values())]
                        cause = ('noLinkGoal' if not goals else 'allHitByEndOfTurn' if not missing
                                 else 'namesAvailable' if viable else 'namesMissing')
                        counts[cause] += 1
                        counts['oneAvailable'] += int(len(nodes)==1)
                        first.append(dict(id=t['id'],call=event['at'],node=args['from'],nodes=len(nodes),
                                          cause=cause,possible=viable))
            previous = event
        assert nodes == {o['id']:o['label'] for o in r['scene']['objects'] if o['kind']=='node'}
    return dict(panel=report['panel'],weights=report['weights'],trace=report['trace'],
                graph113=sha256(file.read_bytes()).hexdigest(),method=sha256(Path(__file__).read_bytes()).hexdigest(),
                scope='Open drawing development. Never used as a training source.',counts=counts,first=first)


if __name__ == '__main__':
    source, destination = map(Path,sys.argv[1:])
    result = audit(source)
    with destination.open('x') as fp:
        json.dump(result,fp,indent=2)
        fp.write('\n')
    print(result['counts'])
