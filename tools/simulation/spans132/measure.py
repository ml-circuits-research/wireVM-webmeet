"""Count visible numeric distinctions. Never score, route or reorder a request."""
from bisect import bisect_left, bisect_right, insort
from collections import Counter, defaultdict
from itertools import combinations, groupby

from sources import field, kind
from progress122.features import EVENT, EVIDENCE, INPUT, LABEL, NAME, NODE, STATE, TEXT, TURN

draw='tool.draw-'
node=draw+'node'
rename=draw+'rename'
nominal=kind('syntax.nominal')
relation=kind('syntax.relation')
clause=kind('syntax.clause')
syntactic={nominal:'nominal',relation:'relation',clause:'clause'}


def pair_counts(first,other):
    """Ordered, reverse or tied under another ordering, excluding tied firsts."""
    data=sorted((v,other[k]) for k,v in first.items() if k in other)
    counts=Counter()
    seen=[]
    for _,items in groupby(data,key=lambda p:p[0]):
        values=[v for _,v in items]
        counts['baseTied']+=len(values)*(len(values)-1)//2
        for v in values:
            i,j=bisect_left(seen,v),bisect_right(seen,v)
            counts['agree']+=i
            counts['tied']+=j-i
            counts['reverse']+=len(seen)-j
        for v in values:
            insort(seen,v)
    assert sum(counts.values())==len(data)*(len(data)-1)//2
    return counts


def overlaps(left,right):
    return any(a<d and c<b for a,b in left for c,d in right)


def compare_title(history,p,features,counts):
    """Teacher creation order versus fully distinct first mentions."""
    bands=features['intervals']
    for prev in history:
        counts['pairs']+=1
        for key,values in features['rank'].items():
            if p not in values or prev not in values:
                counts[key+'/unknown']+=1
                continue
            a,b=values[prev],values[p]
            counts[key+('/forward' if a<b else '/reverse' if a>b else '/tied')]+=1
        if p in bands and prev in bands:
            a,b=bands[prev][0]
            c,d=bands[p][0]
            counts['firstSpans/'+('forward' if b<=c else 'reverse' if d<=a else 'overlap')]+=1
            if len(bands[prev])>1 or len(bands[p])>1:
                counts['oneOrBothRepeated']+=1
    history.append(p)


def current(rows,coords,constants,tables):
    """Initial, explicitly visible input only. All addresses here are session local."""
    known=set()
    keys={}
    turn=None
    for i,row in enumerate(rows):
        typ,origin,_,_,tag=row
        assert origin in (STATE,INPUT)
        if typ==NODE and origin==STATE and tag and tag[0]==NAME:
            known.add(tag[1])
        if origin==INPUT:
            if typ==TURN:
                turn=i
            if typ==LABEL:
                assert tag and tag[0]==TEXT
                keys[i]=tag[1]
    counts=tables['candidates']
    counts['rows']+=1
    counts['addresses']+=len(keys)
    counts['rowsWithOrder']+=int(coords['length']>0)
    counts['withAnyOffered']+=bool(keys)
    tables['addressCount'][str(len(keys))]+=1
    graph={p:i for i,(p,_) in enumerate(rows[turn][2])} if turn is not None else {}
    assert all(0<=p<len(rows) and rows[p][1]==INPUT for p in graph)
    support={}
    direct={}
    owners=defaultdict(set)
    for p,v in keys.items():
        refs=rows[p][2]
        if len(refs)!=1:
            counts['invalidSource']+=1
            continue
        via=direct[p]=refs[0][0]
        if via in graph:
            links=(via,)
            counts['direct']+=1
        elif 0<=via<len(rows) and rows[via][0]==EVIDENCE:
            links=tuple(x for x,_ in rows[via][2] if x in graph)
            counts['evidence']+=1
        else:
            links=()
        if links:
            for x in links:
                owners[x].add(p)
            support[p]=tuple(sorted(set(graph[x] for x in links)))
        else:
            counts['noCurrentSupport']+=1
    for x in graph:
        n=len(owners[x])
        tables['valuesPerSource'][str(n)]+=1
        group=syntactic.get(rows[x][0],'other')
        tables['bySource'][group+'/wire']+=1
        tables['bySource'][group+'/shared']+=n>1
        tables['bySource'][group+'/addresses']+=n
    ranges={i-constants:obs for i,obs in coords['spans']}
    assert ranges.keys()<=keys.keys()
    first={p:r[0][0] for p,r in ranges.items()}
    end={p:r[0][1] for p,r in ranges.items()}
    rank={'packed':{p:p for p in keys},'immediate':direct,
          'memberMin':{p:a[0] for p,a in support.items()},'memberMax':{p:a[-1] for p,a in support.items()},
          'firstStart':first,'firstEnd':end}
    candidates={'immediate':direct,'memberMin':rank['memberMin'],'support':support,
                'supportBounds':{p:(a[0],a[-1]) for p,a in support.items()},'valueAtom':keys,
                'firstStart':first,'firstEnd':end,'firstSpan':{p:tuple(r[0]) for p,r in ranges.items()}}
    unique={}
    for key,mapping in candidates.items():
        stats=Counter(mapping.values())
        unique[key]={j for j,h in mapping.items() if stats[h]==1}
        tables['distinctions'][key+'/available']+=len(mapping)
        tables['distinctions'][key+'/unique']+=len(unique[key])
    for name in ('packed','immediate','memberMin','memberMax'):
        tables['order_'+name].update(pair_counts(first,rank[name]))
    represented={a for obs in ranges.values() for a,b in obs if a+1==b}
    counts['entries']+=coords['length']
    counts['entriesOfferedAlone']+=len(represented)
    counts['aligned']+=len(ranges)
    counts['repeated']+=sum(len(obs)>1 for obs in ranges.values())
    counts['boardMatch']+=sum(v in known for v in keys.values())
    counts['rowsWithDuplicateValueAtom']+=len(set(keys.values()))!=len(keys)
    counts['rowsWithMultipleValuesPerSource']+=any(len(v)>1 for v in owners.values())
    counts['rowsWithSharedImmediate']+=len(unique['immediate'])<len(direct)
    counts['rowsWithSharedSupport']+=len(unique['support'])<len(support)
    counts['rowsWithStartTie']+=len(unique['firstStart'])<len(ranges)
    return dict(keys=keys,intervals=ranges,rank=rank,unique=unique,support=support,known=known)


def selected_features(f,p,prior,named,published,ordered):
    """Static and causal observations on a queried address, never a label chooser."""
    tags=Counter()
    keys=f['keys']
    if p<0:
        tags['catalogue']=1
        return tags
    if p not in keys:
        tags['otherAddress']=1
        return tags
    tags['currentLiteral']=1
    v=keys[p]
    tags['onBoard']=v in f['known']
    tags['priorUseByAddress']=p in prior
    tags['priorNameByAddress']=p in named
    tags['priorNameByValue']=any(keys[t]==v for t in named)
    tags['priorUseByValue']=any(keys[t]==v for t in prior)
    tags['publishedNodeLabel']=v in published
    tags['priorUseButNotName']=p in prior and p not in named
    tags['afterName']=bool(named)
    tags['supportSharedWithPriorName']=any(set(f['support'].get(p,())).intersection(
        f['support'].get(t,())) for t in named if t!=p)
    for name,values in f['unique'].items():
        tags['unique/'+name]=p in values
    intervals=f['intervals']
    if p not in intervals:
        tags['unmapped' if ordered else 'noOrder']=1
        return tags
    obs=intervals[p]
    tags['aligned']=1
    tags['multipleMentions']=len(obs)>1
    a,b=obs[0]
    tags['multipleEntries']=b>a+1
    first=[other[0] for t,other in intervals.items() if t!=p]
    tags['containsShorter']=any(a<=c<d<=b and d-c<b-a for c,d in first)
    tags['insideLonger']=any(c<=a<b<=d and d-c>b-a for c,d in first)
    tags['partialOverlap']=any(c<a<d<b or a<c<b<d for c,d in first)
    tags['earliestOfferedStart']=a==min(f['rank']['firstStart'].values())
    tags['latestOfferedStart']=a==max(f['rank']['firstStart'].values())
    tags['anyIntersectionWithPriorName']=any(t in intervals and overlaps(obs,intervals[t]) for t in named)
    tags['otherAddressIntersectsPriorName']=any(t!=p and t in intervals and overlaps(obs,intervals[t]) for t in named)
    if named and named[-1] in intervals:
        x,y=intervals[named[-1]][0]
        tags['afterLocatedName']=1
        tags['firstRange/'+('before' if b<=x else 'after' if y<=a else 'overlap')]=1
    return tags


def session(rows,coords,c,levels,menu,targets,active,tables):
    """Consume only visible events for history. Targets are measurements only."""
    cuts=[i for i,w in enumerate(rows) if w is None]
    assert cuts==[t[1] for t in targets] and targets[-1][2]==0
    features=current(rows[:cuts[0]],coords,c,tables)
    keys=features['keys']
    prior,named,published=[],[],set()
    titles=[]
    stats=tables['events']
    board=features['known']
    stats['boardWithLabeledNode']+=bool(board)
    stats['sessions']+=1
    for i,(left,right) in enumerate(zip(cuts,cuts[1:])):
        _,_,op,*args=targets[i]
        label=menu['ops'][op]
        slots=menu['slots'][op]
        events=rows[left+1:right]
        assert all(w[1]==EVENT for w in events)
        front=events[0] if events else None
        lookup={r:j for j,r in front[2]} if front is not None else {}
        headOk=bool(front and front[0]==kind(label))
        currentName=None
        if label.startswith(draw) and active[i]:
            stats['drawingCalls']+=1
            stats['matchingFirstCall']+=headOk
            for j,role in enumerate(slots):
                ref=args[j]
                if ref<0:
                    stats['unlabelledSlots']+=1
                    continue
                assert 0<=ref<c+left and menu['domain'][op][j][levels[ref]]
                p=ref-c
                actual=lookup.get(field(label,role,'ref'))
                stats['arguments']+=1
                stats['matchingRoleAddress']+=headOk and actual==p
                stats['literalArguments']+=p in keys
                stats['literalRoleAddressMatch']+=p in keys and headOk and actual==p
                if p not in keys and p>=0:
                    tables['argumentOrigins'][label[len(draw):]+'.'+role+'/other']+=1
                    continue
                bucket='current' if p>=0 else 'catalogue'
                tables['argumentOrigins'][label[len(draw):]+'.'+role+'/'+bucket]+=1
                tags=selected_features(features,p,prior,named,published,coords['length'])
                tags['arguments']=1
                if label==node and role=='name':
                    ordinal=len(titles)+1
                    tables['titles'].update(tags)
                    tables['title'+str(ordinal)].update(tags)
                    compare_title(titles,p,features,tables['creationOrder'])
                    if p in keys:
                        currentName=keys[p]
                elif label==rename and role=='name':
                    tables['renames'].update(tags)
                elif p in keys:
                    tables['nonTitleLiterals'].update(tags)
                    tables['nonTitle/'+label[len(draw):]+'.'+role].update(tags)
        # This portion is independent of targets and of whether a label is masked.
        # Preserve references before the next marker, including aliases due to
        # an edit selecting the same title as a non-name input.
        outputs=[w[4][1] for w in events if w[0]==NODE and w[4] and w[4][0]==NAME]
        if currentName is not None:
            stats['titlesOnInput']+=1
            stats['titleReappearsInNode']+=currentName in outputs
            stats['titleWithoutEmittedNode']+=not outputs
        published.update(outputs)
        if front:
            for p,r in front[2]:
                if p in keys:
                    prior.append(p)
                    if front[0]==kind(node) and r==field(node,'name','ref'):
                        named.append(p)
    tables['titlesPerSession'][str(len(titles))]+=1
    if len(titles)>1:
        summary=tables['creationOrder']
        summary['multipleTitleSessions']+=1
        if all(p in features['intervals'] for p in titles):
            spans=[features['intervals'][p][0] for p in titles]
            summary['fullyLocatedSessions']+=1
            summary['physicalAscendingSessions']+=all(x<y for x,y in zip(titles,titles[1:]))
            summary['firstStartAscendingSessions']+=all(a<c_ for (a,_),(c_,_) in zip(spans,spans[1:]))
            summary['nonoverlapAscendingSessions']+=all(b<=c_ for (_,b),(c_,_) in zip(spans,spans[1:]))
            summary['anyRepeatedMentionSessions']+=any(len(features['intervals'][p])>1 for p in titles)
            summary['anyPairIntersects']+=any(overlaps(features['intervals'][p],features['intervals'][q])
                                               for p,q in combinations(titles,2))
