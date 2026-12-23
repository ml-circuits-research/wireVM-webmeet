"""Recheck only the failed JavaScript object comparison using the same typed calls."""
from argparse import ArgumentParser
from collections import Counter
import json
import subprocess

from common import HERE, ROOT, RUNS, REGISTER, read, rows, compact, digest, sha, check, write_json, write_rows
from detour import payload


def invoke(file,items):
    data=''.join(compact(obj)+'\n' for obj in items).encode()
    proc=subprocess.run(['node',str(check(HERE/file))],input=data,stdout=subprocess.PIPE,check=True)
    return list(map(json.loads,proc.stdout.splitlines()))


def followup(work):
    assert work.is_relative_to(RUNS/'long102')
    pin=read(work/'detour/detour.json')
    for file,token in pin['sources'].items():
        check(ROOT.parent/file,token)
    check(HERE/'detour_check.py')
    check(ROOT/'wireVMTools/common/vm.mjs')
    records={r['index']:r for r in rows(work/'detour/detour.jsonl.gz',pin['archive'])}
    sessions,nested,reader=payload(work)
    assert len(records)==575 and reader==pin['reader']
    assert sha(''.join(compact(case)+'\n' for case in sessions).encode())==pin['request']
    affected=[s for s in sessions if records[s['index']].get('error')=='Changed teaching calls']
    assert len(affected)==230
    missing=[q for r in affected for q in r['steps'] if q['calls'] is None]
    programs=invoke('normalize.mjs',[q['source']['calls'] for q in missing])
    for q,calls in zip(missing,programs,strict=True):
        if q['scheduled']:
            assert digest(calls)==q['before']==q['labels']
        q['calls']=calls
    assert all(r['steps'][-1]['labels']==r['labels'] for r in affected)
    revised=invoke('detour.mjs',affected)
    for request,updated in zip(affected,revised,strict=True):
        i=request['index']
        old=records[i]
        assert updated['index']==i and updated['labels']==old['labels']
        assert updated['reader']==reader and updated['withPrompt']==old['withPrompt']
        for previous,now in zip(old['proof'],updated['proof']):
            assert all(now[k]==v for k,v in previous.items()),('Changed evidence',i)
        if updated['status']=='verified':
            assert updated['unchangedProfile'] and len(updated['proof'])==request['turn']+1
        updated['adjudicatedFrom']=dict(status=old['status'],error=old['error'])
        records[i]=updated
    values=sorted(records.values(),key=lambda r:r['index'])
    eligible=[r for r in values if r['status']!='requiresNestedVisitorHistory']
    assert len(eligible)==558 and len(nested)==17
    pairs={}
    for r in eligible:
        pair=pairs.setdefault((r['session'],r['turn']),{})
        assert r['withPrompt'] not in pair
        pair[r['withPrompt']]=r
    comparison=Counter()
    for pair in pairs.values():
        a,b=pair[False],pair[True]
        assert a['labels']==b['labels']
        comparison[(a['status']+' / '+b['status'])]+=1
        if a['status']==b['status']=='verified':
            assert a['proof'][-1]['effect']==b['proof'][-1]['effect']
            assert a['proof'][-1]['focus']==b['proof'][-1]['focus']
    out=work/'typed-detour'
    archive=write_rows(out/'evidence.jsonl.gz',values)
    report=dict(original=pin['archive'],verifiedReader=reader,archive=archive,controls=len(eligible),pairs=len(pairs),
                unchanged=len(eligible)-len(revised),rechecked=len(revised),serializedPrograms=len(programs),
                counts=Counter(r['status'] for r in eligible),errors=Counter(r['error'] for r in eligible if 'error' in r),
                paired=comparison,nested=len(nested),trainingRows=0,policyInference=False)
    print(compact(report))
    write_json(out/'report.json',dict(**report,sources=REGISTER))


if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('work')
    followup((ROOT/p.parse_args().work).resolve())
