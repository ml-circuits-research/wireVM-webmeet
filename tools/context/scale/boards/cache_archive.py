"""Losslessly archive generated random-access caches, one complete directory at a time.

The compact streams are immutable hard links to the input traces used by reblock.py.
The restore check reconstructs both entire byte strings in memory before replacing
any generated cache. No training inputs, plans, journals or indexes are removed.
"""
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import zlib

root=Path(__file__).resolve().parents[4]
base=root/'runs/board-blocks-v1'
modes=('wireVSS','toolVSS')

def require(test,detail):
    if not test:raise ValueError(str(detail))

def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def rebuild(src,header,count):
    parts=[]
    with gzip.open(src,'rb') as f:
        require(f.readline()==header.read_bytes(),header)
        for row in f:
            parts.append(zlib.compress(row,1))
    require(len(parts)==count,src)
    return b''.join(parts)

def save(file,value):
    if file.exists():require(file.read_bytes()==value,file)
    else:
        with file.open('xb') as f:
            f.write(value)
            f.flush()
            os.fsync(f.fileno())

def process(part,action):
    name=f'part-{part:02d}'
    path=base/name
    require(path.is_dir() and not path.is_symlink(),path)
    packed=path/'archive'
    report=json.loads((path/'report.json').read_bytes())
    require(report['shard']==part,path)
    manifest=packed/'hashes.json'
    if not manifest.exists():
        require(action=='archive',manifest)
        packed.mkdir(exist_ok=True)
        meta=dict(part=name,accepted=report['accepted'],zlib=zlib.ZLIB_RUNTIME_VERSION,blocks={})
        for m in modes:
            block=path/(m+'.bin')
            src=root/'runs/boards-v1'/name/(m+'.jsonl.gz')
            link=packed/src.name
            require(block.is_file() and block.stat().st_nlink==1 and not block.is_symlink(),block)
            require(src.is_file() and not src.is_symlink(),src)
            if not link.exists():os.link(src,link)
            require(src.samefile(link),link)
            meta['blocks'][m]=dict(archive=sha(link),cache=sha(block),bytes=block.stat().st_size)
    else:
        meta=json.loads(manifest.read_bytes())
    require(meta['part']==name and meta['accepted']==report['accepted'],name)
    restored={}
    for m in modes:
        item=meta['blocks'][m]
        src=packed/(m+'.jsonl.gz')
        require(sha(src)==item['archive'],src)
        restored[m]=rebuild(src,path/(m+'.json'),meta['accepted'])
        require(len(restored[m])==item['bytes'],m)
        require(hashlib.sha256(restored[m]).hexdigest()==item['cache'],m)
        block=path/(m+'.bin')
        if block.exists():require(sha(block)==item['cache'],block)
    save(manifest,(json.dumps(meta,indent=2)+'\n').encode())
    note=f"""Both .bin caches have been verified by full reconstruction in memory.
The original random-access indices, headers, logs and compact input traces remain intact.
Run from the wireVM-webmeet root with Python and zlib {meta['zlib']} as in reblock.py.

python3 tools/context/scale/boards/cache_archive.py restore {part}
python3 tools/context/scale/boards/cache_archive.py verify {part}
"""
    save(path/'RESTORE.txt',note.encode())
    if action=='restore':
        for m in modes:save(path/(m+'.bin'),restored[m])
    elif action=='archive':
        for m in modes:
            block=path/(m+'.bin')
            if block.exists():
                require(block.stat().st_nlink==1 and not block.is_symlink() and sha(block)==meta['blocks'][m]['cache'],block)
                block.unlink()
    print(action,manifest.relative_to(root),sum(map(len,restored.values())),sha(manifest),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=('archive','restore','verify'))
    p.add_argument('parts',type=int,nargs='+',choices=range(32))
    args=p.parse_args()
    for n in args.parts:process(n,args.action)
