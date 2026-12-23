"""Interpret only frozen operation and address predictions. No policy modification."""
from collections import Counter
from sources import node,find,arrow,draw

STOP='STOP'


def classify_title(address, order, names, inputs, public):
    """Exact address and exact typed string hash are deliberately separate."""
    if address==names[order]:
        return 'address'
    if address not in inputs:
        return 'catalogue' if address<public else 'otherAddress'
    label=inputs[address]
    if label==inputs[names[order]]:
        return 'sameTitleDifferentAddress'
    for j,q in enumerate(names):
        if inputs[q]==label:
            return 'earlierTitle' if j<order else 'laterTitle'
    return 'otherInputValue'


def classify_link(a,b,ordinal,edges):
    pair=(a,b)
    if pair==edges[ordinal]:
        return 'exact'
    if a==b:
        return 'sameEndpoint'
    if pair in edges[:ordinal]:
        return 'earlierEdge'
    if pair in edges[ordinal+1:]:
        return 'laterEdge'
    if pair==edges[ordinal][::-1]:
        return 'reversed'
    return 'otherPair'


def failure(step):
    if step['operation']!=step['selected']:
        if step['operation']==STOP:
            return 'missedStop'
        if step['selected']==STOP:
            return 'earlyStop'
        return 'wrongOperation'
    for slot in step['arguments']:
        if slot['selected']!=slot['gold']:
            if step['operation']==node:
                return 'wrongTitle'
            if step['operation']==arrow:
                return 'wrongEdge'
            return 'otherArgument'
    return None


def describe(steps):
    """Index first divergence, then continue through every restored teacher prefix."""
    first=None
    names=[s for s in steps if s['operation']==node]
    assert len(names)>=2
    for j,x in enumerate(steps):
        x['clean']=first is None
        x['error']=failure(x)
        if first is None and x['error']:
            first=j
    err=steps[first] if first is not None else None
    record=dict(nodes=len(names),edges=sum(s['operation']==arrow for s in steps),
                prefix=len(steps) if first is None else first,
                exact=first is None,decisions=len(steps),
                firstError=err['error'] if err else 'none',
                expected=err['operation'] if err else 'none',selected=err['selected'] if err else 'none',
                beforeThird=bool(len(names)>=3 and not names[2]['clean']))
    for i,x in enumerate(names):
        where=[y['ordinal'] for y in names if y is not x and y['selected']==node
               and y['arguments'][0]['selected']==x['arguments'][0]['gold']]
        x['otherNodeSlots']=where
    return record


def tally(rows):
    counts=Counter()
    hist={}
    def add(name,value,n=1):
        hist.setdefault(name,Counter())[str(value)]+=n
    for x in rows:
        counts['rows']+=1
        counts['exactPrefixesThroughStop']+=int(x['exact'])
        counts['decisions']+=x['decisions']
        add('firstError',x['firstError'])
        add('firstMismatch',x['expected']+' -> '+x['selected'])
        add('correctDecisionsBeforeError',x['prefix'])
        steps=x['steps']
        add('startsWith',steps[0]['selected'])
        names=[s for s in steps if s['operation']==node]
        assert len(names)==x['nodes'] and len(steps)==x['decisions']
        following=steps[names[1]['i']+1]
        add('immediatelyAfterSecond',following['operation']+' -> '+following['selected'])
        if following['clean']:
            add('immediatelyAfterSecondClean',following['operation']+' -> '+following['selected'])
        for s in steps:
            same=s['operation']==s['selected']
            counts['operationExact']+=int(same)
            counts['typedStepExact']+=int(not s['error'])
            counts['earlyStops']+=int(s['error']=='earlyStop')
            counts['missedStops']+=int(s['error']=='missedStop')
            counts['wrongOperations']+=int(s['error']=='wrongOperation')
            counts['wrongTitlesGivenNode']+=int(s['error']=='wrongTitle')
            counts['wrongEdgesGivenArrow']+=int(s['error']=='wrongEdge')
            counts['otherArgumentErrors']+=int(s['error']=='otherArgument')
            if s['operation']==node:
                title=s['title']
                n=s['ordinal']
                address=title=='address'
                counts['nodes']+=1
                counts['nodeSelected']+=int(same)
                counts['titleGivenReferenceNode']+=int(address)
                counts['nodeAndTitle']+=int(address and same)
                add('perNode',f"{n}/{s['selected']}/"+(title if same else 'notNode'))
                if same and not address:
                    add('wrongName',title)
                    add('titleAtOtherNameSlot',bool(s['otherNodeSlots']))
                if n!=3:
                    continue
                counts['third']+=1
                add('thirdOperation',s['selected'])
                add('thirdRestoredTitle',title)
                add('thirdNodeOutcome',title if same else s['selected'])
                add('thirdClean' if s['clean'] else 'thirdAfterError',title if same else s['selected'])
                add('thirdAtDecision',s['i']+1)
                add('thirdTitleRankGivenNode',s['arguments'][0]['rank'])
                counts['reachThird']+=int(s['clean'])
                counts['throughThird']+=int(s['clean'] and not s['error'])
                counts['thirdNodeAndTitle']+=int(same and address)
                counts['thirdNameElsewhereOnly']+=int(not (same and address) and bool(s['otherNodeSlots']))
                counts['thirdTitleGivenReferenceNode']+=int(address)
                counts['thirdNodeLegalAliases']+=int(len(s['sameTitle'])>1)
                if s['selected']==find:
                    add('thirdInsteadQuery',s['lookupTitle'])
                if same and not address:
                    add('thirdWrongName',title)
            elif s['operation']==arrow:
                counts['arrows']+=1
                counts['arrowSelected']+=int(same)
                add('edgeGivenReferenceArrow',s['edge'])
                if same:
                    add('edgeGivenSelectedArrow',s['edge'])
                    if s['clean']:
                        add('edgeGivenCleanSelectedArrow',s['edge'])
                if s['edge'] in ('earlierEdge','laterEdge'):
                    counts['edgeReorderingGivenArrow']+=int(same)
    assert counts['rows']==len(rows)
    assert counts['decisions']==sum(counts[k] for k in ('typedStepExact','earlyStops','missedStops',
        'wrongOperations','wrongTitlesGivenNode','wrongEdgesGivenArrow','otherArgumentErrors'))
    return dict(**counts,**{k:dict(sorted(v.items())) for k,v in hist.items()})
