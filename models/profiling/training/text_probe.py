"""Can six free completions predict inventory scores? Compare a regularized head to the train mean."""
import json,os
from pathlib import Path
from ratings import rows,EDITION
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.linear_model import Ridge
from sklearn.model_selection import KFold

def encoder():
    from huggingface_hub import snapshot_download
    ref=EDITION['encoder']
    path=os.environ.get('MINILM_PATH') or snapshot_download(ref['name'],revision=ref['revision'],
        allow_patterns=['*.json','*.txt','*.safetensors','1_Pooling/config.json'])
    return SentenceTransformer(str(path),device='cpu',local_files_only=True)

def probe():
    unique={}
    for row in rows('SENTANCES1','data1'):
        parts=[' '.join(row[f'S{i}'].lower().split()) for i in range(1,7)]
        if all(parts) and 18<=int(row['age'])<=95:
            unique.setdefault(tuple(parts),[float(row[k]) for k in ['EX','NR','OP','AG','CN']])
    x=encoder().encode(['. '.join(p) for p in unique],batch_size=32,normalize_embeddings=True)
    y=np.array(list(unique.values()))
    est=np.empty_like(y)
    base=np.empty_like(y)
    for tr,te in KFold(n_splits=5,shuffle=True,random_state=518).split(x):
        est[te]=Ridge(alpha=4).fit(x[tr],y[tr]).predict(x[te])
        base[te]=y[tr].mean(0)
    report={'people':len(x),'meanBaselineRMSE':round(float(np.mean((y-base)**2)**.5),4),
            'textRMSE':round(float(np.mean((y-est)**2)**.5),4),
            'r':dict(zip('EX NR OP AG CN'.split(),[round(float(np.corrcoef(y[:,i],est[:,i])[0,1]),3) for i in range(5)]))}
    print(json.dumps(report,indent=2))
if __name__=='__main__':probe()
