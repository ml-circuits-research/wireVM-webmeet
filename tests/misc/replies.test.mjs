import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {registry} from '../../wireVMTools/common/registry.mjs'
import {support} from '../../wireVMTools/index.mjs'
import misc from '../../wireVMTools/misc/index.mjs'
import diagram from '../../wireVMTools/diagram/index.mjs'
import profiling from '../../wireVMTools/profiling/index.mjs'
import knowledge from '../../wireVMTools/knowledge/index.mjs'
import {applyProfile} from '../../wireVMTools/common/profile.mjs'
import {expandedRequest} from '../../wireVMTools/common/request.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wirePolicy} from '../../models/apiLLM/single.mjs'

test('misc can be removed without changing checkpoint indices or allowing disabled calls',async()=>{
  const full=registry([diagram,profiling,knowledge,misc])
  const {runtime}=await openModel('toolVSS',{weights:false})
  const {runtime:all}=await openModel('toolVSS',{weights:false,tools:full})
  assert.deepEqual(runtime.lib.config.ops,all.lib.config.ops)
  for(const type of all.lib.config.ops.slice(1))assert.ok(full.owner(type),type)
  assert.equal(support.owner('tool.dialog-report'),'profiling')
  assert.equal(support.owner('tool.knowledge-find'),'knowledge')
  assert.throws(()=>runtime.host.tools.check('tool.dialog-reply'),/outside/)
  const active=applyProfile(runtime)
  assert.doesNotMatch(wirePolicy(active),/tool\.dialog-reply/)
  assert.match(wirePolicy(applyProfile(all)),/tool\.dialog-reply/)
  assert.throws(()=>registry([diagram,diagram]),/duplicate/)
  assert.throws(()=>registry([diagram,{name:'other',owns:()=>true}]).owner('tool.draw-count'),/Ambiguous/)
})

test('catalogue replies run only with misc and do not add profile facts',async()=>{
  const {runtime}=await openModel('wireVSS',{weights:false,tools:registry([diagram,profiling,knowledge,misc])})
  const state=start(initial([]))
  const tx=expandedRequest(applyProfile(runtime),state,[],'')
  await tx.step({type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}})
  const result=tx.finish()
  assert.ok(runtime.host.replies.ack.some(item=>item.text===result.response))
  assert.deepEqual(result.session.world.journal,[])
  await runtime.lib.close()
})
