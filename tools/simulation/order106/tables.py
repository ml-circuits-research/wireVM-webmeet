"""Derive the R95.5 training tables from immutable per-turn evidence."""
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
import argparse
import csv
import gzip
import json

if __package__:
    from .audit import code, digest, dump, read, scheduled, vocab
else:
    from audit import code, digest, dump, read, scheduled, vocab


cells = ('O0','O1','V0','V1')
typed = ('set.colour','set.shape','set.size','set.background','rename')
names = dict(object='O',value='V')
remarks = dict(none='0',detached='1')
main = ('editAll','typedCore',*typed,'scale.grow','scale.shrink','arrow','otherPair')


def verdict(yes,n):
    if not n:
        return 'noData'
    return 'under' if 10*yes<n else 'atOrAbove'


def limits(yes,possible,n):
    assert 0<=yes<=possible<=n
    if not n:
        return 'noData'
    return 'under' if 10*possible<n else 'atOrAbove' if 10*yes>=n else 'unresolved'


def classify(row):
    e = row.get('evidence',{})
    issues = set(row['issues']) | set(e.get('problems',[]))
    if not row['active']:
        issues.add('maskedOperation')
    if not row['changed']:
        issues.add('unconfirmedChange')
    if row['mass']<=0:
        issues.add('noMass')
    order = names.get(e.get('order'),'?')
    attached = remarks.get(e.get('prior'),'?')
    # A repeated literal may preserve order under every assignment. Keep
    # that possibility as a sensitivity check, outside the primary count.
    consistent = order if not (issues-{'repeatedSpan'}) else '?'
    if issues or order=='?':
        order = attached = '?'
    return order+attached, consistent, sorted(issues)


@dataclass
class Tally:
    counts: Counter = field(default_factory=Counter)
    distinct: dict = field(default_factory=lambda:defaultdict(set))
    mass: Counter = field(default_factory=Counter)
    diagnostics: Counter = field(default_factory=Counter)

    def add(self,row,cell,consistent,issues,detail=False):
        self.counts[cell]+=1
        self.mass[cell]+=row['mass']
        if not detail:
            return
        diag=self.diagnostics
        e=row.get('evidence',{})
        if isinstance(row['input'],str):
            self.distinct[cell].add(row['input'])
        for reason in issues:
            diag['issue.'+reason]+=1
        diag['prefix.'+e.get('prior','unrecorded')]+=1
        diag['orderedInputs']+=row['sourceOrder']
        diag['lookupGuessed']+=row['guessed']
        diag['multiOwnerPiece']+=bool(e.get('shared'))
        diag['consistentOrder.'+consistent]+=1
        if e.get('prior')=='detached' and cell=='??':
            diag['beforeLocatedOperandsOnly']+=1
        for k in ('pointerOrder','wireOrder'):
            position=names.get(row.get(k),'?')
            diag[k+'.'+position]+=1
            if cell[0]!='?' and position!='?':
                diag[k+'.comparable']+=1
                diag[k+'.opposite']+=position!=cell[0]
        if row['operation']=='arrow':
            found=[q[0] for q in row['lookups']]
            if found:
                first='source' if found[0]==row['goal']['from'] else 'destination'
                diag['lookupFirst.'+first]+=1

    def table(self,detail=False):
        freq=self.counts
        n=freq.total()
        exact=sum(freq[k] for k in cells)
        values=freq['V0']+freq['V1']
        after=freq['O1']+freq['V1']
        observed_order=n-freq['??']
        known_value=values+freq['V?']
        assert n==exact+freq['O?']+freq['V?']+freq['??']
        record = dict(rows=n,**{k:freq[k] for k in cells},
                      unresolved=n-exact, Ounknown=freq['O?'], Vunknown=freq['V?'],
                      unknownOrder=freq['??'], fullyResolved=exact,
                      valueFirst=values, after=after, valueFirstAnyPrefix=known_value,
                      orderResolved=observed_order, valueTenth=verdict(values,exact),
                      afterTenth=verdict(after,exact),
                      valueTenthAnyPrefix=verdict(known_value,observed_order),
                      valueFullBound=limits(known_value,known_value+freq['??'],n),
                      afterFullBound=limits(after,after+n-exact,n))
        if detail:
            per_cell={}
            for key in cells:
                high=freq[key]+freq[key[0]+'?']+freq['??']
                per_cell[key]=dict(underTenthResolved=verdict(freq[key],exact),
                                   allLower=freq[key],allUpper=high,fullBound=limits(freq[key],high,n),
                                   syntaxHashes=len(self.distinct[key]),mass=self.mass[key])
            record.update(cellChecks=per_cell,diagnostics=dict(self.diagnostics),mass=self.mass.total())
        return record


class Stage:
    def __init__(self, name,desc):
        self.name,self.desc=name,desc
        self.groups=Counter()
        self.categories=defaultdict(Tally)
        self.slices=defaultdict(Tally)
        self.rejected=Counter()
        self.rows=0
        self.ordered=0
        self.history=0

    def add(self,source,row):
        self.rows+=1
        self.ordered+=row['sourceOrder']
        self.history+=bool(row['history'])
        self.groups[row['group']]+=1
        if row['group']!='single':
            if 'operation' in row:
                self.rejected[row['group']+'/'+row['operation']]+=1
            return
        cell,consistent,issues=classify(row)
        op=row['operation']
        groups=[op]
        if row['family']=='edit':
            groups.append('editAll')
            if op in typed:
                groups.append('typedCore')
        if row['family']=='otherPair':
            groups.append('otherPair')
        board=row.get('target',{})
        split={'source':source,'writer':row['writer'] or 'unknown',
               'history':'withHistory' if row['history'] else 'first',
               'sourceOrder':'recorded' if row['sourceOrder'] else 'absent',
               'layout':board.get('layout','absent'),'storage':board.get('storage','absent'),
               'wire':row.get('wireOrder','unknown'),'pointer':row.get('pointerOrder','unknown'),
               'lookup':'guessed' if row['guessed'] else 'notFlagged'}
        for label in groups:
            self.categories[label].add(row,cell,consistent,issues,True)
            for key,val in split.items():
                self.slices[(label,key,val)].add(row,cell,consistent,issues)

    def result(self):
        assert self.rows==sum(self.groups.values())==self.desc['rows']
        assert self.groups['single']==sum(self.categories[k].counts.total() for k in ('editAll','arrow','otherPair'))
        return dict(stage=self.name,schedule=self.desc['schedule'],rows=self.rows,ordered=self.ordered,
                    withHistory=self.history,groups=dict(self.groups),excludedCandidates=dict(self.rejected),
                    operations={k:v.table(True) for k,v in sorted(self.categories.items())})


def pct(k,n):
    return f'{k}/{n} ({100*k/n:.2f}%)' if n else 'unknown'


def render(tables):
    lines=['# E2 training coverage by source order and earlier clauses','',
           'This is a count of seen training programs. No policy was executed. '
           'The controls below extend the same source packs and are cumulative.','',
           'O means object first. V means the new value first. Zero means no detached or '
           'ambiguous preceding clause was detected. One means there is a marked source '
           'boundary after a separate finite SOP component, before both operands. '
           'For arrows, O is the source endpoint and V is the destination. '
           'An independent clause is a structural proxy for a remark. Its subject matter '
           'cannot be established by this count.','',
           'The strict fractions use only rows with both axes resolved. The final two '
           'columns bound the conclusion against the reviewer’s one-tenth criterion over '
           'all rows of the operation, including ambiguous or unavailable evidence. '
           'No missing coordinate is silently assigned to the object-first cell.','']
    for name,table in tables.items():
        lines.extend([f"## {name}","",
                      f"{table['rows']:,} supervised requests. {table['ordered']:,} have source coordinates. "
                      f"{table['groups']['single']:,} have one paired drawing operation after prerequisite lookups.",
                      "",'| Operation | All | O0 | O1 | V0 | V1 | Unknown | V among resolved | After among resolved | V bound | After bound |',
                      '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|'])
        ops=table['operations']
        for op in (*main,*sorted(set(ops)-set(main))):
            if op not in ops:
                continue
            t=ops[op]
            record=[op,t['rows'],*(t[k] for k in cells),t['unresolved'],
                    pct(t['valueFirst'],t['fullyResolved']),pct(t['after'],t['fullyResolved']),
                    t['valueFullBound'],t['afterFullBound']]
            lines.append('| '+' | '.join(map(str,record))+' |')
        lines.append('')
    lines.extend(['## Reading the control tables','',
                  'The typed core covers colour, named size, shape, background and rename. '
                  'The wider edit group includes all set properties, rename and relative scale. '
                  'Scale direction is a catalog pointer with no supervised word position. '
                  'The remaining paired operations and arrows stay separate.','',
                  'The JSON summary includes per-cell bounds, masks, lookup flags, source evidence, '
                  'distinct syntax hashes and weighted mass. The CSV separates source packs, '
                  'writers, history, layout rank, storage rank, syntax-wire order and pointer order. '
                  'Input pointer addresses can follow dictionary order even when the SOP owners '
                  'and source positions agree. The per-row ledger preserves both.','',
                  '## What could flatter the count','',
                  'Repeated wording, multiple authors per plan and decomposed turns increase row counts. '
                  'A finite clause may be a relevant qualifier. An actual remark can remain attached '
                  'to the edit or lack a finite clause after parsing. Unknowns include old readings, '
                  'shared owners, repeated operands and catalog-only parameters. '
                  'No result here establishes autonomous understanding or a causal performance gain.',''])
    return '\n'.join(lines)


def summarize(folder,dest):
    manifest=read(folder/'manifest.json')
    assert manifest['split']=='train' and manifest['complete'] and manifest['implementation']==code()
    assert manifest['vocabulary']==digest(vocab)
    sources,groups=scheduled()
    assert manifest['stages']==groups and list(manifest['sources'])==list(sources)
    tables={k:Stage(k,v) for k,v in groups.items()}
    for name,proof in manifest['sources'].items():
        file=folder/proof['file']
        assert digest(file)==proof['hash']
        active=[table for table in tables.values() if name in table.desc['sources']]
        count=0
        with gzip.open(file,'rb') as f:
            for raw in f:
                row=json.loads(raw)
                assert row['row']==count
                for table in active:
                    table.add(name,row)
                count+=1
        assert count==proof['rows']==sources[name]['rows']
    data={k:v.result() for k,v in tables.items()}
    dest.mkdir(exist_ok=False,parents=True)
    csv_path=dest/'slices.csv'
    with csv_path.open('x',newline='') as f:
        fields=['stage','operation','breakdown','value',*Tally().table()]
        csvout=csv.DictWriter(f,fieldnames=fields)
        csvout.writeheader()
        for stage,table in tables.items():
            for (op,key,val),count in sorted(table.slices.items()):
                csvout.writerow(dict(stage=stage,operation=op,breakdown=key,value=val,**count.table()))
    report=dest/'report.md'
    with report.open('x') as f:
        f.write(render(data))
    result=dict(manifest=digest(folder/'manifest.json'),summaryCode=digest(Path(__file__)),
                slices=digest(csv_path),report=digest(report),stages=data)
    print('summary',dump(dest/'summary.json',result))
    for name,t in data.items():
        r=t['operations']['typedCore']
        print(name,r['rows'],[r[k] for k in cells],r['unresolved'])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder',type=Path)
    cli.add_argument('dest',type=Path)
    args=cli.parse_args()
    summarize(args.folder,args.dest)
