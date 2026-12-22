// Training-only intervention on the annotated source role, holding the message,
// parent, sibling, initial board, final edit and final board fixed.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,load,literal} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const root=new URL('../../../',import.meta.url)
function save(base,name,body){
  const dir=new URL(base+'/',root)
  mkdirSync(dir,{recursive:true})
  const path=new URL(name,dir)
  if(!existsSync(path))writeFileSync(path,body,{flag:'wx'})
  assert.equal(digest(readFileSync(path,'utf8')),digest(body),name)
  return digest(body)
}
const jsonl=q=>q.map(r=>JSON.stringify(r)).join('\n')+'\n'
const out='runs/find39',report='tests/lineage/simulation/find39'
const raw=readFileSync(new URL('runs/balanced34/scene.jsonl',root),'utf8')
const base=raw.trimEnd().split('\n').map(JSON.parse)
const original=new Map(load('subscription/balanced/accepted.jsonl').map(q=>[q.id,q]))
assert.equal(base.length,3309)
assert.equal(base.filter(r=>original.has(r.id)).length,original.size)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const config=active.lib.config
const rows=[],joint=[],ledger=[],counts={}
const count=(k,v)=>{const m=counts[k]??={};m[v]=(m[v]??0)+1}
const outcome=tx=>tx.observations.find(w=>w.type==='draw.outcome')
const find=query=>({type:'tool.draw-find',args:{query}})
const verify=(tx,item)=>wireTarget(config,tx.enc,item)
async function inspect(r,log){
  const [edit]=r.calls
  assert.equal(r.calls.length,1)
  assert(!r.history.length&&!r.focus)
  const slot=edit.type==='tool.draw-arrow'?'from':'target'
  const id=edit.args[slot],o=r.scene.objects.find(n=>n.id===id)
  assert(o&&o.kind==='node')
  const syntax=sentences(r.syntax)
  const open=()=>request(active,start(r.scene),syntax)
  const tx=open()
  Object.assign(log,{slot,idTarget:id,operation:edit.type})
  if(r.how==='position'){
    // Check every available current literal against the real tool. It only
    // searches labels and colours. A coincidental singleton cannot certify rank.
    log.attempts=[]
    for(const w of tx.inputWires.filter(w=>w.type==='vm.value')){
      const attempt=open(),item=find(w.id)
      verify(attempt,item)
      await attempt.step(item)
      const got=outcome(attempt)
      log.attempts.push({query:w.id,status:get(got,'status'),objects:all(got,'object')})
    }
    log.mentionedByCoincidence=log.attempts.some(t=>t.objects.length===1&&t.objects[0]===id)
    log.result='no rank argument'
    return r
  }
  const literalValue=r.how==='property'?o.colour:o.label
  const call=find(literal(literalValue))
  log.query=call.args.query
  if(!tx.enc.handles.includes(call.args.query)){
    log.result='no exact literal'
    return r
  }
  const targets=[verify(tx,call)]
  await tx.step(call)
  const answer=outcome(tx)
  log.finding={type:answer.type,id:answer.id,objects:all(answer,'object'),status:get(answer,'status')}
  if(log.finding.objects.length!==1||log.finding.objects[0]!==id){
    log.result='not a unique match'
    return r
  }
  // The outcome is evidence. The learned policy must still point to a node.
  assert.throws(()=>verify(tx,{type:edit.type,args:{...edit.args,[slot]:answer.id}}),/Unreachable pointer/)
  log.outcomeDirectlyUsable=false
  targets.push(verify(tx,edit))
  await tx.step(edit)
  targets.push(verify(tx,null))
  const calls=[call,edit]
  const committed=await active.remember({...tx.finish(),observations:tx.observations,calls})
  assert.deepEqual(committed.session.scene,r.after)
  assert.equal(committed.presentation.text,r.reply)
  assert(committed.replySyntax)
  log.result='found before edit'
  log.effect=digest(committed.session.scene)
  return {...r,calls,replySyntax:committed.replySyntax,targets}
}
try{
  for(const r of base){
    assert.equal(r.split,'train')
    if(!original.has(r.id)||r.how==='creation'){
      rows.push(r)
      joint.push(r)
      continue
    }
    const reference=original.get(r.id)
    assert.deepEqual({...r,parent:reference.parent},reference)
    assert(['property','position','name'].includes(r.how))
    const item={id:r.id,how:r.how,parent:r.parent}
    const change=await inspect(r,item)
    count(r.how,item.result)
    ledger.push(item)
    rows.push(r.how==='property'?change:r)
    joint.push(change)
    if(ledger.length%200===0)console.log(ledger.length,counts)
  }
  const reportData={menu:config.dataset,base:digest(raw),rows:base.length,counts,
    positionSearches:ledger.reduce((n,r)=>n+(r.attempts?.length??0),0),
    incidental:ledger.filter(r=>r.mentionedByCoincidence).length,
    audit:save(report,'paired.jsonl',jsonl(ledger)),
    colour:save(out,'scene.jsonl',jsonl(rows)),combined:save(out,'names.jsonl',jsonl(joint))}
  save(report,'paired.json',JSON.stringify(reportData,null,2)+'\n')
  console.log(reportData)
}finally{await closeReader();await runtime.lib.close()}
