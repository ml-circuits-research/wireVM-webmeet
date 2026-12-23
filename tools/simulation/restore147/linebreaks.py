"""Recheck only failures of the initial SOP validator. Never overwrite a receipt."""
from collections import Counter
import gzip
import json
from pathlib import Path
from subprocess import Popen,PIPE
import sys
from restore import (root,here,runs,read,digest,save,methods,pack,columns,current_keys,
                     dimensions,recover,select,encode,catalogue)

prior='3e8fc3ffe374dd50f501151851a9c20b43d853e7e866ee4aabc78ff843dc26b1'


def run(tag):
    old=runs/'restore147/a'
    assert digest(old/'manifest.json')==prior and tag.isalnum() and tag!='a'
    report=read(old/'manifest.json')
    assert report['methods']==methods()
    records=report['packs']
    out=runs/'restore147'/tag
    work={}
    for k,meta in records.items():
        if not meta['counts'].get('invalid'):continue
        p=old/k/'recovery.jsonl.gz'
        assert digest(p)==meta['recovery']
        with gzip.open(p) as f:
            work[k]=[q['i'] for q in map(json.loads,f) if q['result']=='invalid']
        assert len(work[k])==meta['counts']['invalid']
    found,files=select(work)
    assert all(report['sources'][k]==h for k,h in files.items())
    totals=Counter()
    packs={}
    with Popen(['node',here/'linebreaks.mjs'],stdin=PIPE,stdout=PIPE) as proc:
        for k,indices in work.items():
            oldmeta=records[k]
            menu,a,proof=pack(k,catalogue()[1][k],columns)
            assert proof['packed']==oldmeta['packed']
            keys=list(current_keys(a,menu['constants']))
            p=old/oldmeta['file']
            assert digest(p)==oldmeta['coordinates']
            with gzip.open(p) as f:
                values=list(map(json.loads,f))
            audit=[]
            counts=Counter()
            batch=[dict(**found[k][i],keys=keys[i]) for i in indices]
            for i,ans in zip(indices,recover(proc,batch,menu['bins']),strict=True):
                assert values[i]['length']==0
                status=ans['result']
                counts[status]+=1
                if status=='complete':
                    v=ans.pop('data')
                    dimensions(v,keys[i])
                    assert v['length'] and len(v['spans'])==len(keys[i])
                    values[i]=v
                    counts['addresses']+=len(keys[i])
                audit.append(dict(i=i,**ans))
            def write(relative,values):
                return save(out/relative,gzip.compress(b''.join(encode(v)+b'\n' for v in values),
                                                  compresslevel=3,mtime=0))
            recovery=write(k+'/recovery.jsonl.gz',audit)
            coords=write(oldmeta['file'],values)
            totals.update(counts)
            packs[k]=dict(file=oldmeta['file'],rows=len(values),packed=oldmeta['packed'],
                          previous=oldmeta['coordinates'],coordinates=coords,counts=counts,recovery=recovery)
    assert sum(map(len,work.values()))==report['counts']['invalid']
    paths=[here/'linebreaks.mjs',here/'linebreaks.py',root/'wireVMTools/common/parser.mjs']
    result=dict(first=prior,methods={str(p.relative_to(root.parent)):digest(p) for p in paths},
                packs=packs,counts=totals)
    print(save(out/'manifest.json',encode(result)+b'\n'),totals)


if __name__=='__main__':
    run(sys.argv[1])
