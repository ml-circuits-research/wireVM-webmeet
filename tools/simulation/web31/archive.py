"""Save the paired continuations as compressed differences, and verify exact reconstruction."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
import json,sys,zlib

root=Path(__file__).resolve().parents[3]
read=lambda f:json.loads(f.read_bytes())
hashbytes=lambda b:sha256(b).hexdigest()

def save(file,b):
    if file.exists() or '--check' in sys.argv:
        assert file.read_bytes()==b,file
    else:
        file.parent.mkdir(parents=True,exist_ok=True)
        with file.open('xb') as f:f.write(b)

def xor(a,b):
    assert len(a)==len(b)
    return (int.from_bytes(a,'little')^int.from_bytes(b,'little')).to_bytes(len(a),'little')

def pack(manifest,weights):
    state=BytesIO()
    with ZipFile(state,'w') as z:
        for key,value in (('manifest.json',manifest),('weights',weights)):
            z.writestr(ZipInfo(key),value,compress_type=ZIP_DEFLATED,compresslevel=9)
    return state.getvalue()

def archive(parent,stem,study='web31'):
    out=parent.parent.parent/study
    run=root/'runs'/study/stem
    path=out/(stem+'.json')
    delta=path.with_suffix('.diff')
    fresh='--save' in sys.argv
    if fresh:
        meta=run.with_suffix('.json')
        info=read(meta)
        if study=='web31':assert read(run.with_suffix('.ready.json'))['sha256']==info['sha256']
    else:
        info=read(path)
    assert info['name']==stem
    p=info['params']
    assert p['source']==hashbytes(parent.read_bytes())==read(parent.with_suffix('.json'))['sha256']
    with ZipFile(parent) as z:
        original=json.loads(z.read('manifest.json'))
        before=z.read('weights')
    if fresh:
        src=run.with_suffix('.zip')
        assert hashbytes(src.read_bytes())==info['sha256']
        with ZipFile(src) as z:
            m=z.read('manifest.json')
            assert json.loads(m)['tensors']==original['tensors']
            content=len(m).to_bytes(4,'little')+m+xor(z.read('weights'),before)
        save(delta,zlib.compress(content,9))
        save(path,meta.read_bytes())
    data=zlib.decompress(delta.read_bytes())
    pos=4+int.from_bytes(data[:4],'little')
    m=data[4:pos]
    assert json.loads(m)['simulation']==p
    blob=pack(m,xor(before,data[pos:]))
    assert hashbytes(blob)==info['sha256']
    if '--rebuild' in sys.argv:
        save(run.with_suffix('.zip'),blob)
        save(run.with_suffix('.json'),path.read_bytes())
    return p

def main():
    for mode,ctx in [('toolVSS','sum'),('wireVSS','copied')]:
        for i in (1,4,5):
            original=root/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-input{i}-{ctx}.zip'
            for seed in (731,732,733):
                matched=[]
                for arm in ('replay','backward'):
                    stem=f'{mode}-web31-input{i}-{arm}-{seed}'
                    if '--partial' in sys.argv and not (root/f'runs/web31/{stem}.ready.json').exists():continue
                    p=archive(original,stem)
                    assert p['seed']==seed and p['corpus']==arm and p['inputCondition']==f'input{i}'
                    matched.append(p['schedule'])
                if '--partial' not in sys.argv:assert len(matched)==2 and matched[0]==matched[1]
                print(mode,i,seed,len(matched),flush=True)
if __name__=='__main__':main()
