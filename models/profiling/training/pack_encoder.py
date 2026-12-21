"""Pack the frozen all-MiniLM-L6-v2 encoder for the same SIMD kernel as the local policies."""
from pathlib import Path
import sys
import numpy as np
from text_probe import encoder
from ratings import DEST
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from common.training.export import archive,packed

def pack():
    model=encoder()
    vocab=dict(sorted(model.tokenizer.get_vocab().items(),key=lambda item:item[1]))
    body=bytearray()
    tensors={}
    for key,param in model[0].auto_model.state_dict().items():
        if key.startswith("pooler."):continue
        array=param.cpu().numpy().astype('<f4')
        tensors[key]=dict(offset=len(body),shape=array.shape)
        if array.ndim==1:
            body.extend(array.tobytes())
        else:
            scale=np.maximum(abs(array).max(axis=1,keepdims=True),1e-12)/127
            body.extend(scale.astype('<f4').tobytes())
            body.extend(np.rint(array/scale).clip(-127,127).astype('i1').tobytes())
    DEST.mkdir(exist_ok=True)
    archive(DEST/'encoder.zip',{'vocab.json':packed(vocab),'manifest.json':packed(tensors),'weights':body})
if __name__=='__main__':pack()
