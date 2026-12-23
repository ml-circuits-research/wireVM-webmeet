"""Prefix128. CPU teacher forcing, drawing only, via pworker."""
from argparse import ArgumentParser
from collections import Counter
import gzip
import json

import numpy as np
import torch

from sources import (arrow,development,digest,draw,encode,epochs,field,files,find,folder,
                     here,kind,lineage,node,read,root,runs,save,token,training)
from metrics import classify_link,classify_title,describe,tally
from evidence114.measure import load_fit,policy,reader


def implementation():
    return files([here/f for f in ('sources.py','metrics.py','probe.py')]+
                 [here.parent/f for f in ('evidence114/measure.py','consistency114/check.py',
                                          'roles103/probe.py','roles103/registry.py','web31/continue.py',
                                          'order106/program.py','quantity100/patch.py')]+
                 [root/f for f in ('tools/context/fit.py','models/common/training/policy.py',
                                   'models/common/training/batches.py','models/wireVSS/training/policy.py')])


class Labels:
    """Check emitted handles against labels in the exact physical lookup domain."""
    def __init__(self,path,packed,menu):
        with np.load(path.with_suffix('.npz'),allow_pickle=False) as z:
            self.atoms=z['atoms']
        self.packed=packed
        self.menu=menu
        self.constants=menu['constants']
        self.pos=np.cumsum(packed.sizes)-packed.sizes
        self.type=self.atoms[self.pos,1]

    def value(self,symbol,wire,key,origin):
        start=self.pos[symbol]
        rows=self.atoms[start:start+self.packed.sizes[symbol]]
        assert rows[0,1]==kind(wire) and rows[1,1]==kind(origin)
        column=field(wire,key,'str')
        values=[int(x[1]) for x in rows[3::2] if x[0]==column]
        assert len(values)==1,(wire,key,values)
        return values[0]

    def describe(self,i,row):
        p,c=self.packed,self.constants
        start=p.starts[i]
        wire=p.wire[start:start+p.lens[i]]
        gold=p.gold[p.before[i]:p.before[i]+p.actions[i]]
        assert gold[:,1:].tolist()==row['targets']
        assert self.menu['slots'][self.menu['ops'].index(node)]==['name']
        assert self.menu['slots'][self.menu['ops'].index(arrow)]==['from','to']
        assert self.menu['slots'][self.menu['ops'].index(find)]==['query']
        inputs={c+j:self.value(w,'vm.value','text','input') for j,w in enumerate(wire[:gold[0,1]])
                if self.type[w]==kind('vm.value')}
        names=[]
        handles={}
        links=[]
        for j,call in enumerate(row['calls']):
            step=gold[j]
            assert self.menu['ops'][step[2]]==call['type']
            lo,hi=step[1]+1,gold[j+1,1]
            fresh=[k for k in range(lo,hi) if self.type[wire[k]]==kind('draw.node')]
            assert len(fresh)==int(call['type']==node)
            if call['type']==node:
                ref=int(step[3])
                address=int(fresh[0])+c
                key=self.value(wire[fresh[0]],'draw.node','id','execution')
                assert key not in handles
                assert inputs[ref]==self.value(wire[fresh[0]],'draw.node','label','execution')
                names.append(ref)
                handles[key]=address
            if call['type']==arrow:
                pair=tuple(int(v) for v in step[3:5])
                assert pair==tuple(handles[kind(call['args'][k])] for k in ('from','to'))
                links.append(pair)
        assert len(set(inputs[x] for x in names))==len(names)
        assert len(set(links))==len(links)
        return dict(inputs=inputs,names=names,links=links)


def alternatives(model,batch):
    """Unconditional op and conditional slots. Restore the selected first slot for edge order."""
    embedded,ids,types,row,y=batch
    table=model.embed(*embedded)
    prev=y[:,3:-1]
    action,slots,state,keys,available=model(table,ids,types,row,y[:,1],y[:,2],previous=prev,training_features=True)
    assert not hasattr(model,'outcomes') and not hasattr(model,'intent') and model.current_slots is None
    assert torch.isfinite(action).all() and torch.isfinite(slots).all()

    def score(op,earlier):
        roles=model.role(model.arity*op[:,None]+torch.arange(model.arity))
        roles=model.conditioned_roles(roles,keys,earlier)
        query=model.query(torch.cat((state[:,None,:].expand_as(roles),roles),-1))
        scores=torch.bmm(query,keys.transpose(1,2))/(keys.shape[-1]**.5)
        allowed=model.domain[op].gather(2,types[row,None,:].expand(-1,model.arity,-1))
        return scores.masked_fill(~(allowed&available[:,None,:]),-1e4)

    # The selected operation is never routed or changed. These are read-only
    # diagnostics. Check the model's conditional decoder before probing it.
    assert torch.equal(score(y[:,2],prev),slots)
    greedy=prev.clone()
    greedy[:,0]=slots[:,0].argmax(-1)
    edge_second=score(y[:,2],greedy)[:,1]
    actual=action.argmax(-1)
    selected_first=score(actual,torch.full_like(prev,-1))[:,0]
    return action,slots,edge_second,selected_first


def pick(logits,target):
    chosen=int(logits.argmax())
    assert logits[chosen]!=-1e4 and logits[target]!=-1e4
    exact=logits[target]
    tied=(logits[:target]==exact).sum()
    return dict(gold=target,selected=chosen,rank=1+int((logits>exact).sum()+tied),
                p=float(logits.softmax(-1)[target]),legal=int((logits!=-1e4).sum()))


def inspect(batch,outputs,menu,physical,scenes):
    codes=[v or 'STOP' for v in menu['ops']]
    action,slots,second,selected_first=outputs
    results={}
    for j,line in enumerate(batch[-1].tolist()):
        index,position,expected,*args=line
        if index not in results:
            results[index]=dict(proof=physical.describe(index,scenes[index]),steps=[],nodes=0,edges=0)
        current=results[index]
        row=scenes[index]
        proof=current['proof']
        steps=current['steps']
        operation=codes[expected]
        choice=pick(action[j],expected)
        selected=codes[choice['selected']]
        record=dict(i=len(steps),position=position,operation=operation,selected=selected,
                    p=choice['p'],rank=choice['rank'],arguments=[])
        roles=menu['slots'][expected]
        assert all(v<0 for v in args[len(roles):])
        for k,role in enumerate(roles):
            record['arguments'].append(dict(slot=role,**pick(slots[j,k],args[k])))
        if operation==node:
            n=current['nodes']
            current['nodes']+=1
            record['ordinal']=n+1
            def title(guess):
                return classify_title(guess,n,proof['names'],proof['inputs'],menu['constants'])
            record['title']=title(record['arguments'][0]['selected'])
            record['sameTitle']=[addr for addr,v in proof['inputs'].items() if v==proof['inputs'][args[0]]]
            if selected==find:
                assert selected_first[j].max()!=-1e4
                record['query']=int(selected_first[j].argmax())
                record['lookupTitle']=title(record['query'])
        elif operation==arrow:
            n=current['edges']
            current['edges']+=1
            record['ordinal']=n+1
            a=record['arguments'][0]['selected']
            b=int(second[j].argmax())
            assert second[j,b]!=-1e4
            if a==args[0]:
                assert b==record['arguments'][1]['selected']
            record['greedyTo']=b
            record['edge']=classify_link(a,b,n,proof['links'])
        if operation==selected and roles:
            assert int(selected_first[j].argmax())==record['arguments'][0]['selected']
        steps.append(record)
    for i,raw in results.items():
        x=scenes[i]
        assert len(raw['steps'])==len(x['targets'])
        assert [v['operation'] for v in raw['steps']]==[call['type'] for call in x['calls']]+['STOP']
        yield dict(row=i,id=x['situation'],family=x['parent'],writer=x['writer'],program=x['program'],
                   body=token(x['say']),input=x['expectedStart'],steps=raw['steps'],**describe(raw['steps']))


def archive(stage):
    base=runs/'mass38'/f'wireVSS-mass38-{stage}-731.zip'
    assert digest(base)==read(base.with_suffix('.json'))['sha256']==epochs[stage]
    return base


@torch.inference_mode()
def run(tag,stage,part):
    torch.set_num_threads(1)
    codes=implementation()
    fit=load_fit()
    path,scenes,proof=development(tag) if part=='dev' else training(int(part))
    assert scenes
    base=archive(stage)
    info,state=fit.unpack(base)
    assert info['mode']=='wireVSS' and info['variant']=='twice' and info['argumentContext']=='prefix'
    assert info['simulation']['relabel']==digest(lineage/stage/'schedule.json')
    packed,meta,_=reader(path,info)
    assert bool(packed.dev.all())==(part=='dev') and bool(packed.dev.any())==(part=='dev')
    menu=meta['menu']
    physical=Labels(path,packed,menu)
    model=policy(fit,info,state,menu).requires_grad_(False)
    gains=state['gain.weight'].view(len(menu['ops']),-1)
    code=[menu['ops'].index(k) for k in (node,arrow,find,draw+'set')]
    assert not gains[code].any()
    indices=np.array(sorted(scenes),dtype=np.int64)
    order=indices[np.argsort(packed.lens[indices],kind='stable')]
    rows=[]
    for k in range(0,len(order),12):
        ids=order[k:k+12]
        batch=packed.batch(ids)
        rows.extend(inspect(batch,alternatives(model,batch),menu,physical,scenes))
    rows.sort(key=lambda x:x['row'])
    assert [x['row'] for x in rows]==sorted(scenes)
    assert codes==implementation()
    output=folder(tag)/proof['fold']/stage
    trace=save(output/f'part-{part}.jsonl.gz',gzip.compress(b''.join(encode(x)+b'\n' for x in rows),mtime=0))
    summary=tally(rows)
    doc=dict(stage=stage,archive=epochs[stage],part=part,source=proof,trace=trace,
             implementation=codes,teacherForced=True,policy='wireVSS',summary=summary)
    print(proof['key'],len(rows),summary.get('thirdOperation'),summary.get('thirdNodeOutcome'),flush=True)
    print(save(output/f'part-{part}.json',encode(doc)+b'\n'))


if __name__=='__main__':
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('stage',choices=tuple(epochs))
    ap.add_argument('part',choices=['dev',*map(str,range(5))])
    args=ap.parse_args()
    run(args.tag,args.stage,args.part)
