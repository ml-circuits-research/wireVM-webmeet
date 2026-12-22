// Offline training replay. The second program is compiled only from the blind
// annotator's typed fields. No visitor wording reaches that conversion.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {digest,load,call,nodes} from '../backward31/core.mjs'
import {visible} from '../stories35/check.mjs'
import {first,plans,byPlan,planHash,snapshot,save,folder,receipts} from './common.mjs'

const round=Number(process.argv[2])
assert([36,37].includes(round))
const root=folder('writer',round)
const variants=load(root+'variants.jsonl')
const previous=round===36?[]:load(first+'verification.jsonl').filter(q=>q.accepted)
const readers=receipts('reader',round)
assert.equal(variants.filter(q=>!q.error).length,readers.size)
const normalize=s=>s.trim().replace(/\s+/gu,' ').toLowerCase()
const used=new Set(previous.map(q=>q.normalized))
const memberships=new Map()
const siblings=new Map()
for(const q of variants){
  if(q.error)continue
  const stamp=digest(normalize(q.say))
  if(!memberships.has(stamp))memberships.set(stamp,new Set())
  memberships.get(stamp).add(q.parent)
  const check=readers.get(q.id)
  if(!siblings.has(check.i))siblings.set(check.i,new Set())
  assert(!siblings.get(check.i).has(q.parent))
  siblings.get(check.i).add(q.parent)
  assert.deepEqual(check.prompt,{key:check.key,board:snapshot(byPlan.get(q.parent).scene),request:q.say})
}

const reference=v=>{
  assert(['name','position','property','pronoun','mixed','other'].includes(v),'Unknown reference field')
  return v
}
function typed(scene,changes){
  assert(Array.isArray(changes)&&changes.length,'Missing edit list')
  const row=nodes(scene)
  const object=pos=>{
    assert(Number.isInteger(pos)&&row[pos-1],'Invalid starting position')
    return row[pos-1]
  }
  const calls=[],references=[]
  for(const change of changes){
    assert(Array.isArray(change),'Expected change tuple')
    const [field,i,value,by,toBy]=change
    assert.equal(change.length,field==='arrow'?5:4,'Wrong tuple width')
    const o=object(i)
    if(field==='arrow'){
      calls.push(call(o,'arrow',object(value)))
      references.push([reference(by),reference(toBy)])
    }else if(field==='size'){
      assert(Number.isSafeInteger(value)&&value!==0&&Math.abs(value)<=2,'Not a one or two step size change')
      for(let r=0;r<Math.abs(value);r++){
        calls.push(call(o,'size',value>0?'large':'small'))
        references.push([reference(by)])
      }
    }else{
      assert(['colour','shape','rename'].includes(field),'Unknown typed field')
      assert(typeof value==='string'&&value.trim(),'Empty typed value')
      calls.push(call(o,field,value))
      references.push([reference(by)])
    }
  }
  return {calls,references}
}
const ordering=call=>JSON.stringify([call.type,Object.entries(call.args).sort()])
const unordered=calls=>calls.map(ordering).sort()

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
async function execute(scene,syntax,calls){
  const tx=request(active,start(scene),sentences(syntax))
  const targets=[]
  for(const c of calls){
    targets.push(wireTarget(cfg,tx.enc,c))
    await tx.step(c)
  }
  targets.push(wireTarget(cfg,tx.enc,null))
  const result=await active.remember({...tx.finish(),observations:tx.observations,calls})
  assert(!result.session.pending&&result.presentation.text&&result.replySyntax,'Missing committed answer')
  return {after:result.session.scene,reply:result.presentation.text,replySyntax:result.replySyntax,targets}
}
const reports=[]
const accepted=[]
const alternatives=[]
const count=(a,k)=>a.reduce((s,q)=>{s[q[k]]=(s[q[k]]??0)+1;return s},{})
try{
  for(const q of variants){
    const p=byPlan.get(q.parent)
    assert.equal(q.split,'train')
    const report={id:q.id,parent:q.parent,requestedStyle:q.requestedStyle,writer:q.author,readerHash,menu:cfg.dataset,
      accepted:false,stage:'writer'}
    reports.push(report)
    try{
      if(q.error)throw Error(q.error)
      const reader=readers.get(q.id)
      Object.assign(report,{normalized:digest(normalize(q.say)),reader:reader.digest,readerPacket:reader.i,
        readerKey:reader.key,readerModel:reader.model})
      report.stage='duplicate'
      assert.equal(memberships.get(report.normalized).size,1,'Conflicting training assignments')
      assert(!used.has(report.normalized),'Previously admitted statement')
      report.stage='reader'
      if(reader.error)throw Error(reader.error)
      assert(reader.value?.clear===true,'Reader found ambiguity')
      assert.equal(typeof reader.value.ordered,'boolean','No order judgment')
      const blind=typed(p.scene,reader.value.changes)
      report.ordered=reader.value.ordered
      report.references=blind.references
      report.blindCalls=blind.calls
      report.identicalOrder=equal(blind.calls,p.calls)
      report.sameEdits=equal(unordered(blind.calls),unordered(p.calls))
      report.stage='reading'
      const syntax=await readReply(q.say)
      report.syntax=digest(syntax)
      report.stage='blindExecution'
      const trial=await execute(p.scene,syntax,blind.calls)
      report.blindState=digest(trial.after)
      report.identicalState=equal(trial.after,p.goal)
      report.visible=equal(visible(trial.after),visible(p.goal))
      report.stage='agreement'
      assert(report.sameEdits&&report.visible,'Edits or board differ from the intended outcome')
      assert(!report.ordered||report.identicalOrder,'User requires a different order')
      report.stage='replay'
      const result=await execute(p.scene,syntax,p.calls)
      assert(equal(result.after,p.goal),'Canonical state mismatch')
      const row={id:q.id,parent:q.parent,split:'train',writer:'opus',round,requestedStyle:q.requestedStyle,
        writerModel:q.writerModel,readerModel:reader.model,readerOrdered:report.ordered,
        readerReferences:blind.references,readerOrderMatches:report.identicalOrder,
        say:q.say,scene:p.scene,focus:'',history:[],syntax,calls:p.calls,...result}
      if(!report.identicalOrder)alternatives.push({id:q.id,parent:q.parent,calls:blind.calls,...trial})
      accepted.push(row)
      used.add(report.normalized)
      Object.assign(report,{accepted:true,stage:'accepted',record:digest(row)})
    }catch(error){
      report.error=String(error.message).split('\n')[0].slice(0,240)
    }
  }
}finally{await closeReader();await runtime.lib.close()}
save(root+'verification.jsonl',reports)
if(accepted.length)save(root+'admitted.jsonl',accepted)
if(alternatives.length)save(root+'alternate-order.jsonl',alternatives)
const summary={round,planHash,readings:readers.size,attempts:variants.length,
  accepted:accepted.length,retainedOrderAlternatives:alternatives.length,
  groups:plans.length,stage:count(reports,'stage'),errors:count(reports.filter(q=>!q.accepted),'error')}
save(root+'summary.json',[summary])
console.log(summary)
