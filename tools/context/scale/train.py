"""R16. Supervise every verified editor turn once with unrelated typed memory."""
import sys,json,math,time,subprocess,random,hashlib
from collections import Counter
from pathlib import Path
import numpy as np
import torch
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from fit import ROOT,pack,unpack,read,digest,MODELS,Batches,pack_weights,objective,remap_roles
from wireVSS.training.memory import MemoryWireVSS

PINS={
 'wireVSS':('552a283433830ac542a982bbdaa4dd401998c6ddc4e1c038709e3656105b72cd',
            'd1b5b696202f8ea31b91c74e8a8e0b34e7ec7c3de5c174062e7493848f4334bc'),
 'toolVSS':('1192b1124212c3fbc39b772a01580617170faf4323b942d95d47a52586a5ae3d',
            '35e92a68adaa06665784ee8fdd59ce502535b2c4f5c338050923ceb59188ce5c')}
def noise(mode):
    with subprocess.Popen(['node',HERE/'noise.mjs',mode],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        h=read(child)
        data=pack(child,h,[{}])
        child.stdin.close()
        assert child.wait()==0
    return h,data

def schedule(batch,smoke):
    train=np.flatnonzero(~batch.dev)
    assert len(train)==672557
    rng=np.random.default_rng(731)
    rng.shuffle(train)
    # Use the same upper bound for both readers. The largest original circuit
    # has 108 positions. Shorter inputs may occupy the spare positions too.
    u=rng.random(len(train))
    n=2*np.exp(u*math.log(1+(4096-108)//2)).astype(int)
    if smoke:
        for i,size in enumerate([2,128,512,1024,2048,3988]):
            yield train[i*4:i*4+4],size
        return
    # Quantise to even node counts inside narrow size bins to avoid padding
    # with synthetic graph nodes. Account for each visible decision prefix.
    groups=[]
    for size in np.unique(n):
        group=train[n==size]
        limit=min(128,max(1,24576//(size+108)))
        start=0
        while start<len(group):
            rows=group[start:start+limit]
            count=max(1,np.searchsorted(np.cumsum(batch.actions[rows]),limit,side='right'))
            groups.append((rows[:count],int(size)))
            start+=count
    random.Random(731).shuffle(groups)
    yield from groups

def setup(mode,arm):
    cache=ROOT/'runs/editor-verified-prep-v1'/mode
    source=ROOT/('runs/editor-full-'+mode+'-1')/(mode+'-pass1.zip')
    assert (digest(cache/'manifest.json'),digest(source))==PINS[mode]
    spec=json.loads((cache/'manifest.json').read_text())
    assert spec['recipe']['experiment']=='verified'
    data={}
    for key,expected in spec['arrays'].items():
        path=cache/(key+'.npy')
        assert digest(path)==expected
        data[key]=np.load(path)
    header,extra=noise(mode)
    menu=header['config']
    assert {**spec['menu'],'positions':4096}==menu
    menu['context']=arm
    info,state=unpack(source)
    assert info['mode']==mode and info['dataset']==menu['dataset']
    if mode=='wireVSS':
        assert state['pos.weight'].shape[0]==256 and arm in ('relative','split','copied')
        state['pos.weight']=state['pos.weight'].repeat(16,1)
    else:assert arm=='sum'
    b=Batches(menu,data,'cuda',128)
    remap_roles(b,info['roles'])
    original=MODELS[mode] if arm in ('sum','copied') else MemoryWireVSS
    model=original(menu,b.roles).cuda()
    model.load_state_dict(state)
    # The second feature is the origin tag. This is a structural property of
    # the immutable cache, never derived from words or training labels.
    pos=np.cumsum(b.sizes)-b.sizes
    tags=data['terms'][pos+1]
    by_state=(b.sizes>1)&(tags==header['state'])
    b.world=np.add.reduceat(by_state[b.wire].astype(np.int32),b.starts)
    assert (b.types[b.wire[b.starts]]==header['revision']).all()
    assert (tags[b.wire[b.starts+b.world]]==header['input']).all()
    assert (by_state[b.wire[b.starts+b.world-1]]).all()
    e=Batches(menu,extra,'cuda',1)
    remap_roles(e,b.roles)
    assert e.roles==b.roles
    ids=e.wire[1:-1]
    assert len(ids)==4094
    # Every second wire is a view, pointing to its node and the shared revision.
    assert (e.offset[ids[::2]+1]==e.offset[ids[::2]]).all()
    views=ids[1::2]
    assert (e.offset[views+1]-e.offset[views]==2).all()
    edges=e.edges[e.offset[views,None]+np.arange(2)]
    assert (edges[:,:,1]==edges[0,:,1]).all()
    assert (edges[:,0,0]==b.constants+1+np.arange(len(views))*2).all()
    assert (edges[:,1,0]==b.constants).all()
    e.relations=edges[0,:,1].tolist()
    e.ids=torch.as_tensor(ids,device='cuda',dtype=torch.long)
    e.kinds=torch.as_tensor(e.types[ids],device='cuda',dtype=torch.long)
    e.counts=torch.as_tensor(e.sizes,device='cuda')
    return model,b,e,menu

def augment(model,b,e,idx,n,offset):
    assert not np.any(b.dev[idx]) and n%2==0 and n+max(b.lens[idx])<=4096
    (vectors,terms,sizes),(ids,graph),types,rows,labels=b.batch(idx)
    device=ids.device
    S=b.constants
    width=S+ids.shape[1]
    at=(torch.arange(n,device=device)+offset)%len(e.ids)
    bank=e.ids[at]
    # Keep original constants at the start of the symbol table.
    vec=e.vectors[bank]
    term=e.terms[bank].long()
    if term.size(1)>terms.size(1):raise ValueError('Unexpected noise term count')
    term=torch.nn.functional.pad(term,(0,terms.size(1)-term.size(1)))
    symbols=torch.arange(n,device=device)+len(vectors)
    data=(torch.cat((vectors,vec)),torch.cat((terms,term)),torch.cat((sizes,e.counts[bank])))
    def move(x):return x+(x>=S).long()*n
    kinds=torch.cat([types[:,:S],e.kinds[at].expand(len(idx),-1),types[:,S:]],1)
    ids=torch.cat([symbols.expand(len(idx),-1),ids],1)
    # Every old edge uses the original row stride and includes public constants.
    s,d,r=graph
    shift=lambda x: (x//width)*(width+n)+move(x%width)
    block=torch.arange(len(rows),device=device)[:,None]*(width+n)+S
    view=block+torch.arange(1,n,2,device=device)
    src=view.flatten()
    dest=(block+n).expand_as(view).flatten()
    ro,rr=e.relations
    graph=torch.stack([torch.cat([shift(s),src,src]),torch.cat([shift(d),src-1,dest]),
                       torch.cat([r,torch.full_like(src,ro),torch.full_like(src,rr)])])
    labels[:,1]+=n
    labels[:,3:]=move(labels[:,3:])
    model.world_lengths=torch.as_tensor(b.world[idx],device=device,dtype=torch.long)[rows]+n
    model.shared_prefix=n
    return data,(ids,graph),kinds,rows,labels

def fit(mode,arm,folder,smoke):
    out=Path(folder)
    out.mkdir(parents=True,exist_ok=True)
    file=out/(mode+'-'+arm+('-smoke' if smoke else ''))
    log=file.with_suffix('.jsonl')
    assert not log.exists() and not file.with_suffix('.zip').exists()
    def record(**fields):
        text=json.dumps(fields)
        print(text,flush=True)
        with log.open('a') as f:f.write(text+'\n')
    torch.set_num_threads(2)
    torch.manual_seed(731)
    torch.backends.cuda.matmul.allow_tf32=True
    record(mode=mode,arm=arm,smoke=smoke,pins=PINS[mode],gpu=torch.cuda.get_device_name(),trainer=digest(Path(__file__)),noise=digest(HERE/'noise.mjs'))
    model,b,e,menu=setup(mode,arm)
    opt=torch.optim.AdamW(model.parameters(),lr=.00015)
    rng=random.Random(731)
    seen=np.zeros(len(b.lens),dtype=bool)
    count=decisions=0
    total=0.
    start=time.monotonic()
    last=start
    hist=Counter()
    schedule_hash=hashlib.sha256()
    model.train()
    for i,(idx,n) in enumerate(schedule(b,smoke)):
        assert not seen[idx].any()
        seen[idx]=True
        offset=rng.randrange(len(e.ids)//2)*2
        schedule_hash.update(np.asarray([n,offset,len(idx),*idx],dtype='<i4').tobytes())
        batch=augment(model,b,e,idx,n,offset)
        opt.zero_grad(set_to_none=True)
        with torch.autocast('cuda',dtype=torch.bfloat16):
            value,num=objective(model,batch)
        if not torch.isfinite(value):raise ValueError('Nonfinite loss')
        value.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
        opt.step()
        count+=len(idx)
        decisions+=num
        total+=float(value.detach())*num
        hist[n]+=len(idx)
        if smoke or not i or time.monotonic()-last>60:
            last=time.monotonic()
            record(updates=i+1,turns=count,decisions=decisions,extra=n,loss=total/decisions,seconds=last-start,peakMiB=torch.cuda.max_memory_allocated()/2**20)
    if not smoke:assert np.array_equal(seen,~b.dev)
    record(complete=True,updates=i+1,turns=count,decisions=decisions,loss=total/decisions,seconds=time.monotonic()-start,schedule=schedule_hash.hexdigest(),sizes=hist)
    if not smoke:
        pack_weights(file.with_suffix('.zip'),{k:v.cpu() for k,v in model.state_dict().items()},
                     dict(mode=mode,variant='twice',context=arm,dataset=menu['dataset'],roles=b.roles,positions=4096))
if __name__=='__main__':fit(*sys.argv[1:4],smoke='--smoke' in sys.argv[4:])
