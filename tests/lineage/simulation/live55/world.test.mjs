import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trainingSession,verifyWorld} from '../../../../tools/simulation/live55/world.mjs'
import {start,initial} from '../../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../../models/common/training/translate.mjs'
import {suite} from '../../../../tools/simulation/conversationPlans38/run.mjs'
import {readReply} from '../../../../tools/simulation/exchanges/reader.mjs'

test('live board construction preserves current IDs, explicit arrangements and moved objects',()=>{
  assert.deepEqual(trainingSession(),start(initial([])))
  const scene=initial([['Lock','green'],['Docks','blue']])
  scene.objects[1].x=875
  scene.objects[1].id='obj7'
  scene.serial=7
  delete scene.layout
  const ready=trainingSession(scene,'obj7')
  assert.equal(ready.scene.layout.manual,true)
  assert.deepEqual(ready.scene.layout.order,['obj1','obj7'])
  assert.equal(ready.scene.objects[1].x,875)
  assert.equal(ready.focus,'obj7')
  assert(!scene.layout)
  ready.scene.layout.axis='column'
  assert.deepEqual(trainingSession(ready.scene).scene,ready.scene)
})

test('the shared simulation starts like the browser and keeps speech after an edit, undo and profile question',async()=>{
  const {active,run,close}=await suite()
  try{
    const doc=await run({id:'constructor',kind:'fixture',parent:'constructor',steps:[
      {say:'Add a box named Mill.',calls:[{type:'tool.draw-node',args:{name:'literal.Mill'}}]},
      {say:'Undo.',calls:[{type:'tool.draw-undo',args:{revision:'rev'}}]},
      {say:'Ask me a question.',calls:[{type:'tool.profile-ask',args:{action:'action.continue'}}]},
      {say:'How many legs does a swan have?',calls:[{type:'tool.knowledge-find',args:{query:'literal.swan',source:'knowledge.general'}},
        {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.legs',direction:'direction.value'}}]}
    ]})
    assert(doc.accepted,doc.failure?.error)
    assert.deepEqual(doc.initial.scene,initial([]))
    for(const t of doc.turns){
      assert(t.after.scene.layout)
      assert(t.exchange.reply.some(w=>w.type.startsWith('syntax.')))
      assert.deepEqual(t.context.turns,Array(t.turn).fill(['user','assistant']).flat())
    }
    assert.equal(doc.turns[1].after.scene.objects.length,0)
    const state=trainingSession()
    const tx=request(active,state,sentences(await readReply('Hello.')))
    verifyWorld(state,tx)
    assert.throws(()=>verifyWorld({...state,scene:{}},tx),/layout/)
  }finally{await close()}
})
