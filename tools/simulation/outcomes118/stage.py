"""Build a guarded overlay in a fresh directory. Never edit a source tree."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json

baseline = {
    'models/common/network.mjs':'8dc0c05e05151726dde434d5a5b67ec4981b46f3fca3de9821ab03b23176f3a4',
    'models/common/training/policy.py':'d2df293993527adab7532c8ded5a4e2b27000b8688f61463f0f7c4d8b25878c0',
    'models/splits.json':'b78e52b48db476f6b87cc0c958726d7e982b880444821ad77783755ded843b6c',
    'tools/simulation/mass38/train.py':'9e8bbd07c7d5751d2a47e1d9a03d9188a9bcade3aa11022c8abf6cddcdc70c90',
    'tools/simulation/mass38/drawing-studies.json':'dc3309ed00a0246bd5a3a5cb7416e214a2dbd471b505b4e4ae9c8becbc8b4261',
    'tools/simulation/mass38/pworker/order74.md':'1b71b39d5fbcc804653cce9b15869981d0020ea7e012a879adea4cce5627c36f',
    'tools/simulation/trunk59/export.py':'6e3aba424dfc89366a1f9a71e42a057158d86561ccaabbadf08866f6b92a2aad',
    'tools/simulation/trunk59/audit.py':'4577f98d7d8b06f4891c3b6e61cc10ef168e09967fc3139681aa1fd0c06fb757',
    'tools/simulation/lookup41/profile_refit.py':'74bc7db9d83633d399c1726873e49cd07ed212b69b88960982f479787cad0cb3',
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
    edit(p,'        ids,graph=inputs',"""        if hasattr(self,'outcomes'):
            ids,graph,outcome_links=inputs
        else:
            ids,graph=inputs""")
    edit(p,"        if getattr(self,'input_projection',None)=='pointer':","""        if hasattr(self,'outcomes'):
            outcome_scores=self.outcomes(q,previous,outcome_links)
        if getattr(self,'input_projection',None)=='pointer':""")
    edit(p,'        available=torch.arange(scores.shape[2]',"""        if hasattr(self,'outcomes'):
            scores=scores+outcome_scores
        available=torch.arange(scores.shape[2]""")

    n = 'models/common/network.mjs'
    edit(n,'  const transform=space(config)',"""  const outcomes=metadata.simulation?.outcomes
  if(!!outcomes!==!!tensors['outcomes.weight']||
    outcomes&&(mode!=='wireVSS'||variant!=='twice'||!prefixContext||agreement))
    throw Error('Mismatched outcome memory')
  const outcomeKeys=outcomes?(await import('../../tools/simulation/outcomes118/runtime.mjs'))
    .outcomeKeys(outcomes,rolesByCode,config.public.length,stride,tensors['outcomes.weight'],math):null
  const transform=space(config)""")
    edit(n,'      const op=intent?.operation??peak(logits)',"""      const op=intent?.operation??peak(logits)
      const outcome=outcomeKeys?.(input,rep)""")
    edit(n,"        if(inputProjection==='pointer')addScaled(query,pooled,", """        const extra=outcome?.(query,picked)
        if(inputProjection==='pointer')addScaled(query,pooled,""")
    edit(n,'const initial=dot(query,keys[p])/Math.sqrt(width)',
         'const initial=(dot(query,keys[p])+(extra?.[p]??0))/Math.sqrt(width)')
    edit(n,"        if(inputProjection==='pointer')addScaled(q,pooled,", """        const extra=outcome?.(q,selected)
        if(inputProjection==='pointer')addScaled(q,pooled,""")
    edit(n,'          let z=dot(q,keys[j])',"""          let z=dot(q,keys[j])
          if(extra)z+=extra[j]""")

    train = 'tools/simulation/mass38/train.py'
    edit(train,'modifier=extension_adapter=agreement=None','modifier=extension_adapter=agreement=outcomes=None')
    edit(train,"            if setup['kind']=='agreement':","""            if setup['kind']=='outcomes':
                from outcomes118.adapter import Training,install
                outcomes=Training(audit,specs,info,f.digest(parent))
            if setup['kind']=='agreement':""")
    edit(train,'            agreement.add(name,b)',"""            agreement.add(name,b)
        if outcomes:
            outcomes.add(name,b)""")
    edit(train,'    model=model.cuda()',"""    if outcomes:
        install(model,outcomes.description)
        assert not torch.count_nonzero(model.outcomes.weight)
    model=model.cuda()""")
    edit(train,"            assert schedule[-1]==specs['agreement']['epochs'][epoch]","""            assert schedule[-1]==specs['agreement']['epochs'][epoch]
        if outcomes:
            assert schedule[-1]==specs['outcomes']['epochs'][epoch]""")
    edit(train,'            count=len(which)',"""            if outcomes:
                batch=outcomes.attach(sources[k],which,batch)
            count=len(which)""")
    edit(train,'        params.update(agreement=metadata(agreement.doc))',"""        params.update(agreement=metadata(agreement.doc))
    if outcomes:
        assert torch.count_nonzero(model.outcomes.weight)
        params.update(outcomes=outcomes.description)""")

    refit = 'tools/simulation/lookup41/profile_refit.py'
    edit(refit,'            model.load_state_dict(state, strict=True)',"""            if info['simulation'].get('outcomes'):
                from outcomes118.adapter import extend,install,select
                install(model,info['simulation']['outcomes'])
            model.load_state_dict(state, strict=True)""")
    edit(refit,"        role_log[name] = frozen_roles(b,info['roles'])","""        role_log[name] = frozen_roles(b,info['roles'])
        if hasattr(model,'outcomes'):
            prefixes = select(b,info['simulation']['outcomes']['features'])""")
    edit(refit,'            assert len(targets) == len(selected)',"""            assert len(targets) == len(selected)
            if hasattr(model,'outcomes'):
                inp = extend(inp,types,prefixes,selected)""")
    edit(refit,"'agreement','unitCases'","'agreement','outcomes','unitCases'")

    for script in ['audit','export']:
        path='tools/simulation/trunk59/'+script+'.py'
        edit(path,"'quantity','relation','agreement')","'quantity','relation','agreement','outcomes')")
        if script=='audit':
            edit(path,"('modifier','history','agreement')","('modifier','history','agreement','outcomes')")
            edit(path,"            if kind=='relation':","""            if kind=='outcomes':
                sys.path.insert(0,str(root/'tools/simulation'))
                from outcomes118.contract import exported
                assert spec['outcomes']['reference']==original['sha256']
                exported(here,spec,manifest)
            if kind=='relation':""")
        else:
            edit(path,"                if kind=='relation':","""                if kind=='outcomes':
                    sys.path.insert(0,str(root/'tools/simulation'))
                    from outcomes118.contract import exported
                    exported(audit,selection,info)
                if kind=='relation':""")

    edit('models/splits.json','    "match110": {',"""    "outcomes118": {
      "unit": "Keep all earlier families, paths, utterances, weights, splits and optimizer batches.",
      "train": "Learn pointer keys from executed reference roles, relative operation order and earlier arguments. Match outcomes118 to pairs96 and paths118 to paths100.",
      "development": "Use the open drawing recordings separately. Only training prefixes define the feature vocabulary.",
      "sealed": "Independent reviewer only."
    },
    "match110": {""")
    manifest='tools/simulation/mass38/drawing-studies.json'
    study=json.loads(files[manifest])
    study.update(outcomes118={'control':'pairs96','kind':'outcomes'},paths118={'control':'paths100','kind':'outcomes'})
    files[manifest]=json.dumps(study,indent=2)+'\n'
    job='tools/simulation/mass38/pworker/order74.md'
    edit(job,'|agree116"','|agree116|outcomes118|paths118"')
    inputs={'outcomes'+file.split('.')[0]:'wireVM-webmeet/tools/simulation/outcomes118/'+file
            for file in ['features.py','adapter.py','contract.py','runtime.mjs']}
    inputs['policy118']='wireVM-webmeet/models/common/training/policy.py'
    edit(job,'{"refit":',json.dumps(inputs,separators=(',',':'))[:-1]+',"refit":')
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
    cli=ArgumentParser()
    cli.add_argument('destination',type=Path)
    cli.add_argument('sources',nargs='+',type=Path,help='Later overlays take priority')
    args=cli.parse_args()
    files=prepare(args.sources)
    args.destination.mkdir(parents=True,exist_ok=False)
    for name,body in files.items():
        path=args.destination/name
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('x') as f:
            f.write(body)
        print(name,baseline[name],sha256(path.read_bytes()).hexdigest())


if __name__=='__main__':
    main()
