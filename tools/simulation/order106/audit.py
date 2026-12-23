"""Review 95.5, E2. Reconstruct all supervised training programs and spans."""
import argparse
from collections import Counter
from contextlib import contextmanager
import gzip
from hashlib import sha256
import json
from pathlib import Path
from subprocess import Popen, PIPE
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.registry import digest, encode, dump, lineage, read, root, runs, token, weights
from order106.program import Program


stages = {
    'blend86': (217041, '919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'),
    'pairs96': (223984, '47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc'),
    'whole99': (231140, 'df77a5b4f90b394554befa0908a1a7baed7cca4ca5f28df1f66068699776e109'),
    'clauses99': (247327, '38400036ff303edeaf6de2b17a94d29c18f05145d49664b9c85917caa47723da')
}
vocab = lineage/'coverage/classes.json'


def code():
    files = [here/k for k in ('audit.py','program.py','span.mjs')]
    files += [root/k for k in ('tools/simulation/quantity100/patch.py',
              'tools/simulation/roles103/registry.py','models/common/training/translate.mjs',
              'models/common/encoder.mjs','wireVMTools/common/wires.mjs',
              'wireVMTools/common/parser.mjs','wireVMTools/common/source-order.mjs')]
    return {str(p.relative_to(root)):digest(p) for p in files}


def scheduled():
    union, groups = {}, {}
    for name,(count,check) in stages.items():
        file = lineage/name/'schedule.json'
        assert digest(file)==check
        s = read(file)
        assert s['stage']==name and s['rows']==count==sum(r['rows'] for r in s['sources'].values())
        assert list(s['sources'])[:len(union)]==list(union)
        for key, item in s['sources'].items():
            assert union.setdefault(key,item)==item
        groups[name]=dict(rows=count,schedule=check,sources=list(s['sources']))
    return union, groups


@contextmanager
def spans():
    with Popen(['node',here/'span.mjs'],stdin=PIPE,stdout=PIPE) as child:
        def run(project):
            if not project:
                return []
            child.stdin.write(encode(project)+b'\n')
            child.stdin.flush()
            results = json.loads(child.stdout.readline())
            assert len(results)==len(project)
            return results
        try:
            yield run
        finally:
            child.stdin.close()
            child.stdout.close()
            assert child.wait()==0


def ordered(key,proof,header):
    pack = runs/key
    file = runs/header.get('selection',{}).get('scene',Path(key).name+'/scene.jsonl')
    overlap = pack/'overlap.json'
    assert digest(file)==proof['accepted']==header['accepted']
    assert digest(overlap)==header['overlap']
    lock = read(overlap)
    assert lock['accepted']==header['accepted']
    # Only use admitted rows. The prior exclusions and overlap contents
    # are incorporated by digest. No development prompts enter this count.
    blocked = set(lock['excludeParents'])
    proof.update(scene=str(file.relative_to(root)),overlap=header['overlap'])
    with file.open('rb') as f:
        for number, raw in enumerate(f):
            row = json.loads(raw)
            if row['parent'] in blocked:
                continue
            assert row['split']=='train'
            yield number,row


def packs(key,entry,proof):
    folder = runs/key
    meta,trace,data = [folder/('input4.'+ext) for ext in ('json','jsonl','npz')]
    header = read(meta)
    assert header['rows']==entry['rows'] and header['trace']==entry['trace']==digest(trace)
    proof.update(rows=entry['rows'],trace=entry['trace'],header=digest(meta),data=digest(data),
                 weights=entry.get('weights'))
    if entry.get('packed'):
        assert proof['data']==entry['packed']
    rows = None
    if entry.get('accepted'):
        proof['accepted']=entry['accepted']
        rows=ordered(key,proof,header)
    with np.load(data,allow_pickle=False) as z:
        assert not z['dev'].any() and len(z['dev'])==entry['rows']
        a = {k:z[k] for k in ('atoms','gold','lens','wire','offset','edges','sizes')}
        active = z['mask'] if 'mask' in z else np.ones(len(a['gold']),bool)
    program = Program(a,header['menu'],read(vocab))
    masses = weights(key,entry)
    assert len(a['lens'])==entry['rows']
    proof['decisions']=len(a['gold'])
    proof['activeOperations']=int((active>0).sum())
    proof['activeByOp']=dict(Counter((header['menu']['ops'][i] or 'STOP') for i in a['gold'][active>0,2]))
    n=0
    with trace.open('rb') as f:
        for i,line in enumerate(f):
            check = json.loads(line)
            steps = program.steps_for(i)
            record = dict(row=i,id=check.get('id'),parent=check.get('parent'),writer=check.get('writer'),
                          input=check.get('input',check.get('syntax')),labels=check.get('labels'),
                          traceLine=sha256(line).hexdigest(),mass=float(masses[i]),
                          grade=token(steps.tolist()),history=check.get('turns',0))
            source = None
            if rows is not None:
                number,source=next(rows)
                assert all(source[k]==check[k] for k in ('id','parent','writer'))
                assert record['input']==token(source['syntax'])
                assert record['labels']==token(source['calls'])
                assert check['prefix']==len(steps)-2
                assert (check['step'],check['operation'])==tuple(steps[-2,1:3])
                record.update(sceneLine=number,sourceOrder=bool(source.get('sourceOrder')))
            else:
                record.update(sourceOrder=False)
            detail,work = program.decode(i,source)
            record.update(detail)
            if record['group']=='single':
                index=program.steps[i]+record['step']
                record['active']=bool(active[index])
                record['targets']=steps[:,1:].tolist()
            yield record,work
            n+=1
    assert n==entry['rows']
    if rows is not None:
        assert next(rows,None) is None


def complete(records,submit):
    current = [row for row,item in records if item is not None]
    projected = submit([item for row,item in records if item is not None])
    for row, result in zip(current,projected,strict=True):
        row['evidence']=result
    return [row for row,item in records]


def process(key,entry,submit,dest,serial):
    file = dest/f'{serial:03}.jsonl.gz'
    proof = dict(file=file.name)
    pending, groups, tally = [], Counter(), Counter()
    def write(out):
        for row in complete(pending,submit):
            groups[row['group']]+=1
            tally['sourceOrder']+=row['sourceOrder']
            if row['group']=='single':
                tally[row['family']]+=1
                tally['unmaskedChanged']+=row['active'] and row['changed']
            out.write(encode(row)+b'\n')
        pending.clear()
    with file.open('xb') as raw,gzip.GzipFile(fileobj=raw,mode='wb',mtime=0,compresslevel=5) as out:
        for row,item in packs(key,entry,proof):
            pending.append((row,item))
            if len(pending)==256:
                write(out)
        write(out)
    assert sum(groups.values())==entry['rows']
    return {**proof,'hash':digest(file),'groups':dict(groups),'tally':dict(tally)}


def build(folder,selected=None):
    sources, groups = scheduled()
    if selected:
        assert all(k in sources for k in selected)
    folder.mkdir(parents=True,exist_ok=False)
    files, receipts = code(), {}
    with spans() as submit:
        for serial,(key,entry) in enumerate(sources.items()):
            if selected and key not in selected:
                continue
            record = process(key,entry,submit,folder,serial)
            receipts[key]=record
            print(f"{serial:3} {key} {record['rows']} {record['tally']}",flush=True)
    if not selected:
        for stage, desc in groups.items():
            ops = Counter()
            for key in desc['sources']:
                ops.update(receipts[key]['activeByOp'])
            assert ops==Counter(read(lineage/stage/'schedule.json')['operations'])
    assert files==code()
    manifest = dict(study='order106',split='train',complete=not selected,
                    vocabulary=digest(vocab),implementation=files,stages=groups,sources=receipts)
    print('manifest',dump(folder/'manifest.json',manifest),flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder',type=Path)
    cli.add_argument('--only',action='append',help='Limit to named training packs for smoke checks.')
    args=cli.parse_args()
    build(args.folder,args.only)
