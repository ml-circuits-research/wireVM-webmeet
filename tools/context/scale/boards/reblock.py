"""Index verified training boards for one shared, shuffled pass across policies.

Read only completed shards. Match both byte strings against the original VM
event, then give each turn its own compressed block for random access.
"""
import argparse
import gzip
import json
from hashlib import sha256
from pathlib import Path
import zlib
import concurrent.futures
from collections import Counter
from contextlib import ExitStack
import numpy as np

MODES = ('wireVSS','toolVSS')
ROOT = Path(__file__).resolve().parents[4]
POOL = '6830e04a09fb16a5490c23ed7fb48197193d11354019aa456e724e9de7db83a8'
EDITION = 'b0814b008b4d0ff4e238d4409da202b30a627ac27b1c66c5492a9801008b3841'
TOTAL = 672557

def read(p):
    return json.loads(p.read_bytes())

def check(condition, detail):
    if not condition:
        raise ValueError(str(detail))

def write(path,obj):
    with path.open('x') as f:
        json.dump(obj,f,indent=2)
        f.write('\n')

def part(args):
    source,out,i,pilot=args
    pre=source if pilot else source/f'part-{i:02d}'
    meta=read(pre/'source.json')
    summary=read(pre/'summary.json')
    check(meta['pilot']==pilot and meta['edition']==EDITION and meta['pack']=='all' and
          meta['split']=='train' and meta['seed']==731, pre)
    if not pilot:
        check(meta['shard']==f'{i}/32' and meta['poolSha256']==POOL, pre)
        for file,digest in meta['files'].items():
            check(sha256((ROOT/file).read_bytes()).hexdigest()==digest,file)
    dest=out/f'part-{i:02d}'
    dest.mkdir()
    schedule=sha256()
    events=sha256()
    drops=Counter()
    sources=Counter()
    where=Counter()
    rows=[]
    previous=-1
    with ExitStack() as files:
        streams={m:files.enter_context(gzip.open(pre/(m+'.jsonl.gz'))) for m in MODES}
        buffers={m:files.enter_context((dest/(m+'.bin')).open('xb')) for m in MODES}
        headers={}
        for mode,f in streams.items():
            h=f.readline()
            headers[mode]=sha256(h).hexdigest()
            (dest/(mode+'.json')).write_bytes(h)
        seen=[]
        for line in files.enter_context((pre/'events.jsonl').open('rb')):
            events.update(line)
            prefix,field,_=line.rpartition(b',"mixMs":')
            check(field,line[:60])
            schedule.update(prefix+b'}\n')
            r=json.loads(line)
            index=r['index']
            check(previous<index<TOTAL,index)
            previous=index
            seen.append(index)
            if not r['accepted']:
                drops[r['reason']]+=1
                continue
            sources[r['source']]+=1
            mix=r['mix']
            if not mix['slots']:where['noObjectArgument']+=1
            for slot in mix['slots']:
                where[('early','middle','late')[3*slot//mix['totalObjects']]]+=1
            data=[index,max(r[m]['positions'] for m in MODES),r['wireVSS']['decisions'],i]
            for m,stream in streams.items():
                raw=stream.readline()
                info=r[m]
                check(info['decisions']==data[2] and info['worldCount']==r['wireVSS']['worldCount'],index)
                check(raw.endswith(b'\n') and len(raw)==info['encodedBytes'] and
                      sha256(raw[:-1]).hexdigest()==info['codecSha256'],(index,m))
                check(raw.startswith(b'{"index":'+str(index).encode()+b','),index)
                z=zlib.compress(raw,1)
                data.extend([buffers[m].tell(),len(z)])
                buffers[m].write(z)
            rows.append(data)
        for m,f in streams.items():
            check(not f.read(1),m)
    check(summary['scheduleSha256']==schedule.hexdigest() and summary['requests']==len(seen),pre)
    check(summary['packed']==summary['accepted']==len(rows) and summary['drops']==drops,pre)
    check(summary['cohorts']['full']['locations']==where if not pilot else True,pre)
    np.save(dest/'seen.npy',np.array(seen,dtype='<i4'))
    np.save(dest/'rows.npy',np.array(rows,dtype='<i8'))
    report=dict(shard=i,events=events.hexdigest(),headers=headers,schedule=schedule.hexdigest(),
                requested=len(seen),accepted=len(rows),drops=drops,sources=sources,locations=where)
    write(dest/'report.json',report)
    print('Validated',dest,len(seen),len(rows),flush=True)
    return report

def combine(out,pilot):
    parts=[out/f'part-{i:02d}' for i in range(1 if pilot else 32)]
    reports=[read(p/'report.json') for p in parts]
    check(all(r['headers']==reports[0]['headers'] for r in reports),'Different menus')
    seen=np.concatenate([np.load(p/'seen.npy') for p in parts])
    check(len(set(seen))==len(seen) and len(seen)==(152 if pilot else TOTAL),'Missing or duplicate events')
    rows=np.concatenate([np.load(p/'rows.npy') for p in parts])
    check(len(set(rows[:,0]))==len(rows) and len(rows)==sum(r['accepted'] for r in reports),'Duplicate retained turn')
    order=np.argsort(rows[:,0])
    np.random.default_rng(731).shuffle(order)
    index=rows[order]
    np.save(out/'schedule.npy',index)
    report=dict(pilot=pilot,shards=len(parts),split='train',requests=len(seen),accepted=len(index),
                positions=int(index[:,1].sum()),decisions=int(index[:,2].sum()),seed=731,
                index=sha256(index.tobytes()).hexdigest(),headers=reports[0]['headers'],
                schedule=[r['schedule'] for r in reports])
    for k in ['drops','sources','locations']:
        report[k]=sum((Counter(r[k]) for r in reports),Counter())
    write(out/'manifest.json',report)
    print(report,flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('source',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--pilot',action='store_true')
    p.add_argument('--parts',type=int,nargs='+')
    p.add_argument('--combine',action='store_true')
    opts=p.parse_args()
    opts.out.mkdir(parents=True,exist_ok=True)
    indexes=opts.parts if opts.parts else ([] if opts.combine else list(range(1 if opts.pilot else 32)))
    if indexes:
        with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
            list(pool.map(part,[(opts.source,opts.out,i,opts.pilot) for i in indexes]))
    if opts.combine or not opts.parts:
        combine(opts.out,opts.pilot)
