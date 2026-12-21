import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdir,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openModel,dataset} from '../models/release.mjs'
import {registry} from '../wireVMTools/common/registry.mjs'
import {support} from '../wireVMTools/index.mjs'
import misc from '../wireVMTools/misc/index.mjs'
import diagram from '../wireVMTools/diagram/index.mjs'
import profiling from '../wireVMTools/profiling/index.mjs'
import knowledge from '../wireVMTools/knowledge/index.mjs'
import {applyProfile} from '../wireVMTools/common/profile.mjs'
import {expandedRequest} from '../wireVMTools/common/request.mjs'
import {initial,start} from '../wireVMTools/diagram/scene.mjs'
import {openState,clock} from '../wireVMTools/common/state.mjs'
import {wire,ref,str,atom} from '../wireVMTools/common/wires.mjs'
import {checkDeclaredEffect} from '../wireVMTools/common/tool-contract.mjs'
import {functionsFor} from '../models/apiLLM/engine.mjs'
import {wirePolicy} from '../models/apiLLM/single.mjs'

const categories=['common','diagram','knowledge','misc','profiling']
const root=join(import.meta.dirname,'../wireVMTools')
test('all four trees use the same modules, with portable executors',async()=>{
  for(const dir of [root,...['datasets','schemas','worlds'].map(d=>join(dataset,d))]){
    const folders=(await readdir(dir,{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name)
    for(const name of categories)assert.ok(folders.includes(name),name)
    assert.deepEqual(folders.sort(),(await readdir(root,{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name).sort())
  }
  for(const key of await readdir(root,{recursive:true})){
    assert.doesNotMatch(key,/\.py$/)
    if(key.endsWith('.mjs'))assert.doesNotMatch(await readFile(join(root,key),'utf8'),/['"]node:|\bprocess\./)
  }
})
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

test('a new read-only category can declare and execute its own operation through the API transaction',async()=>{
  const type='tool.counter-size'
  const contract={name:'counter',ops:[type],fields:{[type]:{}},bases:{[type]:[type,'tool.call']},
    effects:{[type]:{must:['vm.result'],many:[],may:[],writes:[]}},producers:[],constants:[],scopes:{}}
  function wrap({host,lib},state,reading,text,base){
    let receipt
    return {...base,step(item){
      if(item.type!==type)return base.step(item)
      assert.equal(base.published.length,0)
      const call=wire('t1',type)
      receipt=wire('size','vm.result',ref('by',call.id),atom('status','answer'),str('text',String(state.scene.objects.length)))
      const events=[call,receipt]
      checkDeclaredEffect(lib,events,new Map(events.map(w=>[w.id,w])))
      base.published.push(...events)
    },finish(){
      if(!receipt)return base.finish()
      const session={...state,index:state.index+2}
      session.current=openState(host,state).replace('clock',[clock(session)])
      return {session,response:receipt.slots.at(-1)[2]}
    }}
  }
  const tools=registry([diagram,profiling,{name:'counter',extensions:[{contract,wrap}]}])
  const {runtime}=await openModel('wireVSS',{weights:false,tools})
  const api=applyProfile(runtime)
  assert.equal(functionsFor(api).names.get('counter_size'),type)
  assert.ok(!api.lib.config.ops.includes('tool.knowledge-get'))
  assert.ok(!runtime.lib.config.ops.includes(type))
  const state=start(initial([['Site','blue']]))
  const tx=expandedRequest(api,state,[],'')
  await tx.step({type,args:{}})
  assert.equal(tx.finish().response,'1')
  assert.equal(state.index,0)
  await assert.rejects(tx.step({type,args:{}}),/Inactive/)
})
