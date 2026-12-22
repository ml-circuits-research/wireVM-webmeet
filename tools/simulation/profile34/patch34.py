"""Reuse the registered operation-delta codec with a separate output directory."""
from pathlib import Path
import sys

PREV=Path(__file__).resolve().parents[1]/'profile33'
sys.path.insert(0,str(PREV))
import delta33 as codec

AUDIT=codec.AUDIT.parent/'profile34'
OUT=codec.OUT.parent/'profile34'


def save(meta,layer,name):
    with_dirs=(codec.AUDIT,codec.OUT)
    try:
        codec.AUDIT,codec.OUT=AUDIT,OUT
        return codec.save(meta,layer,name)
    finally:
        codec.AUDIT,codec.OUT=with_dirs


if __name__=='__main__':
    import json,io,zipfile
    entries=sorted((AUDIT/'delta').glob('*.zip'))
    assert len(entries)==12
    for entry in entries:
        record=json.loads((AUDIT/(entry.stem+'.json')).read_bytes())
        assert codec.digest(entry.read_bytes())==record['delta']
        with zipfile.ZipFile(entry) as z:
            body=codec.reconstruct(record['params'],{k:z.read(k) for k in z.namelist()})
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w') as z:
            for key,value in body.items():
                z.writestr(zipfile.ZipInfo(key),value,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        assert codec.digest(buf.getvalue())==record['sha256']
        target=OUT/entry.name
        if not target.exists():codec.write(target,body)
        assert codec.digest(target.read_bytes())==record['sha256']
        print(entry.stem,record['sha256'])
