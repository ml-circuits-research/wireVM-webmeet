"""Archive the per-goal evidence together to share compression across views."""
from hashlib import sha256
from pathlib import Path
from subprocess import Popen, PIPE
import gzip
import io
import json
import shutil
import tarfile

root = Path(__file__).resolve().parents[3]
source = root/'runs/factors94'
dest = root/'tests/lineage/simulation/factors94'
dest.mkdir(parents=True, exist_ok=True)
archive = dest/'raw.tar.zst'
details = {'rows.tsv.gz','goals.tsv.gz','targets.tsv.gz','lookups.tsv.gz'}
schedules = ['blend86','units91','endpoints91']
index = {}

def copy(table):
    path = dest/table.relative_to(source)
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        shutil.copyfile(table,path)
    assert path.read_bytes()==table.read_bytes()

for stage in schedules + ['scene-check','scene-order']:
    folder = source/stage
    assert (folder/'report.json').exists()
    for table in folder.iterdir():
        if table.name not in details:
            copy(table)

# Standard tar + zstd, no custom reader. Preserve every original TSV byte.
with archive.open('xb') as f:
    proc = Popen(['zstd','-q','--long=30','-10','-c'],stdin=PIPE,stdout=f)
    with proc.stdin,tarfile.open(mode='w|',fileobj=proc.stdin) as t:
        for name in sorted(details):
            for stage in schedules:
                p = source/stage/name
                key = stage+'/'+p.stem
                data = gzip.decompress(p.read_bytes())
                index[key] = {'original':sha256(p.read_bytes()).hexdigest(),'tsv':sha256(data).hexdigest()}
                info = tarfile.TarInfo(key)
                info.size = len(data)
                t.addfile(info,io.BytesIO(data))
                del data
    assert proc.wait()==0
proc = Popen(['zstd','-q','--long=30','-dc',archive],stdout=PIPE)
with proc.stdout,tarfile.open(mode='r|',fileobj=proc.stdout) as t:
    for key,hashes in index.items():
        entry = t.next()
        assert entry.name==key
        assert sha256(t.extractfile(entry).read()).hexdigest()==hashes['tsv']
    assert not t.next()
    assert not proc.stdout.read().strip(bytes([0]))
assert proc.wait()==0
record = dict(file=archive.name,sha256=sha256(archive.read_bytes()).hexdigest(),tables=index)
with (dest/'raw.json').open('x') as f:
    json.dump(record,f,indent=2)
    f.write('\n')
print(archive,archive.stat().st_size,record['sha256'])
