"""Paired VSS fits. The default CPU check does no optimization and writes no checkpoints."""
import argparse
import json
from hashlib import file_digest
import numpy as np
from pathlib import Path
from tempfile import TemporaryDirectory

import torch
import torch.nn.functional as F
from safetensors.torch import save_file
from common.training.batches import prepare,Batches
from common.training.data import PIN,HERE
from common.training.export import export
from toolVSS.training.policy import ToolVSS
from wireVSS.training.policy import WireVSS

MODELS={model.mode:model for model in (ToolVSS,WireVSS)}


def objective(model,batch):
    encoding,ids,types,rows,labels=batch
    table=model.embed(*encoding)
    ops,slots=model(table,ids,types,rows,labels[:,1],labels[:,2])
    op=F.cross_entropy(ops,labels[:,2],reduction='sum')
    arg=F.cross_entropy(slots.flatten(0,1),labels[:,3:].flatten(),ignore_index=-1,reduction='sum')
    return (op+arg)/len(rows),len(rows)


def digest(path):
    with path.open('rb') as f:
        return file_digest(f,'sha256').hexdigest()


def materialize(mode,args,folder):
    # A cached run must preserve the encoder, menu, source edition and split policy.
    root=HERE.parents[2]
    paths=[root/'models/splits.json',HERE/'sources.json',root/'models/common/assets/manifest.json']
    for source in (root/'models/common', root/'wireVMTools'):
        paths.extend(p for p in sorted(source.rglob('*')) if p.suffix in {'.mjs','.py'})
    recipe=dict(mode=mode,experiment=args.experiment,
                files={str(p.relative_to(root)):digest(p) for p in paths})
    if args.prepared:
        base=args.prepared/mode
        meta=json.loads((base/'manifest.json').read_text())
        if meta['recipe']!=recipe:raise ValueError('Changed preprocessing source or experiment')
        if any(digest(base/f'{k}.npy')!=v for k,v in meta['arrays'].items()):
            raise ValueError('Prepared data changed')
        return meta['menu'],{k:np.load(base/f'{k}.npy',allow_pickle=False,mmap_mode='c')
                            for k in meta['arrays']}
    menu,arrays=prepare(mode,probe=not (args.fit or args.prepare_only),
                        workers=args.workers,experiment=args.experiment)
    if args.prepare_only:
        base=folder/mode
        base.mkdir()
        hashes={}
        for key,data in arrays.items():
            path=base/f'{key}.npy'
            np.save(path,data,allow_pickle=False)
            hashes[key]=digest(path)
        meta=dict(recipe=recipe,menu=menu,arrays=hashes)
        (base/'manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
        print(mode,'prepared',len(arrays['lens']),'turns',len(arrays['gold']),'decisions',hashes,flush=True)
    return menu,arrays


def run(mode,args,folder):
    torch.manual_seed(731)
    menu,arrays=materialize(mode,args,folder)
    if args.prepare_only:return
    data=Batches(menu,arrays,args.device,args.batch_size)
    del arrays
    net=MODELS[mode](menu,data.roles).to(args.device)
    if args.fit:
        optimizer=torch.optim.AdamW(net.parameters(),lr=net.learning_rate,weight_decay=.01)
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
                      metadata={'dataset':menu['dataset'],'roles':json.dumps(data.roles),'sources':json.dumps(PIN),'experiment':args.experiment})


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--fit',action='store_true',help='Full paired training in a scheduled worker')
    cli.add_argument('--workers',type=int,default=1,help='Parallel whole-session JS replays')
    cli.add_argument('--experiment',choices=('verified','withWeak'),default='withWeak')
    cli.add_argument('--prepare-only',action='store_true',help='Verify and encode the full dataset without fitting')
    cli.add_argument('--prepared',type=Path,help='Use a verified preparation from the same strategy and experiment')
    cli.add_argument('--device',choices=['cpu','cuda'],default='cpu')
    cli.add_argument('--batch-size',type=int,default=8)
    cli.add_argument('--epochs',type=int,default=1)
    cli.add_argument('--out',type=Path)
    cli.add_argument('--model',choices=tuple(MODELS),help='Select one local model. Defaults to both.')
    args=cli.parse_args()
    if min(args.batch_size,args.epochs,args.workers)<1:cli.error('Use positive sizes')
    if args.prepare_only and (args.fit or args.prepared):cli.error('Preparation is a separate run')
    if args.prepared and not args.fit:cli.error('Use --fit to consume prepared data')
    write=args.fit or args.prepare_only
    if write and not args.out:cli.error('Choose a fresh --out folder')
    if write:args.out.mkdir(parents=True,exist_ok=False)
    with TemporaryDirectory() as tmp:
        for mode in ([args.model] if args.model else MODELS):
            run(mode,args,args.out if write else Path(tmp))
