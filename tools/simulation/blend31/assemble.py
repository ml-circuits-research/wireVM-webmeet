"""Append a previously fitted VSS projection to a matched continued archive."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import json
import sys
import zipfile

here = Path(__file__).resolve().parent
root = here.parents[2]
sys.path.insert(0, str(root/'models'))
from common.training.export import archive, packed

work = root/'runs/blend31'
saved = root/'tests/lineage/simulation/blend31'


def load(file):
    return json.loads(file.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def combine(mode, arm, seed):
    assert mode in ('toolVSS','wireVSS') and arm in ('replay','backward')
    assert seed in (731,732,733)
    parent = f'{mode}-web31-input1-{arm}-{seed}'
    pointer = f'{mode}-input1-contrast-{seed}'
    name = f'{mode}-blend31-input1-{arm}-{seed}'
    parent_zip = root/'runs/web31'/(parent+'.zip')
    projection_file = root/'models'/mode/'weights/candidates/fit31'/(pointer+'.json')
    policy = load(parent_zip.with_suffix('.json'))
    projection = load(projection_file)
    assert policy['name']==parent and policy['mode']==mode==projection['mode']
    assert digest(parent_zip)==policy['sha256']
    with zipfile.ZipFile(parent_zip) as z:
        manifest = json.loads(z.read('manifest.json'))
        weights = z.read('weights')
    params = manifest['simulation']
    assert params==policy['params']
    extra = projection['params']
    assert params['seed']==seed and params['corpus']==arm and extra['projection']=='contrast'
    for key in ['arm','seed','source','context','menu','accepted','inputCondition']:
        assert extra[key]==params[key],key
    assert extra['trace']==params['newTrace']
    assert params['inputCondition']=='input1'
    assert manifest['mode']==mode and manifest['dataset']==params['menu']
    assert 'binding' not in manifest and 'binding.weight' not in manifest['tensors']
    parity = load(saved.parent/'fit31'/(mode+'-input1.parity.json'))
    check = next(d for d in parity if d['key']==pointer)
    assert check['weights']==projection['sha256'] and check['source']==params['source']
    tensor = projection['binding']
    values = b64decode(tensor['float32le'],validate=True)
    coords = tensor['coordinates']
    assert len(values)==4*len(coords)>0
    manifest['tensors']['binding.weight'] = dict(offset=len(weights),shape=[len(coords)])
    manifest['binding'] = coords
    params.update(projection='contrast',projectionFile=digest(projection_file),
                  projectionArchive=projection['sha256'],continued=policy['sha256'])
    work.mkdir(parents=True,exist_ok=True)
    out = work/(name+'.zip')
    assert not out.exists()
    archive(out,{'manifest.json':packed(manifest),'weights':weights+values})
    with zipfile.ZipFile(out) as z:
        assert json.loads(z.read('manifest.json'))==manifest
        payload=z.read('weights')
        assert payload[:len(weights)]==weights and payload[len(weights):]==values
    info = dict(mode=mode,name=name,params=params,sha256=digest(out),
                source=parent,projection=pointer,coordinates=len(coords),
                tensor=sha256(values).hexdigest(),assembler=digest(Path(__file__)))
    target = saved/(name+'.json')
    if target.exists():
        assert info==load(target)
    else:
        with target.open('x') as f:
            json.dump(info,f,indent=2)
            f.write('\n')


if __name__=='__main__':
    for seed in (731,732,733):
        combine(sys.argv[1],sys.argv[2],seed)
