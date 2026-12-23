"""Development replay of the verified whole blank subset of networks115."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import io
import json
import subprocess

import numpy as np

from sources import (archive,collection,development_code,digest,encode,folder,here,lineage,
                     read,root,runs,save,stage_data,validate)
from fit import pack,read as header
from sources import token as token_of


def verified(proof):
    _,packs,prior=stage_data()
    evidence=lineage/'paths100/collection.json'
    assert digest(evidence)==collection
    log=runs/'paths100/ledger.jsonl.gz'
    assert digest(log)==prior['outputs']['paths100/ledger.jsonl.gz']
    proof['ledger']=digest(log)
    parents=set(packs['developmentParents'])
    assert len(parents)==69
    proof['developmentFamilies']=sorted(parents)
    parts=defaultdict(list)
    total=accepted=0
    with gzip.open(log) as stream:
        for row in map(json.loads,stream):
            if row['parent'] not in parents:
                continue
            assert row['fold']=='development' and not row['quarantine']
            total+=1
            accepted+=int(row['verified']['whole'])
            if row['kind']=='blank':
                parts[row['packet']].append(row)
    assert total==2307 and accepted==2212
    proof['assigned']=sum(map(len,parts.values()))
    proof['unavailable']=[]
    for part,subset in sorted(parts.items()):
        info=prior['packets'][part]
        assert info['part']==part and info['stream'] in ('replay','recovered')
        path=archive/info['stream']/f'part-{part}.jsonl.gz'
        assert digest(path)==info['compressed']
        raw=gzip.decompress(path.read_bytes())
        assert sha256(raw).hexdigest()==info['raw']
        lines=raw.splitlines()
        assert len(lines)==100
        for item in subset:
            assert item['stream']==info['stream']
            line=lines[item['packetIndex']]
            r=json.loads(line)
            assert all(r[k]==item[k] for k in ('id','parent','program','verified'))
            if not r['verified']['whole']:
                proof['unavailable'].append(dict(id=r['id'],packet=part,offset=item['packetIndex'],
                                                 reason=r.get('error') or r['whole'].get('error','unverified')))
                continue
            t=r['whole']
            x=dict(t['result'],split='development',id=r['id']+'-whole-0',situation=r['id'],
                   kind='whole',parent=r['parent'],turn=0,writer=item['writer'],packet=part,
                   packetIndex=item['packetIndex'],history=[],program=item['program'],context=t['context'],
                   targets=t['targets'],receipt=sha256(line).hexdigest())
            assert not t['queries'] and t['calls']==x['calls'] and t['expectedStart']==x['expectedStart']
            assert all(x[k]==r['reading'][k] for k in ('say','syntax','sourceOrder'))
            validate(x,'development')
            yield x


def main():
    cli=ArgumentParser()
    cli.add_argument('tag')
    args=cli.parse_args()
    dst=folder(args.tag)/'development'
    proof=dict(fold='development',collection=collection,encoding=development_code(),
               forced=True,policy=False,newReadings=False,outputs={})
    data=list(verified(proof))
    assert len(data)==len(set(x['id'] for x in data)) and data
    proof['accepted']=len(data)
    proof['representedFamilies']=len({x['parent'] for x in data})
    assert proof['assigned']==proof['accepted']+len(proof['unavailable'])
    memory=[]
    with subprocess.Popen(['node',here/'development.mjs'],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as child:
        try:
            menu=header(child)
            reference=read(runs/'mass38/paths100-whole-0/input4.json')['menu']
            assert menu['config']==reference, {k:(token_of(menu['config'].get(k)),token_of(reference.get(k)))
                for k in menu['config'].keys()|reference.keys() if menu['config'].get(k)!=reference.get(k)}
            arrays=pack(child,menu,data,memory=memory,retain_atoms=True)
        finally:
            child.stdin.close()
        assert child.wait()==0
    # The generic codec allocates a zeroed marker. Mark all rows development
    # before publishing any data. There is no train-named path or schedule entry.
    arrays['dev'][:]=True
    assert arrays['dev'].all() and len(arrays['lens'])==len(data)==len(memory)
    assert arrays['gold'].tolist()==[[i,*v] for i,row in enumerate(data) for v in row['targets']]
    def write(name,blob):
        proof['outputs'][name]=save(dst/name,blob)
    write('scenes.jsonl.gz',gzip.compress(b''.join(encode(x)+b'\n' for x in data),mtime=0))
    body=io.BytesIO()
    np.savez_compressed(body,**arrays,memory=np.array(memory,dtype=np.int64))
    write('diagnostic.npz',body.getvalue())
    write('diagnostic.json',encode(dict(menu=reference,rows=len(data),fold='development'))+b'\n')
    assert proof['encoding']==development_code()
    print('visible development',proof['accepted'],'verified of',proof['assigned'],'assigned',
          save(dst/'proof.json',encode(proof)+b'\n'),flush=True)


if __name__=='__main__':
    main()
