// Structural fixtures. No reader, writer, fitted weights or editor is called.
import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../backward31/core.mjs'
import {messages,original,measures} from './transaction.mjs'

test('only the outer separator divides a request pair',()=>{
  assert.deepEqual(messages('  7, 8. 9 ||| 10, 11? '),['7, 8. 9','10, 11?'])
  assert.deepEqual(messages('7|||   '),['7',''])
  for(const invalid of [null,undefined,'','7','7||8','7||||8','7|||8|||9'])assert.throws(()=>messages(invalid))
})

function fixture(){
  const scene={revision:3}
  const result={scene:{revision:0},focus:'',say:'7',syntax:'R',sourceOrder:[1],expectedStart:'X',
    afterDigest:digest(scene),reply:'8',replySyntax:'S',exchange:'E',calls:[{type:'A'}]}
  const raw={id:'sketch127-00001',parent:'P',fold:'train',program:'S',say:result.say,
    verified:{whole:true,names:true},reading:{syntax:result.syntax,sourceOrder:result.sourceOrder},
    whole:{verified:true,result,expectedStart:'X',calls:result.calls,targets:[[1],[0]],receipts:[{}]}}
  const opening={id:raw.id,program:raw.program,before:digest(result.scene),after:digest(scene),focus:'h',record:digest(raw)}
  const plan={zone:'rounds131',split:'train',family:raw.parent,fold:raw.fold,opening,scene,focus:'h',trail:[{},{}]}
  return {plan,raw}
}
test('opening history includes the exact earlier typed decisions and committed reply',()=>{
  const {plan,raw}=fixture()
  const h=original(plan,raw)
  assert.equal(h.id,'sketch127-00001-whole-0')
  assert.equal(h.replySyntax,raw.whole.result.replySyntax)
  assert.deepEqual(h.receipts,raw.whole.receipts)
  assert.deepEqual(h.targets,raw.whole.targets)
  assert.deepEqual(h.after,plan.scene)
  assert.equal(h.afterFocus,plan.focus)
  assert.equal(digest(raw),plan.opening.record)
})
test('a different source, family, board or transcript cannot replace the recorded opening',()=>{
  for(const alter of [(p,r)=>r.whole.result.replySyntax='X',p=>p.family='Z',p=>p.fold='development',
    p=>p.opening.record='invalid',p=>p.focus='x',p=>p.scene.revision=5]){
    const {plan,raw}=fixture()
    alter(plan,raw)
    assert.throws(()=>original(plan,raw))
  }
})
test('the opening never contributes a follow-up target and a rejected second step keeps the first',()=>{
  for(const [first,second,followups,secondBlocked,firstOnly] of [
    [false,false,0,1,0],[true,false,1,0,1],[true,true,2,0,0]]){
    const data=measures({verified:{first,second},steps:[{reading:{}},...first?[{reading:{}}]:[]]})
    assert.equal(data.openings,1)
    assert.equal(data.followups,followups)
    assert.equal(data.secondBlocked,secondBlocked)
    assert.equal(data.firstOnly,firstOnly)
  }
})
