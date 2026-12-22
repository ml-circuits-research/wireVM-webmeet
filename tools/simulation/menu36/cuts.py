"""Public goal counts stay independent of all training projections and language generation."""
from collections import Counter
import sys
from recount import ROOT,HERE,LEDGER,PANELS,STAGES,rows,read,tsv

sys.path.insert(0,str(HERE.parent/'topology36'))
from census import graph

def panels(census):
    root=ROOT.parent/'nlu-demo/benchmarks/webmeet'
    cases=root/'cases/context'
    proof=root/'results/context/stories35/preparation/certified/proof.jsonl'
    stories=cases/'stories35/goals.jsonl'
    edits=cases/'clutter/requests.jsonl'
    pin=census.a.pin
    assert pin(edits)=='9ca48d7ce1d48db94ae1842e7f5c8cf251303af142f4ee91dd75ec79e8b4be40'
    assert pin(stories)=='9d6dc865463fbbf934d799b93ce5bd3e357340f302ce4e6e9c90884b9f94617e'
    assert pin(proof)=='fe79aefc2338ef6d616c4a8f75aabfa7f90d24399dd4dbda0441b1aeed84e2a5'
    short,long=[],[]
    for record in rows(edits):
        # These are already structured effect labels. Do not classify the wording.
        labels=record['labels']
        calls=[]
        for effect in record['expected']:
            k=effect['op']
            t=labels.index(effect['target'])
            args={'target':t}
            if k=='connect':
                op='arrow'
                args={'from':t,'to':labels.index(effect['value'])}
            elif k in ('shape','colour'):
                op='set'
                args['property']='p.'+k
            elif k in ('grow','shrink'):
                op='scale'
                args['direction']='p.'+k
            else:
                assert k=='rename'
                op=k
            calls.append(dict(type='tool.draw-'+op,args=args))
        short.append(dict(id=record['id'],calls=calls,kinds={i:'draw.node' for i in range(6)}))
    observations={r['id']:r for r in rows(proof)}
    for story in rows(stories):
        for t in story['turns']:
            before=observations[t['id']]['before']['scene']
            after=observations[t['id']]['after']['scene']
            long.append(dict(id=t['id'],calls=t['calls'],before=before,after=after,
                kinds={o['id']:'draw.'+o['kind'] for o in before['objects']}))
    assert len(short)==300 and len(long)==84
    for name,data in zip(PANELS,(short,long)):
        for turn in data:
            available=dict(turn['kinds'])
            prev,refs=None,set()
            serial=turn.get('before',{}).get('serial',6)
            for call in turn['calls']:
                o=census.ops.index(call['type'])
                census.hit[name][o]+=1
                chosen=set()
                for j,slot in census.slots(o):
                    item=call['args'][slot]
                    domain=census.roles[o,j]
                    options={x for x,k in available.items() if census.classes.index(k) in domain}
                    assert item in options
                    chosen.add(item)
                    census.how[name,o,j,'unknown',None]+=1
                    if prev is not None:
                        cell=census.edges[name,prev,o,j]
                        cell['observed']+=1
                        if options&refs and options-refs:
                            cell['same' if item in refs else 'other']+=1
                if call['type'] in ('tool.draw-node','tool.draw-arrow'):
                    serial+=1
                    available['obj'+str(serial)]='draw.node' if call['type']=='tool.draw-node' else 'draw.edge'
                if call['type']=='tool.draw-delete':
                    del available[call['args']['target']]
                prev,refs=o,chosen
            census.hit[name][0]+=1
    return dict(zip(PANELS,(short,long)))

def structures(census,development):
    # Only the frozen graph inventory and the independently executed typed edit census.
    top=LEDGER/'topology36/classes.jsonl'
    edits=LEDGER/'editPairs36/patterns.jsonl'
    for p in (top,edits):
        census.a.pin(p)
    graph_ledger=[]
    graph_menu={}
    examples=Counter(graph(t['after']) for t in development['stories84'] if not t['before']['objects'])
    for row in rows(top):
        status='seen' if row['backward'] else 'missing, wanted' if row['valid'] else 'executor rejected'
        graph_ledger.append(dict(**row,short300=0,stories84=examples.pop(row['code'],0),verdict=status))
    assert not examples
    tsv('graphs.tsv',graph_ledger)
    for name,min_arrows in [('node',0),('arrow',1)]:
        part=[x for x in graph_ledger if x['valid'] and x['arrows']>=min_arrows]
        graph_menu['tool.draw-'+name]=f"{sum(x['backward']>0 for x in part)}/{len(part)}"
    by_op=Counter()
    seen=Counter()
    edit_rows=[]
    def canonical(turn):
        ranks={}
        parts=[]
        for call in turn['calls']:
            op=call['type'].removeprefix('tool.draw-')
            if op not in ('set','scale','rename','arrow'):
                return None
            a=call['args']
            refs=[a[s] for s in (('from','to') if op=='arrow' else ('target',))]
            if any(turn['kinds'].get(x)!='draw.node' for x in refs):
                return None
            parts.append([op,a.get('property',a.get('direction')),
                          [['existing','draw.node',ranks.setdefault(x,len(ranks))] for x in refs]])
        return parts
    for r in rows(edits):
        present=bool(r['counts']['exchange']+r['counts']['backward'])
        for name in {c[0] for c in r['pattern']}:
            by_op[name]+=1
            seen[name]+=int(present)
        brief=' '.join((k or name)+'('+','.join(str(v[2]) for v in refs)+')' for name,k,refs in r['pattern'])
        counts={k:sum(canonical(t)==r['pattern'] for t in data) for k,data in development.items()}
        edit_rows.append(dict(pattern=brief,relation=r['relation'],**r['counts'],**counts,
            verdict='seen' if present else 'missing, wanted'))
    assert len(edit_rows)==72
    tsv('edits.tsv',edit_rows)
    edit_menu={'tool.draw-'+name:f'{seen[name]}/{n}' for name,n in by_op.items()}
    return graph_menu,edit_menu

def breakdown(data):
    def operation(c):
        a=c['args']
        return a.get('property') or a.get('direction') or c['type']
    freq=Counter()
    for source,items in data.items():
        for r in items:
            for c in r['calls']:
                n='1' if len(r['calls'])==1 else '2' if len(r['calls'])==2 else '3+'
                method=r.get('how','unknown')
                freq[operation(c),source,n,method]+=1
    return [dict(operation=op,length=n,requestTag=tag,**{s:freq[op,s,n,tag] for s in data})
            for op in sorted({k[0] for k in freq}) for n in ('1','2','3+')
            for tag in ('name','position','property','creation','history','selection','unknown')]
