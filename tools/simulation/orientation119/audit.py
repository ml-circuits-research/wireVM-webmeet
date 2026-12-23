"""Look up the supervised order of arrow operands in physical input4 training packs.

No fitted policy, development message, prompting, inference or editor is needed.
"""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from contextlib import contextmanager
from hashlib import sha256
import gzip
import json
from pathlib import Path
from subprocess import PIPE, Popen
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.registry import digest, encode, lineage, read, root, runs, token, weights, source
from order106.program import field, kind
from quantity100.patch import boundaries, refs

pins = dict(
    order74='deb26762fbb8d66c347a1ee55dce38dfef3a7fc18e1e5579d3ced4a9cedba302',
    blend86='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46',
    pairs96='47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc',
    paths100='e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536',
    rectangle108='748b759903af628b3ded973060bce7e74295cb3e90c1faea87687b136d3e112a',
    repair112='217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08')
inventory = runs/'denotation117/a/inventory.json'
lock = '9f3e02161821e7539b0ea09147e0df11fbbb339a53601ed8b1a66b5606396e2c'
find, arrow = 'tool.draw-find', 'tool.draw-arrow'
home = runs/'orientation119'


def code():
    files = [here/'audit.py', here/'span.mjs', here.parent/'order106/program.py',
             here.parent/'quantity100/patch.py', here.parent/'roles103/registry.py',
             here.parent/'consistency114/alignment.mjs', root/'wireVMTools/common/wires.mjs']
    return {k.relative_to(root).as_posix():digest(k) for k in files}


def save(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        assert path.read_bytes() == data, path
    else:
        with path.open('xb') as f:
            f.write(data)
    return digest(path)


def catalogue():
    groups, packs = {}, {}
    for stage, key in pins.items():
        file = lineage/stage/'schedule.json'
        assert digest(file) == key
        d = read(file)
        assert d['stage'] == stage and sum(s['rows'] for s in d['sources'].values()) == d['rows']
        groups[stage] = (list(d['sources']), d['operations'][arrow])
        for name, entry in d['sources'].items():
            prior = packs.setdefault(name,entry)
            for k in ['rows','trace','weights','packed','accepted']:
                assert prior.get(k) == entry.get(k), (name,k)
    return groups,packs


@contextmanager
def matcher():
    with Popen(['node',here/'span.mjs'],stdin=PIPE,stdout=PIPE) as process:
        def locate(batch):
            if not batch:
                return []
            process.stdin.write(encode(batch)+b'\n')
            process.stdin.flush()
            rows = json.loads(process.stdout.readline())
            assert len(rows)==len(batch)
            return rows
        try:
            yield locate
        finally:
            process.stdin.close()
            process.stdout.close()
            assert process.wait()==0


def order(spans):
    a,b = spans
    if not a or not b:
        return 'unavailable'
    if len(a)!=1 or len(b)!=1:
        return 'repeated'
    if a[0][1] < b[0][0]:
        return 'from'
    if b[0][1] < a[0][0]:
        return 'to'
    return 'overlap'


def orientation(results, ends):
    """Join actual draw.outcome objects to the final directed arrow arguments."""
    if len(results)!=2:
        return 'none' if not results else 'one' if len(results)==1 else 'many'
    if None in results:
        return 'unresolved'
    if ends[0]==ends[1]:
        return 'self'
    if results==ends:
        return 'from'
    if results==ends[::-1]:
        return 'to'
    return 'mismatch'


def hash_prefix(a):
    # Hash actual ordered symbol content, independent of per-pack dictionary
    # indices. The typed features determine both the term IDs and VSA input.
    offsets = np.cumsum(a['sizes'])-a['sizes']
    symbols = np.zeros(len(offsets),dtype='V32')
    fresh = np.ones(len(offsets),bool)
    def fingerprint(ids):
        unseen = np.unique(ids[fresh[ids]])
        for s in unseen:
            offset = offsets[s]
            atoms = a['atoms'][offset:offset+a['sizes'][s]].astype('<i8',copy=False)
            edges = refs(a,s).astype('<i8',copy=False)
            shape = np.array([a['types'][s],len(atoms),len(edges)],dtype='<i8')
            symbols[s] = sha256(shape.tobytes()+atoms.tobytes()+edges.tobytes()).digest()
        fresh[unseen]=False
        return sha256(symbols[ids].tobytes()).hexdigest()
    return fingerprint


def paired(key):
    path = read(inventory)['sources'].get(key)
    if path is None:
        return {}
    file = inventory.parent/path['file']
    assert digest(file)==path['digest']
    with gzip.open(file) as stream:
        return {x['row']:x for x in map(json.loads,stream) if x['operation']=='arrow' and x['kind']=='edit'}


def scenes(key,entry,proof):
    # No source with mixed folds is read. Encoded addresses are still audited.
    if 'accepted' not in entry:
        return
    folder = runs/key
    header = read(folder/'input4.json')
    overlap = folder/'overlap.json'
    assert digest(overlap)==header['overlap']
    allocation = read(overlap)
    if allocation['excludeParents'] and not allocation.get('alreadyFiltered'):
        return
    file = runs/header.get('selection',{}).get('scene',Path(key).name+'/scene.jsonl')
    assert digest(file)==entry['accepted']==allocation['accepted']
    proof['scene']=entry['accepted']
    excluded=set(allocation['excludeParents'])
    with file.open('rb') as f:
        for raw in f:
            row = json.loads(raw)
            assert row['split']=='train' and row['parent'] not in excluded
            yield row


def records(key,entry,locate):
    a,menu,receipt=source(key,entry)
    if 'metadata' in entry:
        assert receipt['header']==entry['metadata']
    ifind,iarrow=map(menu['ops'].index,(find,arrow))
    assert menu['slots'][ifind]==['query'] and menu['slots'][iarrow]==['from','to']
    m=weights(key,entry)
    y=a['gold']
    active=a.get('mask',np.ones(len(y),bool))>0
    receipt['active']=int((active & (y[:,2]==iarrow)).sum())
    arrows=np.flatnonzero(y[:,2]==iarrow)
    if not len(arrows):
        return [],receipt
    with np.load(runs/key/'input4.npz',allow_pickle=False) as archive:
        a.update({n:archive[n] for n in ('atoms','sizes','types')})
    positions = np.cumsum(a['sizes'])-a['sizes']
    kinds=a['atoms'][positions,1]
    starts,steps=boundaries(a)
    c=menu['constants']
    hash_symbols=hash_prefix(a)
    constants=hash_symbols(np.arange(1,c+1))
    receipt.update(constants=constants,dataset=menu['dataset'])
    selected=paired(key)
    physical=scenes(key,entry,receipt)
    rows,queue=[],[]
    def flush():
        for (_,_,edits),matches in zip(queue,locate([(o,q) for o,q,_ in queue]),strict=True):
            for i,r in enumerate(edits):
                r['spans']=matches[2*i:2*i+2]
                r['surface']=order(r['spans'])
        queue.clear()
    with (runs/key/'input4.jsonl').open('rb') as f:
        for i,raw in enumerate(f):
            body=next(physical,None)
            if body is None:
                assert 'scene' not in receipt
            calls=y[steps[i]:steps[i+1]]
            indices=np.flatnonzero(calls[:,2]==iarrow)
            if not len(indices):
                continue
            meta=json.loads(raw)
            if body is not None:
                assert body['id']==meta['id'] and token(body['calls'])==meta['labels']
                assert token(body['syntax'])==meta['input']
            wire=a['wire'][starts[i]:starts[i]+a['lens'][i]]
            def resolved(k):
                lo,hi=int(calls[k,1])+1,int(calls[k+1,1])
                slots=wire[lo:hi]
                results=slots[kinds[slots]==kind('draw.outcome')]
                if len(results)!=1:
                    return None,False
                s=results[0]
                at=positions[s]
                attrs=a['atoms'][at+3:at+a['sizes'][s]:2]
                status=attrs[attrs[:,0]==field('draw.outcome','status','atom'),1]
                ids=[int(x) for x,r in refs(a,s) if r==field('draw.outcome','object','ref')]
                if len(ids)!=1 or status.tolist()!=[kind('found')]:
                    return None,False
                weak=any(k in attrs[:,0] for k in (field('draw.outcome','guessed','atom'),field('draw.outcome','skipped','atom')))
                return ids[0],not weak
            used=set()
            pending,queries=[],[]
            for j_ in indices:
                j=int(j_)
                first=j
                while first and calls[first-1,2]==ifind:
                    first-=1
                ends=[int(v) for v in calls[j,3:5]]
                operands=[resolved(n) for n in range(first,j)]
                ids=[obj for obj,ok in operands]
                direction=orientation(ids,ends)
                old=[p in used for p in ends]
                fresh=[p>=c+int(calls[0,1]) for p in ends]
                used.update(ends)
                r=dict(source=key,id=meta.get('id'),row=i,step=j,active=bool(active[steps[i]+j]),
                       weight=float(m[i]),ends=ends,order=direction,found=ids,strict=all(ok for _,ok in operands),
                       fresh=fresh,repeated=old,first=first,surface='unavailable',
                       findQueries=[int(v) for v in calls[first:j,3]],input=meta.get('input',meta.get('syntax')))
                if i in selected:
                    ref=selected.pop(i)
                    assert ref['id']==r['id'] and ref['full'][0]['expected']['role']==direction
                    r['pairedCell']=ref['cell']
                if direction in ('from','to'):
                    # Use exactly the causal wires available at the first
                    # lookup. Exclude that lookup and all subsequent features.
                    prefix=hash_symbols(wire[:calls[first,1]])
                    r['prefix']=token([menu['dataset'],constants,prefix])
                    r['fromToQueries']=r['findQueries'][::1 if direction=='from' else -1]
                    r['standalone']=first==0 and len(calls)==4
                    if body is not None and body.get('sourceOrder'):
                        choices=[cmd['args']['query'] for cmd in body['calls'][first:j]]
                        queries.extend(choices[::1 if direction=='from' else -1])
                        pending.append(r)
                rows.append(r)
            if queries:
                queue.append((body['sourceOrder'],queries,pending))
                if len(queue)>=96:
                    flush()
    flush()
    assert not selected and len(rows)==len(arrows) and next(physical,None) is None
    return rows,receipt

def counts(rows):
    stats=Counter()
    for r in rows:
        stats['arrows']+=1
        stats['active']+=int(r['active'])
        order=r['order']
        stats['lookups/'+order]+=1
        if order in ('from','to'):
            stats['strict/'+order]+=int(r['strict'])
            stats['mass/'+order]+=r['weight']
            stats['surface/'+r['surface']+'/'+order]+=1
            stats['standalone/'+order]+=int(r['standalone'])
            stats['repeatedExisting/'+order]+=int(any(b and not n for b,n in zip(r['repeated'],r['fresh'])))
            if 'pairedCell' in r:
                stats['paired/'+r['pairedCell']+'/'+order]+=1
        for end,fresh,again in zip(r['ends'],r['fresh'],r['repeated']):
            k=('fresh' if fresh else 'initial')+('/repeat' if again else '/first')
            stats[k+('/found' if end in r['found'] else '/direct')]+=1
    return dict(stats)


def collisions(rows):
    groups=defaultdict(list)
    for r in rows:
        if 'prefix' in r and r['weight']>0:
            groups[r['prefix']].append(r)
    stats=Counter(queries=sum(map(len,groups.values())),unique=len(groups))
    conflicts=[]
    for key,group in groups.items():
        if len(group)<2:
            continue
        stats['repeatedInputs']+=1
        if len({r['order'] for r in group})==1:
            continue
        stats['bothOrders']+=1
        reference=defaultdict(set)
        for r in group:
            reference[tuple(r['ends']),tuple(r['fromToQueries'])].add(r['order'])
        same=any(len(s)>1 for s in reference.values())
        stats['sameDirectionAndOperands']+=int(same)
        conflicts.append(dict(prefix=key,sameDirectionAndOperands=same,records=[
            {k:r[k] for k in ('source','id','row','step','ends','findQueries','order')} for r in group]))
    return dict(counts=dict(stats),details=conflicts)


def destination(tag):
    assert tag.isalnum()
    return home/tag/'audit'


def extract(tag,start,stride,only=None):
    groups,packs=catalogue()
    assert digest(inventory)==lock and 0<=start<stride
    methods=code()
    out=destination(tag)
    if only:
        assert all(key in packs for key in only)
    with matcher() as locate:
        for i,(key,entry) in enumerate(packs.items()):
            if i%stride!=start or (only and key not in only):
                continue
            path=out/f'part-{i}.json'
            common=dict(tag=tag,source=key,entry=token(entry),methods=methods,
                        trainingOnly=True,inventory=lock,schedules=pins)
            if path.exists():
                old=read(path)
                assert all(old[k]==v for k,v in common.items())
                assert old['trace']==digest(path.with_suffix('.jsonl.gz'))
                continue
            rows,receipt=records(key,entry,locate)
            raw=b''.join(encode(r)+b'\n' for r in rows)
            trace=save(path.with_suffix('.jsonl.gz'),gzip.compress(raw,mtime=0))
            summary=counts(rows)
            assert receipt['active']==summary.get('active',0)
            save(path,encode(dict(**common,receipt=receipt,counts=summary,trace=trace))+b'\n')
            print(i,key,len(rows),summary.get('lookups/from',0),summary.get('lookups/to',0),flush=True)
    assert methods==code()


def summarize(tag):
    groups,packs=catalogue()
    out=destination(tag)
    receipts,by_key={},{}
    methods=code()
    for i,(key,entry) in enumerate(packs.items()):
        path=out/f'part-{i}.json'
        data=read(path)
        assert data['source']==key and data['tag']==tag and data['entry']==token(entry)
        assert data['trainingOnly'] and data['schedules']==pins and data['inventory']==lock==digest(inventory)
        assert data['methods']==methods
        file=path.with_suffix('.jsonl.gz')
        assert data['trace']==digest(file)
        with gzip.open(file) as f:
            rows=list(map(json.loads,f))
        assert data['counts']==counts(rows)
        by_key[key]=rows
        receipts[key]=dict(file=path.name,digest=digest(path),counts=data['counts'])
    def summary(keys):
        rows=[r for name in keys for r in by_key[name]]
        return dict(sources=keys,counts=counts(rows),collisions=collisions(rows))
    results={}
    for name,(keys,n) in groups.items():
        item=results[name]=summary(keys)
        assert item['counts']['active']==n,(name,n,item['counts']['active'])
        print(name,item['counts'],item['collisions']['counts'])
    for new,old in [('blend86','order74'),('pairs96','blend86'),('paths100','pairs96'),('rectangle108','pairs96')]:
        key=new+'-added'
        item=results[key]=summary([k for k in groups[new][0] if k not in groups[old][0]])
        print(key,item['counts'],item['collisions']['counts'])
    rect=results['rectangle108-added']['counts']
    assert rect['paired/O1/from']==267 and rect['paired/V1/to']==446
    union=summary(list(packs))
    doc=dict(stage='orientation119',trainingOnly=True,tag=tag,schedules=pins,methods=methods,
             inventory=lock,results=results,union=union,sources=receipts)
    print(save(out/'report.json',encode(doc)+b'\n'))


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    cli.add_argument('start',nargs='?',type=int,default=0)
    cli.add_argument('stride',nargs='?',type=int,default=1)
    cli.add_argument('--only',action='append')
    cli.add_argument('--collect',action='store_true')
    args=cli.parse_args()
    if args.collect:
        assert not args.only
        summarize(args.tag)
    else:
        extract(args.tag,args.start,args.stride,args.only)
