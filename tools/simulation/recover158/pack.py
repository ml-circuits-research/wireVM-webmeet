"""Pack matched recover158 suffixes. No weights, reader, evaluation, or fit."""
import argparse
from collections import Counter
from hashlib import sha256
import gzip
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.registry import digest, dump, encode, lineage, read, root, runs, token
from bindings141.labels import (FIND, ADD, OUTCOME, FOUND, VALUE, EVENT, INPUT, TEXT,
                                decoder, ref, kind, boundaries)

REPLAY = '37e8091d5554f63c49100ae2a74208c46538de7a1f2f2a2137ac93b579d19caa'
STUDY = 'recover158'
ARMS = ('original','recovery')
KIND = ('edit','remark')


def rows(path, receipt):
    assert digest(path)==receipt['compressed']
    raw = gzip.decompress(path.read_bytes())
    assert sha256(raw).hexdigest()==receipt['raw']
    items = list(map(json.loads,raw.splitlines()))
    assert len(items)==receipt['lines']
    return items


def select(doc,where):
    base = root/doc['archive']
    assert base == runs/STUDY/doc['tag']
    assert doc['split']=='train' and not doc['weightLoad'] and not doc['neuralPredictions']
    assert not doc['boundaries'] and not doc['replyReread']
    assert all(digest(root/k)==v for k,v in doc['inputs'].items())
    assert digest(base/'header.json')==doc['header']
    header = read(base/'header.json')
    roster = rows(where.parent/'pairs.jsonl.gz',doc['pairs'])
    accepted = {q['id']:q for q in roster if q['exact']=='eligible'}
    assert len(accepted)==doc['tables']['exact']['eligible']
    attempts = rows(base/'attempts.jsonl.gz',doc['rows'])
    logged = {(t['id'],t['kind'],t['arm']):t['proof'] for t in attempts if t['arm']!='control'}
    physical = rows(base/'matched.jsonl.gz',doc['physical'])
    assert len(physical)==len(accepted)*2
    expected = [(k,s) for k in accepted for s in KIND]
    sources = read(lineage/'pairs96/packs.json')['sources']
    trace = {a:[] for a in ARMS}
    for (pid,state),item in zip(expected,physical,strict=True):
        pair = accepted[pid]
        assert pid==item['id'] and pair['parent']==item['parent']
        for arm in ARMS:
            q=item[arm]
            extra=arm=='recovery'
            f=logged[pid,state,'exact' if extra else arm]
            assert f['physical']==token(q)
            assert q['arm']==arm and q['kind']==state
            assert f['complete'] and f['correct'] and f['stop'] and f['sameBoard']
            assert f['execution']==q['execution'] and f['start']==q['start']
            assert f['split']=='train' and not f.get('partial')
            assert f['source']==q['source']==pair['inputs'][KIND.index(state)]
            assert f['board']==logged[pid,state,'original']['board']
            assert q['source']['key'] in sources
            assert len(f['targets'])==2+extra
            assert q['record']['gold']==[[0,*a] for a in f['targets'][int(extra):]]
            pointer=None
            if extra:
                assert f['calls'][0]['type']==FIND and f['fact']['status']=='missing'
                assert not f['fact']['objects'] and f['fact']['rawStatus']=='missing'
                assert not f['fact']['guessed'] and not f['fact']['overrode']
                pointer=f['targets'][0][2]
                assert f['hint']==logged[pid,'edit','original']['calls'][0]['args']['name']
            trace[arm].append(dict(id=pid,kind=state,parent=item['parent'],arm=arm,
                source=q['source'],physical=f['physical'],start=f['start'],execution=f['execution'],
                after=f['board']['scene'],response=token(f['response']),sameReply=f['sameReply'],
                choices=[s[0] for s in f['targets']],query=pointer,
                graded=q['record']['gold'],ungraded=[f['targets'][0][0]] if extra else []))
    return header,trace,sources


def pack_raw(where,arm,rows,header):
    # fit.pack is the original packer from tools/context. Its data requests
    # here are served solely by bridge.mjs from the forced replay archive.
    import fit
    assert fit.ROOT == root
    memory=[]
    tasks=[{k:t[k] for k in ('id','kind','physical')} for t in rows]
    with subprocess.Popen(['node',here/'bridge.mjs',where,arm,digest(where)],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE,text=True) as child:
        assert fit.read(child)==header
        a=fit.pack(child,header,tasks,memory=memory,retain_atoms=True)
        child.stdin.close()
        assert child.wait()==0
    a['memory']=np.asarray(memory,dtype=np.int64)
    return a


def verify(a,menu,rows,arm):
    c=menu['constants']
    starts,steps=boundaries(a)
    assert len(starts)==len(rows) and not a['dev'].any()
    assert 'mask' not in a
    d=decoder(a)
    counts=Counter()
    names={}
    for i,t in enumerate(rows):
        w=a['wire'][starts[i]:starts[i]+a['lens'][i]]
        markers=np.flatnonzero(a['sizes'][w]==1).tolist()
        assert markers==t['choices']
        labels=a['gold'][steps[i]:steps[i+1]]
        assert labels[:,0].tolist()==[i,i]
        assert labels[:,1:].tolist()==[g[1:] for g in t['graded']]
        assert labels[:,1].tolist()==markers[-2:] and markers[:-2]==t['ungraded']
        assert labels[-1,2]==0 and markers[-1]==len(w)-1
        assert len(w)<=menu['positions']
        op=menu['ops'][labels[0,2]]
        assert op==(ADD if t['kind']=='edit' else 'tool.dialog-reply')
        counts[op]+=1
        counts['STOP']+=1
        symbols=list(map(d,w.tolist()))
        types=np.r_[a['types'][1:c+1],a['types'][w]]
        for j,marker in enumerate(markers):
            # A label's causal input cannot access future events.
            lo=0 if j==0 else markers[j-1]+1
            for s in symbols[lo:marker]:
                assert all(0<=p<c+marker for p,_ in s.links)
        call=symbols[markers[-2]+1]
        assert call.type==kind(op) and call.origin==EVENT
        for k,slot in enumerate(menu['slots'][labels[0,2]]):
            addr=labels[0,3+k]
            assert 0<=addr<c+markers[-2]
            assert menu['domain'][labels[0,2]][k][types[addr]]
            assert ref(call,op,slot)==addr
        if arm=='recovery':
            assert len(markers)==3 and markers[1]-markers[0]==3
            lookup,outcome=symbols[markers[0]+1:markers[1]]
            assert lookup.type==kind(FIND) and lookup.origin==outcome.origin==EVENT
            assert outcome.type==OUTCOME and outcome.fields[FOUND][0]==kind('missing')
            assert ref(outcome,'draw.outcome','by')==c+markers[0]+1
            pointer=ref(lookup,FIND,'query')
            assert pointer==t['query'] and c+a['memory'][i]<=pointer<c+markers[0]
            value=symbols[pointer-c]
            assert value.type==VALUE and value.origin==INPUT
            if t['kind']=='edit':
                assert labels[0,3]==pointer
                names[t['id']]=value.fields[TEXT]
            else:
                assert names.pop(t['id'])==value.fields[TEXT]
        else:
            assert len(markers)==2 and t['query'] is None
    d.cache_clear()
    assert not names
    # Verify the trainer's real CPU batch layout at every eligible prefix.
    # No policy object, weights or forward call is needed here.
    from common.training.batches import Batches
    batches=Batches(menu,a,'cpu',12)
    for j in range(0,len(rows),12):
        ids=np.arange(j,min(j+12,len(rows)))
        *_,labels=batches.batch(ids)
        assert np.array_equal(labels.numpy(),a['gold'][2*j:2*(j+len(ids))])
    return dict(counts)


def verify_original(a,rows,sources):
    """Pin original rows to the actual encoded base, not just to the goals."""
    starts,steps=boundaries(a)
    stats=Counter()
    for key in sorted({q['source']['key'] for q in rows}):
        f=runs/key/'input4.npz'
        assert digest(f)==sources[key]['packed']
        with np.load(f,allow_pickle=False) as z:
            old={k:z[k] for k in ('gold','wire','sizes','terms','atoms','offset','types','edges','lens','memory','dev')}
        assert not old['dev'].any()
        oldstart,oldsteps=boundaries(old)
        first=np.cumsum(a['sizes'])-a['sizes']
        prev=np.cumsum(old['sizes'])-old['sizes']
        seen=set()
        for i,q in enumerate(rows):
            if q['source']['key']!=key:continue
            p=q['source']['line']
            assert a['lens'][i]==old['lens'][p] and a['memory'][i]==old['memory'][p]
            assert np.array_equal(a['gold'][steps[i]:steps[i+1],1:],old['gold'][oldsteps[p]:oldsteps[p+1],1:])
            w=a['wire'][starts[i]:starts[i]+a['lens'][i]]
            b=old['wire'][oldstart[p]:oldstart[p]+old['lens'][p]]
            for x,y in zip(w,b,strict=True):
                if (x,y) in seen: continue
                seen.add((x,y))
                assert a['types'][x]==old['types'][y] and a['sizes'][x]==old['sizes'][y]
                n=a['sizes'][x]
                for name in ('atoms','terms'):
                    assert np.array_equal(a[name][first[x]:first[x]+n],old[name][prev[y]:prev[y]+n])
                assert np.array_equal(a['edges'][a['offset'][x]:a['offset'][x+1]],
                                      old['edges'][old['offset'][y]:old['offset'][y+1]])
            stats[key]+=1
    assert sum(stats.values())==len(rows)
    return dict(stats)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('tag',choices=['a'])
    cli.add_argument('name')
    args=cli.parse_args()
    assert args.name.isascii() and args.name.isalnum()
    where=lineage/STUDY/args.tag/'summary.json'
    assert digest(where)==REPLAY
    doc=read(where)
    header,rows,sources=select(doc,where)
    menu=header['config']
    folder=root/doc['archive']/args.name
    assert not folder.exists()
    products={}
    for arm in ARMS:
        arrays=pack_raw(where,arm,rows[arm],header)
        ops=verify(arrays,menu,rows[arm],arm)
        if arm=='original':
            original=verify_original(arrays,rows[arm],sources)
        products[arm]=(arrays,ops)
    a,b=(products[k][0] for k in ARMS)
    assert np.array_equal(a['gold'][:,2:],b['gold'][:,2:])
    assert np.array_equal(a['memory'],b['memory']) and np.array_equal(a['lens']+3,b['lens'])
    source={}
    helpers=[here/'pack.py',here/'bridge.mjs',root/'tools/simulation/fit.py',root/'tools/context/fit.py',
        root/'tools/simulation/bindings141/labels.py',root/'tools/simulation/roles103/registry.py',
        root/'tools/simulation/order106/program.py',root/'tools/simulation/quantity100/patch.py',
        root/'models/common/training/batches.py',root/'models/common/encoder.mjs']
    code={str(k.relative_to(root)):digest(k) for k in helpers}
    for arm,(a,ops) in products.items():
        records=rows[arm]
        key=str((folder/arm).relative_to(runs))
        dest=runs/key
        accepted=doc['physical']['compressed']
        overlap=dump(dest/'overlap.json',dict(stage=STUDY,split='train',selection=REPLAY,
                     accepted=accepted,rows=len(records),alreadyFiltered=True))
        path=dest/'input4.jsonl'
        with path.open('xb') as f:
            for row in records:f.write(encode(row)+b'\n')
        metadata=dict(menu=menu,input='input4',rows=len(records),parents=len({t['parent'] for t in records}),
            withHistory=0,writer={'claude-opus-5-5':len(records)},excluded={},decisions=len(a['gold']),
            accepted=accepted,overlap=overlap,trace=digest(path),encoder=doc['code']['tools/simulation/recover158/transaction.mjs'])
        headerhash=dump(dest/'input4.json',metadata)
        with (dest/'input4.npz').open('xb') as f:np.savez_compressed(f,**a)
        entry=dict(accepted=accepted,trace=digest(path),overlap=overlap,metadata=headerhash,
                   packed=digest(dest/'input4.npz'),encoder=metadata['encoder'],rows=len(records),
                   writer='contrasts96',zone='recover158')
        source[arm]=dict(key=key,entry=entry,operations=ops,ungraded=len(records) if arm=='recovery' else 0,
                         physicalChoices=len(a['gold'])+len(records)*(arm=='recovery'))
    report=dict(version='recover158.encoded.v1',code=code,replay=REPLAY,trainingOnly=True,
        noNeuralInference=True,anchors=original,sources=source,parents=metadata['parents'])
    sha=dump(where.parent/(args.name+'.json'),report)
    print(json.dumps(dict(sha256=sha,**report)))


if __name__=='__main__':
    main()
