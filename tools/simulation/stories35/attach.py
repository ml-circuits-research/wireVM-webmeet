"""Attach one registered argument projection to a continued input4 policy."""
from pathlib import Path
from base64 import b64decode
import json,sys,zipfile
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from web31.archive import root,save,pack,hashbytes,read
work=root/'runs/stories35'
ledger=root/'tests/lineage/simulation/stories35'
def attach(mode,arm,seed,variant):
    assert mode in ('wireVSS','toolVSS') and arm in ('replay','backward') and seed in (731,732,733)
    assert variant in ('repeat','full','counted')
    corpus='roleCounts36' if variant=='counted' else 'storyPointer35'
    treatment='full' if variant=='counted' else variant
    kind='counted' if variant=='counted' else 'linked'
    base=f'{mode}-stories35-input4-{arm}-{seed}'
    source=work/(base+'.zip')
    meta=read(source.with_suffix('.json'))
    assert hashbytes(source.read_bytes())==meta['sha256']
    key=f'{mode}-{corpus}-{treatment}'
    path=root/'models'/mode/'weights/candidates'/corpus/(key+'.json')
    if not path.exists():path=root/'runs'/corpus/(key+'.json')
    parity=root/'tests/lineage/simulation'/corpus/(key+'.parity.json')
    if not parity.exists():parity=root/'runs'/corpus/(key+'.parity.json')
    head=read(path)
    ok=next(r for r in read(parity) if r['name']==head['name'])
    assert ok['sha256']==head['sha256'] and ok['maxError']<1e-8
    params=head['params']
    assert head['mode']==mode and params['source']==meta['params']['source']
    assert params['corpus']==corpus and params['projection']==kind and params['treatment']==treatment
    with zipfile.ZipFile(source) as z:
        m=json.loads(z.read('manifest.json'))
        weights=z.read('weights')
    assert 'binding' not in m and 'argumentOrder' not in m
    assert m['simulation']==meta['params']
    assert m['simulation']['seed']==seed and m['simulation']['corpus']==arm and m['mode']==mode
    assert params['inputCondition']==m['simulation']['inputCondition']=='input4'
    assert m['dataset']==params['menu']
    coords=head['binding']['coordinates']
    vector=b64decode(head['binding']['float32le'],validate=True)
    assert len(vector)==4*len(coords)>0
    m['argumentOrder']=kind
    m['binding']=coords
    m['tensors']['binding.weight']=dict(offset=len(weights),shape=[len(coords)])
    m['simulation'].update(projection=kind,continued=meta['sha256'],attachment=hashbytes(path.read_bytes()),
                           treatment=treatment,projectionArchive=head['sha256'])
    data=pack(json.dumps(m,separators=(',',':'),ensure_ascii=False).encode(),weights+vector)
    stem=f'{base}-{variant}'
    report=dict(mode=mode,name=stem,params=m['simulation'],source=base,head=key,sha256=hashbytes(data))
    record=(json.dumps(report,indent=2)+'\n').encode()
    save(work/(stem+'.zip'),data)
    save(work/(stem+'.json'),record)
    save(ledger/(stem+'.json'),record)
    print(stem,report['sha256'])
if __name__=='__main__':attach(sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4])
