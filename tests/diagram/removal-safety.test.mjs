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
