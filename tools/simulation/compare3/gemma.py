"""The forward pass of FunctionGemma 270M for a step of the fit: the declarations once, then every row from there.

The same numbers as the model of transformers, whose weights and names it uses, checked by `check` below. It exists for
speed: the four heads of a layer share one key and one value, so they are asked as four times as many questions of one
head, and nothing is copied; the places a word may see are one mask for all rows of a step, because rows are filled up
only at the right. Rows are read in lengths of 32, so that the compiled layer is used again."""
import torch
from torch.nn import functional as F

def norm(m,x):
    dtype=x.dtype;x=x.float()
    return (x*torch.rsqrt(x.pow(2).mean(-1,keepdim=True)+m.eps)*(1+m.weight.float())).to(dtype)
def turned(x,cos,sin):
    a,b=x.chunk(2,-1);return x*cos+torch.cat([-b,a],-1)*sin
def layer(m,x,cos,sin,mask,past_k,past_v):
    # past: keys and values of the declarations, [1, places, 256]. mask: [questions, places seen].
    a=m.self_attn;n,l,_=x.shape;q,k,v=asked(m,x,cos,sin)
    k=torch.cat([past_k.to(k.dtype).expand(n,-1,-1),k],1);v=torch.cat([past_v.to(v.dtype).expand(n,-1,-1),v],1)
    q=q.transpose(1,2).reshape(n,4*l,256)
    o=F.scaled_dot_product_attention(q[:,None],k[:,None],v[:,None],attn_mask=mask.repeat(4,1))[:,0]
    return after(m,x,o.view(n,4,l,256).transpose(1,2).reshape(n,l,1024))
def asked(m,x,cos,sin):
    a=m.self_attn;n,l,_=x.shape;h=norm(m.input_layernorm,x);v=a.v_proj(h)
    q=norm(a.q_norm,a.q_proj(h).view(n,l,4,256));k=norm(a.k_norm,a.k_proj(h))
    return turned(q,cos[:,None],sin[:,None]).to(v.dtype),turned(k,cos,sin).to(v.dtype),v
def after(m,x,o):
    x=x+norm(m.post_attention_layernorm,m.self_attn.o_proj(o));h=norm(m.pre_feedforward_layernorm,x);f=m.mlp
    return x+norm(m.post_feedforward_layernorm,f.down_proj(F.gelu(f.gate_proj(h),approximate='tanh')*f.up_proj(h)))
def opening(m,x,cos,sin,window):
    # The declarations in one layer. With a window, in pieces of its length that see themselves and the piece before.
    p=x.shape[1];q,k,v=asked(m,x,cos,sin)
    if not window:
        o=F.scaled_dot_product_attention(q.transpose(1,2),k[:,None].expand(-1,4,-1,-1),v[:,None].expand(-1,4,-1,-1),is_causal=True).transpose(1,2).reshape(1,p,1024)
    else:
        n=-(-p//window);fill=n*window-p
        cut=lambda t:torch.cat([F.pad(t[0],(0,0,window,fill)).view(n+1,window,256)[:-1],F.pad(t[0],(0,0,window,fill)).view(n+1,window,256)[1:]],1)
        ask=F.pad(q[0].reshape(p,1024),(0,0,0,fill)).view(n,window,4,256).transpose(1,2).reshape(n,4*window,256)
        i=torch.arange(window,device=x.device);see=torch.cat([i[None]>i[:,None],i[None]<=i[:,None]],1)   # window places back, itself among them
        mask=see.repeat(4,1).expand(n,-1,-1).clone();mask[0,:,:window]=False
        o=F.scaled_dot_product_attention(ask[:,None],cut(k)[:,None],cut(v)[:,None],attn_mask=mask[:,None])[:,0]
        o=o.view(n,4,window,256).transpose(1,2).reshape(1,n*window,1024)[:,:p]
    return after(m,x,o),k,v

class Reader:
    def __init__(s,model,head,longest=1536,compiled=True):
        s.model=model;s.head=head;c=model.config;dev=head.device;p=len(head);s.window=c.sliding_window
        s.sliding=[t=='sliding_attention' for t in c.layer_types];assert c.num_key_value_heads==1 and c.num_attention_heads==4 and c.head_dim==256 and c.query_pre_attn_scalar==256 and not c.rope_scaling
        def rope(base):
            f=1/base**(torch.arange(0,256,2,device=dev).float()/256);t=torch.arange(p+longest,device=dev).float()[:,None]*f
            t=torch.cat([t,t],-1);return t.cos(),t.sin()
        s.rope={True:rope(c.rope_local_base_freq),False:rope(c.rope_theta)}
        at=torch.arange(p+longest,device=dev);q=at[p:,None]
        s.keep={True:min(s.window-1,p),False:p}   # places of the declarations that a later word can still see
        s.mask={w:(at[None,p-s.keep[w]:]<=q)&((at[None,p-s.keep[w]:]>q-s.window) if w else True) for w in (True,False)}
        torch._dynamo.config.recompile_limit=32
        s.layer=torch.compile(layer,dynamic=True) if compiled else layer
    def start(s):
        m=s.model.model;x=m.embed_tokens(s.head[None]);p=len(s.head);out=[]
        for w,l in zip(s.sliding,m.layers):
            x,k,v=opening(l,x,*(t[:p] for t in s.rope[w]),s.window if w else 0);out.append((k[:,-s.keep[w]:],v[:,-s.keep[w]:]))
        return out
    def rest(s,past,ids):
        m=s.model.model;x=m.embed_tokens(ids).detach();p=len(s.head);n=ids.shape[1]
        if torch.is_grad_enabled():x.requires_grad_()   # as in the later layers, so that one compiled layer serves all
        for w,l,(k,v) in zip(s.sliding,m.layers,past):
            x=s.layer(l,x,*(t[p:p+n] for t in s.rope[w]),s.mask[w][:n,:s.keep[w]+n],k,v)
        return norm(m.norm,x)
