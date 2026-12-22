// Offline replay of existing training splits. The opening always predates the labelled reply.
import {createInterface} from 'node:readline'
import {assert,read,lines,root,workspace,audit,digest,hash,join,readFile} from '../profile31/common.mjs'
import {opened} from '../profile31/feature.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences,pair,translator} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'

const {runtime}=await openModel(process.argv[2],{weights:false,observer:'typed'})
runtime.inputCondition='input1'
const available=[...policyConfig.bank]
const active=await policy(runtime,'frozen',available)
const convert=translator(runtime.lib)
const codec=encoder(active)
const rows=[]
const board=state=>hash([state.scene,state.interviewView])
const log=console.log
async function replay(state,syntax,calls,category,key,text){
  const tx=request(active,state,sentences(syntax))
  assert.equal(tx.enc.context.condition,'input1')
  const targets=[]
  for(const call of calls){
    targets.push(wireTarget(active.lib.config,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(active.lib.config,tx.enc,null))
  const result=await active.remember({...tx.finish(),calls,observations:tx.observations})
  const trace={category,key,message:digest(text),input:digest(syntax),before:board(state),
    after:board(result.session),labels:hash(calls),reply:hash(result.response??'')}
  return {enc:tx.enc,targets,result,trace}
}

const dir=root('train')
const prior=await read(join(audit,'toolVSS-packed.json'))
const other=await read(join(audit,'wireVSS-packed.json'))
assert.deepEqual(prior.decisions,other.decisions)
for(const [k,sha] of Object.entries(prior.inputs))assert.equal(digest(await readFile(join(dir,k+'.json'))),sha)
const {result}=await read(join(dir,'replies.json'))
const {records}=await read(join(dir,'syntax.json'))
for(const [i,r] of result.entries()){
  const d=prior.decisions[i]
  const t=records[i]
  assert(r.split==='train'&&t.key===r.key&&d.key===r.key)
  if(!d.accepted)continue
  const category=r.axis?d.kind:r.category==='drawing'?'node':'social'
  const state=opened(active.interview,available,r)
  const step=await replay(state,t.syntax,d.calls,category,r.key,r.say)
  assert.equal(step.result.response,d.response)
  if(r.axis)assert.equal(step.result.session.interviewView.questions[0].prompt,r.question)
  rows.push(step)
}
assert.equal(rows.length,prior.training)

const lock=await read(join(audit,'../fit31/overlap.json'))
const path=join(workspace,'sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl')
assert.equal(digest(await readFile(path)),lock.accepted)
available.splice(0,available.length,...policyConfig.bank)
for(const row of await lines(path)){
  assert.equal(row.split,'train')
  if(lock.excludeParents.includes(row.parent))continue
  const first=row.history[0]??row
  let state={...start(first.scene),focus:first.focus??''}
  for(const turn of [...row.history,row]){
    assert.deepEqual(state.scene,turn.scene)
    assert.equal(state.focus,turn.focus??'')
    const step=await replay(state,turn.syntax,turn.calls,'backward',row.id,turn.say)
    assert.deepEqual(step.result.session.scene,turn.after)
    assert(turn.reply===step.result.presentation.text||turn.reply===step.result.response)
    state=step.result.session
    if(turn===row)rows.push(step)
  }
}
assert.equal(rows.length,prior.training+846)
log(JSON.stringify({...codec.header,training:rows.length,source:lock.accepted}))
function send(items){
  log(JSON.stringify({...codec.encode(items),currentValues:items.map(t=>t.trace)}))
}
try{
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds){log(JSON.stringify(codec.atoms(q.seeds)));continue}
    if(q.slice){send(rows.slice(...q.slice));continue}
    const items=[]
    const key=r=>[r.source,r.session,r.turn].join('/')
    if(q.editor){
      const turns=[]
      const status=pair(runtime.host,runtime.lib,convert,q.editor,({row,current,translated})=>{
        assert.equal(row.split,'train')
        if(row.example!=='context')turns.push({row,current,translated})
      })
      assert(!status.failed)
      for(const {row,current,translated} of turns)
        items.push(await replay(current,row.syntax,translated,'rehearsal',key(row),row.text))
    }else{
      let current=start(initial([]))
      for(const row of q.session){
        assert.equal(row.split,'train')
        const item=await replay(current,row.syntax,parseProgram(row.calls),
          q.extra?'knowledge':'rehearsal',key(row),row.text)
        assert.equal(item.result.response,row.expected)
        items.push(item)
        current=item.result.session
      }
    }
    send(items)
  }
}finally{await runtime.lib.close()}
