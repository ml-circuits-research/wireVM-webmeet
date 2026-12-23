"""Rebuild a probe report without loading PyTorch or calling the network.

The first collector used 'paired' twice, for both the pack hash and paired
outcomes. This standalone pass retains the immutable original measurements,
checks their full provenance and also joins both ends of each arrow.
"""
from collections import Counter,defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

here=Path(__file__).resolve().parent
root=here.parents[2]
sys.path.insert(0,str(here.parent))
from denotation117.metrics import tally
from denotation117.verify import factors


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def collect(tag,stage):
    assert tag.isalnum() and stage.isalnum()
    directory=root/'runs/denotation117'/tag
    out=directory/stage
    inventory=directory/'inventory.json'
    assert digest(inventory)=='9f3e02161821e7539b0ea09147e0df11fbbb339a53601ed8b1a66b5606396e2c'
    reference=read(inventory)
    assert reference['tag']==tag
    archive=root/'runs/mass38'/('wireVSS-mass38-'+stage+'-731.zip')
    checksum=digest(archive)
    assert checksum==read(archive.with_suffix('.json'))['sha256']
    refs={k:reference[k] for k in ['control','paired']}
    rows=[]
    receipts=[]
    evidence=[]
    by_id=defaultdict(list)
    sources=set()
    for i,part in enumerate(sorted(out.glob('part-*.json'))):
        assert part.name==f'part-{i}.json'
        doc=read(part)
        source=doc['source']
        assert doc['stage']==stage and doc['archive']==checksum and doc['tag']==tag
        assert source in reference['sources'] and source not in sources
        assert reference['sources'][source]['rows']==doc['rows']
        assert doc['teacherForced'] and doc['trainingOnly'] and doc['inventory']==digest(inventory)
        assert all(doc[k]==v for k,v in refs.items())
        assert all(digest(root/k)==v for k,v in doc['methods'].items())
        if doc['evidence'] or stage=='order74':
            assert digest(root/'runs/evidence114'/stage/part.name)==doc['evidence']
        data=part.with_suffix('.jsonl.gz')
        assert digest(data)==doc['trace']
        with gzip.open(data,'rb') as stream:
            samples=list(map(json.loads,stream))
        assert len(samples)==doc['queries']
        for row in samples:
            assert row['source']==source and row['kind']=='edit'
            by_id[row['id']].append(row)
        rows.extend(samples)
        sources.add(source)
        receipts.append(digest(part))
        evidence.append(doc['evidence'])
    assert sources==set(reference['sources'])
    assert len(rows)==len({(r['id'],r['step']) for r in rows})
    assert len(rows)==reference['groups']['full/all']['queries']
    assert len(by_id)==reference['groups']['full/first']['queries']
    measures=tally(rows,factors)
    for k,c in measures['groups'].items():
        assert reference['groups'][k]['queries']==c['count']
    paired=measures.pop('paired')
    arrows=defaultdict(Counter)
    for seq in by_id.values():
        assert [r['step'] for r in seq]==list(range(len(seq)))
        if seq[0]['operation']!='arrow':
            assert len(seq)==1
            continue
        assert len(seq)==2
        assert seq[0]['expected']['id']==seq[1]['expected']['other']
        assert seq[1]['expected']['id']==seq[0]['expected']['other']
        for view in ['full','bare']:
            c=arrows[view]
            c['count']+=1
            for kind in ['requested','exact','strict','narrow']:
                c[kind]+=all(r[view][kind] for r in seq)
                c['requested/'+kind]+=all(r[view]['requested'] and r[view][kind] for r in seq)
    assert arrows['full']['count']==reference['groups']['full/second']['queries']
    result=dict(stage=stage,tag=tag,archive=checksum,**refs,inventory=digest(inventory),
                trainingOnly=True,teacherForced=True,negativeControls=reference['negativeControls'],
                parts=receipts,originalEvidence=evidence,collector=digest(Path(__file__)),
                comparison=paired,bothArrowLookups=dict(arrows),**measures)
    filename=out/'report.json'
    packed=(json.dumps(result,indent=2,allow_nan=False)+'\n').encode()
    if filename.exists():
        assert filename.read_bytes()==packed
    else:
        with filename.open('xb') as f:
            f.write(packed)
    for v in ('full','bare'):
        print(v,result['groups'][v+'/all'],dict(arrows[v]))
    print(digest(filename))


if __name__=='__main__':
    collect(*sys.argv[1:])
