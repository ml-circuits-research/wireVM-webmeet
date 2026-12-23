// Which stage loses the arrow? Same released weights, reader and tools in every arm.
// split    released behaviour, each boundary92 part is a separate exchange
// whole    the same reading in one transaction
// forget   split, but the transcript created by earlier parts is not shown
// ready    whole, on a board that already holds the requested nodes
import {writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close,readerId,actualBundle} from './reader.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {cases} from './cases.mjs'
const [stem,out]=process.argv.slice(2)
let trace
const {model,runtime}=await loadCandidate('wireVSS',stem,undefined,({logits})=>{
  const z=logits.map((s,i)=>[runtime.lib.config.ops[i]||'STOP',+s.toFixed(2)]).sort((a,b)=>b[1]-a[1])
  trace?.push({top:z.slice(0,4),arrow:z.findIndex(x=>x[0]==='tool.draw-arrow')+1,node:z.findIndex(x=>x[0]==='tool.draw-node')+1})
},{reusePrefix:false,circuits:false})
const {project}=await configure('place111',model,runtime)
const words=rows=>rows.sourceOrder?.map(t=>t.value).join(' ')
const view=s=>{
  const name=new Map(s.objects.map(o=>[o.id,o.label]))
  return {nodes:s.objects.filter(o=>o.kind==='node').map(o=>o.label),
    edges:s.objects.filter(o=>o.kind==='edge').map(o=>[name.get(o.start),name.get(o.end)])}
}
async function step(state,reading){
  trace=[]
  try{
    const r=await model.run(runtime,state,reading)
    return {r,log:{calls:r.calls,resolutions:(r.receipts??[]).map(x=>({type:x.type,status:x.status,hint:x.resolution?.hint,resolved:x.resolution?.resolved,rule:x.resolution?.rule,reason:x.resolution?.reason,overrode:x.resolution?.overrode})),issues:(r.receipts??[]).filter(x=>x.issue).map(x=>[x.type,x.issue]),
      error:r.error,interrupted:r.interrupted,response:r.response,trace}}
  }catch(e){return {r:{error:e.message,session:state},log:{failure:e.message,trace}}}
}
const rows=[]
for(const q of cases){
  const read=await aligned(q.text)
  const reading=sentences(read.syntax,read.sourceOrder)
  const parts=project(reading).parts
  const row={id:q.id,group:q.group,text:q.text,sop:read.syntax,parts:parts.map(p=>p.map(words).join(' | ')),arms:{}}
  for(const arm of ['split','whole','forget','ready']){
    let state=start(initial(arm==='ready'?q.nodes.map(n=>[n,'grey']):[]))
    const steps=[]
    const list=arm==='whole'||arm==='ready'||parts.length<2?[reading]:parts
    for(const part of list){
      const input=list.length>1?Object.assign([],part,{completeReading:reading}):part
      const given=arm==='forget'&&steps.length?{...start(state.scene),focus:state.focus}:state
      const {r,log}=await step(given,input)
      steps.push(log)
      if(!r.error&&!r.cancelled)state=r.session
    }
    row.arms[arm]={steps,...view(state.scene)}
  }
  rows.push(row)
  console.log(q.id,parts.length,JSON.stringify(row.arms.split.nodes),JSON.stringify(row.arms.split.edges))
}
writeFileSync(out,JSON.stringify({stem,readerId,actualBundle,rows},null,1),{flag:'wx'})
await model.close?.();await runtime.lib.close();await close()
