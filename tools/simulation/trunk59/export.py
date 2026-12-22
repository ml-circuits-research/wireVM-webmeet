"""Publish only a cumulative archive with both learned score slots and the pinned joint parent."""
from pathlib import Path
import json,hashlib,sys,zipfile,os
root=Path(__file__).resolve().parents[3]
stage=sys.argv[2] if len(sys.argv)>2 else 'trunk59'
assert stage in ('trunk59','align66','compose71','base77','reading77','order74','segments81','intents85','opening86','blend86','endpoints91','units91')
audit=root/'tests/lineage/simulation'/stage
read=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
schedule=audit/'schedule.json'
mode=sys.argv[1]
assert mode in ('wireVSS','toolVSS')
name=mode+'-mass38-'+stage+'-731'
src=root/'runs/mass38'/(name+'.zip')
joint=root/'runs'/stage/(name+'-joint.zip')
log=read(src.with_suffix('.json'))
params=log['params']
assert params['parent']==params['joint']['source']==read(schedule)['parents'][mode]
assert params['source']==sha(joint)==read(joint.with_suffix('.json'))['sha256']
assert params['relabel']==sha(schedule)
assert sha(src)==log['sha256']
assert log['ops']==read(schedule)['operations']
assert params['inputProjection']=='pointer' and params['nominalSpans'] and len(params['scoreSlots'])==2
assert set(log['log']['gains'])=={'tool.profile-infer','tool.profile-observe'}
with zipfile.ZipFile(src) as z:
    info=json.loads(z.read('manifest.json'))
    assert info['simulation']==params and info['mode']==mode
    if stage in ('base77','reading77','order74','segments81','intents85','opening86','blend86','endpoints91','units91'):
        assert info['argumentContext']==params['argumentContext']=='prefix'
        assert params['discussionFocus'] and params['partialResults']
        assert params['sourceOrder']==(stage!='base77')
        assert params['reader']==read(schedule)['reader']
        assert params.get('segmentValues',False)==(stage in ('segments81','intents85'))
        if stage=='blend86':
            assert params['composeKnowledge'] and params['inheritedPrefix']
            assert params['parent']==sha(root/'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-order74-731.zip')
        if stage in ('endpoints91','units91'):
            selection=read(schedule)
            assert params['composeKnowledge'] and params['inheritedPrefix']
            assert params['parent']==sha(root/'models/wireVSS/weights/candidates/mass38'/('wireVSS-mass38-'+selection['parent']+'-731.zip'))
            assert info['dataset']==params['menu']
            if stage=='endpoints91':
                assert params['endpointHints'] and params['endpointMenu']==sha(audit/'menu.json')==selection['endpointMenu']
                assert info['dataset']==read(audit/'menu.json')['menu']['dataset']
            else:
                assert params['unitCases']==selection['units']['manifest']
        if stage=='intents85':
            assert info['intentTable']==read(audit/'menu.json')
            assert params['intentTable']==sha(audit/'menu.json')
            assert params['intentLabels']==sha(audit/'forms.bin.gz')
            assert all(k in info['tensors'] for k in ('intent.goal.weight','intent.extra.weight','intent.hint.weight'))
        assert all(k in info['tensors'] for k in ('previous.weight','earlier.0.weight','earlier.1.weight'))
    assert all(k in info['tensors'] for k in ['current.weight','gain.weight'])
dest=root/'models'/mode/'weights/candidates/mass38'
for f in [src,src.with_suffix('.json')]:
    if (dest/f.name).exists():assert sha(dest/f.name)==sha(f)
    else:os.link(f,dest/f.name)
print(name,sha(src))
