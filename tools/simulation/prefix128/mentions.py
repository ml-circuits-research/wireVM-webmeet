"""Assess name order on existing prefix predictions. Never change the teacher sequence."""
from argparse import ArgumentParser
from collections import Counter,defaultdict
import gzip
import json
from subprocess import PIPE,Popen

import numpy as np

from sources import (development,digest,encode,field,files,folder,here,kind,node,read,
                     root,save,training)
from collect import joint


def screen(spans):
    first=[s[0] for s in spans if s]
    if len(first)!=len(spans):
        return None
    order=sorted(range(len(first)),key=lambda i:first[i])
    if any(first[i][1]>=first[j][0] for i,j in zip(order,order[1:])):
        return None
    return order


def compare_spans(guess,spans):
    if not guess or not spans:
        return 'unknown'
    relations=set()
    for a,b in guess:
        for c,d in spans:
            if b<c or d<a:
                continue
            if a==c and b==d:
                relations.add('same')
            elif a>=c and b<=d:
                relations.add('subspan')
            elif c>=a and d<=b:
                relations.add('superstring')
            else:
                relations.add('overlap')
    if not relations:
        return 'disjoint'
    return next(iter(relations)) if len(relations)==1 else 'ambiguous'


def alignment(teacher,visitor,selected):
    if visitor is None:
        return 'uncertain'
    if selected==teacher==visitor:
        return 'both'
    if selected==teacher:
        return 'teacherOnly'
    if selected==visitor:
        return 'visitorOnly'
    return 'neither'


class Evidence:
    def __init__(self,path):
        self.constants=read(path.with_suffix('.json'))['menu']['constants']
        with np.load(path.with_suffix('.npz'),allow_pickle=False) as z:
            self.starts=np.cumsum(z['lens'])-z['lens']
            self.wire=z['wire']
            self.pos=np.cumsum(z['sizes'])-z['sizes']
            self.atoms=z['atoms']

    def values(self,i,first):
        base=self.starts[i]
        values={}
        for j,w in enumerate(self.wire[base:base+first]):
            p=self.pos[w]
            if self.atoms[p,1]!=kind('vm.value'):
                continue
            assert self.atoms[p+1,1]==kind('input')
            assert self.atoms[p+3,0]==field('vm.value','text','str')
            values[j+self.constants]=int(self.atoms[p+3,1])
        return values


def names(row):
    return [s for s in row['steps'] if s['operation']==node]


def current(worker,view,scene,rows):
    target=next(iter(rows.values()))
    assert target['id']==scene['situation']
    values=view.values(target['row'],target['steps'][0]['position'])
    worker.stdin.write(encode(dict(order=scene['sourceOrder'],hashes=list(values.values())))+b'\n')
    worker.stdin.flush()
    spans=json.loads(worker.stdout.readline())
    def proof(adr):
        return spans.get(str(values.get(adr))) or {}
    expected=names(target)
    keys=[step['arguments'][0]['gold'] for step in expected]
    labels=[values[k] for k in keys]
    assert len(labels)==len(set(labels))
    for step,address in zip(expected,keys,strict=True):
        if proof(address):
            assert proof(address)['key']==scene['calls'][step['i']]['args']['name']
    positions=[proof(q).get('spans',[]) for q in keys]
    order=screen(positions)
    assigned=list(range(len(keys)))
    condition='uncertain' if order is None else 'assigned' if order==assigned else 'reordered'
    result=dict(id=target['id'],family=target['family'],nodes=len(keys),message=target['body'],
                source=condition,positions=positions,order=order,byStage={})
    for stage,row in rows.items():
        choices=[]
        for i,x in enumerate(names(row)):
            ptr=x['arguments'][0]
            assert ptr['gold']==keys[i] and x['ordinal']==i+1
            address=ptr['selected']
            code=values.get(address)
            chosen=labels.index(code) if code in labels else None
            body=proof(address).get('spans',[])
            one=compare_spans(body,positions[i])
            any_title=compare_spans(body,[p for loc in positions for p in loc])
            if chosen==i:
                reason='exact' if address==keys[i] else 'sameTitleAnotherAddress'
            elif chosen is not None:
                reason='earlierUsed' if chosen<i else 'laterAvailable'
            elif code is None:
                reason='nonInput'
            elif any_title in ('subspan','superstring','overlap','disjoint'):
                reason=any_title
            else:
                reason='uncertain'
            if chosen is not None:
                assert x['title'] in ('address','sameTitleDifferentAddress','earlierTitle','laterTitle')
            visitor=order[i] if order is not None else None
            available=next((k for k in order if k>=i),None) if order is not None else None
            attempted=x['selected']==node
            choices.append(dict(ordinal=i+1,clean=x['clean'],selected=x['selected'],attempted=attempted,
                                outcome=reason if attempted else x['selected'],conditional=reason,
                                expected=keys[i],chosen=address,other=chosen,
                                visitor=visitor,firstAvailable=available,
                                aligned=alignment(i,visitor,chosen),available=alignment(i,available,chosen),
                                expectedSpan=one,anySpan=any_title,chosenSpans=body,
                                mentionRank=order.index(chosen)+1 if chosen is not None and order is not None else None,
                                otherSlots=x['otherNodeSlots']))
        result['byStage'][stage]=choices
    return result


def counts(rows,stage):
    order=Counter()
    totals=Counter()
    detail=defaultdict(lambda:defaultdict(Counter))
    for x in rows:
        a=x['byStage'][stage]
        order[x['source']]+=1
        totals['rows']+=1
        all_ops=all(q['attempted'] for q in a)
        sequence=[q['other'] for q in a]
        perm=all_ops and len(set(sequence))==len(a) and None not in sequence
        totals['allNodeOpsAtNodeSteps']+=int(all_ops)
        totals['allLabelsOnceIgnoringOrder']+=int(perm)
        totals['allLabelsInTeacherOrder']+=int(perm and sequence==list(range(len(a))))
        totals['allLabelsInFirstMentionOrder']+=int(perm and x['order']==sequence)
        for i,q in enumerate(a):
            keys=['all',str(i+1),str(i+1)+'/'+x['source'],str(i+1)+('/clean' if q['clean'] else '/restored')]
            for key in keys:
                d=detail[key]
                d['outcome'][q['outcome']]+=1
                d['conditionalOnNode'][q['conditional']]+=1
                if not q['attempted']:
                    continue
                d['firstMention'][q['aligned']]+=1
                d['firstStillUnintroduced'][q['available']]+=1
                d['positionInVisitorOrder'][str(q['mentionRank'])]+=1
                d['selectedTeacherSlot'][str(q['other']+1 if q['other'] is not None else None)]+=1
                if q['outcome']!='exact':
                    d['wrongTitleElsewhere'][str(bool(q['otherSlots']))]+=1
                    d['wrongTitleVsExpectedSpan'][q['expectedSpan']]+=1
                    d['wrongTitleVsAnySpan'][q['anySpan']]+=1
                if q['outcome']=='laterAvailable':
                    d['laterAvailableIsFirstMention'][q['aligned']]+=1
                    d['laterAvailableIsFirstUnintroduced'][q['available']]+=1
    return dict(**totals,mentionOrder=dict(order),slots={key:{k:dict(sorted(v.items())) for k,v in group.items()}
                                                       for key,group in detail.items()})


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('stages',nargs='+')
    args=ap.parse_args()
    tag,stages=args.tag,args.stages
    out=folder(tag)/'mentions'/'-'.join(stages)
    proof=dict(method=files([here/f for f in ('sources.py','mentions.mjs','mentions.py','metrics.py','collect.py')]+
                            [here.parent/'consistency114/alignment.mjs',root/'wireVMTools/common/wires.mjs',
                             root/'models/common/encoder.mjs']),receipts={},folds={})
    with Popen(['node',here/'mentions.mjs'],stdin=PIPE,stdout=PIPE) as worker:
        try:
            for split,parts in [('development',['dev']),('train',list(map(str,range(5))))]:
                rows=[]
                for part in parts:
                    evidence,mat=joint(tag,part,stages)
                    proof['receipts'][part]=evidence
                    path,scene,_=development(tag) if part=='dev' else training(int(part))
                    values=Evidence(path)
                    for records in zip(*mat.values(),strict=True):
                        rows.append(current(worker,values,scene[records[0]['row']],dict(zip(stages,records,strict=True))))
                assert len(rows)==len({x['id'] for x in rows})==(225 if split=='development' else 732)
                trace=save(out/(split+'.jsonl.gz'),gzip.compress(b''.join(encode(x)+b'\n' for x in rows),mtime=0))
                stats={s:{k:counts(items,s) for k,items in [('all',rows),('two',[x for x in rows if x['nodes']==2]),
                                                            ('threePlus',[x for x in rows if x['nodes']>=3])]}
                       for s in stages}
                proof['folds'][split]=dict(trace=trace,byStage=stats)
                for stage in stages:
                    d=stats[stage]['all']
                    print(split,stage,d['mentionOrder'],[d['slots'][k]['outcome'] for k in ('1','2','3')],flush=True)
        finally:
            worker.stdin.close()
        assert not worker.wait()
    print(save(out/'report.json',encode(proof)+b'\n'))


if __name__=='__main__':
    main()
