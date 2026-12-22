"""Encode and verify whole-family contrasts96 packs against the original blend86 header."""
import argparse
from collections import Counter, defaultdict
import gzip
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pairs96.collect import (archive,blend,checked,control,control_hash,digest,document,folder,here,
                             implementation,logs,read,root,runs,selection,sha,shard_count,source)


def pinned_code():
    code=[here/'pack.py',here.parent/'fit.py',here.parent/'fit31/prepare.py',here.parent/'fit31/encode.mjs',
          root/'tools/context/encode.mjs',root/'tools/context/fit.py',root/'models/common/encoder.mjs',
          root/'wireVMTools/common/policy-contract.mjs']
    return {p.relative_to(root).as_posix():digest(p) for p in code}


def verified_inputs():
    record=read(selection)
    assert record['stage']=='pairs96' and record['source']=='contrasts96'
    assert record['implementation']==implementation()
    assert digest(control)==record['control']==control_hash
    assert record['menu']==read(control)['menu']==digest(logs/'product38/menu.json')
    assert record['reader']==read(control)['reader']
    reader=record['reader']
    assert reader['bundle']==digest(root.parent/'soplang-nlu/portableLib/dist/soplang-nlu.mjs')
    assert reader['model']==digest(root.parent/'nlu-demo/docs/build/nlu/rvss.zip')
    assert digest(archive/'manifest.json')==record['replay']
    manifest=read(archive/'manifest.json')
    assert all(record[k]==manifest[k] for k in ('counts','reader','implementation','pairs'))
    for directory,items in [(source,manifest['sourceFiles']),(archive,manifest['files']),
                            (blend.data/'backward31/subscription/opuscontrasts96',manifest['writerFiles'])]:
        for name,token in items.items():
            assert digest(directory/name)==token,(directory,name)
    assert record['coverage']==digest(archive/'coverage.tsv')
    assert record['overlap']==digest(archive/'overlap.json')
    assert list(record['shards'])==[f'contrasts96-{i}' for i in range(shard_count)]
    lock=read(archive/'overlap.json')
    assert set(record['excludedParents'])==set(lock['excludeParents'])|set(read(control)['excludedParents'])
    assert set(lock['excludeParents'])=={r['family'] for r in lock['hits']}
    # A single pinned original header is sufficient. Check the complete object
    # again against each generated pack, including every argument mask.
    sample=runs/'mass38/connections86-0/input4.json'
    assert digest(sample)==read(control)['sources']['mass38/connections86-0']['metadata']
    menu=read(sample)['menu']
    assert record['header']==blend.original_menu==sha(json.dumps(menu,sort_keys=True).encode())
    assert 'currentSlots' not in menu
    return record,manifest,menu,lock


def lock_for(slug,record,overlap):
    group=record['shards'][slug]
    # Scenes are already filtered. Keep the complete list as a second guard
    # and for auditing against the full replay archive.
    return dict(accepted=group['accepted'],rows=group['rows'],excludeParents=overlap['excludeParents'],
                reservedParents=overlap['prior'],development={'cases/'+k:v for k,v in overlap['files'].items()},
                reader=record['reader'],collection=digest(selection),replay=record['replay'],
                familyAudit=record['overlap'],alreadyFiltered=True)


def program(row,trace,steps,menu):
    assert all(row[field]==trace[field] for field in ('id','parent','writer'))
    assert row['split']=='train' and row['isFinal'] and not row['history']
    assert row['sourceOrder'] and row['replySyntax'] and row['reply'] and row['syntax']
    assert not row.get('legacyReceipt') and not row.get('composeKnowledge')
    assert len(bytes.fromhex(row['expectedStart']))==len(bytes.fromhex(row['exchange']))==32
    assert trace['context']['condition']=='input4' and trace['turns']==trace['context']['history']==0
    assert not trace['context']['turns'] and not trace['excluded'] and not trace['candidates']
    assert trace['input']==blend.encoded(row['syntax']) and trace['after']==row['afterDigest']
    assert trace['before']==blend.encoded(row['scene'])
    assert trace['labels']==blend.encoded(row['calls']) and trace['prefix']==len(row['calls'])-1
    assert len(bytes.fromhex(trace['query']))==32 and 'relabel' not in trace
    operations=[menu['ops'][k] or 'STOP' for k in steps[:,2]]
    assert operations==[c['type'] for c in row['calls']]+['STOP']
    assert (trace['step'],trace['operation'])==tuple(steps[-2,1:3])
    assert np.all(steps[-1,3:]==-1)
    return operations


def inspect(slug,path,record,menu,overlap):
    requested=record['shards'][slug]
    scene=runs/slug/'scene.jsonl'
    assert digest(scene)==requested['accepted']
    assert read(path/'overlap.json')==lock_for(slug,record,overlap)
    meta,gold,stops=blend.packed(path,menu)
    assert meta['accepted']==requested['accepted'] and meta['rows']==requested['rows']
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    assert not meta['withHistory'] and meta['decisions']==requested['decisions']
    forbidden=set(overlap['excludeParents'])|set(overlap['prior'])
    kinds,authors,ops=Counter(),Counter(),Counter()
    family=set()
    vocabulary=read(logs/'coverage/classes.json')
    classes=vocabulary['classes']
    constants=vocabulary['catalog']
    assert len(constants)==menu['constants'] and vocabulary['dataset']==menu['dataset']
    with np.load(path/'input4.npz',allow_pickle=False) as array:
        wire,types,memory,lens=(array[k] for k in ('wire','types','memory','lens'))
        boundaries=np.r_[0,lens.cumsum()]
        assert len(memory)==len(lens) and boundaries[-1]==len(wire)
    stream=zip(blend.lines(scene),blend.lines(path/'input4.jsonl'),strict=True)
    for i,(row,trace) in enumerate(stream):
        assert row['parent'] not in forbidden
        block=gold[stops[i]:stops[i+1]]
        ops.update(program(row,trace,block,menu))
        assert memory[i]==trace['context']['world']
        local=types[wire[boundaries[i]:boundaries[i+1]]]
        for j,limit,code,*args in block:
            assert j==i and 0<=limit<=len(local)
            slots=menu['slots'][code]
            assert all(p==-1 for p in args[len(slots):])
            for slot,address in enumerate(args[:len(slots)]):
                assert 0<=address<len(constants)+limit
                kind=classes.index(constants[address]['type']) if address<len(constants) else local[address-len(constants)]
                assert menu['domain'][code][slot][kind],(slug,i,code,slot,kind)
        family.add(row['parent'])
        kinds[row['kind']]+=1
        authors[row['writer']]+=1
    assert kinds==requested['kinds'] and authors==meta['writer']
    assert ops==requested['operations'] and ops['STOP']==meta['rows']
    assert len(family)==meta['parents']==requested['families']
    key='mass38/'+slug
    entry=dict(rows=meta['rows'],trace=meta['trace'],accepted=meta['accepted'],packed=digest(path/'input4.npz'),
               overlap=meta['overlap'],metadata=digest(path/'input4.json'),encoder=meta['encoder'],
               writer='contrasts96',zone='P')
    return dict(key=key,entry=entry,authors=authors,operations=ops,kinds=kinds,collection=digest(selection),
                implementation=pinned_code(),families=sorted(family))


def group(slug,record,menu,overlap):
    dest=runs/'mass38'/slug
    if dest.exists():
        proof=inspect(slug,dest,record,menu,overlap)
        assert proof==read(dest/'proof.json')
        return
    from fit31.prepare import prepare
    assert not os.environ.get('RELABEL54')
    os.environ.update(WEBMEET_ACK='1',WEBMEET_ORDERED='1',WEBMEET_NOMINAL_SPANS='1',
                      WEBMEET_TARGETS='0',WEBMEET_ENDPOINTS='0',WEBMEET_SEGMENTS='0',
                      WEBMEET_CIRCUIT_REPLAY='0',WEBMEET_COMPOSE_KNOWLEDGE='1')
    pinned=pinned_code()
    scene=runs/slug/'scene.jsonl'
    with TemporaryDirectory(dir=dest.parent,prefix=slug+'.') as tmp:
        path=Path(tmp)/'pack'
        path.mkdir()
        checked(path/'overlap.json',document(lock_for(slug,record,overlap)))
        prepare('input4',scene,path,joint=True)
        proof=inspect(slug,path,record,menu,overlap)
        assert proof['implementation']==pinned
        checked(path/'proof.json',document(proof))
        path.rename(dest)
    print('Verified',slug,proof['entry']['rows'],proof['operations'],flush=True)


def training_index(manifest,overlap):
    """Reconcile every replay with the alternative ledger, including rejections."""
    pairs=list(map(json.loads,gzip.decompress((archive/'pairs.jsonl.gz').read_bytes()).splitlines()))
    expected={}
    seen=set()
    assert len(manifest['packets'])==70 and len(pairs)==3500
    for i,packet in enumerate(manifest['packets']):
        assert packet['packet']==i
        where=blend.data/'backward31/subscription'/packet['campaign']
        assert digest(where/f"part-{packet['part']}.jsonl")==packet['writerReceipt']
        assert digest(where/f"sent-{packet['part']}.json")==packet['dispatchClaim']
        raw=gzip.decompress((archive/f'contrast-{i}.jsonl.gz').read_bytes())
        assert sha(raw)==packet['raw']
        records=list(map(json.loads,raw.splitlines()))
        assert len(records)==100 and sum(t['accepted'] for t in records)==packet['verified']
        for j,t in enumerate(records):
            key=t['id']
            assert key not in seen and t['writer']==packet['writer']
            seen.add(key)
            pair=pairs[50*i+j//2]
            kind=['edit','remark'][j%2]
            assert pair['pair']==t['pair'] and pair['family']==t['parent'] and pair[kind]==t['accepted']
            assert pair[kind+'Id']==key and t['kind']==kind
            assert (pair['split']=='development')==(pair['family'] in overlap['excludeParents'])
            if t['accepted'] and pair['split']=='train':
                turn,=t['turns']
                expected[key]=(i,j,kind,t['writer'],t['parent'],pair['pair'],pair['cell'],pair['status'],
                               blend.turn_hash(turn))
    assert len(seen)==manifest['counts']['attempts'] and len(expected)==manifest['counts']['retained']
    return expected


def aggregate(record,manifest,menu,overlap,check=False):
    expected=training_index(manifest,overlap)
    sources,proofs,parents={},{},set()
    writers,operations,by_kind=Counter(),Counter(),Counter()
    counts=record['counts']
    by_family=defaultdict(Counter)
    seen=set()
    for slug in record['shards']:
        path=runs/'mass38'/slug
        proof=inspect(slug,path,record,menu,overlap)
        assert proof==read(path/'proof.json')
        assert not parents.intersection(proof['families'])
        parents.update(proof['families'])
        sources[proof['key']]=proof['entry']
        proofs[proof['key']]=digest(path/'proof.json')
        writers.update(proof['authors'])
        operations.update(proof['operations'])
        by_kind.update(proof['kinds'])
        previous=-1
        for row in blend.lines(runs/slug/'scene.jsonl'):
            assert row['id'] not in seen
            seen.add(row['id'])
            data=tuple(row[k] for k in ('packet','packetIndex','kind','writer','parent','pair','cell','pairStatus'))
            assert expected.pop(row['situation'])==(*data,blend.turn_hash(row))
            assert row['pairComplete']==(row['pairStatus']=='complete')
            position=row['packet']*100+row['packetIndex']
            assert previous<position
            previous=position
            by_family[row['parent']][row['kind']]+=1
    assert not expected and len(seen)==operations['STOP']==record['rows']==counts['retained']
    assert len(parents)==counts['families'] and by_kind==counts['byKind'] and operations==record['operations']
    assert writers.total()==len(seen)
    assert counts['attempts']==counts['verified']+counts['rejected']
    assert counts['verified']==counts['retained']+counts['reserved']
    summary=dict(attempts=counts['attempts'],verified=counts['verified'],situations=len(seen),
                 families=len(parents),turns=len(seen),decisions=operations.total(),withHistory=0,
                 operations=dict(sorted(operations.items())),writers=dict(sorted(writers.items())))
    out=dict(record,collection=digest(selection),sources=sources,proofs=proofs,zone='P',summary=summary,
             packing=pinned_code(),decisions=operations.total(),families=dict(sorted(by_family.items())))
    token=checked(folder/'packs.json',document(out),check)
    print('pairs96',len(seen),operations.total(),record['pairs'],token,flush=True)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cmd=cli.add_subparsers(dest='action',required=True)
    groups=cmd.add_parser('groups')
    groups.add_argument('first',type=int,nargs='?',default=0)
    groups.add_argument('stride',type=int,nargs='?',default=1)
    cmd.add_parser('check').add_argument('--verify',action='store_true')
    args=cli.parse_args()
    record,manifest,menu,overlap=verified_inputs()
    if args.action=='check':
        aggregate(record,manifest,menu,overlap,args.verify)
    else:
        assert 0<=args.first<args.stride<=shard_count
        for slug in list(record['shards'])[args.first::args.stride]:
            group(slug,record,menu,overlap)


if __name__=='__main__':
    main()
