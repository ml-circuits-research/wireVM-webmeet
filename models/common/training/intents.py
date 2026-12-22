"""Learn a semantic intent, one form within it, and the form's typed roles."""
import torch
from torch import nn
from torch.nn import functional as F


class Intents(nn.Module):
    def __init__(self, table, actions, classes):
        super().__init__()
        spec=table['forms']
        groups=table['intents']
        width=actions.in_features
        self.base=actions.out_features
        assert table['version']==1 and len(groups)==len(set(groups))
        assert all(f['operation']==i for i,f in enumerate(spec[:self.base]))
        family=torch.tensor([f['intent'] for f in spec],dtype=torch.long)
        operation=torch.tensor([f['operation'] for f in spec],dtype=torch.long)
        members=torch.arange(len(groups))[:,None]==family[None]
        assert members.any(1).all() and family[0]==groups.index('STOP')
        assert members[family[0]].sum()==1 and operation[0]==0
        # Additional forms are actual decisions, e.g. resolve a source vs
        # resolve a destination. A form never schedules another operation.
        self.goal=nn.Linear(width,len(groups))
        self.extra=nn.Linear(width,len(spec)-self.base)
        self.hint=nn.Embedding(len(spec)-self.base,width)
        with torch.no_grad():
            # Inherit all single-operation logits exactly. Shared goals begin
            # at their member mean. No hand-set preference for an intent.
            for i,g in enumerate(members):
                codes=operation[g].unique()
                self.goal.weight[i].copy_(actions.weight[codes].mean(0))
                self.goal.bias[i].copy_(actions.bias[codes].mean())
            codes=operation[self.base:]
            self.extra.weight.copy_(actions.weight[codes])
            self.extra.bias.copy_(actions.bias[codes])
            self.hint.weight.zero_()
        allowed=torch.ones((len(spec),classes),dtype=torch.bool)
        for i,f in enumerate(spec):
            if 'onlyType' in f:
                allowed[i].zero_()
                allowed[i,f['onlyType']]=True
            if 'exceptType' in f:
                allowed[i,f['exceptType']]=False
        for name,value in dict(family=family,operation=operation,members=members,allowed=allowed).items():
            self.register_buffer(name,value,persistent=False)

    def condition(self,roles,form):
        # Only the first argument differs on the specialised signatures.
        shift=self.hint((form-self.base).clamp_min(0))*(form>=self.base)[:,None]
        return torch.cat(((roles[:,0]+shift)[:,None],roles[:,1:]),dim=1)

    def logits(self,state,ops,family):
        forms=torch.cat((ops,self.extra(state)),dim=1)
        return forms.masked_fill(~self.members[family],float('-inf'))

    def loss(self,state,ops,forms):
        family=self.family[forms]
        first=F.cross_entropy(self.goal(state),family,reduction='none')
        second=F.cross_entropy(self.logits(state,ops,family),forms,reduction='none')
        return first+second

    def choose(self,state,ops):
        family=self.goal(state).argmax(-1)
        form=self.logits(state,ops,family).argmax(-1)
        return self.operation[form],form
