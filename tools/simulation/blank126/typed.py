"""Offline supervision inventory. No language interpretation or policy calls."""
from argparse import ArgumentParser
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.registry import digest, encode, lineage, read, root, runs, token, weights
from order106.program import kind, field
from quantity100.patch import boundaries
from quantity100.training import identifier

pins = dict(
    blend86='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46',
    repair112='217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08',
    paths100='e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536',
    relation107='5ed9e6c816e33a16589a28c82881cb54583d92df257b0fdf01cfdcc332852044')
home = runs/'blank126'
code = [here/'typed.py', here.parent/'roles103/registry.py', here.parent/'order106/program.py',
        here.parent/'quantity100/patch.py', here.parent/'quantity100/training.py',
        here.parent/'relation107/patch.py']
nodes, edges = kind('draw.node'), kind('draw.edge')
objects = [nodes, edges, kind('draw.group'), kind('draw.bar')]
canvas, revision = kind('draw.canvas'), kind('draw.revision')
markers = [(canvas, field('draw.canvas','serial','atom')),
           (revision, field('draw.revision','number','atom'))]


def versions(files=()):
    return {str(f.relative_to(root)):digest(f) for f in [*code, *files]}


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        assert path.read_bytes() == value, path
    else:
        with path.open('xb') as f:
            f.write(value)
    return digest(path)


def folder(tag):
    assert Path(tag).name == tag and tag not in ('', '.', '..')
    return home/tag


def catalogue():
    specs, union = {}, {}
    for stage, pin in pins.items():
        path = lineage/stage/'schedule.json'
        assert digest(path) == pin
        d = specs[stage] = read(path)
        assert d['stage'] == stage and d['rows'] == sum(e['rows'] for e in d['sources'].values())
        for name, entry in d['sources'].items():
            prior = union.setdefault(name,entry)
            for k in ['rows','trace','weights','weightFile','packed','accepted','metadata']:
                assert prior.get(k) == entry.get(k), (name,k)
    path = lineage/'relation107/overlay.json'
    assert digest(path) == specs['relation107']['relation']['overlay']
    overlay = read(path)['packs']
    assert set(overlay) <= set(specs['relation107']['sources'])
    return specs,union,overlay


def history(row):
    ctx = row.get('context',row)
    roles = ctx.get('turns')
    count = ctx.get('history')
    previous = row.get('turns')
    if isinstance(roles,list) and 'user' in roles:
        return 'priorVisitor'
    if isinstance(previous,int) and previous > 0:
        return 'priorVisitor'
    if isinstance(roles,list) and roles and set(roles)=={'assistant'}:
        return 'assistantOnly'
    if roles == [] and count == 0 and (not isinstance(previous,int) or previous == 0):
        return 'opening'
    return 'unresolved'


def board(types, slots):
    totals = [types.count(k) for k in objects]
    if types.count(canvas)!=1 or types.count(revision)!=1:
        return totals, 'unknown'
    if sum(totals):
        return totals, 'occupied'
    if kind('draw.view') in types or kind('draw.focus') in types:
        return totals, 'unknown'
    values = [slots[types.index(k)] for k,_ in markers]
    if not all(role==marker[1] for (role,_),marker in zip(values,markers)):
        return totals, 'emptyUnverifiedRevision'
    if all(v==kind('0') for _,v in values) and kind('draw.pending') not in types:
        return totals, 'pristine'
    return totals, 'emptyAfterUse'


def occurrences(types, cuts, target):
    return [i for i,(a,b) in enumerate(zip(cuts,cuts[1:])) for _ in range(types[a+1:b].count(target))]


def extract(key, entry, overlay):
    path = runs/key
    h = read(path/'input4.json')
    labels = [v or 'STOP' for v in h['menu']['ops']]
    assert labels[0]=='STOP' and h['rows']==entry['rows']
    receipt = dict(rows=h['rows'],header=digest(path/'input4.json'),trace=digest(path/'input4.jsonl'),
                   packed=digest(path/'input4.npz'),weights=entry.get('weights'))
    assert receipt['trace']==entry['trace']==h['trace']
    for f,k in [('metadata','header'),('packed','packed')]:
        if f in entry:
            assert entry[f]==receipt[k], (key,f)
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        assert not z['dev'].any()
        a = {k:z[k] for k in ('atoms','sizes','wire','lens','gold','memory','mask') if k in z}
    weight = weights(key,entry)
    y = a['gold']
    active = a.get('mask',np.ones(len(y),bool))>0
    receipt['operations'] = dict(Counter(labels[i] for i in y[active,2]))
    receipt['masked'] = dict(Counter(labels[i] for i in y[~active,2]))
    receipt['maskedWithArguments'] = int((~active & (y[:,3:]>=0).any(axis=1)).sum())
    receipt['zeroWeight'] = int((weight==0).sum())
    receipt['gold'] = sha256(np.ascontiguousarray(y).view('u1')).hexdigest()
    if overlay:
        for k in ('rows','header','trace','packed','gold','weights'):
            assert receipt[k] == overlay[k], (key,k)
        assert Counter(receipt['operations'])==Counter(overlay['ops']['all'])
        receipt['preservedOperationOverlay'] = overlay['evidence']
    starts, steps = boundaries(a)
    assert len(starts) == len(weight) == h['rows']
    if not len(starts):
        return [],receipt
    pos = np.cumsum(a['sizes']) - a['sizes']
    sizes, atoms = a['sizes'],a['atoms']
    unique = atoms[pos,1]
    state = (sizes>=2) & (atoms[np.minimum(pos+1,len(atoms)-1),1] == kind('state'))
    firstSlots = atoms[np.minimum(pos+3,len(atoms)-1),:2].tolist()
    full = unique[a['wire']].tolist()
    state = state[a['wire']].tolist()
    result, warnings = [],Counter()
    with (path/'input4.jsonl').open('rb') as stream:
        for i,r in enumerate(map(json.loads,stream)):
            b,e = int(steps[i]),int(steps[i+1])
            decisions = y[b:e]
            assert decisions[-1,2]==0 and all(decisions[:-1,2]>0)
            seq = [labels[x] for x in decisions[:,2]]
            cuts = decisions[:,1].tolist()
            start = int(starts[i])
            types = full[start:start+int(a['lens'][i])]
            assert cuts[-1]==len(types)-1 and all(t<u for t,u in zip(cuts,cuts[1:]))
            modes = state[start:start+cuts[0]]
            n = modes.count(True)
            assert all(modes[:n])
            if 'memory' in a and n!=int(a['memory'][i]):
                warnings['differentMemoryField'] += 1
            c = r.get('context',r)
            if c.get('world')!=n:
                warnings['differentWorldField'] += 1
            slots = [firstSlots[w] for w in a['wire'][start:start+n]]
            initial,status = board(types[:n],slots)
            x = dict(i=i,syntax=identifier(r),history=history(r),board=status,initial=initial,
                     weight=float(weight[i]),ops=seq,masked=np.flatnonzero(~active[b:e]).tolist(),
                     node=occurrences(types,cuts,nodes),edge=occurrences(types,cuts,edges))
            for fieldName in ('id','parent','writer','key','message','labels'):
                if fieldName in r:
                    x[fieldName]=r[fieldName]
            result.append(x)
    assert len(result)==entry['rows']
    receipt['warnings']=dict(warnings)
    return result,receipt


def parts(tag, count):
    specs,union,_=catalogue()
    files=folder(tag)/'typed'
    arrived={}
    for i in range(count):
        receipt=read(files/f'{i}.json')
        assert receipt['n']==count and receipt['worker']==i and receipt['code']==versions()
        assert receipt['pins']==pins and list(receipt['packs'])==list(union)[i::count]
        for key,item in receipt['packs'].items():
            path=files/item['file']
            assert digest(path)==item['data']
            arrived[key]=item
    assert set(arrived)==set(union)
    for stage,d in specs.items():
        actual=Counter()
        for k in d['sources']:
            actual.update(arrived[k]['operations'])
        assert actual==Counter(d['operations']), (stage,actual-Counter(d['operations']),Counter(d['operations'])-actual)
    return {k:arrived[k] for k in union}


def recover(tag,entry):
    f=folder(tag)/'typed'/entry['file']
    with gzip.open(f) as stream:
        records=list(map(json.loads,stream))
    assert len(records)==entry['rows']
    return records


def main():
    ap = ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('worker',type=int)
    ap.add_argument('n',type=int)
    args=ap.parse_args()
    assert 0<=args.worker<args.n
    _, union,overlay = catalogue()
    output=folder(args.tag)/'typed'
    receipt=dict(n=args.n,worker=args.worker,pins=pins,code=versions(),packs={})
    for i,key in enumerate(union):
        if i%args.n!=args.worker:
            continue
        rows,proof=extract(key,union[key],overlay.get(key))
        proof['file']=f'pack-{i:03}.jsonl.gz'
        proof['data']=save(output/proof['file'],gzip.compress(b''.join(encode(x)+b'\n' for x in rows),compresslevel=3,mtime=0))
        receipt['packs'][key]=proof
        print(key,len(rows),dict(Counter(r['board'] for r in rows)),proof.get('warnings',{}),flush=True)
    assert receipt['code']==versions()
    print(save(output/f'{args.worker}.json',encode(receipt)+b'\n'))


if __name__=='__main__':
    main()
