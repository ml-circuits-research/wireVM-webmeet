# functiongemma.py OUT        fine-tuning of FunctionGemma 270M on the rows of convert.mjs
#
# DATA=a.jsonl.gz:b.jsonl.gz  rows for training      TEST=c.jsonl.gz   written requests kept out (KEPT=1 of convert.mjs)
# TOOLS=tools.json            the declarations (declarations.mjs)
# METHOD=full|lora            all weights but the embedding, as in the fits of 16 to 18 December; or rank-16 additions
# START=weights             continues from the weights of another fit of the same method
# PASSES, BATCH, RATE         SECONDS_ONLY=n takes ordinary steps for n seconds and says how long a whole pass takes
# LOSS is taken on what the model writes: its calls and the end of its turn; never on the request or on tool answers.
#
# The declarations are the same 620 tokens in every row (4,600 in the long form of the first trials). They are read once in a step, with their gradient, and every
# row of the step continues from there: the same numbers as with the declarations in front of each row.
import gzip,json,math,os,random,sys,time
from pathlib import Path
import numpy as np,torch
from torch import nn
from transformers import AutoTokenizer,Gemma3ForCausalLM
from transformers.utils import logging
logging.set_verbosity_error()
sys.path.insert(0,str(Path(__file__).parent))
from gemma import Reader

BASE=Path.home()/'.cache/huggingface/hub/models--unsloth--functiongemma-270m-it/snapshots/79eaaa84125b897f5a0ad6638362b864fec813ad'
env=os.environ.get
WARM=40   # steps before a timed trial starts its clock, for the layer to be compiled
OPENING='You are a model that can do function calling with the following functions'

class Added(nn.Module):
    def __init__(s,base,rank=16,scale=2.0):
        super().__init__();s.base=base;s.scale=scale
        s.down=nn.Parameter(torch.empty(rank,base.in_features,device=base.weight.device));nn.init.kaiming_uniform_(s.down,a=math.sqrt(5))
        s.up=nn.Parameter(torch.zeros(base.out_features,rank,device=base.weight.device))
    def forward(s,x):return s.base(x)+(x@s.down.T@s.up.T)*s.scale

def load(method,device):
    model=Gemma3ForCausalLM.from_pretrained(BASE,dtype=torch.float32,attn_implementation='sdpa').to(device)
    for p in model.parameters():p.requires_grad=method=='full'
    model.model.embed_tokens.weight.requires_grad=False
    if method=='lora':
        for layer in model.model.layers:
            for part in (layer.self_attn,layer.mlp):
                for name,m in list(part.named_children()):
                    if isinstance(m,nn.Linear):setattr(part,name,Added(m))
    return model

def prefix(tok,tools):
    told=json.load(open(tools));short=told.get('signatures')   # a line for each tool; the first files have only the long form
    text=tok.apply_chat_template([{'role':'developer','content':'\n'.join([OPENING,*short]) if short else OPENING}],tools=None if short else told['tools'],tokenize=False)
    return text,tok(text,add_special_tokens=False).input_ids

def read(tok,files,limit=0):
    rows=[]
    for f in files:
        with (gzip.open if f.endswith('.gz') else open)(f,'rt') as h:
            part=[json.loads(l) for l in h]
        flat=[t for r in part for t in [r['input'],*r['turns']]]
        ids=[]
        for i in range(0,len(flat),20000):ids+=tok(flat[i:i+20000],add_special_tokens=False).input_ids
        k=0
        for r in part:
            n=1+len(r['turns']);x=[];y=[]
            for j,p in enumerate(ids[k:k+n]):x+=p;y+=[j%2==1]*len(p)   # request, call, answer, call, answer … end
            k+=n;rows.append((np.array(x,np.int32),np.array(y,bool)))
    return rows

def step_of(model,reader,rows,device,most):
    # One step: the declarations once, the rows in groups of at most `most` places, then the gradient of all of them
    # through the declarations. Returns the mean loss of a written word.
    kept=reader.start();leaf=[tuple(t.detach().requires_grad_() for t in p) for p in kept]
    rows=sorted(rows,key=lambda r:-len(r[0]));total=0;n=sum(int(y[1:].sum()) for _,y in rows);i=0
    while i<len(rows):
        k=max(1,most//len(rows[i][0]));ids,want=tensors(rows[i:i+k],device);i+=k
        with torch.autocast(device,torch.bfloat16,enabled=device!='cpu'):loss=losses(model,reader.rest(leaf,ids),ids,want)/n
        loss.backward();total+=loss.item()
    flat=[t for p in kept for t in p];torch.autograd.backward(flat,[t.grad if t.grad is not None else torch.zeros_like(t) for p in leaf for t in p])
    return total

def tensors(rows,device):
    n=-(-max(len(x) for x,_ in rows)//32)*32;a=np.zeros((len(rows),n),np.int64);b=np.zeros((len(rows),n),bool)
    for i,(x,y) in enumerate(rows):a[i,:len(x)]=x;b[i,:len(y)]=y
    return torch.from_numpy(a).to(device,non_blocking=True),torch.from_numpy(b).to(device,non_blocking=True)

def order(rows,batch,seed):
    # Every row once, in random order; rows of like length share a step.
    r=random.Random(seed);at=list(range(len(rows)));r.shuffle(at);out=[]
    for i in range(0,len(at),batch*64):
        pool=sorted(at[i:i+batch*64],key=lambda j:len(rows[j][0]));out+=[pool[k:k+batch] for k in range(0,len(pool),batch)]
    r.shuffle(out);return out

def losses(model,h,ids,want):
    # The words of the model only, a part at a time: the output has 262,144 places.
    keep=want[:,1:];x=h[:,:-1][keep];y=ids[:,1:][keep];total=0
    for a,b in zip(x.split(2048),y.split(2048)):
        total=total+torch.utils.checkpoint.checkpoint(lambda a,b:nn.functional.cross_entropy(model.lm_head(a).float(),b,reduction='sum'),a,b,use_reentrant=False)
    return total

@torch.no_grad()
def right(model,reader,rows,batch,device):
    good=0;rows=sorted(rows,key=lambda r:len(r[0]))
    with torch.autocast(device,torch.bfloat16):kept=reader.start()
    for i in range(0,len(rows),batch):
        ids,want=tensors(rows[i:i+batch],device)
        with torch.autocast(device,torch.bfloat16):h=reader.rest(kept,ids)
        keep=want[:,1:];p=torch.cat([model.lm_head(c.to(model.lm_head.weight.dtype)).argmax(-1) for c in h[:,:-1][keep].split(4096)])
        ok=torch.ones_like(keep);ok[keep]=p==ids[:,1:][keep];good+=int(ok.all(1).sum())
    return [good,len(rows)]

def save(model,method,path,dtype=torch.float32):
    from safetensors.torch import save_file
    save_file({n:p.detach().to(dtype).cpu().contiguous() for n,p in model.named_parameters() if p.requires_grad},path,metadata={'method':method,'base':'functiongemma-270m-it'})

def main(out):
    method,batch=env('METHOD','full'),int(env('BATCH','64'));rate=float(env('RATE','0.00005' if method=='full' else '0.0002'))
    most=int(env('PLACES','12000'))
    passes,seconds=int(env('PASSES','1')),float(env('SECONDS_ONLY','0'))
    torch.cuda.set_per_process_memory_fraction(0.4)
    torch.backends.cuda.matmul.allow_tf32=True;torch.manual_seed(731)
    tok=AutoTokenizer.from_pretrained(BASE);_,head=prefix(tok,env('TOOLS'));head=torch.tensor(head).cuda()
    began=time.time();rows=read(tok,env('DATA').split(':'));test=read(tok,[env('TEST')])[:3000] if env('TEST') else []
    of=int(env('ROWS_OF_A_PASS',str(len(rows))))
    print({'method':method,'rows':len(rows),'test':len(test),'declarations':len(head),'tokens':round(sum(len(x) for x,_ in rows)/len(rows),1),
        'written':round(sum(int(y.sum()) for _,y in rows)/len(rows),1),'readSeconds':round(time.time()-began),'batch':batch,'rate':rate},flush=True)
    model=load(method,'cuda');model.train()
    if env('START','none')!='none':   # weights of an earlier or interrupted fit of the same method: OUT.part.safetensors is written every 4,000 steps
        from safetensors.torch import load_file
        kept=load_file(env('START'));mine=dict(model.named_parameters());assert set(kept)=={n for n,p in mine.items() if p.requires_grad}
        with torch.no_grad():
            for n,t in kept.items():mine[n].copy_(t)
    reader=Reader(model,head,compiled=method=='full');weights=[p for p in model.parameters() if p.requires_grad]
    print({'trained':sum(p.numel() for p in weights),'of':sum(p.numel() for p in model.parameters())},flush=True)
    adam=torch.optim.AdamW(weights,lr=rate,betas=(.9,.95),weight_decay=.01,fused=True)
    steps=max(1,passes)*math.ceil(len(rows)/batch);step=0;spent=0;did=0
    if test:print({'step':0,'unseen':right(model,reader,test[:300] if seconds else test,batch,'cuda')},flush=True)
    began=time.time();stop=False
    for turn in range(max(1,passes)):
        for at in order(rows,batch,731+turn):
            scale=min(1,(step+1)/200)*(.15+.85*.5*(1+math.cos(math.pi*step/steps)))
            for g in adam.param_groups:g['lr']=rate*scale
            with torch.autocast('cuda',torch.bfloat16):loss=step_of(model,reader,[rows[j] for j in at],'cuda',most)
            nn.utils.clip_grad_norm_(weights,1.);adam.step();adam.zero_grad(set_to_none=True);step+=1;did+=len(at)
            if step==WARM and seconds:torch.cuda.synchronize();began=time.time();did=0
            if step%50==0:print({'step':step,'of':steps,'loss':round(loss,4),'seconds':round(time.time()-began)},flush=True)
            if seconds and step>WARM and time.time()-began>seconds:
                torch.cuda.synchronize();spent=time.time()-began;stop=True;break
            if not seconds and step%4000==0:save(model,method,out+'.part.safetensors')
        if stop:break
        print({'passes':turn+1,'step':step,'seconds':round(time.time()-began),'unseen':right(model,reader,test,batch,'cuda')},flush=True)
    peak=round(torch.cuda.max_memory_allocated()/2**30,1),round(torch.cuda.max_memory_reserved()/2**30,1)
    if seconds:
        print({'timed':step-WARM,'rows':did,'seconds':round(spent,1),'rowsPerSecond':round(did/spent,1),'passSeconds':round(of*spent/did),'ofRows':of,'peakGiB':peak},flush=True)
        if test:print({'step':step,'unseen':right(model,reader,test[:300],batch,'cuda')},flush=True)
        if env('KEEP')=='1':save(model,method,out+'.safetensors',torch.float16)
        return
    save(model,method,out+'.safetensors',torch.float16 if method=='full' else torch.float32)
    Path(out+'.part.safetensors').unlink(missing_ok=True)
    Path(out+'.json').write_text(json.dumps({'model':'functiongemma-270m-it','method':method,'rows':len(rows),'passes':passes,'batch':batch,'rate':rate,'steps':step,'seconds':round(time.time()-began),'peakGiB':peak,'data':env('DATA').split(':')},indent=1)+'\n')

if __name__=='__main__':main(sys.argv[1])
