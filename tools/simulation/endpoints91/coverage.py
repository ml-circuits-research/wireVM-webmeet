"""Audit full-menu exposure for an endpoint schedule, without running a model.

python -B tools/simulation/endpoints91/coverage.py STAGE [--control blend86] [--check]
The schedule pins both the original product38 menu and STAGE/menu.json. Each
physical pack must match one of those exact headers. Control tables are read
only. All newly generated files are local to STAGE. --dry-run writes nothing.
"""
import argparse
from collections import Counter
import csv
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path

import numpy as np

from endpoint_product import (Product, arrow, declarations, digest, exposures, inventory,
                              lineage, node, root, value)

load = inventory.load
signature = exposures.signature
panels = exposures.evaluation


class Outputs:
    def __init__(self, path):
        self.path = path
        self.files = {}
        self.digests = {}

    def add(self, name, body):
        assert name not in self.files
        if name.endswith('.gz'):
            body = gzip.compress(body, mtime=0)
        self.files[name] = body
        self.digests[name] = sha256(body).hexdigest()

    def json(self, name, obj):
        self.add(name, (json.dumps(obj,indent=2)+'\n').encode())

    def table(self, name, header, rows):
        body = io.StringIO()
        writer = csv.writer(body, delimiter='\t', lineterminator='\n')
        writer.writerow(header)
        writer.writerows(rows)
        self.add(name, body.getvalue().encode())

    def publish(self, check):
        # First verify every existing file so a mismatch cannot produce a
        # partial update. Write the completion marker (inventory.json) last.
        for name, body in self.files.items():
            target = self.path/name
            if check or target.exists():
                assert target.read_bytes() == body, target
        if not check:
            for name, body in self.files.items():
                target = self.path/name
                if not target.exists():
                    target.parent.mkdir(parents=True,exist_ok=True)
                    with target.open('xb') as stream:
                        stream.write(body)


def stage_path(name):
    assert name and Path(name).name == name and name not in ('.','..','product38','coverage')
    path = lineage/name
    assert not path.is_symlink() and (path/'schedule.json').is_file(), name
    return path


def prior(stage, product):
    """Reuse the exposure counts already pinned to a named parent schedule."""
    if not stage:
        return {}, {}
    p = stage_path(stage)
    info = load(p/'inventory.json')
    assert info['schedule'] == digest(p/'schedule.json')
    assert info['menu'] == product.base_digest
    rows = {}
    with gzip.open(p/'patterns.tsv.gz','rt') as stream:
        for row in csv.DictReader(stream, delimiter='\t'):
            key = row['first'], row['second'], row['identity']
            assert key not in rows
            rows[key] = tuple(int(row[k]) for k in ('train','masked','visibleControls'))
    assert len(rows) == info['total'] and sum(n>0 for n,_,_ in rows.values()) == info['seen']
    assert rows.keys() <= {r[:3] for r in product.plans}
    if 'product' in info:
        assert info['product']['patterns.tsv.gz'] == digest(p/'patterns.tsv.gz')
    expected = load(p/'schedule.json')
    assert sum(n for (_,b,_),(n,_,_) in rows.items() if b=='-') == sum(expected['operations'].values())-expected['rows']
    return rows, dict(stage=stage, schedule=info['schedule'], inventory=digest(p/'inventory.json'),
                      patterns=digest(p/'patterns.tsv.gz'))


class Counts:
    def __init__(self):
        self.active = Counter()
        self.whole = Counter()
        self.masked = Counter()
        self.refs = Counter()
        self.domains = Counter()
        self.classes = Counter()
        self.endpoints = Counter()
        self.operations = Counter()
        self.rows = 0

    def observe(self, calls):
        self.rows += 1
        self.operations['STOP'] += 1
        for j,(part,active) in enumerate(calls):
            if active:
                self.operations[part[0]['op']] += 1
            for size in range(1,2+int(j>0)):
                key = signature(part) if size==1 else signature(calls[j-1][0],part)
                if not active or (size==2 and not calls[j-1][1]):
                    self.masked[key] += 1
                else:
                    self.active[key] += 1
                    if size == len(calls):
                        self.whole[key] += 1


def current_hint(product, local, address, world, first, symbols, links):
    """Check a value and its linked source are in this user's input.

    Edge destinations are absolute within the decision, while wire entries
    are indices into the pack's shared symbol table. A class match alone also
    admits palette constants, earlier exchanges and post-decision values.
    """
    n = len(product.constants)
    turns = np.flatnonzero(local[world:first] == product.classes.index('channel.turn'))
    assert turns.size, 'Missing current turn'
    current = n + world + int(turns[-1])
    assert current < address < n + first, ('Endpoint outside the current turn',address,current,n+first)
    offsets, edges, types = links
    symbol = symbols[address-n]
    a,b = offsets[symbol:symbol+2]
    assert b-a == 1, 'An endpoint hint needs exactly one source'
    ptr = int(edges[a,0])
    assert current <= ptr < n+first, ('Source outside the current input',ptr)
    kind = product.tags.get(int(types[symbols[ptr-n]]))
    assert kind, ('Unexpected endpoint source class',ptr)
    if kind == 'channel.turn':
        assert ptr == current
    return kind


def method_labels(receipt):
    # Only explicit typed annotations count. Input wording, object names,
    # execution success and pointer classes never imply a lookup method.
    labels = {}
    for a in receipt.get('referenceMethods',[]):
        key = a['step'], a['slot']
        assert key not in labels and type(a['step']) is int and a['step'] >= 0
        assert a['method'] in inventory.methods and a['matches'] in inventory.matches
        labels[key] = a['method'], a['matches']
    return labels


def unpacked(z, advanced):
    arrays = {name:z[name] for name in ('lens','types','wire','gold','dev')}
    assert not arrays['dev'].any()
    mask = z['mask'] if 'mask' in z else np.ones(len(arrays['gold']),bool)
    assert mask.shape == (len(arrays['gold']),) and np.all((mask==0)|(mask==1))
    arrays['mask'] = mask.astype(bool)
    if advanced:
        arrays['memory'] = z['memory']
        sizes = z['sizes']
        tags = z['atoms'][sizes.cumsum()-sizes,1]
        arrays['links'] = z['offset'], z['edges'], tags
    return arrays


def tally(product, name, entry, counts):
    # Several pinned candidate caches are mounted through symlinks.
    assert not Path(name).is_absolute() and '..' not in Path(name).parts
    path = root/'runs'/name
    meta = load(path/'input4.json')
    mode = product.header(meta['menu'])
    assert digest(path/'input4.jsonl') == meta['trace'] == entry['trace'], name
    checks = {'metadata':digest(path/'input4.json'), 'packed':digest(path/'input4.npz')}
    for key, actual in checks.items():
        if key in entry:
            assert entry[key] == actual, (name,key)
    if 'weights' in entry:
        weights = lineage/entry['weightFile']
        assert digest(weights)==entry['weights'] and weights.stat().st_size == entry['rows']*4
    source = dict(source=name+'/input4',rows=entry['rows'],trace=entry['trace'],excludedPrefix=0,
                  contract=mode,dataset=meta['menu']['dataset'],**checks)
    with np.load(path/'input4.npz',allow_pickle=False) as z:
        a = unpacked(z, mode=='endpoints')
    lens, gold, mask = a['lens'], a['gold'], a['mask']
    assert len(lens) == entry['rows'] == meta['rows'] == len(a['dev']), name
    assert lens.sum() == len(a['wire'])
    assert gold.ndim == 2 and gold.shape[1] == 3+max(map(len,product.target['slots']))
    if not len(lens):
        assert not len(gold) and not (path/'input4.jsonl').stat().st_size
        return source
    limits = np.r_[0,lens.cumsum()]
    offsets = np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    assert np.array_equal(gold[offsets[:-1],0],np.arange(len(lens)))
    assert np.array_equal(np.flatnonzero(gold[:,2]==0),offsets[1:]-1)
    assert mask[offsets[1:]-1].all()
    header = meta['menu']
    n = header['constants']
    with (path/'input4.jsonl').open('rb') as records:
        for t,line in zip(range(len(lens)), records, strict=True):
            labels = method_labels(json.loads(line)) if b'"referenceMethods"' in line else {}
            symbols = a['wire'][limits[t]:limits[t+1]]
            local = a['types'][symbols]
            start,end = offsets[t:t+2]
            first = int(gold[start,1])
            calls = []
            for j in range(start,end-1):
                _,limit,code,*args = map(int,gold[j])
                assert 0 < code < len(header['ops']) and first <= limit < len(local)
                op = header['ops'][code]
                active = bool(mask[j])
                slots = header['slots'][code]
                assert all(v == -1 for v in args[len(slots):])
                kinds, members = [], []
                for slot,ptr in enumerate(args[:len(slots)]):
                    assert 0 <= ptr < n+limit
                    if ptr < n:
                        kind = product.constants[ptr]['type']
                        member = product.constants[ptr]['id']
                    else:
                        kind = product.classes[local[ptr-n]]
                        member = '@'+kind
                    assert header['domain'][code][slot][product.classes.index(kind)], (name,t,op,slot,kind)
                    kinds.append(kind)
                    members.append(member)
                pattern = product.by_type[op,tuple(kinds)]
                refs = []
                for s,(role,kind) in enumerate(pattern['slots'].items()):
                    ptr = args[s]
                    counts.classes[active,kind] += 1
                    counts.domains[active,pattern['key'],role,members[s]] += 1
                    if role in pattern['refs']:
                        refs.append((role,ptr))
                        method, matches = labels.pop((j-start,role),('unknown','unknown'))
                        counts.refs[active,pattern['key'],role,method,matches] += 1
                    if op == arrow:
                        src = node
                        if kind == value:
                            assert mode == 'endpoints' and ptr >= n
                            src = current_hint(product,local,ptr,int(a['memory'][t]),first,symbols,a['links'])
                        counts.endpoints[active,role,kind,src] += 1
                calls.append(((pattern,refs),active))
            assert not labels, ('Unmatched reference annotations',name,t,labels)
            counts.observe(calls)
    return dict(source, decisions=len(gold), masked=int((~mask).sum()))


def evidence_tables(out, product, counts):
    def both(counter, *args):
        return counter[(True,*args)],counter[(False,*args)]
    assert counts.classes.total() == counts.domains.total()
    assert sum(sum(both(counts.domains,p,k,m)) for p,k,t,m,_ in product.domain_rows()) == counts.domains.total()
    out.table('product/classes.tsv',['id','class','trainArguments','maskedArguments'],
              ((i,k,*both(counts.classes,k)) for i,k in enumerate(product.classes)))
    out.table('product/arguments.tsv',['contract','slot','class','candidate','train','masked'],
              ((p,k,t,m,*both(counts.domains,p,k,m)) for p,k,t,m,_ in product.domain_rows()))
    options = [(p,k,t,m,n) for p,k,t,m,n,_,_ in product.refs]
    options.extend((p['key'],k,t,'unknown','unknown') for p in product.patterns for k,t in p['refs'].items())
    assert sum(sum(both(counts.refs,p,k,m,n)) for p,k,t,m,n in options) == counts.refs.total()
    out.table('product/reference-counts.tsv',['contract','slot','class','method','matches','train','masked'],
              ((p,k,t,m,n,*both(counts.refs,p,k,m,n)) for p,k,t,m,n in options))
    out.table('product/endpoint-sources.tsv',['slot','class','source','train','masked'],
              ((k,t,s,*both(counts.endpoints,k,t,s)) for k in ('from','to')
               for t,sources in ((node,[node]),(value,product.tags.values())) for s in sources))


def run(path, spec, product, control):
    assert spec['stage'] == path.name and spec['menu'] == product.base_digest
    assert spec['endpointMenu'] == digest(path/'menu.json')
    prior_rows, parent = prior(control,product)
    out = Outputs(path)
    product.structural_tables(out)
    counts, inputs = Counts(), {}
    for key,entry in spec['sources'].items():
        inputs[key] = tally(product,key,entry,counts)
    assert counts.rows == spec['rows'] == counts.operations['STOP']
    assert counts.operations == Counter(spec['operations']), 'Incorrect operations or masks'
    assert sum(n for (a,b,i),n in counts.active.items() if b=='-') == counts.operations.total()-counts.rows
    assert sum(n for (active,*_),n in counts.endpoints.items() if active) == 2*counts.operations[arrow]
    evidence_tables(out,product,counts)
    dev = {panel:Counts() for panel in panels}
    for panel,calls in exposures.panels(inputs):
        dev[panel].observe(calls)
    pinned = load(lineage/'product38/exposures.json')['inputs']
    for name,checksum in pinned.items():
        if isinstance(checksum,str):
            assert inputs[name] == checksum, ('Changed visible case',name)
    assert {p:c.rows for p,c in dev.items()} == {'short300':300,'stories84':84}
    visible = dev['short300'].active + dev['stories84'].active
    keys = {r[:3] for r in product.plans}
    assert counts.active.keys() | counts.masked.keys() | visible.keys() <= keys
    if parent:
        assert visible == Counter({k:v[2] for k,v in prior_rows.items()}), 'Visible controls changed'
    out.table('patterns.tsv.gz',['first','second','identity','train','masked','visibleControls'],
              ((*k,counts.active[k],counts.masked[k],visible[k]) for k in (r[:3] for r in product.plans)))
    header = ['first','second','identity','reuse','status','train','whole','masked',*panels]
    if parent:
        header.extend(['controlTrain','controlMasked','deltaTrain'])
    def exposure_rows():
        for r in product.plans:
            k = r[:3]
            row = [*r,counts.active[k],counts.whole[k],counts.masked[k],*(dev[p].active[k] for p in panels)]
            if parent:
                old, masked, _ = prior_rows.get(k,(0,0,0))
                row.extend((old,masked,counts.active[k]-old))
            yield row
    out.table('product/exposures.tsv.gz',header,exposure_rows())
    report = dict(menu=spec['menu'],endpointMenu=spec['endpointMenu'],endpointDigest=product.endpoint_digest,
                  schedule=digest(path/'schedule.json'),
                  sources=inputs,control=parent,rows=counts.rows,operations=counts.operations,
                  controls='short300 and stories84 pinned actions, unchanged. Counts, no inference.',
                  referenceMethods='Unknown unless the retained trace explicitly annotates method and matches.',
                  total=len(keys),seen=len(counts.active),empty=len(keys-counts.active.keys()),
                  visible=len(visible),visibleOnly=len(visible.keys()-counts.active.keys()),
                  packTypes=Counter(v['contract'] for v in inputs.values() if isinstance(v,dict)),
                  product=dict(out.digests))
    out.json('inventory.json',report)
    print(path.name, report['rows'], report['total'], report['seen'], report['empty'], report['visibleOnly'])
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage')
    parser.add_argument('--control')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--dry-run',action='store_true')
    args = parser.parse_args()
    assert args.control != args.stage
    path = stage_path(args.stage)
    spec = load(path/'schedule.json')
    target = load(path/'menu.json')
    product = Product(target,declarations())
    out = run(path,spec,product,args.control)
    if not args.dry_run:
        out.publish(args.check)


if __name__ == '__main__':
    main()
