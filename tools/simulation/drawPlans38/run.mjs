// Mechanical typed witness census. No user text, language model or policy weights.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {render,verifyImage} from '../../../wireVMTools/diagram/svg.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {digest} from '../backward31/core.mjs'
import {enumerate,width,contract,lineage,menu,classes,catalog} from './menu.mjs'
import {specimen,tool} from './world.mjs'

const out=process.argv[2]?resolve(process.argv[2]):new URL('drawPlans38/',lineage).pathname
mkdirSync(out,{recursive:true})
const save=(name,data,z=false)=>{
  const path=resolve(out,name)
  const source=Array.isArray(data)?data.map(x=>JSON.stringify(x)).join('\n')+'\n':JSON.stringify(data,null,2)+'\n'
  if(!existsSync(path))writeFileSync(path,z?gzipSync(source,{level:9}):source,{flag:'wx'})
  const read=readFileSync(path)
  assert.equal(digest((z?gunzipSync(read):read).toString()),digest(source),name)
  return digest(source)
}
const cfg={...menu,classes,public:catalog}
assert.equal(catalog.length,menu.constants)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const c=runtime.host
function replay(state,provided,execute){
  const result={calls:[],stages:[],ok:false}
  let stage='begin'
  try{
    const tx=begin(c,runtime.parse,state,[],provided)
    const enc=encodeCircuit(cfg,tx.state,tx.inputs)
    function step(call){
      stage='pointers'
      result.calls.push(call)
      const target=wireTarget(cfg,enc,call)
      const types=target.slice(2).filter(i=>i>=0).map(i=>classes[enc.types[i]])
      stage='step'
      const events=tx.step(call)
      result.stages.push({types,events:events.map(w=>w.type)})
      assert.equal(events[0].type,call.type)
      enc.add(events)
      return events.find(w=>w.type==='draw.selection')?.id
    }
    execute(step)
    stage='finish'
    const txResult=tx.finish()
    const {scene,focus,pending}=txResult.session
    Object.assign(result,{ok:true,goal:scene,focus,pending,reply:txResult.response,
      image:txResult.svg?digest(txResult.svg):null})
    return {result,session:txResult.session}
  }catch(error){
    return {result:{...result,failed:stage,reason:error.message}}
  }
}
const selectOut=new Set(['tool.draw-all','tool.draw-pair','tool.draw-include'])
function witness(item,row){
  const {scene,history,provided,call,selection}=item
  verifyImage(c,scene,render(c,scene))
  let state=start(scene)
  for(const turn of history){
    const {result,session}=replay(state,turn.provided,step=>turn.calls.forEach(step))
    assert(result.ok,result.reason)
    Object.assign(turn,{reply:result.reply,goal:result.goal,focus:result.focus,pending:result.pending})
    state=session
  }
  const direct=replay(state,provided,step=>step(call)).result
  const preliminary=selectOut.has(call.type)
  if(direct.stages.length)assert.deepEqual(direct.stages[0].types,row.types)
  let composed
  if(selection||preliminary){
    composed=replay(state,provided.filter(w=>w.type!=='draw.selection'),step=>{
      const q=structuredClone(call)
      if(selection){
        const [first,second]=selection.members
        const selected=step(selection.scope==='all'?tool('all',{revision:'rev'}):tool('pair',{first,second}))
        q.args[q.type==='tool.draw-include'?'selection':'members']=selected
      }
      const members=step(q)
      if(preliminary)step(tool('layout',{members,axis:'p.row'}))
    }).result
    if(composed.ok&&direct.ok)assert.deepEqual(composed.goal,direct.goal)
  }
  const accepted=composed?.ok??direct.ok
  const form=accepted?(composed?'composition':history.length?'prior-turn':'single'):'rejected'
  return {...item,before:{scene:state.scene,focus:state.focus,pending:state.pending},direct,composed,form}
}
const count=(a,k,n=1)=>a[k]=(a[k]??0)+n
try{
  const census=enumerate(c)
  const frozen=save('plans.jsonl',census)
  const ledger=[],entries=[],seen=new Set(),outcomes={},operations={}
  const aggregate={}
  for(const row of census){
    const worlds=[],errors={},forms={}
    const attempts=Array.from({length:row.constraint?0:width},(_,i)=>i)
    for(const i of attempts){
      const item=witness(specimen(c,row,i),row)
      // Retain an overlapping placement, then try the same writing brief on one new world.
      if(i<width&&row.op==='tool.draw-place'&&item.direct.failed==='finish')attempts.push(i+width)
      const stamp=digest(item.scene)
      assert(!seen.has(stamp))
      seen.add(stamp)
      worlds.push({id:item.id,form:item.form,scene:stamp})
      for(const [style,t] of [['direct',item.direct],['composed',item.composed]]){
        if(t&&!t.ok)count(errors,style+'/'+t.failed+'/'+t.reason)
      }
      entries.push(item)
      count(forms,item.form)
      count(outcomes,item.form)
      count(operations[row.op]??={},item.form)
    }
    const valid=worlds.filter(w=>w.form!=='rejected').length
    const disposition=row.constraint?'abstract':valid===width?'complete':valid?'partial':'rejected'
    count(aggregate,disposition)
    ledger.push({...row,worlds,valid,forms,disposition,errors})
    if(ledger.length%100===0)console.log(ledger.length,entries.length,outcomes)
  }
  const rows=save('rows.jsonl',ledger),witnesses=save('witnesses.jsonl.gz',entries,true)
  const keys=[...new Set(census.map(r=>r.key))]
  const typed=keys.map(key=>{
    const members=ledger.filter(r=>r.key===key)
    const valid=members.reduce((n,r)=>n+r.valid,0)
    return {key,op:members[0].op,rows:members.length,worlds:members.reduce((n,r)=>n+r.worlds.length,0),
      valid,solo:members.reduce((n,r)=>n+(r.forms.single??0),0),constraint:members[0].constraint}
  })
  const summary={contract,frozen,width,rows,witnesses,operations,signatures:keys.length,
    supported:typed.filter(t=>t.valid>0).length,facets:ledger.length,aggregate,worlds:entries.length,outcomes,typed}
  save('summary.json',summary)
  console.log(summary.signatures,summary.supported,summary.aggregate,summary.outcomes)
}finally{await runtime.lib.close()}
