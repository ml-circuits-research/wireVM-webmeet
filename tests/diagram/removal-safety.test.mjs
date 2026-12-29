// Deletion safety tests (Astra Review #9 §1):
// Particles in book.goingWord ("out", "away", "off") must never authorize deletion when used as
// adverbial/idiomatic modifiers ("came out nicely", "right away", "turned out great") or in an
// unrelated clause/sentence, and ambiguous lookups must never silently destroy a node.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {explainRemoval,asksRemoval} from '../../wireVMTools/diagram/parameters/removal.mjs'
import {parameters,requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {initial,start,add} from '../../wireVMTools/diagram/scene.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {handle} from '../../wireVMTools/common/wires.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const chunker=await loadChunker(
  readFileSync(resolve(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),
  {wasm:readFileSync(resolve(ROOT,'models/common/assets/kernels.wasm'))}
)

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,executions[20].host)
const exec=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

function scopeOf(text){
  const reading=messageReading(text,chunker.read(text))
  return {reading,scope:requestScope(reading)}
}

async function runCalls(state,text,calls){
  const reading=messageReading(text,chunker.read(text))
  let k=0
  const tx=request(exec,state,reading)
  const r=await tx.predict({begin:()=>()=>calls[k++]??null})
  return {r,tx}
}

test('p042: "Oh, that came out nicely! Do pedestrian mall once more, exactly the way it is." refuses deletion',async()=>{
  let scene=initial([['Car Park 83','grey'],['pedestrian mall','grey']])
  ;[scene]=add(scene,'edge','',{start:'obj1',end:'obj2'})
  const text='Oh, that came out nicely! Do pedestrian mall once more, exactly the way it is.'
  const {scope}=scopeOf(text)
  const item=scene.objects.find(o=>o.label==='pedestrian mall')
  const exp=explainRemoval(scope,scene,item)
  assert.equal(exp.allowed,false,JSON.stringify(exp))
  assert.equal(asksRemoval(scope,scene,item),false)

  const {r}=await runCalls(start(scene),text,[
    {type:'tool.draw-find',args:{query:'literal.'+handle('pedestrian mall')}},
    {type:'tool.draw-delete',args:{target:'obj2'}}
  ])
  assert.match(r.error??r.response,/Nothing in the message asks to delete “pedestrian mall”/)
  assert.equal((r.session??start(scene)).scene.objects.filter(o=>o.kind==='node').length,2)
  assert.equal((r.session??start(scene)).scene.objects.filter(o=>o.kind==='edge').length,1)
})

test('x022061: request ending in "right away" after ambiguous lookup refuses deletion',async()=>{
  let scene=initial([['Slang','grey'],['Witness account 87','grey'],['Parting threat','grey'],['Inspector Vale 45','grey'],['Decoy','grey']])
  ;[scene]=add(scene,'edge','',{start:'obj1',end:'obj2'})
  ;[scene]=add(scene,'edge','',{start:'obj3',end:'obj4'})
  const text='i need the one that feeds Witness account 87 linked into the node Parting threat sends to, right away.'
  const {scope}=scopeOf(text)
  const item=scene.objects.find(o=>o.label==='Slang')
  const exp=explainRemoval(scope,scene,item)
  assert.equal(exp.allowed,false,JSON.stringify(exp))
  assert.equal(exp.cue,'away')
  assert.equal(exp.link,'unlinked-particle')

  // Direct parameters() check with an ambiguous lookup note also refuses with resolution trace.
  scope.notes.push({
    rule:'lookup',decision:'hint',confidence:'none',overrode:false,
    hint:{query:'node Parting threat sends to',status:'ambiguous',objects:['obj4','obj5']},
    resolved:{query:'node Parting threat sends to',status:'ambiguous',objects:['obj4','obj5']},
    reason:'no unique reference',segment:null,consumed:[],used:[],skipped:[]
  })
  let caught
  try{parameters(runtime.host,scene,'delete',{target:'obj1'},scope)}catch(e){caught=e}
  assert.ok(caught)
  assert.equal(caught.resolution.decision,'refuse')
  assert.equal(caught.resolution.cue,'away')
  assert.equal(caught.resolution.link,'unlinked-particle')
  assert.match(caught.resolution.reason,/particle "away" is not syntactically linked/)
})

test('idiomatic "out"/"away"/"off" modifiers never authorize deletion',()=>{
  const scene=initial([['A','grey'],['B','grey'],['Kiln','grey']])
  const itemA=scene.objects.find(o=>o.label==='A')
  const itemK=scene.objects.find(o=>o.label==='Kiln')
  const cases=[
    ['It turned out great, connect A to B.',itemA],
    ['Everything worked out well, copy A.',itemA],
    ['Check out A right away.',itemA],
    ['Find out what A connects to.',itemA],
    ['Figure out how to connect A to B.',itemA],
    ['Point out A straight away.',itemA],
    ['Please lay out A and B far away.',itemA],
    ['Make A stand out nicely.',itemA],
    ['Sort out Kiln right away.',itemK],
    ['Carry out the copy of Kiln.',itemK],
    ['Spread out A and B.',itemA],
    ['Watch out for Kiln.',itemK],
    ['That panned out well! Keep Kiln.',itemK],
    ['Delete A, and colour Kiln blue.',itemK],
  ]
  for(const [text,item] of cases){
    const {scope}=scopeOf(text)
    const exp=explainRemoval(scope,scene,item)
    assert.equal(exp.allowed,false,`${text} => ${JSON.stringify(exp)}`)
  }
})

test('unresolved ambiguous lookup refuses deletion even when a removal cue is present',()=>{
  const scene=initial([['Kiln','grey'],['Kiln 2','grey'],['Oven','grey']])
  const text='Delete Kiln.'
  const {scope}=scopeOf(text)
  scope.notes.push({
    rule:'lookup',decision:'hint',confidence:'none',overrode:false,
    hint:{query:'Kiln',status:'ambiguous',objects:['obj1','obj2']},
    resolved:{query:'Kiln',status:'ambiguous',objects:['obj1','obj2']},
    reason:'multiple matches',segment:null,consumed:[],used:[],skipped:[]
  })
  let caught
  try{parameters(runtime.host,scene,'delete',{target:'obj1'},scope)}catch(e){caught=e}
  assert.ok(caught)
  assert.equal(caught.resolution.decision,'refuse')
  assert.equal(caught.resolution.cue,'delete')
  assert.equal(caught.resolution.link,'remove-word')
  assert.match(caught.resolution.reason,/unresolved ambiguous lookup/)
})

test('legitimate deletions still pass and record decisive cue and syntactic link',()=>{
  const scene=initial([['Kiln','grey'],['Star','grey'],['Oven','grey']])
  const kiln=scene.objects.find(o=>o.label==='Kiln')
  const star=scene.objects.find(o=>o.label==='Star')
  const oven=scene.objects.find(o=>o.label==='Oven')
  const cases=[
    ['Every star should go.',star,'go'],
    ['Take off Kiln.',kiln,'off'],
    ['Take Kiln out.',kiln,'out'],
    ['Throw Kiln away.',kiln,'throw'],
    ['Out with Kiln.',kiln,'out'],
    ['Away with Kiln.',kiln,'away'],
    ['Off with Kiln.',kiln,'off'],
    ['No more Kiln.',kiln,'more'],
    ['We can do without Kiln.',kiln,'without'],
    ['Keep only Kiln.',oven,'only'],
    ['Delete Kiln.',kiln,'delete'],
  ]
  for(const [text,item,cuePart] of cases){
    const {scope}=scopeOf(text)
    const exp=explainRemoval(scope,scene,item)
    assert.equal(exp.allowed,true,`${text} => ${JSON.stringify(exp)}`)
    assert.ok(exp.cue&&exp.cue.includes(cuePart),`${text}: expected cue containing ${cuePart}, got ${exp.cue}`)
    assert.ok(exp.link,`${text}: expected non-empty link`)
    assert.ok(exp.reason,`${text}: expected non-empty reason`)
    const out=parameters(runtime.host,scene,'delete',{target:item.id},scope)
    assert.equal(out.target,item.id)
    const note=scope.notes.findLast(n=>n.rule==='delete')
    assert.ok(note&&note.cue&&note.link,`${text}: expected delete resolution note with cue & link`)
  }

  // "Kiln too" after delete
  const {scope}=scopeOf('Kiln too')
  scope.lastEdit={op:'delete'}
  const exp=explainRemoval(scope,scene,kiln)
  assert.equal(exp.allowed,true,JSON.stringify(exp))
  assert.equal(exp.cue,'too')
  assert.equal(exp.link,'repeat-after-delete')
})

test('deleting in one clause does not block legitimate cross-sentence pronoun deletion',()=>{
  const scene=initial([['Kiln','grey'],['Oven','grey']])
  const kiln=scene.objects.find(o=>o.label==='Kiln')
  const {scope}=scopeOf('Kiln is old. Delete it.')
  const exp=explainRemoval(scope,scene,kiln)
  assert.equal(exp.allowed,true,JSON.stringify(exp))
  assert.equal(exp.cue,'delete')
})

test('nonfinite infinitival deletion subclause in the same sentence authorizes deleting its matrix target',()=>{
  const scene=initial([['Kiln','grey'],['Star','grey'],['Oven','grey']])
  const star=scene.objects.find(o=>o.label==='Star')
  const {scope}=scopeOf('Leave Kiln intact; Star is the item to erase.')
  const exp=explainRemoval(scope,scene,star)
  assert.equal(exp.allowed,true,JSON.stringify(exp))
  assert.equal(exp.cue,'erase')
  const out=parameters(runtime.host,scene,'delete',{target:star.id},scope)
  assert.equal(out.target,star.id)
})

test('Opus #10 §2a: 12+ multi-node deletion wordings delete all listed nodes on the live page while keeping safety guards intact',async()=>{
  const {loadCandidate}=await import('../../tools/simulation/load.mjs')
  const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
  const cand=await loadCandidate('textVSA',resolve(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{
    reusePrefix:false,circuits:false,syntacticChunker:true
  })
  installCircuits(cand.model)
  try{
    const runPage=async(labels,msg)=>{
      const s=start(initial(labels.map(l=>[l,'grey'])),'')
      const rd=messageReading(msg,chunker.read(msg))
      for(const r of rd)r.fromChunker=true
      const res=await cand.model.run(cand.runtime,s,rd,msg)
      const left=(res.session?.scene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.label)
      return {res,left}
    }

    const multiCases=[
      [['Pond','Reed','Heron','Bridge'],'Delete Heron and Bridge.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Remove Reed, Heron and Bridge.',['Pond']],
      [['Mill','Barn','Well','Pond'],'Erase both Mill and Well.',['Barn','Pond']],
      [['Pond','Reed','Heron','Bridge'],'Take out Heron and Bridge.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Take Heron and Bridge out.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Throw away Heron and Bridge.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Heron and Bridge have to go.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Heron and Bridge need to go.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Drop Heron and Bridge.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Wipe out Heron and Bridge.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Heron and Bridge must go.',['Pond','Reed']],
      [['Pond','Reed','Heron','Bridge'],'Heron and Bridge should go.',['Pond','Reed']],
    ]
    for(const [board,msg,expectedLeft] of multiCases){
      const {left,res}=await runPage(board,msg)
      assert.deepEqual(left,expectedLeft,`${msg}: expected ${JSON.stringify(expectedLeft)}, got ${JSON.stringify(left)} (reply=${res.response})`)
    }

    // Coordinated denial ("We do not need Heron or Bridge.") authorizes both in explainRemoval
    {
      const sc=initial([['Pond','grey'],['Heron','grey'],['Bridge','grey']])
      const {scope}=scopeOf('We do not need Heron or Bridge.')
      assert.equal(explainRemoval(scope,sc,sc.objects[1]).allowed,true)
      assert.equal(explainRemoval(scope,sc,sc.objects[2]).allowed,true)
    }

    // Safety regression checks required by Opus #10 §2a:
    // 1) "Copy Mill. It came out nicely." must NEVER delete Mill
    {
      const {left}=await runPage(['Mill','Barn'],'Copy Mill. It came out nicely.')
      assert.ok(left.includes('Mill'),'Copy Mill. It came out nicely. must never delete Mill')
      assert.ok(left.includes('Barn'))
    }
    // 2) "Remove Mill but not Barn." deletes Mill and keeps Barn 100% safe
    {
      const {left}=await runPage(['Mill','Barn','Well'],'Remove Mill but not Barn.')
      assert.deepEqual(left,['Barn','Well'])
    }
    // 3) Uncoordinated verbless first clause ("Colour Kiln blue; Star is the item to erase.") must NOT leak rightward to Kiln
    {
      const sc=initial([['Kiln','grey'],['Star','grey']])
      const {scope}=scopeOf('Colour Kiln blue; Star is the item to erase.')
      assert.equal(explainRemoval(scope,sc,sc.objects[0]).allowed,false)
      assert.equal(explainRemoval(scope,sc,sc.objects[1]).allowed,true)
    }

    // Opus #10 §2b: "Clear up..." conversational phrases refuse op === 'clear' while genuine board clears still work!
    for(const refuseMsg of [
      'Clear up which one is a bird.',
      'Clear this up for me please.',
      'Let me be clear about the board.',
      'Make it clear which node is red.'
    ]){
      const sc=initial([['Pond','grey'],['Reed','grey'],['Heron','grey'],['Bridge','grey']])
      const {scope}=scopeOf(refuseMsg)
      assert.throws(()=>parameters(runtime.host,sc,'clear',{source:'user'},scope),/does not ask to clear the drawing/,refuseMsg)
    }
    {
      const {left}=await runPage(['Pond','Reed','Heron','Bridge'],'Clear up which one is a bird.')
      assert.deepEqual(left,['Pond','Reed','Heron','Bridge'])
      const {left:left2,res:res2}=await runPage(['Pond','Reed','Heron','Bridge'],'Clear this up for me please.')
      assert.deepEqual(left2,['Pond','Reed','Heron','Bridge'])
      assert.equal((res2.session?.scene?.objects??[]).filter(o=>o.kind==='edge').length,0)
    }
    for(const allowMsg of [
      'Clear the board.',
      'Clear everything.',
      'Wipe the canvas.',
      'Clear.',
      'Clear all.',
      'Wipe everything.',
      'Start with a blank slate.'
    ]){
      const sc=initial([['Pond','grey'],['Reed','grey']])
      const {scope}=scopeOf(allowMsg)
      assert.deepEqual(parameters(runtime.host,sc,'clear',{source:'user'},scope),{source:'user'},allowMsg)
    }
    {
      const {left}=await runPage(['Pond','Reed','Heron','Bridge'],'Clear the board.')
      assert.deepEqual(left,[])
    }
  }finally{
    await cand.runtime.lib.close()
  }
})
