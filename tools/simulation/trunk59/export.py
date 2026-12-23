"""Publish only a cumulative archive with both learned score slots and the pinned joint parent."""
from pathlib import Path
import json,hashlib,sys,zipfile,os
drawing_studies=json.loads((Path(__file__).resolve().parents[1]/"mass38/drawing-studies.json").read_bytes())
root=Path(__file__).resolve().parents[3]
stage=sys.argv[2] if len(sys.argv)>2 else 'trunk59'
assert stage in ('trunk59','align66','compose71','base77','reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies)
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
    if stage in ('base77','reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies):
        assert info['argumentContext']==params['argumentContext']=='prefix'
        assert params['discussionFocus'] and params['partialResults']
        assert params['sourceOrder']==(stage!='base77')
        assert params['reader']==read(schedule)['reader']
        assert params.get('segmentValues',False)==(stage in ('segments81','intents85'))
        if stage=='blend86':
            assert params['composeKnowledge'] and params['inheritedPrefix']
            assert params['parent']==sha(root/'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-order74-731.zip')
        if stage in drawing_studies:
            selection=read(schedule)
            assert params['composeKnowledge'] and params['inheritedPrefix']
            assert params['parent']==sha(root/'models/wireVSS/weights/candidates/mass38'/('wireVSS-mass38-'+selection['parent']+'-731.zip'))
            assert info['dataset']==params['menu']
            if stage in ('endpoints91','targets94'):
                role='endpoint' if stage=='endpoints91' else 'target'
                assert params[role+'Hints'] and params[role+'Menu']==sha(audit/'menu.json')==selection[role+'Menu']
                assert info['dataset']==read(audit/'menu.json')['menu']['dataset']
            elif stage=='units91':
                assert params['unitCases']==selection['units']['manifest']
            else:
                kind=drawing_studies[stage]['kind']
                assert kind in ('contrast','position','history','modifier','quantity','relation','agreement','outcomes')
                assert selection[kind]['selection']==sha(audit/'packs.json')
                if kind=='modifier':
                    sys.path.insert(0,str(root/'tools/simulation'))
                    from modifiers104.binding import exported
                    exported(audit,selection,info)
                if kind=='agreement':
                    sys.path.insert(0,str(root/'tools/simulation'))
                    from match110.contract import exported
                    exported(audit,selection,info)
                if kind=='outcomes':
                    sys.path.insert(0,str(root/'tools/simulation'))
                    from outcomes118.contract import exported
                    exported(audit,selection,info)
                if kind=='relation':
                    assert params['relationMenu']==selection[kind]['menu']==sha(audit/'menu.json')
                    assert params['relationOverlay']==selection[kind]['overlay']==sha(audit/'overlay.json')
                    assert info['dataset']==read(audit/'menu.json')['menu']['dataset']
                    assert info['roles'][-1]==read(audit/'menu.json')['role']
                if kind=='quantity':
                    assert params['quantityMenu']==selection[kind]['menu']==sha(audit.parent/'quantity100/menu.json')
                    assert params['quantityOverlay']==selection[kind]['overlay']==sha(audit.parent/'quantity100/overlay.json')
                    assert info['dataset']==read(audit.parent/'quantity100/menu.json')['menu']['dataset']
                    assert info['roles'][-1]==2768582060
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
