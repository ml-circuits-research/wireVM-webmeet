"""Load supervision once and recheck every typed form against its primitive."""
import gzip, json
from hashlib import sha256
from pathlib import Path
import numpy as np

def load(audit, spec, sources, sets):
    info=spec['intentLabels']
    labels=(audit/'forms.bin.gz').read_bytes()
    table=(audit/'menu.json').read_bytes()
    assert sha256(labels).hexdigest()==info['labels']
    assert sha256(table).hexdigest()==info['menu']
    table=json.loads(table)
    world=Path(__file__).resolve().parents[4]/'sop-llm-dataset/worlds/diagram/editor/intents.json'
    assert sha256(world.read_bytes()).hexdigest()==table['source']
    forms=np.frombuffer(gzip.decompress(labels),dtype='u1')
    operations=np.asarray([f['operation'] for f in table['forms']])
    assert len(forms)==info['steps']
    i=0
    batches=[]
    for name,(batch,mask) in zip(sources,sets,strict=True):
        count=info['sizes'][name]
        assert count==len(batch.gold)==len(mask)
        f=forms[i:i+count]
        assert np.array_equal(operations[f],batch.gold[:,2])
        batches.append(f)
        i+=count
    assert i==len(forms)
    return table,batches
