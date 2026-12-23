"""Build an additive patch in a fresh directory from verified source bytes."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path


baseline = {
    'models/common/network.mjs':'96d7cbf59f23eacc80f0cd76a59061ffc93de8057ee8b67b4de7b46a61056fa3',
    'models/common/training/policy.py':'dc8123c45e88205f98f4b7e23de8ff86c0e55b4f8b30edcd6578c215ce842bb3',
    'models/splits.json':'a15057a6ebf591de38f8e684506af3264b535da979762424b8a4a75c548521f6',
    'tools/simulation/mass38/train.py':'f5d723011c5be8a43bc1d0d3c2f83df15c6ec5493db7168582dd67e93facd8dd',
    'tools/simulation/mass38/drawing-studies.json':'134486dde7b7e1eba61991e934e07ae35df9abf043882778df949572bf006a93',
    'tools/simulation/mass38/pworker/order74.md':'89fe6bd7c74e0ad5af4b9d07e7b19bebb8cdce33b8f85d541f864ce25245ce71',
    'tools/simulation/trunk59/export.py':'2b901355e2c0fb0486675f1ee9e365bf4c1f3b30287aba167ff0b5922fa8ccf3',
    'tools/simulation/trunk59/audit.py':'4c31e78c2cb971a892d1405de9856e50bfab1cfe0dc0316b83613d30f99a2437',
    'tools/simulation/lookup41/profile_refit.py':'ca3bc8d317914f0c996e8aa93ea9ddf46954864b5aeb1dcc99f275505d9fb5d5',
}


def prepare(sources):
    files = {}
    for name,expected in baseline.items():
        path = next(p/name for p in reversed(sources) if (p/name).is_file())
        data = path.read_bytes()
        if sha256(data).hexdigest()!=expected:
            raise ValueError('Unrecognized input '+name)
        files[name] = data.decode()

    def edit(name,old,new):
        if files[name].count(old)!=1:
            raise ValueError('Missing or repeated patch anchor in '+name+' '+repr(old))
        files[name] = files[name].replace(old,new)

    p = 'models/common/training/policy.py'
    edit(p,'            ids,graph,outcome_links=inputs',"""            ids,graph,outcome_links=inputs
        elif hasattr(self,'progress'):
            ids,graph,progress=inputs""")
    edit(p,'        ops=self.op(state)',"""        ops=self.op(state)
        if hasattr(self,'progress'):
            ops=ops+self.progress(progress)""")

    n = 'models/common/network.mjs'
    edit(n,'  const transform=space(config)',"""  const progress=metadata.simulation?.progress
  if(!!progress!==Object.keys(tensors).some(k=>k.startsWith('progress.'))||
    progress&&(mode!=='wireVSS'||variant!=='twice'||!prefixContext||agreement||outcomes||chooseIntent))
    throw Error('Mismatched operation progress')
  const progressScore=progress?(await import('../../tools/simulation/progress122/runtime.mjs'))
    .progressLogits(progress,tensors,config.public.length,config.ops.length,math):null
  const transform=space(config)""")
    edit(n,'      if(worldLogits)add(logits,worldLogits)',"""      if(worldLogits)add(logits,worldLogits)
      if(progressScore)add(logits,progressScore(input,rep))""")

    train = 'tools/simulation/mass38/train.py'
    edit(train,'modifier=extension_adapter=agreement=outcomes=None',
         'modifier=extension_adapter=agreement=outcomes=progress=None')
    edit(train,"            if setup['kind']=='agreement':","""            if setup['kind']=='progress':
                from progress122.adapter import Training,install
                progress=Training(audit,specs,info,f.digest(parent))
            if setup['kind']=='agreement':""")
    edit(train,'            outcomes.add(name,b)',"""            outcomes.add(name,b)
        if progress:
            progress.add(name,b)""")
    edit(train,'    model=model.cuda()',"""    if progress:
        install(model,progress.description)
        assert not torch.count_nonzero(model.progress[2].weight)
    model=model.cuda()""")
    edit(train,"            assert schedule[-1]==specs['outcomes']['epochs'][epoch]","""            assert schedule[-1]==specs['outcomes']['epochs'][epoch]
        if progress:
            assert schedule[-1]==specs['progress']['epochs'][epoch]""")
    edit(train,'            count=len(which)',"""            if progress:
                batch=progress.attach(sources[k],which,batch)
            count=len(which)""")
    edit(train,'        params.update(outcomes=outcomes.description)',"""        params.update(outcomes=outcomes.description)
    if progress:
        assert torch.count_nonzero(model.progress[2].weight)
        params.update(progress=progress.description)""")

    refit = 'tools/simulation/lookup41/profile_refit.py'
    edit(refit,'            model.load_state_dict(state, strict=True)',"""            if info['simulation'].get('progress'):
                from progress122.adapter import frozen_arguments
                frozen_arguments(model,info['simulation']['progress'],state)
            else:
                model.load_state_dict(state, strict=True)""")
    edit(refit,"'agreement','outcomes','unitCases'","'agreement','outcomes','progress','unitCases'")

    for script in ['audit','export']:
        path='tools/simulation/trunk59/'+script+'.py'
        edit(path,"'quantity','relation','agreement','outcomes')",
             "'quantity','relation','agreement','outcomes','progress')")
        if script=='audit':
            edit(path,"('modifier','history','agreement','outcomes')",
                 "('modifier','history','agreement','outcomes','progress')")
            edit(path,"            if kind=='relation':","""            if kind=='progress':
                sys.path.insert(0,str(root/'tools/simulation'))
                from progress122.contract import exported
                assert spec['progress']['reference']==original['sha256']
                exported(here,spec,manifest)
            if kind=='relation':""")
        else:
            edit(path,"                if kind=='relation':","""                if kind=='progress':
                    sys.path.insert(0,str(root/'tools/simulation'))
                    from progress122.contract import exported
                    exported(audit,selection,info)
                if kind=='relation':""")

    edit('models/splits.json','    "orientation119": {',"""    "progress122": {
      "unit": "Keep all paths100 families, exclusions, examples, batches, masks and weights.",
      "train": "Learn additive operation scores from observable SOP structure, addresses and previously published events in the existing schedule.",
      "development": "Use the open drawing recordings separately. The count vocabulary is frozen from training prefixes.",
      "sealed": "Independent reviewer only."
    },
    "orientation119": {""")
    manifest='tools/simulation/mass38/drawing-studies.json'
    study=json.loads(files[manifest])
    if 'progress122' in study:
        raise ValueError('Already registered')
    study.update(progress122={'control':'paths100','kind':'progress'})
    files[manifest]=json.dumps(study,indent=2)+'\n'
    job='tools/simulation/mass38/pworker/order74.md'
    edit(job,'|orientation119"','|orientation119|progress122"')
    inputs={'progress'+file.split('.')[0]:'wireVM-webmeet/tools/simulation/progress122/'+file
            for file in ['features.py','adapter.py','contract.py','runtime.mjs','schedule.py']}
    edit(job,'{"orientation":',json.dumps(inputs,separators=(',',':'))[:-1]+',"orientation":')
    for path,body in files.items():
        if path.endswith('.py'):
            compile(body,path,'exec')
        if path.endswith('.json'):
            json.loads(body)
        if path.endswith('.md'):
            for line in body.splitlines():
                if line.startswith('{'):
                    json.loads(line)
    return files


def main():
    cli = ArgumentParser()
    cli.add_argument('--check',action='store_true',help='Print hashes only')
    cli.add_argument('destination',type=Path)
    cli.add_argument('sources',nargs='+',type=Path,help='Later overlays take priority')
    args = cli.parse_args()
    files = prepare(args.sources)
    if not args.check:
        args.destination.mkdir(parents=True,exist_ok=False)
    for name,body in files.items():
        print(name,baseline[name],sha256(body.encode()).hexdigest())
        if not args.check:
            path = args.destination/name
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open('x') as f:
                f.write(body)


if __name__=='__main__':
    main()
