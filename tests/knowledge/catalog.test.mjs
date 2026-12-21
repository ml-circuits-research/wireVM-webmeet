import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runtime} from '../common/fixture.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {request,evidence} from '../../wireVMTools/common/inference.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../wireVMTools/common/state.mjs'
import {asset} from '../../models/common/release.mjs'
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
