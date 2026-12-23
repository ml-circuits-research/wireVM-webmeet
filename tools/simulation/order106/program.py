"""Decode actual causal training addresses and the editor's recorded effects."""
from functools import lru_cache
import json

import numpy as np

if __package__ and '.' in __package__:
    from ..quantity100.patch import boundaries, refs, seed
else:
    from pathlib import Path
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
    from quantity100.patch import boundaries, refs, seed


# Operand roles refer to typed declarations, never visitor words.
# A catalog-only direction cannot establish where the writer mentioned it.
roles = {
    'set':('target',('value',)), 'rename':('target',('name',)), 'scale':('target',('direction',)),
    'arrow':('from',('to',)), 'place':('target',('anchor',)), 'swap':('target',('other',)),
    'reconnect':('edge',('start',)), 'redirect':('edge',('to',)),
    'at':('target',('x','y')), 'dimensions':('target',('width','height')),
    'move':('target',('position',)), 'shift':('target',('distance',)),
    'stretch':('target',('distance',)), 'bend':('edge',('distance',)),
    'bar':('label',('amount',)),
}
subjects = {'target','from','to','anchor','other','edge','start'}
single = {'set','rename','scale'}


@lru_cache(maxsize=None)
def kind(name):
    return seed('v'+name)


@lru_cache(maxsize=None)
def field(name, slot, typ, index=0):
    return seed('r'+json.dumps([name,slot,typ,index],separators=(',',':')))


def order(a,b):
    if not a or not b:
        return 'unknown'
    if max(a)<min(b):
        return 'object'
    if max(b)<min(a):
        return 'value'
    return 'overlap'


def rank(seq, x):
    if x not in seq:
        return 'absent'
    if len(seq)==1:
        return 'only'
    return 'first' if x==seq[0] else 'last' if x==seq[-1] else 'middle'


class Program:
    def __init__(self,a,menu,vocabulary):
        self.a, self.menu = a, menu
        self.starts, self.steps = boundaries(a)
        self.c = menu['constants']
        self.catalog = [v['id'] for v in vocabulary['catalog']]
        assert self.c == len(self.catalog)
        self.codes = [(op or 'STOP').removeprefix('tool.draw-') for op in menu['ops']]
        self.pos = np.cumsum(a['sizes']) - a['sizes']
        self.types = a['atoms'][self.pos,1]
        self.packed = a['gold']

    def steps_for(self, i):
        return self.packed[self.steps[i]:self.steps[i+1]]

    def decode(self, i, source):
        turns = self.steps_for(i)
        assert turns[-1,2]==0 and (turns[:-1,2]>0).all()
        ops = [self.codes[k] for k in turns[:-1,2]]
        if source is not None:
            assert [c['type'] for c in source['calls']] == [self.menu['ops'][k] for k in turns[:-1,2]]
        edits = [(j,op) for j,op in enumerate(ops) if op in roles]
        main = [(j,op) for j,op in enumerate(ops) if op!='find']
        result = {'ops':ops}
        if len(main)!=1 or main[0][1] not in roles:
            group = 'other'
            if len(main)==1:
                group = 'unaryOrOther/'+main[0][1]
            elif edits:
                group = 'multiplePairedEdits' if len(edits)>1 else 'pairedEditWithOtherCalls'
            elif not main:
                group = 'lookupOnly' if ops else 'stopOnly'
            return {**result,'group':group}, None
        j, op = main[0]
        first = int(turns[0,1])
        c = self.c
        w = self.a['wire'][self.starts[i]:self.starts[i]+self.a['lens'][i]]
        def symbol(p):
            assert c <= p < c+len(w)
            return w[p-c]
        def atom(p,key):
            s = symbol(p)
            start = self.pos[s]
            section = self.a['atoms'][start+3:start+self.a['sizes'][s]:2]
            result = section[section[:,0]==key]
            return int(result[0,1]) if len(result)==1 else None
        def links(p):
            return [(int(x),int(y)) for x,y in refs(self.a,symbol(p))]
        def type_of(p):
            return int(self.types[symbol(p)])
        def group(start,end,name):
            return (np.flatnonzero(self.types[w[start:end]]==kind(name))+c+start).tolist()
        def arguments(k):
            y = turns[k]
            return {role:int(v) for role,v in zip(self.menu['slots'][y[2]],y[3:])}
        args = arguments(j)
        action = op
        if op=='set':
            a = args['property']
            action += '.'+(self.catalog[a].removeprefix('p.') if 0<=a<c else 'dynamic')
        if op=='scale':
            a = args['direction']
            action += '.'+(self.catalog[a].removeprefix('p.') if 0<=a<c else 'dynamic')
        result.update(operation=action, family='edit' if op in single else 'arrow' if op=='arrow' else 'otherPair',
                      step=j, goal=args)
        # Do not call a second lookup after the write a prerequisite.
        if j+1!=len(ops):
            return {**result,'group':'trailingLookup'},None
        choices = []
        for k in range(j):
            begin = int(turns[k,1])+1
            end = int(turns[k+1,1])
            assert ops[k]=='find' and type_of(c+begin)==kind('tool.draw-find')
            outcome = group(begin,end,'draw.outcome')
            if len(outcome)!=1:
                return {**result,'group':'lookupWithoutOutcome'},None
            p = outcome[0]
            obj = [x for x,r in links(p) if r==field('draw.outcome','object','ref')]
            status = atom(p,field('draw.outcome','status','atom'))
            found = status==kind('found') and len(obj)==1
            if not found:
                return {**result,'group':'lookupNotFound'},None
            guessed = atom(p,field('draw.outcome','guessed','atom')) is not None
            choices.append((obj[0],k,arguments(k)['query'],guessed))
        result['lookups'] = choices
        begin,end = int(turns[j,1])+1,int(turns[j+1,1])
        assert type_of(c+begin)==kind('tool.draw-'+op)
        outputs = group(begin,end,'draw.result')
        changed = [x for x in outputs if atom(x,field('draw.result','status','atom'))==kind('changed')]
        result['changed'] = bool(changed)
        lhs,rhs = roles[op]
        if any(k not in args for k in (lhs,*rhs)):
            raise ValueError((op,args))
        object_args = {args[k] for k in (lhs,*rhs) if k in subjects}
        if any(x[0] not in object_args for x in choices) or len({x[0] for x in choices})!=len(choices):
            return {**result,'group':'extraLookup'},None
        result['group'] = 'single'
        result['guessed'] = any(x[3] for x in choices)
        layout = group(0,first,'draw.layout')
        nodes = group(0,first,'draw.node')
        layout_seq = [p for p,_ in links(layout[0])] if len(layout)==1 else []
        if lhs in subjects:
            result['target'] = {
                'nodes':len(nodes), 'storage':rank(nodes,args[lhs]), 'layout':rank(layout_seq,args[lhs]),
                'layoutIndex':layout_seq.index(args[lhs]) if args[lhs] in layout_seq else None}
        live = group(0,first,'profile.live-source')
        if not live:
            result['issues'] = ['missingLiveSources']
            return result,None
        syntax = []
        for p in live:
            edge = links(p)
            assert len(edge)==1 and edge[0][1]==field('profile.live-source','syntax','ref')
            syntax.append(edge[0][0])
        owner_indices = {p:k for k,p in enumerate(syntax)}
        assert len(owner_indices)==len(syntax)
        problems = []
        def pointer(key):
            p = args[key]
            source_call = j
            source_key = key
            if key in subjects:
                available = [x for x in choices if x[0]==p]
                if len(available)!=1:
                    problems.append('noSubjectLookup')
                    return None
                if source is not None:
                    obj_id = source['calls'][j]['args'][key]
                    assert atom(p,field('draw.'+next(n for n in ('node','edge','group')
                                if type_of(p)==kind('draw.'+n)),'id','str')) == kind(obj_id)
                _, source_call, p, _ = available[0]
                source_key = 'query'
            if p<c:
                problems.append('catalogValue')
                return None
            if p>=c+first or type_of(p)!=kind('vm.value'):
                problems.append('nonCurrentOperand')
                return None
            source_links = links(p)
            assert len(source_links)==1 and source_links[0][1]==field('vm.value','source','ref')
            via = source_links[0][0]
            origins = [via] if via in owner_indices else [x for x,_ in links(via) if x in owner_indices]
            if not origins:
                problems.append('noCurrentEvidence')
                return None
            item = dict(address=p, atom=atom(p,field('vm.value','text','str')),
                        owners=sorted({owner_indices[x] for x in origins}))
            assert item['atom'] is not None
            if source is not None:
                item['id'] = source['calls'][source_call]['args'][source_key]
            return item
        ptrs = [[pointer(lhs)],[pointer(k) for k in rhs]]
        groups = [[x for x in group if x] for group in ptrs]
        if source is None or not source.get('sourceOrder'):
            problems.append('noSourceOrder')
        result['issues'] = problems
        result['addresses'] = addresses = [[x['address'] for x in part] for part in groups]
        result['owners'] = owners = [[p for x in part for p in x['owners']] for part in groups]
        complete = all(len(a)==len(b) for a,b in zip(groups,ptrs,strict=True))
        result['pointerOrder'] = order(*addresses) if complete else 'unknown'
        result['wireOrder'] = order(*owners) if complete else 'unknown'
        if source is None or not source.get('sourceOrder') or not any(groups):
            return result,None
        return result, dict(syntax=source['syntax'],sourceOrder=source['sourceOrder'],
                            pointers=groups,liveTypes=[type_of(p) for p in syntax])
