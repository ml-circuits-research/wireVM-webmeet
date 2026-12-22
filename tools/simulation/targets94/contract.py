"""Validate the single-factor edit-target extension at every load boundary."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import sys

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from endpoints91.contract import canonical, legacy, lineage, read, root

here = Path(__file__).resolve().parent
directory = lineage / 'targets94'
base = lineage / 'blend86/schedule.json'
runs = root / 'runs'
edits = ('tool.draw-set', 'tool.draw-scale', 'tool.draw-rename')
find = 'tool.draw-find'
value = 'vm.value'


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()


def verify(target):
    vocabulary = read(lineage/'coverage/classes.json')
    assert target['catalog'] == vocabulary['catalog']
    assert target['classes'] == vocabulary['classes']
    assert len(bytes.fromhex(target['targetDigest'])) == 32
    menu = target['menu']
    assert menu['dataset'] != vocabulary['dataset'] and len(bytes.fromhex(menu['dataset'])) == 32
    assert len(menu['ops']) == len(set(menu['ops']))
    old = deepcopy(menu)
    old['dataset'] = vocabulary['dataset']
    enabled = [[False]*len(row) for row in menu['domain']]
    val = vocabulary['classes'].index(value)
    for op in edits:
        code = menu['ops'].index(op)
        role = menu['slots'][code].index('target')
        assert role == 0 and old['domain'][code][role][val] is True
        old['domain'][code][role][val] = False
        enabled[code][role] = True
    assert canonical(old.pop('currentSlots')) == canonical(enabled)
    # All other domains, IDs, constants, features, dimensions and slots are
    # the original blend86 contract. In particular, arrows stay unchanged.
    assert canonical(old) == legacy
    return old, menu


def tables(stage, token):
    path = lineage/stage/'menu.json'
    assert token == digest(path)
    return verify(read(path))


def scheduled(stage, info, record, inventory):
    token = record['targetMenu']
    assert token == inventory['targetMenu']
    old, menu = tables(stage, token)
    assert info['dataset'] == old['dataset']
    assert record['control'] == digest(base)
    return old, menu


def score_menu(info, physical):
    settings = info['simulation']
    stage = settings['corpus'].removeprefix('mass38-')
    old, menu = tables(stage, settings['targetMenu'])
    assert physical == old and info['dataset'] == menu['dataset']
    return menu
