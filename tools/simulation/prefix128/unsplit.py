"""Join finished development-only runs after the prefix probe, without invoking a policy."""
from argparse import ArgumentParser
from collections import Counter
from contextlib import ExitStack
import gzip
from hashlib import sha256
import json
import tarfile

from sources import (collection,development,digest,encode,epochs,files,folder,here,node,read,root,save,token)
from collect import joint

base=root.parent/'nlu-demo/benchmarks/webmeet/results/context/networks115'
cache='1a1f0db4ffeffb0834e7337e232d79db5eafc869a2aab55850e33cae68f47c0b'
sources={
    'paths100':dict(actual='9bb6e6dba6673e5195b1b6b4da03b5fde8144b62f069e884bfd18e95d356a4d1',
                    scores='84a09c53fcb6e2d383b29ec433d7ccb66181e479ab2dae2491c43c96a11fc873'),
    'pairs96':dict(actual='57673896bb83fb2eb494e9f75aa99a0a3ceb907506a84df39fff0bdb814af714',
                   scores='d9f3b18440685a2e899772e20ff499030a2d911c2bd2034080ed42d2952a10ce')}
stages=tuple(sources)


def open_archive(stack,path,h):
    assert digest(path)==h
    return stack.enter_context(tarfile.open(path,'r:gz'))


def packet(archive,i,kind,stem):
    prefix=f'{stem}/part-{i}.{kind}'
    raw=archive.extractfile(prefix+'.json').read()
    m=json.loads(raw)
    assert m['index']==i and m['kind']==kind and m['split']=='development' and m['study']=='networks115'
    content=archive.extractfile(prefix+'.jsonl.gz').read()
    assert sha256(content).hexdigest()==m['compressed']
    body=gzip.decompress(content)
    assert sha256(body).hexdigest()==m['raw']
    rows={r['id']:r for r in map(json.loads,body.splitlines())}
    assert len(rows)==m['n']
    return sha256(raw).hexdigest(),m,rows


def recorded(stack):
    inputs=open_archive(stack,base/'cache.tar.gz',cache)
    files={s:{k:open_archive(stack,base/(s+'-joint93')/(k+'.tar.gz'),h)
              for k,h in table.items()} for s,table in sources.items()}
    for i in range(100):
        receipt,m,opened=packet(inputs,i,'input','cache')
        grade,targets,labels=packet(inputs,i,'grade','cache')
        assert m['collection']==collection and m['grade']==targets['raw']
        observed={}
        for s,table in files.items():
            proof,a,actual=packet(table['actual'],i,'actual',s+'-joint93')
            _,score,details=packet(table['scores'],i,'score','report-'+s+'-joint93')
            p=a['policy']
            assert p['actualPredictions'] and not p['teacherForcing'] and p['mode']=='wireVSS'
            assert p['weights']==epochs[s] and p['stage']==s and p['variant']=='joint93'
            assert p['circuits'] and p['condition']=='input4' and p['projection']=={'base':'boundary','lookup':True}
            assert a['input']==score['input']==receipt and score['label']==grade and score['run']==proof
            assert set(actual)==set(details)==set(labels)==set(opened)
            observed[s]=(actual,details)
        for code,label in labels.items():
            if label['kind']!='blank':
                continue
            results={}
            for s,(actual,details) in observed.items():
                d=details[code]
                assert d['family']==label['family'] and d['program']==label['program'] and d['kind']=='blank'
                results[s]=(actual[code]['whole'],d['current'])
            yield code,opened[code],label,results


def first_difference(actual,teacher):
    """No assertion about an operation that was not recorded by the browser executor."""
    if len(actual.get('steps',[]))!=1:
        return None,'unobserved'
    calls=actual['steps'][0].get('calls',[])
    for i,(a,b) in enumerate(zip(calls,teacher)):
        if a!=b:
            return i,'wrongOperation' if a['type']!=b['type'] else 'wrongArgument'
    if len(calls)>len(teacher):
        return len(teacher),'missedStop'
    if not actual.get('clean'):
        return None,'incomplete'
    if len(calls)<len(teacher):
        return len(calls),'earlyStop'
    return len(calls)+1,'none'


def compare(report,actual,score,scene,order):
    parts=actual.get('regions',[])
    same=parts==[[order]]
    reason='unsplit' if same else 'split' if len(parts)>1 else 'unknown'
    out=dict(region=reason,parts=len(parts),steps=len(actual.get('steps',[])),invoked=bool(actual.get('invoked')),
             status=score['status'],teacherExact=report['exact'],hit=bool(score.get('hit')),
             board=bool(score.get('exactBoard')),allNodes=bool(score.get('allNodes')),allEdges=bool(score.get('allArrows')))
    if not same:
        return out
    labels=score.get('detail',{}).get('node',[])
    if labels:
        assert len(labels)==report['nodes']
    if report['nodes']>=3:
        target=next(s for s in report['steps'] if s.get('ordinal')==3 and s['operation']==node)
        out.update(thirdRestoredCorrect=not target['error'],thirdReached=target['clean'],
                   thirdCorrectThrough=target['clean'] and not target['error'],
                   thirdOnBoard=bool(labels[2]) if labels else None)
    first,kind=first_difference(actual,scene['calls'])
    out.update(first=first,firstError=kind,prefix=report['prefix'],prefixError=report['firstError'])
    if first is not None:
        out['sameFirstIndex']=first==report['prefix']
    if len(actual.get('steps',[]))==1 and actual['steps'][0].get('calls'):
        x=actual['steps'][0]['calls'][0]
        s=report['steps'][0]
        out['sameInitialOp']=x['type']==s['selected']
        if x['type']==s['selected']==node:
            out['sameInitialTitleCorrectness']=(x['args']['name']==scene['calls'][0]['args']['name'])==(s['title']=='address')
    return out


def summary(rows):
    chosen=[r for r in rows if all(x['region']=='unsplit' for x in r['byStage'].values())]
    result=dict(rows=len(rows),common=len(chosen),commonThreePlus=sum(x['nodes']>=3 for x in chosen),byStage={})
    for s in stages:
        data=[r['byStage'][s] for r in chosen]
        counts={k:dict(Counter(str(row[k]) for row in data if k in row)) for k in
                ('invoked','board','hit','allNodes','allEdges','teacherExact','sameFirstIndex',
                 'sameInitialOp','sameInitialTitleCorrectness','firstError','prefixError','thirdReached',
                 'thirdCorrectThrough','thirdRestoredCorrect','thirdOnBoard')}
        counts['region']=dict(Counter(r['byStage'][s]['region'] for r in rows))
        for before,after in [('teacherExact','board'),('thirdCorrectThrough','thirdOnBoard'),
                             ('thirdRestoredCorrect','thirdOnBoard')]:
            counts[before+'Vs'+after]=dict(Counter(str(row[before])+'/'+str(row[after])
                                                  for row in data if before in row and after in row))
        result['byStage'][s]=counts
    return result


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    tag=ap.parse_args().tag
    proof,joined=joint(tag,'dev',stages)
    byID={s:{x['id']:x for x in values} for s,values in joined.items()}
    _,source,devProof=development(tag)
    scenes={x['situation']:x for x in source.values()}
    assert set(byID[stages[0]])==set(scenes)
    with ExitStack() as stack:
        evidence=[]
        excluded=[]
        for code,given,label,actual in recorded(stack):
            if code not in scenes:
                assert not label['teacher']['whole']
                excluded.append(code)
                continue
            scene=scenes[code]
            assert given['scene']==scene['scene'] and given['focus']==scene['focus']
            assert given['whole']=={k:scene[k] for k in ('syntax','sourceOrder')}
            assert label['teacher']['whole'] and label['program']==scene['program'] and label['family']==scene['parent']
            assert [c for c in scene['calls'] if c['type']==node]==[c for c in label['expectedCalls'] if c['type']==node]
            results={s:compare(byID[s][code],*actual[s],scene,scene['sourceOrder']) for s in stages}
            evidence.append(dict(id=code,nodes=len(label['nodes']),byStage=results))
    assert len(evidence)==len(scenes) and len(excluded)+len(evidence)==devProof['assigned']
    out=folder(tag)/'unsplit'
    trace=save(out/'development.jsonl.gz',gzip.compress(b''.join(encode(x)+b'\n' for x in evidence),mtime=0))
    meta=dict(code=files([here/x for x in ('unsplit.py','collect.py','metrics.py','sources.py')]),cohort=devProof,
              cache=cache,archives=sources,probes=proof,trace=trace,unverified=excluded,summary=summary(evidence))
    print(meta['summary'],flush=True)
    print(save(out/'report.json',encode(meta)+b'\n'))


if __name__=='__main__':
    main()
