// Record the active typed contract. Read the menu without loading policy weights.
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {assert,hash,join,put,read,audit} from '../profile31/common.mjs'

const [mode]=process.argv.slice(2)
assert(['write','check'].includes(mode))
const destination=join(audit,'../mixed35/menu.json')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen',[...policyConfig.bank])
  const {dataset,positions,classes,public:constants,ops,types,domain}=active.lib.config
  const operations=ops.map((op,i)=>{
    let disabled=null
    if(op)try{active.tools.check(op)}catch(e){disabled=e.message}
    const args=Object.entries(types[i]).map(([slot,type],k)=>{
      const options=constants.filter(w=>domain[i][k][classes.indexOf(w.type)]).map(w=>w.id)
      return {slot,type,options}
    })
    return {op,disabled,args}
  })
  const menu={dataset,positions,classes,constants:constants.map(w=>w.id),operations}
  if(mode==='write')await put(destination,menu)
  else assert.deepEqual(menu,await read(destination))
  console.log('menu',hash(menu),'operations including STOP',operations.length,'constants',menu.constants.length)
}finally{await runtime.lib.close()}
