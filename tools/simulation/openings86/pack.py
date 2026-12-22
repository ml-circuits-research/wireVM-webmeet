"""Freeze complete training replay receipts. Compare old rows without duplicating their supervision."""
from collections import Counter
from hashlib import sha256
import gzip,json,os,sys
from pathlib import Path

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'contrasts74'))
from pack import base, save as save_rows
from schedule import read, save, runs, logs, data, digest, dump

work=runs/'openings86'
target=data/'openings86'
audit=logs/'openings86'
def assemble():
    lock=read(audit/'selection.json')
    assert digest(work/'inputs.jsonl')==lock['inputs']
    inputs=list(map(json.loads,(work/'inputs.jsonl').open()))
    attempts={}
    parts=[]
    for lane in range(3):
        stem='replay-'+str(lane)+'-3'
        head=read(work/(stem+'.json'))
        body=gzip.decompress((work/(stem+'.jsonl.gz')).read_bytes())
        assert head['source']==lock['inputs'] and sha256(body).hexdigest()==head['raw']
        parts.append(head)
        for r in map(json.loads,body.splitlines()):
            index=r['index']
            assert index%3==lane and index not in attempts and inputs[index]['id']==r['id']
            attempts[index]=r
    assert sorted(attempts)==list(range(len(inputs)))
    by={s:[] for s in ('earlier','catalog')}
    counts=Counter()
    errors=Counter()
    for i in range(len(inputs)):
        item=attempts[i]
        if not item['accepted']:
            errors[item['error']]+=1
            continue
        row=item['row']
        counts[row['category']]+=1
        by['catalog' if row['category']=='catalog' else 'earlier'].append(row)
    assert counts=={'greet':448,'interview':521,'knowledge':118,'catalog':1488}
    assert errors=={'Excluded repeat':2}
    body=b''.join((json.dumps(attempts[i],separators=(',',':'),ensure_ascii=False)+'\n').encode() for i in range(len(inputs)))
    save(target/'replay.jsonl.gz',gzip.compress(body,mtime=0))
    info=dict(parts=parts,accepted=counts,excluded=errors,attempts=len(inputs),raw=sha256(body).hexdigest(),scenes={})
    for name,rows in by.items():
        src=runs/('openings86-'+name)/'scene.jsonl'
        save_rows(src,rows)
        info['scenes'][name]=digest(src)
    dump(target/'replay.json',info)
    print(counts,errors)
def encode(name):
    assert name in ('earlier','catalog')
    slug='openings86-'+name
    lock=read(target/'replay.json')
    assert digest(runs/slug/'scene.jsonl')==lock['scenes'][name]
    os.environ.update(WEBMEET_ORDERED='1',WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1')
    assert not os.environ.get('RELABEL54') and not os.environ.get('WEBMEET_SEGMENTS')
    pack=runs/'mass38'/slug
    if not (pack/'input4.json').exists():base.run(slug)
    summary=read(pack/'input4.json')
    assert summary['accepted']==lock['scenes'][name] and summary['trace']==digest(pack/'input4.jsonl')
    print(name,summary['rows'],summary['decisions'])
if __name__=='__main__':
    if sys.argv[1]=='assemble':assemble()
    else:encode(sys.argv[1])
