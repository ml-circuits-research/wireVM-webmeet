"""Exact all/none counts for renames and messages with two calls, based on typed fields."""
from collections import Counter,defaultdict
from recount import RUN,read,js,save,tsv,multiplicity,typed

def family(c):
    return c['args'].get('property') or c['args'].get('direction') or c['type'].removeprefix('tool.draw-')

def handles(c):
    return {v for k,v in c['args'].items() if k in ('from','to','target','edge','first','second','anchor','other','member')}

def check(fact,count):
    if not count:
        return 'unknown'
    return 'always' if fact==count else 'never' if not fact else 'both'

def recurrence(data):
    # Use one observation per turn and operation. Touching the same object again
    # in that turn does not make the name count as a prior occurrence.
    for source,items in data.items():
        prior=defaultdict(set)
        totals=defaultdict(Counter)
        for row in items:
            if 'scene' not in row:
                continue
            before={o['id']:o['label'] for o in row['scene']['objects'] if o['kind']=='node'}
            targets=defaultdict(set)
            for c in typed(row):
                targets[c['type']].update(handles(c))
            for op,refs in targets.items():
                if not refs:
                    continue
                totals[op]['turns']+=1
                if not refs<=before.keys():
                    totals[op]['outsideBaseline']+=1
                    continue
                labels={before[o] for o in refs}
                totals[op]['eligible']+=1
                totals[op]['anyEarlier']+=bool(prior[op]&labels)
                totals[op]['allEarlier']+=labels<=prior[op]
                prior[op].update(labels)
        for op,bag in sorted(totals.items()):
            yield dict(source=source,operation=op,turns=bag['turns'],newOrUnknown=bag['outsideBaseline'],
                       eligible=bag['eligible'],anyEarlier=bag['anyEarlier'],allEarlier=bag['allEarlier'],
                       distinctLabels=len(prior[op]))

def inspect(source,collection):
    pool=defaultdict(lambda:defaultdict(list))
    pairs=defaultdict(Counter)
    examples=[]
    target_names=defaultdict(set)
    name_uses=defaultdict(Counter)
    for i,row in enumerate(collection):
        calls=typed(row)
        if not calls or not all(c['type'].startswith('tool.draw-') for c in calls):
            continue
        names=[family(c) for c in calls]
        scene=row.get('scene')
        nodes=[o for o in scene['objects'] if o['kind']=='node'] if scene else []
        numbered={o['id']:o for o in nodes}
        methods=row.get('how','unknown')
        selects=[handles(c) for c in calls]
        for c,h in zip(calls,selects):
            if not nodes or not h or not all(x in numbered for x in h):
                continue
            group=c['type']
            labels={numbered[x]['label'] for x in h}
            name_uses[group]['observations']+=1
            name_uses[group]['anyEarlier']+=bool(labels&target_names[group])
            name_uses[group]['allEarlier']+=labels<=target_names[group]
        # Prior turns only. A second call in this same request does not create recurrence.
        for c,h in zip(calls,selects):
            if h and all(x in numbered for x in h):
                target_names[c['type']].update(numbered[x]['label'] for x in h)
        if len(calls)!=2 and 'rename' not in names:
            continue
        facets={}
        scopes=[]
        if len(calls)==2:
            scopes.append('twoCalls')
            if 'rename' in names:
                scopes.append('pairWithRename')
            for pos,name in enumerate(names):
                for k in ('rename','p.colour','p.shape','p.grow','p.shrink','arrow','node'):
                    facets[f'call{pos+1}={k}']=name==k
            if all(selects):
                same=bool(selects[0]&selects[1])
                facets['reuseAnyObject']=same
                facets['differentObject']=not same
                pairs[tuple(names)]['same' if same else 'other']+=1
                if all(len(h)==1 for h in selects) and all(x in numbered for h in selects for x in h):
                    one,two=[numbered[next(iter(h))] for h in selects]
                    if one!=two:
                        facets['firstNodeFurtherLeft']=one['x']<two['x']
                        facets['firstNodeEarlierInInput']=nodes.index(one)<nodes.index(two)
            else:
                pairs[tuple(names)]['notComparable']+=1
            facets['sameOperation']=calls[0]['type']==calls[1]['type']
            facets['samePropertyOrDirection']=names[0]==names[1]
            facets['firstAddsNode']=names[0]=='node'
            facets['secondAddsNode']=names[1]=='node'
        if 'rename' in names:
            scopes.append('containsRename')
            rename=names.index('rename')
            facets['renameIsFirst']=rename==0
            facets['renameIsLast']=rename==len(calls)-1
            facets['renameHasFollowUp']=rename<len(calls)-1
            if rename<len(calls)-1:
                facets['renameThenShape']=names[rename+1]=='p.shape'
                if selects[rename+1]:
                    facets['renameThenSameTarget']=bool(selects[rename+1]&selects[rename])
            if len(calls)==1:
                scopes.append('singleRename')
                if methods=='name':
                    scopes.append('singleRenameName')
            scopes.append('renameSteps'+str(len(calls)))
        for k in ('name','position','property','unknown'):
            facets['tag='+k]=methods==k
        if scene:
            facets['boardEmpty']=not scene['objects']
            facets['boardHasArrow']=any(o['kind']=='edge' for o in scene['objects'])
            facets['allNodesMedium']=bool(nodes) and all(o['size']=='medium' for o in nodes)
            facets['focusPresent']=bool(row.get('focus'))
            for j,c in enumerate(calls):
                obj=numbered.get(c['args'].get('target') or c['args'].get('from'))
                if not obj:
                    continue
                measure=multiplicity(nodes,obj)
                tags={'uniqueColour':measure['colour']==1,'uniqueShape':measure['shape']==1,
                      'uniqueSize':measure['size']==1,'rounded':obj['shape']=='rounded',
                      'medium':obj['size']=='medium','grey':obj['colour']=='grey',
                      'firstInInput':nodes[0]==obj,'lastInInput':nodes[-1]==obj,
                      'leftmost':obj['x']==min(n['x'] for n in nodes),
                      'rightmost':obj['x']==max(n['x'] for n in nodes),
                      'currentFocus':obj['id']==row.get('focus')}
                for k,v in tags.items():
                    facets[f'primary{j+1}.{k}']=v
                    if names[j]=='rename':
                        facets['renameTarget.'+k]=v
        for scope in scopes:
            for k,v in facets.items():
                pool[scope][k].append(v)
        examples.append(dict(source=source,index=i,id=row.get('id'),operations=names,groups=scopes,flags=facets))
    detail=[dict(source=source,group=scope,fact=k,yes=sum(v),of=len(v),verdict=check(sum(v),len(v)))
            for scope,stats in sorted(pool.items()) for k,v in sorted(stats.items())]
    for k in ('twoCalls','singleRename','pairWithRename','containsRename'):
        if k not in pool:
            detail.append(dict(source=source,group=k,fact='no examples',yes=0,of=0,verdict='missing, wanted'))
    adjacency=[dict(source=source,first=k[0],second=k[1],same=v['same'],other=v['other'],
                    noPair=v['notComparable'],verdict=check(v['same'],v['other']+v['same'])) for k,v in sorted(pairs.items())]
    seen=[dict(source=source,operation=k,calls=v['observations'],anyEarlier=v['anyEarlier'],
               allEarlier=v['allEarlier'],distinctLabels=len(target_names[k])) for k,v in sorted(name_uses.items())]
    return detail,adjacency,seen,examples

def main(census,sources):
    all_data={k:data[skip:] for k,_,data,skip in sources}
    p=RUN/'stories35/rehearsal.json'
    census.a.pin(p)
    all_data['rehearsal35']=[all_data['stories35'][i] for i in read(p)]
    tsv('target-turns.tsv',recurrence(all_data))
    detail,adj,seen,logs=[],[],[],[]
    for name,data in all_data.items():
        d,a,s,l=inspect(name,data)
        detail.extend(d)
        adj.extend(a)
        seen.extend(s)
        logs.extend(l)
    tsv('always-never.tsv',detail)
    tsv('two-calls.tsv',adj)
    tsv('name-recurrence.tsv',seen)
    save('facts.jsonl.gz',b''.join(js(r)+b'\n' for r in logs))
