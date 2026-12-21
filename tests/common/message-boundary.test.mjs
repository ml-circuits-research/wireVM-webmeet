import test from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {support} from '../../wireVMTools/index.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {expandedRequest} from '../../wireVMTools/common/request.mjs'
import {enumerate} from '../../wireVMTools/diagram/bulk/lists.mjs'
import {wire,ref,str} from '../../wireVMTools/common/wires.mjs'
import {sentences} from '../../models/common/training/translate.mjs'

test('no legacy text interpreter is registered with the support assistant',async()=>{
  await assert.rejects(support.openActivity('profiling',()=>assert.fail('attempted asset load')),/unavailable/)
})
test('VSS predictions have no dependency on the raw message',async()=>{
  const message=new Proxy({}, {get(){throw Error('raw message read')}})
  const syntax=sentences('@a syntax.nominal head="Atlas"')
  for(const mode of ['wireVSS','toolVSS']){
    const {runtime,model}=await openModel(mode)
    try{
      assert.equal(model.run.length,3)
      const state=start(initial([]))
      const clean=await model.run(runtime,state,syntax)
      const poisoned=await model.run(runtime,state,syntax,message)
      assert(clean.decisions>0)
      assert.deepEqual(poisoned.calls,clean.calls)
      assert.equal(poisoned.error,clean.error)
      assert.equal(poisoned.response,clean.response)
    }finally{await runtime.lib.close()}
  }
})
test('the API prompt can see text but an extension receives only its transaction and structured inputs',async()=>{
  const {runtime}=await openModel('apiLLM',{weights:false})
  const token='__raw_request_canary__'
  let seen=false
  runtime.tools={...runtime.tools,extensions:[{wrap(...args){
    assert.equal(args.length,5)
    assert.equal(args[3],undefined)
    assert(!JSON.stringify(args[4].inputs).includes(token))
    assert(!Object.hasOwn(args[4],'board'))
    seen=true
    return args[4]
  }}]}
  try{
    const tx=expandedRequest(runtime,start(initial([])),[],token)
    assert(seen&&tx.board.includes(token))
  }finally{await runtime.lib.close()}
})
test('draw-list requires explicit, unambiguous coordination in the syntax wires',()=>{
  const inputs=['c','a','b'].flatMap(id=>[wire(id,'syntax.nominal',str('head',id)),
    wire('v'+id,'vm.value',ref('source',id),str('text',id))])
  const mem=new Map(inputs.map(w=>[w.id,w]))
  const group=wire('g','syntax.coordination',...['a','b','c'].map(id=>ref('conjunct',id)))
  const range=extra=>enumerate([...inputs,...extra],mem,'va','vc')
  assert.throws(()=>range([]),/coordination/)
  assert.deepEqual(range([group]),['va','vb','vc'])
  assert.throws(()=>range([group,group]),/coordination/)
  assert.throws(()=>range([group,wire('v2','vm.value',ref('source','b'))]),/Ambiguous/)
})
