"""Replay-free census of published wires in visible development receipts. No grades."""
import argparse
from hashlib import sha256
from pathlib import Path
import gzip
import json

from prefix import ADD, FIND, ARROW, LOOKUP, table, observe, aggregate

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PANELS = {'sketch139': ('sketch139', 96, 2215),
          'networks115': ('rectangle108/networks115', 100, 2307)}


def digest(data):
    return sha256(data).hexdigest()


def packet(folder, group, key, study):
    stem = folder/f'part-{group}.{key}'
    header = Path(str(stem)+'.json').read_bytes()
    d = json.loads(header)
    assert d['index']==group and d['kind']==key and d['study']==study
    assert d['split']=='development'
    compressed = Path(str(stem)+'.jsonl.gz').read_bytes()
    assert digest(compressed)==d['compressed']
    raw = gzip.decompress(compressed)
    assert digest(raw)==d['raw']
    rows = list(map(json.loads, raw.splitlines()))
    assert len(rows)==d['n']==len(set(q['id'] for q in rows))
    return d, digest(header), rows


def values(wire, key):
    return [v for k,t,v in wire['slots'] if k==key]


def terminal(step):
    if step.get('interrupted'):
        if len(step['receipts']) > len(step['calls']):
            return 'incomplete'
        return 'interrupted'
    if step.get('error'):
        return 'failed'
    return 'STOP' if step.get('decisions') == len(step['calls'])+1 else 'unknown'


def trace(counts, step, current):
    """Within a part the policy can address prior publications. Removed IDs
    still have physical positions, so track live nodes and the address set separately."""
    live = set(current)
    available = set(live)
    wires = {w['id']:w for w in step['observations']}
    assert len(wires) == len(step['observations'])
    receipts, calls = step.get('receipts',[]), step['calls']
    if len(receipts) > len(calls):
        assert len(receipts)==len(calls)+1 and receipts[-1]['status']=='incomplete'
        counts['incomplete'][receipts[-1]['type']] += 1
    rows = []
    for i,call in enumerate(calls):
        op,args = call['type'], call['args']
        count = str(min(2,len(live)))
        rc = receipts[i] if i < len(receipts) else None
        if not rc:
            counts['noReceipt'][op] += 1
            rows.append(dict(op=op, grade=op, args=args, status='unavailable', nodes=[], rejected=False))
            continue
        assert rc['position']==i+1 and op==rc['type']
        events = [wires[wid] for wid in rc['rows']]
        status = rc['status']
        rejection = [w for w in events if w['type']=='host.rejection']
        if rejection:
            assert len(rejection)==1 and values(rejection[0],'status')==[status]
            refs = any(t=='ref' for k,t,v in rejection[0]['slots'])
            counts['rejectionEdges']['linked' if refs else 'none'] += 1
            if status=='skipped' and i and calls[i-1]==call:
                counts['repeatedRejection'][op] += 1
                assert rows[-1]['rejected']
        obj = None
        if op==FIND and not rejection:
            outcome, = (w for w in events if w['type']=='draw.outcome')
            issued, = (w for w in events if w['type']==op)
            assert values(issued,'query')==[args['query']] and values(outcome,'by')==[issued['id']]
            assert values(outcome,'status')==[status] and status in LOOKUP
            assert values(outcome,'object')==rc['matches']
            if len(rc['matches'])==1:
                obj = rc['matches'][0]
            counts['lookupLiveNodeCount.'+count][status] += 1
            before = rc.get('resolution',{}).get('hint',{}).get('status','unknown')
            counts['lookupResolution'][before+'->'+status] += 1
        if op==ARROW:
            pair = [args['from'],args['to']]
            order = 'same' if pair[0]==pair[1] else 'distinct'
            retry = 'repeat' if status=='skipped' and i and calls[i-1]==call else 'attempt'
            counts['endpointSlots'][('bothExposed' if set(pair)<=available else 'absent')] += 1
            counts['endpointLive'][('bothLive' if set(pair)<=live else 'absent')] += 1
            counts['arrowLiveNodeCount.'+count][retry+'.'+order] += 1
            counts['arrowLiveStatus.'+count][status] += 1
            prefix = ('unresolved' if any(r['op']==FIND and r['status'] in LOOKUP[1:] for r in rows)
                      else 'other')
            counts['arrowAfter.'+prefix][retry+'.'+count+'.'+order] += 1
            if len(live)<2:
                counts['arrowImpossiblePredecessor.'+retry][rows[-1]['status'] if rows else 'initial'] += 1
        nodes = []
        for w in events:
            if w['type']=='draw.node':
                assert w['id'] not in available
                available.add(w['id'])
                live.add(w['id'])
                nodes.append(w['id'])
            if w['type'] in ('draw.result','draw.changes'):
                live.difference_update(values(w,'removed'))
        rows.append(dict(op=op,grade=op,args=args,nodes=nodes,object=obj,
                         rejected=bool(rejection),status=status))
    end = terminal(step)
    observe(counts,rows,end,initial_zero=not current)
    return (current if step.get('error') else live), rows


def assignment(counts, start, run):
    current = {o['id'] for o in start['scene']['objects'] if o['kind']=='node'}
    counts['assignment']['total'] += 1
    if run.get('invoked'):
        counts['assignment']['invoked'] += 1
    if not run.get('steps'):
        counts['unobserved'][run.get('reason','other')] += 1
        return
    counts['assignment']['observed'] += 1
    steps = run['steps']
    counts['partsPerMessage'][str(len(steps))] += 1
    merged = []
    for step in steps:
        current, rows = trace(counts,step,current)
        merged.extend(rows)
    final = {o['id'] for o in run['scene']['objects'] if o['kind']=='node'}
    assert current == final
    if any(r['rejected'] for r in merged):
        counts['assignment']['hasRejection'] += 1
    if any(r['op']==FIND for r in merged):
        counts['assignment']['hasLookup'] += 1
    if any(r['op']==FIND and r['status'] in LOOKUP[1:] for r in merged):
        counts['assignment']['hasUnresolved'] += 1
    if any(r['op']==FIND and r['status']=='missing' for r in merged):
        counts['assignment']['hasMissing'] += 1


def study(panel, arm):
    subfolder, size, n = PANELS[panel]
    assert Path(arm).name==arm and arm not in ('','.','..')
    base = ROOT/'runs'/subfolder
    policy, packets, ids = None, [], set()
    for group in range(size):
        _, pin, inputs = packet(base/'cache',group,'input',panel)
        d, header, outputs = packet(base/arm,group,'actual',panel)
        assert d['input'] == pin
        p = d['policy']
        assert p['condition']=='input4' and p['variant']=='joint93' and p['mode']=='wireVSS'
        assert p['actualPredictions'] and not p['teacherForcing']
        policy = policy or p
        assert policy==p
        counts = table()
        for start,result in zip(inputs,outputs,strict=True):
            assert start['id']==result['id'] and start['id'] not in ids
            ids.add(start['id'])
            assignment(counts,start,result['whole'])
        packets.append(dict(input=pin,actual=header,counts=counts))
    assert len(ids)==n
    counts = aggregate(d['counts'] for d in packets)
    return dict(version='consistency155.visible.v1', panel=panel, arm=arm, counts=counts,
                policy=policy, packets=packets,
                code={k:digest((HERE/k).read_bytes()) for k in ('runtime.py','prefix.py')})


if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('panel',choices=PANELS)
    cli.add_argument('arm')
    cli.add_argument('save',type=Path,nargs='?')
    args = cli.parse_args()
    doc = study(args.panel,args.arm)
    if args.save:
        args.save.parent.mkdir(parents=True,exist_ok=True)
        data = json.dumps(doc,sort_keys=True,separators=(',',':')).encode()+b'\n'
        with args.save.open('xb') as f:
            f.write(data)
        print('sha256',digest(data))
    print(json.dumps(doc['counts'],indent=2,sort_keys=True))
