"""Audit the real packed menu and assign training mass by plan, source and wording."""
from collections import Counter,defaultdict
from pathlib import Path
import gzip, json, re
import numpy as np
from prepare import root, batch, base, lineage, read, compact, save, sha

kinds=['plans','compound','relative','controls','neighbours']
def rows(name):
    with gzip.open(batch/(name+'.jsonl.gz')) as f:
        for line in f:yield json.loads(line)
def key(kind,row):
    if kind=='neighbours':return kind+'/'+row.get('expansion',{}).get('source',row['id'])
    if kind=='controls':return kind+'/'+row['parent']+'/'+row['intent']['action']
    return kind+'/'+row['parent']
def descriptor(row):
    terms=set()
    for action in row.get('intents',[row]):
        terms.update(h['phrase'] for h in action['hints'])
        value=action['intent'].get('value')
        if value is not None:terms.add(str(value))
    terms.update(x['label'] for x in row['scene']['objects'] if x['label'])
    return sorted(terms,key=lambda s:(-len(s),s))
def mask(text,terms):
    # Training material only. Collapse repeated wording before splitting its
    # weight, using the descriptions and values in the original typed plan.
    if terms:
        text=re.sub(r'(?<!\w)(?:'+'|'.join(map(re.escape,terms))+r')(?!\w)',' ARG ',text,flags=re.I)
    return ' '.join(re.findall(r'\w+',text.casefold()))
def run():
    report=read(lineage/'schedule.json')
    packs={k:v.copy() for k,v in report['sources'].items()}
    new={}
    plans={}
    allplans=set()
    for kind in kinds:
        source=kind+'45'
        for part in (['opus','agent45'] if kind=='neighbours' else ['opus']):
            spec=read(lineage/('lookup41-'+source+'-'+part+'.json'))
            assert not spec['excludedParents'], (source,spec['excludedParents'])
            for name,n in spec['shards'].items():
                packs['mass38/'+name]=dict(rows=n)
                new['mass38/'+name]='claude-code-opus' if part=='opus' else 'codex-agent'
        for collection in [kind,source]:
            for row in rows(collection):
                assert row['split']=='train'
                plan=key(kind,row)
                allplans.add(plan)
                plans[collection,row['id']]=(plan,descriptor(row),row['parent'])
    tasks=defaultdict(lambda:defaultdict(lambda:defaultdict(list)))
    authors=Counter()
    menu=read(lineage.parent/'product38/menu.json')
    ops=[a['op'] for a in menu['operations']]
    counts=Counter()
    ids=set()
    scales={}
    for name,entry in packs.items():
        prefix=base/name/'input4'
        meta=read(prefix.with_suffix('.json'))
        assert meta['menu']['ops']==[None]+ops[1:]
        assert meta['trace']==sha(prefix.with_suffix('.jsonl').read_bytes())
        assert entry.get('trace',meta['trace'])==meta['trace']
        with np.load(prefix.with_suffix('.npz')) as z:
            assert len(z['lens'])==entry['rows'] and not z['dev'].any()
            gold=z['gold']
            selected=gold[z['mask']>0] if 'mask' in z.files else gold
            counts.update(ops[v] for v in selected[:,2])
            entry.update(trace=meta['trace'],decisions=len(gold))
            if not name.startswith('mass38/lookup41-'):continue
            assert len(selected)==len(gold)
            decisions=np.bincount(gold[:,0])
            assert len(decisions)==entry['rows']
        source=Path(name).name.split('-')[1]
        scales[name]=[None]*entry['rows']
        path=base/Path(name).name/'scene.jsonl'
        assert sha(path.read_bytes())==meta['accepted']
        with path.open() as f,prefix.with_suffix('.jsonl').open() as t:
            for i,(line,encoded) in enumerate(zip(f,t,strict=True)):
                row=json.loads(line)
                assert row['id']==json.loads(encoded)['id'] and row['id'] not in ids
                ids.add(row['id'])
                assert row['accepted'] and row['split']=='train'
                author=row['writer']
                if name in new:assert author==new[name]
                authors[author]+=1
                family,terms,parent=plans[source,row['origin']]
                assert parent==row['parent']
                wording=sha(mask(row['say'],terms).encode())
                n=int(decisions[i])
                assert n==len(row['calls'])+1
                tasks[family][author][wording].append((name,i,n))
        assert i+1==len(scales[name])
    total=sum(packs[k]['decisions'] for k in scales)
    budget=total/len(tasks)
    families=[]
    weight=Counter()
    for family in sorted(allplans):
        group=tasks.get(family,{})
        # The alternative writer fills missing receipts, never gets a second written half.
        buckets=defaultdict(lambda:defaultdict(list))
        for author,variants in group.items():
            for wording,items in variants.items():
                buckets['synthetic' if author=='codex-grammar' else 'written'][wording].extend((author,*x) for x in items)
        for variants in buckets.values():
            for same in variants.values():
                per_row=budget/len(buckets)/len(variants)/len(same)
                for author,k,i,n in same:
                    scales[k][i]=per_row/n
                    weight[author]+=per_row
        def sizes(k):
            offered=group.get(k,{})
            return dict(rows=sum(map(len,offered.values())),distinct=len(offered))
        families.append(dict(plan=family,opus=sizes('claude-code-opus'),agent=sizes('codex-agent'),synthetic=sizes('codex-grammar')))
    assert set(tasks)<=allplans and abs(sum(weight.values())-total)<1e-4
    folder=lineage/'balanced45'
    for name,array in scales.items():
        x=np.array(array,dtype='<f4')
        assert np.all(np.isfinite(x)) and np.all(x>0)
        data=x.tobytes()
        entry=packs[name]
        entry['weights']=sha(data)
        save(folder/(Path(name).name+'.f32'),data)
    offer=Counter(r['opus']['rows'] for r in families)
    diversity=Counter(r['opus']['distinct'] for r in families)
    summary=dict(sources=packs,rows=sum(t['rows'] for t in packs.values()),new=sum(packs[k]['rows'] for k in new),
                 authors=authors,allPlans=len(allplans),observed=len(tasks),both=sum('codex-grammar' in g and len(g)>1 for g in tasks.values()),
                 opus=offer,opusDistinct=diversity,weight=weight,decisions=total,
                 operations=[dict(op=op,count=counts[op]) for op in ops])
    save(folder/'coverage.jsonl.gz',gzip.compress(b''.join(map(compact,families)),mtime=0))
    save(folder/'schedule.json',(json.dumps(summary,indent=2)+'\n').encode())
    print(summary['rows'],summary['new'],authors,weight,offer,diversity,flush=True)
    print('Uncovered operations',[op for op in ops if not counts[op]])
if __name__=='__main__':run()
