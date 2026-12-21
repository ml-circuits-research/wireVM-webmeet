import json,zipfile
from hashlib import sha256
import numpy as np

def packed(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()

def archive(dest,files):
    with zipfile.ZipFile(dest,'w') as f:
        for name,content in files.items():
            f.writestr(zipfile.ZipInfo(name),content,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest(),flush=True)

def export(model,config,roles,path):
    mode=model.mode
    weights={k:v.cpu() for k,v in model.state_dict().items()}
    stride=max(map(len,config['slots']))
    if len(weights['role.weight'])!=len(config['ops'])*stride:
        raise ValueError('Argument table differs from exported menu')
    pack_weights(path,weights,dict(mode=mode,dataset=config['dataset'],variant='twice',roles=roles))

def pack_weights(path,weights,metadata):
    body=bytearray()
    info={}
    for key,param in weights.items():
        x=param.float().numpy()
        info[key]=dict(offset=len(body),shape=x.shape)
        if len(x.shape)==1:
            body.extend(x.astype('<f4').tobytes())
        else:
            scale=np.maximum(abs(x).max(axis=1,keepdims=True),1e-12)/127
            q=np.rint(x/scale).clip(-127,127).astype('i1')
            body.extend(scale.astype('<f4').tobytes())
            body.extend(q.tobytes())
        assert len(body)%4==0
    files={'manifest.json':packed(dict(mode=metadata['mode'],dataset=metadata['dataset'],tensors=info,**{k:v for k,v in metadata.items() if k not in ('mode','dataset')})),'weights':body}
    archive(path,files)

