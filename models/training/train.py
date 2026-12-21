"""Paired VSS fits. The default CPU check does no optimization and writes no checkpoints."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import torch
import torch.nn.functional as F
from safetensors.torch import save_file
from batches import prepare,Batches
from data import PIN
from export import export
from policy import EditorPolicy


def objective(model,batch):
    encoding,ids,types,rows,labels=batch
    table=model.embed(*encoding)
    ops,slots=model(table,ids,types,rows,labels[:,1],labels[:,2])
    op=F.cross_entropy(ops,labels[:,2],reduction='sum')
    arg=F.cross_entropy(slots.flatten(0,1),labels[:,3:].flatten(),ignore_index=-1,reduction='sum')
    return (op+arg)/len(rows),len(rows)


def run(mode,args,folder):
    torch.manual_seed(731)
    menu,arrays=prepare(mode,probe=not args.fit)
    data=Batches(menu,arrays,args.device,args.batch_size)
    del arrays
    net=EditorPolicy(mode,menu,data.roles).to(args.device)
    rate=.0016 if mode=='toolVSS' else .0008
    if args.fit:
        optimizer=torch.optim.AdamW(net.parameters(),lr=rate,weight_decay=.01)
    for epoch in range(args.epochs if args.fit else 1):
        for dev in (False,True):
            learn=args.fit and not dev
            net.train(learn)
            total=decisions=0
            with torch.set_grad_enabled(learn):
                for step,idx in enumerate(data.order(dev,epoch),1):
                    if learn:optimizer.zero_grad(set_to_none=True)
                    loss,n=objective(net,data.batch(idx))
                    if not torch.isfinite(loss):raise ValueError('Nonfinite VSS loss')
                    if learn:
                        loss.backward()
                        torch.nn.utils.clip_grad_norm_(net.parameters(),1.,error_if_nonfinite=True)
                        optimizer.step()
                    total+=float(loss.detach())*n
                    decisions+=n
                    if step%250==0:print(mode,epoch+1,step,decisions,flush=True)
            print(mode,'dev' if dev else 'train',epoch+1,'decisions',decisions,'loss',total/decisions,flush=True)
        stem=folder/f'{mode}-pass{epoch+1}'
        export(net,menu,data.roles,stem.with_suffix('.zip'))
        if args.fit:
            save_file(net.state_dict(),stem.with_suffix('.safetensors'),
                      metadata={'dataset':menu['dataset'],'roles':json.dumps(data.roles),'sources':json.dumps(PIN)})


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--fit',action='store_true',help='Full paired training in a scheduled worker')
    cli.add_argument('--device',choices=['cpu','cuda'],default='cpu')
    cli.add_argument('--batch-size',type=int,default=8)
    cli.add_argument('--epochs',type=int,default=1)
    cli.add_argument('--out',type=Path)
    args=cli.parse_args()
    if min(args.batch_size,args.epochs)<1:cli.error('Use positive sizes')
    if args.fit and not args.out:cli.error('Choose a fresh --out folder for fitting')
    if args.fit:args.out.mkdir(parents=True,exist_ok=False)
    with TemporaryDirectory() as tmp:
        for mode in ['toolVSS','wireVSS']:
            run(mode,args,args.out if args.fit else Path(tmp))
