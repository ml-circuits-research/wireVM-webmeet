"""The full product38 relation with the two optional draw-arrow domains."""
from collections import Counter
from copy import deepcopy
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
root = here.parents[2]
lineage = root / 'tests/lineage/simulation'
original = lineage / 'product38'
sys.path.insert(0, str(here.parent / 'product38'))
import inventory
import exposures

arrow = 'tool.draw-arrow'
node, value = 'draw.node', 'vm.value'
roles = ('from', 'to')
original_header = 'c36d09b037ccdbd3e6c77fad5629ed92257db5710fc0574da32284dc017c4376'


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()


def canonical(obj):
    return json.dumps(obj, sort_keys=True).encode()


def declarations():
    """Verify SOP declarations and obtain type tags from the same static encoder."""
    token = subprocess.check_output(['node', here/'declarations.mjs'], cwd=root, text=True).strip()
    js = """
    import legacy from './wireVMTools/common/effect-profile.mjs'
    import {endpointDigest} from './wireVMTools/diagram/endpoint-menu.mjs'
    import {seed} from './models/common/encoder.mjs'
    const sources=legacy.profile.fields['vm.value'].source.type.filter(k=>k!=='vm.catalog')
    const tags=Object.fromEntries(sources.map(k=>[k,seed('v'+k)]))
    console.log(JSON.stringify({endpointDigest,tags}))
    """
    info = json.loads(subprocess.check_output(['node','--input-type=module','-e',js], cwd=root))
    assert token == info['endpointDigest']
    tags = {v:k for k,v in info['tags'].items()}
    assert len(tags) == len(info['tags']) and 'channel.turn' in tags.values()
    return token, tags


class Product:
    """Validate the exact delta before any pack is considered."""
    def __init__(self, target, declaration):
        token, self.tags = declaration
        legacy = inventory.menu
        base = inventory.load(lineage/'coverage/classes.json')
        self.base_digest = digest(original/'menu.json')
        self.endpoint_digest = token
        assert inventory.load(original/'totals.json')['menu'] == self.base_digest
        assert target['endpointDigest'] == token
        assert target['classes'] == base['classes'] == exposures.classes
        assert target['catalog'] == base['catalog'] == legacy['constants']
        self.classes = base['classes']
        self.constants = base['catalog']
        self.target = target['menu']
        assert self.target['dataset'] != base['dataset']
        assert len(bytes.fromhex(self.target['dataset'])) == 32
        assert self.target['constants'] == len(self.constants)
        base_menu = self.base = deepcopy(self.target)
        base_menu['dataset'] = base['dataset']
        assert base_menu['ops'] == [None]+[op['op'] for op in legacy['operations'][1:]]
        assert base_menu['slots'] == [[r['key'] for r in op['slots']] for op in legacy['operations']]
        self.code = op = base_menu['ops'].index(arrow)
        assert base_menu['slots'][op] == list(roles)
        width = max(map(len,base_menu['slots']))
        allowed = [[i == op and j < 2 for j in range(width)] for i in range(len(base_menu['ops']))]
        assert canonical(base_menu.pop('currentSlots')) == canonical(allowed), 'Unexpected current-input mask'
        v = self.classes.index(value)
        for j in range(2):
            assert base_menu['domain'][op][j][v] is True
            base_menu['domain'][op][j][v] = False
        assert sha256(canonical(base_menu)).hexdigest() == original_header, 'Non-endpoint menu change'
        assert all(x['dataset'] == base['dataset'] for x in legacy['contracts'] if x['input']=='input4')
        self.operations = deepcopy(legacy['operations'])
        for item, mask in zip(self.operations, base_menu['domain'], strict=True):
            for j, field in enumerate(item['slots']):
                types = [k for k,ok in zip(self.classes,mask[j],strict=True) if ok]
                assert types == field['types']
                if item['op'] == arrow:
                    assert types == [node]
                    field['types'].append(value)
        self.patterns = list(self.generate())
        self.by_type = {(p['op'],tuple(p['slots'].values())):p for p in self.patterns}
        assert len(self.by_type) == len(self.patterns) == len(exposures.registered)+3
        for key,p in exposures.patternsByKey.items():
            assert self.by_type[key] == p
        self.plans = list(inventory.plan_stream(self.patterns))
        keys = {r[:3] for r in self.plans}
        assert len(self.plans) == len(keys)
        assert all(r[:3] in keys for r in inventory.plan_stream(exposures.registered))
        assert len({(a,b) for a,b,*_ in self.plans if b!='-'}) == len(self.patterns)**2
        self.refs = list(inventory.reference_stream(self.patterns))

    def header(self, header):
        body = canonical(header)
        if body == canonical(self.base):
            return 'original'
        assert body == canonical(self.target), 'Physical header differs from both verified contracts'
        return 'endpoints'

    def generate(self):
        for item in self.operations[1:]:
            slots = item['slots']
            for types in product(*(s['types'] for s in slots)):
                op = item['op']
                fields = {s['key']:t for s,t in zip(slots,types,strict=True)}
                key = op+'('+','.join(k+'='+t for k,t in fields.items())+')'
                refs = {k:t for k,t in fields.items() if t in inventory.subjects or op == arrow}
                yield dict(key=key, op=op, owner=item['owner'], slots=fields, refs=refs,
                           status='registry-disabled' if item.get('error') else 'wanted')

    def domain_rows(self):
        for p in self.patterns:
            for slot, options in inventory.slot_options(p):
                kind = p['slots'][slot]
                # Palette constants are class-compatible, but never input hints.
                if p['op'] == arrow and kind == value:
                    options = ('@'+value,)
                for item in options:
                    yield p['key'], slot, kind, item, p['status']

    def structural_tables(self, out):
        pp = self.patterns
        vocabulary = inventory.load(lineage/'coverage/classes.json')
        out.json('product/classes.json',dict(vocabulary,dataset=self.target['dataset']))
        out.json('product/menu.json',dict(baseMenu=self.base_digest, dataset=self.target['dataset'],
                 endpointDigest=self.endpoint_digest, operations=self.operations, constants=self.constants,
                 inputOnly={arrow:{role:value for role in roles}}, sources=list(self.tags.values())))
        out.table('product/patterns.tsv', ['contract','module','decision','reference slots','status'],
                  ((p['key'],p['owner'] or 'disabled',p['op'],','.join(p['refs']) or '-',p['status']) for p in pp))
        out.table('product/domains.tsv', ['contract','slot','type','candidate','status'], self.domain_rows())
        out.table('product/references.tsv', ['contract','slot','type','method','matches','needed','status'], self.refs)
        out.table('product/plans.tsv.gz', ['first','second','identity','reuse','status'], self.plans)
        out.table('product/pairs.tsv', ['first','second','patterns','shared','disjoint','not comparable','status'],
                  inventory.pair_counts(self.plans))
        totals = dict(menu=out.digests['product/menu.json'], operations=Counter(p['owner'] or 'disabled'
                      for p in self.operations[1:]), stop=self.operations[0]['op'],
                      typed=Counter(p['owner'] or 'disabled' for p in pp), typedSingle=len(pp),
                      typedPairs=len(pp)**2, referenceRows=len(self.refs),
                      identityPatterns=Counter('single' if b=='-' else rel for a,b,i,rel,s in self.plans),
                      byStatus=Counter(t[-1] for t in self.plans), ownerExclusions=[], verifiedTrainingQuota=None,
                      meaning='Identity compares typed pointers. A value and node may resolve to the same object. '
                              'Structural rows do not establish reachability or successful execution.')
        out.json('product/totals.json',totals)
