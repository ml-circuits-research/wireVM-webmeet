import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {strategyNames,openStrategy} from '../../models/index.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../wireVMTools/common/state.mjs'

const fixture=JSON.parse(readFileSync(new URL('../common/capability-readings.json',import.meta.url)))
const text='How many legs do cats have?'
// wireVSA and textVSA have no archive of the first editor; their calls are tested in written-call.test.mjs and textvsa.test.mjs.
for(const mode of strategyNames.filter(m=>!['wireVSA','textVSA'].includes(m)))test(mode+' proposes a sourced answer through the same run interface',async t=>{
  const replies=['@t1 tool.knowledge-find query=$literal.cats source=$knowledge.general',
    '@t2 tool.knowledge-get batch=$batch.t1 field=$kb.legs direction=$direction.value','STOP']
  const client={provider:'mock',model:'fixture',async completeWire(){
    assert.equal(mode,'apiLLM')
    assert.ok(replies.length)
    return {raw:replies.shift(),usage:{requests:1,inputTokens:10,outputTokens:1}}
  }}
  const {runtime,model}=await openModel(mode,{client,api:{model:'fixture'}})
  t.after(()=>runtime.lib.close())
  assert.equal(model.mode,mode)
  const state=start(initial([])),before=dump(runtime.host,state)
  const result=await model.run(runtime,state,sentences(fixture[text]),text)
  assert.equal(result.error,undefined)
  assert.match(result.response,/^4 \[hand-core 1\]/)
  assert.equal(result.session.index,2)
  assert.equal(dump(runtime.host,state),before)
  assert.equal(replies.length,mode==='apiLLM'?0:3)
})
test('model archives cannot be interchanged',async()=>{
  const {runtime}=await openModel('toolVSS',{weights:false})
  await assert.rejects(openStrategy('toolVSS',{runtime,item:manifest.active.toolVSS,
    load:key=>asset(key.endsWith('.zip')?manifest.active.wireVSS.name+'.zip':key)}),/Unexpected model/)
})
test('API use requires explicit configuration',async()=>{
  await assert.rejects(openModel('apiLLM'),/API settings/)
})
