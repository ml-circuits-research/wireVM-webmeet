"""Enlarge only the archived wireVSS position table. Preserve all other bytes."""
from pathlib import Path
from hashlib import sha256
import json,sys,zipfile

BASE=Path(__file__).resolve().parents[2]
def extend(target,size):
    release=json.loads((BASE/'models/common/assets/manifest.json').read_bytes())
    name=release['active']['wireVSS']['name']+'.zip'
    source=BASE/'models/wireVSS/weights'/name
    digest=sha256(source.read_bytes()).hexdigest()
    assert digest==release['files'][name]
    with zipfile.ZipFile(source) as z:
        info=json.loads(z.read('manifest.json'))
        buf=z.read('weights')
    table=info['tensors']['pos.weight']
    rows,dim=table['shape']
    assert size>rows and size%rows==0
    start=table['offset']
    end=start+rows*(4+dim)
    repeated=buf[start:start+4*rows]*(size//rows)+buf[start+4*rows:end]*(size//rows)
    for t in info['tensors'].values():
        if t['offset']>=end:t['offset']+=len(repeated)-(end-start)
    table['shape'][0]=size
    info['contextExperiment']=dict(positions=size,source=digest,init='repeat',trained=False)
    with zipfile.ZipFile(target,'x') as z:
        for k,b in [('manifest.json',json.dumps(info,separators=(',',':')).encode()),('weights',buf[:start]+repeated+buf[end:])]:
            z.writestr(zipfile.ZipInfo(k),b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    print(target,sha256(target.read_bytes()).hexdigest())
if __name__=='__main__':extend(Path(sys.argv[1]),int(sys.argv[2]))
