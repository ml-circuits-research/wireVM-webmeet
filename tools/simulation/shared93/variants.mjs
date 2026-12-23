// Only explicit development experiments. None of these options is implicit in
// a wireVSS build. All continue to call the same policy for every action.
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {withSharedSyntax} from '../../../models/common/shared-syntax.mjs'

export async function configure(name,model,runtime){
  const variants={
    span99:{base:'span99',mode:'tight',features:'full'},
    spanlookup99:{base:'span99',mode:'tight',features:'full',lookup:true},
    sharedspan99:{base:'span99',mode:'shared',features:'full'},
    sharedspanlookup99:{base:'span99',mode:'shared',features:'full',lookup:true},
    structural99:{base:'span99',mode:'tight',features:'structural',lookup:true},
    structuralshared99:{base:'span99',mode:'shared',features:'structural',lookup:true},
    goal98:{base:'goal98'},
    goallookup98:{base:'goal98',lookup:true},
    hybrid95:{base:'hybrid95'},
    hybridlookup95:{base:'hybrid95',lookup:true},
    goals95:{base:'goals95'},
    overlap95:{base:'goals95',overlap:true},
    goalslookup95:{base:'goals95',lookup:true},
    overlaplookup95:{base:'goals95',overlap:true,lookup:true},
    support93:{base:'components',support:true},
    shared93:{base:'shared'},
    joint93:{base:'boundary',lookup:true},
    prior107:{base:'boundary',lookup:true,prior:'prior'},
    zero107:{base:'boundary',lookup:true,prior:'zero'},
    scope107:{base:'boundary',lookup:true,scope:'all'},
    marked107:{base:'boundary',lookup:true,scope:'marked'},
    scopeunique107:{base:'boundary',lookup:true,scope:'all',unique:'goal'},
    definite111:{base:'boundary',lookup:true,referenceSearch:'definite111'},
    place111:{base:'boundary',lookup:true,referenceSearch:'place111'},
    near111:{base:'boundary',lookup:true,referenceSearch:'near111'},
    linked109:{base:'boundary',lookup:true,unique:'goal',relations:true},
    spatial109:{base:'boundary',lookup:true,unique:'position',relations:true},
    anchor109:{base:'boundary',lookup:true,unique:'local',relations:true},
    local107:{base:'boundary',lookup:true,unique:'local'},
    unique107:{base:'boundary',lookup:true,unique:'goal'},
    position107:{base:'boundary',lookup:true,unique:'position'},
    strict95:{base:'boundary',recover:'strict'},
    evidence95:{base:'boundary',recover:'evidence'},
    strictlookup95:{base:'boundary',lookup:true,recover:'strict'},
    evidencelookup95:{base:'boundary',lookup:true,recover:'evidence'},
    arrow99:{base:'boundary',lookup:true,links:['arrow']},
    rename99:{base:'boundary',lookup:true,links:['rename','node','set']},
    both99:{base:'boundary',lookup:true,links:['rename','node','set','arrow']},
    supported93:{base:'shared',support:true},
    sharedlookup93:{base:'shared',lookup:true},
    supportlookup93:{base:'components',support:true,lookup:true},
    common93:{base:'components'},
    regionwhole134:{base:'intact',lookup:true},
    regionparts134:{base:'components',lookup:true},
    barelabels135:{base:'boundary',lookup:true,name:false},
    intact93:{base:'intact'}
  }
  if(!Object.hasOwn(variants,name))throw Error('Unknown comparison')
  const description=variants[name]
  const files=['models/common/shared-syntax.mjs']
  let project=syntaxCircuits
  if(description.base==='intact')project=null
  if(description.base==='shared'){
    files.push('tools/simulation/shared93/project.mjs')
    project=(await import('./project.mjs')).shared93
  }
  if(description.base==='hybrid95'){
    files.push('tools/simulation/goals95/hybrid.mjs','tools/simulation/shared93/project.mjs',
      'tools/simulation/boundary92/project.mjs')
    const b=await import('../goals95/hybrid.mjs')
    files.push(...Object.keys(b.sources))
    project=b.hybrid
  }
  if(description.base==='goals95'){
    files.push('tools/simulation/goals95/project.mjs')
    const b=await import('../goals95/project.mjs')
    files.push(...Object.keys(b.sources))
    project=description.overlap?b.overlapping:b.project
  }
  if(description.base==='span99'){
    const {boundaryStudy}=await import('../span99/study.mjs')
    const study=boundaryStudy(description)
    files.push('tools/simulation/span99/study.mjs',...study.files)
    project=study.project
  }
  if(description.base==='goal98'){
    files.push('tools/simulation/goal98/project.mjs')
    const b=await import('../goal98/project.mjs')
    files.push(...Object.keys(b.sources))
    project=b.default
  }
  if(description.base==='boundary'){
    files.push('tools/simulation/boundary92/project.mjs')
    const b=await import('../boundary92/project.mjs')
    files.push(...Object.keys(b.sources))
    project=b.default
  }
  if(description.lookup)runtime.host.parameterRules.lookup=true
  if(description.name===false)runtime.host.parameterRules.name=false
  if(description.prior){
    const gate=(await import('../isolate107/prior.mjs')).installPrior(model,{mode:description.prior})
    files.push(...Object.keys(gate.sources))
    project=gate.projector
  }
  if(description.scope){
    const {fileURLToPath}=await import('node:url')
    const folder=fileURLToPath(new URL('../../../tests/lineage/simulation/isolate107/b/',import.meta.url))
    const gate=(await import('../isolate107/project.mjs')).installScope(model,{mode:description.scope,folder})
    files.push(...Object.keys(gate.sources))
    project=gate.projector
  }
  if(description.referenceSearch){
    const extension=await import('../definite111/configure.mjs')
    files.push(...extension.configure(runtime.host,description.referenceSearch))
  }
  if(description.unique){
    files.push('tools/simulation/unique107/resolve.mjs','wireVMTools/common/receipts.mjs',
      'models/common/committed-replies.mjs',
      'wireVMTools/diagram/parameters/target.mjs','wireVMTools/diagram/draw.mjs')
    runtime.host.unique107=description.unique
    if(description.relations){
      files.push('wireVMTools/diagram/lookup-book.mjs')
      runtime.host.relationEvidence=true
    }
    runtime.host.resolveMissing=(await import('../unique107/resolve.mjs')).unique107
  }
  if(description.recover){
    files.push('tools/simulation/resolution95/resolve.mjs','tools/simulation/resolution95/candidates.mjs',
      'wireVMTools/diagram/parameters/target.mjs','wireVMTools/diagram/draw.mjs')
    runtime.host.resolution95=description.recover
    runtime.host.resolveMissing=(await import('../resolution95/resolve.mjs')).resolve95
  }
  if(description.links){
    files.push('tools/simulation/links99/links.mjs','wireVMTools/diagram/draw.mjs')
    runtime.host.links99='local-v1'
    runtime.host.links99Operations=description.links.map(k=>'tool.draw-'+k)
    runtime.host.linkParameters=(await import('../links99/links.mjs')).links99
  }
  if(description.support)project=withSharedSyntax(model,project)
  return {project,description,files,lookup:!!description.lookup}
}
