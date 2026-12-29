// Speaker-alias lookup tests (Astra Review #9 §4):
// When the visitor's confirmed name is known (s.names / story.userName / story.speakerAliases)
// and story.speaker points to the live "Me" board node, referring to the visitor by name
// resolves to story.speaker unless a distinct live node on the board also matches that name.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {lookupObjects,speakerAliasResult} from '../../wireVMTools/diagram/lookup.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
import {wire,str} from '../../wireVMTools/common/wires.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,executions[20].host)
const exec=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

function readWords(...words){
  const rows=words.map((value,i)=>wire('a'+i,'syntax.nominal',str('head',value)))
  rows.sourceOrder=words.map((value,i)=>({first:i,last:i,value,wires:['a'+i],boundary:false}))
  return [rows]
}

async function runCalls(state,words,calls){
  let k=0
  return request(exec,state,readWords(...words)).predict({begin:()=>()=>calls[k++]??null})
}

test('lookupObjects: confirmed name Ana + Me node resolves to speaker node',()=>{
  const scene=initial([['Me','grey'],['Small ferry','grey'],['Bay','grey']])
  const res=lookupObjects(runtime.host,scene,'Ana','',{speakerId:'obj1',aliases:['Ana']})
  assert.deepEqual(res,{status:'found',objects:['obj1'],basis:['speaker-alias']})
})

test('lookupObjects: confirmed name Ana + BOTH Me and distinct Ana node preserves ambiguity',()=>{
  const scene=initial([['Me','grey'],['Ana','grey'],['Bay','grey']])
  const res=lookupObjects(runtime.host,scene,'Ana','',{speakerId:'obj1',aliases:['Ana']})
  assert.deepEqual(res,{status:'ambiguous',objects:['obj1','obj2'],basis:['speaker-alias','label']})
})

test('lookupObjects: unconfirmed or absent name falls back to normal lookup',()=>{
  const scene=initial([['Me','grey'],['Small ferry','grey']])
  assert.equal(speakerAliasResult(scene,'Ana',{speakerId:'obj1',aliases:[]}),null)
  assert.equal(lookupObjects(runtime.host,scene,'Ana','',{speakerId:'obj1',aliases:[]}).status,'missing')
  assert.equal(lookupObjects(runtime.host,scene,'Ana','').status,'missing')
})

test('VM draw-find + draw-set: confirmed visitor name Ana colours Me blue',async()=>{
  const base=start(initial([['Me','grey'],['Small ferry','grey']]))
  const s={
    ...base,
    story:{speaker:'obj1',sketchIds:['obj1','obj2'],userName:'Ana'}
  }
  const r=await runCalls(s,['Make','Ana','blue'],[
    {type:'tool.draw-find',args:{query:'literal.Ana'}},
    {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.blue'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  assert(!r.error,r.error)
  assert.equal(r.session.scene.objects.find(o=>o.id==='obj1').colour,'blue')
})

test('VM draw-find via session world claim (frame-set Ana): Make Ana blue colours Me',async()=>{
  const base=start(initial([['Me','grey'],['Small ferry','grey']]))
  const s={
    ...base,
    world:{
      entities:[],
      journal:[{subject:'user',speaker:'user',category:'identity',field:'name',value:'Ana',positive:true,turn:0}],
      mentions:[],
      waiting:[]
    },
    story:{speaker:'obj1',sketchIds:['obj1','obj2']}
  }
  const r=await runCalls(s,['Make','Ana','blue'],[
    {type:'tool.draw-find',args:{query:'literal.Ana'}},
    {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.blue'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  assert(!r.error,r.error)
  const out=r.events.find(w=>w.type==='draw.outcome')
  assert.equal(out.slots.find(([k])=>k==='status')[2],'found')
  assert.deepEqual(out.slots.filter(([k])=>k==='object').map(([,,v])=>v),['obj1'])
  assert.equal(r.session.scene.objects.find(o=>o.id==='obj1').colour,'blue')
})

test('VM draw-find: confirmed name Ana + separate Ana node asks which one',async()=>{
  const base=start(initial([['Me','grey'],['Ana','grey']]))
  const s={
    ...base,
    world:{
      entities:[],
      journal:[{subject:'user',speaker:'user',category:'identity',field:'name',value:'Ana',positive:true,turn:0}],
      mentions:[],
      waiting:[]
    },
    story:{speaker:'obj1',sketchIds:['obj1']}
  }
  const r=await runCalls(s,['Make','Ana','blue'],[
    {type:'tool.draw-find',args:{query:'literal.Ana'}},
    {type:'tool.draw-ask',args:{problem:'issue.which'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  assert(!r.error,r.error)
  const out=r.events.find(w=>w.type==='draw.outcome')
  assert.equal(out.slots.find(([k])=>k==='status')[2],'ambiguous')
  assert.deepEqual(out.slots.filter(([k])=>k==='object').map(([,,v])=>v),['obj1','obj2'])
  assert.match(r.response,/Which one, Me or Ana\?/)
})
