"""Audit rounds131 and pack only the verified follow-ups with full committed histories."""
import argparse
from collections import Counter, defaultdict
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0,str(here.parent))
from clauses99 import collect as common
from clauses99.collect import (blend, checked, digest, document, encoded, fold, line,
                               logs, read, root, runs, sha, verify_files)
from clauses99.pack import menu_from_control, verify_row
from paths100.pack import encode, pins as original_pins
from rounds131 import replay_exposure as exposure

stage = 'rounds131'
control = logs/'sketch127/schedule.json'
base = logs/'paths100/schedule.json'
control_hash = 'c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'
plan_manifest = 'a5df98a9b3305df8dbd96e92de2df9bfda360ca6f91597b0e415a8ad981aee89'
writer_manifest = '44c755a7c1daa5062bc9852f0704ff49cb3d983713c84eb34861c67f32714b78'
original = dict(manifest='b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809',
                writers='b391f5daa84d70bf8a8b8822cd70d5b68ea0e3457e24965a3ff1c18d9b82a15b')
campaigns = [author+stage for author in ('opus','sonnet','haiku')]
shards = tuple(f'{stage}-{i}' for i in range(5))
source, assigned = blend.data/stage, blend.data/'backward31/subscription'
prior = blend.data/'sketch127'
work, out = runs/stage, logs/stage
collection = out/'collection.json'
packets = 60


def pins():
    local = [here/'pack.py', here/'replay_exposure.py', here.parent/'paths100/collect.py',
             root/'models/common/space.mjs']
    return {**original_pins(), **common.implementation(),
            **{p.relative_to(root).as_posix():digest(p) for p in local}}


def shard(parent):
    return shards[int(sha(parent.encode())[:8],16)//5%len(shards)]


def receipts(parts):
    script = """
import {registry} from './tools/simulation/rounds131/submitted.mjs'
const {receipt}=registry()
for(const id of process.argv.slice(1))console.log(JSON.stringify(receipt(Number(id))))
"""
    raw = subprocess.check_output(['node','--input-type=module','-e',script,*map(str,parts)],cwd=root)
    restored = list(map(json.loads,raw.splitlines()))
    for i,p in zip(parts,restored,strict=True):
        assert p is not None, ('Missing original writer packet',i)
        assert (p['part'],p['campaign'],p['writerPart'])==(i,campaigns[i%3],i//3)
        writer = assigned/p['campaign']
        assert p['file']==digest(writer/f'part-{i//3}.jsonl')
        assert p['claim']==digest(writer/f'sent-{i//3}.json')
    return restored


def metadata(probe):
    assert digest(base)==exposure.menu_control
    assert digest(source/'manifest.json')==plan_manifest
    assert digest(source/'writers.json')==writer_manifest
    m,w = read(source/'manifest.json'),read(source/'writers.json')
    assert m['forced'] and not m['policyInference'] and m['stage']==stage and not m['preview']
    assert w['manifest']==plan_manifest and w['script']==digest(here/'assign.mjs')
    verify_files(source,m['files'])
    verify_files(here,m['own'])
    verify_files(prior,{k+'.json':v for k,v in original.items()})
    for name,checksum in m['dependencies'].items():
        path = blend.data/'lookup41/plans45.jsonl.gz' if name=='lookup41' else here.parent/'pairs96'/name
        assert digest(path)==checksum
    for name,token in w['files'].items():
        assert digest((assigned if '/' in name else source)/name)==token
    roster = read(source/'roster.json')
    before = read(prior/'roster.json')
    assert {k:v for k,v in roster.items() if k!='openings'}==before
    eligible,excluded = common.themes(roster)
    openings = roster['openings']
    assert openings['parents']==original and not openings['preview'] and len(openings['names'])==96
    earlier = {}
    for k,v in openings['names'].items():
        path = prior/f'replay/part-{k}.json'
        assert digest(path)==v
        earlier[k]=v
    parent = control
    dataset = read(parent)
    assert digest(control)==control_hash and dataset['control']==exposure.menu_control
    assert dataset['stage']=='sketch127'
    info = read(control.with_name('packs.json'))
    assert digest(control.with_name('packs.json'))==dataset['contrast']['selection']
    assert info['collection']==digest(control.with_name('collection.json'))
    assert {p for p in eligible if fold(p)=='development'}==set(info['developmentParents'])
    assert not set(info['families'])&set(info['developmentParents'])
    excluded.update(info['excludedParents'])
    for entry in read(control.with_name('collection.json'))['packets']:
        assert earlier[str(entry['part'])]==entry['header']
    assert set(dataset['excludedParents'])<=excluded
    raw = gzip.decompress((source/'plans.jsonl.gz').read_bytes())
    assert sha(raw)==w['plans']==read(source/'allocation.json')['sha256']
    plans = list(map(json.loads,raw.splitlines()))
    entries = list(blend.lines(source/'assignments.jsonl'))
    assert len(entries)==len(plans)==100*packets and encoded(entries)==w['index']
    for i,(p,a) in enumerate(zip(plans,entries,strict=True)):
        family = p['family']
        assert a==dict(id=p['id'],key=p['key'],family=family,campaign=campaigns[i//100%3],part=i//300)
        assert p['id']==f'{stage}-{i:05d}' and p['fold']==fold(family)==roster['folds'][family]
        assert p['zone']==stage and p['split']=='train' and p['context']['topic']==eligible[family]['setting']
        assert len(p['trail'])==2
        assert p['key']==p['program']==encoded([p['scene'],p['focus'],[t['calls'] for t in p['trail']]])
        opening = p['opening']
        assert earlier[str(opening['packet'])]==opening['source']
        assert opening['id']==f"sketch127-{opening['packet']*100+opening['index']:05d}"
        assert opening['after']==encoded(p['scene']) and opening['focus']==p['focus']
        start = opening['after']
        for turn in p['trail']:
            assert turn['proof']['before']==start!=turn['effect']
            assert turn['calls']==[c for intent in turn['intents'] for c in intent['calls']]
            assert len(turn['proof']['targets'])==len(turn['calls'])+1
            start = turn['effect']
        places = [(j,c) for j,t in enumerate(p['trail'],1) for c in t['calls'] if c['type']=='tool.draw-place']
        assert len(places)==1 and places[0][0]==p['spec']['placementTurn']
        assert places[0][1]['args']['relation']=='p.'+p['spec']['side']
    assert len({p['program'] for p in plans})==len({p['opening']['id'] for p in plans})==len(plans)
    return entries,plans,excluded,eligible,earlier,parent


def opening_rows(requested,audit,blocked,complete):
    wanted = defaultdict(dict)
    for p in requested:
        o = p['opening']
        wanted[o['packet']][o['index']]=p
    saved = {}
    for packet in (range(96) if complete else sorted(wanted)):
        subset = wanted[packet]
        path = prior/f'replay/part-{packet}.json'
        h = read(path)
        assert h['part']==packet and not h['probe'] and h['forced'] and not h['policyInference']
        for k,v in original.items():
            assert h[k]==v
        body = path.with_suffix('.jsonl.gz').read_bytes()
        assert sha(body)==h['compressed']
        raw = gzip.decompress(body)
        assert sha(raw)==h['raw']
        lines = raw.splitlines()
        assert len(lines)==h['records']==100
        if complete:
            # Include *all* previously accepted openings in the vocabulary
            # comparison. Only the chosen six thousand have new prefix proofs.
            for j,body in enumerate(lines):
                if j not in subset:
                    old=json.loads(body)
                    if old['verified']['whole'] and old['parent'] not in blocked:
                        assert old['fold']==fold(old['parent'])
                        audit.add(old['fold'],old['id']+'-whole-0',old['say'],None,True)
        for j,p in subset.items():
            o = p['opening']
            assert o['record']==sha(lines[j])
            r = json.loads(lines[j])
            assert r['fold']==p['fold'] and r['parent']==p['family']
            assert r['id']==o['id'] and r['program']==o['program']
            assert r['verified']['whole'] and r['verified']['names']
            t = r['whole']
            assert t['verified'] and not t.get('error')
            values = t['result']
            assert values['afterDigest']==o['after'] and encoded(values['scene'])==o['before']
            assert values['calls']==t['calls'] and values['expectedStart']==t['expectedStart']
            assert values['reply'] and values['replySyntax'] and values['exchange']
            request = dict(values,id=o['id']+'-whole-0',after=p['scene'],afterFocus=p['focus'],
                           receipts=t['receipts'],targets=t['targets'])
            saved[p['id']]=(request,h['writer'])
    assert len(saved)==len(requested)
    return saved


def verify_input(e,context=None,targets=None):
    assert len(bytes.fromhex(e['sha256']))==32 and 0<=e['world']<=e['length']
    if context:
        assert e['world']==context['world'] and e['length']==targets[0][0]


def check_row(p,r,say,opening):
    assert r.get('say')==say and r['parent']==p['family']
    assert all(p[k]==r[k] for k in ('id','fold','program','opening'))
    verify_input(r['openingInput'])
    assert r['openingInput']['length']==opening['targets'][0][0]
    flags = r['verified']
    turns = r['steps']
    assert not flags['second'] or flags['first']
    n = int(flags['first'])+int(flags['second'])
    assert n==sum(bool(q.get('verified')) for q in turns)
    if not turns:
        assert not n and r['phase']=='envelope' and r['error']
        return
    parts = common.segments(say)
    assert len(parts)==2 and len(turns)==1+int(flags['first'])
    earlier = [opening['exchange']]
    for depth,t in enumerate(turns,1):
        step = p['trail'][depth-1]
        current = p if depth==1 else {'scene':turns[0]['after'],'focus':turns[0]['afterFocus']}
        assert t['turn']==depth and t['say']==parts[depth-1]
        assert t['before']==dict(scene=encoded(current['scene']),focus=current['focus'],exchanges=earlier)
        if t.get('reading'):
            assert t['reading']['say']==t['say']
        if not t.get('verified'):
            assert depth==len(turns) and t['error']==r['error'] and not flags['second']
            assert r['phase']==('first-' if depth==1 else 'second-')+t['phase']
            if t.get('input'):
                verify_input(t['input'])
            continue
        assert t['say'] and '||' not in t['say']
        common.verify_turn(p,step,t,t['reading'],p['trail'][0] if depth==2 else None,depth)
        verify_input(t['input'],t['context'],t['targets'])
        assert t['result']['scene']==current['scene'] and t['afterFocus']==step['focus']
        assert encoded(t['after'])==step['effect']
        earlier.append(t['result']['exchange'])
    assert bool(flags['second'])==('error' not in r)


def rows(plans,restored,archive,reader,headers,tools,history):
    menu = menu_from_control()
    for packet in restored:
        i = packet['part']
        path = archive/f'part-{i}.json'
        h = read(path)
        assert all(h[k]==v for k,v in packet.items() if k!='items')
        assert h['records']==100 and h['reader']==reader and h['menu']==menu['dataset']
        assert h['menuFile']==digest(logs/'product38/menu.json') and h['menuControl']==exposure.menu_control
        assert h['control']==control_hash
        assert h['manifest']==plan_manifest and h['writers']==writer_manifest and h['sketch']==original
        assert h['forced'] and not h['policyInference'] and h['probe']==(archive!=source/'replay')
        if not tools:
            tools.update(h['tools'])
            verify_files(root,tools)
        assert h['tools']==tools
        data = archive/f'part-{i}.jsonl.gz'
        assert digest(data)==h['compressed']
        raw = gzip.decompress(data.read_bytes())
        assert sha(raw)==h['raw']
        origins = {}
        counts,errors,phases = Counter(),Counter(),Counter()
        for j,(r,say) in enumerate(zip(map(json.loads,raw.splitlines()),common.messages([packet]),strict=True)):
            p = plans[100*i+j]
            o = p['opening']
            origins[str(o['packet'])]=o['source']
            check_row(p,r,say,history[p['id']][0])
            a,b = r['verified']['first'],r['verified']['second']
            stats = dict(attempts=1,openings=1,requested=2,
                         readFirst=int(any(q['turn']==1 and q.get('reading') for q in r['steps'])),
                         readSecond=int(any(q['turn']==2 and q.get('reading') for q in r['steps'])),
                         first=int(a),second=int(b),followups=int(a)+int(b),firstOnly=int(a and not b),
                         secondBlocked=int(not a))
            counts.update(stats)
            if r.get('error'):
                phases[r['phase']]+=1
                errors[r['error']]+=1
            yield p,r,i,j,packet['writer'],h['sourceHash'],stats
        assert origins==h['origins']
        assert dict(counts)==h['counts'] and dict(errors)==h['errors'] and dict(phases)==h['phases']
        headers.append(dict(part=i,header=digest(path),compressed=h['compressed'],raw=h['raw'],
                            file=h['file'],claim=h['claim'],writer=h['writer'],request=h['request'],
                            sourceHash=h['sourceHash'],counts=h['counts']))


class Overlap:
    """Compare exact model prefixes separately from repeated visitor wording."""

    def __init__(self):
        self.full = {k:defaultdict(list) for k in ('train','development')}
        self.words = {k:defaultdict(list) for k in self.full}
        self.expected = {}
        self.identified = {}

    def add(self,role,uid,text,prefix,opening=False):
        word = sha(blend.normalized(text).encode()) if text else None
        if role in self.words:
            if word:
                self.words[role][word].append((uid,'opening' if opening else 'followup'))
            if prefix:
                self.full[role][prefix['sha256']].append(uid)
                if opening and role=='train':
                    self.expected[uid]=prefix['sha256']
        return dict(id=uid,word=word,input=prefix)

    def finish(self,lock,dataset,eligible,probe):
        train,dev = self.full.values()
        overlap = sorted(train.keys() & dev.keys())
        a,b = self.words.values()
        same = sorted(a.keys() & b.keys())
        counts = Counter()
        for k in same:
            for x in {i[1] for i in a[k]}:
                for y in {i[1] for i in b[k]}:
                    counts[x+'-'+y]+=1
        lock['lexicalOverlap'] = dict(distinct=len(same),train=sum(len(a[k]) for k in same),
                                      development=sum(len(b[k]) for k in same),trainToDevelopment=counts,
                                      hits=[dict(hash=k,train=a[k],development=b[k]) for k in same])
        lock['internalOverlap'] = dict(distinct=len(overlap),train=sum(len(train[k]) for k in overlap),
                                    development=sum(len(dev[k]) for k in overlap),
                                    hits=[dict(hash=k,train=train[k],development=dev[k]) for k in overlap])
        prior = Counter()
        archive = {}
        matches,held = [],[]
        by_source,by_family = Counter(),Counter()
        scanned = 0
        if probe is None:
            for key,token,i,t,identity in exposure.origins(dataset):
                archive[key]=token
                scanned+=1
                family=t.get('parent')
                if family in eligible:
                    prior[family]+=1
                    if fold(family)=='development':
                        held.append([key,i,family,t.get('id')])
                        by_source[key]+=1
                        by_family[family]+=1
                if identity in dev:
                    matches.append(dict(key=key,row=i,hash=identity,id=t.get('id'),development=dev[identity]))
                if t.get('id') in self.expected:
                    assert key.startswith('mass38/sketch127-')
                    assert identity==self.expected[t['id']],('Opening physical prefix mismatch',key,i,t['id'])
                    assert t['id'] not in self.identified
                    self.identified[t['id']]=identity
            for key,spec in dataset['sources'].items():
                if key not in archive:
                    assert not spec['rows']
                    archive[key],empty=exposure.index(key,spec,menu_from_control())
                    assert not empty
            assert scanned==dataset['rows']
            assert self.identified==self.expected, 'Unmatched opening in sketch127'
        lock['priorExposure']=prior
        lock['oldThemeRows']=held
        # The original development split is within the campaign. Earlier
        # models have seen topics from both folds. Preserve every reuse.
        lock['priorThemeExposure']=dict(rows=len(held),families=len(by_family),bySource=by_source,byFamily=by_family)
        lock['priorInputs']=dict(scanned=scanned,shards=archive,expectedOpenings=len(self.expected),
                           matchedOpenings=len(self.identified),heldInputs=matches)
        return bool(overlap or matches)


def training_row(plan,trace,prefix,author,writer,packet,index,receipt):
    # Prefix contains the actual previous commits, never an extra target.
    turn = trace['turn']
    assert trace['verified'] and turn in (1,2) and turn==len(prefix)
    assert plan['fold']=='train' and prefix[0]['id']==plan['opening']['id']+'-whole-0'
    assert trace['before']['exchanges']==[t['exchange'] for t in prefix]
    assert prefix[-1]['after']==trace['result']['scene']
    assert prefix[-1]['afterFocus']==trace['result']['focus']
    current = dict(trace['result'],id=plan['id']+'-followup-'+str(turn),after=trace['after'],
                   afterFocus=trace['afterFocus'],targets=trace['targets'],receipts=trace['receipts'])
    row = dict(current,situation=plan['id'],parent=plan['family'],split='train',fold=plan['fold'],kind='followup',
               writer=writer,packet=packet,packetIndex=index,turn=turn,isFinal=turn==2,goals=3,
               program=plan['key'],receipt=receipt,history=prefix.copy(),context=trace['context'],
               input=trace['input'],origin=plan['opening'],openingWriter=author)
    prefix.append(current)
    return row


def collect(check=False,probe=None,tag=None,archive=None):
    entries,plans,prior_exclusions,eligible,earlier,parent = metadata(probe)
    dataset = read(parent)
    parts = list(range(packets)) if probe is None else [probe]
    restored = receipts(parts)
    indices = [i*100+j for i in parts for j in range(100)]
    subset = [entries[i] for i in indices]
    selected = [plans[i] for i in indices]
    lock = common.overlap(subset,restored,set())
    lock['prior']=sorted(prior_exclusions)
    blocked = set(lock['excludeParents'])|prior_exclusions
    audit = Overlap()
    history = opening_rows(selected,audit,blocked,probe is None)
    headers,tools = [],{}
    scenes = {s:[] for s in (shards if probe is None else ['followup'])}
    totals,groups,operations = defaultdict(Counter),defaultdict(Counter),defaultdict(Counter)
    errors,ledger = Counter(),[]
    for p,r,i,j,writer,receipt,stats in rows(plans,restored,archive or source/'replay',dataset['reader'],headers,tools,history):
        family,spec = p['family'],p['spec']
        role = 'quarantine' if family in blocked else p['fold']
        opening,author = history[p['id']]
        origin = audit.add(role,opening['id'],opening['say'],r['openingInput'],True)
        for group in (totals[role],totals['all'],groups[role+'/writer/'+writer],groups[role+'/opening/'+author]):
            group.update(stats)
        for k,v in spec.items():
            groups[f'{role}/{k}/{v}'].update(stats)
        groups[f"{role}/focusReference/{p['trail'][1]['pronoun']}"].update(stats)
        steps = []
        prefix = [opening]
        for index,definition in enumerate(p['trail']):
            trace = r['steps'][index] if index<len(r['steps']) else {}
            t = index+1
            # Keep the second author's wording visible in the lexical
            # inventory even when no reading or action could follow step 1.
            text = trace.get('say')
            if not trace and r['steps']:
                text=common.segments(r['say'])[index]
            uid = f"{p['id']}-followup-{t}"
            item = audit.add(role,uid,text,trace.get('input'))
            accepted = bool(trace.get('verified'))
            item.update(verified=accepted,phase=trace.get('phase','accepted' if accepted else 'blocked'),
                        attempted=bool(trace),
                        before=trace.get('before'),after=trace.get('result',{}).get('afterDigest'),
                        pronoun=definition['pronoun'])
            steps.append(item)
            for c in definition['calls']:
                operations[f'{role}/planned'][c['type']]+=1
                if accepted:
                    operations[f'{role}/accepted'][c['type']]+=1
            if not accepted:
                continue
            if role=='train':
                row=training_row(p,trace,prefix,author,writer,i,j,receipt)
                scenes[shard(family) if probe is None else 'followup'].append(row)
        ledger.append(dict(id=p['id'],parent=family,fold=p['fold'],role=role,quarantine=family in blocked,
                           packet=i,index=j,writer=writer,receipt=receipt,program=p['key'],verified=r['verified'],
                           opening=p['opening'],openingWriter=author,origin=origin,steps=steps,
                           phase=r.get('phase'),error=r.get('error'),spec=spec))
        if r.get('error'):
            errors[r['phase']+'/'+r['error']]+=1
    assert len(ledger)==100*len(parts) and len(headers)==len(parts)
    assert totals['all']['second']+sum(errors.values())==len(ledger)
    assert sum(map(len,scenes.values()))==totals['train']['followups']
    violation = audit.finish(lock,dataset,eligible,probe)
    dest = work if probe is None else work/('probe-pack-'+tag)
    output = {}
    for k,records in scenes.items():
        path = runs/k/'scene.jsonl' if probe is None else dest/'followup.jsonl'
        ops = Counter(c['type'] for row in records for c in row['calls'])
        ops['STOP']=len(records)
        output[k]=dict(accepted=checked(path,b''.join(map(line,records)),check),rows=len(records),
                       families=len({q['parent'] for q in records}),lane='followup',
                       operations=ops,decisions=ops.total(),situations=sum(q['turn']==1 for q in records))
    overlap = checked(dest/'overlap.json',document(lock),check)
    archive = checked(dest/'ledger.jsonl.gz',gzip.compress(b''.join(map(line,ledger)),mtime=0),check)
    selection = dict(stage=stage,probe=probe,control=digest(parent),parent=parent.parent.name,reader=dataset['reader'],
                     menu=dataset['menu'],menuControl=exposure.menu_control,attempts=len(ledger),plans=plan_manifest,
                     writers=writer_manifest,tools=tools,packets=headers,shards=output,source=digest(here/'pack.py'),
                     forced=True,policyInference=False,overlap=overlap,ledger=archive,counts=totals,byType=groups,
                     operations=operations,errors=errors,publicHits=len(lock['hits']),heldViolation=violation,
                     internalOverlap=lock['internalOverlap'],priorInputs=lock['priorInputs'],
                     priorThemeExposure=lock['priorThemeExposure'],
                     lexicalOverlap={k:v for k,v in lock['lexicalOverlap'].items() if k!='hits'},
                     openings=earlier,excludedParents=sorted(blocked),
                     developmentParents=sorted(k for k in eligible if fold(k)=='development'),
                     inheritedTrainingRows=sum(lock['priorExposure'].values()))
    token = checked(collection if probe is None else dest/'collection.json',document(selection),check)
    print('Verified',selection['attempts'],'train',totals['train'],'all',totals['all'],token,flush=True)
    print('Inherited development themes',lock['priorThemeExposure']['families'],'rows',lock['priorThemeExposure']['rows'],flush=True)
    print('Full input matches',lock['internalOverlap']['distinct'],'wording',selection['lexicalOverlap'],flush=True)
    if violation:
        raise ValueError('Holdout exposure retained in the ledger. Review before packing.')
    return selection


def inputs():
    r = read(collection)
    assert r['stage']==stage and r['probe'] is None and r['forced'] and not r['policyInference']
    assert r['control']==control_hash==digest(control) and r['parent']=='sketch127'
    assert r['menuControl']==exposure.menu_control==digest(base)
    assert r['source']==digest(here/'pack.py') and r['reader']==read(control)['reader']
    assert r['plans']==plan_manifest==digest(source/'manifest.json')
    assert r['writers']==writer_manifest==digest(source/'writers.json')
    assert r['attempts']==100*packets and len(r['packets'])==packets
    assert tuple(r['shards'])==shards and r['internalOverlap']['distinct']==0 and not r['heldViolation']
    assert r['priorInputs']['scanned']==read(control)['rows'] and not r['priorInputs']['heldInputs']
    assert r['priorInputs']['matchedOpenings']==r['priorInputs']['expectedOpenings']
    verify_files(root,r['tools'])
    for key,token in r['openings'].items():
        assert digest(prior/f'replay/part-{key}.json')==token
    for i,h in enumerate(r['packets']):
        assert h['part']==i
        assert h['header']==digest(source/f'replay/part-{i}.json')
        assert h['compressed']==digest(source/f'replay/part-{i}.jsonl.gz')
        writer = assigned/campaigns[i%3]
        assert h['file']==digest(writer/f'part-{i//3}.jsonl')
        assert h['claim']==digest(writer/f'sent-{i//3}.json')
    return r


def lock_for(r,location,slug):
    assert digest(location/'overlap.json')==r['overlap']
    assert digest(location/'ledger.jsonl.gz')==r['ledger']
    lock = read(location/'overlap.json')
    assert set(r['excludedParents'])==set(lock['prior'])|set(lock['excludeParents'])
    spec = r['shards'][slug]
    return dict(rows=spec['rows'],accepted=spec['accepted'],alreadyFiltered=True,reader=r['reader'],
                development={'cases/'+k:v for k,v in lock['files'].items()},
                excludeParents=sorted(set(r['excludedParents']+r['developmentParents'])),
                familyAudit=r['overlap'],ledger=r['ledger'],control=r['control'],
                committedHistory=digest(here.parent/'paths100/recorded.mjs'),
                physicalInputs=digest(here/'replay_exposure.py'),
                collection=digest(collection if r['probe'] is None else location/'collection.json'))


def inspect(scene,path,menu,lock,spec,slug=None):
    assert digest(scene)==lock['accepted'] and read(path/'overlap.json')==lock
    meta,gold,stops = blend.packed(path,menu)
    assert meta['rows']==lock['rows'] and meta['accepted']==lock['accepted']
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    vocab = read(logs/'coverage/classes.json')
    classes,constants = vocab['classes'],vocab['catalog']
    assert len(constants)==menu['constants'] and vocab['dataset']==menu['dataset']
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        wire,types,memory,lens = (z[k] for k in ('wire','types','memory','lens'))
        starts = np.r_[0,lens.cumsum()]
        assert len(memory)==len(lens) and starts[-1]==len(wire)
    ops,writers,families,references = Counter(),Counter(),Counter(),Counter()
    previous,situations,past = -1,0,[]
    records = zip(blend.lines(scene),blend.lines(path/'input4.jsonl'),exposure.fingerprints(path),strict=True)
    for i,(row,trace,identity) in enumerate(records):
        assert row['parent'] not in lock['excludeParents'] and row['fold']==fold(row['parent'])=='train'
        if slug:
            assert slug==shard(row['parent'])
        pointer = row['packet']*100+row['packetIndex']
        assert row['situation']==f'{stage}-{pointer:05d}' and row['kind']==spec['lane']=='followup'
        assert row['goals']==3 and row['turn'] in (1,2)
        assert row['id']==row['situation']+'-followup-'+str(row['turn'])
        assert row['input']==identity and identity['world']==memory[i]==trace['context']['world']
        opening = row['history'][0]
        assert opening['id']==row['origin']['id']+'-whole-0'
        assert encoded(opening['scene'])==row['origin']['before'] and opening['afterDigest']==row['origin']['after']
        assert opening['afterFocus']==row['origin']['focus']
        if row['turn']==1:
            assert previous<pointer
            past = [opening]
            previous=pointer
            situations+=1
        else:
            assert previous==pointer and len(past)==2
        assert row['scene']==past[-1]['after'] and row['focus']==past[-1]['afterFocus']
        assert encoded(row['after'])==row['afterDigest']
        block = gold[stops[i]:stops[i+1]]
        ops.update(verify_row(row,trace,block,menu,past))
        past.append(row)
        local = types[wire[starts[i]:starts[i+1]]]
        for number,limit,code,*args in block:
            assert number==i and 0<=limit<len(local)
            slots = menu['slots'][code]
            assert all(n==-1 for n in args[len(slots):])
            for slot,address in enumerate(args[:len(slots)]):
                assert 0<=address<len(constants)+limit
                k = address-len(constants)
                kind = classes.index(constants[address]['type']) if k<0 else local[k]
                assert menu['domain'][code][slot][kind],(slug,i,code,slot,kind)
                role = 'public' if k<0 else 'world' if k<memory[i] else 'history' if (
                    k<memory[i]+trace['context']['history']) else 'request' if k<identity['length'] else 'execution'
                if slots[slot] in ('from','to','target','anchor'):
                    assert role in ('world','execution') and classes[kind]=='draw.node'
                if slots[slot] in ('query','name'):
                    # History can guide attention, never stand in for a
                    # current literal supplied by a visitor.
                    assert role=='request' and classes[kind]=='vm.value'
                references[menu['ops'][code]+'.'+slots[slot]+'/'+role]+=1
        families[row['parent']]+=1
        writers[row['writer']]+=1
    assert len(families)==meta['parents']==spec['families'] and writers==meta['writer']
    assert meta['withHistory']==ops['STOP']==meta['rows'] and spec['situations']==situations
    assert spec['operations']==ops and spec['decisions']==meta['decisions']
    return dict(operations=ops,writers=writers,families=families,situations=situations,
                withHistory=meta['withHistory'],references=references)


def pack(scene,path,lock):
    os.environ.update(WEBMEET_QUANTITY_INPUT='0',WEBMEET_RELATION_INPUT='0')
    encode(scene,path,lock)


def probe(index,tag,folder):
    assert 0<=index<packets and tag.isalnum()
    if folder:
        assert folder.startswith('probe-') and all(c.isalnum() or c=='-' for c in folder)
    location = work/('probe-pack-'+tag)
    assert not location.exists(), 'Keep old probe evidence and supply a new tag'
    record = collect(probe=index,tag=tag,archive=work/folder if folder else None)
    lock = lock_for(record,location,'followup')
    path = location/'encoded'
    scene = location/'followup.jsonl'
    pack(scene,path,lock)
    proof = inspect(scene,path,menu_from_control(),lock,record['shards']['followup'])
    checked(path/'proof.json',document(dict(proof,implementation=pins())))
    print('Probe verified',proof['operations'],'histories',proof['withHistory'],flush=True)


def proof_for(slug,path,record,menu):
    spec = record['shards'][slug]
    stats = inspect(runs/slug/'scene.jsonl',path,menu,lock_for(record,work,slug),spec,slug)
    meta = read(path/'input4.json')
    entry = dict(rows=meta['rows'],trace=meta['trace'],accepted=meta['accepted'],packed=digest(path/'input4.npz'),
                 overlap=meta['overlap'],metadata=digest(path/'input4.json'),encoder=meta['encoder'],
                 writer=stage,zone=stage)
    return dict(stats,lane=spec['lane'],key='mass38/'+slug,entry=entry,collection=digest(collection),
                implementation=pins())


def group(slug,record,menu):
    dest = runs/'mass38'/slug
    if dest.exists():
        assert proof_for(slug,dest,record,menu)==read(dest/'proof.json')
        return
    before = pins()
    with TemporaryDirectory(dir=dest.parent,prefix=slug+'.') as directory:
        path = Path(directory)/'pack'
        pack(runs/slug/'scene.jsonl',path,lock_for(record,work,slug))
        proof = proof_for(slug,path,record,menu)
        assert proof['implementation']==before
        checked(path/'proof.json',document(proof))
        path.rename(dest)
    print('Verified',slug,proof['operations'],flush=True)


def aggregate(record,menu,check):
    collect(check=True)
    sources,files,families = {},{},{}
    operations,writers,references = Counter(),Counter(),Counter()
    histories,situations=0,0
    for slug in shards:
        path = runs/'mass38'/slug
        proof = proof_for(slug,path,record,menu)
        assert proof==read(path/'proof.json')
        key = proof['key']
        assert key not in sources
        sources[key]=proof['entry']
        files[key]=digest(path/'proof.json')
        operations.update(proof['operations'])
        writers.update(proof['writers'])
        references.update(proof['references'])
        histories+=proof['withHistory']
        situations+=proof['situations']
        for k,v in proof['families'].items():
            assert k not in families and fold(k)=='train'
            families[k]={'followup':v}
    assert not families.keys() & set(record['excludedParents']+record['developmentParents'])
    total,train = (record['counts'][k] for k in ('all','train'))
    assert total['attempts']==record['attempts']==packets*100
    assert operations['STOP']==train['followups']==histories==writers.total()==sum(s['rows'] for s in sources.values())
    assert situations==train['first'] and histories==situations+train['second']
    assert (operations-Counter(STOP=histories))==Counter(record['operations']['train/accepted'])
    info = dict(attempts=total['attempts'],verified=total['first'],verifiedBoth=total['second'],
                retained=train['first'],retainedBoth=train['second'],situations=situations,
                families=len(families),turns=histories,decisions=operations.total(),withHistory=histories,
                operations=dict(sorted(operations.items())),writers=dict(sorted(writers.items())))
    result = dict(source=stage,stage=stage,zone=stage,control=record['control'],menu=record['menu'],reader=record['reader'],
                  header=blend.original_menu,collection=digest(collection),counts=record['counts'],packing=pins(),
                  shards=record['shards'],overlap=record['overlap'],coverage=record['ledger'],
                  excludedParents=record['excludedParents'],developmentParents=record['developmentParents'],
                  inheritedTrainingRows=record['inheritedTrainingRows'],priorThemeExposure=record['priorThemeExposure'],
                  priorInputs=record['priorInputs'],lexicalOverlap=record['lexicalOverlap'],sources=sources,proofs=files,
                  operations=info['operations'],families=dict(sorted(families.items())),summary=info,
                  rows=histories,decisions=info['decisions'],references=references)
    token = checked(out/'packs.json',document(result),check)
    print('Verified',info,token,flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest='action',required=True)
    sample = commands.add_parser('probe')
    sample.add_argument('index',type=int)
    sample.add_argument('tag')
    sample.add_argument('--folder',help='Optional isolated raw replay under runs/rounds131')
    commands.add_parser('collect').add_argument('--verify',action='store_true')
    build = commands.add_parser('pack',aliases=['groups'])
    build.add_argument('first',type=int,nargs='?',default=0)
    build.add_argument('stride',type=int,nargs='?',default=1)
    commands.add_parser('summary',aliases=['check']).add_argument('--verify',action='store_true')
    args = cli.parse_args()
    if args.action=='probe':
        return probe(args.index,args.tag,args.folder)
    if args.action=='collect':
        return collect(check=args.verify)
    record,menu = inputs(),menu_from_control()
    if args.action in ('summary','check'):
        aggregate(record,menu,args.verify)
    else:
        assert 0<=args.first<args.stride<=len(shards)
        for slug in shards[args.first::args.stride]:
            group(slug,record,menu)


if __name__=='__main__':
    main()
