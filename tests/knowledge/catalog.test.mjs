import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runtime} from '../common/fixture.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {request,evidence} from '../../wireVMTools/common/inference.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../wireVMTools/common/state.mjs'
import {sentence} from '../../wireVMTools/knowledge/sentences.mjs'
import {asset,openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {verified} from '../../wireVMTools/common/knowledge-context.mjs'

const readings=JSON.parse(readFileSync(new URL('../common/capability-readings.json',import.meta.url)))
const text='How many legs do cats have?'
const find={type:'tool.knowledge-find',args:{query:'literal.cats',source:'knowledge.general'}}
const get={type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.legs',direction:'direction.value'}}
const run=(state,...calls)=>request(runtime,state,sentences(readings[text]),text).predict({begin:()=>()=>calls.shift()})

test('public answers cite a real record and keep personal memory empty',async()=>{
  const result=await run(start(initial([])),find,get)
  assert.match(result.response,/^4 \[hand-core 1\]/)
  assert.ok(evidence(result).some(source=>source.includes('hand-core')))
  assert.deepEqual(result.session.world.journal,[])
})
test('an unavailable batch cannot supply evidence',async()=>{
  const state=start(initial([])),before=dump(runtime.host,state)
  const result=await run(state,get)
  assert.ok(result.error)
  assert.equal(dump(runtime.host,result.session),before)
})
test('tampering with a catalog file fails verification',async()=>{
  const data=await asset('knowledge/catalog.json')
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',data)).toString('hex')
  new Uint8Array(data)[0]^=1
  await assert.rejects(verified(data,hash))
})
test('the reply is a sentence and the answer wire keeps the values',async()=>{
  const {observations}=await run(start(initial([])),find,get),wires=new Map(observations.map(w=>[w.id,w]))
  const answer=observations.find(w=>w.type==='knowledge.answer')
  assert.equal(sentence(answer,wires),'A cat has 4 legs.')
  assert.equal(sentence(answer,new Map()),null)
})
test('a lookup with nothing on record says so and is no failure',async()=>{
  const {runtime:page}=await openModel('wireVSS',{weights:false,observer:'typed'})
  Object.assign(page.host,{partialResults:true,composeKnowledge:true})
  const active=await policy(page,'frozen')
  after(()=>page.lib.close())
  const calls=[{...find,args:{...find.args,source:'knowledge.places'}}]
  const result=await request(active,start(initial([])),sentences(readings[text]),text).predict({begin:()=>()=>calls.shift()})
  assert.equal(result.error,undefined)
  assert.equal(result.response,'I have nothing on record about “cats”.')
  assert.deepEqual(result.receipts.map(r=>[r.status,r.description]),[['done','I have nothing on record about “cats”.']])
})
