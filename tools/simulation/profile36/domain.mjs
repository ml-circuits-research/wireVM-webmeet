// Training evidence only. Enumerate operations with a reachable argument per
// required slot, independently of the supervised trace or desired response.
import {assert,root,read,audit,join,hash} from '../profile31/common.mjs'
import {opened} from '../profile31/feature.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policy} from '../arms.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'

export function supported({slots,domain},{types,handles}){
  assert.equal(types.length,handles.length)
  assert.equal(handles.at(-1),null)
  const indices=new Set(types.slice(0,-1))
  return slots.flatMap((names,j)=>names.every((_,i)=>{
    const target=domain[j][i]
    return [...indices].some(k=>target[k])
  })?[j]:[])
}

if(import.meta.main){
  const {runtime}=await openModel(process.argv[2],{weights:false,observer:'typed'})
  runtime.inputCondition='input1'
  const available=[...policyConfig.bank]
  const active=await policy(runtime,'frozen',available)
  const config=active.lib.config
  const {decisions}=await read(join(audit,'toolVSS-packed.json'))
  const {records}=await read(join(root('train'),'syntax.json'))
  const {result}=await read(join(root('train'),'replies.json'))
  const rows=[]
  try{
    for(const [index,r] of result.entries()){
      const d=decisions[index],t=records[index]
      assert(r.key===d.key&&r.key===t.key&&t.input===r.hash&&r.split==='train')
      if(!d.accepted||!r.axis)continue
      const before=opened(active.interview,available,r)
      const live=request(active,before,sentences(t.syntax))
      const previous=supported(config,live.enc)
      const first=config.ops.indexOf(d.calls[0].type)
      assert(previous.includes(first))
      available.splice(0,available.length,...policyConfig.bank)
      const state=start(initial([]))
      const blank=request(active,state,sentences(t.syntax))
      const permitted=supported(config,blank.enc)
      assert(permitted[0]===0&&permitted.length<config.ops.length)
      rows.push({key:r.key,message:r.hash,before:hash([state.scene,state.interviewView]),
        liveFirst:first,live:previous,blank:permitted})
    }
    assert.equal(rows.length,289)
    console.log(JSON.stringify({rows,ops:config.ops,domain:hash([config.slots,config.domain]),
      contract:hash([config.classes,config.ops])}))
  }finally{await runtime.lib.close()}
}
