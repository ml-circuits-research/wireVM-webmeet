// A lookup that meets several arrows can be followed by the question of which one. The open question holds nodes
// only, and with the arrows in it the row was refused as malformed and the visitor read the validator's words.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

test('several arrows that match are asked about, and nothing is changed',async()=>{
  const reading=[['Ferry','Jetty','Pier','set'].map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
  const run=(s,steps)=>request(active,s,reading).predict({begin:()=>()=>steps.shift()??null})
  const nodes=start(initial([['Ferry','blue'],['Jetty','blue'],['Pier','blue']]))
  const drawn=await run(nodes,[
    {type:'tool.draw-arrow',args:{from:'obj1',to:'obj2'}},{type:'tool.draw-arrow',args:{from:'obj1',to:'obj3'}}])
  const objects=drawn.session.scene.objects.map(o=>o.kind==='edge'?{...o,label:'set'}:o)
  assert.equal(objects.filter(o=>o.kind==='edge').length,2,JSON.stringify(drawn.receipts))
  const before=start({...drawn.session.scene,objects})
  const r=await run(before,[{type:'tool.draw-find',args:{query:'literal.set'}},{type:'tool.draw-ask',args:{problem:'issue.target'}}])
  assert.equal(r.receipts[0].status,'ambiguous',JSON.stringify(r.receipts))
  assert.equal(r.receipts[1].issue,undefined)
  assert.deepEqual(r.session.scene.objects,before.scene.objects)
  assert.deepEqual(r.session.pending[2],[])
  // The question is said, without a line about the lookup before it.
  assert.equal(r.response,'Which object do you mean?')
})

test('a call that leaves the drawing says why: a question is taken back, or the request cannot be served',async()=>{
  const reading=[[wire('n0','syntax.nominal',str('head','zoom'))]]
  const cancel=()=>[{type:'tool.draw-cancel',args:{source:'user'}}],s=start(initial([['Pier','blue']]))
  const run=state=>{const steps=cancel();return request(active,state,reading).predict({begin:()=>()=>steps.shift()??null})}
  const before=active.host.saidAnswers
  try{
    active.host.saidAnswers=true
    // Worded in turn, by the number of the message.
    assert.equal((await run(s)).response,'Sorry, I can’t do that one, so I left the drawing as it was.')
    assert.equal((await run({...s,index:2})).response,'That’s not something I can do, I’m afraid. The drawing is unchanged.')
    assert.equal((await run({...s,pending:['target','',[]]})).response,'I left the drawing unchanged.')
  }finally{active.host.saidAnswers=before}
})
