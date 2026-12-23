"""Read-only follow-up for legacy drawing exchanges. Produces no training rows or patches."""
from argparse import ArgumentParser
from collections import Counter
import json
import subprocess

from common import HERE, ROOT, RUNS, LOG, BASE, PIN, REGISTER, read, rows, sha, check, compact, write_json, write_rows

KEY='trunk59/s1/bound54-exchanges-v1'


def align(original,retained):
    # Match repeated requests by both extremes of the monotone association.
    # Ambiguity would make the archived starting state unusable.
    def signature(r):
        return r['syntax'],r['turns'],r.get('relabel',{}).get('originalLabels',r['labels'])
    def bounds(seq,targets):
        source=iter(seq)
        for r in targets:
            index,match=next((i,x) for i,x in source if signature(x)==signature(r))
            yield index
    ordinal=list(enumerate(original))
    left=list(bounds(ordinal,retained))
    right=list(reversed(list(bounds(reversed(ordinal),reversed(retained)))))
    assert left==right
    return left


def payload(folder):
    schedule=read(BASE,PIN)
    registry=read(folder/'flat.json')
    pending=list(rows(folder/'flat.jsonl.gz',registry['archive']))
    sources=list(rows(RUNS/'lexical-v1/rehearsal.jsonl',read(LOG.parent/'lexical-v1/rehearsal.json')['sha256']))
    questions=read(LOG/'detour/question-order.json')
    assert len(sources)==len(questions)==2048
    old=list(rows(RUNS/'exchanges-v1/input4.jsonl',read(RUNS/'exchanges-v1/input4.json')['trace']))
    current=list(rows(RUNS/KEY/'input4.jsonl',schedule['sources'][KEY]['trace']))
    left=align(old,current)
    selected=dict(zip(left,current,strict=True))
    assert len(old)==9822 and len(current)==9150 and len(selected)==len(current)
    width=sum(t.get('example')!='context' for group in sources for t in group)
    n=start=len(old)-2*width
    assert width==4035 and start==1752
    coordinates={}
    previous={}
    for with_prompt in (False,True):
        for i,group in enumerate(sources):
            for turn,r in enumerate(group):
                assert r['split']=='train'
                if r.get('example')=='context':
                    continue
                assert old[n]['syntax']==sha(r['syntax'].encode())
                assert old[n]['turns']==(['assistant'] if with_prompt else [])+['user','assistant']*turn
                coordinates[n]=(with_prompt,i,turn)
                previous[with_prompt,i,turn]=n
                n+=1
    assert n==len(old)
    nested=[]
    sessions=[]
    for r in pending:
        index=r['index']
        position=left[index]
        assert r['source']==KEY and old[position]['labels']==r['prior']
        assert current[index]['labels']==r['labels'] and r['status']=='changed'
        ref=dict(index=index,original=position,operations=r['operations'],labels=r['labels'],roles=r['roles'])
        if position<start:
            nested.append(dict(**ref,status='requiresNestedVisitorHistory',coordinates=r['coords']))
            continue
        with_prompt,i,turn=coordinates[position]
        assert ['lexical-v1/rehearsal.jsonl',i,turn] in r['coords']
        steps=[]
        for j,step in enumerate(sources[i][:turn+1]):
            archived=selected.get(previous.get((with_prompt,i,j)))
            steps.append(dict(source=step,scheduled=bool(archived),calls=archived['relabel'].get('plan') if archived else None,
                     before=archived['relabel']['originalLabels'] if archived else None,
                     labels=archived['labels'] if archived else None,priorReply=archived['output'] if archived else None))
        sessions.append(dict(**ref,session=i,turn=turn,withPrompt=with_prompt,
                             question=questions[i] if with_prompt else None,steps=steps))
    assert len(sessions)==558 and len(nested)==17
    assert Counter(r['withPrompt'] for r in sessions)=={False:279,True:279}
    return sessions,nested,schedule['reader']


def audit(work,tag):
    assert work.is_relative_to(RUNS/'long102') and tag.isalnum()
    sessions,nested,reader=payload(work)
    for path in [HERE/'common.py',HERE/'detour.mjs',HERE/'detour.py',HERE.parent/'contrasts74/reader.mjs',
                 HERE.parent/'connections86/context.mjs',HERE.parent/'live55/world.mjs',
                 ROOT/'models/common/training/translate.mjs',ROOT/'wireVMTools/common/inference.mjs',
                 ROOT/'wireVMTools/common/state.mjs',ROOT/'models/common/exchanges.mjs']:
        check(path)
    request=''.join(compact(case)+'\n' for case in sessions).encode()
    process=subprocess.run(['node',str(HERE/'detour.mjs')],input=request,stdout=subprocess.PIPE,check=True)
    items=list(map(json.loads,process.stdout.splitlines()))
    assert len(items)==len(sessions)
    stats=Counter()
    status=Counter()
    for case,item in zip(sessions,items,strict=True):
        assert item['reader']==reader and all(item[k]==case[k] for k in ('index','labels','session','turn','withPrompt'))
        status[item['status']]+=1
        suffix='pending' if item['withPrompt'] else 'noPrompt'
        stats[suffix+'.'+item['status']]+=1
        if item['status']=='verified':
            assert len(item['proof'])==item['turn']+1 and item['unchangedProfile']
            assert item['proof'][-1]['labels']==case['labels']
            stats['changedReply']+=bool(item['proof'][-1]['changedReply'])
    assert len({item['index'] for item in items+nested})==575
    out=work/tag
    archive=write_rows(out/'detour.jsonl.gz',sorted(items+nested,key=lambda r:r['index']))
    result=dict(schedule=PIN,source=KEY,eligible=len(sessions),separateNested=len(nested),counts=status,stats=stats,
                request=sha(request),archive=archive,reader=reader,sources=REGISTER,policyInference=False,trainingRows=0)
    write_json(out/'detour.json',result)
    print('Legacy controls',status,stats,'nested',len(nested),flush=True)


if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('work')
    p.add_argument('--tag',default='detour')
    args=p.parse_args()
    audit((ROOT/args.work).resolve(),args.tag)
