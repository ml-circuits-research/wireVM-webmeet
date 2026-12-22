// Replay authored requests with the actual typed decision prefix and both speakers.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {openModel} from '../../../models/common/release.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {load,file,mk,put,digest,render} from '../backward31/core.mjs'
const root='subscription/stories/'
const exclusion=readFileSync(new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/stories35/exclude.json',import.meta.url),'utf8')
assert.equal(digest(exclusion),'8225b2c4f5b2f59e460abe7f070fb83b3449392ba4f04ba5a00f3a7e07ecc19a')
const seen=new Set(JSON.parse(exclusion))
const overlap=s=>seen.has(digest(s.trim().replace(/\s+/gu,' ').toLowerCase()))
const boards=load(root+'boards.jsonl')
const inputs=load(root+'inputs.jsonl')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
async function decode(i){
 const board=boards[i]
 const {id,turns}=board
 const writer=load(root+'part-'+i+'.jsonl')[0]
 const report={id,i,readerHash,exclusion:digest(exclusion),author:writer.request,length:turns.length,records:[]}
 try{
  assert.equal(inputs[i].ids[0],id)
  assert.equal(writer.request,digest(inputs[i].body))
  if(writer.error)throw Error(writer.error)
  const messages=writer.output[0].requests
  assert.equal(messages.length,turns.length)
  assert(messages.every(s=>typeof s==='string'&&s.trim()))
  if(messages.some(overlap))throw Error('Excluded story request')
  let state=start(turns[0].scene)
  for(const [j,t] of turns.entries()){
    assert.deepEqual(state.scene,t.scene)
    const say=messages[j]
    const syntax=await readReply(say)
    const tx=request(active,state,sentences(syntax))
    const targets=[]
    for(const call of t.calls){
      targets.push(wireTarget(cfg,tx.enc,call))
      await tx.step(call)
    }
    targets.push(wireTarget(cfg,tx.enc,null))
    const e=await active.remember({...tx.finish(),observations:tx.observations,calls:t.calls})
    assert(!e.session.pending)
    assert.deepEqual(e.session.scene,t.goal)
    assert.equal(e.session.transcript.length,j+1)
    const reply=e.presentation.text
    assert(reply&&e.replySyntax)
    report.records.push({id:t.id,turn:j,parent:id,focus:state.focus,say,syntax,reply,replySyntax:e.replySyntax,
      context:tx.enc.context,targets:digest(targets),before:digest(t.scene),after:digest(e.session.scene)})
    state=e.session
  }
 }catch(e){report.error=String(e.message).slice(0,320)}
 return report
}
mk(root+'replay')
const todo=new Set(inputs.map(t=>t.i))
try{
 while(todo.size){
  let done=0
  for(const i of todo){
    if(!existsSync(file(root+'part-'+i+'.jsonl')))continue
    const key=root+'replay/'+i+'.json'
    if(process.argv.includes('--check')){
      assert.deepEqual(JSON.parse(JSON.stringify(await decode(i))),load(key)[0])
    }else if(!existsSync(file(key))){
      const result=await decode(i)
      console.log(i,result.records.length,result.length,result.error??'')
      put(key,[result])
    }
    done++
    todo.delete(i)
  }
  if(!done)await wait(2000)
 }
}finally{await closeReader();await runtime.lib.close()}
