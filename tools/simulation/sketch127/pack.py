"""Verify intact sketches, collect training families and pack the unchanged input4 menu."""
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
from paths100.pack import encode, pins as original_pins, summary
from quantity100.patch import seed

stage = 'sketch127'
control = logs/'paths100/schedule.json'
control_hash = 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'
plan_manifest = 'b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809'
writer_manifest = 'b391f5daa84d70bf8a8b8822cd70d5b68ea0e3457e24965a3ff1c18d9b82a15b'
campaigns = [author+stage for author in ('opus','sonnet','haiku')]
shards = tuple(f'{stage}-{i}' for i in range(5))
source, assigned = blend.data/stage, blend.data/'backward31/subscription'
work, out = runs/stage, logs/stage
collection = out/'collection.json'
packets = 96


def pins():
    local = [here/'pack.py',here.parent/'quantity100/patch.py',here.parent/'paths100/collect.py']
    return {**original_pins(), **common.implementation(),
            **{p.relative_to(root).as_posix():digest(p) for p in local}}


def shard(parent):
    return shards[int(sha(parent.encode())[:8],16)//5%len(shards)]


def receipts(parts):
    script = """
import {registry} from './tools/simulation/sketch127/intake.mjs'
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


def metadata():
    assert digest(control)==control_hash
    assert digest(source/'manifest.json')==plan_manifest
    assert digest(source/'writers.json')==writer_manifest
    m,w = read(source/'manifest.json'),read(source/'writers.json')
    assert m['forced'] and not m['policyInference'] and m['stage']==stage and not m['preview']
    assert w['manifest']==plan_manifest and w['script']==digest(here/'assign.mjs')
    verify_files(source,m['files'])
    verify_files(here,m['own'])
    for name,checksum in m['dependencies'].items():
        path = blend.data/'lookup41/plans45.jsonl.gz' if name=='lookup41' else here.parent/'pairs96'/name
        assert digest(path)==checksum
    for name,checksum in w['files'].items():
        assert digest((assigned if '/' in name else source)/name)==checksum
    roster = read(source/'roster.json')
    eligible,prior = common.themes(roster)
    for name,token in roster['checks'].items():
        assert digest(logs/name/'schedule.json')==token
    for name,entry in roster['archives'].items():
        assert digest(blend.data/name)==entry['sha256']
    earlier = {}
    for name in ('paths100','count104','rectangle108'):
        path = logs/name/'packs.json'
        parent = read(path)
        earlier[name] = digest(path)
        assert set(parent['excludedParents'])<=prior
        assert set(parent['developmentParents'])=={k for k in eligible if fold(k)=='development'}
        assert not {k for k in parent['families'] if fold(k)!='train'}
    raw = gzip.decompress((source/'plans.jsonl.gz').read_bytes())
    assert sha(raw)==w['plans']==read(source/'allocation.json')['sha256']
    plans = list(map(json.loads,raw.splitlines()))
    entries = list(blend.lines(source/'assignments.jsonl'))
    assert len(entries)==len(plans)==100*packets and encoded(entries)==w['index']
    for i,(p,a) in enumerate(zip(plans,entries,strict=True)):
        parent = p['family']
        assert a==dict(id=p['id'],key=p['key'],family=parent,campaign=campaigns[i//100%3],part=i//300)
        assert p['id']==f'{stage}-{i:05d}' and p['fold']==fold(parent)==roster['folds'][parent]
        assert p['zone']==stage and p['split']=='train' and p['context']['kind']=='blank'
        assert p['context']['topic']==eligible[parent]['setting']
        assert not p['scene']['objects'] and not p['scene']['bars'] and not p['focus']
        assert len(p['trail'])==1 and p['trail'][0]['effect']==p['steps'][-1]['effect']
        assert p['key']==p['program']==encoded([p['scene'],p['focus'],[p['trail'][0]['calls']]])
    for key in ('id','program','semantic','arguments'):
        assert len({p[key] for p in plans})==len(plans)
    return entries,plans,prior,earlier


def check_row(p,r,say):
    assert r.get('say')==say and r['kind']=='blank'
    assert all(p[k]==r[k] for k in ('id','fold','program'))
    assert r['parent']==p['family'] and r['goals']==len(p['goals'])
    names = r.get('names',{})
    trace,marks = r['whole'],r['verified']
    assert marks['names']==names.get('complete',False)
    if not marks['whole']:
        assert r['phase'] and r['error']==trace['error']
        return
    assert marks['names'] and not r.get('error') and say==r['reading']['say'] and '|||' not in say
    step = p['trail'][0]
    common.verify_turn(p,step,trace,r['reading'],None,0)
    assert not trace['queries'] and names['first'] in ('assigned','reordered','uncertain')
    calls = trace['calls']
    nodes = [i for i,c in enumerate(calls) if c['type']=='tool.draw-node']
    labels = [s for g in p['goals'] for s in g['create']]
    assert len(nodes)==len(set(labels))==p['spec']['n']
    for i,item,label in zip(nodes,names['items'],labels,strict=True):
        assert item['call']==i and item['label']==label and item['pointer']==calls[i]['args']['name']
        assert item['exact'] and item['provenance'] and item['sources']
        assert item['address']==trace['targets'][i][2]>=0
    assert step['focus']==p['steps'][-1]['focus']
    assert all(c['type'] in ('tool.draw-node','tool.draw-set','tool.draw-arrow') for c in calls)


def rows(plans,restored,archive,reader,headers,tools):
    menu = menu_from_control()
    for packet in restored:
        i = packet['part']
        path = archive/f'part-{i}.json'
        h = read(path)
        assert all(h[k]==v for k,v in packet.items() if k!='items')
        assert h['records']==100 and h['reader']==reader and h['menu']==menu['dataset']
        assert h['menuFile']==digest(logs/'product38/menu.json') and h['control']==control_hash
        assert h['manifest']==plan_manifest and h['writers']==writer_manifest
        assert h['forced'] and not h['policyInference'] and h['probe']==(archive!=source/'replay')
        if not tools:
            tools.update(h['tools'])
            verify_files(root,tools)
        assert h['tools']==tools
        if packet.get('partial'):
            assert set(h['supplement'])=={'tools/simulation/'+k+'.mjs' for k in
                                         ['sketch127/intake','sketch127/incomplete','author38/partial']}
            verify_files(root,h['supplement'])
            assert h['supplement']['tools/simulation/author38/partial.mjs']==packet['decoder']
            assert h['counts']['read']<=packet['partial']['complete']
        else:
            assert 'supplement' not in h
        data = archive/f'part-{i}.jsonl.gz'
        assert digest(data)==h['compressed']
        raw = gzip.decompress(data.read_bytes())
        assert sha(raw)==h['raw']
        counts,errors,phases = Counter(),Counter(),Counter()
        for j,(r,say) in enumerate(zip(map(json.loads,raw.splitlines()),common.messages([packet]),strict=True)):
            p = plans[100*i+j]
            check_row(p,r,say)
            first = r.get('names',{}).get('first')
            stats = dict(attempts=1,read=bool(r.get('reading')),**r['verified'],
                         assigned=first=='assigned',reordered=first=='reordered',uncertain=first=='uncertain')
            counts.update(stats)
            if not r['verified']['whole']:
                phases[r['phase']]+=1
                errors[r['error']]+=1
            yield p,r,i,j,packet['writer'],h['sourceHash'],stats
        assert dict(counts)==h['counts'] and dict(errors)==h['errors'] and dict(phases)==h['phases']
        headers.append(dict(part=i,header=digest(path),compressed=h['compressed'],raw=h['raw'],
                            file=h['file'],claim=h['claim'],writer=h['writer'],request=h['request'],
                            sourceHash=h['sourceHash'],counts=h['counts']))


def collect(check=False,probe=None,tag=None,archive=None):
    base = read(control)
    entries,plans,prior,earlier = metadata()
    assert set(base['excludedParents'])<=prior
    parts = list(range(packets)) if probe is None else [probe]
    restored = receipts(parts)
    subset = [entries[t*100+j] for t in parts for j in range(100)]
    lock = common.overlap(subset,restored,prior)
    blocked = set(lock['excludeParents'])
    families = {a['family'] for a in subset}
    lock['priorExposure'] = Counter()
    if probe is None:
        for key in base['sources']:
            for t in blend.lines(runs/key/'input4.jsonl'):
                if t.get('parent') in families:
                    lock['priorExposure'][t['parent']]+=1
    headers,tools = [],{}
    scenes = {s:[] for s in (shards if probe is None else ['whole'])}
    totals,groups,labels = defaultdict(Counter),defaultdict(Counter),defaultdict(Counter)
    errors,ledger = Counter(),[]
    for p,r,i,j,writer,receipt,stats in rows(plans,restored,archive or source/'replay',base['reader'],headers,tools):
        parent,spec = p['family'],p['spec']
        role = 'quarantine' if parent in blocked else p['fold']
        first = r.get('names',{}).get('first')
        for group in (totals[role],totals['all'],groups[role+'/writer/'+writer]):
            group.update(stats)
        for key in ('n','voice','receiver','lower','topology','style','aside','suffix'):
            groups[f"{role}/{key}/{spec[key]}"].update(stats)
        degree = Counter(g[k] for g in p['goals'] if g['kind']=='relation' for k in ('from','to'))
        name_use = Counter()
        for n in r.get('names',{}).get('items',[]):
            if degree[n['label']]>1:
                name_use['single' if len(n['match'])==1 else 'repeated' if n['match'] else 'uncertain']+=1
        groups[f'{role}/first/{first}'].update(stats)
        groups[f"{role}/sharedOnce/{bool(name_use['single'])}"].update(stats)
        rec = dict(id=p['id'],parent=parent,goals=r['goals'],fold=p['fold'],role=role,quarantine=parent in blocked,
                   packet=i,index=j,writer=writer,receipt=receipt,program=p['key'],verified=r['verified'],
                   first=first,sharedNames=name_use,phase=r.get('phase'),error=r.get('error'),spec=spec)
        if r['verified']['whole']:
            t = r['whole']
            if role!='quarantine':
                labels[role][sha(blend.normalized(r['reading']['say']).encode())]+=1
            if role=='train':
                row = dict(t['result'],id=p['id']+'-whole-0',situation=p['id'],parent=parent,split='train',
                           fold=p['fold'],kind='whole',writer=writer,packet=i,packetIndex=j,turn=0,isFinal=True,
                           program=p['key'],receipt=receipt,history=[],context=t['context'],targets=t['targets'],
                           goals=r['goals'],names=r['names']['items'])
                scenes[shard(parent) if probe is None else 'whole'].append(row)
        else:
            errors[r['phase']+'/'+r['error']]+=1
        ledger.append(rec)
    assert len(ledger)==100*len(parts) and len(headers)==len(parts)
    assert totals['all']['whole']+sum(errors.values())==len(ledger)
    assert sum(map(len,scenes.values()))==totals['train']['whole']
    shared = labels['train'].keys() & labels['development'].keys()
    lock['internalOverlap'] = dict(distinct=len(shared),train=sum(labels['train'][s] for s in shared),
                                   development=sum(labels['development'][s] for s in shared))
    dest = work if probe is None else work/('probe-pack-'+tag)
    output = {}
    for k,records in scenes.items():
        path = runs/k/'scene.jsonl' if probe is None else dest/'whole.jsonl'
        ops = Counter(c['type'] for row in records for c in row['calls'])
        ops['STOP'] = len(records)
        output[k] = dict(accepted=checked(path,b''.join(map(line,records)),check),rows=len(records),
                         families=len({q['parent'] for q in records}),lane='whole',
                         operations=ops,decisions=ops.total())
    overlap = checked(dest/'overlap.json',document(lock),check)
    history = checked(dest/'ledger.jsonl.gz',gzip.compress(b''.join(map(line,ledger)),mtime=0),check)
    selection = dict(stage=stage,probe=probe,control=control_hash,reader=base['reader'],menu=base['menu'],
                  attempts=len(ledger),plans=plan_manifest,writers=writer_manifest,tools=tools,packets=headers,
                  shards=output,source=digest(here/'pack.py'),forced=True,policyInference=False,overlap=overlap,
                  ledger=history,counts=totals,byType=groups,errors=errors,publicHits=len(lock['hits']),
                  internalOverlap=lock['internalOverlap'],earlier=earlier,excludedParents=sorted(prior|blocked),
                  developmentParents=sorted(p for p in families if fold(p)=='development'),
                  inheritedTrainingRows=sum(lock['priorExposure'].values()))
    token = checked(collection if probe is None else dest/'collection.json',document(selection),check)
    print('Verified',selection['attempts'],'train',totals['train'],'all',totals['all'],token,flush=True)
    if shared:
        raise ValueError('Cross-fold wording overlap retained in ledger. Review before packing.')
    return selection


def inputs():
    record = read(collection)
    assert record['stage']==stage and record['probe'] is None and record['forced'] and not record['policyInference']
    base = read(control)
    assert record['control']==control_hash==digest(control) and record['reader']==base['reader']
    assert record['menu']==base['menu'] and record['source']==digest(here/'pack.py')
    assert record['plans']==plan_manifest==digest(source/'manifest.json')
    assert record['writers']==writer_manifest==digest(source/'writers.json')
    assert record['attempts']==100*packets and len(record['packets'])==packets
    assert tuple(record['shards'])==shards and record['internalOverlap']['distinct']==0
    verify_files(root,record['tools'])
    for i,h in enumerate(record['packets']):
        assert h['part']==i
        assert h['header']==digest(source/f'replay/part-{i}.json')
        assert h['compressed']==digest(source/f'replay/part-{i}.jsonl.gz')
        writer = assigned/campaigns[i%3]
        assert h['file']==digest(writer/f'part-{i//3}.jsonl')
        assert h['claim']==digest(writer/f'sent-{i//3}.json')
    return record


def lock_for(record,location,slug):
    assert digest(location/'overlap.json')==record['overlap']
    assert digest(location/'ledger.jsonl.gz')==record['ledger']
    lock = read(location/'overlap.json')
    assert set(record['excludedParents'])==set(lock['prior'])|set(lock['excludeParents'])
    spec = record['shards'][slug]
    return dict(rows=spec['rows'],accepted=spec['accepted'],alreadyFiltered=True,reader=record['reader'],
                development={'cases/'+k:v for k,v in lock['files'].items()},
                excludeParents=sorted(set(record['excludedParents']+record['developmentParents'])),
                familyAudit=record['overlap'],ledger=record['ledger'],
                committedHistory=digest(here.parent/'paths100/recorded.mjs'),
                collection=digest(collection if record['probe'] is None else location/'collection.json'))


def verify_level(row,block,symbols,menu,atoms,sizes,positions):
    """Check original SOP name slots and the handles used by each directed edge."""
    constants = menu['constants']

    def field(address,kind,origin,key,label):
        index = int(address)-constants
        assert 0<=index<len(symbols)
        code = symbols[index]
        start = positions[code]
        f = atoms[start:start+sizes[code]]
        assert f[0].tolist()==[seed('rtype'),seed('v'+kind)]
        assert f[1].tolist()==[seed('rsource'),seed('v'+origin)]
        role = seed('r'+json.dumps([kind,key,'str',0],separators=(',',':')))
        assert [f[j+1].tolist() for j in range(3,len(f),2) if f[j,0]==role]==[
            [seed('rvalue'),seed('v'+label)]]

    labels,positions_by_id = {},{}
    for n,item in enumerate(row['names'],1):
        i = item['call']
        assert row['calls'][i]['type']=='tool.draw-node'
        assert item['address']==block[i,3]
        assert item['address']-constants < block[0,1]
        field(item['address'],'vm.value','input','text',item['label'])
        key = 'obj'+str(n)
        labels[key] = item['label']
        # Each handle must have been introduced after its own call in
        # this request, before the next marker, and in no other segment.
        positions_by_id[key] = range(int(block[i,1])+1,int(block[i+1,1]))
    bound = {}
    for call,step in zip(row['calls'],block[:-1],strict=True):
        for j,k in enumerate(menu['slots'][step[2]]):
            if k not in ('from','to','target'):
                continue
            ref,address = call['args'][k],int(step[3+j])
            assert address-constants in positions_by_id[ref]
            assert bound.setdefault(ref,address)==address
            field(address,'draw.node','execution','label',labels[ref])
    assert set(bound)==set(labels) and len(set(bound.values()))==len(labels)


def inspect(scene,path,menu,lock,spec,slug=None):
    assert digest(scene)==lock['accepted'] and read(path/'overlap.json')==lock
    meta,gold,stops = blend.packed(path,menu)
    assert meta['rows']==lock['rows'] and meta['accepted']==lock['accepted']
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    vocab = read(logs/'coverage/classes.json')
    classes,constants = vocab['classes'],vocab['catalog']
    assert len(constants)==menu['constants'] and vocab['dataset']==menu['dataset']
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        wire,types,memory,lens,atoms,sizes = (z[k] for k in ('wire','types','memory','lens','atoms','sizes'))
        starts = np.r_[0,lens.cumsum()]
        positions = np.cumsum(sizes)-sizes
        assert len(memory)==len(lens) and starts[-1]==len(wire)
    ops,writers,families = Counter(),Counter(),Counter()
    previous,situations = -1,0
    pairs = zip(blend.lines(scene),blend.lines(path/'input4.jsonl'),strict=True)
    for i,(row,trace) in enumerate(pairs):
        assert row['parent'] not in lock['excludeParents'] and row['fold']==fold(row['parent'])=='train'
        if slug:
            assert slug==shard(row['parent'])
        pointer = row['packet']*100+row['packetIndex']
        assert row['situation']==f'{stage}-{pointer:05d}' and row['kind']==spec['lane']=='whole'
        assert row['isFinal'] and not row['history'] and row['goals']>=2
        assert previous<pointer
        previous = pointer
        situations+=1
        block = gold[stops[i]:stops[i+1]]
        ops.update(verify_row(row,trace,block,menu,[]))
        assert memory[i]==trace['context']['world']
        symbols = wire[starts[i]:starts[i+1]]
        local = types[symbols]
        verify_level(row,block,symbols,menu,atoms,sizes,positions)
        for number,limit,code,*args in block:
            assert number==i and 0<=limit<len(local)
            slots = menu['slots'][code]
            assert all(n==-1 for n in args[len(slots):])
            for slot,address in enumerate(args[:len(slots)]):
                assert 0<=address<len(constants)+limit
                kind = classes.index(constants[address]['type']) if address<len(constants) else local[address-len(constants)]
                assert menu['domain'][code][slot][kind],(slug,i,code,slot,kind)
        families[row['parent']]+=1
        writers[row['writer']]+=1
    assert len(families)==meta['parents']==spec['families'] and writers==meta['writer']
    assert meta['withHistory']==0 and situations==ops['STOP']==meta['rows']
    assert spec['operations']==ops and spec['decisions']==meta['decisions']
    return dict(operations=ops,writers=writers,families=families,situations=situations,withHistory=0)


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
    lock = lock_for(record,location,'whole')
    path = location/'encoded'
    scene = location/'whole.jsonl'
    pack(scene,path,lock)
    proof = inspect(scene,path,menu_from_control(),lock,record['shards']['whole'])
    checked(path/'proof.json',document(dict(proof,implementation=pins())))
    print('Probe verified',proof['operations'],flush=True)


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
    proofs = []
    for slug in shards:
        path = runs/'mass38'/slug
        proof = proof_for(slug,path,record,menu)
        assert proof==read(path/'proof.json')
        proofs.append(proof)
    with gzip.open(work/'ledger.jsonl.gz') as stream:
        ledger = list(map(json.loads,stream))
    combined = summary(proofs,record,ledger)
    assert combined['summary']['attempts']==len(ledger)==record['attempts']==packets*100
    assert combined['rows']==record['counts']['train']['whole']
    result = dict(combined,source=stage,stage=stage,zone=stage,control=record['control'],menu=record['menu'],
                  reader=record['reader'],header=blend.original_menu,collection=digest(collection),
                  counts=record['counts'],packing=pins(),shards=record['shards'],overlap=record['overlap'],
                  coverage=record['ledger'],excludedParents=record['excludedParents'],
                  developmentParents=record['developmentParents'],inheritedTrainingRows=record['inheritedTrainingRows'])
    token = checked(out/'packs.json',document(result),check)
    print('Verified',result['summary'],token,flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest='action',required=True)
    sample = commands.add_parser('probe')
    sample.add_argument('index',type=int)
    sample.add_argument('tag')
    sample.add_argument('--folder',help='Optional isolated raw replay under runs/sketch127')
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
