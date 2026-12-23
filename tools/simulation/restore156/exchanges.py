"""Recover the position of a retained row in its authenticated training conversation.

The old 147 join certifies text and SOP, but identical inputs recur on different
boards. A stable subsequence of the original exchange trace identifies the board,
opening and preceding turns. The earliest and latest possible joins must agree.
"""
from inventory import root,runs,lineage,read,digest,np,sha,token,json,gzip,subpath,boundaries

source='trunk59/s1/bound54-exchanges-v1'
manifest='44cd8c5a3c26a4f3cb31b7e8af92de33f3162e51422a3b00a35367a5a43cb2f5'
questions='82706c59ca07197c3e2f296f3daad88e4d24123fad9d8eabc83419bc40388edd'
lexical='wireVM-webmeet/runs/lexical-v1/rehearsal.jsonl'
interleaved='wireVM-webmeet/runs/interleaved-sources/cases.jsonl'
simulation='sop-llm-dataset/datasets/common/simulation/batches/'

def rejoin(ancestor,retained):
    def identity(t,original):
        return (t['labels']if original else t['relabel']['originalLabels'],
                 *[t[k]for k in ('syntax','history','turns','previous','output','body','replySyntax','reply','request')])
    a=[identity(t,True)for t in ancestor]
    b=[identity(t,False)for t in retained]
    def join(order):
        cursor=iter(range(len(a))[::order])
        ids=[]
        for sig in b[::order]:
            found=next((j for j in cursor if a[j]==sig),None)
            assert found is not None
            ids.append(found)
        return ids[::order]
    index=join(1)
    assert index==join(-1) and len(set(index))==len(b)
    return index

def ancestors(ledger):
    registry=lineage/'menu36/inputs.json'
    ordered=lineage/'detour/question-order.json'
    assert digest(registry)==manifest and digest(ordered)==questions
    proof=read(registry)['verifiedSHA256']
    old=runs/'exchanges-v1'
    retained=runs/source
    for k in ('json','jsonl','npz'):
        file=old/('input4.'+k)
        assert digest(file)==proof[str(file.relative_to(root.parent))]
    assert digest(retained/'input4.jsonl')==ledger['packs'][source]['trace']
    for k,v in read(old/'input4.json')['menu'].items():
        if k in ['slots','ops','bins','constants','positions']:assert read(retained/'input4.json')['menu'][k]==v
    with (old/'input4.jsonl').open('rb')as lines:recordings=list(lines)
    ancestor=[json.loads(line)for line in recordings]
    with (retained/'input4.jsonl').open('rb')as lines:kept=list(map(json.loads,lines))
    assert (len(ancestor),len(kept))==(9822,9150)
    index=rejoin(ancestor,kept)
    with np.load(old/'input4.npz',allow_pickle=False)as z:
        data={k:z[k]for k in ['lens','gold','dev']}
        assert not data['dev'].any()
    _,steps=boundaries(data)
    assert len(steps)==len(ancestor)+1
    def rows(key):
        path=subpath(root.parent,key)
        assert digest(path)==ledger['sources'][key]
        with (gzip.open if path.suffix=='.gz' else open)(path,'rb')as f:
            for i,raw in enumerate(f):yield i,sha(raw),json.loads(raw)
    cases=list(rows(interleaved))
    assert len(cases)==229
    ordered=read(ordered)
    assert len(ordered)==2048
    series={}
    def attach(j,t,path,line,history,setup,mode,settings=None):
        assert not j in series
        assert t.get('split','train')=='train'
        a=ancestor[j]
        assert sha(t['syntax'].encode())==a['syntax'],(j,path)
        assert a['condition']=='input4'
        # At step zero the opening is in the visible board only. For later
        # exchanges it has become an assistant-only transcript group.
        opening='ids'in setup or 'bankIndex'in setup
        assert len(history)+int(opening and bool(history))==a['previous'],(j,path)
        assert (a['turns'][:1]==['assistant'])==opening,(j,path)
        targets=data['gold'][steps[j]:steps[j+1],1:].tolist()
        assert targets[-1][1]==0 and all(step[1]for step in targets[:-1])
        current=dict(ordinal=j,trace=sha(recordings[j]),source=path,line=line,targets=targets,
            labels=a['labels'],syntax=t['syntax'],reply=a['output'],body=a['body'],replySyntax=a['replySyntax'],
            sizes=[a['request'],a['reply']],context={k:a[k]for k in ('world','condition','turns','history')},
            mode=mode,settings=settings)
        text=t.get('text',t.get('say'))
        series[j]=dict(begin=setup,history=list(history),turn=current,text=sha(text.encode()))
        history.append(current)
    normal,extra,session=0,1372,0
    for batch in ('consensus-v1','tables-v1-008','tables-v1-016'):
        key=simulation+batch+'/records.jsonl.gz'
        for loc,h,row in rows(key):
            assert row['accepted'] and row['split']=='train'
            consensus=batch=='consensus-v1'
            setup=dict(ids=[row['turns'][0]['open']['axis']]if consensus else row['seed'])
            if not consensus:
                n,h2,task=cases[session]
                session+=1
                assert row['source']==task['source']
                if 'D'in task['codes']:setup['world']=task['commands'][task['codes'].index('D')]['initial_world']
            history=[]
            for i,t in enumerate(row['turns']):
                if not consensus and task['at']==i:
                    for m,q in enumerate(task['commands']):
                        attach(extra,q,[interleaved,n,m,0],h2,history,setup,'parsed')
                        extra+=1
                # Only the stored bank action changes in the original scheduled
                # sessions. Typed steps and question IDs are certified by gold.
                choices=dict(prompt=t['response'])if consensus else None
                attach(normal,t,[key,loc,0,i],h,history,setup,'typed',choices)
                normal+=1
    assert (normal,extra,session)==(1372,1752,229)
    for offset in [1752,5787]:
        cursor=offset
        for loc,h,episode in rows(lexical):
            setup=dict(world=episode[0].get('initial_world'))
            if offset==5787:setup['bankIndex']=ordered[loc]
            history=[]
            for i,t in enumerate(episode):
                assert t['split']=='train'
                if t.get('example')=='context':
                    history.append(dict(unscored=True))
                    continue
                attach(cursor,t,[lexical,loc,i,0],h,history,setup,'parsed')
                cursor+=1
        assert cursor==offset+4035 and loc==2047
    assert len(series)==len(ancestor)
    def recover(r):
        item=series[index[r['i']]]
        turn=item['turn']
        assert item['text']==r['text'] and ancestor[turn['ordinal']]['syntax']==r['syntax']
        assert turn['source'][0]==r['source'][0]
        return item
    return recover
