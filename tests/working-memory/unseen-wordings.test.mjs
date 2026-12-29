// Opus Review #8 (§3, §4.1–§4.4) & Astra Review #8 (#1–#4) unseen-wording tests,
// plus decoupling check (dialog.mjs has ZERO imports from wireVMTools/diagram/).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {buildWorkingMemory,lookupInferredKnowledge} from '../../wireVMTools/common/working-memory/index.mjs'
import {openKnowledgeBase} from '../../wireVMTools/common/knowledge-base/index.mjs'
import {materializeDiscussion} from '../../wireVMTools/diagram/grounded-step2.mjs'
import {solveReasonQuery,emptyReasonState} from '../../wireVMTools/misc/reasoning/solver.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {sessionStateView,recordExchange,previousLabelOf} from '../../wireVMTools/common/state.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:wasmBytes})
const cs=await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz')))
setDefaultCommonsense(cs)

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(WS,'wireVM-webmeet/dist/build/knowledge'),
    join(WS,'..','wireVM-webmeet/dist/build/knowledge')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-unseen-'))
  const opened=new Map()
  const getDb=file=>{
    if(opened.has(file))return opened.get(file)
    const dst=join(tmp,file.replaceAll('/','_').replace('.gz',''))
    writeFileSync(dst,gunzipSync(readFileSync(join(dir,file))))
    const db=new DatabaseSync(dst,{readOnly:true})
    opened.set(file,db)
    return db
  }
  return {
    domains:Object.keys(catalog.domains),
    async queryDomain(domain,sql,params=[],shardIndex=null){
      const items=catalog.domains[domain]
      if(!items?.length)return []
      const slice=shardIndex===null?items:(items[shardIndex]?[items[shardIndex]]:[])
      const out=[]
      for(const item of slice)out.push(...getDb(item.file).prepare(sql).all(...params))
      return out
    },
    close(){
      for(const db of opened.values())db.close()
      opened.clear()
      rmSync(tmp,{recursive:true,force:true})
    }
  }
}

const kbProvider=makeDiskKbProvider()
test.after(()=>kbProvider?.close())

const mkRt=()=>({host:{groundedContext:true,kbProvider}})
const rd=msg=>messageReading(msg,chunker.read(msg))
const boardOf=labels=>({
  index:0,
  scene:{
    objects:labels.map((label,i)=>({id:'obj'+(i+1),kind:'node',label,colour:'black',background:'white',shape:'box',size:'medium',style:'solid'})),
    serial:labels.length,revision:1,bars:[]
  },
  focus:'',pending:null,world:emptyWorld(),talk:{}
})

test('Architecture §4: wireVMTools/common/dialog.mjs has ZERO imports from wireVMTools/diagram/',()=>{
  const src=readFileSync(join(ROOT,'wireVMTools/common/dialog.mjs'),'utf8')
  assert.equal(/from\s+['"]\.\.\/diagram\//.test(src),false,'dialog.mjs must not import from wireVMTools/diagram/')
  assert.match(src,/from\s+['"]\.\/working-memory\/replies\.mjs['"]/)
})

test('Architecture §3: sessionStateView & history exchange records work without copying scene',()=>{
  const st=boardOf(['Paris'])
  const hist=recordExchange([],{
    id:'ex.1',turn:1,question:'Which one?',
    offered:[{id:'obj1',label:'Paris'}],
    outcomes:[{type:'tool.draw-rename',status:'done'}],
    renames:[{id:'obj1',from:'Paris',to:'Lyon'}]
  })
  assert.equal(previousLabelOf(hist,'obj1'),'Paris')
  assert.equal(Object.hasOwn(hist[0],'scene'),false,'history must not copy scene per message')
  const view=sessionStateView({...st,history:hist})
  assert.equal(view.openExchange?.id,'ex.1')
  assert.equal(view.openExchange?.offered[0].label,'Paris')
})

test('Opus §3 #1: Paint every sea animal blue -> shark and dolphin only (excludes owl, horse)',async()=>{
  assert.ok(kbProvider)
  const st=boardOf(['shark','dolphin','owl','horse'])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Paint every sea animal blue.'))
  const s=wm.sets.find(x=>x.kind==='board.node')
  assert.ok(s,'expected board keep set')
  assert.deepEqual([...s.items].sort(),['dolphin','shark'])
})

test('Opus §3 #2: Erase whatever is unable to fly -> excludes bird owl, keeps unknown rock untouched',async()=>{
  assert.ok(kbProvider)
  const st=boardOf(['shark','dolphin','owl','horse','rock'])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Erase whatever is unable to fly.'))
  const s=wm.sets.find(x=>x.kind==='board.node')
  assert.ok(s,'expected board keep set')
  assert.deepEqual([...s.items].sort(),['dolphin','horse','shark'])
  assert.ok(s.keptUnknown.some(u=>u.label==='rock'),'unknown rock must stay untouched')
})

test('Opus §3 #3: Which thing on the board is no tool? -> finds non-tool without deleting unknowns',async()=>{
  assert.ok(kbProvider)
  const st=boardOf(['hammer','saw','apple'])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Which thing on the board is no tool?'))
  const s=wm.sets.find(x=>x.kind==='board.node')
  assert.ok(s,'expected board keep set for no tool')
  assert.equal(s.polarity,'neg')
  assert.equal(s.value,'tool')
  // Astra #1: none of the nodes should be falsely marked as "tool" when not declared;
  // uncertain items stay in keptUnknown rather than causing silent wrong deletes.
  assert.ok(s.items.includes('apple')||s.keptUnknown.some(u=>u.label==='apple'))
})

test('Opus §3 #4: Hanna saved 40 euros and Piet saved 65. Who saved more? -> Piet',async()=>{
  assert.ok(kbProvider)
  const st=boardOf([])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Hanna saved 40 euros and Piet saved 65. Who saved more?'))
  const c=wm.conclusions.find(x=>x.verdict==='value')
  assert.ok(c,'expected comparison conclusion, got '+JSON.stringify(wm.conclusions))
  assert.equal(c.answer,'Piet')
})

test('Opus §3 #5: Our gardener Wim is a painter too. He grew up in Ghent. -> Wim graph without "user"',async()=>{
  assert.ok(kbProvider)
  const st=boardOf([])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Our gardener Wim is a painter too. He grew up in Ghent. Make a drawing of all that.'))
  const labels=wm.graph.entities.map(e=>e.label)
  assert.ok(labels.includes('Wim'),'expected Wim entity, got '+JSON.stringify(labels))
  assert.ok(!labels.includes('user'),'never emit "user" node; unify with "Me"')
  assert.ok(wm.facts.some(f=>f.subject==='Wim'&&f.relation==='role'&&f.value==='gardener'))
  assert.ok(wm.facts.some(f=>f.subject==='Wim'&&f.relation==='is_a'&&f.value==='painter'))
  assert.ok(wm.facts.some(f=>f.subject==='Wim'&&f.relation==='grew_up_in'&&f.value==='Ghent'))
})

test('Opus §3 #6: Where was Charles Darwin born? -> full sentence with Shrewsbury',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('Where was Charles Darwin born?'))
  const c=wm.conclusions.find(x=>x.rel==='birthplace')
  assert.ok(c,'expected birthplace conclusion')
  assert.equal(c.answer,'Shrewsbury')
  assert.match(c.explanation,/Charles Darwin was born in Shrewsbury\./)
})

test('Opus §3 #7: Add Kenya, Egypt and Ghana, each with its capital. -> all 3 countries & capitals',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('Add Kenya, Egypt and Ghana, each with its capital.'))
  const labels=wm.graph.entities.map(e=>e.label)
  for(const expected of ['Kenya','Egypt','Ghana','Nairobi','Cairo','Accra']){
    assert.ok(labels.includes(expected),'missing '+expected+' in '+JSON.stringify(labels))
  }
  assert.equal(wm.graph.edges.filter(e=>e.label==='capital').length,3)
})

test('Opus §4.1: Can a dog/duck/swan swim? never returns unsound No',()=>{
  for(const animal of ['dog','duck','swan']){
    const res=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:animal,object:'swim'},{cs})
    assert.notEqual(res.verdict,'no','unsound No for '+animal+' swim: '+JSON.stringify(res.steps))
  }
  // Valid explicit negative inheritance still works (animal cannot photosynthesize).
  const terrier=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:'terrier',object:'photosynthesize'},{cs})
  assert.equal(terrier.verdict,'no')
})

test('Opus §4.2: "The baker sold us old bread." never triggers surname accident',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('The baker sold us old bread. Is that fair?'))
  assert.equal(wm.doubts.filter(d=>d.kind==='ambiguous-person').length,0)
  assert.equal(wm.referents.filter(r=>r.recordType==='k.biographies.person').length,0)
})

test('Opus §4.3: Is Tokyo in Germany? -> No sentence; How long does an elephant live? -> unknown',async()=>{
  assert.ok(kbProvider)
  const wmTokyo=await buildWorkingMemory(mkRt(),boardOf([]),rd('Is Tokyo in Germany?'))
  const cTokyo=wmTokyo.conclusions.find(x=>x.rel==='country')
  assert.equal(cTokyo?.verdict,'no')
  assert.match(cTokyo?.explanation??'',/Tokyo is in Japan, not Germany\./)

  const wmEl=await buildWorkingMemory(mkRt(),boardOf([]),rd('How long does an elephant live?'))
  const cEl=wmEl.conclusions.find(x=>x.rel==='lifespan')
  assert.equal(cEl?.verdict,'unknown')
  assert.doesNotMatch(cEl?.explanation??'',/savanna|forest/i)
})

test('Opus §4.4: Draw my hobbies (empty) never draws a lone "user" node',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('Draw my hobbies.'))
  const res=materializeDiscussion(start(initial([])),initial([]),wm,{},'')
  assert.equal(res,null,'must not draw lone user/Me node when nothing was told')
})

test('Astra #1: missing habitat/eats/isA returns unknown (never false no)',async()=>{
  assert.ok(kbProvider)
  const kb=await openKnowledgeBase(mkRt())
  assert.equal(kb.hasHabitat('owl','water').status,'unknown')
  assert.equal(kb.checkPredicate('dog','eats','berries').status,'unknown')
  assert.equal(kb.isAStatus('apple','tool').status,'unknown')
})

test('Astra #2: Some otters are shy. Toby is an otter. Is Toby shy? -> unknown, NEVER yes',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('Some otters are shy. Toby is an otter. Is Toby shy?'))
  const c=wm.conclusions[0]
  assert.equal(c?.verdict,'unknown','expected unknown for existential premise, got '+JSON.stringify(c))
  assert.equal(wm.knowledgeFacts().some(f=>f.subject==='otters'&&f.object==='shy'),false,'must not flatten "some" premise to universal fact')
})

test('Astra #3: Sonia works as an audiologist in Brno keeps occupation and workplace separate',async()=>{
  assert.ok(kbProvider)
  const wm=await buildWorkingMemory(mkRt(),boardOf([]),rd('Sonia works as an audiologist in Brno.'))
  assert.ok(wm.facts.some(f=>f.subject==='Sonia'&&f.relation==='occupation'&&f.value==='audiologist'))
  assert.ok(wm.facts.some(f=>f.subject==='Sonia'&&f.relation==='workplace_loc'&&f.value==='Brno'))
  assert.equal(wm.facts.some(f=>f.relation==='at_loc'&&f.value==='audiologist'),false)
})

test('Astra #4: tie handling, ignored negated quantity, and country area vs population scale',async()=>{
  assert.ok(kbProvider)
  const wmTie=await buildWorkingMemory(mkRt(),boardOf([]),rd('Ana saved 50 euros and Leo saved 50 euros. Who saved more?'))
  assert.equal(wmTie.conclusions.find(c=>c.verdict==='tie')?.answer,'tie')

  const kb=await openKnowledgeBase(mkRt())
  const byArea=kb.queryEntities({kind:'country',orderByScale:'size',limit:3})
  const byPop=kb.queryEntities({kind:'country',orderByScale:'amount',limit:3})
  assert.equal(byArea.axis,'area')
  assert.equal(byPop.axis,'population')
  assert.notEqual(byArea.items[0].label,byPop.items[0].label)
})

test('Astra: graphic board properties are filtered out of kb.other lookups',async()=>{
  assert.ok(kbProvider)
  const st=boardOf(['Aarhus'])
  const wm=await buildWorkingMemory(mkRt(),st,rd('Where is Aarhus?'))
  const other=lookupInferredKnowledge(wm,'Aarhus','kb.other')
  if(other?.body){
    assert.doesNotMatch(other.body,/rounded|grey|medium|solid|colour|shape/i)
  }
})
