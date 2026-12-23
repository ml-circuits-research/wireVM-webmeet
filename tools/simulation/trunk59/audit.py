"""Verify the published archives against their training schedule, using committed files only."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile
import sys

drawing_studies=json.loads((Path(__file__).resolve().parents[1]/"mass38/drawing-studies.json").read_bytes())
root = Path(__file__).resolve().parents[3]
base = root/'tests/lineage/simulation'
stage = sys.argv[1] if len(sys.argv)>1 else 'trunk59'
here = base/stage
read = lambda path: json.loads(path.read_bytes())
digest = lambda path: sha256(path.read_bytes()).hexdigest()
spec = read(here/'schedule.json')
prior = base/spec['parent']/'schedule.json'
assert digest(prior) == spec['prior']
parent = read(prior)
sources = spec['sources']
assert sum(r['rows'] for r in sources.values()) == spec['rows']
if stage=='trunk59':
    assert parent['rows'] + spec['recovered'] - spec['unconfirmed'] - spec['duplicates'] == spec['rows']
elif stage=='align66':
    assert parent['rows']==spec['rows'] and parent['operations']==spec['operations']
elif stage in ('base77','reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies):
    selection = base/'compose71/schedule.json'
    assert digest(selection)==spec['previousSelection']
    assert read(selection)['rows']+spec.get('added',0)==spec['rows']
    assert digest(here/'schedule.json')==read(here/'inventory.json')['schedule']
else:
    assert parent['rows']+spec['added']==spec['rows']
report = dict(parentRows=parent['rows'], rows=spec['rows'], sources=len(sources),
              missingOperations=spec['missing'], archives={})
common = None
modes=('wireVSS','toolVSS') if stage in ('trunk59','align66') else ('wireVSS',)
for mode in modes:
    directory = root/'models'/mode/'weights/candidates/mass38'
    prefix = mode+'-mass38-'
    archive = directory/(prefix+stage+'-731.zip')
    old = directory/(prefix+spec['parent']+'-731.zip')
    rec = read(archive.with_suffix('.json'))
    assert digest(archive) == rec['sha256']
    params = rec['params']
    with ZipFile(archive) as z:
        manifest = json.loads(z.read('manifest.json'))
        assert manifest['mode'] == mode and manifest['simulation'] == params
        assert {'current.weight', 'gain.weight'} <= manifest['tensors'].keys()
        if stage in ('base77','reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies):
            assert manifest['argumentContext']==params['argumentContext']=='prefix'
            assert params['discussionFocus'] and params['partialResults']
            assert params['sourceOrder']==(stage!='base77') and params['reader']==spec['reader']
            assert {'previous.weight','earlier.0.weight','earlier.1.weight'} <= manifest['tensors'].keys()
    joint = params['joint']
    if stage in ('base77','reading77'):
        original = read(directory/(prefix+'prefix73-731.json'))
        assert joint['schedule']==original['params']['schedule']
    if stage=='intents85':
        matched=read(directory/(prefix+'segments81-731.json'))
        assert spec['intentControl']==digest(base/'segments81/schedule.json')
        assert manifest['intentTable']==read(here/'menu.json')
        assert params['intentTable']==joint['intentTable']==digest(here/'menu.json')
        assert params['intentLabels']==joint['intentLabels']==digest(here/'forms.bin.gz')
        assert joint['schedule']==matched['params']['joint']['schedule']
        assert params['segmentValues'] and joint['segmentValues']
        assert manifest['tensors']['intent.goal.weight']['shape'][0]==len(manifest['intentTable']['intents'])
    if stage=='opening86':
        assert digest(base/'order74/schedule.json')==spec['control']
        assert joint['schedule']==read(directory/(prefix+'order74-731.json'))['params']['joint']['schedule']
        assert spec['orderedOpening']==digest(base/'openings86/comparison.json')
        assert sum(r['replacements'] for r in spec['refreshed'].values())==1087
    if stage=='segments81':
        matched=read(directory/(prefix+'order74-731.json'))
        assert joint['schedule']==matched['params']['joint']['schedule']
        assert params['segmentValues'] and joint['segmentValues']
        assert digest(base/'order74/schedule.json')==spec['control']
    if stage=='align66':
        assert joint['schedule']==spec['batches']==read(old.with_suffix('.json'))['params']['joint']['schedule']
    if stage=='blend86':
        assert spec['parent']=='order74' and spec['blend']['baseRows']==parent['rows']
        assert params['inheritedPrefix'] and joint['inheritedPrefix']
        assert params['composeKnowledge'] and joint['composeKnowledge']
    if stage in drawing_studies:
        assert params['inheritedPrefix'] and joint['inheritedPrefix']
        assert params['composeKnowledge'] and joint['composeKnowledge']
        setup=drawing_studies[stage]
        assert spec['control']==digest(base/setup['control']/'schedule.json')
        assert manifest['dataset']==params['menu']==joint['menu']
        if stage in ('endpoints91','targets94'):
            role='endpoint' if stage=='endpoints91' else 'target'
            flag=role+'Hints'
            key=role+'Menu'
            assert params[flag] and joint[flag]
            assert params[key]==joint[key]==spec[key]==digest(here/'menu.json')
            assert manifest['dataset']==read(here/'menu.json')['menu']['dataset']
            assert joint['schedule']==read(directory/(prefix+'blend86-731.json'))['params']['joint']['schedule']
        elif stage=='units91':
            assert digest(here/'components.json')==spec['units']['record']
            assert params['unitCases']==joint['unitCases']==spec['units']['manifest']
        else:
            kind=setup['kind']
            assert kind in ('contrast','position','history','modifier','quantity','relation','agreement','outcomes')
            assert spec[kind]['selection']==digest(here/'packs.json')
            if kind=='modifier':
                sys.path.insert(0,str(root/'tools/simulation'))
                from modifiers104.binding import exported
                exported(here,spec,manifest)
            if stage in ('repair112','graphs112','orientation119'):
                matched=read(base/setup['control']/'schedule.json')
                assert kind=='history' and spec['history']['reference']==setup['control']
                assert spec['rows']==matched['rows'] and rec['ops']==matched['operations']
                assert joint['schedule']==spec['history']['epochs']
                assert len(spec['refreshed'])==18 and spec['history']['replaced']==4906
            if stage=='orientation119':
                assert spec['orientation']['proof']==digest(here/'changes.jsonl.gz')
                assert spec['orientation']['original']==digest(base/'repair112/packs.json')
                assert spec['orientation']['affected']==740
                assert spec['orientation']['canonical']==['from','to']
            candidate=directory/(prefix+setup['control']+'-731.json')
            if kind in ('modifier','history','agreement','outcomes') and (stage not in ('repair112','graphs112') or candidate.exists()):
                original=read(candidate)
                if kind=='agreement':
                    assert spec['agreement']['reference']==original['sha256']
                assert joint['schedule']==original['params']['joint']['schedule']
                assert rec['ops']==original['ops']
            if kind=='agreement':
                sys.path.insert(0,str(root/'tools/simulation'))
                from match110.contract import exported
                exported(here,spec,manifest)
            if kind=='outcomes':
                sys.path.insert(0,str(root/'tools/simulation'))
                from outcomes118.contract import exported
                assert spec['outcomes']['reference']==original['sha256']
                exported(here,spec,manifest)
            if kind=='relation':
                assert params['relationMenu']==joint['relationMenu']==digest(here/'menu.json')
                assert params['relationOverlay']==joint['relationOverlay']==digest(here/'overlay.json')
                assert manifest['dataset']==read(here/'menu.json')['menu']['dataset']
                assert manifest['roles'][-1]==read(here/'menu.json')['role']
                assert joint['schedule']==read(directory/(prefix+'paths100-731.json'))['params']['joint']['schedule']
                assert not params.get('quantityMenu')
            if kind=='quantity':
                assert params['quantityMenu']==joint['quantityMenu']==digest(base/'quantity100/menu.json')
                assert params['quantityOverlay']==joint['quantityOverlay']==digest(base/'quantity100/overlay.json')
                assert manifest['dataset']==read(base/'quantity100/menu.json')['menu']['dataset']
                assert manifest['roles'][-1]==2768582060
            assert not params.get('endpointHints') and not params.get('targetHints')
    assert digest(old) == spec['parents'][mode] == params['parent'] == joint['source']
    assert params['relabel'] == joint['relabel'] == digest(here/'schedule.json')
    assert params['inputCondition'] == joint['inputCondition'] == 'input4'
    assert params['acknowledgement'] and params['nominalSpans'] and joint['nominalSpans']
    assert len(params['scoreSlots']) == 2 and params['profileTraining'] == 'profile43'
    assert params['approved'] == sum(rec['log']['counts'].values())
    coverage = rec['coverage']
    assert sources.keys() == coverage.keys()
    for name, batch in sources.items():
        assert all(batch[k] == coverage[name][k] for k in ('trace','rows'))
    assert rec['ops'] == spec['operations'] and rec['missing'] == spec['missing']
    decisions = sum(pack['decisions'] for pack in coverage.values())
    masked = sum(pack['masked'] for pack in coverage.values())
    assert decisions - masked == sum(rec['ops'].values())
    assert len(rec['jointLog']) == joint['passes'] == len(joint['schedule'])
    assert all(epoch['decisions'] == decisions for epoch in rec['jointLog'])
    signature = (coverage, joint['schedule'], params['sourcePacks'], rec['log']['counts'])
    if common is None:
        common = signature
    assert signature == common
    report['archives'][mode] = dict(parent=digest(old), archive=digest(archive),
        manifest=digest(archive.with_suffix('.json')), passes=joint['passes'],
        decisionsPerPass=decisions, maskedPerPass=masked, scoreLabels=params['approved'])
if len(modes)>1:
    report['equalCoverageOrderAndScoreCounts'] = True
else:
    report['scope'] = 'wireVSS only, review 72'
output = here/'audit.json'
if output.exists():
    assert read(output) == report
else:
    output.write_text(json.dumps(report, indent=2)+'\n')
print(json.dumps(report, indent=2))
