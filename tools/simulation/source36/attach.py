"""Rebuild an archive entirely from the registered parent and small learned residual."""
import sys,zipfile,json,base64
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from web31.archive import root,save,pack,hashbytes,read

def attach(mode):
    assert mode in ('toolVSS','wireVSS')
    audit=root/'tests/lineage/simulation/source36'
    parent=root/'runs/stories35'
    artifact=audit/(mode+'.json')
    head=read(artifact)
    gate=read(audit/'coverage.json')
    assert head['coverage']==hashbytes((audit/'coverage.json').read_bytes()) and gate['pass']
    assert head['mode']==mode and head['seed']==731
    name=head['parent']
    base=parent/(name+'.zip')
    assert name==mode+'-stories35-input4-backward-731'
    assert head['source']==hashbytes(base.read_bytes())==read(base.with_suffix('.json'))['sha256']
    with zipfile.ZipFile(base) as z:
        m=json.loads(z.read('manifest.json'))
        weights=z.read('weights')
    params=m['simulation']
    assert m['mode']==mode and m['variant']=='twice'
    for k in ('trace','gate','accepted'):assert gate[k]==params[k]
    params.update(continued=head['source'],attachment=hashbytes(artifact.read_bytes()),projection='source36')
    vector=base64.b64decode(head['float32le'],validate=True)
    assert len(vector)==4*(64*97+32*65+33) and 'sourceProjection' not in m
    m['sourceProjection']=dict(kind=gate['kind'],roles=gate['roles'],dimensions=96,offset=len(weights))
    m['tensors']['source.weight']=dict(offset=len(weights),shape=[len(vector)//4])
    data=pack(json.dumps(m,separators=(',',':'),ensure_ascii=False).encode(),weights+vector)
    key=name+'-source'
    record=(json.dumps(dict(name=key,mode=mode,params=params,sha256=hashbytes(data)),indent=2)+'\n').encode()
    save(parent/(key+'.zip'),data)
    save(parent/(key+'.json'),record)
    save(audit/(key+'.json'),record)
    print(key,hashbytes(data))

if __name__=='__main__':attach(sys.argv[1])
