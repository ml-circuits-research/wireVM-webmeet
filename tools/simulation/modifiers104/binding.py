"""Validation and export for matched training-only changes to a wireVSS policy."""
from hashlib import sha256
import json
from pathlib import Path

from roles103 import expand

here = Path(__file__).resolve().parent
read = lambda path: json.loads(path.read_bytes())
digest = lambda path: sha256(path.read_bytes()).hexdigest()


def checked(audit, specs):
    change = read(audit/'packs.json')
    assert specs['modifier']['selection'] == digest(audit/'packs.json')
    assert change['kind'] == audit.name == specs['stage']
    assert change['script'] == digest(here/'schedules.py')
    prior = audit.parent / change['base'] / 'schedule.json'
    assert specs['control'] == digest(prior)
    original = read(prior)
    assert specs == dict(original,stage=audit.name,control=digest(prior),
                         modifier=dict(selection=digest(audit/'packs.json'),inheritedSelection=original['control']))
    assert list(specs['sources']) == list(original['sources'])
    if audit.name=='suffix105':
        assert change['objective'] == digest(here/'suffix.py')
    return change


def prepare(audit, specs, info, state, parent):
    change = checked(audit, specs)
    metadata = dict(modifier=specs['modifier']['selection'], matchedControl=change['reference'])
    if audit.name=='roles103':
        doc = expand.registry(audit/'pairs96.json',change['registry'],specs)
        info, state = expand.inherit(doc, info, state, parent)
        metadata['graphRoles'] = expand.binding(doc)
    elif audit.name=='lexical104':
        metadata['lexicalUpdates'] = ['words.weight','lexical.weight','lexical.bias']
    elif audit.name=='suffix105':
        metadata['suffixObjective'] = change['objective']
    else:
        raise ValueError(audit.name)
    return change, metadata, info, state


def exported(audit, specs, manifest):
    change = checked(audit,specs)
    joint = manifest['simulation']['joint']
    assert joint['matchedControl'] == change['reference']
    assert joint['modifier'] == specs['modifier']['selection']
    assert joint['schedule'] == change['epochs'] and joint['seed'] == change['seed']
    assert all(not k.startswith('suffix.') for k in manifest['tensors'])
    if audit.name=='roles103':
        doc = expand.registry(audit/'pairs96.json',change['registry'],specs,rehash=False)
        expand.verify_export(doc,manifest)
    elif audit.name=='lexical104':
        assert joint['lexicalUpdates'] == ['words.weight','lexical.weight','lexical.bias']
        assert set(joint['lexicalUpdates']) <= set(manifest['tensors'])
    else:
        assert audit.name=='suffix105' and joint['suffixObjective'] == change['objective']
