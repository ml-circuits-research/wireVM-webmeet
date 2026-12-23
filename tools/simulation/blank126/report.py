"""Summarise immutable typed and lexical supervision, never infer visitor intent."""
from argparse import ArgumentParser
from collections import Counter, defaultdict, namedtuple
import gzip

from typed import catalogue, digest, encode, folder, here, pins, read, save, versions
from wording import baseWords, inflections, data
from board import corrected

find, node, arrow = ('tool.draw-'+s for s in ('find','node','arrow'))
ask = 'tool.profile-ask'
intact = {'whole','ordinary'}
physical = namedtuple('Observation','cohort board history unit wording ordered target first active first4 '
                      'nodes edges directNodes directArrows third thirdDirect beforeLookup masked '
                      'firstMasked opMasked zeroWeight weight activeNodes activeEdges sequenceChange')
empty = ('pristine','emptyWithState','emptyUnverifiedRevision')


def cohort(key,entry):
    # Pack identifiers only. The full scheduled source key remains in the matrix.
    source=entry['original'] if key.startswith('long102/') else key
    for name in ('paths100','relation107','rectangle108','contrasts96','interleave88','twins88',
                 'connections86','renames86','composition60','lookup41','pairs39','drawPlans38',
                 'name39','rename39','drawFill39','drawSchema39','stories35','factsPlans38',
                 'live50','conversationPlans38','interrupted39','exchanges-v1'):
        if name in source:
            return name
    if source.startswith('mass38/order74-'):
        return 'contrasts74-'+entry['zone']
    if source.startswith('openings86/'):
        return 'openings86'
    return source


def third(steps,lookup):
    if len(steps)<3:
        return 'notReached'
    if lookup is None:
        return 'noLookup'
    if steps[2]==lookup:
        return 'insideLookup'
    return 'beforeLookup' if steps[2]<lookup else 'afterLookup'


def fact(x,board,origin):
    ops=x['ops']
    assert ops and ops[-1]=='STOP' and ops.count('STOP')==1
    masked=set(x['masked'])
    live=[op for i,op in enumerate(ops) if i not in masked and x['weight']>0]
    lookup=ops.index(find) if find in ops else None
    creations=[j for j,v in enumerate(ops) if v==node]
    n,e=len(x['node']),len(x['edge'])
    draw=any(op.startswith('tool.draw-') for op in ops)
    target='graph' if e else 'nodesOnly' if n else 'otherDrawing' if draw else 'nonDrawing'
    assert target not in ('graph','nodesOnly') or draw
    prior=x['history']
    if prior=='opening' and x.get('initialQuestion'):
        prior='assistantOnly'
    before='none' if lookup is None else str(sum(t<lookup for t in x['node']))
    changes=any(op in ('tool.draw-undo','tool.draw-redo','tool.draw-reset','tool.draw-clear',
                       'tool.draw-delete','tool.draw-remove') for op in ops)
    return physical(origin,board,prior,x['unit'],x['wording'],x['ordered'],target,ops[0],
                    live[0] if live else 'noLoss',' '.join(ops[:4]),n,e,len(creations),ops.count(arrow),
                    third(x['node'],lookup),third(creations,lookup),before,len(masked),int(0 in masked),
                    int(any(i in masked for i in x['node']+x['edge'])),int(x['weight']==0),x['weight'],
                    sum(t not in masked and x['weight']>0 for t in x['node']),
                    sum(t not in masked and x['weight']>0 for t in x['edge']),int(changes))


class Cell:
    def __init__(self):
        self.n=0
        self.text=set()
        self.situations=set()

    def merge(self,other):
        self.n+=other.n
        self.text.update(other.text)
        self.situations.update(other.situations)


class Stats:
    def __init__(self):
        self.total=Counter()
        self.tallies=defaultdict(Counter)
        self.text=defaultdict(set)
        self.situations=set()
        self.firstByText=defaultdict(set)

    def add(self,f,c,detail=False):
        n=c.n
        self.total['rows']+=n
        self.total['rowMass']+=f.weight*n
        self.total['nodes']+=f.nodes*n
        self.total['edges']+=f.edges*n
        self.total['activeNodes']+=f.activeNodes*n
        self.total['activeEdges']+=f.activeEdges*n
        self.total['withoutEdge']+=int(f.edges==0)*n
        self.total['withoutDrawingLabel']+=int(f.target=='nonDrawing')*n
        self.total['drawNodeCalls']+=f.directNodes*n
        self.total['drawArrowCalls']+=f.directArrows*n
        self.total['threeOrMore']+=int(f.nodes>=3)*n
        self.total['threeNodeCalls']+=int(f.directNodes>=3)*n
        self.total['firstMasked']+=f.firstMasked*n
        self.total['zeroWeight']+=f.zeroWeight*n
        self.total['maskedLabels']+=f.masked*n
        self.total['maskedCreation']+=f.opMasked*n
        self.total['possibleRemovalOrUndo']+=f.sequenceChange*n
        self.total['twoNodesThenTwoFinds']+=int(f.first4==' '.join([node,node,find,find]))*n
        self.total['firstAsk']+=int(f.first==ask)*n
        self.total['firstAskWithEdge']+=int(f.first==ask and f.edges>0)*n
        self.total['noSOPOrder']+=int(f.ordered=='unknown')*n
        self.total['differentStratum']+=int(f.ordered not in ('unknown',f.wording))*n
        for field in ('first','active','target','unit','wording','history','board','third','beforeLookup'):
            self.tallies[field][str(getattr(f,field))]+=n
        if detail:
            for field in ('first4','cohort','nodes','edges','directNodes','directArrows','thirdDirect','ordered'):
                self.tallies[field][str(getattr(f,field))]+=n
            self.tallies['nodesAndEdges'][f'{f.nodes}:{f.edges}']+=n
        self.text['all'].update(c.text)
        self.text[f.unit].update(c.text)
        if f.unit in intact:
            self.text['intact'].update(c.text)
        self.situations.update(c.situations)
        self.firstByText[f.first].update(c.text)

    def report(self):
        hist=Counter()
        for values in self.firstByText.values():
            hist.update(values)
        return {**self.total,**{k+'Counts':dict(sorted(v.items())) for k,v in self.tallies.items()},
                'uniqueTexts':{k:len(self.text[k]) for k in ('all','intact','whole','ordinary','pieces')},
                'uniqueTextsWithMultipleFirstLabels':sum(v>1 for v in hist.values()),
                'uniqueFirstLabels':{k:len(v) for k,v in sorted(self.firstByText.items())},
                'uniqueSituationsWhereRecorded':len(self.situations)}


def groupnames(f):
    yield 'all'
    if f.target=='nonDrawing':
        yield 'nonDrawing'
    else:
        yield 'drawing'
    if f.nodes>=3:
        yield 'threePlusNodes'
    if f.edges:
        yield 'graph'
        if f.nodes>=3:
            yield 'graphThreePlus'
        if f.unit in intact:
            yield 'intactGraph'
            if f.nodes>=3:
                yield 'intactGraphThreePlus'
        elif f.unit=='pieces':
            yield 'pieceGraph'
    if f.first==ask:
        yield 'firstAsk'


def wording(f):
    yield 'all'
    yield f.wording
    if f.wording in ('neither','inflectedOnly'):
        yield 'withoutExact'
    if f.ordered=='neither':
        yield 'sopNeither'
    if f.ordered in ('neither','inflectedOnly'):
        yield 'sopWithoutExact'


def scopes(f):
    yield 'scheduled'
    if f.board in empty:
        yield 'empty'
        if f.history=='opening':
            yield 'opening'
            if f.board=='pristine':
                yield 'pristineOpening'
        elif f.history=='assistantOnly':
            yield 'afterAssistant'
        elif f.history=='priorVisitor':
            yield 'later'
        else:
            yield 'unknownHistory'
    elif f.board=='unknown':
        yield 'unknownBoard'


def summary(stage,spec,cells):
    counts=defaultdict(Stats)
    cohortRows=defaultdict(Stats)
    for f,v in cells.items():
        for scope in scopes(f):
            for cue in wording(f):
                for group in groupnames(f):
                    if scope not in ('scheduled','empty','opening','pristineOpening') and group not in ('all','graph','graphThreePlus'):
                        continue
                    detail=group in ('graph','intactGraph','graphThreePlus','threePlusNodes','intactGraphThreePlus')
                    counts[(scope,cue,group)].add(f,v,detail)
                if scope in ('opening','empty') and cue in ('neither','all','withoutExact'):
                    cohortRows[(scope,cue,f.cohort,'all')].add(f,v)
                    if f.edges:
                        cohortRows[(scope,cue,f.cohort,'graph')].add(f,v,True)
    assert counts[('scheduled','all','all')].total['rows']==spec['rows']
    for scope in ('scheduled','empty','opening','pristineOpening'):
        for cue in ('all','exact','inflectedOnly','withoutExact','neither','unknown','sopNeither','sopWithoutExact'):
            for group in ('all','drawing','nonDrawing','graph','intactGraph','pieceGraph','threePlusNodes','graphThreePlus','intactGraphThreePlus','firstAsk'):
                counts[(scope,cue,group)].total['rows']+=0
    result=dict(stage=stage,rows=spec['rows'],schedule=pins[stage],
                cells={'/'.join(k):s.report() for k,s in sorted(counts.items())},
                cohorts={'/'.join(k):s.report() for k,s in sorted(cohortRows.items())})
    for scope in ('empty','opening','pristineOpening'):
        for cue in ('all','withoutExact','neither'):
            base=scope+'/'+cue+'/'
            x=result['cells'][base+'graph']
            print(stage,scope,cue,'of',result['cells'][base+'all']['rows'],
                  'graph',x['rows'],'intact',x['uniqueTexts']['intact'],'pieces',x['uniqueTexts']['pieces'],
                  'first',x.get('firstCounts',{}),'third',x.get('thirdCounts',{}),flush=True)
    return result


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('n',type=int)
    a=ap.parse_args()
    specs,union,_=catalogue()
    directory=folder(a.tag)
    receipts=[directory/stage/f'{i}.json' for i in range(a.n) for stage in ('typed','words')]
    boards=corrected(a.tag,a.n)
    receipt=read(directory/'board/receipt.json')
    report=directory/'report'
    files=[here/s for s in ('board.py','wording.py','report.py')]
    meta=dict(pins=pins,code=versions(files),inputs={str(p.relative_to(directory)):digest(p)
        for p in [*receipts,directory/'board/receipt.json']},strata=dict(exact=baseWords,inflections=inflections),
        dimensions=physical._fields,stages={})
    inventory,ids,stories={}, {}, {}
    matrix=bytearray()
    emitted=Counter()
    for key,proof,rows in data(a.tag,a.n):
        assert proof['data']==receipt['packs'][key]['typed']
        origin=cohort(key,union[key])
        values=inventory[key]=defaultdict(Cell)
        for x,b in zip(rows,boards[key],strict=True):
            observation=fact(x,b,origin)
            cell=values[observation]
            cell.n+=1
            if 'text' in x:
                cell.text.add(ids.setdefault(x['text'],len(ids)))
            if 'situation' in x:
                cell.situations.add(stories.setdefault((origin,x['situation']),len(stories)))
            for t in ('node','edge'):
                for step in x[t]:
                    emitted[(t,x['ops'][step])]+=1
        for k,c in sorted(values.items()):
            matrix.extend(encode([key,*k,c.n,len(c.text),len(c.situations)])+b'\n')
    meta['matrix']=save(report/'matrix.jsonl.gz',gzip.compress(bytes(matrix),mtime=0))
    meta['physicalUnionEmissionSources']=[[*k,v] for k,v in sorted(emitted.items())]
    for stage,spec in specs.items():
        groups=defaultdict(Cell)
        for k in spec['sources']:
            for factKey,value in inventory[k].items():
                groups[factKey].merge(value)
        info=summary(stage,spec,groups)
        meta['stages'][stage]=save(report/f'{stage}.json',encode(info)+b'\n')
    assert meta['code']==versions(files)
    print(save(report/'receipt.json',encode(meta)+b'\n'))


if __name__=='__main__':
    main()
