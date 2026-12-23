"""Prepare a replacement ledger without dropping failed, unknown or unchanged rows."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
import json

from common import (HERE, ROOT, RUNS, LOG, PIN, BASE, check, checksum, compact, digest, read, rows,
                    sha, write_rows, write_json)

MATCHED='47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc'
CONTROL=LOG/'pairs96'
STAGE='long102'


def control():
    base=read(BASE,PIN)
    ref=read(CONTROL/'schedule.json',MATCHED)
    assert ref['stage']=='pairs96' and ref['parent']=='order74'
    assert ref['control']==PIN and ref['reader']==base['reader']
    assert ref['menu']==base['menu']==checksum(LOG/'product38/menu.json')
    assert all(ref['sources'][k]==v for k,v in base['sources'].items())
    assert ref['rows']==223984 and ref['rows']-base['rows']==6943
    assert checksum(ROOT.parent/'nlu-demo/docs/build/nlu/rvss.zip')==ref['reader']['model']
    assert checksum(ROOT.parent/'soplang-nlu/portableLib/dist/soplang-nlu.mjs')==ref['reader']['bundle']
    return ref


def same_turn(step,proof,row):
    assert step['id']==proof['id']==row['id']
    assert proof['phase']=='verified' and proof['scheduled']==step.get('scheduledPrefix',True)
    assert step['say']==row['say'] and proof['priorSyntax']==sha(step['syntax'].encode())
    assert proof['syntax']==sha(row['syntax'].encode()) and row['sourceOrder']
    assert proof['priorReply']==step['reply'] and proof['reply']==row['reply']
    assert proof['replyWires'] and row['reply'] and row['expectedStart']
    assert proof['changedSyntax']==(step['syntax']!=row['syntax'])
    assert proof['changedReply']==(step['reply']!=row['reply'])
    assert step['calls']==proof['calls']==row['calls']
    assert proof['context']==row['context'] and row['context']['condition']=='input4'
    assert proof['exchange']==row['exchange'] and proof['focus']==row['afterFocus']
    assert proof['afterDigest']==row['afterDigest']
    assert proof['targets']==row['targets'] and proof['receipts']==row['receipts']
    assert len(row['receipts'])==len(row['calls'])==len(row['targets'])-1
    assert row['targets'][-1][1]==0 and all(t[1]>0 for t in row['targets'][:-1])
    for i,(receipt,call) in enumerate(zip(row['receipts'],row['calls'],strict=True)):
        assert receipt['type']==call['type'] and receipt['position']==i+1
        assert 'issue' not in receipt and 'resolution' not in receipt


def audit(source,record,summary,paths):
    meta=source['previous']
    assert meta==record['previous'] and source['split']=='train'
    assert digest(source['calls'])==meta['labels']
    report={k:record[k] for k in ('id','writer','parent','previous','accepted')}
    assert all(source[k]==record[k] for k in ('id','writer','parent'))
    report['turns']=len(source['history'])
    group=meta['group']
    opening=group=='stories' and not source['history']
    buckets=['all',group]+(['openings'] if opening else [])
    for k in buckets:
        summary[k]['attempts']+=1
        summary[k]['accepted' if record['accepted'] else 'preserved']+=1
    if not record['accepted']:
        assert 'row' not in record and 'failure' in record
        failure=record['failure']
        report['failure']=failure
        report['failureBeforeCurrent']=failure['index']<len(source['history'])
        for k in buckets:
            summary[k]['earlierFailure' if report['failureBeforeCurrent'] else 'currentFailure']+=1
            summary[k]['cause.'+failure['phase']]+=1
        return report
    row=record['row']
    assert all(source[k]==row[k] for k in ('id','writer','parent','split'))
    for k in ('opening','openingAxis','initialQuestion','composeKnowledge'):
        assert row.get(k)==source.get(k)
    assert row['split']=='train' and row['scene'].get('layout')
    assert len(row['history'])==len(source['history'])
    trail=[*row['history'],row]
    for i,(step,proof,next_turn) in enumerate(zip([*source['history'],source],record['steps'],trail,strict=True)):
        same_turn(step,proof,next_turn)
        if i:
            prior=trail[i-1]
            assert prior['after']==next_turn['scene']
            assert prior['afterDigest']==digest(next_turn['scene'])
            assert prior['afterFocus']==next_turn['focus']
        if group=='stories':
            key=row['parent'],next_turn['id']
            identity=digest([next_turn[p] for p in ('calls','say','syntax','sourceOrder','expectedStart',
                                                     'targets','receipts','exchange','afterDigest','afterFocus')])
            assert paths.setdefault(key,identity)==identity,('Different prefix result',key)
    report.update(before=digest(row['scene']),after=row['afterDigest'],focus=row['afterFocus'],
                  context=row['context'],targetHash=digest(row['targets']),replyHash=digest(row['reply']),
                  syntaxChanged=record['steps'][-1]['changedSyntax'],replyChanged=record['steps'][-1]['changedReply'],
                  historyChanges=sum(v['changedReply'] for v in record['steps'][:-1]),
                  priorUnscheduled=sum(not v['scheduled'] for v in record['steps'][:-1]),
                  geometry=record['steps'][-1]['after']['comparison'])
    for k in buckets:
        summary[k]['syntaxChanged']+=report['syntaxChanged']
        summary[k]['replyChanged']+=report['replyChanged']
        summary[k]['withChangedHistory']+=bool(report['historyChanges'])
        summary[k]['olderContextOnly']+=bool(report['priorUnscheduled'])
        summary[k][report['geometry']]+=1
    return report


def collect(work,replay,out):
    assert work.is_relative_to(RUNS/STAGE) and out.is_relative_to(work) and replay.is_relative_to(work)
    matched=control()
    pin=read(work/'distribution.json')
    assert pin['schedule']==PIN and pin['reader']==matched['reader']
    assert pin['policyInference'] is False
    ledger={}
    heads={}
    paths={}
    summaries=defaultdict(Counter)
    successful=defaultdict(dict)
    full=read(work/'sources.json',pin['raw']['sources.json'])
    for p,d in full.items():
        check(ROOT.parent/p,d)
    for i in range(pin['lanes']):
        name=f'input-{i}.jsonl.gz'
        head=replay/f'part-{i}.json'
        header=read(head)
        heads[head.name]=checksum(head)
        assert header['lane']==i and header['rows']==pin['groups']['all']['lanes'][str(i)]
        assert not header['policyInference'] and header['forced']
        assert header['flags']==dict(sourceOrder=True,nominalSpans=True,discussionFocus=True,partialResults=True)
        assert header['index']==checksum(work/'distribution.json') and header['input']==pin['raw'][name]
        assert header['reader']==pin['reader']
        for file,token in header['tools'].items():
            check(ROOT/file,token)
        raw=replay/f'part-{i}.jsonl.gz'
        heads[raw.name]=checksum(raw)
        assert heads[raw.name]==header['compressed']
        assert sha(gzip.decompress(raw.read_bytes()))==header['raw']
        n=0
        for line,(job,record) in enumerate(zip(rows(work/name,header['input']),rows(raw),strict=True)):
            report=audit(job,record,summaries,paths)
            original=report['previous']
            source,index=original['source'],original['index']
            assert 0<=index<matched['sources'][source]['rows']
            assert (source,index) not in ledger
            report.update(lane=i,line=line)
            ledger[source,index]=report
            if record['accepted']:
                successful[source][index]=record['row']
            n+=1
        assert n==header['rows']
    assert len(ledger)==sum(pin['groups']['all']['lanes'].values())
    assert summaries['openings']['attempts']==771 and summaries['stories']['attempts']==2445
    records=[]
    statuses=defaultdict(Counter)
    flat=read(work/'flat.json')
    recovered={(v['source'],v['index']):v for v in rows(work/'flat.jsonl.gz',flat['archive'])}
    assert len(recovered)==flat['summary']['all']['rows']
    seen=Counter()
    for item in rows(work/'inventory.jsonl.gz',pin['raw']['inventory.jsonl.gz']):
        k,index=item['source'],item['index']
        entry=ledger.get((k,index))
        if 'lane' in item:
            assert entry and item['id']==entry['id'] and item['lane']==entry['lane']
            assert item['weight']==entry['previous']['weight'] and item['labels']==entry['previous']['labels']
            status='verified' if entry['accepted'] else 'keepOnError'
        else:
            assert not entry
            status='keepDeferred' if item.get('deferred') else 'keepEqual'
            entry={k:item[k] for k in ('id','parent','writer')}
            if 'deferred' in item:
                entry['deferred']=item['deferred']
        projection=item['status']
        if (k,index) in recovered:
            extra=recovered.pop((k,index))
            assert projection=='unknown' and extra['packed']==item['packed'] and extra['labels']==item['labels']
            entry['firstProjection']=projection
            projection=extra['status']
        entry.update(source=k,index=index,status=status,projection=projection,operations=item['operations'])
        for category in ['all',*item['operations']]:
            statuses[category][status]+=1
            seen[category+'.'+projection]+=1
        records.append(entry)
    assert not recovered and len(records)==pin['groups']['all']['rows']
    out.mkdir(parents=True,exist_ok=True)
    known=write_rows(out/'ledger.jsonl.gz',records)
    specs={}
    for number,key in enumerate(matched['sources']):
        if key not in successful:
            continue
        accepted=successful[key]
        mapping=sorted(accepted)
        stem=f'patch-{number:03}'
        path=out/stem/'scene.jsonl'
        token=write_rows(path,(accepted[index] for index in mapping))
        specs[key]=dict(stem=stem,number=number,rows=len(mapping),indices=mapping,accepted=token,
                        control=matched['sources'][key]['trace'])
    assert sum(v['rows'] for v in specs.values())==summaries['all']['accepted']
    manifest=dict(control=MATCHED,stage=STAGE,split='train',policyInference=False,
                  index=checksum(work/'distribution.json'),script=checksum(HERE/'collect.py'),
                  reader=matched['reader'],menu=matched['menu'],ledger=known,summary=summaries,
                  statuses=statuses,projection=seen,flat=checksum(work/'flat.json'),shards=specs,
                  replay=replay.relative_to(work).as_posix(),evidence=heads)
    write_json(out/'collection.json',manifest)
    print('Story openings',summaries['openings'],'Story turns',summaries['stories'],flush=True)
    print('All',summaries['all'],'shards',len(specs),'ledger',known,flush=True)


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('work')
    cli.add_argument('--replay',default='replay')
    cli.add_argument('--output',default='collected')
    a=cli.parse_args()
    work=(ROOT/a.work).resolve()
    collect(work,(work/a.replay).resolve(),(work/a.output).resolve())
