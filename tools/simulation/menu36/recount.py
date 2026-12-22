"""R34.1 whole-menu audit. Keep training tables and the two public goal inventories separate."""
from collections import Counter,defaultdict
import csv,gzip,io,sys
from pathlib import Path
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'shape35'))
from audit import Audit,ROOT,RUN,LEDGER,BACK,read,rows,typed,js,sha
from tranches import exchange,verify

OUT=LEDGER/'menu36'
STAGES=('exchange','order32','balancedExtra','stories35')
PANELS=('short300','stories84')
OBJECTS={'draw.node','draw.edge','draw.group','draw.object'}
def save(name,content):
    p=OUT/name
    if type(content)==str:
        content=content.encode()
    if name.endswith('.gz'):
        content=gzip.compress(content,mtime=0)
    if '--write' in sys.argv and not p.exists():
        OUT.mkdir(exist_ok=True,parents=True)
        with p.open('xb') as f:
            f.write(content)
    else:
        assert p.read_bytes()==content,p
    print(name,len(content),sha(content)[:12])

def tsv(name,items):
    out=io.StringIO()
    text=csv.writer(out,delimiter='\t',lineterminator='\n')
    for i,t in enumerate(items):
        if not i:
            text.writerow(t)
        text.writerow(t.values())
    save(name,out.getvalue())

def sources(a):
    old,_=exchange(a)
    result=[('exchange',RUN/'exchanges-v1/input4',old,0)]
    for study in ('order32','balanced34','stories35'):
        condition='input4' if study=='stories35' else 'input1'
        folder=RUN/study
        data,lengths,meta=verify(a,study,study+'/scene',folder/'scene.jsonl',condition)
        if study=='balanced34':
            assert data[:1804]==result[-1][2]
            ledger=BACK/'subscription/balanced/verification.jsonl'
            a.pin(ledger)
            checked={r['id']:r for r in rows(ledger) if r['accepted']}
            assert len(checked)==len(data)-1804==1505
            for r in data[1804:]:
                info=checked[r['id']]
                assert info['manner']==r['how'] and info['matched'] and info['reachable']
                assert not info['overlap'] and len(r['calls'])==1
        result.append(('balancedExtra' if study=='balanced34' else study,folder/'scene'/condition,
                       data,1804 if study=='balanced34' else 0))
    assert [name for name,*_ in result]==list(STAGES)
    return result

def multiplicity(objects,obj):
    return {k:sum(o[k]==obj[k] for o in objects) for k in ('label','x','colour','shape','size')}

def method(stage,row,slot,kind,prior,call):
    # Older tags are request-level intentions. Only an existing, single, primary
    # target gets the label. Do not copy it to another call or to an arrow end.
    if stage not in ('order32','balancedExtra') or len(row['calls'])!=1 or slot not in ('target','from'):
        return 'unknown',None
    assert kind=='draw.node' and prior
    how=row['how']
    if how not in ('name','position','property'):
        return 'unknown',None
    items=[o for o in row['scene']['objects'] if o['kind']=='node']
    node=next(o for o in items if o['id']==call['args'][slot])
    count=multiplicity(items,node)
    if how=='position':
        assert len({o['y'] for o in items})==1
    if how=='property':
        # The independent balanced classifier records current colour. Original
        # property requests specify no field. Keep their distinct provenance.
        assert count['colour']==1 and count['shape']>1 and count['size']>1
    field={'name':'label','position':'x','property':'colour'}[how]
    return how,count[field]

class Census:
    def __init__(self,a):
        classes=LEDGER/'coverage/classes.json'
        a.pin(classes)
        live=LEDGER/'product38/menu.json'
        a.pin(live)
        self.registry=read(live)['operations']
        self.a=a
        bank=read(classes)
        self.classes=bank['classes']
        self.menu=read(RUN/'exchanges-v1/input4.json')['menu']
        assert bank['dataset']==self.menu['dataset']
        self.ops=['STOP']+self.menu['ops'][1:]
        assert self.ops==[r['op'] for r in self.registry]
        for r,slots in zip(self.registry,self.menu['slots']):
            assert slots==[slot['key'] for slot in r['slots']]
        self.domains=[[frozenset(i for i,ok in enumerate(slot) if ok) for slot in row[:len(names)]]
                      for row,names in zip(self.menu['domain'],self.menu['slots'])]
        self.roles={}
        for i,slots in enumerate(self.domains):
            for j,domain in enumerate(slots):
                if {self.classes[t] for t in domain}&OBJECTS:
                    self.roles[i,j]=domain
        self.public=[self.classes.index(c['type']) if c['type'] in self.classes else 0
                     for c in bank['catalog']]
        self.hit=defaultdict(Counter)
        self.possible=defaultdict(Counter)
        self.how=Counter()
        self.edges=defaultdict(Counter)
        self.exposure=defaultdict(Counter)
        self.references=[]
        self.mask=Counter()
        self.cohorts={}
        self.typed_cache={}

    def scan(self,name,base,data,skip):
        meta=read(base.with_suffix('.json'))
        menu=meta['menu']
        assert all(menu[k]==self.menu[k] for k in ('ops','slots','domain','constants'))
        path=base.with_suffix('.npz')
        self.a.pin(path)
        with np.load(path,allow_pickle=False) as z:
            lens,gold,kinds,world=(z[k] for k in ('lens','gold','types','memory'))
            pool=kinds[z['wire']].tolist()
            mask=z['mask'] if 'mask' in z else np.ones(len(gold))
            if 'weights' in z:
                assert np.all(z['weights']>0)
        n=len(self.public)
        assert kinds[1:n+1].tolist()==self.public
        starts=np.cumsum(lens)-lens
        lengths=np.bincount(gold[:,0])
        offsets=np.cumsum(lengths)-lengths
        assert len(data)==len(starts)
        self.cohorts[name]=dict(rows=len(data)-skip,decisionsWithStop=int(sum(lengths[skip:])),
                packed=str(base.relative_to(ROOT)),tag=meta['trace'],excludedFirstRows=skip)
        for idx in range(skip,len(data)):
            row=data[idx]
            calls=typed(row)
            labels=gold[offsets[idx]:offsets[idx]+lengths[idx]].tolist()
            roleids=self.public+pool[starts[idx]:starts[idx]+lens[idx]]
            nodes=defaultdict(set)
            cursor=0
            previous=None
            all_prev=set()
            for pos,(i,step,op,*args) in enumerate(labels):
                assert i==idx
                if not mask[offsets[idx]+pos]:
                    self.mask[self.ops[op]]+=1
                    continue
                # Pointer availability is measured on the strict decision prefix.
                # No later call or observation supplies an earlier reference.
                assert cursor<=n+step<=len(roleids)
                while cursor<n+step:
                    nodes[roleids[cursor]].add(cursor)
                    cursor+=1
                classes=frozenset(nodes)
                if classes not in self.typed_cache:
                    self.typed_cache[classes]=[i for i,slots in enumerate(self.domains)
                        if all(classes&domain for domain in slots)]
                available=self.typed_cache[classes]
                assert op in available
                self.possible[name].update(available)
                self.hit[name][op]+=1
                permit={}
                selected=set()
                if previous is not None and all_prev:
                    # Opportunity and actual selection are separate counts. The
                    # next operation may be legal by type yet never selected.
                    for (oi,s),domain in self.roles.items():
                        if oi not in available:
                            continue
                        if domain not in permit:
                            eligible=set().union(*(nodes.get(cl,()) for cl in domain))
                            prior=all_prev & eligible
                            permit[domain]=(prior,eligible-prior)
                        prior,other=permit[domain]
                        if prior and other:
                            self.exposure[name,previous,oi,s]['bothAvailable']+=1
                for j,domain in enumerate(self.domains[op]):
                    address=args[j]
                    assert 0<=address<n+step and roleids[address] in domain
                    if (op,j) not in self.roles:
                        continue
                    selected.add(address)
                    role=menu['slots'][op][j]
                    cl=self.classes[roleids[address]]
                    assert cl in OBJECTS
                    call=calls[pos]
                    assert call['type']==self.ops[op]
                    old=address<n+world[idx]
                    tag,matches=method(name,row,role,cl,old,call)
                    self.how[name,op,j,tag,matches]+=1
                    if previous is not None:
                        counter=self.edges[name,previous,op,j]
                        counter['observed']+=1
                        if domain in permit and all(permit[domain]):
                            prior,other=permit[domain]
                            assert address in prior|other
                            counter['same' if address in prior else 'other']+=1
                        elif all_prev:
                            counter['noChoice']+=1
                        else:
                            counter['noPreviousHandle']+=1
                    if name not in ('order32','balancedExtra'):
                        continue
                    objects=[o for o in row['scene']['objects'] if o['kind']=='node']
                    obj=next(o for o in objects if o['id']==call['args'][role])
                    self.references.append(dict(source=name,id=row['id'],length=len(calls),
                        index=pos+1,op=self.ops[op],slot=role,requestTag=row['how'],assigned=tag,
                        matches=matches,counts=multiplicity(objects,obj)))
                all_prev=selected
                previous=op
            assert labels[-1][2]==0

    def slots(self,i):
        return [(j,self.menu['slots'][i][j]) for o,j in self.roles if o==i]

    def ref_table(self):
        for i,op in enumerate(self.ops):
            for j,role in self.slots(i):
                for tag in ('name','position','property','history','selection','other','unknown'):
                    for match in ('0','1','2+','unknown'):
                        if (tag=='unknown')!=(match=='unknown'):
                            continue
                        r={s:0 for s in STAGES+PANELS}
                        for (src,o,jj,how,k),v in self.how.items():
                            if (o,jj,how)!=(i,j,tag):
                                continue
                            level='unknown' if k is None else '2+' if k>=2 else str(k)
                            if level==match:
                                r[src]+=v
                        represented=sum(r[s] for s in STAGES)
                        verdict='recorded' if represented else 'missing evidence'
                        if tag=='unknown' and represented:
                            verdict='unannotated'
                        elif match=='0':
                            verdict='no resolved target for zero matches'
                        elif not sum(self.possible[s][i] for s in STAGES):
                            verdict='no typed prefix'
                        elif not represented and match=='2+':
                            verdict='missing evidence of disambiguation'
                        yield dict(operation=op,slot=role,method=tag,matches=match,**r,total=represented,verdict=verdict)

    def adjacent(self):
        for prev,p in enumerate(self.ops[1:],1):
            for (o,j),domain in self.roles.items():
                rows=[self.edges[s,prev,o,j] for s in STAGES]
                agg=sum(rows,Counter())
                both=sum(self.exposure[s,prev,o,j]['bothAvailable'] for s in STAGES)
                assert agg['same']+agg['other']<=both
                if agg['same'] and agg['other']:
                    verdict='both observed'
                elif agg['same'] or agg['other']:
                    verdict='missing same' if not agg['same'] else 'missing other'
                elif both:
                    verdict='both missing'
                elif not self.slots(prev):
                    verdict='previous call has no object input'
                elif not any(d & domain for (oi,_),d in self.roles.items() if oi==prev):
                    verdict='disjoint object types'
                elif not any(self.hit[s][prev] for s in STAGES):
                    verdict='previous operation absent'
                else:
                    verdict='no two-way choice at these prefixes'
                stages={s:f"{c['same']}/{c['other']}" for s,c in zip(STAGES,rows)}
                panel={s:str(self.edges[s,prev,o,j]['same'])+'/'+str(self.edges[s,prev,o,j]['other']) for s in PANELS}
                yield dict(previous=p,next=self.ops[o],slot=self.menu['slots'][o][j],
                           opportunities=both,selected=agg['observed'],same=agg['same'],other=agg['other'],
                           forcedOrDisjoint=agg['noChoice'],noPreviousHandle=agg['noPreviousHandle'],
                           **stages,**panel,verdict=verdict)

    def report(self,graphs,edits):
        refs=list(self.ref_table())
        adj=list(self.adjacent())
        tsv('methods.tsv',refs)
        tsv('adjacent.tsv',adj)
        save('reference-slots.jsonl.gz',b''.join(js(r)+b'\n' for r in self.references))
        totals=[]
        for i,op in enumerate(self.ops):
            calls={s:self.hit[s][i] for s in STAGES}
            opportunities=sum(self.possible[s][i] for s in STAGES)
            total=sum(calls.values())
            meaning='seen' if total else 'missing, wanted' if opportunities else 'no typed prefix'
            if self.registry[i].get('error'):
                assert total==0
                meaning='registry disabled, owner decision'
            roles=self.slots(i)
            idx=[r for r in refs if r['operation']==op]
            edges=[r for r in adj if r['next']==op]
            labels={t:sum(r['total'] for r in idx if r['method']==t) for t in ('name','position','property','unknown')}
            assert sum(labels.values())==len(roles)*total
            reused={k:sum(r[k] for r in edges) for k in ('same','other')}
            graph=graphs.get(op,'n/a')
            edit=edits.get(op,'n/a')
            totals.append(dict(operation=op,module=self.registry[i]['owner'] or 'disabled',
                typedPrefixes=opportunities,**calls,observed=total,
                **{s:self.hit[s][i] for s in PANELS},
                verdict=meaning,objectRoles=','.join(role for _,role in roles) or 'n/a',
                **{k:v if roles else 'n/a' for k,v in {**labels,**reused}.items()},
                graph=graph,edit=edit))
        tsv('menu.tsv',totals)
        return totals
