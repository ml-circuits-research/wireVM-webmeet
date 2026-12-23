"""Restore unavailable positions by validating original SOP against its own training turn."""
from argparse import ArgumentParser
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
from subprocess import Popen,PIPE
import gzip
import json
import sys

here=Path(__file__).resolve().parent
sys.path[:0]=[str(here.parent/'spans132'),str(here.parent)]
from sources import (catalogue,root,runs,subpath,digest,pack,read,save,archive_hash,
                     identifier,hashes,encode,methods as original)
from prepare import current_keys,columns,dimensions,empty
from edges143.prepare import pins as previous, sources

version='validated-source-order.v1'


def methods():
    nlu=root.parent/'soplang-nlu'
    files=[here/'restore.py',here/'recover.mjs',here.parent/'spans132/align.mjs']
    files+=[nlu/p for p in ('lib/source-order.mjs','lib/syntax.mjs','lib/literal-spans.mjs',
                             'lib/schema.mjs','schemas/syntax/schema.sop','schemas/core/schema.sop')]
    return {**{'wireVM-webmeet/'+k:v for k,v in original().items()},
            **{str(p.relative_to(root.parent)):digest(p) for p in files}}


def select(records):
    _,entries,_,words,files=catalogue()
    # The frozen training-only source ledger already rejects ambiguous
    # surface variants. No alternative is chosen based on an expected tool.
    wanted=defaultdict(lambda:defaultdict(list))
    missing=Counter()
    for k in records:
        match=words[k]
        p=runs/'blank126/b/words'/match['file']
        assert digest(p)==match['data']
        trace=runs/k/'input4.jsonl'
        assert digest(trace)==entries[k]['trace']
        with gzip.open(p) as data,trace.open('rb') as rows:
            for i,(link,item) in enumerate(zip(map(json.loads,data),map(json.loads,rows),strict=True)):
                assert link['i']==i and link['syntax']==identifier(item)
                if link['ordered']!='unknown':continue
                missing[k]+=1
                name,index,*parts=link['source']
                assert name in files and len(parts) in (0,2)
                wanted[name][index].append((k,i,parts,link))
    found=defaultdict(dict)
    for name,lines in wanted.items():
        path=subpath(root.parent,name)
        assert digest(path)==files[name]
        with (gzip.open if path.suffix=='.gz' else open)(path,'rb') as f:
            for j,line in enumerate(f):
                if j not in lines:continue
                entry=json.loads(line)
                choices=entry if isinstance(entry,list) else entry.get('commands',[entry])
                for k,i,parts,link in lines[j]:
                    which,turn=parts or (0,0)
                    case=choices[which]
                    assert case['split']=='train' and case.get('accepted',True)
                    now=case['turns'][turn] if isinstance(case.get('turns'),list) else case
                    assert now.get('split','train')=='train' and link['syntax'] in hashes(now['syntax'])
                    text=now.get('say',now.get('text'))
                    if 'text' in link:assert sha256(text.encode()).hexdigest()==link['text']
                    assert i not in found[k]
                    found[k][i]={'text':text,'sop':now['syntax']}
    assert {k:len(v) for k,v in found.items()}==missing
    return found,{k:files[k] for k in wanted}


def recover(proc,items,bins):
    for j in range(0,len(items),32):
        group=items[j:j+32]
        proc.stdin.write(encode(dict(bins=bins,rows=group))+b'\n')
        proc.stdin.flush()
        line=proc.stdout.readline()
        assert line,'SOP validator stopped'
        out=json.loads(line)
        assert len(group)==len(out)
        yield from out


def restore(proc,k,old,rows,directory):
    menu,a,proof=pack(k,catalogue()[1][k],columns)
    assert proof['packed']==old['packed']
    keys=list(current_keys(a,menu['constants']))
    file=sources/old['file']
    assert digest(file)==old['coordinates']
    with gzip.open(file) as f:
        values=list(map(json.loads,f))
    assert list(sorted(rows))==[i for i,row in enumerate(values) if row==empty]
    assert len(values)==len(keys)==proof['rows']
    indices=sorted(rows)
    batch=[dict(**rows[i],keys=keys[i]) for i in indices]
    counts=Counter()
    audit=[]
    for i,response in zip(indices,recover(proc,batch,menu['bins']),strict=True):
        status=response['result']
        counts[status]+=1
        if status=='complete':
            x=response.pop('data')
            dimensions(x,keys[i])
            assert x['length'] and len(x['spans'])==len(keys[i])
            values[i]=x
            counts['addresses']+=len(keys[i])
        audit.append(dict(i=i,**response))
    def write(relative,values):
        return save(directory/relative,gzip.compress(b''.join(encode(row)+b'\n' for row in values),
                                                        compresslevel=3,mtime=0))
    log=write(k+'/recovery.jsonl.gz',audit)
    coords=write(old['file'],values)
    return dict(file=old['file'],rows=len(values),packed=old['packed'],previous=old['coordinates'],
                coordinates=coords,missing=len(rows),counts=dict(counts),recovery=log)


def run(tag):
    assert tag.isalnum()
    original=sources/'paths100.json'
    assert digest(original)==previous['paths100']
    prior=read(original)['packs']
    code=methods()
    directory=runs/'restore147'/tag
    found,files=select(prior)
    print(len(found),'missing packs',sum(map(len,found.values())),'rows',flush=True)
    packs={}
    counts=Counter()
    with Popen(['node',here/'recover.mjs'],stdin=PIPE,stdout=PIPE) as proc:
        for k,rows in found.items():
            packs[k]=restore(proc,k,prior[k],rows,directory)
            counts.update(packs[k]['counts'])
            print(k,packs[k]['missing'],packs[k]['counts'],flush=True)
        proc.stdin.close()
        assert proc.wait()==0
    assert methods()==code
    doc=dict(version=version,archive=archive_hash,control=previous['paths100'],methods=code,
             sources=files,packs=packs,counts=counts,missing=sum(map(len,found.values())))
    print(save(directory/'manifest.json',encode(doc)+b'\n'),counts)


if __name__=='__main__':
    arg=ArgumentParser()
    arg.add_argument('tag')
    run(arg.parse_args().tag)
