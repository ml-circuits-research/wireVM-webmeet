// Pack only verified training examples. Never feed a visitor sheet to the model.
import {createInterface} from 'node:readline'
import {assert,root,read,join,digest,readFile} from './common.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences,pair,translator} from '../../../models/common/training/translate.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy,observer} from '../arms.mjs'
import {opened,activeGroup,crossing} from './feature.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {ask} from '../../interview/observations.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
const mode=process.argv[2]
const {runtime}=await openModel(mode,{weights:false,observer:observer('frozen')})
const available=[...policyConfig.bank]
const active=await policy(runtime,'frozen',available)
const config=active.lib.config
const convert=translator(runtime.lib)
const codec=encoder(active)
const dir=root('train')
const files=['manifest','replies','syntax','labels']
const inputs={}
for(const k of files)inputs[k]=digest(await readFile(join(dir,k+'.json')))
const {result}=await read(join(dir,'replies.json'))
const {records}=await read(join(dir,'syntax.json'))
const {labels}=await read(join(dir,'labels.json'))
assert.equal(result.length,392)
const rows=[],decisions=[]
async function one(state,syntax,calls,kind){
  const tx=request(active,state,sentences(syntax))
  const gold=[]
  const group=activeGroup(state)
  const values=tx.enc.currentValues
  const crossed=crossing(values,group,config.bins)
  for(const item of calls){
    gold.push(wireTarget(config,tx.enc,item))
    await tx.step(item)
  }
  gold.push(wireTarget(config,tx.enc,null))
  const done=tx.finish()
  return {enc:tx.enc,targets:gold,kind,values,crossed,done}
}
for(const [i,r] of result.entries()){
  const l=labels[i],t=records[i]
  assert(r.key===l.key&&r.key===t.key&&r.split==='train'&&r.hash===t.input)
  const check={key:r.key,reason:l.reason??l.readerError}
  decisions.push(check)
  if(check.reason)continue
  const state=opened(active.interview,available,r)
  const calls=[]
  if(r.axis){
    assert(l.supported)
    const q=state.interviewView.questions.at(-1)
    calls.push({type:'tool.profile-close',args:{question:q.id,status:'status.answered'}})
    if(l.intended)calls.push({type:'tool.profile-infer',args:{axis:'axis.'+q.axis,score:'score.'+(3+l.intended)}})
    calls.push(ask)
  }else if(r.category==='drawing'){
    calls.push({type:'tool.draw-node',args:{name:'literal.'+handle(r.nodeName)}})
  }else calls.push(ask)
  const kind=r.axis?(l.intended?'direction':'abstain'):'opening'
  try{
    const row=await one(state,t.syntax,calls,kind)
    const {session,interviewQuestion}=row.done
    if(r.category==='drawing'){
      assert.equal(session.scene.objects.length,1)
      assert.equal(session.scene.objects[0].label,r.nodeName)
      assert(!interviewQuestion)
    }else{
      assert(interviewQuestion)
      const view=session.interviewView
      const count=Number(!!l.intended)
      assert.equal(view.observations.length,count)
      if(count)assert.equal(view.observations[0].axis,r.axis)
      assert.equal(view.questions.at(-1).prompt,interviewQuestion)
    }
    check.accepted=true
    check.kind=kind
    check.calls=calls
    check.response=row.done.response
    check.targets=row.targets
    check.group=activeGroup(state)
    rows.push(row)
  }catch(e){check.reason=e.message}
}
assert(rows.length)
const scores=[1,2,3,4,5].map(i=>config.public.findIndex(w=>w.id==='score.'+i))
assert(scores.every(i=>i>=0))
console.log(JSON.stringify({...codec.header,decisions,training:rows.length,scores,inputs}))
function format(items){
  return {...codec.encode(items),currentValues:items.map(r=>({values:r.values,crossed:r.crossed,kind:r.kind}))}
}
try{
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds){console.log(JSON.stringify(codec.atoms(q.seeds)));continue}
    if(q.slice){console.log(JSON.stringify(format(rows.slice(...q.slice))));continue}
    const history=[]
    if(q.editor){
      const steps=[]
      const checked=pair(runtime.host,runtime.lib,convert,q.editor,({row,current,translated})=>{
        assert.equal(row.split,'train')
        if(row.example!=='context')steps.push({row,current,translated})
      })
      if(checked.failed)throw Error(JSON.stringify(checked.failed))
      for(const {row,current,translated} of steps){
        const r=await one(current,row.syntax,translated,'rehearsal')
        // pair already finishes, verifies the reference world and checks each response.
        history.push(r)
      }
    }else{
      let state=start(initial([]))
      for(const t of q.session){
        assert.equal(t.split,'train')
        const r=await one(state,t.syntax,parseProgram(t.calls),'rehearsal')
        assert.equal(r.done.response,t.expected)
        history.push(r)
        state=r.done.session
      }
    }
    console.log(JSON.stringify(format(history)))
  }
}finally{await runtime.lib.close()}
