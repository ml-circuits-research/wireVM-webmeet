"""Static supplemental census of flat exchange syntax. No model or tool execution."""
from argparse import ArgumentParser
from collections import Counter
import json
import subprocess

from common import (HERE, REGISTER, ROOT, RUNS, check, compact, digest, read, rows, sha, write_json, write_rows)
from prepare import EXCHANGE, exchanges, project


def audit(folder):
    assert folder.is_relative_to(RUNS/'long102')
    index=read(folder/'distribution.json')
    source=read(folder/'sources.json',index['raw']['sources.json'])
    for path in [HERE/'flat.py',HERE/'flat.mjs',HERE/'project.mjs',HERE/'prepare.py',ROOT/'models/common/training/translate.mjs',
                 ROOT/'wireVMTools/common/parser.mjs',ROOT/'wireVMTools/common/wires.mjs']:
        check(path,source.get(str(path.relative_to(ROOT.parent))))
    prior=rows(folder/'inventory.jsonl.gz',index['raw']['inventory.jsonl.gz'])
    pending=[r for r in prior if r['archive']==EXCHANGE and r['status']=='unknown']
    assert all(r['findings']==['not-a-circuit'] for r in pending)
    records=exchanges()
    items=[]
    for old in pending:
        candidates=records[old['storedSyntax']]
        assert [list(row[:3]) for row in candidates]==old['coords']
        ((say,syntax),)={(r[-2],r[-1]) for r in candidates}
        assert sha(say.encode())==old['originMessage'] and sha(syntax.encode())==old['storedSyntax']
        now={k:v for k,v in old.items() if k not in ('error','findings')}
        now['originalFailure']=[old['error'],old['findings']]
        items.append((now,dict(say=say,syntax=syntax)))
    stream=''.join(compact(r['syntax'])+'\n' for _,r in items)
    formatted=subprocess.run(['node',HERE/'flat.mjs'],input=stream.encode(),check=True,stdout=subprocess.PIPE)
    for (t,s),line in zip(items,formatted.stdout.splitlines(),strict=True):
        s['syntax']=json.loads(line)
        t['canonical']=sha(s['syntax'].encode())
    project(items)
    summary={}
    for kind in ('all','node','shape','copy'):
        eligible=[r for r,_ in items if kind=='all' or kind in r['operations']]
        summary[kind]=dict(rows=len(eligible),current=Counter(r['status'] for r in eligible),
                           remaining=Counter(x for r in eligible for x in r.get('findings',[])),
                           nameLoss=sum(r.get('nameLoss',0) for r in eligible))
        print(kind,summary[kind])
    archive=write_rows(folder/'flat.jsonl.gz',(r for r,_ in items))
    write_json(folder/'flat.json',dict(summary=summary,sources=REGISTER,archive=archive,policyInference=False))


if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('work')
    audit((ROOT/parser.parse_args().work).resolve())
