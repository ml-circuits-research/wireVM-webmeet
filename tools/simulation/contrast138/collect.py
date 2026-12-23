"""Trace every contrast138 assignment. Only a verified selected trail can be packed."""
import argparse
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

here=Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0,str(here.parent))
from clauses99 import collect as common
from clauses99.collect import (blend, checked, digest, document, encoded, fold, line,
                               logs, read, root, runs, sha, verify_files)
from clauses99.pack import menu_from_control
from quantity100.patch import boundaries
from rectangle108.collect import check_row
from rounds131 import replay_exposure as exposure
from rounds131.pack import verify_input

stage='contrast138'
control=logs/'repair112/schedule.json'
control_hash='217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08'
blank_archive='284cf5cc4dc316b06afb4ce2c4eb56f543aa22c818b8e7ad04bf6f2d941a5298'
campaigns=[k+stage for k in ('opus','sonnet','haiku')]
work,out=runs/stage,logs/stage
source=blend.data/stage
assigned=blend.data/'backward31/subscription'
shards=tuple(f'{stage}-{i}' for i in range(5))
collection=out/'collection.json'
packets=60
kinds=('edit','remark')
categories=('reported','opinion','hypothetical','negative')


def shard(parent):
    return shards[int(sha(parent.encode())[:8],16)//5%len(shards)]


def base():
    assert digest(control)==control_hash
    data=read(control)
    assert data['stage']=='repair112' and data['menu']==digest(logs/'product38/menu.json')
    assert sum(e['rows'] for e in data['sources'].values())==data['rows']==233128
    return data


def physical(key,spec,menu,create=False):
    """Read a verified old index if available, otherwise use a separate cache."""
    stem=sha(key.encode())
    if (exposure.area/(stem+'.json')).exists():
        token,body=exposure.index(key,spec,menu)
        return dict(stage='rounds131',header=token,identity=sha(body)),body
    path=runs/key
    prefix=work/'inputs'/stem
    header=prefix.with_suffix('.json')
    values=prefix.with_suffix('.sha256')
    h=read(path/'input4.json')
    assert h['input']=='input4' and h['menu']==menu and h['rows']==spec['rows']
    assert digest(path/'input4.jsonl')==spec['trace']==h['trace']
    stamp=dict(key=key,trace=h['trace'],rows=h['rows'],packed=digest(path/'input4.npz'),
               metadata=digest(path/'input4.json'),implementation=digest(Path(exposure.__file__)))
    for name in ('packed','metadata'):
        if name in spec:
            assert spec[name]==stamp[name]
    if create and not header.exists():
        body=b''.join(bytes.fromhex(item['sha256']) for item in exposure.fingerprints(path))
        assert len(body)==32*spec['rows']
        token=checked(values,body)
        checked(header,document(dict(stamp,identity=token)))
    body=values.read_bytes()
    assert len(body)==32*spec['rows'] and read(header)==dict(stamp,identity=sha(body))
    return dict(stage=stage,header=digest(header),identity=sha(body)),body


def index_inputs(first,stride):
    assert 0<=first<stride
    menu=menu_from_control()
    counts=Counter()
    for key,entry in list(base()['sources'].items())[first::stride]:
        stamp,body=physical(key,entry,menu,True)
        counts[stamp['stage']]+=1
        print(key,len(body)//32,stamp['header'],flush=True)
    print('Input indices',dict(counts))


def previous_words(keys):
    """Exact raw visitor hashes, not a guessed reconstruction from syntax."""
    origin=logs/'blank126/b'
    assert digest(origin/'manifest.json')==blank_archive
    meta=read(origin/'manifest.json')
    index={}
    for i in range(4):
        name=f'words/{i}.json'
        assert digest(origin/name)==meta['files'][name]
        for k,entry in read(origin/name)['packs'].items():
            if k in keys:
                assert k not in index and entry['rows']==keys[k]['rows']
                assert meta['retained']['words/'+entry['file']]==entry['data']
                index[k]=entry
    assert index.keys()==keys.keys()
    return index


def scan_old(lock,dataset,eligible,records):
    """Keep old family exposure, literal text matches and full prefix matches separate."""
    actual=defaultdict(list)
    words=defaultdict(list)
    for r in records:
        if r['input']:
            actual[r['input']['sha256']].append(r)
        if r['text']:
            words[r['text']].append(r)
    menu=menu_from_control()
    address=previous_words(dataset['sources'])
    shards_seen={}
    prior,by_source,by_family=Counter(),Counter(),Counter()
    seen=known=0
    held,exact,shared,conflicts=[],[],[],[]
    for key,entry in dataset['sources'].items():
        stamp,body=physical(key,entry,menu)
        word=address[key]
        path=runs/'blank126/b/words'/word['file']
        assert digest(path)==word['data']
        shards_seen[key]=dict(**stamp,wordFile=word['file'],wordHash=word['data'],rows=entry['rows'])
        matches=[]
        with (runs/key/'input4.jsonl').open('rb') as trace,gzip.open(path) as source_words:
            for i,t,w in zip(range(entry['rows']),map(json.loads,trace),map(json.loads,source_words),strict=True):
                seen+=1
                assert w['i']==i and w['syntax']==t.get('input',t.get('syntax'))
                family=t.get('parent')
                if family in eligible:
                    prior[family]+=1
                    if fold(family)=='development':
                        by_source[key]+=1
                        by_family[family]+=1
                        held.append([key,i,family,t.get('id')])
                text=w.get('text')
                if text:
                    known+=1
                    if text in words:
                        shared.append(dict(key=key,row=i,id=t.get('id'),hash=text,
                                           matches=[item['id'] for item in words[text]]))
                identity=body[32*i:32*(i+1)].hex()
                if identity in actual:
                    matches.append((identity,i,t.get('id')))
        if not matches:
            continue
        with np.load(runs/key/'input4.npz',allow_pickle=False) as z:
            assert not z['dev'].any()
            gold=z['gold']
            _,steps=boundaries(dict(gold=gold,lens=z['lens']))
        for identity,i,uid in matches:
            target=encoded(gold[steps[i]:steps[i+1],2:].tolist())
            for item in actual[identity]:
                hit=dict(key=key,row=i,id=uid,hash=identity,current=item['id'],fold=item['fold'],
                         role=item['role'],priorLabels=target,currentLabels=item['labels'])
                exact.append(hit)
                if item['labels'] and item['labels']!=target:
                    conflicts.append(hit)
    assert seen==dataset['rows']
    lock.update(priorExposure=prior,oldThemeRows=held,
        priorThemeExposure=dict(rows=len(held),families=len(by_family),bySource=by_source,byFamily=by_family),
        priorInputs=dict(scanned=seen,shards=shards_seen,hits=exact,heldInputs=[item for item in exact
                         if item['fold']=='development'],conflicts=conflicts),
        priorWords=dict(archive=blank_archive,known=known,missing=seen-known,hits=shared))


def receipts(parts):
    script="""
import {registry} from './tools/simulation/contrast138/submitted.mjs'
const {receipt}=registry()
for(const id of process.argv.slice(1))console.log(JSON.stringify(receipt(Number(id))))
"""
    raw=subprocess.check_output(['node','--input-type=module','-e',script,*map(str,parts)],cwd=root)
    restored=list(map(json.loads,raw.splitlines()))
    for i,packet in zip(parts,restored,strict=True):
        assert packet is not None,('Missing submitted packet',i)
        assert (packet['part'],packet['campaign'],packet['writerPart'])==(i,campaigns[i%3],i//3)
        path=assigned/packet['campaign']
        assert packet['file']==digest(path/f'part-{i//3}.jsonl')
        assert packet['claim']==digest(path/f'sent-{i//3}.json')
    return restored


def source_families(p):
    """Count families contributing real surfaces, including copied name hints."""
    result={p['family']}
    result.update(r['source'] for r in p['goal']['references'])
    if p['sources']['rename']:
        result.add(p['sources']['rename']['family'])
    return sorted(result)


def metadata():
    m,w=read(source/'manifest.json'),read(source/'writers.json')
    assert m['stage']==stage and m['forced'] and not m['policyInference'] and not m['preview']
    assert w['manifest']==digest(source/'manifest.json') and w['script']==digest(here/'assign.mjs')
    verify_files(source,m['files'])
    verify_files(here,m['own'])
    for name,checksum in w['files'].items():
        assert digest((assigned if '/' in name else source)/name)==checksum
    roster=read(source/'roster.json')
    eligible,prior=common.themes(roster)
    old=read(logs/'rectangle108/packs.json')
    assert digest(logs/'rectangle108/packs.json')==read(logs/'rectangle108/schedule.json')['contrast']['selection']
    assert set(old['excludedParents'])<=prior
    assert set(old['developmentParents'])=={k for k in eligible if fold(k)=='development'}
    assert not {k for k in old['families'] if fold(k)!='train'}
    raw=gzip.decompress((source/'plans.jsonl.gz').read_bytes())
    assert sha(raw)==w['plans']==read(source/'allocation.json')['sha256']
    plans=list(map(json.loads,raw.splitlines()))
    assignments=list(blend.lines(source/'assignments.jsonl'))
    assert len(assignments)==len(plans)==packets*100 and encoded(assignments)==w['index']
    programs=set()
    pairs=defaultdict(dict)
    for i,(p,a) in enumerate(zip(plans,assignments,strict=True)):
        parent=p['family']
        assert a==dict(id=p['id'],key=p['key'],family=parent,campaign=campaigns[i//100%3],part=i//300)
        assert p['id']==f'{stage}-{i:05d}' and p['fold']==fold(parent)==roster['folds'][parent]
        assert p['split']=='train' and p['context']['topic']==eligible[parent]['setting']
        assert p['kind'] in kinds and p['spec']['category'] in categories and p['spec']['fold']==p['fold']
        assert p['kind'] not in pairs[p['pair']]
        pairs[p['pair']][p['kind']]=p
        owners=source_families(p)
        assert all(k in eligible and fold(k)==p['fold'] for k in owners)
        assert p['sources']['nameFamily'] in eligible and fold(p['sources']['nameFamily'])==p['fold']
        selected,=p['trail']
        assert p['key']==p['program']
        for item,key in ((selected,p['program']),(p['alternative'],p['alternative']['program'])):
            assert key==encoded([p['scene'],p['focus'],[item['calls']]]) and key not in programs
            programs.add(key)
    assert len(pairs)==packets*50
    for pair in pairs.values():
        left,right=pair['edit'],pair['remark']
        assert left['id']==right['twin'] and right['id']==left['twin']
        assert left['scene']!=right['scene'] and left['family']!=right['family']
        assert left['mention']==right['mention'] and left['fold']==right['fold']
        assert dict(left['spec'],kind='remark')==right['spec']
        assert int(left['id'].split('-')[-1])//100==int(right['id'].split('-')[-1])//100
    return assignments,plans,prior,eligible


def rows(plans,packets,archive,reader,headers,tools):
    dataset=menu_from_control()['dataset']
    for packet in packets:
        i=packet['part']
        path=archive/f'part-{i}.json'
        h=read(path)
        assert all(h[k]==v for k,v in packet.items() if k!='items')
        assert h['records']==100 and h['reader']==reader
        assert h['forced'] and not h['policyInference'] and h['probe']==(archive!=source/'replay')
        assert h['menu']==dataset
        if not tools:
            tools.update(h['tools'])
            verify_files(root,tools)
        assert tools==h['tools']
        data=archive/f'part-{i}.jsonl.gz'
        assert digest(data)==h['compressed']
        raw=gzip.decompress(data.read_bytes())
        assert sha(raw)==h['raw']
        counts,by_kind,errors,phases=Counter(),defaultdict(Counter),Counter(),Counter()
        for j,(r,say) in enumerate(zip(map(json.loads,raw.splitlines()),common.messages([packet]),strict=True)):
            p=plans[100*i+j]
            check_row(p,r,say)
            v,t=r['verified'],r['whole']
            if v['whole']:
                verify_input(r['input'],t['context'],t['targets'])
                assert t['context']['turns']==[] and t['context']['condition']=='input4'
                assert p['alternative']['kind']!=p['kind']
                assert [q['type'] for q in t['calls']]==[q['type'] for q in p['trail'][0]['calls']]
            else:
                if 'input' in r:
                    verify_input(r['input'])
                errors[r['error']]+=1
                phases[r['phase']]+=1
            totals=dict(attempts=1,read=bool(r.get('reading')),**v,both=v['whole'] and v['mentions'],
                        adherent=v['whole'] and v['delivered'])
            counts.update(totals)
            by_kind[p['kind']].update(totals)
            yield p,r,i,j,packet['writer'],h['sourceHash'],totals
        assert dict(counts)==h['counts'] and dict(by_kind)==h['byKind']
        assert dict(errors)==h['errors'] and dict(phases)==h['phases']
        headers.append(dict(part=i,header=digest(path),compressed=h['compressed'],raw=h['raw'],
                            file=h['file'],claim=h['claim'],writer=h['writer'],request=h['request'],
                            sourceHash=h['sourceHash'],counts=h['counts'],byKind=h['byKind'],
                            format=h.get('format'),partial=h.get('partial')))


def pairs_report(records):
    grouped=defaultdict(dict)
    for r in records:
        assert r['kind'] not in grouped[r['pair']]
        grouped[r['pair']][r['kind']]=r
    groups=defaultdict(Counter)
    details=[]
    for pid,pair in sorted(grouped.items()):
        a,b=pair['edit'],pair['remark']
        assert a['twin']==b['id'] and b['twin']==a['id']
        assert all(a[k]==b[k] for k in ('fold','writer','packet','category','question',
                                        'operation','orderCell','aside'))
        assert a['parent']!=b['parent'] and a['board']!=b['board'] and a['program']!=b['program']
        fold,category=a['fold'],a['category']
        topic='question' if a['question'] else category
        valid=[r['verified']['whole'] for r in (a,b)]
        retained=[r['retained'] for r in (a,b)]
        unblocked=not a['quarantine'] and not b['quarantine']
        assert all(not r['retained'] or r['role']=='train' and r['verified']['whole'] for r in (a,b))
        entry=dict(assigned=1,editVerified=valid[0],remarkVerified=valid[1],both=all(valid),
                   editOnly=valid[0] and not valid[1],remarkOnly=valid[1] and not valid[0],
                   neither=not any(valid),bothAdherent=all(valid) and all(r['verified']['delivered'] for r in (a,b)),
                   missingOneOrBoth=not a['text'] or not b['text'],eitherQuarantined=not unblocked,
                   bothUnblocked=all(valid) and unblocked,
                   editRetained=retained[0],remarkRetained=retained[1],bothRetained=all(retained),
                   retainedSingly=sum(retained)==1,rowsRetained=sum(retained))
        keys=('all',fold,fold+'/'+category,'all/'+category,fold+'/form/'+topic,fold+'/aside/'+a['aside'],
              fold+'/writer/'+a['writer'],fold+'/'+category+'/'+a['operation'])
        for k in keys:
            groups[k].update(entry)
        details.append(dict(pair=pid,fold=fold,category=category,question=a['question'],writer=a['writer'],
                            edit=a['id'],remark=b['id'],**entry))
    for c in groups.values():
        assert c['assigned']==c['both']+c['editOnly']+c['remarkOnly']+c['neither']
        assert c['rowsRetained']==2*c['bothRetained']+c['retainedSingly']
    report={k:groups[k] for k in ('all','train','development')}
    report['byCategory']={k:v for k,v in sorted(groups.items()) if '/' in k}
    return report,details


def duplicates(records,key):
    grouped=defaultdict(list)
    for r in records:
        value=r.get(key)
        if value:
            grouped[value['sha256'] if key=='input' else value].append(r)
    hits,all_repeated,conflicts=[],[],[]
    for identity,rows in sorted(grouped.items()):
        if len(rows)<2:
            continue
        by_role={k:[r['id'] for r in rows if r['role']==k] for k in ('train','development','quarantine')}
        item=dict(hash=identity,**by_role)
        all_repeated.append(item)
        if by_role['train'] and by_role['development']:
            hits.append(item)
        labels={r['id']:r['labels'] for r in rows if r['labels']}
        if len(set(labels.values()))>1:
            conflicts.append(dict(**item,labels=labels))
    return dict(distinct=len(hits),train=sum(len(r['train']) for r in hits),
                development=sum(len(r['development']) for r in hits),hits=hits,
                allRepeated=all_repeated,conflicts=conflicts)


def training(plan,record,ledger):
    """Only this row's selected, verified transcript reaches the encoder."""
    assert ledger['retained'] and ledger['role']==plan['fold']=='train'
    t=record['whole']
    assert t['verified'] and t['result']['scene']==plan['scene']
    return dict(t['result'],id=plan['id']+'-whole-0',situation=plan['id'],parent=plan['family'],
                split='train',fold=plan['fold'],kind='whole',writer=ledger['writer'],
                packet=ledger['packet'],packetIndex=ledger['index'],turn=0,isFinal=True,
                program=plan['key'],receipt=ledger['receipt'],history=[],context=t['context'],
                targets=t['targets'],input=record['input'],goals=1)


def assemble(assignments,plans,prior,eligible,restored,archive,dataset,probe):
    subset=[assignments[100*h['part']+j] for h in restored for j in range(100)]
    lock=common.overlap(subset,restored,prior)
    blocked=prior|set(lock['excludeParents'])
    headers,tools=[],{}
    scenes={s:[] for s in (shards if probe is None else ['whole'])}
    totals,groups=defaultdict(Counter),defaultdict(Counter)
    errors,ledger,dispositions=Counter(),[],Counter()
    for p,r,packet,index,writer,receipt,stats in rows(plans,restored,archive,dataset['reader'],headers,tools):
        owners=source_families(p)
        denied=sorted(blocked.intersection(owners))
        family,kind=p['family'],p['kind']
        role='quarantine' if denied else p['fold']
        spec=p['spec']
        category=spec['category']
        references='/'.join(m['mode'] for m in p['goal']['references'])
        for tally in (totals[role],totals['all'],groups[role+'/'+writer],groups[role+'/'+kind],
                      groups[f'{role}/{kind}/{category}'],groups[f'{role}/{kind}/{category}/{p["operation"]}'],
                      groups[f'{role}/{kind}/order/{p["orderCell"]}'],groups[f'{role}/{kind}/reference/{references}'],
                      groups[f'{role}/{kind}/opening/{spec["aside"]}'],
                      groups[f'{role}/{kind}/question/{int(spec["hypotheticalQuestion"])}']):
            tally.update(stats)
        valid=r['verified']['whole']
        if not valid:
            errors[r['phase']+'/'+r['error']]+=1
        retained=role=='train' and valid
        parts=common.segments(r.get('say'))
        text=' '.join(parts).strip()
        if valid:
            assert text==r['reading']['say']
        disposition=role+'/'+('verified' if valid else 'rejected')
        dispositions[disposition]+=1
        rec=dict(id=p['id'],pair=p['pair'],twin=p['twin'],parent=family,sources=owners,operation=p['operation'],
                 kind=kind,category=category,question=spec['hypotheticalQuestion'],aside=spec['aside'],
                 orderCell=p['orderCell'],fold=p['fold'],role=role,quarantine=bool(denied),blockedBy=denied,
                 disposition=disposition,retained=retained,packet=packet,index=index,writer=writer,receipt=receipt,
                 program=p['key'],board=encoded(p['scene']),verified=r['verified'],error=r.get('error'),
                 phase=r.get('phase'),observed=r.get('mentions',{}).get('order'),references=references,goals=1,
                 authored=sha(r['say'].encode()) if r.get('say') else None,
                 text=sha(text.encode()) if text else None,word=sha(blend.normalized(text).encode()) if text else None,
                 segments=[sha(blend.normalized(s).encode()) for s in parts],input=r.get('input'),
                 labels=encoded([q[1:] for q in r['whole']['targets']]) if valid else None)
        ledger.append(rec)
        if retained:
            scenes[shard(family) if probe is None else 'whole'].append(training(p,r,rec))
    assert len(ledger)==100*len(restored) and len(headers)==len(restored)
    assert totals['all']['whole']+sum(errors.values())==len(ledger)
    assert sum(map(len,scenes.values()))==totals['train']['whole']
    pairs,details=pairs_report(ledger)
    assert pairs['all']['rowsRetained']==totals['train']['whole']
    assert pairs['all']['assigned']*2==len(ledger)
    if probe is None:
        assert all(pairs['byCategory']['all/'+cat]['assigned']==750 for cat in categories)
    lock['internalOverlap']=duplicates(ledger,'input')
    lock['lexicalOverlap']=duplicates(ledger,'word')
    lock['priorExposure']={}
    lock['priorInputs']=dict(scanned=0,shards={},hits=[],heldInputs=[],conflicts=[])
    lock['priorThemeExposure']=dict(rows=0,families=0,bySource={},byFamily={})
    lock['priorWords']=dict(archive=None,known=0,missing=0,hits=[])
    if probe is None:
        scan_old(lock,dataset,eligible,ledger)
    return ledger,details,lock,scenes,headers,tools,pairs,totals,groups,errors,dispositions


def collect(check=False,probe=None,location=None,folder=None):
    dataset=base()
    assignments,plans,prior,eligible=metadata()
    assert set(dataset['excludedParents'])<=prior
    if probe is None:
        assert location is None and folder is None
    else:
        assert 0<=probe<packets and location and location.parent==work
    parts=list(range(packets)) if probe is None else [probe]
    restored=receipts(parts)
    archive=folder or source/'replay'
    ledger,details,lock,scenes,headers,tools,pairs,totals,groups,errors,dispositions=assemble(
        assignments,plans,prior,eligible,restored,archive,dataset,probe)
    blocked=prior|set(lock['excludeParents'])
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
    pairfile=checked(dest/'pairs.jsonl.gz',gzip.compress(b''.join(map(line,details)),mtime=0),check)
    current,prior_inputs=lock['internalOverlap'],lock['priorInputs']
    violation=bool(current['distinct'] or prior_inputs['heldInputs'])
    selection=dict(stage=stage,probe=probe,control=control_hash,parent='repair112',reader=dataset['reader'],
                   menu=dataset['menu'],menuControl=exposure.menu_control,attempts=len(ledger),
                   plans=digest(source/'manifest.json'),writers=digest(source/'writers.json'),
                   tools=tools,packets=headers,shards=output,source=digest(here/'collect.py'),forced=True,
                   policyInference=False,overlap=overlap,ledger=history,counts=totals,byType=groups,
                   errors=errors,publicHits=len(lock['hits']),internalOverlap=current,
                   dispositions=dispositions,pairLedger=pairfile,pairs=pairs,priorInputs=prior_inputs,
                   priorThemeExposure=lock['priorThemeExposure'],priorWords=lock['priorWords'],
                   inputConflicts=len(current['conflicts'])+len(prior_inputs['conflicts']),
                   physicalDuplicates=len(current['allRepeated']),lexicalOverlap=lock['lexicalOverlap'],
                   heldViolation=violation,excludedParents=sorted(blocked),
                   developmentParents=sorted(k for k in eligible if fold(k)=='development'),
                   inheritedTrainingRows=sum(lock['priorExposure'].values()))
    token=checked(collection if probe is None else dest/'collection.json',document(selection),check)
    print('Verified',selection['attempts'],'train',totals['train'],'all',totals['all'],token,flush=True)
    print('Pairs',pairs['all'],'dispositions',dispositions,flush=True)
    print('Prior development themes',lock['priorThemeExposure']['families'],'families',
          lock['priorThemeExposure']['rows'],'rows. Exact prior inputs',len(prior_inputs['hits']),
          'prior texts',len(lock['priorWords']['hits']),'public hits',len(lock['hits']),flush=True)
    if violation:
        raise ValueError('Development input exposed. Evidence preserved in ledger and overlap. Review before packing.')
    return selection


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    sub=cli.add_subparsers(required=True,dest='cmd')
    index=sub.add_parser('exposure')
    index.add_argument('first',type=int,nargs='?',default=0)
    index.add_argument('stride',type=int,nargs='?',default=1)
    sub.add_parser('collect').add_argument('--verify',action='store_true')
    args=cli.parse_args()
    if args.cmd=='exposure':
        index_inputs(args.first,args.stride)
    else:
        collect(check=args.verify)
