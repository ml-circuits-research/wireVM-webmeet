// Enumerate the single-answer interview and source-field-direction products before writing any prose.
import {openModel,dataset} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {assert,hash,join,put,read,audit} from '../profile31/common.mjs'
const check=process.argv.includes('--check')
const folder=join(audit,'../conversationPlans38')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen',[...policyConfig.bank])
  const {dataset:menuDataset,positions,classes,public:constants,ops,types,domain}=active.lib.config
  const operations=ops.map((op,i)=>{
    let disabled=null
    if(op)try{active.tools.check(op)}catch(e){disabled=e.message}
    const args=Object.entries(types[i]).map(([slot,type],k)=>{
      const options=constants.filter(w=>domain[i][k][classes.indexOf(w.type)]).map(w=>w.id)
      return {slot,type,options}
    })
    return {op,disabled,args}
  })
  const menu={dataset:menuDataset,positions,classes,constants:constants.map(w=>w.id),operations}
  assert.deepEqual(menu,await read(join(audit,'../mixed35/menu.json')))
  const options=(op,key)=>operations.find(o=>o.op==='tool.'+op).args.find(a=>a.slot===key).options
  const axes=options('profile-observe','axis'),scores=options('profile-observe','score')
  assert.deepEqual(axes,options('profile-infer','axis'))
  assert.deepEqual(scores,options('profile-infer','score'))
  const definitions=(await read(join(dataset,'worlds/profiling/discovery/axes.json'))).flatMap(g=>g.axes)
  const bank=policyConfig.bank.map(({id,question,group})=>{
    const {name,low}=definitions.find(d=>d.id===id)
    return {id,name,low,group,question}
  })
  assert.deepEqual(axes,bank.map(b=>'axis.'+b.id))
  const profiles=[]
  for(const method of ['observe','infer'])for(const a of axes)for(const s of scores){
    const axis=a.split('.')[1],score=+s.split('.')[1]
    profiles.push({id:[method,axis,score].join('.'),method,axis,score})
  }
  const domains=(await read(join(dataset,'worlds/knowledge/domains.json'))).domains
  const knowledge=[]
  for(const source of options('knowledge-find','source'))for(const field of options('knowledge-get','field'))
    for(const direction of options('knowledge-get','direction')){
      const desc=constants.find(w=>w.id===field),kind=get(desc,'kind')
      const supportedDirection=all(desc,'act').includes(direction.split('.')[1])
      const relevantSource=domains[source.split('.')[1]].some(ns=>kind.startsWith(ns+'.'))
      knowledge.push({id:[source,field,direction.split('.')[1]].join('.'),source,field,direction,kind,supportedDirection,relevantSource})
    }
  const contract={dataset:menuDataset,menu:hash(menu),positions,split:'train',decision:'offline target construction only',
    configuration:'input4',policyUsed:false,blindReader:false,provider:'Claude Code via pworker or Codex author',
    bank,profiles,actions:options('profile-ask','action'),statuses:options('profile-close','status'),
    issues:active.host.book.issue,knowledge}
  if(check)assert.deepEqual(contract,await read(join(folder,'contract.json')))
  else await put(join(folder,'contract.json'),contract)
  console.log('contract',hash(contract),profiles.length,knowledge.length,knowledge.filter(d=>d.supportedDirection&&d.relevantSource).length)
}finally{await runtime.lib.close()}
