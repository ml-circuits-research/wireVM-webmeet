// Each module owns its tools. The registry only sees declared operations.
// A frozen VSS checkpoint keeps its original row numbers, even for disabled tools.
export function registry(modules){
  const names=new Set(),extensions=[]
  for(const mod of modules){
    if(!/^[a-z][a-z0-9-]*$/.test(mod.name)||names.has(mod.name))
      throw Error('Invalid or duplicate module '+mod.name)
    names.add(mod.name)
    for(const extension of mod.extensions??[]){
      const {contract,wrap}=extension
      if(!contract?.name||typeof wrap!=='function'||extensions.some(x=>x.contract.name===contract.name))
        throw Error('Invalid or duplicate tool extension in '+mod.name)
      extensions.push(extension)
    }
  }
  function owner(type){
    const matches=modules.filter(m=>m.owns?.(type)||m.extensions?.some(e=>e.contract.ops.includes(type)))
    if(matches.length>1)throw Error('Ambiguous tool ownership for '+type)
    return matches[0]?.name
  }
  function check(type){
    if(!owner(type))throw Error('This action is outside the enabled modules ('+[...names].join(', ')+').')
  }
  const queries=modules.filter(m=>m.queries)
  if(queries.length>1)throw Error('Duplicate library provider')
  return {queries:queries[0]?.queries,names:[...names],extensions,owner,check,
    async openActivity(name,load,mode,options){
      const mod=modules.find(m=>m.name===name)
      if(!mod?.openActivity)throw Error('Activity unavailable')
      return mod.openActivity(load,mode,options)
    },
    install(host){
      host.tools={check}
      for(const mod of modules)mod.install?.(host)
    },
    datasets:modules.map(m=>m.name),
    guidance:modules.map(m=>m.guidance).filter(Boolean).join('\n'),
    examples(blank=false){
      return modules.flatMap(({name,label,examples,emptyExamples})=>
        ((blank?emptyExamples:null)??examples??[]).map(example=>({name,label:label??name,text:example})))
    },
    snapshot(session){
      return Object.fromEntries(modules.filter(m=>m.snapshot).map(m=>[m.name,m.snapshot(session)]))
    }
  }
}
