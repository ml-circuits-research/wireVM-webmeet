"""Validate rectangle108 writer receipts, typed traces, world effects and held families."""
from collections import Counter, defaultdict
from pathlib import Path
import gzip
import json
import subprocess
import sys

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from clauses99 import collect as common
from clauses99.collect import (blend, checked, control, control_hash, digest, document, encoded,
                               fold, line, logs, read, root, runs, sha, verify_files)

stage = 'rectangle108'
campaigns = [k+stage for k in ('opus','sonnet','haiku')]
work, out = runs / stage, logs / stage
source = blend.data / stage
assigned = blend.data / 'backward31/subscription'
shards = tuple(f'{stage}-{i}' for i in range(5))
collection = out / 'collection.json'
plan_manifest = '5399510a3250def02146eca88b7e55437369f99038f019d59d4f600fd4b381f9'
writer_manifest = '0f86948d747429b5de2a2f6f53910b3716ff8d351254c9f5842444ca7fea2aca'


def receipts(parts):
    script = """
import {registry} from './tools/simulation/rectangle108/submitted.mjs'
const {receipt}=registry()
for(const id of process.argv.slice(1))console.log(JSON.stringify(receipt(Number(id))))
"""
    raw = subprocess.check_output(['node','--input-type=module','-e',script,*map(str,parts)], cwd=root)
    packets = list(map(json.loads,raw.splitlines()))
    for part, packet in zip(parts,packets,strict=True):
        assert packet and packet['part']==part and packet['campaign']==campaigns[part%3]
        path = assigned / packet['campaign']
        assert packet['writerPart']==part//3
        assert packet['file']==digest(path / f'part-{part//3}.jsonl')
        assert packet['claim']==digest(path / f'sent-{part//3}.json')
    return packets


def metadata():
    assert digest(control)==control_hash and digest(source/'manifest.json')==plan_manifest
    assert digest(source/'writers.json')==writer_manifest
    m, w = read(source/'manifest.json'), read(source/'writers.json')
    assert m['forced'] and not m['policyInference'] and m['stage']==stage and not m['preview']
    assert w['manifest']==plan_manifest and w['script']==digest(here/'assign.mjs')
    verify_files(source,m['files'])
    for name, checksum in w['files'].items():
        assert digest((assigned if '/' in name else source)/name)==checksum
    roster = read(source/'roster.json')
    eligible, prior = common.themes(roster)
    raw = gzip.decompress((source/'plans.jsonl.gz').read_bytes())
    assert sha(raw)==w['plans']==read(source/'allocation.json')['sha256']
    plans = list(map(json.loads,raw.splitlines()))
    assignments = list(blend.lines(source/'assignments.jsonl'))
    assert len(assignments)==len(plans)==12000 and encoded(assignments)==w['index']
    for i,(p,a) in enumerate(zip(plans,assignments,strict=True)):
        parent = p['family']
        assert a==dict(id=p['id'],key=p['key'],family=parent,campaign=campaigns[i//100%3],part=i//300)
        assert p['id']==f'{stage}-{i:05d}' and p['fold']==fold(parent)==roster['folds'][parent]
        assert p['split']=='train' and p['context']['topic']==eligible[parent]['setting']
        assert p['key']==p['program']==encoded([p['scene'],p['focus'],[p['trail'][0]['calls']]])
    for key in ('id','program','semantic'):
        assert len({p[key] for p in plans})==len(plans)
    return assignments, plans, prior


def check_row(p,r,say):
    assert r.get('say')==say
    assert all(p[k]==r[k] for k in ('id','orderCell','kind','fold','operation','program'))
    assert r['parent']==p['family']
    t = r['whole']
    marks = r['verified']
    assert marks['mentions']==r.get('mentions',{}).get('complete',False)
    assert marks['delivered']==r.get('mentions',{}).get('delivered',False)
    if not marks['whole']:
        assert r['error']==t['error'] and r['phase']
        return
    assert t['verified'] and not r.get('error') and not r['prompt']['spans']['absent']
    assert ' '.join(common.segments(say))==r['prompt']['text']==r['reading']['say']
    assert '|||' not in r['reading']['say']
    step=p['trail'][0]
    if p['kind']=='edit':
        common.verify_turn(p,step,t,r['reading'],None,0)
        return
    assert p['kind']=='remark'
    row=t['result']
    assert row['scene']==p['scene'] and row['focus']==step['focus']==p['focus']
    assert row['afterDigest']==step['effect']==step['proof']['transactionBefore']
    assert row['calls']==t['calls']==step['calls']==[
        dict(type='tool.dialog-reply',args=dict(choice='speech.ack',source='user'))]
    assert row['replySyntax'] and row['reply'] and row['expectedStart']==t['expectedStart']
    assert len(t['targets'])==2 and t['targets'][-1][1]==0 and t['targets'][0][1]>0
    assert len(t['receipts'])==1 and not t['receipts'][0].get('issue')
    assert all(row[k]==r['reading'][k] for k in ('say','sourceOrder','syntax'))


def rows(plans,packets,archive,reader,headers,tools,probe):
    for packet in packets:
        i=packet['part']
        path=archive/f'part-{i}.json'
        h=read(path)
        assert all(h[k]==v for k,v in packet.items() if k!='items')
        assert h['records']==100 and h['reader']==reader
        assert h['forced'] and not h['policyInference'] and h['probe']==probe
        assert h['menu']==read(runs/'mass38/contrasts96-0/input4.json')['menu']['dataset']
        if not tools:
            tools.update(h['tools'])
            verify_files(root,tools)
        assert tools==h['tools']
        data=archive/f'part-{i}.jsonl.gz'
        assert digest(data)==h['compressed']
        raw=gzip.decompress(data.read_bytes())
        assert sha(raw)==h['raw']
        counts=Counter()
        for j,(r,say) in enumerate(zip(map(json.loads,raw.splitlines()),common.messages([packet]),strict=True)):
            p=plans[100*i+j]
            check_row(p,r,say)
            v=r['verified']
            totals=dict(attempts=1,read=bool(r.get('reading')),**v,both=v['whole'] and v['mentions'],
                        adherent=v['whole'] and v['delivered'])
            counts.update(totals)
            yield p,r,i,j,packet['writer'],h['sourceHash'],totals
        assert dict(counts)==h['counts']
        headers.append(dict(part=i,header=digest(path),compressed=h['compressed'],raw=h['raw'],
                            file=h['file'],claim=h['claim'],writer=h['writer'],request=h['request'],
                            sourceHash=h['sourceHash'],counts=h['counts']))


def shard(parent):
    return shards[int(sha(parent.encode())[:8],16)//5%len(shards)]


def collect(check=False,probe=None,location=None,folder=None):
    base=read(control)
    entries,plans,prior=metadata()
    assert set(base['excludedParents'])<=prior
    parts=list(range(120)) if probe is None else [probe]
    packets=receipts(parts)
    subset=[entries[t*100+j] for t in parts for j in range(100)]
    lock=common.overlap(subset,packets,prior)
    blocked=set(lock['excludeParents'])
    families={a['family'] for a in subset}
    lock['priorExposure']=Counter()
    if probe is None:
        for key in base['sources']:
            for t in blend.lines(runs/key/'input4.jsonl'):
                if t.get('parent') in families:
                    lock['priorExposure'][t['parent']]+=1
    headers,tools=[],{}
    archive=folder or source/'replay'
    scenes={s:[] for s in (shards if probe is None else ['whole'])}
    totals,groups,labels=defaultdict(Counter),defaultdict(Counter),defaultdict(Counter)
    errors,ledger=Counter(),[]
    for p,r,packet,index,writer,receipt,stats in rows(plans,packets,archive,base['reader'],headers,tools,archive!=source/'replay'):
        parent,kind=p['family'],r['kind']
        role='quarantine' if parent in blocked else p['fold']
        cell=p['orderCell']
        references='/'.join(m['mode'] for m in p['goal']['references'])
        context=f"{role}/{kind}/{p['operation']}/{cell}"
        for group in (totals[role],totals['all'],groups[role+'/'+writer],groups[context],
                      groups[context+'/'+references],groups[f'{role}/{kind}/{cell}']):
            group.update(stats)
        valid=r['verified']['whole']
        if not valid:
            errors[r['phase']+'/'+r['error']]+=1
        rec=dict(id=p['id'],parent=parent,operation=p['operation'],kind=kind,orderCell=cell,fold=p['fold'],
                 role=role,quarantine=role=='quarantine',packet=packet,index=index,writer=writer,receipt=receipt,
                 program=p['key'],verified=r['verified'],error=r.get('error'),phase=r.get('phase'),
                 observed=r.get('mentions',{}).get('order'),references=references,goals=1)
        if valid:
            t=r['whole']
            if role!='quarantine':
                labels[role][sha(blend.normalized(r['reading']['say']).encode())]+=1
            if role=='train':
                row=dict(t['result'],id=p['id']+'-whole-0',situation=p['id'],parent=parent,split='train',
                         kind='whole',writer=writer,packet=packet,packetIndex=index,turn=0,isFinal=True,
                         program=p['key'],receipt=receipt,history=[],context=t['context'],targets=t['targets'],goals=1)
                scenes[shard(parent) if probe is None else 'whole'].append(row)
        ledger.append(rec)
    assert len(ledger)==100*len(parts) and len(headers)==len(parts)
    assert totals['all']['whole']+sum(errors.values())==len(ledger)
    assert sum(map(len,scenes.values()))==totals['train']['whole']
    shared=labels['train'].keys() & labels['development'].keys()
    lock['internalOverlap']=dict(distinct=len(shared),train=sum(labels['train'][s] for s in shared),
                                 development=sum(labels['development'][s] for s in shared))
    dest=location or work
    output={}
    for k,records in scenes.items():
        path=runs/k/'scene.jsonl' if probe is None else dest/'whole.jsonl'
        ops=Counter(c['type'] for row in records for c in row['calls'])
        ops['STOP']=len(records)
        output[k]=dict(accepted=checked(path,b''.join(map(line,records)),check),rows=len(records),
                       families=len({q['parent'] for q in records}),lane='whole',
                       operations=ops,decisions=ops.total())
    overlap=checked(dest/'overlap.json',document(lock),check)
    history=checked(dest/'ledger.jsonl.gz',gzip.compress(b''.join(map(line,ledger)),mtime=0),check)
    selection=dict(stage=stage,probe=probe,control=control_hash,reader=base['reader'],menu=base['menu'],
                   attempts=len(ledger),plans=plan_manifest,writers=writer_manifest,tools=tools,packets=headers,
                   shards=output,source=digest(here/'collect.py'),forced=True,policyInference=False,overlap=overlap,
                   ledger=history,counts=totals,byType=groups,errors=errors,publicHits=len(lock['hits']),
                   internalOverlap=lock['internalOverlap'],excludedParents=sorted(prior|blocked),
                   developmentParents=sorted(k for k in families if fold(k)=='development'),
                   inheritedTrainingRows=sum(lock['priorExposure'].values()))
    token=checked(collection if probe is None else dest/'collection.json',document(selection),check)
    print('Verified',selection['attempts'],'train',totals['train'],'all',totals['all'],token,flush=True)
    return selection


if __name__=='__main__':
    collect()
