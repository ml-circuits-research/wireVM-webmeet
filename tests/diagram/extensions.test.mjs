// The three tools that version 8 of execution appends to the menu: links, sketch, discussion. Executor contract:
// the calls in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {extensions} from '../../wireVMTools/diagram/extension-menu.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
runtime.host.extensions=true
runtime.host.parameterRules={layout:true}
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

// A reading: wires in the order of the text; each word of a string slot is a part of the message.
const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').map(s=>[s[2],row.id]))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
async function run(session,text,steps){
  let k=0
  const r=await request(active,session,text).predict({begin:()=>()=>steps[k++]??null})
  assert.equal(r.error,undefined)
  return r
}
// A plan whose last call the tool refuses: why, and the drawing after it.
async function refused(session,text,steps){
  let k=0
  const r=await request(active,session,text).predict({begin:()=>()=>steps[k++]??null})
  return {why:JSON.stringify([r.error,r.response,r.receipts,r.partial]),scene:(r.session??session).scene}
}
const edges=scene=>scene.objects.filter(o=>o.kind==='edge').map(o=>{
  const label=id=>scene.objects.find(q=>q.id===id).label
  return label(o.start)+' '+o.label+' '+label(o.end)
})
const all={type:'tool.draw-all',args:{revision:'rev'}}

test('the menu ends with the three tools, in their fixed order',()=>{
  assert.deepEqual(extensions,['tool.draw-links','tool.draw-sketch','tool.draw-discussion'])
  assert.deepEqual(active.lib.config.ops.slice(-3),extensions)
  assert.equal(active.lib.config.ops.length,75)
})
test('links connects the selection as the layout of the drawing suggests, with automatic labels',async()=>{
  const connect=reading([w('c','clause',['form','imperative'],['verb','Connect'],['complement','→n']),w('n','nominal',['head','them'])])
  let r=await run(start(initial([['A','red'],['B','red'],['C','red'],['D','red']])),connect,[all,{type:'tool.draw-links',args:{members:'d1'}}])
  assert.deepEqual(edges(r.session.scene),['A E1 B','B E2 C','C E3 D'])
  assert.match(r.response,/3 arrows, as a row/)
  // Asked again: nothing is left to connect, and the drawing stays as it is.
  const again=await refused(r.session,connect,[all,{type:'tool.draw-links',args:{members:'d1'}}])
  assert.match(again.why,/already connected/)
  assert.equal(edges(again.scene).length,3)
})
test('links follows the layout that the request names: a ring closes on itself',async()=>{
  const ring=reading([w('c','clause',['form','imperative'],['verb','Connect'],['complement','→n']),w('n','nominal',['head','them']),
    w('r','relation',['marker','in'],['from','→c'],['to','→m']),w('m','nominal',['dependent','a'],['head','ring'])])
  const r=await run(start(initial([['A','red'],['B','red'],['C','red']])),ring,[all,{type:'tool.draw-links',args:{members:'d1'}}])
  assert.deepEqual(edges(r.session.scene),['A E1 B','B E2 C','C E3 A'])
})
const sam=()=>reading([
  w('w1','nominal',['head','I']),
  w('w2','clause',['form','declarative'],['verb',"'m"],['subject','→w1'],['complement','→w7']),
  w('w3','nominal',['head','Sam']),
  w('w4','nominal',['head','Leo']),
  w('w5','relation',['marker',"'s"],['from','→w6'],['to','→w4']),
  w('w6','nominal',['head','dad']),
  w('w7','coordination',['conjunct','→w3'],['conjunct','→w6'])
],[
  w('w8','nominal',['head','I']),
  w('w9','clause',['form','declarative'],['verb','organize'],['subject','→w8'],['complement','→w10']),
  w('w10','nominal',['head','pickup']),
  w('w11','relation',['marker','at'],['from','→w9'],['to','→w12']),
  w('w12','nominal',['dependent','our'],['dependent','primary'],['head','school'])
])
test('sketch draws what the message tells about its subject, and the layout that fits',async()=>{
  const r=await run(start(initial([])),sam(),[{type:'tool.draw-sketch',args:{subject:'literal.I'}}])
  assert.deepEqual(nodes(r.session.scene).map(o=>o.label),['Sam','Leo','Pickup','Primary school'])
  assert.deepEqual(edges(r.session.scene),['Sam dad Leo','Sam organize Pickup','Sam organize at Primary school'])
  assert.equal(r.session.scene.layout.axis,'hub')
  assert.equal(r.session.story.speaker,nodes(r.session.scene)[0].id)
  // The next message says "I" again: the same node.
  const more=reading([w('a','nominal',['head','I']),w('b','clause',['form','declarative'],['verb','drive'],['subject','→a'],['complement','→c']),w('c','nominal',['dependent','a'],['head','van'])])
  const next=await run(r.session,more,[{type:'tool.draw-sketch',args:{subject:'literal.I'}}])
  assert.deepEqual(edges(next.session.scene).slice(-1),['Sam drive Van'])
  assert.equal(nodes(next.session.scene).length,5)
})
test('a thing told of again with fewer words is the same node',async()=>{
  const first=reading([w('a','nominal',['head','Ana']),w('b','clause',['form','declarative'],['verb','pilot'],['subject','→a'],['complement','→c']),
    w('c','nominal',['dependent','the'],['dependent','small'],['head','ferry'])])
  const second=reading([w('a','nominal',['head','Rui']),w('b','clause',['form','declarative'],['verb','painted'],['subject','→a'],['complement','→c']),
    w('c','nominal',['dependent','the'],['head','ferry'])])
  let r=await run(start(initial([])),first,[{type:'tool.draw-sketch',args:{subject:'literal.Ana'}}])
  r=await run(r.session,second,[{type:'tool.draw-sketch',args:{subject:'literal.Rui'}}])
  assert.deepEqual(nodes(r.session.scene).map(o=>o.label),['Ana','Small ferry','Rui'])
  assert.deepEqual(edges(r.session.scene),['Ana pilot Small ferry','Rui painted Small ferry'])
  // Two arrows may carry the same verb.
  const third=reading([w('a','nominal',['head','Rui']),w('b','clause',['form','declarative'],['verb','painted'],['subject','→a'],['complement','→c']),
    w('c','nominal',['dependent','the'],['head','pier'])])
  r=await run(r.session,third,[{type:'tool.draw-sketch',args:{subject:'literal.Rui'}}])
  assert.deepEqual(edges(r.session.scene).slice(-2),['Rui painted Small ferry','Rui painted Pier'])
})
test('discussion switches the sketch off and on by the wording, and the switch outlives the message',async()=>{
  const stop=reading([w('c','clause',['form','imperative'],['verb','Stop']),w('d','clause',['form','nonfinite'],['verb','drawing'],['complement','→e']),
    w('e','nominal',['dependent','my'],['head','story']),w('r','relation',['from','→c'],['to','→d'])])
  const off=await run(start(initial([])),stop,[{type:'tool.draw-discussion',args:{revision:'rev'}}])
  assert.equal(off.session.story.off,true)
  assert.match(off.response,/will not draw/)
  // Switched off, a sketch is heard and draws nothing; it is no refusal.
  const quiet=await run(off.session,sam(),[{type:'tool.draw-sketch',args:{subject:'literal.I'}}])
  assert.match(quiet.response,/not drawing/)
  assert.equal(nodes(quiet.session.scene).length,0)
  assert.equal(quiet.session.story.off,true)
  const go=reading([w('c','clause',['form','imperative'],['verb','Draw'],['complement','→e']),w('e','nominal',['dependent','my'],['head','story'])])
  const on=await run(off.session,go,[{type:'tool.draw-discussion',args:{revision:'rev'}}])
  assert.equal(on.session.story.off,false)
  const drawn=await run(on.session,sam(),[{type:'tool.draw-sketch',args:{subject:'literal.I'}}])
  assert.equal(nodes(drawn.session.scene).length,4)
  // Told again, or about a subject with nothing to relate: nothing is added.
  const again=await run(drawn.session,sam(),[{type:'tool.draw-sketch',args:{subject:'literal.I'}}])
  assert.equal(again.response,'Noted.')
  assert.equal(again.session.scene.objects.length,drawn.session.scene.objects.length)
  const none=await run(drawn.session,sam(),[{type:'tool.draw-sketch',args:{subject:'literal.pickup'}}])
  assert.equal(none.response,'Noted.')
})
