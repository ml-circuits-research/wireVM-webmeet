"""Reconstruct learned policies and the shared projection from compressed byte differences."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
from base64 import b64decode
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
import sys,json,zlib
ROOT=Path(__file__).resolve().parents[3]
study='balanced34' if '--balanced' in sys.argv else 'order33' if '--paired' in sys.argv else 'order32'
AUDIT=ROOT/'tests/lineage/simulation'/study
RUN=ROOT/'runs'/study
read=lambda f:json.loads(f.read_bytes())
hashbytes=lambda b:sha256(b).hexdigest()
def save(f,b):
    if f.exists():assert f.read_bytes()==b,f
    else:
        f.parent.mkdir(exist_ok=True,parents=True)
        with f.open('xb') as stream:stream.write(b)
def xor(a,b):
    assert len(a)==len(b)
    return (int.from_bytes(a,'little')^int.from_bytes(b,'little')).to_bytes(len(a),'little')
def rebuild(manifest,data):
    buf=BytesIO()
    with ZipFile(buf,'w') as z:
        for k,v in [('manifest.json',manifest),('weights',data)]:
            z.writestr(ZipInfo(k),v,compress_type=ZIP_DEFLATED,compresslevel=9)
    return buf.getvalue()
def store(mode,seed,arm):
    name=mode+'-'+study+'-'+arm+'-'+str(seed)
    m=AUDIT/(name+'.json')
    delta=AUDIT/(name+'.diff')
    ctx='copied' if mode=='wireVSS' else 'sum'
    source=ROOT/f'models/{mode}/weights/candidates'
    proj=source/f'fit31/{mode}-input1-contrast-{seed}.json'
    parent=source/f'exchanges-v1/{mode}-input1-{ctx}.zip'
    file=RUN/(name+'.zip')
    if '--save' in sys.argv:
        save(m,file.with_suffix('.json').read_bytes())
    meta=read(m)
    assert meta['mode']==mode and meta['name']==name
    params=meta['params']
    assert params['seed']==seed and params['corpus']==arm
    assert params['projectionFile']==hashbytes(proj.read_bytes())
    assert params['source']==hashbytes(parent.read_bytes())
    with ZipFile(parent) as z:base=z.read('weights')
    tensor=read(proj)['binding']
    extra=b64decode(tensor['float32le'],validate=True)
    if '--save' in sys.argv:
        assert hashbytes(file.read_bytes())==meta['sha256']
        with ZipFile(file) as z:
            head=z.read('manifest.json')
            body=z.read('weights')
        assert body[len(base):]==extra
        save(delta,zlib.compress(len(head).to_bytes(4,'little')+head+xor(base,body[:len(base)]),9))
    full=zlib.decompress(delta.read_bytes())
    j=4+int.from_bytes(full[:4],'little')
    head=full[4:j]
    assert json.loads(head)['binding']==tensor['coordinates']
    assert json.loads(head)['simulation']==params
    restored=rebuild(head,xor(base,full[j:])+extra)
    assert hashbytes(restored)==meta['sha256']
    if '--rebuild' in sys.argv:
        save(file,restored)
        save(file.with_suffix('.json'),m.read_bytes())
    return params['schedule'],[r['decisions'] for r in meta['log']]
if __name__=='__main__':
    if '--save' in sys.argv:
        for f in ('order.jsonl','summary.jsonl','request/overlap.json','scene/overlap.json','request/input1.json','scene/input1.json'):
            if study=='balanced34' and f.startswith('request/'):continue
            save(AUDIT/f,(RUN/f).read_bytes())
    for mode in ('toolVSS','wireVSS'):
        for seed in (731,732,733):
            variants=('repeat','scene') if study=='balanced34' else ('repeat','scene','request')
            rows=[store(mode,seed,k) for k in variants]
            assert all(r==rows[0] for r in rows)
            print(mode,seed,rows[0][1])
