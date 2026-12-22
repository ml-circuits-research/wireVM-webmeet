"""Bind the 70 contrasts96 writer packets to their complete typed replay receipts."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import sys

here=Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0,str(here.parent))
from openings86 import blend
from twins88.pack import submissions, signature

root,runs,logs=blend.root,blend.runs,blend.logs
read,digest=blend.read,blend.digest
source=blend.data/'contrasts96'
archive=source/'replay'
folder=logs/'pairs96'
selection=folder/'collection.json'
control=logs/'blend86/schedule.json'
control_hash='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'
shard_count=5


def sha(body):
    return sha256(body).hexdigest()


def line(record):
    return (json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n').encode()


def lines(rows):
    return b''.join(line(r) for r in rows)


def document(record):
    return (json.dumps(record,ensure_ascii=False,indent=2)+'\n').encode()


def checked(path,body,check=False):
    if check or path.exists():
        assert path.read_bytes()==body,('Different frozen output',path)
    else:
        path.parent.mkdir(exist_ok=True,parents=True)
        with path.open('xb') as out:
            out.write(body)
    return sha(body)


def implementation():
    files=[here/'collect.py',here/'mentions.mjs',here/'roster.mjs',here/'assign.mjs']
    files.extend(here.parent/path for path in (
        'contrasts74/pack.py','contrasts74/replay.mjs','contrasts74/reader.mjs',
        'contrasts74/equivalent.mjs','openings86/blend.py','twins88/pack.py',
        'author38/submitted.mjs','author38/recover.mjs','author38/result.mjs'))
    return {p.relative_to(root).as_posix():digest(p) for p in files}


def verify_turn(trace,plan,say):
    """Check the prior execution. A lookup or property can use a newly offered
    equivalent literal. The verified object, effect, names and order stay fixed.
    """
    assert trace['id']==plan['id'] and trace['parent']==plan['family']
    assert trace['kind']==plan['kind'] and trace['pair']==plan['pair']
    assert trace['zone']==plan['zone']=='P' and plan['split']=='train'
    if not trace['accepted']:
        assert trace['error'] and all(not t.get('verified') for t in trace['turns'])
        return
    assert say and say.strip() and not trace['mentions']['absent']
    assert len(plan['trail'])==len(trace['turns'])==1
    turn=trace['turns'][0]
    # replay.mjs trims the edges of a writer turn before the SOP reading.
    assert turn['say']==say.strip() and turn['verified'] and turn['syntax'] and turn['sourceOrder']
    assert turn['reply'].strip() and turn['replySyntax'].strip()
    assert turn['context']['condition']=='input4' and turn['context']['history']==0
    assert not turn['context']['turns'] and turn['focus']==plan['focus']
    step=plan['trail'][0]
    assert turn['after']==step['effect']==plan['proof']['transaction']['effect']
    assert turn['nextFocus']==step['focus']==plan['proof']['transaction']['focus']
    assert signature(turn['calls'])==signature(step['calls'])
    for actual,expected in zip(turn['calls'],step['calls'],strict=True):
        for key,uid in expected['args'].items():
            if (expected['type'],key) in (('tool.draw-find','query'),('tool.draw-set','value')):
                assert actual['args'][key]
            else:
                assert actual['args'][key]==uid,(trace['id'],key)
    assert len(bytes.fromhex(turn['start']))==len(bytes.fromhex(turn['exchange']))==32


def pair_status(edit,remark):
    return {(True,True):'complete',(True,False):'edit-only',
            (False,True):'remark-only',(False,False):'both-rejected'}[edit,remark]


def overlap(records,index,previous):
    """Scan complete writer utterances, including rejected ones. Report IDs only."""
    hits=[]
    for record in records:
        assert record['family'] not in previous,('Reserved family in writer roster',record['family'])
        if not record.get('say'):
            continue
        key=sha(blend.normalized(record['say']).encode())
        if key in index:
            ids=sorted({f'{rel}#{row}.{position}' for rel,row,position,*_ in index[key]})
            hits.append(dict(id=record['id'],family=record['family'],caseIds=ids))
    blocked={item['family'] for item in hits}
    return hits,blocked


def partition(rows,n):
    """Keep each family together and preserve global packet order within a pack."""
    families=Counter(row['parent'] for row in rows)
    assert len(families)>=n
    owner={}
    parts=[[] for _ in range(n)]
    sizes=[0]*n
    for family in sorted(families,key=lambda k:(-families[k],k)):
        i=min(range(n),key=sizes.__getitem__)
        owner[family]=i
        sizes[i]+=families[family]
    for row in rows:
        parts[owner[row['parent']]].append(row)
    assert all(sizes) and sizes==list(map(len,parts)) and sum(sizes)==len(rows)
    return parts


def factor_table(pairs):
    output=io.StringIO()
    table=csv.writer(output,delimiter='\t',lineterminator='\n')
    counts=defaultdict(Counter)
    for pair in pairs:
        cells=counts[pair['cell']]
        cells['pairs']+=1
        cells['assigned']+=2
        cells['verifiedEdit']+=pair['edit']
        cells['verifiedRemark']+=pair['remark']
        cells[pair['status']]+=1
        if pair['split']=='train':
            cells['trainEdit']+=pair['edit']
            cells['trainRemark']+=pair['remark']
            cells['trainPairs']+=pair['status']=='complete'
        else:
            cells['reservedPairs']+=1
    fields=['pairs','assigned','verifiedEdit','verifiedRemark','complete','edit-only','remark-only',
            'both-rejected','reservedPairs','trainEdit','trainRemark','trainPairs']
    with (source/'coverage.tsv').open(encoding='utf8') as stream:
        raw=csv.DictReader(stream,delimiter='\t')
        columns=raw.fieldnames[:raw.fieldnames.index('requested')]
        table.writerow([*columns,*fields])
        for row in raw:
            summary=counts.pop(row['cell'],Counter())
            assert summary['pairs']==int(row['verifiedEdit'])==int(row['verifiedRemark'])
            table.writerow([*(row[k] for k in columns),*(summary[k] for k in fields)])
    assert not counts
    return output.getvalue().encode()


def metadata():
    assert digest(control)==control_hash
    base=read(control)
    manifest=read(source/'manifest.json')
    assert manifest['stage']=='contrasts96' and manifest['split']=='train'
    for name,token in manifest['files'].items():
        assert digest(source/name)==token,name
    allocation=read(source/'allocation.json')
    assert allocation['count']==7000 and allocation['packets']==70
    roster=read(source/'roster.json')
    prior=set(roster['locks']['excludedParents'])
    assert set(base['excludedParents'])<=prior
    assert digest(source/'roster.json')==allocation['roster']
    assert roster['locks']['schedules']['blend86']==control_hash
    raw=gzip.decompress((source/'plans.jsonl.gz').read_bytes())
    assert sha(raw)==allocation['sha256']
    plans=list(map(json.loads,raw.splitlines()))
    order=list(blend.lines(source/'order.jsonl'))
    claims=list(blend.lines(source/'assignments.jsonl'))
    assert len(order)==allocation['packets'] and len(plans)==len(claims)==allocation['count']
    assert len({p['id'] for p in plans})==len({p['key'] for p in plans})==len(plans)
    assert len({p['pair'] for p in plans})==len(plans)//2
    for p,c in zip(plans,claims,strict=True):
        assert all(p[k]==c[k] for k in ('id','key','family'))
        assert p['family'] not in prior and p['split']=='train'
    assert len({(j['campaign'],j['part']) for j in order})==len(order)
    return base,allocation,prior,plans,order,claims


def records(base,allocation,plans,order,claims,location):
    from contrasts74.pack import collect
    archive_files={}
    headers=[]
    rows=[]
    rawhash=sha256()
    # The original packet reader checks the writer index, request hash, IDs
    # and dispatch claim. It only reads submitted files. No provider is called.
    submitted=submissions('contrasts96',range(len(order)))
    for i,(job,packet) in enumerate(zip(order,submitted,strict=True)):
        stem=f'contrast-{i}'
        source_header=location/(stem+'.json')
        source_body=location/(stem+'.jsonl.gz')
        header=read(source_header)
        assert header['slug']==stem and header['plans']==allocation['sha256']
        assert header['reader']==base['reader'] and 'prior' not in header
        assert all(job[k]==packet[k] for k in ('campaign','part'))
        assert job['campaign']=='opuscontrasts96'
        owner=blend.data/'backward31/subscription'/job['campaign']
        path=owner/f"part-{job['part']}.jsonl"
        claim=owner/f"sent-{job['part']}.json"
        receipt=read(path)
        assert receipt['code']==0 and receipt['num_turns']==1 and receipt['model']==packet['writer']
        assert packet['sourceHash']==header['sourceHash']==sha(path.read_bytes().strip())
        assert packet.get('edits')==header.get('receiptCorrections')
        assert len(packet['ids'])==len(packet['items'])==100
        assert [entry['key'] for entry in packet['items']]==list(range(100))
        body=gzip.decompress(source_body.read_bytes())
        assert sha(body)==header['raw']
        rawhash.update(body)
        accepted=0
        errors=Counter()
        for j,(uid,item,b) in enumerate(zip(packet['ids'],packet['items'],body.splitlines(),strict=True)):
            p,c,t=plans[i*100+j],claims[i*100+j],json.loads(b)
            assert t['id']==c['id']==p['id']==uid
            assert (c['campaign'],c['part'])==(job['campaign'],job['part'])
            assert t['writer']==packet['writer']
            say=item['say']
            assert isinstance(say,str) and say.strip(),('Missing author response',i,j)
            verify_turn(t,p,say)
            row=dict(id=uid,pair=p['pair'],family=p['family'],kind=p['kind'],cell=p['cell'],
                     packet=i,packetIndex=j,accepted=t['accepted'],say=say,receipt=sha(b))
            if t['accepted']:
                accepted+=1
                scene,=collect(t,'contrast',p,False)
                assert blend.turn_hash(scene)==blend.turn_hash(t['turns'][0])
                assert scene['expectedStart']==t['turns'][0]['start'] and scene['isFinal'] and not scene['history']
                scene.update({k:row[k] for k in ('pair','kind','cell','packet','packetIndex')})
                row['scene']=scene
            else:
                errors[t['error'].split(':',1)[0].split('\n',1)[0]]+=1
            rows.append(row)
        assert header['counts']=={'P':{'n':100,'accepted':accepted}} and header['errors']==errors
        for path_in in (source_header,source_body):
            archive_files[path_in.name]=path_in.read_bytes()
        headers.append(dict(packet=i,campaign=job['campaign'],part=job['part'],writer=packet['writer'],
                            request=job['request'],writerReceipt=digest(path),dispatchClaim=digest(claim),
                            sourceHash=packet['sourceHash'],raw=header['raw'],verified=accepted,rejected=100-accepted))
    return rows,headers,archive_files,rawhash.hexdigest()


def alternatives(records,blocked):
    pairs,selected=[],[]
    assert len(records)%2==0
    for edit,remark in zip(records[::2],records[1::2],strict=True):
        assert all(edit[k]==remark[k] for k in ('pair','family','cell','packet'))
        assert (edit['kind'],remark['kind'])==('edit','remark')
        assert edit['packetIndex']+1==remark['packetIndex']
        state=pair_status(edit['accepted'],remark['accepted'])
        split='development' if edit['family'] in blocked else 'train'
        pairs.append(dict(pair=edit['pair'],family=edit['family'],cell=edit['cell'],packet=edit['packet'],
                          editId=edit['id'],remarkId=remark['id'],edit=edit['accepted'],remark=remark['accepted'],
                          status=state,split=split))
        if split=='train':
            for r in (edit,remark):
                if r['accepted']:
                    selected.append(dict(r['scene'],pairStatus=state,pairComplete=state=='complete'))
    return pairs,selected


def collect_all(check=False):
    pins=implementation()
    base,allocation,prior,plans,order,claims=metadata()
    location=archive if check else runs/'contrasts96/probe'
    rows,headers,files,raw=records(base,allocation,plans,order,claims,location)
    assert len(rows)==allocation['count']
    visible,index=blend.public_messages()
    hits,blocked=overlap(rows,index,prior)
    pairs,train=alternatives(rows,blocked)
    retained=Counter(r['parent'] for r in train)
    assert not (retained.keys()&(blocked|prior))
    trained_before=Counter()
    if blocked:
        for key in base['sources']:
            for trace in blend.lines(runs/key/'input4.jsonl'):
                if trace.get('parent') in blocked:
                    trained_before[trace['parent']]+=1
    verified=sum(r['accepted'] for r in rows)
    reserved=Counter(r['family'] for r in rows if r['accepted'] and r['family'] in blocked)
    assert verified==len(train)+reserved.total()
    assert len({r['id'] for r in train})==len({r['situation'] for r in train})==len(train)
    for r in train:
        assert r['split']=='train' and r['replySyntax'] and r['sourceOrder'] and r['expectedStart']
    totals=dict(attempts=len(rows),verified=verified,rejected=len(rows)-verified,reserved=reserved.total(),
                retained=len(train),families=len(retained),byKind=Counter(r['kind'] for r in train),
                distinctMessages=len({blend.normalized(r['say']) for r in train}))
    pair_counts=dict(all=Counter(p['status'] for p in pairs),
                     train=Counter(p['status'] for p in pairs if p['split']=='train'))
    assert len(train)==2*pair_counts['train']['complete']+sum(pair_counts['train'][k] for k in ('edit-only','remark-only'))
    report=dict(files=visible,hits=hits,excludeParents=sorted(blocked),reserved=reserved,
                inheritedTrainingRows=trained_before,prior=sorted(prior),
                rule='All authored whole visitor messages, collapsed whitespace and casefold. Family-level reservation.',
                caseId='Visible case file followed by one-based row and message position. Zero denotes a precomputed key.')
    files['overlap.json']=document(report)
    files['pairs.jsonl.gz']=gzip.compress(lines(pairs),mtime=0)
    files['coverage.tsv']=factor_table(pairs)
    shards={}
    operations=Counter()
    for i,chunk in enumerate(partition(train,shard_count)):
        slug=f'contrasts96-{i}'
        ops=Counter(c['type'] for r in chunk for c in r['calls'])
        ops['STOP']=len(chunk)
        operations.update(ops)
        shards[slug]=dict(rows=len(chunk),accepted=checked(runs/slug/'scene.jsonl',lines(chunk),check),
                          families=len({r['parent'] for r in chunk}),operations=ops,
                          decisions=ops.total(),kinds=Counter(r['kind'] for r in chunk))
    fixed={k:digest(source/k) for k in ('manifest.json','allocation.json','roster.json','plans.jsonl.gz',
                                        'assignments.jsonl','order.jsonl','tasks.jsonl','coverage.tsv')}
    author=blend.data/'backward31/subscription/opuscontrasts96'
    writer={k:digest(author/k) for k in ('inputs.jsonl','allocation.json')}
    assert pins==implementation()
    replay=dict(source='contrasts96',plans=allocation['sha256'],files={k:sha(v) for k,v in files.items()},
                sourceFiles=fixed,writerFiles=writer,packets=headers,raw=raw,reader=base['reader'],
                forced=True,policyInference=False,counts=totals,pairs=pair_counts,implementation=pins,
                scope='All replay transcripts including failures. Only verified alternatives outside held families enter training.')
    for k,body in files.items():
        checked(archive/k,body,check)
    token=checked(archive/'manifest.json',document(replay),check)
    result=dict(stage='pairs96',source='contrasts96',control=control_hash,reader=base['reader'],
                menu=base['menu'],header=blend.original_menu,shards=shards,counts=totals,pairs=pair_counts,
                operations=operations,rows=len(train),excludedParents=sorted(blocked|set(base['excludedParents'])),
                inheritedTrainingRows=trained_before,coverage=sha(files['coverage.tsv']),replay=token,
                overlap=sha(files['overlap.json']),implementation=pins)
    checked(selection,document(result),check)
    print(totals,pair_counts,'new reserved families',sorted(blocked),'prior exposure',dict(trained_before),flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--check',action='store_true',help='Rebuild from the archive in memory and compare')
    collect_all(cli.parse_args().check)
