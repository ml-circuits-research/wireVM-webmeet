"""Typed contract for direct edit targets, with shared immutable pack readers."""
from collections import Counter
from copy import deepcopy
from pathlib import Path
import json
import subprocess
import sys

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from targets94.contract import digest, edits, here, lineage, read, root, value, verify

# The earlier CLI tools import one another by filename. Keep them together
# here. All local target imports use the explicit targets94 namespace.
sys.path.insert(0, str(here.parent/'endpoints91'))
from endpoint_product import Product as PriorProduct, inventory, exposures
from endpoints91.coverage import (Counts, Outputs, current_hint, method_labels, prior,
                                  signature, unpacked)
from endpoints91.merge import arrays, combine, slices
from endpoints91.schedule import labels, parent_archive, weights
from endpoints91.repack import body, save


def declarations():
    subprocess.run(['node', here/'declarations.mjs'], cwd=root, stdout=subprocess.PIPE, check=True)
    source = """
    import {targetDigest,targetSources} from './wireVMTools/diagram/target-menu.mjs'
    import {seed} from './models/common/encoder.mjs'
    console.log(JSON.stringify({targetDigest,
      types:[...targetSources].map(type=>[seed('v'+type),type])}))
    """
    info = json.loads(subprocess.check_output(['node','--input-type=module','-e',source],cwd=root))
    tags = dict(info['types'])
    assert len(tags) == len(info['types']) and 'vm.catalog' not in tags.values()
    return info['targetDigest'], tags


class Product(PriorProduct):
    def __init__(self, data, declaration):
        self.base, self.target = verify(data)
        token, self.tags = declaration
        self.token = token
        assert data['targetDigest'] == token
        self.classes, self.constants = data['classes'], data['catalog']
        self.base_digest = digest(lineage/'product38/menu.json')
        assert read(lineage/'product38/totals.json')['menu'] == self.base_digest
        assert inventory.menu['constants'] == self.constants and self.classes == exposures.classes
        self.operations = deepcopy(inventory.menu['operations'])
        for item in self.operations:
            i = item['index']
            assert item['op'] == (self.base['ops'][i] or 'STOP')
            assert self.base['slots'][i] == [f['key'] for f in item['slots']]
            for j, field in enumerate(item['slots']):
                old = [t for t,b in zip(self.classes,self.base['domain'][i][j],strict=True) if b]
                assert field['types'] == old
                if item['op'] in edits and field['key'] == 'target':
                    field['types'].append(value)
        self.patterns = list(self.generate())
        self.by_type = {(p['op'],tuple(p['slots'].values())):p for p in self.patterns}
        assert len(self.by_type) == len(self.patterns) == len(exposures.registered)+len(edits)
        assert all(self.by_type[key] == p for key,p in exposures.patternsByKey.items())
        self.plans = list(inventory.plan_stream(self.patterns))
        keys = {r[:3] for r in self.plans}
        assert len(keys) == len(self.plans)
        assert all(row[:3] in keys for row in inventory.plan_stream(exposures.registered))
        assert len({(a,b) for a,b,*_ in self.plans if b!='-'}) == len(self.patterns)**2
        self.refs = list(inventory.reference_stream(self.patterns))

    def generate(self):
        for p in super().generate():
            if p['op'] in edits and p['slots']['target'] == value:
                # Only the target is a new subject. A colour, a size direction
                # or the replacement name is not a second object reference.
                p['refs'] = {'target':value, **p['refs']}
            yield p

    def domain_rows(self):
        for p in self.patterns:
            for role, members in inventory.slot_options(p):
                kind = p['slots'][role]
                if p['op'] in edits and role == 'target' and kind == value:
                    members = ('@'+value,)
                for member in members:
                    yield p['key'],role,kind,member,p['status']

    def structural_tables(self, out):
        vocab = read(lineage/'coverage/classes.json')
        out.json('product/classes.json',dict(vocab,dataset=self.target['dataset']))
        out.json('product/menu.json',dict(baseMenu=self.base_digest,dataset=self.target['dataset'],
                 targetDigest=self.token,operations=self.operations,constants=self.constants,
                 inputOnly={op:{'target':value} for op in edits},sources=list(self.tags.values())))
        out.table('product/patterns.tsv',['contract','module','decision','reference slots','status'],
                  ((p['key'],p['owner'] or 'disabled',p['op'],','.join(p['refs']) or '-',p['status'])
                   for p in self.patterns))
        out.table('product/domains.tsv',['contract','slot','type','candidate','status'],self.domain_rows())
        out.table('product/references.tsv',['contract','slot','type','method','matches','needed','status'],self.refs)
        out.table('product/plans.tsv.gz',['first','second','identity','reuse','status'],self.plans)
        out.table('product/pairs.tsv',['first','second','patterns','shared','disjoint','not comparable','status'],
                  inventory.pair_counts(self.plans))
        out.json('product/totals.json',dict(menu=out.digests['product/menu.json'],stop=self.operations[0]['op'],
                 operations=Counter(p['owner'] or 'disabled' for p in self.operations[1:]),
                 typed=Counter(p['owner'] or 'disabled' for p in self.patterns),
                 typedSingle=len(self.patterns), typedPairs=len(self.patterns)**2, referenceRows=len(self.refs),
                 identityPatterns=Counter('single' if b=='-' else r for a,b,i,r,s in self.plans),
                 byStatus=Counter(t[-1] for t in self.plans),ownerExclusions=[],verifiedTrainingQuota=None,
                 meaning='Identity means the same pointer. Different pointers may still denote one object.'))
