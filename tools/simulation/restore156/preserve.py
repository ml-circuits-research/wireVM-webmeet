"""Seal a local attempt and the exact source bytes originally used by it."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import tarfile

here=Path(__file__).resolve().parent
root=here.parents[2]
sha=lambda b:hashlib.sha256(b).hexdigest()
def archive(at):
    assert at.isalnum()
    raw=root/'runs/restore156'/at
    destination=root/'tests/lineage/simulation/restore156'/(at+'.tar.gz')
    sources={}
    n=0
    for header in sorted(raw.glob('lane-*.json')):
        meta=json.loads(header.read_bytes())
        for name,code in meta['code'].items():
            source=(here/name).resolve()
            data=source.read_bytes()
            assert sha(data)==code
            if source.is_relative_to(here):sources[source]=data
        for name,proof in meta['packs'].items():
            assert sha((raw/name/'replay.jsonl.gz').read_bytes())==proof['data']
        n+=1
    assert n==meta['lanes']
    with destination.open('xb')as f,gzip.GzipFile(fileobj=f,filename='',mode='wb',mtime=0)as z,tarfile.open(mode='w',fileobj=z)as a:
        for path in [*sorted(sources),*sorted(raw.rglob('*'))]:
            if not path.is_file():continue
            data=path.read_bytes()
            t=tarfile.TarInfo(str(path.relative_to(root)))
            t.size=len(data)
            a.addfile(t,io.BytesIO(data))
    print(sha(destination.read_bytes()),destination)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('attempt')
    archive(parser.parse_args().attempt)
