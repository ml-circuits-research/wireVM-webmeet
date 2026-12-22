"""Verify the matched training run and retain each compact counted projection."""
from hashlib import sha256
from base64 import b64decode
import sys

from signals import work,base,ledger,root,here,check,digest,read,emit
from count_archive import packed
from pool import original


def copy(path,dest):
    target=dest/path.name
    if target.exists() or '--check' in sys.argv:
        assert path.read_bytes()==target.read_bytes()
    else:
        dest.mkdir(exist_ok=True,parents=True)
        with target.open('xb') as f:f.write(path.read_bytes())


def store():
    gates,pool,slots,order,coverage,prior=check()
    copy(work/'coverage.json',ledger)
    copy(work/'counts.jsonl',ledger)
    record={}
    for mode in ('toolVSS','wireVSS'):
        name=mode+'-roleCounts36-full'
        path=work/(name+'.json')
        before=base/(mode+'-storyPointer35-full.json')
        candidate=read(path)
        original_fit=read(before)
        params=candidate['params']
        assert params['source']==params['backbone']==digest(original(mode))
        assert params['trainer']==digest(here/'fit_counts.py')
        assert params['collector']==digest(here.parent/'storyPointer35/train_stories.py')
        assert params['countCoverage']==digest(work/'coverage.json')
        assert all(params[k]==v for k,v in gates.items())
        assert params['projection']=='counted' and params['corpus']=='roleCounts36'
        for k in ('arm','seed','context','inputCondition','menu','backbone','source','roleData','roleTrace',
                  'roleRows','roleSlots','slots','schedules','tranche','treatment','pool','coverage','policyCoverage'):
            assert original_fit['params'][k]==params[k]
        fit=candidate['log']
        reference=original_fit['log']
        assert fit['pairsSHA']==reference['pairsSHA']==coverage['pairsSHA']
        assert fit['pairs']==reference['pairs']==pool['comparisons']
        assert fit['before']==reference['before']
        assert fit['losses'][0]==reference['losses'][0]
        tensor=candidate['binding']
        assert len(b64decode(tensor['float32le'],validate=True))==4*len(tensor['coordinates'])
        assert params['coefficients']==sha256(packed(tensor)).hexdigest()
        parent_coords=set(map(tuple,original_fit['binding']['coordinates']))
        coords=set(map(tuple,tensor['coordinates']))
        assert parent_coords<coords
        added=sorted(coords-parent_coords)
        assert all(r==0 and 3<=s<3+coverage['width'] for _,_,r,s in added)
        cross=work/(name+'.cross.json')
        status=work/(name+'.parity.json')
        [p]=read(status)
        assert p['name']==candidate['name']==name and p['sha256']==candidate['sha256']==digest(path.with_suffix('.zip'))
        assert 0<=p['maxError']<1e-8 and p['probes']==len(candidate['parity'])==len(read(cross))
        copy(path,root/'models'/mode/'weights/candidates/roleCounts36')
        copy(cross,ledger)
        copy(status,ledger)
        record[mode]=dict(earlier=digest(before),counted=digest(path),pairs=fit['pairs'],schedule=fit['pairsSHA'],
                          initialLoss=fit['losses'][0],before=fit['before'],linked=reference['after'],
                          countedAfter=fit['after'],extraCoordinates=added)
        print(name,p['probes'],p['maxError'],p['sha256'])
    file=ledger/'matched.json'
    if file.exists() or '--check' in sys.argv:
        from json import loads
        assert read(file)==loads(packed(record))
    else:
        emit(file,record)


if __name__=='__main__':
    store()
