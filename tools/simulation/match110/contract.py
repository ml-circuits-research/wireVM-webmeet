"""Offline validation for a local release using learned graph relations."""
from hashlib import sha256
import json
from pathlib import Path


def exported(audit, spec, info):
    def hash_file(path):
        return sha256(path.read_bytes()).hexdigest()
    def read(path):
        return json.loads(path.read_bytes())

    link = spec['agreement']
    file = audit / 'packs.json'
    doc = read(file)
    assert link['selection'] == hash_file(file)
    assert link['runtime'] == hash_file(Path(__file__).with_name('runtime.mjs'))
    assert doc['sources'] == sha256(json.dumps(spec['sources'], ensure_ascii=False, separators=(',',':')).encode()).hexdigest()
    assert doc['complete'] and doc['version'] == 'match110.draw.view.v1'
    assert doc['schedule'] == spec['control'] == hash_file(audit.parent / doc['control'] / 'schedule.json')
    assert doc['parent'] == spec['parents']['wireVSS']
    assert doc['counts']['rows'] == spec['rows']
    sim = info['simulation']
    target = dict(version=doc['version'], roles=doc['roles'],
                  registry=sha256(json.dumps(doc, ensure_ascii=False, separators=(',',':')).encode()).hexdigest())
    assert sim['agreement'] == sim['joint']['agreement'] == target
    assert sim['joint']['schedule'] == link['epochs']
    assert info['mode'] == 'wireVSS' and info['variant'] == 'twice'
    roles = info['roles']
    assert all(isinstance(r,int) and 0 <= r < 2**53 for r in roles)
    assert len(set(roles)) == len(roles)
    assert [r for r in roles if r >= 2**32] == target['roles'] == roles[-len(target['roles']):]
    assert info['tensors']['messages.weight']['shape'][0] == 2*(1+len(roles))
