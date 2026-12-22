"""Audit the actual paired edit schedule, its menu and its frozen visible controls.

python -B tools/simulation/targets94/coverage.py targets94 --control blend86
Use --check for byte-for-byte verification or --dry-run to write nothing.
This script reads packed decisions and typed trace receipts. No model runs.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import sys

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from targets94.contract import base, digest, directory, edits, find, lineage, read, root, runs, value
from targets94.merge import confirm_clause
from targets94.product import (Counts, Outputs, Product, current_hint, declarations, exposures,
                               method_labels, prior, unpacked)
from targets94.repack import manifest

board_types=('draw.node','draw.edge','draw.group','draw.selection')
scopes=('world','history','current','earlier result')


class TraceCounts(Counts):
    def __init__(self, product):
        super().__init__()
        self.class_index={name:i for i,name in enumerate(product.classes)}
        self.bounds=Counter()
        self.transitions=Counter()
        self.histories=Counter()
        self.board=Counter()
        self.subjects=Counter()
        self.role_sources=Counter()
        self.signs=Counter()
        self.direct=Counter()
        self.candidates=Counter()
        self.candidate_steps=Counter()
        self.visible_steps=Counter()
        self.converted=0

    def context(self, local, world, context, calls):
        self.observe(calls)
        # Preserve masked positions in the transition sequence. Omitting them
        # would invent adjacency between two supervised decisions.
        owners=['START']
        for (pattern,_),active in calls:
            owners.append((pattern['owner'] or 'disabled') if active else 'masked')
        owners.append('STOP')
        self.transitions.update(zip(owners,owners[1:]))
        self.histories[','.join(context['turns']) or '-', '>'.join(owners[1:])]+=1
        for pos in ('first','last'):
            item=calls[0 if pos=='first' else -1] if calls else None
            self.bounds[pos,item[0][0]['key'] if item else 'STOP',item[1] if item else True]+=1
        classes=np.bincount(local[:world],minlength=len(self.class_index))
        structure=tuple(int(classes[self.class_index[k]]) for k in board_types)
        self.board[structure+('diagram' in owners,)]+=1

    def options(self, active, op, local, world, current, first, limit):
        # In the expanded training header, a dynamic value may be an eligible
        # candidate even on an unchanged pack. Count candidates separately
        # from the actual labels. Public values are always masked on target.
        self.visible_steps[active,op]+=1
        bounds=(0,world,current,first,limit)
        for scope,a,b in zip(scopes,bounds,bounds[1:]):
            n=int(np.count_nonzero(local[a:b]==self.class_index[value]))
            self.candidates[active,op,scope]+=n
            self.candidate_steps[active,op,scope]+=int(n>0)


def changes_at(record):
    """Map original edit indexes to final indexes after adjacent removals."""
    changes=record.get('relabel',{}).get('changes',[])
    positions={}
    previous=-1
    for n,change in enumerate(changes,1):
        step=change['step']
        assert change['removed']==1 and step>previous+1
        positions[step-n]=change
        previous=step
    return positions


def trace_row(product, counts, a, row, start, end, symbols, record, extended):
    gold=a['gold']
    n=len(product.constants)
    local=a['types'][symbols]
    first=int(gold[start,1])
    context=record.get('context',record)
    world=int(a['memory'][row])
    current=world+context['history']
    assert context['world']==world and 0<=world<=current<=first<=len(local)
    annotations=method_labels(record)
    changes=changes_at(record) if extended else {}
    counts.converted+=int(bool(changes))
    menu=product.target if extended else product.base
    calls=[]
    for pos in range(start,end-1):
        _,limit,code,*args=map(int,gold[pos])
        assert 0<code<len(menu['ops']) and first<=limit<len(local)
        op=menu['ops'][code]
        active=bool(a['mask'][pos])
        slots=menu['slots'][code]
        assert all(x==-1 for x in args[len(slots):])
        kinds,members=[],[]
        for slot,ptr in enumerate(args[:len(slots)]):
            assert 0<=ptr<n+limit
            if ptr<n:
                constant=product.constants[ptr]
                kind=constant['type']
                member=constant['id']
            else:
                kind=product.classes[local[ptr-n]]
                member='@'+kind
            assert menu['domain'][code][slot][counts.class_index[kind]],(row,op,slot,kind)
            kinds.append(kind)
            members.append(member)
        pattern=product.by_type[op,tuple(kinds)]
        refs=[]
        for j,(role,kind) in enumerate(pattern['slots'].items()):
            counts.classes[active,kind]+=1
            counts.domains[active,pattern['key'],role,members[j]]+=1
            if role in pattern['refs']:
                refs.append((role,args[j]))
                method,matches=annotations.pop((pos-start,role),('unknown','unknown'))
                if op in edits and role=='target' and kind==value:
                    # A contraction proof requires one unguessed match both
                    # before and after replay. It does not identify the method.
                    assert matches in ('unknown','one')
                    matches='one'
                counts.refs[active,pattern['key'],role,method,matches]+=1
        if op in edits:
            counts.options(active,op,local,world,current,first,limit)
            assert slots[0]=='target'
            if kinds[0]==value:
                assert active and extended and pos-start in changes
                proof=changes.pop(pos-start)
                dynamic=confirm_clause(proof,slots,args,n,first)
                counts.signs[op+'('+','.join(dynamic)+')']+=1
                counts.direct[op]+=1
                for role in dynamic:
                    index=slots.index(role)
                    address=args[index]
                    assert kinds[index]==value and address>=n+current
                    tag=current_hint(product,local,address,world,first,symbols,a['links'])
                    counts.role_sources[op,role,tag]+=1
                source='current hint'
            else:
                source='after lookup' if calls and calls[-1][0][0]['op']==find else 'object pointer'
            counts.subjects[active,op,kinds[0],source]+=1
        calls.append(((pattern,refs),active))
    assert not changes and not annotations,(row,changes,annotations)
    counts.context(local,world,context,calls)


def tally(product, name, entry, counts):
    assert not Path(name).is_absolute() and '..' not in Path(name).parts
    folder=runs/name
    trace=folder/'input4.jsonl'
    meta=read(folder/'input4.json')
    extended='targetSource' in entry
    # The inherited reader names its second header "endpoints". Its actual
    # comparison is byte-for-byte against this Product's own target menu.
    assert product.header(meta['menu'])==('endpoints' if extended else 'original'),name
    assert meta['trace']==entry['trace']==digest(trace),name
    files={'metadata':digest(folder/'input4.json'),'packed':digest(folder/'input4.npz')}
    for key,actual in files.items():
        if key in entry:
            assert entry[key]==actual,(name,key)
    if 'weights' in entry:
        weights=lineage/entry['weightFile']
        assert digest(weights)==entry['weights'] and weights.stat().st_size==entry['rows']*4
    if extended:
        assert digest(folder/'proof.json')==entry['targetProof']
        assert meta['targetReplay']['source']==entry['targetSource']
        assert meta['targetReplay']['labels']==digest(folder/'labels.jsonl.gz')
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a=unpacked(z,extended and bool(entry['rows']))
        if 'memory' not in a:
            a['memory']=z['memory']
    gold,lens,mask=a['gold'],a['lens'],a['mask']
    assert len(lens)==entry['rows']==meta['rows']==len(a['dev'])==len(a['memory'])
    assert lens.sum()==len(a['wire']) and gold.ndim==2
    assert gold.shape[1]==3+max(map(len,product.target['slots']))
    source=dict(source=name+'/input4',rows=len(lens),trace=meta['trace'],excludedPrefix=0,
                contract='target' if extended else 'original',dataset=meta['menu']['dataset'],
                decisions=len(gold),masked=int((~mask).sum()),**files)
    if not len(lens):
        assert not len(gold) and not trace.stat().st_size
        return source
    boundaries=np.r_[0,lens.cumsum()]
    offsets=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    assert np.array_equal(gold[offsets[:-1],0],np.arange(len(lens)))
    assert np.array_equal(np.flatnonzero(gold[:,2]==0),offsets[1:]-1)
    assert mask[offsets[1:]-1].all()
    previous=counts.converted
    with trace.open('rb') as records:
        for i,line in zip(range(len(lens)),records,strict=True):
            symbols=a['wire'][boundaries[i]:boundaries[i+1]]
            try:
                trace_row(product,counts,a,i,*offsets[i:i+2],symbols,json.loads(line),extended)
            except (AssertionError,KeyError,ValueError,IndexError) as error:
                raise ValueError('Invalid packed row '+name+' #'+str(i)) from error
    if extended:
        assert counts.converted-previous==meta['targetReplay']['changedRows']
    return source


def tables(out, product, counts):
    def both(counter,*key):
        return counter[(True,*key)],counter[(False,*key)]
    assert counts.classes.total()==counts.domains.total()
    assert sum(sum(both(counts.domains,p,k,m)) for p,k,t,m,_ in product.domain_rows())==counts.domains.total()
    out.table('product/classes.tsv',['id','class','trainArguments','maskedArguments'],
              ((i,k,*both(counts.classes,k)) for i,k in enumerate(product.classes)))
    out.table('product/arguments.tsv',['contract','slot','class','candidate','train','masked'],
              ((p,k,t,m,*both(counts.domains,p,k,m)) for p,k,t,m,_ in product.domain_rows()))
    options=[(p,k,t,m,n) for p,k,t,m,n,_,_ in product.refs]
    options.extend((p['key'],k,t,'unknown','unknown') for p in product.patterns for k,t in p['refs'].items())
    options.extend((p['key'],'target',value,'unknown','one') for p in product.patterns
                   if p['op'] in edits and p['slots']['target']==value)
    assert sum(sum(both(counts.refs,p,k,m,n)) for p,k,t,m,n in options)==counts.refs.total()
    out.table('product/reference-counts.tsv',['contract','slot','class','method','matches','train','masked'],
              ((p,k,t,m,n,*both(counts.refs,p,k,m,n)) for p,k,t,m,n in options))
    assert counts.bounds.total()==2*counts.rows and counts.histories.total()==counts.board.total()==counts.rows
    out.table('product/control.tsv',['contract','first','maskedFirst','beforeStop','maskedBeforeStop'],
              ((key,*(counts.bounds[pos,key,flag] for pos in ('first','last') for flag in (True,False)))
               for key in ['STOP',*(p['key'] for p in product.patterns)]))
    modules=sorted({p['owner'] or 'disabled' for p in product.patterns}|{'masked'})
    out.table('product/transitions.tsv',['from','to','count'],
              ((a,b,counts.transitions[a,b]) for a in ['START',*modules] for b in [*modules,'STOP']))
    out.table('product/turns.tsv',['priorSpeakers','currentModules','count'],
              ((*key,n) for key,n in sorted(counts.histories.items())))
    out.table('product/diagram-structures.tsv',[*board_types,'activeDiagram','count'],
              ((*key,n) for key,n in sorted(counts.board.items())))
    subjects=[(p['op'],p['slots']['target'],mode)
              for p in product.patterns if p['op'] in edits
              for mode in (['current hint'] if p['slots']['target']==value else ['after lookup','object pointer'])]
    assert sum(sum(both(counts.subjects,*row)) for row in subjects)==counts.subjects.total()
    out.table('product/targets.tsv',['operation','class','binding','train','masked'],
              ((*row,*both(counts.subjects,*row)) for row in subjects))
    roles=[(op,slot,tag) for op in edits for slot in product.target['slots'][product.target['ops'].index(op)]
           for tag in product.tags.values()]
    assert sum(counts.role_sources[row] for row in roles)==counts.role_sources.total()
    out.table('product/target-sources.tsv',['operation','dynamicSlot','source','directLabels'],
              ((*key,counts.role_sources[key]) for key in roles))
    out.table('product/target-scope.tsv',['operation','active','scope','steps','stepsOfferingValues','valuePointers'],
              ((op,active,scope,counts.visible_steps[active,op],counts.candidate_steps[active,op,scope],
                counts.candidates[active,op,scope]) for op in edits for active in (True,False) for scope in scopes))


def controls(out, product, counts, inputs, control):
    rows,parent=prior(control,product)
    panels=exposures.evaluation
    dev={panel:Counts() for panel in panels}
    for panel,calls in exposures.panels(inputs):
        dev[panel].observe(calls)
    for name,checksum in read(lineage/'product38/exposures.json')['inputs'].items():
        if isinstance(checksum,str):
            assert inputs[name]==checksum,('Changed visible control',name)
    assert {p:c.rows for p,c in dev.items()}=={'short300':300,'stories84':84}
    visible=dev['short300'].active+dev['stories84'].active
    assert visible==Counter({k:v[2] for k,v in rows.items()}),'Visible controls changed'
    keys={r[:3] for r in product.plans}
    assert counts.active.keys()|counts.masked.keys()|visible.keys()<=keys
    assert counts.masked==Counter({k:v[1] for k,v in rows.items()}),'Masked control programs changed'
    out.table('patterns.tsv.gz',['first','second','identity','train','masked','visibleControls'],
              ((*k,counts.active[k],counts.masked[k],visible[k]) for k in (r[:3] for r in product.plans)))
    header=['first','second','identity','reuse','status','train','whole','masked',*panels,
            'controlTrain','controlMasked','deltaTrain']
    def comparisons():
        for r in product.plans:
            k=r[:3]
            previous,masked,_=rows.get(k,(0,0,0))
            yield [*r,counts.active[k],counts.whole[k],counts.masked[k],*(dev[p].active[k] for p in panels),
                   previous,masked,counts.active[k]-previous]
    out.table('product/exposures.tsv.gz',header,comparisons())
    return dict(control=parent,total=len(keys),seen=len(counts.active),empty=len(keys-counts.active.keys()),
                visible=len(visible),visibleOnly=len(visible.keys()-counts.active.keys()))


def run(path, spec, product, control):
    assert path==directory and spec['stage']==path.name and spec['menu']==product.base_digest
    assert spec['control']==digest(base) and spec['targetMenu']==digest(path/'menu.json')
    detail=spec['targets']
    assert detail['targetDigest']==product.token and detail['selection']==digest(manifest)
    for file,token in detail['implementation'].items():
        assert digest(root/file)==token,('Changed implementation',file)
    counts,inputs=TraceCounts(product),{}
    for key,entry in spec['sources'].items():
        inputs[key]=tally(product,key,entry,counts)
    assert counts.rows==spec['rows']==counts.operations['STOP']
    assert counts.operations==Counter(spec['operations']),'Changed operations or masks'
    assert sum(n for (a,b,i),n in counts.active.items() if b=='-')==counts.operations.total()-counts.rows
    assert counts.converted==detail['counts']['changedRows']
    assert counts.direct.total()==detail['counts']['removedLookups']
    assert counts.signs==Counter(detail['dynamicRoles'])
    for op in edits:
        assert counts.direct[op]==detail['byOperation'][op]['direct']
        assert sum(counts.role_sources[op,'target',t] for t in product.tags.values())==counts.direct[op]
        assert sum(counts.visible_steps[flag,op] for flag in (False,True))==detail['byOperation'][op]['total']
    out=Outputs(path)
    product.structural_tables(out)
    tables(out,product,counts)
    summary=controls(out,product,counts,inputs,control)
    outside={key:sum(counts.candidates[flag,op,key] for flag in (False,True) for op in edits)
             for key in scopes if key!='current'}
    report=dict(menu=spec['menu'],targetMenu=spec['targetMenu'],targetDigest=product.token,
                schedule=digest(path/'schedule.json'),sources=inputs,rows=counts.rows,
                operations=counts.operations,direct=counts.direct,dynamicRoles=counts.signs,
                noncurrentValueCandidates=outside,convertedRows=counts.converted,
                controls='Pinned short300 and stories84 actions. Structural counts only.',
                referenceMethods='Unknown unless annotated. Direct edit hints have one match by replay proof.',
                history='Prior speaker roles, then the current ordered tool modules. No earlier intent inferred.',
                structure='Observed pre-turn wire classes. Counts do not imply a reachable layout.',
                bindings='After lookup means adjacency only. Direct labels require a verified unique match.',
                packTypes=Counter(v['contract'] for v in inputs.values() if isinstance(v,dict)),
                product=dict(out.digests),**summary)
    out.json('inventory.json',report)
    print(path.name,counts.rows,summary,dict(counts.direct),outside,flush=True)
    return out


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=['targets94'])
    parser.add_argument('--control',default='blend86',choices=['blend86'])
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--dry-run',action='store_true')
    args=parser.parse_args()
    product=Product(read(directory/'menu.json'),declarations())
    out=run(directory,read(directory/'schedule.json'),product,args.control)
    if not args.dry_run:
        out.publish(args.check)


if __name__=='__main__':
    main()
