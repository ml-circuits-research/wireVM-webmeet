"""Audit causal input addresses, operation opportunities and observed targets before any fit."""
from pathlib import Path
from collections import Counter,defaultdict
from hashlib import sha256
import io,gzip,sys,json,copy
import numpy as np
root=Path(__file__).resolve().parents[3]
base=root/'runs/stories35'
ledger=root/'tests/lineage/simulation/coverage'
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/stories/accepted.jsonl'
read=lambda p:json.loads(p.read_bytes())
rows=lambda p:list(map(json.loads,p.read_bytes().splitlines()))
digest=lambda p:sha256(p.read_bytes()).hexdigest()

def store(path,obj):
    b=(json.dumps(obj,ensure_ascii=False,indent=None if path.suffix=='.gz' else 2)+'\n').encode()
    if path.suffix=='.gz':b=gzip.compress(b,mtime=0)
    if path.exists():assert path.read_bytes()==b,path
    else:
        assert '--check' not in sys.argv,path
        with path.open('xb') as f:f.write(b)

def facts(row,wiretypes):
    objects=row['scene']['objects']
    f={'all','turn='+str(1+len(row['history'])),'objects='+str(len(objects))}
    f.update('world='+k for k in wiretypes)
    f.add('openQuestion='+str('profile.question' in wiretypes))
    old={o['id'] for o in row['history'][-1]['after']['objects']} if row['history'] else set()
    f.add('priorRetained='+str(len(old.intersection(o['id'] for o in objects))))
    touched=set(row['history'][-1]['calls'][-1]['args'].values()) if row['history'] else set()
    f.add('previousArgumentPresent='+str(any(o['id'] in touched for o in objects)))
    by_property=defaultdict(Counter)
    for o in objects:
        for key,val in o.items():
            by_property[o['kind']+'.'+key][json.dumps(val,sort_keys=True)]+=1
    for field,bag in by_property.items():
        f.update('matches.'+field+'='+str(n) for n in set(bag.values()))
    return f

def audit(phase,*,base=base,ledger=ledger,selection=None):
    """Census over an explicit schedule, or the original registered full trace."""
    original=phase=='original'
    pack=base/('original' if original else 'scene')/'input4'
    data=source if original else base/'scene.jsonl'
    info=read(pack.with_suffix('.json'))
    assert info['accepted']==digest(data) and info['trace']==digest(pack.with_suffix('.jsonl'))
    vocab=read(root/'tests/lineage/simulation/coverage/classes.json')
    assert vocab['dataset']==info['menu']['dataset']
    menu=info['menu']
    classes=vocab['classes']
    catalog=vocab['catalog']
    n=len(catalog)
    ops=menu['ops'][:]
    ops[0]='STOP'
    allowed=[[] for _ in ops]
    constants=defaultdict(dict)
    sources=[classes.index(t['type']) if t['type'] in classes else 0 for t in catalog]
    for o,keys in enumerate(menu['slots']):
        for j,key in enumerate(keys):
            valid={i for i,yes in enumerate(menu['domain'][o][j]) if yes}
            allowed[o].append(valid)
            for a,t in enumerate(sources):
                if t in valid:constants[o,j][a]=ops[o]+'.'+key+'='+catalog[a]['id']
    columns=ops+[x for s in constants.values() for x in s.values()]
    assert len(set(columns))==len(columns)
    offsets={name:i for i,name in enumerate(columns)}
    colop=list(range(len(ops)))+[o for (o,j),s in constants.items() for _ in s.values()]
    with np.load(pack.with_suffix('.npz'),allow_pickle=False) as a:
        types=a['types'][a['wire']]
        public=a['types'][1:n+1]
        assert sources==public.tolist()
        lens=a['lens']
        world=a['memory']
        gold=a['gold']
        assert not a['dev'].any()
    trace=rows(pack.with_suffix('.jsonl'))
    samples=rows(data)
    assert len(samples)==len(lens)==len(trace)==int(gold[-1,0])+1
    bounds=np.r_[0,lens.cumsum()]
    start=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    attributes=[]
    choices=[]
    hits=[]
    tags=set()
    reuse=defaultdict(Counter)
    address=Counter()
    event=Counter()
    viable={}
    object_types=set(vocab['objects'])
    selected=read(base/'rehearsal.json') if phase=='rehearsal' else range(len(samples))
    if selection is not None:
        assert phase in ('one','five')
        selected=selection
    for i in selected:
        row,record=samples[i],trace[i]
        assert row['id']==record['id'] and row['split']=='train'
        kinds=np.r_[public,types[bounds[i]:bounds[i+1]]].tolist()
        situation=facts(row,{classes[t] or 'untyped' for t in kinds[n:n+world[i]]})
        labels=gold[start[i]:start[i+1]].tolist()
        assert len(labels)==len(row['calls'])+1 and labels[-1][2]==0
        first=n+labels[0][1]
        earlier=[]
        for pos,(_,step,o,*args) in enumerate(labels):
            past=n+step
            available=frozenset(kinds[:past])
            if available not in viable:
                viable[available]=[int(all(bool(s&available) for s in slots)) for slots in allowed]
            permitted=viable[available]
            assert permitted[o]
            observed=[o]
            prev=ops[labels[pos-1][2]] if pos else 'START'
            facts_here=situation|{'position='+str(pos+1),'preceding='+prev,
                'earlierObjectSelectable='+str(any(kinds[j] in object_types for j in earlier)),
                'emittedNodePresent='+str(any(k in object_types for k in kinds[first:past]))}
            if o:
                c=row['calls'][pos]
                assert c['type']==ops[o]
                event[ops[o]]+=1
                if not row['scene']['objects'] and ops[o]=='tool.draw-node':event['createFromBlank']+=1
                for arg in c['args'].values():
                    if arg.startswith('p.'):event[arg]+=1
            for j,domain in enumerate(allowed[o]):
                role=ops[o]+'.'+menu['slots'][o][j]
                a=args[j]
                assert 0<=a<past and kinds[a] in domain
                if a<n:observed.append(offsets[constants[o,j][a]])
                address[role+'@'+str(a)]+=1
                if kinds[a] not in object_types:continue
                if a>=first:event['linkNew' if ops[o]=='tool.draw-arrow' else 'editNew']+=1
                else:event['existingObject']+=1
                eligible={i for i,t in enumerate(kinds[:past]) if t in domain}
                old=set(earlier)&eligible
                if not old or not eligible-old:continue
                key='/'.join([prev,role,str(pos+1),str(len(eligible)),str(len(old))])
                reuse[key]['same' if a in old else 'different']+=1
            earlier=args[:len(allowed[o])]
            attributes.append(facts_here)
            choices.append(permitted)
            hits.append(observed)
            tags.update(facts_here)
    matrix=np.zeros((len(hits),len(columns)),dtype=np.int8)
    for i,labels_at_step in enumerate(hits):matrix[i,labels_at_step]=1
    decisions=np.array(choices,dtype=np.int8)
    # Opportunities for constants share their operation's required argument domains.
    # Include implicit absent positions and absent wire types without dense zero padding.
    tags.update('world='+t for t in classes if t)
    tags.update('preceding='+op for op in ops[1:])
    tags.update('openQuestion='+str(b) for b in (True,False))
    frequency={}
    for i in range(len(ops)):
        frequency[ops[i]]=dict(available=int(decisions[:,i].sum()),chosen=int(matrix[:,i].sum()))
    records={}
    counts=Counter()
    for fact in sorted(tags):
        idx=[i for i,v in enumerate(attributes) if fact in v]
        total=len(idx)
        opportunity=decisions[idx].sum(axis=0)
        chosen=matrix[idx].sum(axis=0)
        assert np.all(chosen<=opportunity[colop])
        verdicts=[]
        for j,c in enumerate(chosen):
            d=int(opportunity[colop[j]])
            if d and c and (d<100 or d*.02<=c<=d*.98):
                verdicts.append('.')
                continue
            k='unavailable' if not d else 'zero' if not c else 'high' if c>d*.98 else 'low'
            counts[k]+=1
            if not total:v='U'
            elif not d:v='I'
            elif not ops[colop[j]].startswith('tool.draw-') and colop[j]:v='M'
            elif not colop[j]:v='S'
            elif not frequency[ops[colop[j]]]['chosen']:v='T'
            elif j>=len(ops):v='C'
            else:v='P'
            verdicts.append(v)
        records[fact]=[total,opportunity.tolist(),chosen.tolist(),''.join(verdicts)]
    reasons=dict(U='No instance of this situation. No inference about tool legality. Outside this drawing cohort.',
        I='Impossible at this prefix. At least one required slot has no visible typed address.',
        M='Outside this isolated drawing intervention. The predicted policy still has the complete menu.',
        S='STOP at arbitrary intermediate steps would erase required effects. Supervise only actual program ends.',
        T='Other editor capability, outside the current construction, styling, naming and wiring comparison.',
        C='Do not force every constant into every state. The targeted shape, colour and scale constants are gated separately.',
        P='No unrestricted crossing with incidental properties. See required operations and reuse for explicit goals.')
    reasons['.']='No warning at the registered review cutoffs.'
    required=['createFromBlank','linkNew','existingObject','tool.draw-rename','tool.draw-set','tool.draw-scale','p.shape','p.colour','p.grow','p.shrink']
    missing=[k for k in required if not event[k]]
    ledger_rows=[]
    for key,counts_by_value in sorted(reuse.items()):
        same=counts_by_value['same']
        different=counts_by_value['different']
        absent=[d for d in ('same','different') if not counts_by_value[d]]
        missing.extend(key+'/'+d for d in absent)
        ledger_rows.append(dict(stratum=key,same=same,different=different,verdict='wanted',missing=absent))
    result=dict(phase=phase,accepted=digest(data),trace=info['trace'],menu=menu['dataset'],turns=len(selected),decisions=len(hits),
                operations=frequency,required={k:event[k] for k in required},reuse=ledger_rows,missing=missing,
                warnings=counts,maximumObservedPosition=max(map(len,[r['calls'] for r in samples]))+1,
                positionBudget=menu['positions'],**{'pass':not missing})
    if phase=='rehearsal':
        result['allocation']=digest(base/'rehearsal.json')
        result['controlOnly']=True
        assert set(missing)==set(read(ledger/'original.json')['missing'])
    details=dict(columns=columns,opIndex=colop,records=records,reasons=reasons,
                 addresses=address,unobservedPositions=[result['maximumObservedPosition']+1,menu['positions']])
    if selection is not None:
        # Preserve the earlier reuse diagnostic. A language-only experiment has a separate paired-plan gate.
        result['reuseStudyWouldPass']=result.pop('pass')
        result['allocation']=sha256(json.dumps(list(selected)).encode()).hexdigest()
        result['scope']='Descriptive menu census. No certification of general product coverage.'
    store(ledger/(phase+'.json.gz'),details)
    store(ledger/(phase+'.json'),result)
    if phase=='scene':store(base/'coverage.json',result)
    print(phase,len(selected),len(hits),len(columns),len(records),len(missing),missing[:5],flush=True)
    return result
if __name__=='__main__':
    assert sys.argv[1] in ('original','scene','rehearsal')
    report=audit(sys.argv[1])
    if sys.argv[1]=='scene' and not report['pass']:sys.exit('Resolve missing alternatives before fitting.')
