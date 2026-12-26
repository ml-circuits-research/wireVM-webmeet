"""Models over the same live wire memory. All operators and argument domains come from editor contracts."""
import torch
from torch import nn
WIDTH=192
FEATURES=80

class EditorPolicy(nn.Module):
    def __init__(self,catalog,roles):
        super().__init__()
        self.passes=2
        self.messages=nn.Embedding(2*(len(roles)+1),WIDTH)
        nn.init.normal_(self.messages.weight,std=WIDTH**-.5)
        nn.init.zeros_(self.messages.weight[:2])
        # A wire is its VSA vector alone. The policies up to v38 added a table of 16,384 rows beside it, looked up by a
        # hash of field and value; `table` keeps it for them. See docs, "How a message reaches the policy".
        if catalog.get('table',True):
            self.words=nn.Embedding(catalog['bins'],FEATURES,padding_idx=0)
        self.bundle=nn.Linear(catalog['dim'],WIDTH,bias=False)
        if catalog.get('table',True):
            self.lexical=nn.Linear(FEATURES,WIDTH)
        self.start=nn.LayerNorm(WIDTH)
        self.keys=nn.Linear(WIDTH,WIDTH)
        self.configure(catalog)
        slots=catalog['slots']
        self.constants=catalog['constants']
        self.arity=max(map(len,slots))
        self.op=nn.Linear(WIDTH,len(slots))
        self.role=nn.Embedding(len(slots)*self.arity,WIDTH)
        self.query=nn.Sequential(nn.Linear(WIDTH*2,WIDTH*2),nn.GELU(),nn.Linear(WIDTH*2,WIDTH))
        self.register_buffer('domain',torch.tensor(catalog['domain'],dtype=torch.bool),persistent=False)
        current=catalog.get('currentSlots')
        mask=torch.tensor(current,dtype=torch.bool) if current is not None else None
        if mask is not None and mask.shape!=self.domain.shape[:2]:
            raise ValueError('Inconsistent current argument mask')
        self.register_buffer('current_slots',mask,persistent=False)

    def embed(self,vectors,terms,count):
        # Each learned component is a hashed role-value feature. The fixed contribution
        # is the exact 1024-channel bundle of bound bipolar role and value vectors.
        n=count.float().rsqrt().unsqueeze(-1)
        wires=self.bundle(vectors.float()*n)
        if hasattr(self,'words'):
            wires=wires+self.lexical(self.words(terms).sum(-2)*n)
        return self.start(wires)

    def enable_intents(self,table):
        from .intents import Intents
        self.intent=Intents(table,self.op,self.domain.shape[2])

    def enable_input_projection(self,bins,path):
        if path!='values' and path!='pointer':
            raise ValueError('Unknown input projection')
        self.input_projection=path
        self.current=nn.Embedding(bins,WIDTH,padding_idx=0,device=self.keys.weight.device)
        nn.init.zeros_(self.current.weight)

    def enable_argument_context(self, *, prefix=False):
        # Optional joint policy. Every operation uses the same projection.
        # A zero start reproduces the independent pointer decoder exactly.
        self.previous=nn.Linear(WIDTH,WIDTH,bias=False,device=self.keys.weight.device)
        nn.init.zeros_(self.previous.weight)
        if prefix:
            # One shared matrix per distance. No operation-specific rules.
            self.earlier=nn.ModuleList(nn.Linear(WIDTH,WIDTH,bias=False,device=self.keys.weight.device)
                                       for _ in range(self.arity-2))
            for layer in self.earlier:
                nn.init.zeros_(layer.weight)

    def conditioned_roles(self,roles,keys,previous):
        # Earlier validated arguments supply keys at training time. Neither
        # the current argument nor a later argument can affect its own score.
        if previous is None or previous.shape!=(len(roles),self.arity-1):
            raise ValueError('Expected shifted argument pointers')
        rows=torch.arange(len(roles),device=keys.device)
        values=keys[rows[:,None],previous.clamp_min(0)]
        if getattr(self,'constant_argument',False):
            values=torch.ones_like(values)
        values=values*(previous>=0).unsqueeze(-1)
        conditioned=roles[:,1:]+self.previous(values)
        for offset,layer in enumerate(getattr(self,'earlier',()),1):
            prefix=layer(values[:,:-offset])
            conditioned=torch.cat((conditioned[:,:offset],conditioned[:,offset:]+prefix),dim=1)
        return torch.cat((roles[:,:1],conditioned),dim=1)

    def forward(self,table,inputs,types,batch,steps,actions=None,previous=None,training_features=False,current_values=None,forms=None):
        if hasattr(self,'outcomes'):
            ids,graph,outcome_links=inputs
        else:
            ids,graph=inputs
        constants=table[1:self.constants+1].expand(len(batch),-1,-1)
        # Marks on keys: the calls and results of a request send no message back to the wires before them, so that
        # what was computed for those wires stays as it is when a call is added, and a step computes its new
        # positions only. What a call points at is marked on its key instead (25 December: every step walked the
        # whole sequence again, three times the positions of a long message).
        late=graph[3].bool() if getattr(self,'marks',False) and len(graph)>3 else None
        x=propagate(torch.cat((constants,table[ids[batch]]),dim=1),graph,self.messages,self.passes,late)
        rep=x[:,self.constants:]
        if hasattr(self,'address_codes'):
            # Only the arguments can address the world. Causal reads start at
            # the first input, irrespective of the size of the output table.
            skip=self.address_counts[:,None]
            col=torch.arange(rep.shape[1],device=rep.device)
            row=torch.arange(len(rep),device=rep.device)[:,None]
            content=rep[row,(col+skip).clamp_max(rep.shape[1]-1)]
            features,states=self.represent(content)
            wires=torch.where((col<skip)[:,:,None],self.address_codes[col],states[row,(col-skip).clamp_min(0)])
            steps_in_sequence=steps-skip[:,0]
        else:
            features,wires=self.represent(rep)
            steps_in_sequence=steps
        rows=torch.arange(len(steps),device=rep.device)
        state=features[rows,steps_in_sequence]
        if hasattr(self,'current'):
            pooled=self.current(current_values).sum(1)[batch]
            if self.input_projection=='values':
                state=state+pooled
        ops=self.op(state)
        if hasattr(self,'intent') and actions is None:
            chosen,forms=self.intent.choose(state,ops)
        else:
            chosen=ops.argmax(-1) if actions is None else actions
        roles=self.role(self.arity*chosen[:,None]+torch.arange(self.arity,device=rep.device))
        if forms is not None:
            roles=self.intent.condition(roles,forms)
        cells=torch.cat([x[:,:self.constants],wires],dim=1)
        if late is not None:
            # The mark of a wire: every call or result that points at it, as it stands after the passes, through
            # the inverse map of the role.
            flat=x.flatten(0,1)
            mark=torch.zeros_like(flat)
            mark.index_add_(0,graph[1][late],flat[graph[0][late]]*self.messages(2*graph[2][late]+1))
            cells=cells+mark.view_as(x)
        keys=self.keys(cells)
        if hasattr(self,'previous'):
            roles=self.conditioned_roles(roles,keys,previous)
        q=self.query(torch.cat([state[:,None,:].expand_as(roles),roles],dim=-1))
        if hasattr(self,'outcomes'):
            outcome_scores=self.outcomes(q,previous,outcome_links)
        if getattr(self,'input_projection',None)=='pointer':
            q=q+pooled[:,None]
        scores=torch.bmm(q,keys.transpose(1,2))/WIDTH**.5
        if hasattr(self,'outcomes'):
            scores=scores+outcome_scores
        available=torch.arange(scores.shape[2],device=rep.device)[None,:]<(self.constants+steps[:,None])
        allowed=self.domain[chosen].gather(2,types[batch,None,:].expand(-1,self.arity,-1).long())
        if self.current_slots is not None:
            allowed[:,:,:self.constants]&=~self.current_slots[chosen,:,None]
        if forms is not None:
            allowed[:,0]&=self.intent.allowed[forms].gather(1,types[batch].long())
        output=ops,scores.masked_fill(~(allowed&available[:,None,:]),-1e4)
        if training_features:
            return (*output,state,keys,available)
        return output


def propagate(original, graph, messages, passes, late=None):
    if passes not in (1,2):raise ValueError('Expected one or two graph passes')
    src,dest,role=graph[:3]
    # late: the links whose source sends nothing back.
    back=slice(None) if late is None else ~late
    base=original.flatten(0,1)
    state=base
    forward,inverse=messages(2*role),messages(2*role+1)
    for _ in range(passes):
        delta=torch.zeros_like(base)
        delta.index_add_(0,src,state[dest]*forward)
        delta.index_add_(0,dest[back],state[src[back]]*inverse[back])
        # Preserve a single copy of the direct neighbours at depth two.
        # The same parameters are used in both synchronous passes.
        state=base+delta
    return state.view_as(original)
