"""Replay authenticated training rows in bounded batches, preserving every signed index."""
from argparse import ArgumentParser
from collections import Counter
from subprocess import Popen,PIPE
from input import (here,runs,encode,json,digest,read,selection,manifest,selected,messages,
                   subpath,root,menu_hash,sha,token)
from inventory import save,compress,folder

def methods():
    scripts=['run.py','input.py','earlier.mjs','exchanges.py','runtime.mjs','replay.mjs','inventory.py',
      '../preflight149/evidence.mjs','../rounds131/transaction.mjs','../spans132/prepare.py',
      '../restore147/linebreaks.mjs','../spans132/align.mjs','../position133/runtime.mjs',
      '../live55/world.mjs','../../../models/common/space.mjs','../../../models/common/training/translate.mjs']
    return {n:digest(here/n)for n in scripts}

def summary(rows):
    n=Counter()
    distribution=Counter()
    errors=Counter()
    operations=Counter()
    for r in rows:
        n['rows']+=1
        distribution[r['stage']]+=1
        if 'issue' in r:errors[r['stage']+'/'+r['issue']]+=1
        if 'projection' in r:
            n['projected']+=1
            for k in ['old','current','mapped']:n[k]+=r['projection'][k]
            n['allOriginalOffered']+=r['projection']['old']==r['projection']['mapped']
        if r.get('prefix')==r.get('original') and 'prefix'in r:n['matchingInput']+=1
        if r.get('baseline',{}).get('final')==r.get('full') and 'baseline'in r:n['matchingExecution']+=1
        if 'renderChanged'in r:n['presentationChanged']+=r['renderChanged']
        if 'ancestor'in r:n['ancestorIndexChanged']+=r['ancestor']['changed']
        if r['stage']=='verified':
            n['verified']+=1
            n['changedPrefix']+=r['current']['prefix']!=r['baseline'].get('prefix',r['prefix'])
            n['verifiedOriginalOffers']+=r['current']['addresses']
            n['verifiedNewOffers']+=r['current']['current']
            n['verifiedMoved']+=r['current']['moved']
            n['verifiedCalls']+=r['current']['steps']-1
            n['changedParameters']+=r['mapping']['changed']
            n['longest']=max(n['longest'],r['current']['positions'])
            operations.update(r['ops'])
    return dict(counts=n,stages=distribution,errors=errors,operations=operations)

def chosen(rows,probe):
    full=[r for r in rows if r['status']=='complete']
    if not probe:return full
    first={}
    for r in full:
        k=tuple(r[field]for field in ['history','plan','category','form','stepTag'])
        first.setdefault(k,r)
    return sorted(first.values(),key=lambda r:r['i'])

def batch(key,entry,ledger,proc,rows):
    def exchange(payload):
        proc.stdin.write(encode(payload)+b'\n')
        proc.stdin.flush()
        line=proc.stdout.readline()
        assert line,'Node worker failed'
        got=json.loads(line)
        assert len(payload)==len(got)
        for q,out in zip(payload,got,strict=True):
            r=q['entry']
            assert r['i']==out['i'] and out['gold']==r['gold'] and r['labels']==out['labels']
            out['ops']=r['ops']
            if out['stage']=='verified':
                assert out['original']==out['prefix'] and out['full']==out['baseline']['final']
                assert [t[1]for t in out['remapped']]==[t[1]for t in q['targets']]
                assert out['remapped'][-1][1]==0 and out['current']['target']==token(out['remapped'])
                assert not r['masks']
            yield out
    work=[]
    for q in messages(key,entry,rows,ledger):
        work.append(q)
        if len(work)==12:
            yield from exchange(work)
            work=[]
    if work:yield from exchange(work)

def run(options):
    ledger=manifest()
    path=folder(options.tag)
    assert options.tag!='a'
    lanes=options.lanes
    lane=options.lane
    assert 0<=lane<lanes
    keys=list(ledger['packs'])
    if options.probe:
        assert lanes==1
        # The first observed pack for each source shape, plus every untried
        # action family, selected before the replay. Complete runs use all.
        chosen_keys=[]
        seen=set()
        for key in keys:
            entry=ledger['packs'][key]
            categories={c for c in entry['counts']['combinations'] if c.startswith('complete/')}
            if categories-seen or key.endswith(('pairs39-00','name39-balanced','renames','drawPlans38','stories35-scene')):
                seen.update(categories)
                chosen_keys.append(key)
        keys=chosen_keys
    groups=sorted(keys,key=lambda k:-ledger['packs'][k]['counts']['complete']['rows'])
    schedules=[[]for _ in range(lanes)]
    costs=[0]*lanes
    for key in groups:
        worker=min(range(lanes),key=lambda j:costs[j])
        schedules[worker].append(key)
        costs[worker]+=ledger['packs'][key]['counts']['complete']['rows']+1
    code=methods()
    bodies={}
    header=read(runs/keys[0]/'input4.json')['menu']
    assert sha(json.dumps(header,sort_keys=True).encode())==menu_hash
    with Popen(['node',here/'replay.mjs'],stdin=PIPE,stdout=PIPE)as worker:
        start=worker.stdout.readline()
        assert start,'Runtime startup failed'
        active=json.loads(start)
        for field in ('ops','slots','positions','constants','bins'):assert active[field]==header[field],field
        for key in schedules[lane]:
            proof=ledger['packs'][key]
            rows=selected(key,proof)
            original=chosen(rows,options.probe)
            name=path/key/'replay.jsonl.gz'
            result=list(batch(key,proof,ledger,worker,original))
            assert [r['i']for r in result]==[r['i']for r in original]
            if not options.probe:
                complete={r['i']:r for r in result}
                result=[complete[r['i']]if r['status']=='complete' else
                    dict(i=r['i'],status=r['status'],category=r['category'],source=r['line'],gold=r['gold'],
                         ops=r['ops'],stage='unchanged',issue=r['status']) for r in rows]
            entry=bodies[key]=dict(inventory=proof['inventory'],data=save(name,compress(result)),**summary(result))
            print(key,entry['counts'],entry['errors'].most_common(4),flush=True)
        worker.stdin.close()
        assert worker.wait()==0
    body=dict(selection=selection,code=code,probe=options.probe,lanes=lanes,lane=lane,runtime=active,packs=bodies)
    print(save(path/('lane-'+str(lane)+'.json'),encode(body)+b'\n'))

if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('lane',type=int,nargs='?',default=0)
    cli.add_argument('lanes',type=int,nargs='?',default=1)
    cli.add_argument('--probe',action='store_true')
    run(cli.parse_args())
