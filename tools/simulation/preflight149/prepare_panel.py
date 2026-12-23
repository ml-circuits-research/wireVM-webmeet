"""Read only the frozen train rows. Keep the comparison arrays away from the reader."""
from collections import defaultdict
from hashlib import sha256
import gzip
import json
from pathlib import Path
import sys
import numpy as np

from sample import (area,study,digest,read,code,encode,save,token,catalogue,coordinates,
                    recovery,runs,sources,identifier)
from sources import root,lineage,subpath,hashes
from prepare import columns,current_keys
from edges143.prepare import dest as edge_root,methods as edge_methods
from position133.prepare import dest as position_root,methods as position_methods

sample_sha='20281631fde5b8722f458d2de5610bc14e84fc55b83fe425ac391a73b93d2eec'
positions_sha='e8a1cb6de93d9e9d067ad314ea85b969f2e616b78fc26990605c104cc3a9b7ef'
physical_sha='3cfa8007af93f4d180dca0d6772f493e0c29083772171a0ba133490171b5b8d1'
sha=lambda b:sha256(b).hexdigest()

def train_source(raw,sel):
    data=json.loads(raw)
    _,_,*parts=sel['location']
    which,t=parts or (0,0)
    choices=data if isinstance(data,list) else data.get('commands',[data])
    case=choices[which]
    assert case['split']=='train' and case.get('accepted',True)
    row=case['turns'][t] if isinstance(case.get('turns'),list) else case
    assert row.get('split','train')=='train' and row.get('fold','train')=='train'
    assert sel['syntax'] in hashes(row['syntax'])
    if sel['id'] and row.get('id'):assert sel['id']==row['id']
    assert not row.get('initialQuestion')
    assert bool(row.get('history'))==sel['features']['history']
    assert bool(row.get('sourceOrder'))==bool(not sel['restore'])
    assert ('scene'in row)!=('initial_world'in row)
    # No current action, answer, next state or expected order in the worker input.
    prompt=dict(rank=sel['rank'],text=row.get('say',row.get('text')))
    for k in ('scene','focus','pending','initial_world','history'):
        if k in row:prompt[k]=row[k]
    assert isinstance(prompt['text'],str) and prompt['text'].strip()
    ref=dict(rank=sel['rank'],text=sha(prompt['text'].encode()),source=sha(raw),syntax=row['syntax'],
             order=row.get('sourceOrder'),priorStart=row.get('expectedStart'))
    return prompt,ref

def archived(path,index,wanted):
    assert digest(path)==index
    with path.open('rb') as f:
        return {i:line for i,line in enumerate(f) if i in wanted}

def array_file(parent,key,meta,known,check,receipt):
    path=parent/'a'/key
    proof=read(path/'proof.json')
    assert proof['methods']==check(),path
    for field in ('coordinates','packed','rows'):assert proof[field]==meta[field]
    if known is not None:
        for k,v in known.items():
            if k in proof:assert proof[k]==v
        assert known['cache']==proof['cache']
    assert digest(path/'arrays.npz')==proof['cache']
    receipt[parent.name]=dict(proof=digest(path/'proof.json'),cache=proof['cache'])
    with np.load(path/'arrays.npz',allow_pickle=False) as f:
        return {k:f[k] for k in f.files}

def block(a,k,i):
    start,end=a[k+'_ptr'][i:i+2]
    return a[k][start:end]

def typed_reference(e,p,i,coords):
    addr,occ=block(e,'addr',i),block(e,'occ',i)
    assert addr.tolist()==[item[0] for item in coords['spans']]
    ranges=[(i,a,b) for i,(_,locs) in enumerate(coords['spans']) for a,b in locs]
    assert list(zip(*(occ[k].tolist() for k in ('index','a','b')),strict=True))==ranges
    t=int(e['step_ptr'][i])
    arrays={'edgeAddress':addr,'occurrences':occ}
    for k in ('dynamic','edge','alias'):arrays[k]=block(e,k,t)
    if p is not None:
        i0,i1=map(int,p['start'][t:t+2])
        j=int(p['lookup'][t])
        n=i1-i0
        assert n==len(addr) and p['addr'][j:j+n].tolist()==addr.tolist()
        for k in ('addr','tokens','static'):arrays[k]=p[k][j:j+n]
        arrays['prefix']=p['prefix'][i0:i1]
    return {k:[v.nbytes,sha(v.tobytes('C'))] for k,v in arrays.items()}

def physical(key,meta,tapes,receipt):
    p=runs/'rounds131/exposure'/sha(key.encode())
    assert digest(p.with_suffix('.json'))==tapes[key]
    audit=read(p.with_suffix('.json'))
    assert audit['key']==key and audit['metadata']==meta['header']
    for k in ('rows','trace','packed'):assert audit[k]==meta[k]
    data=p.with_suffix('.sha256').read_bytes()
    assert len(data)==32*audit['rows'] and sha(data)==audit['identity']
    receipt['packedPrefixes']=audit['identity']
    return data

def one_pack(key,meta,rows,tapes,positions,files):
    ids={r['row']:r for r in rows}
    assert len(ids)==len(rows)
    receipt={k:meta[k] for k in ('packed','header','trace','coordinates','rows')}
    grouped=defaultdict(dict)
    for r in rows:
        name,j,*_=r['location']
        assert j not in grouped[name]
        grouped[name][j]=r
    inputs={}
    for name,items in grouped.items():
        path=subpath(root.parent,name)
        if key.startswith('mass38/sketch127-'):
            expected=meta['accepted']
        else:expected=catalogue()[4][name]
        files[name]=expected
        for j,raw in archived(path,expected,items).items():
            row=items[j]
            inputs[row['row']]=train_source(raw,row)
    assert len(inputs)==len(rows)
    tape=physical(key,meta,tapes,receipt)
    pack=runs/key/'input4.npz'
    assert digest(pack)==meta['packed'] and digest(pack.with_suffix('.json'))==meta['header']
    header=read(pack.with_suffix('.json'))
    menu=header['menu']
    assert header['trace']==meta['trace']
    traces=archived(pack.with_suffix('.jsonl'),meta['trace'],ids)
    with np.load(pack,allow_pickle=False) as f:
        assert not np.any(f['dev']) and len(f['dev'])==meta['rows']
        arrays={k:f[k] for k in columns}
    offers={i:q for i,q in enumerate(current_keys(arrays,menu['constants'])) if i in ids}
    del arrays
    assert len(offers)==len(rows)
    tag=rows[0]['restore']
    path=sources/meta['file']
    assert digest(path)==meta['coordinates']
    if tag:
        previous=path
        path,states=recovery(tag,key,meta)
        with gzip.open(previous) as f:
            for i,line in enumerate(f):
                if i in ids:assert not json.loads(line)['length']
        receipt['restoration']=digest(path)
    e=array_file(edge_root,key,meta,None,edge_methods,receipt)
    p=None
    if key in positions:
        p=array_file(position_root,key,meta,positions[key],position_methods,receipt)
    else:assert key.startswith('mass38/sketch127-')
    with gzip.open(path) as f:
        for i,line in enumerate(f):
            if i not in ids:continue
            q,ref=inputs[i]
            trace=json.loads(traces[i])
            assert identifier(trace)==ids[i]['syntax']
            assert trace.get('id')==ids[i]['id']
            context=trace.get('context',trace)
            order=json.loads(line)
            assert encode(order)+b'\n'==line
            assert not tag or states[i]==ids[i]['features']['recovery']
            assert bool(order['length'])==(not tag or states[i]=='complete')
            reference=typed_reference(e,p,i,order) if not tag else None
            ref.update(coordinates=order,coordinateBytes=sha(line),offered=offers[i],arrays=reference,
                fingerprint=tape[32*i:32*i+32].hex(),before=trace.get('before'),
                context={k:context[k] for k in ['condition','history','turns','world']},
                constants=menu['constants'],bins=menu['bins'])
            assert ref['context']['condition']=='input4'
    return receipt,inputs

def prepare(out):
    assert digest(out/'sample.json')==sample_sha
    panel=read(out/'sample.json')
    assert panel['code']==code(panel['code'])
    pp=lineage/'position133/packs.json'
    assert digest(pp)==positions_sha
    positions=read(pp)['packs']
    path=lineage/'rounds131/collection.json'
    assert digest(path)==physical_sha
    tapes=read(path)['priorInputs']['shards']
    groups=defaultdict(list)
    for row in panel['rows']:groups[row['key']].append(row)
    cache=coordinates()
    inputs,targets,files,batches=[],[],{},{}
    for key,rows in groups.items():
        receipt,joined=one_pack(key,cache[key],rows,tapes,positions,files)
        batches[key]=receipt
        for r in rows:
            q,ref=joined[r['row']]
            assert q['rank']==ref['rank']==r['rank']
            inputs.append(q)
            targets.append(ref)
        print(key,len(rows),flush=True)
    assert [q['rank'] for q in inputs]==[s['rank'] for s in panel['rows']]
    def payload(name,rows):
        raw=b''.join(encode(q)+b'\n' for q in rows)
        b=gzip.compress(raw,compresslevel=5,mtime=0)
        return dict(compressed=save(out/name,b),bytes=len(b),raw=sha(raw))
    questions=payload('sources.jsonl.gz',inputs)
    reference=payload('expected.jsonl.gz',targets)
    meta=dict(study=study,sample=sample_sha,physical=physical_sha,position=positions_sha,
              code=code(['prepare_panel.py']),files=files,packs=batches,requests=questions,
              expected=reference,size=len(inputs))
    print(save(out/'panel.json',encode(meta)+b'\n'),meta['size'],questions['bytes'],reference['bytes'])

if __name__=='__main__':prepare(area(sys.argv[1]))
