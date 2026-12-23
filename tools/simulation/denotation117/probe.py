"""Teacher-forced training diagnostics. Run only via pworker, after verify.py."""
import argparse
import gzip
import json
from pathlib import Path
import sys

import numpy as np
import torch

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from denotation117.metrics import result, tally
from denotation117.verify import (PAIRS, TOKEN, VIEWS, compressed, digest, directory, document, factors,
                                  folder, read, root, runs, save, shards)
from evidence114.measure import load_fit, policy, reader, logits, load

TOOL = 'tool.draw-find'
STAGES = ('order74','blend86','pairs96','repair112')
INVENTORY = '9f3e02161821e7539b0ea09147e0df11fbbb339a53601ed8b1a66b5606396e2c'


def methods():
    files = [HERE/k for k in ('probe.py','metrics.py','verify.py')]
    files.extend(HERE.parent/k for k in ('evidence114/measure.py','consistency114/adapter.py',
                                        'consistency114/check.py','roles103/probe.py','web31/continue.py'))
    files.extend(root/k for k in ('models/common/training/policy.py','models/common/training/batches.py',
                                  'models/wireVSS/training/policy.py'))
    return {p.relative_to(root).as_posix():digest(p) for p in files}


def stream(path, token):
    assert digest(path) == token
    with gzip.open(path) as file:
        yield from map(json.loads, file)


def load_records(tag, source):
    path = folder(tag)
    assert digest(path/'inventory.json') == INVENTORY
    inventory = read(path/'inventory.json')
    assert inventory['paired'] == PAIRS == digest(directory(tag)/'packs.json')
    assert inventory['control'] == TOKEN and inventory['trainingOnly'] and not inventory['policyInference']
    assert inventory['verification'] == digest(HERE/'verify.py')
    entry = inventory['sources'][source]
    records = {r['row']:r for r in stream(path/entry['file'],entry['digest'])}
    assert len(records) == entry['rows']
    return records


def previous(stage, part, archive, source):
    # Original probe retained exact booleans and probabilities, but no winner
    # addresses. Check all of its draw-find decisions if the probe exists.
    path = runs/'evidence114'/stage/f'part-{part}.json'
    if stage != 'order74' and not path.exists():
        return {}, None
    receipt = read(path)
    assert receipt['archive'] == archive and receipt['source'] == source
    assert receipt['control'] == TOKEN and receipt['paired'] == PAIRS
    proof = {}
    for row in stream(path.with_suffix('.jsonl.gz'),receipt['trace']):
        if row['operation'] != TOOL:
            continue
        key = row['row'], row['step'], row['slot']
        assert key not in proof and row['slot'] in ('query','action')
        proof[key] = row
    assert proof
    return proof, digest(path)


def inspect(row, step, view, scores, prefix, menu, op):
    action, arguments = scores
    q = row[view][step]
    legal = [a[0] for a in q['choices']]
    values = arguments[0].float()
    assert torch.isfinite(values).all()
    assert (values != -1e4).nonzero().flatten().tolist() == legal
    probs = values.softmax(-1)
    return result(q, int(values.argmax()), int(action.argmax()), prefix, probs[legal].tolist(), op)


def predictions(labels, student, pair, short, references, menu, parity):
    code = menu['ops'].index(TOOL)
    clean = {}
    for j, label in enumerate(labels):
        index, op = int(label[0]), int(label[2])
        if op != code:
            continue
        row = references[index]
        full_step = int(pair['full'][j])
        assert full_step == j
        if index not in clean:
            clean[index] = (0,True,True)
        step, prefix, bare_prefix = clean[index]
        a, b = row['full'][step], row['bare'][step]
        assert a['gold'] == int(label[3]) and b['gold'] == int(pair['batch'][-1][j,3])
        assert a['expected'] == b['expected'] and row['kind'] == 'edit'
        full_result = inspect(row, step, 'full', (student[0][j],student[1][j]), prefix, menu, code)
        bare_result = inspect(row, step, 'bare', (short[0][j],short[1][j]), bare_prefix, menu, code)
        if parity is not None:
            old = parity.pop((index,step,'query'))
            old_op = parity.pop((index,step,'action'))
            for name, value in [('full',full_result),('bare',bare_result)]:
                assert old[name] == value['exact'] and old_op[name] == value['requested']
                assert old[name+'P'] == value['goldP']
            assert old['earlierExact'] == (prefix and bare_prefix and
                                             full_result['requested'] and bare_result['requested'])
        exact = lambda v:v['priorExact'] and v['requested'] and v['exact']
        clean[index] = step+1,exact(full_result),exact(bare_result)
        yield {**{k:v for k,v in row.items() if k not in VIEWS},'step':step,'expected':a['expected'],
               'full':full_result,'bare':bare_result}


@torch.inference_mode()
def measure(tag, stage, part):
    torch.set_num_threads(1)
    identity = methods()
    fit = load_fit()
    source = 'mass38/'+shards[part]
    rows = load_records(tag,source)
    base = runs/'mass38'/('wireVSS-mass38-'+stage+'-731.zip')
    archive = digest(base)
    assert archive == read(base.with_suffix('.json'))['sha256']
    info,state = fit.unpack(base)
    assert info['mode'] == 'wireVSS' and info['argumentContext'] == 'prefix'
    if stage == 'repair112':
        assert info['simulation']['relabel'] == TOKEN
    if stage == 'order74':
        assert read(root/'tests/lineage/simulation/repair112/schedule.json')['parents']['wireVSS'] == archive
    old, proof = previous(stage,part,archive,source)
    master,metadata,_ = reader(runs/source/'input4',info)
    menu = metadata['menu']
    adapter = load(tag,source,reader,info)
    assert not master.dev.any() and set(rows) == set(adapter.original)
    model = policy(fit,info,state,menu).requires_grad_(False)
    gains = state['gain.weight'].view(len(menu['ops']),-1)
    assert not gains[torch.from_numpy(master.gold[:,2]).long()].any()
    indices = adapter.original
    order = indices[np.argsort(master.lens[indices],kind='stable')]
    output = []
    for start in range(0,len(order),24):
        ids = order[start:start+24]
        batch = master.batch(ids)
        pair = adapter.select(ids,batch[-1])
        output.extend(predictions(batch[-1],logits(model,batch),pair,logits(model,pair['batch']),
                                  rows,menu,old if proof else None))
    assert not old
    expected = {(idx,q['step']) for idx,r in rows.items() for q in r['full']}
    assert len(output) == len(expected) and {(v['row'],v['step']) for v in output} == expected
    assert methods() == identity
    out = folder(tag)/stage
    trace = save(out/f'part-{part}.jsonl.gz',compressed(output))
    doc = dict(stage=stage,tag=tag,source=source,archive=archive,control=TOKEN,paired=PAIRS,
               inventory=digest(folder(tag)/'inventory.json'),trace=trace,queries=len(output),rows=len(rows),
               methods=identity,evidence=proof,trainingOnly=True,teacherForced=True,
               scope='A raw query is measured given the recorded operation and verified prefix.')
    print(save(out/f'part-{part}.json',document(doc)),source,doc['queries'],flush=True)


def collect(tag,stage):
    out = folder(tag)/stage
    assert digest(folder(tag)/'inventory.json') == INVENTORY
    doc = read(folder(tag)/'inventory.json')
    assert doc['paired'] == PAIRS and doc['control'] == TOKEN
    archive = digest(runs/'mass38'/('wireVSS-mass38-'+stage+'-731.zip'))
    all_rows, packets, checks = [], [], []
    for group,slug in enumerate(shards):
        path = out/f'part-{group}.json'
        report = read(path)
        assert report['stage'] == stage and report['archive'] == archive
        assert report['source'] == 'mass38/'+slug and report['methods'] == methods()
        assert report['inventory'] == digest(folder(tag)/'inventory.json')
        assert report['control'] == TOKEN and report['paired'] == PAIRS
        assert report['trainingOnly'] and report['teacherForced']
        if report['evidence']:
            assert report['evidence'] == digest(runs/'evidence114'/stage/f'part-{group}.json')
        elif stage == 'order74':
            raise AssertionError('Missing original evidence')
        rows = list(stream(path.with_suffix('.jsonl.gz'),report['trace']))
        assert len(rows) == report['queries']
        all_rows.extend(rows)
        packets.append(digest(path))
        checks.append(report['evidence'])
    assert len(all_rows) == len({(r['id'],r['step']) for r in all_rows}) == doc['groups']['full/all']['queries']
    stats = tally(all_rows, factors)
    for view in VIEWS:
        for scope in ('all','first','second','first/cell/O1','first/cell/V1'):
            key = view+'/'+scope
            assert stats['groups'][key]['count'] == doc['groups'][key]['queries']
            print(key,dict(stats['groups'][key]),flush=True)
    result = dict(stage=stage,tag=tag,archive=archive,control=TOKEN,paired=PAIRS,parts=packets,
                  inventory=digest(folder(tag)/'inventory.json'),originalEvidence=checks,
                  trainingOnly=True,teacherForced=True,negativeControls=doc['negativeControls'],**stats)
    print(save(out/'report.json', document(result)))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    cli.add_argument('stage',choices=STAGES)
    cli.add_argument('part',type=int,nargs='?',choices=range(len(shards)))
    cli.add_argument('--collect',action='store_true')
    args = cli.parse_args()
    if args.collect == (args.part is not None):
        cli.error('Choose one part or --collect')
    if args.collect:
        collect(args.tag,args.stage)
    else:
        measure(args.tag,args.stage,args.part)
