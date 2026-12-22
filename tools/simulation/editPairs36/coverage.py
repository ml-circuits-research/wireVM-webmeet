"""Count matches in the projected training rows. No evaluation fixture, language or model is loaded."""
from collections import Counter,defaultdict
import json
from hashlib import sha256
from goals import derive,OUT,ROOT,write,jsonl,stable

PROJECTION = ROOT.parent/'nlu-demo/benchmarks/webmeet/results/context/boardSupport36/programs.jsonl'
HASH = '53716280484c94f9cc134cd81d6c8c7438b66fd4153f7149859c21ec2a8a9048'
SOURCES = ('exchange','backward','replay')
SETS = {'exchange':['exchange'],'stories':['backward'],'rehearsal':['replay'],
        'exchangeWithStories':['exchange','backward'],'exchangeWithRehearsal':['exchange','replay']}
LEVELS = ('ops','properties','structure','reuse','lexical','structureTwoNodes','lexicalTwoNodes')


def canonical(entries):
    # Canonicalize the identity of existing objects by first reference, preserving
    # endpoint direction relative to any other edits in the same program.
    names={}
    ordered=[]
    for op,prop,refs,val in entries:
        refs=tuple((stage,kind,names.setdefault(i,len(names))) for stage,kind,i in refs)
        ordered.append((op,prop,refs,val))
    return tuple(ordered)


def pattern(actions):
    entries=[]
    for step in actions:
        a=step['call']
        name=a['type'].removeprefix('tool.draw-')
        args=a['args']
        refs=[step['target']]
        if name=='arrow':
            refs.append(step['to'])
        entries.append((name,args.get('property',args.get('direction')),
            [('existing','draw.node',i) for i in refs],step.get('value')))
    return canonical(entries)


def key(p,level):
    if level in ('lexical','lexicalTwoNodes'):
        return p
    if level=='reuse':
        identities={}
        return tuple((o,k,r,None if v is None else identities.setdefault(v,len(identities)))
                     for o,k,r,v in p)
    width={'ops':1,'properties':2,'structure':3,'structureTwoNodes':3}[level]
    return tuple(c[:width] for c in p)


def relation(actions):
    if len(actions)==1:
        return actions[0]['family']
    a,b=actions
    if 'to' in a and 'to' in b:
        return 'parallelArrows' if a['target']==b['target'] else 'oppositeArrows'
    if 'to' in a or 'to' in b:
        edge,edit=(a,b) if 'to' in a else (b,a)
        return 'editAtSource' if edge['target']==edit['target'] else 'editAtDestination'
    return 'sameNode' if a['target']==b['target'] else 'differentNodes'


def training():
    raw=PROJECTION.read_bytes()
    assert sha256(raw).hexdigest()==HASH
    freq=defaultdict(Counter)
    totals=Counter()
    for line in raw.splitlines():
        row=json.loads(line)
        source,n=row['source'],row['n']
        totals[source]+=n
        if len(row['calls'])>2:
            continue
        p=canonical(row['calls'])
        for level in LEVELS:
            if level.endswith('TwoNodes') and row['board']!=[2,0,0]:
                continue
            freq[(source,level)][key(p,level)]+=n
    assert totals=={'exchange':4655,'backward':2488,'replay':2488}
    return freq


def group(rows):
    counts={name:{level:sum(any(r['support'][src][level] for src in sources) for r in rows)
                  for level in LEVELS} for name,sources in SETS.items()}
    return dict(count=len(rows),matched=counts)


def coverage():
    data,plans,selection=derive()
    assert jsonl(plans)==(OUT/'plans.jsonl').read_bytes()
    assert json.loads((OUT/'selection.json').read_text())==selection
    freq=training()
    def support(patterns):
        # Distinct matching program keys within one goal contribute disjoint rows.
        return {src:{level:sum(freq[(src,level)][k] for k in {key(p,level) for p in patterns})
                     for level in LEVELS} for src in SOURCES}

    accepted,essential,all_goals=[],[],[]
    for row in data['records']:
        if 'rejection' in row:
            continue
        actions=[data['inventory'][i] for i in row['indexes']]
        p=pattern(actions)
        record=dict(indexes=row['indexes'],relation=relation(actions),outcome=row['outcome'],
                    target=row.get('representative'),pattern=p,support=support([p]))
        accepted.append(record)
        if row['outcome'] in ('pair','single','sameEffectDifferentOrder'):
            essential.append(record)
    for goal in plans:
        ids=goal['id']
        alternatives=[r for r in essential if r['target']==ids]
        assert len(alternatives) in (1,2)
        assert len({r['relation'] for r in alternatives})==1
        if len(alternatives)==2:
            assert alternatives[0]['indexes']==alternatives[1]['indexes'][::-1]
        p=[r['pattern'] for r in alternatives]
        all_goals.append(dict(id=ids,relation=alternatives[0]['relation'],indexes=goal['indexes'],
            orders=[r['indexes'] for r in alternatives],support=support(p)))
    report=dict(projection=HASH,inventory=len(data['inventory']),records=len(data['records']),
                reasons=selection['reasons'],groups={})
    for length,label in ((1,'single'),(2,'pair')):
        def subset(records):
            return [r for r in records if len(r['indexes'])==length]
        complete=subset(accepted)
        required=subset(essential)
        goals=subset(all_goals)
        def distinct(rows):
            result={}
            for level in LEVELS:
                unique={key(r['pattern'],level):r for r in rows}
                result[level]=dict(count=len(unique),matched={
                    name:sum(any(r['support'][src][level] for src in sources) for r in unique.values())
                    for name,sources in SETS.items()})
            return result
        report['groups'][label]=dict(accepted=group(complete),essential=group(required),
            acceptedPatterns=distinct(complete),essentialPatterns=distinct(required),
            goals=group(goals),byRelation={k:group([r for r in goals if r['relation']==k])
                                         for k in sorted({r['relation'] for r in goals})})
    return accepted,all_goals,report


if __name__=='__main__':
    records,goals,report=coverage()
    write(OUT/'orders.jsonl',jsonl(records))
    write(OUT/'effects.jsonl',jsonl(goals))
    write(OUT/'summary.json',(json.dumps(report,indent=2,sort_keys=True)+'\n').encode())
