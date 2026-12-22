"""Build the matched prior and refreshed schedules. No evaluation labels or writer prompts."""
from pathlib import Path
from hashlib import sha256
from collections import Counter
import json
import sys
import gzip
import numpy as np

here=Path(__file__).resolve().parent
root=here.parents[2]
runs=root/'runs'
logs=root/'tests/lineage/simulation'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:sha256(p.read_bytes()).hexdigest()
def save(path,body):
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists():
        with path.open('xb') as f:f.write(body)
    assert path.read_bytes()==body,path
def dump(path,record):
    save(path,(json.dumps(record,indent=2)+'\n').encode())

def previous(stage):
    parent=logs/'trunk59'
    old=logs/'compose71/schedule.json'
    prior=read(old)
    mode='wireVSS'
    path=root/'models'/mode/'weights/candidates/mass38/wireVSS-mass38-trunk59-731.zip'
    archive=read(path.with_suffix('.json'))
    assert digest(path)==archive['sha256']==read(parent/'audit.json')['archives'][mode]['archive']
    assert digest(path)==digest(runs/'mass38'/path.name)
    assert archive['params']['relabel']==digest(parent/'schedule.json')
    assert archive['params']['nominalSpans'] and prior['menu']==digest(logs/'product38/menu.json')
    out=dict(stage=stage,parent='trunk59',parents={mode:digest(path)},prior=digest(parent/'schedule.json'),
             previousSelection=digest(old),menu=prior['menu'],sources={},rows=prior['rows'],missing=prior['missing'],
             weightedDecisions=prior['weightedDecisions'],operations=Counter(prior['operations']))
    assert prior['rows']==140296
    out['reader']={k:v for k,v in read(root.parent/'soplang-nlu/tests/fixtures/webmeet/source-order.json').items()
                   if k in ('bundle','model')}
    out['refreshed']={}
    for key,entry in prior['sources'].items():
        used=key
        spec=dict(entry)
        if 'weights' in spec and 'weightFile' not in spec:
            spec['weightFile']='lookup41/balanced45/'+Path(key).name+'.f32'
        if stage!='base77' and ('lookup41-' in key or 'composition60-' in key):
            used='mass38/order74-refresh-'+Path(key).name
            proof=read(runs/used/'refresh.json')
            assert proof['original']==key and proof['old']==entry['trace'] and proof['rows']==entry['rows']
            assert read(runs/used/'overlap.json')['reader']==out['reader']
            out['refreshed'][used]=proof
            spec.update(original=key,trace=proof['trace'],packed=proof['packed'],accepted=read(runs/used/'input4.json')['accepted'])
        assert used not in out['sources']
        out['sources'][used]=spec
    if stage!='base77':assert sum(r['rows'] for r in out['refreshed'].values())==77133+8808
    return out

def review(stage):
    out=previous(stage)
    if stage=='order74':add_training(out)
    verify(out)

def verify(out):
    stage=out['stage']
    spec=out['sources']
    assert sum(q['rows'] for q in spec.values())==out['rows']
    total=Counter()
    counted=0
    for key,entry in spec.items():
        path=runs/key
        meta=read(path/'input4.json')
        assert digest(path/'input4.jsonl')==entry['trace']==meta['trace']
        assert meta['rows']==entry['rows']
        if 'packed' in entry:assert entry['packed']==digest(path/'input4.npz')
        with np.load(path/'input4.npz') as z:
            assert len(z['lens'])==entry['rows'] and not z['dev'].any()
            gold=z['gold']
            mask=z['mask']>0 if 'mask' in z else np.ones(len(gold),bool)
            total.update((meta['menu']['ops'][op] or 'STOP') for op in gold[mask,2])
            if 'weights' in entry:
                file=logs/entry['weightFile']
                assert digest(file)==entry['weights']
                vals=np.fromfile(file,dtype='<f4')
                assert len(vals)==entry['rows'] and (vals>0).all()
                counted+=np.sum(vals[gold[:,0]],dtype=np.float64)
    assert abs(counted-out['weightedDecisions'])<1,(counted,out['weightedDecisions'])
    assert total==Counter(out['operations']) and total['STOP']==out['rows']
    assert sorted(op for op in meta['menu']['ops'][1:] if not total[op])==sorted(out['missing'])
    file=logs/stage/'schedule.json'
    dump(file,out)
    print(stage,len(spec),out['rows'],sum(total.values()),len(out['refreshed']),out['missing'],digest(file))

def add_training(out):
    from additions import extend
    extend(out)

if __name__=='__main__':
    stage=sys.argv[1]
    assert stage in ['base77','reading77','order74']
    review(stage)
