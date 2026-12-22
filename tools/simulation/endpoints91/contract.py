"""Verify the only compatible menu migration. No feature or role remapping."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import json

root=Path(__file__).resolve().parents[3]
lineage=root/'tests/lineage/simulation'
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:sha256(p.read_bytes()).hexdigest()
canonical=lambda s:sha256(json.dumps(s,sort_keys=True).encode()).hexdigest()
legacy='c36d09b037ccdbd3e6c77fad5629ed92257db5710fc0574da32284dc017c4376'

def tables(stage,token):
    path=lineage/stage/'menu.json'
    assert token==digest(path)
    target=read(path)
    classes=read(lineage/'coverage/classes.json')
    assert target['catalog']==classes['catalog']
    assert target['classes']==classes['classes']
    menu=target['menu']
    old=deepcopy(menu)
    assert len(menu['ops'])==len(set(menu['ops'])) and menu['dataset']!=classes['dataset']
    k=menu['ops'].index('tool.draw-arrow')
    assert menu['slots'][k]==['from','to']
    assert old.pop('currentSlots')==[[i==k and j<2 for j in range(len(row))]
        for i,row in enumerate(menu['domain'])]
    old['dataset']=classes['dataset']
    value=target['classes'].index('vm.value')
    for j in (0,1):
        assert old['domain'][k][j][value] is True
        old['domain'][k][j][value]=False
    assert canonical(old)==legacy
    return old,menu

def scheduled(stage,info,record,inventory):
    token=record['endpointMenu']
    assert token==inventory['endpointMenu']
    old,menu=tables(stage,token)
    assert info['dataset'] in (old['dataset'],menu['dataset'])
    return old,menu

def score_menu(info,physical):
    # The calibration rows contain only profile operations. Keep their exact
    # old representation and use the same larger policy mask as the new editor.
    settings=info['simulation']
    stage=settings['corpus'].removeprefix('mass38-')
    old,menu=tables(stage,settings['endpointMenu'])
    assert physical==old and menu['dataset']==info['dataset']
    return menu
