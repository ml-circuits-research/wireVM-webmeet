"""Post-hoc necessary conditions for consistent preferences within a program."""
from collections import Counter,defaultdict
from pool import work,scene,rows,read,emit,digest


def signatures(slots,menu):
    width=max(map(len,menu['slots']))
    previous={}
    groups={name:defaultdict(list) for name in ('linked','orderedPrevious','cumulative')}
    for index,c in enumerate(slots):
        if menu['ops'][c['op']]!='tool.draw-arrow':
            continue
        t=c['t']
        for rival in c['peers']:
            if rival in c['current']:
                continue
            a,b=sorted((c['good'],rival))
            delta=lambda addresses:int(a in addresses)-int(b in addresses)
            key=(t,c['op'],c['slot'],a,b,bool(c['prior']),delta(c['current']),delta(c['prior']))
            ordered=tuple(delta(c['prior'][j:j+1]) for j in range(width))
            counts=tuple(previous.get((t,j,a),0)-previous.get((t,j,b),0) for j in range(width))
            entry=dict(slotIndex=index,action=c['action'],good=c['good'],bad=rival)
            for name,signature in [('linked',key),('orderedPrevious',key+ordered),('cumulative',key+counts)]:
                groups[name][signature].append(entry)
        # Only object addresses matter in these records. The preceding slot of the
        # same call cannot change a count for either endpoint compared here.
        k=(t,c['slot'],c['good'])
        previous[k]=previous.get(k,0)+1
    return groups


def conflicts(records):
    return {key:rows for key,rows in records.items() if len({r['good'] for r in rows})>1}


def calculate():
    menu=read(scene/'input4.json')['menu']
    slots=rows(work/'slots.jsonl')
    groups=signatures(slots,menu)
    results={}
    for name,records in groups.items():
        collisions=conflicts(records)
        results[name]=dict(groups=len(records),comparisons=sum(map(len,records.values())),
                           requests=len({k[0] for k in records}),conflicts=len(collisions),
                           requestsWithConflict=len({k[0] for k in collisions}),
                           bySlot=Counter(menu['slots'][k[1]][k[2]] for k in collisions))
    examples=[dict(signature=k,records=records) for k,records in conflicts(groups['linked']).items()]
    emit(work/'ambiguity.json',dict(slots=digest(work/'slots.jsonl'),summary=results,examples=examples))
    print(results)


def bounds(mode,margins):
    record=read(work/'ambiguity.json')
    assert record['slots']==digest(work/'slots.jsonl')
    rows=[]
    for q in record['examples']:
        a,b=q['signature'][3:5]
        lower=[]
        upper=[]
        for r in q['records']:
            points=margins[r['slotIndex']]['points']
            threshold=points[b]-points[a]
            (lower if r['good']==a else upper).append(threshold)
        rows.append(dict(request=q['signature'][0],lower=max(lower),upper=min(upper)))
    def tally(records):
        return dict(groups=len(records),requests=len({r['request'] for r in records}))
    result=dict(ambiguity=digest(work/'ambiguity.json'),model=mode,
                empty=tally([r for r in rows if r['lower']>r['upper']]),
                touching=tally([r for r in rows if r['lower']==r['upper']]),rows=rows)
    emit(work/(mode+'.bounds.json'),result)


if __name__=='__main__':
    calculate()
