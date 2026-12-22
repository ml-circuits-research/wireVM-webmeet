"""Read-only diagnosis of the rejected contrasts96 training alternatives."""
import argparse
from collections import Counter
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import zipfile


here = Path(__file__).resolve().parent
root = here.parents[2]
batch = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches/contrasts96'
archive = batch / 'replay'
manifest = 'a05b3c42ebdec8b7b3c018e81af2714b3e0ed4b52ec13123ae1f9c1a06464a2f'


def checked(path, expected):
    data = path.read_bytes()
    assert sha256(data).hexdigest() == expected, path
    return data


def failures(meta):
    """Join each failed label to the untouched author receipt and design proof."""
    plans = gzip.decompress(checked(batch / 'plans.jsonl.gz', meta['sourceFiles']['plans.jsonl.gz']))
    assert sha256(plans).hexdigest() == meta['plans']
    roster = iter(plans.splitlines())
    for header in meta['packets']:
        i = header['packet']
        file = f'contrast-{i}.jsonl.gz'
        body = gzip.decompress(checked(archive / file, meta['files'][file]))
        assert sha256(body).hexdigest() == header['raw']
        path = batch.parent / 'backward31/subscription' / header['campaign'] / f"part-{header['part']}.jsonl"
        receipt = json.loads(checked(path, header['writerReceipt']))
        messages = receipt.get('output') or json.loads(receipt['raw'])['messages']
        assert len(messages) == 100
        for j, (trace, msg) in enumerate(zip(map(json.loads, body.splitlines()), messages, strict=True)):
            plan = json.loads(next(roster))
            assert msg['key'] == j and receipt['ids'][j] == trace['id'] == plan['id']
            assert plan['split'] == 'train' and plan['family'] == trace['parent']
            if not trace['accepted']:
                yield dict(packet=i, index=j, plan=plan, trace=trace, say=msg['say'])
    assert next(roster, None) is None


# Inspect only recorded SOP. Rebuild the offered values using the same projection.
# No reader, policy, model, transaction, author or label generator is run here.
PROJECTION = """
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sentences} from './models/common/training/translate.mjs'
import {get, perception} from './wireVMTools/common/wires.mjs'
import {lookupObjects} from './wireVMTools/diagram/lookup.mjs'
import lookupBook from './wireVMTools/diagram/lookup-book.mjs'
import {compareSpans} from './tools/simulation/pairs96/mentions.mjs'
const {host, rows}=JSON.parse(readFileSync(0,'utf8'))
Object.assign(host, {sourceOrder:true, nominalSpans:true, discussionFocus:true})
console.log(JSON.stringify(rows.map(({plan,trace,say})=>{
  assert.deepEqual(compareSpans(say,plan.goal.spans),trace.mentions)
  const turn=trace.turns[0]
  const readings=turn?.syntax?sentences(turn.syntax,turn.sourceOrder):[]
  const values=readings.length?perception(host,readings,0).filter(w=>w.type==='vm.value'):[]
  const lookup=query=>lookupObjects(host,plan.scene,query,plan.focus)
  const original=turn?.calls?.find(c=>c.type==='tool.draw-find')?.args.query
  const picked=original&&get(values.find(w=>w.id===original),'text')
  const ref=plan.goal.references[0]
  return {
    offered:values.map(w=>get(w,'text')),picked,result:picked&&lookup(picked),
    assigned:ref&&lookup(ref.phrase),
    fields:readings.flat().map(w=>[w.id,w.type,w.slots.filter(s=>s[1]==='str')]),
    aliases:plan.kind==='edit'&&trace.mentions.absent.length?
      lookupBook.focus.filter(x=>!compareSpans(say,[x]).absent.length).map(x=>[x,lookup(x)]):[]
  }
})))
"""


def projected(rows, meta):
    design = json.loads(checked(batch / 'manifest.json', meta['sourceFiles']['manifest.json']))
    for name in ('common/wires', 'diagram/lookup', 'diagram/lookup-book', 'diagram/reference-book'):
        path = '../../../wireVMTools/' + name + '.mjs'
        checked(here / path, design['sources'][path])
    for name in ('pairs96/mentions.mjs', 'contrasts74/replay.mjs'):
        path = 'tools/simulation/' + name
        checked(root / path, meta['implementation'][path])
    checked(root / 'wireVMTools/common/source-order.mjs',
            '54e76e9942f48fd0f0ee3e01b267fafd25e84c5c45b791f965b6307a7052ee70')
    path = root / 'models/common/assets/runtime.zip'
    checked(path, '073c67869678346144c9e1ffd9c20e2dd921b75c5f49db03ff95c4bf6a8d3f90')
    with zipfile.ZipFile(path) as runtime:
        host = json.loads(runtime.read('menu'))['host']
    host = {k: host[k] for k in ('copyGroup', 'book', 'ink', 'literalParts')}
    data = json.dumps(dict(host=host, rows=rows))
    result = subprocess.run(['node', '--input-type=module', '-e', PROJECTION], cwd=root, input=data,
                            text=True, check=True, stdout=subprocess.PIPE)
    return json.loads(result.stdout)


def focus_match(plan, result):
    assert result == dict(status='found', objects=[plan['focus']], basis=['focus'])
    assert plan['proof']['selection']['focus'] == plan['goal']['references'][0]['object'] == plan['focus']


def diagnose(row, projection):
    plan, trace = row['plan'], row['trace']
    goal, error = plan['goal'], trace['error']
    if error.startswith('Missing assigned span: '):
        missing, = trace['mentions']['absent']
        assert not trace['turns'] and error == 'Missing assigned span: ' + missing
        if plan['kind'] == 'remark':
            return 'missing-detail', 'incomplete-remark', dict(missing=missing)
        alias, = projection['aliases']
        focus_match(plan, alias[1])
        assert goal['references'][0]['phrase'] == missing
        return 'focus-alias', 'needs-alias-replay', dict(missing=missing, alias=alias[0])
    turn, = trace['turns']
    if error == 'Rejected reading':
        assert turn == {} and not trace['mentions']['absent']
        return 'no-reading', 'reader-blocked', {}

    assert turn['say'] == row['say'].strip() and turn['sourceOrder'] and turn['syntax']
    offered = projection['offered']
    absent = [s for s in goal['spans'] if s.lower() not in {v.lower() for v in offered}]
    if error.startswith('Expected values to be strictly equal:'):
        assert not absent and goal['action'] == 'scale'
        ref, = goal['references']
        bad = projection['picked']
        status = projection['result']['status']
        assert bad == ref['phrase'] + ' one' and status in ('missing', 'ambiguous')
        assert repr(status) in error and "'found'" in error and ref['phrase'] in offered
        assert plan['proof']['transaction']['calls'] == plan['trail'][0]['calls']
        assert turn['calls'][1:] == plan['trail'][0]['calls'][1:]
        focus_match(plan, projection['assigned'])
        return 'longer-query', 'exact-replay-candidate', dict(selected=bad, result=status, exact=ref['phrase'])

    missing, = absent
    order = turn['sourceOrder']
    fields = {key: (kind, slots) for key, kind, slots in projection['fields']}
    # Contrast the existing source coordinates with the actual vm.value list.
    # Never retokenize the message or add any offer to the training data.
    runs = [order[i:j] for i in range(len(order)) for j in range(i+1, len(order)+1)
            if ' '.join(v['value'] for v in order[i:j]) == missing]
    if error == 'Unreachable pointer tool.draw-rename.name':
        assert goal['action'] == 'rename' and missing == goal['value'] and len(runs) == 1
        cause = 'new-label-split'
    else:
        assert error == 'No offered query: ' + missing
        ref, = [r for r in goal['references'] if r['phrase'] == missing]
        if ref['mode'] == 'name':
            assert missing == ref['label']
            cause = 'old-label-split' if runs else 'old-label-fused'
        else:
            assert ref['mode'] in ('left', 'right') and len(runs) == 1
            start = runs[0][0]
            key, = start['wires']
            kind, slots = fields[key]
            role, = [k for k, _, s in slots if s == start['value']]
            assert kind == 'syntax.clause' and role in ('modifier', 'verb')
            cause = 'rank-' + role
    if runs:
        parts, = runs
    else:
        parts = [p for p in order if missing in p['value']]
        assert len(parts) == 1 and parts[0]['value'] != missing
    evidence = [[part['value'], [fields[k][0] for k in part['wires']]] for part in parts]
    return cause, 'no-offered-literal', dict(missing=missing, source=evidence)


def audit():
    meta = json.loads(checked(archive / 'manifest.json', manifest))
    assert meta['forced'] and not meta['policyInference']
    coverage = checked(archive / 'coverage.tsv', meta['files']['coverage.tsv'])
    cells = {r['cell']: r for r in csv.DictReader(coverage.decode().splitlines(), delimiter='\t')}
    rows = list(failures(meta))
    assert len(rows) == meta['counts']['rejected']
    details = []
    for row, values in zip(rows, projected(rows, meta), strict=True):
        plan = row['plan']
        cell = cells[plan['cell']]
        cause, status, evidence = diagnose(row, values)
        kind = plan['kind']
        lost = not int(cell['trainPairs'])
        assert lost == (not int(cell['train' + kind.title()]))
        details.append(dict(packet=row['packet'], index=row['index'], id=plan['id'], family=plan['family'],
                            cell=plan['cell'], lostCell=lost, kind=kind, action=plan['goal']['action'],
                            reason=cause, disposition=status, evidence=evidence))
    assert len({d['cell'] for d in details}) == len(details)
    assert {d['cell'] for d in details if d['lostCell']} == {
        key for key, r in cells.items() if int(r['pairs']) and not int(r['trainPairs'])}
    counts = {}
    for key in ('reason', 'disposition', 'action'):
        counts[key] = {}
        for d in details:
            tally = counts[key].setdefault(d[key], Counter())
            tally[d['kind']] += 1
            tally['lostCells'] += int(d['lostCell'])
    return dict(replay=manifest, considered=meta['counts']['attempts'], rejected=len(rows),
                lostCells=sum(d['lostCell'] for d in details), counts=counts, rows=details)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--summary', action='store_true', help='Omit individual evidence records')
    args = cli.parse_args()
    result = audit()
    if args.summary:
        result.pop('rows')
    print(json.dumps(result, indent=2, ensure_ascii=False))
