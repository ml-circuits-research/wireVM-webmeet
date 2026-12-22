"""Derive intent and form labels from the *executed* typed training traces.

The original operation code identifies the tool signature, including STOP.
An extra lookup form requires a unique draw.outcome linked to a later argument
of that same transaction. These bindings are labels only. No later step or
evaluator information is fed into the model, at training or at inference.
"""
from collections import Counter
from pathlib import Path
import sys, json, gzip, subprocess
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'contrasts74'))
from schedule import verify,read,save,dump,root,runs,logs,digest

world=root.parent/'sop-llm-dataset/worlds/diagram/editor/intents.json'
prefix='tool.draw-'
def compile_forms(menu):
    groups=read(world)
    assert groups['version']==1
    ops=menu['ops']
    assert ops[0] is None
    families=list(groups['intents'])
    owners={prefix+op:(name,variant) for name,g in groups['intents'].items() for variant,op in g.items()}
    assert set(owners)<=set(ops) and len(owners)==sum(map(len,groups['intents'].values()))
    forms=[]
    for i,op in enumerate(ops):
        if op in owners:
            name,form=owners[op]
            family=families.index(name)
        else:
            family=len(families)
            families.append(op or 'STOP')
            form='direct'
        forms.append(dict(intent=family,operation=i,form=form))
    for family,items in groups['lookups'].items():
        for form,roles in items.items():
            forms.append(dict(intent=families.index(family),operation=ops.index(prefix+'find'),form=form,bind=roles))
    edge=ops.index(prefix+'reverse')
    domain=np.flatnonzero(menu['domain'][edge][0])
    assert len(domain)==1
    for family,items in groups['edgeOnly'].items():
        for form,op in items.items():
            code=ops.index(prefix+op)
            assert menu['slots'][code]==['target'] and menu['domain'][code][0][domain[0]]
            forms[code]['exceptType']=int(domain[0])
            forms.append(dict(intent=families.index(family),operation=code,form=form,onlyType=int(domain[0])))
    assert len(forms)<256 and len(families)==len(set(families))
    assert {f['operation'] for f in forms}==set(range(len(ops)))
    assert len({(f['intent'],f['form']) for f in forms})==len(forms)
    return dict(version=1,intents=families,forms=forms,source=digest(world))

def object_roles():
    js="""import {seed} from './models/common/encoder.mjs'
console.log(JSON.stringify([0,1].map(k=>seed('r'+JSON.stringify(['draw.outcome','object','ref',k])))))"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))

def labels(menu,spec,pack,role):
    forms=spec['forms']
    ops=menu['ops']
    find=ops.index(prefix+'find')
    edge={r['operation']:i for i,r in enumerate(forms) if 'onlyType' in r}
    bind={(r['intent'],slot):i for i,r in enumerate(forms) for slot in r.get('bind',[])}
    arity=len(menu['domain'][0])
    assert arity==4
    c=menu['constants']
    gold,wire,off,edges,types,lens=[pack[k] for k in ('gold','wire','offset','edges','types','lens')]
    starts=np.cumsum(lens)-lens
    codes=gold[:,2]
    result=codes.astype('u1')
    for code,f in edge.items():
        idx=np.flatnonzero(codes==code)
        ptr=gold[idx,3]
        assert (ptr>=c).all()
        actual=types[wire[starts[gold[idx,0]]+ptr-c]]
        result[idx[actual==forms[f]['onlyType']]]=f
    counts=Counter()
    for i in np.flatnonzero(codes==find):
        row,step=gold[i,:2]
        j=i+1
        if j>=len(codes) or gold[j,0]!=row:
            counts['no following decision']+=1
            continue
        after=gold[j,1]
        refs=[]
        several=False
        for w in wire[starts[row]+step:starts[row]+after]:
            for pointer,kind in edges[off[w]:off[w+1]]:
                if kind==role[0]:refs.append(pointer)
                if kind==role[1]:several=True
        if len(refs)!=1 or several:
            counts['no single object']+=1
            continue
        while j<len(codes) and gold[j,0]==row and codes[j]==find:j+=1
        if j>=len(codes) or gold[j,0]!=row:
            counts['no consumer']+=1
            continue
        family=forms[result[j]]['intent']
        matches={bind[family,k] for k,v in zip(menu['slots'][codes[j]],gold[j,3:])
                 if v==refs[0] and (family,k) in bind}
        if len(matches)==1:
            result[i]=matches.pop()
            counts['unique consumer role']+=1
        else:counts['no unique binding']+=1
    assert np.array_equal(np.asarray([f['operation'] for f in forms])[result],codes)
    assert np.array_equal(result==0,codes==0)
    return result,counts

def prepare(stage,control):
    base=logs/control/'schedule.json'
    prior=read(base)
    out={**prior,'stage':stage,'intentControl':digest(base),'controlStage':control}
    target=logs/stage
    role=object_roles()
    causes=Counter()
    spec=None
    maskCounts,active=Counter(),Counter()
    joint=Counter()
    raw=[]
    ranges={}
    configs=None
    for name,info in prior['sources'].items():
        directory=runs/name
        m=read(directory/'input4.json')['menu']
        if spec is None:
            spec=compile_forms(m)
            configs=m
        assert m['ops']==configs['ops'] and m['domain']==configs['domain'] and m['slots']==configs['slots']
        with np.load(directory/'input4.npz') as packed:
            gold=packed['gold']
            assert not packed['dev'].any()
            where=packed['mask']>0 if 'mask' in packed else np.ones(len(gold),bool)
            form,count=labels(m,spec,packed,role)
            causes.update(count)
            active.update(map(int,form[where]))
            maskCounts.update(map(int,form[~where]))
            adjacent=(gold[1:,0]==gold[:-1,0]) & where[1:] & where[:-1]
            for x,y in zip(form[:-1][adjacent],form[1:][adjacent]):joint[int(x),int(y)]+=1
            ranges[name]=len(form)
            raw.append(form.tobytes())
    seen=Counter()
    for i,f in enumerate(spec['forms']):seen[configs['ops'][f['operation']] or 'STOP']+=active[i]
    assert seen==Counter(prior['operations'])
    save(target/'forms.bin.gz',gzip.compress(b''.join(raw),mtime=0))
    dump(target/'menu.json',spec)
    data=dict(menu=digest(target/'menu.json'),labels=digest(target/'forms.bin.gz'),sizes=ranges,
              steps=sum(ranges.values()),active=sum(active.values()),masked=sum(maskCounts.values()),
              binding=causes,role=role)
    out['intentLabels']=data
    rows=['id\tintent\tform\tsignature\ttrain\tmasked']
    for i,f in enumerate(spec['forms']):
        rows.append('\t'.join(map(str,[i,spec['intents'][f['intent']],f['form'],configs['ops'][f['operation']] or 'STOP',active[i],maskCounts[i]])))
    save(target/'forms.tsv',('\n'.join(rows)+'\n').encode())
    n=len(spec['forms'])
    pairs=['form1\tform2\ttrain']+[f'{i}\t{j}\t{joint[i,j]}' for i in range(1,n) for j in range(n)]
    save(target/'pairs.tsv.gz',gzip.compress(('\n'.join(pairs)+'\n').encode(),mtime=0))
    print(len(spec['intents']),n,len(active),sum(active.values()),'active',dict(causes),flush=True)
    verify(out)

if __name__=='__main__':
    prepare(*sys.argv[1:])
