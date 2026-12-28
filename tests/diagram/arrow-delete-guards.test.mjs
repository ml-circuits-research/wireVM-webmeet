// Executor/tool contract tests for arrow typo recognition, endpoint deletion protection,
// reversal-vs-new-arrow refusal, duplicate parallel arrow prevention, and ambiguous arrow prompting.
// Calls in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {chunkReading} from '../../models/common/chunker-reading.mjs'
import {isEdge} from '../../wireVMTools/diagram/parameters/described.mjs'
import lookup from '../../wireVMTools/diagram/lookup-book.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
runtime.host.parameterRules={name:true,property:true,arrow:true,size:true,lookup:true,delete:true}
runtime.host.reuseArrows=true
runtime.host.fullReplies=true
runtime.host.syntacticChunker=true
const exec=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

function makeReading(text,chunks){
  const words=text.match(/[A-Za-z0-9'->]+/g)??[]
  const spans=[]
  let at=0
  for(const w of words){const s=text.indexOf(w,at);spans.push([s,s+w.length]);at=s+w.length}
  return chunkReading(text,{text,words,spans,chunks})
}
function board(twoArrows=false){
  const empty=initial([['Leo','grey'],['Fog','grey'],['Bay','grey']])
  const id=label=>nodes(empty).find(o=>o.label===label).id
  let [scene]=add(empty,'edge','',{start:id('Leo'),end:id('Fog')})
  if(twoArrows)[scene]=add(scene,'edge','',{start:id('Fog'),end:id('Leo')})
  return {state:start(scene),id}
}
async function run(state,steps,said){
  let k=0
  const tx=request(exec,state,said)
  return tx.predict({begin:()=>()=>steps[k++]??null})
}

test('isEdge matches conservative 1-edit typos of long edge nouns without matching narrow/marrow/barrow',()=>{
  for(const good of ['arrow','arrows','arraw','arow','arrrow','arro','arorw','conection','connecion']){
    assert.equal(isEdge(lookup.kind,{key:good}),true,good)
  }
  for(const bad of ['narrow','marrow','barrow','sparrow','allow','array','node','box','fog','leo','the']){
    assert.equal(isEdge(lookup.kind,{key:bad}),false,bad)
  }
})

test('remove the arraw between leo and Fog refuses deleting Leo and Fog and names the arrow id',async()=>{
  const {state,id}=board(false)
  const reading=makeReading('remove the arraw between leo and Fog',[
    {id:'k1',text:'remove',kind:'verb',form:'imperative',request:1,first:0,last:0},
    {id:'k2',text:'the arraw',kind:'nominal',verb:'k1',role:'complement',request:1,first:1,last:2},
    {id:'k3',text:'between',kind:'marker',request:1,first:3,last:3},
    {id:'k4',text:'leo',kind:'nominal',verb:'k2',marker:'between',request:1,first:4,last:4},
    {id:'k5',text:'and',kind:'conjunction',request:1,first:5,last:5},
    {id:'k6',text:'Fog',kind:'nominal',verb:'k2',marker:'between',request:1,first:6,last:6}
  ])
  for(const name of ['Leo','Fog']){
    const r=await run(state,[{type:'tool.draw-delete',args:{target:id(name)}}],reading)
    assert.match(r.error,new RegExp('That asks to remove an arrow, not “'+name+'”, which stays\\. Say “delete a4” to remove the arrow\\.'))
    assert.equal(r.session??state,state)
  }
})

test('remove an unknown non-node object between leo and Fog still protects endpoint nodes from deletion',async()=>{
  const {state,id}=board(false)
  const reading=makeReading('remove the xyzzy between leo and Fog',[
    {id:'k1',text:'remove',kind:'verb',form:'imperative',request:1,first:0,last:0},
    {id:'k2',text:'the xyzzy',kind:'nominal',verb:'k1',role:'complement',request:1,first:1,last:2},
    {id:'k3',text:'between',kind:'marker',request:1,first:3,last:3},
    {id:'k4',text:'leo',kind:'nominal',verb:'k2',marker:'between',request:1,first:4,last:4},
    {id:'k5',text:'and',kind:'conjunction',request:1,first:5,last:5},
    {id:'k6',text:'Fog',kind:'nominal',verb:'k2',marker:'between',request:1,first:6,last:6}
  ])
  for(const name of ['Leo','Fog']){
    const r=await run(state,[{type:'tool.draw-delete',args:{target:id(name)}}],reading)
    assert.match(r.error,new RegExp('That asks to remove an arrow, not “'+name+'”, which stays\\.'))
  }
})

test('change direction of the arraw between Fog towards Leo refuses adding a duplicate opposite arrow',async()=>{
  const {state,id}=board(false)
  const reading=makeReading('change direction of the arraw between Fog towards Leo',[
    {id:'k1',text:'change',kind:'verb',form:'imperative',request:1,first:0,last:0},
    {id:'k2',text:'direction',kind:'nominal',verb:'k1',role:'complement',request:1,first:1,last:1},
    {id:'k3',text:'of',kind:'marker',request:1,first:2,last:2},
    {id:'k4',text:'the arraw',kind:'nominal',verb:'k2',marker:'of',request:1,first:3,last:4},
    {id:'k5',text:'between',kind:'marker',request:1,first:5,last:5},
    {id:'k6',text:'Fog',kind:'nominal',verb:'k4',marker:'between',request:1,first:6,last:6},
    {id:'k7',text:'towards',kind:'marker',request:1,first:7,last:7},
    {id:'k8',text:'Leo',kind:'nominal',verb:'k1',marker:'towards',request:1,first:8,last:8}
  ])
  const r=await run(state,[{type:'tool.draw-arrow',args:{from:id('Fog'),to:id('Leo')}}],reading)
  assert.match(r.error,/That asks to reverse the arrow from “Leo” to “Fog”, not add a second arrow\. Say “reverse a4” to change its direction\./)
  assert.equal((r.session??state).scene.objects.filter(o=>o.kind==='edge').length,1)
})

test('reversing an arrow onto an already-existing parallel arrow is refused',async()=>{
  const {state}=board(true)
  const e1=state.scene.objects.find(o=>o.kind==='edge')
  const reading=makeReading('reverse it',[
    {id:'k1',text:'reverse',kind:'verb',form:'imperative',request:1,first:0,last:0},
    {id:'k2',text:'it',kind:'nominal',verb:'k1',role:'complement',request:1,first:1,last:1}
  ])
  const r=await run(state,[{type:'tool.draw-reverse',args:{edge:e1.id}}],reading)
  assert.match(r.error,/An arrow from “Fog” to “Leo” is already on the drawing\./)
})

test('remove the arrow between Leo and Fog with two opposite arrows asks which arrow by short id',async()=>{
  const {state}=board(true)
  const reading=makeReading('remove the arrow between Leo and Fog',[
    {id:'k1',text:'remove',kind:'verb',form:'imperative',request:1,first:0,last:0},
    {id:'k2',text:'the arrow',kind:'nominal',verb:'k1',role:'complement',request:1,first:1,last:2},
    {id:'k3',text:'between',kind:'marker',request:1,first:3,last:3},
    {id:'k4',text:'Leo',kind:'nominal',verb:'k2',marker:'between',request:1,first:4,last:4},
    {id:'k5',text:'and',kind:'conjunction',request:1,first:5,last:5},
    {id:'k6',text:'Fog',kind:'nominal',verb:'k2',marker:'between',request:1,first:6,last:6}
  ])
  const r=await run(state,[
    {type:'tool.draw-find',args:{query:'literal.the_20arrow'}},
    {type:'tool.draw-ask',args:{problem:'issue.which'}}
  ],reading)
  assert.equal(r.response,'Which arrow, a4 (Leo → Fog) or a5 (Fog → Leo)?')
})
