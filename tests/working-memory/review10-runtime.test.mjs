// Review 10 runtime, execution & cognitive-architecture tests (Opus #10 + Astra #10).
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {loadCandidate} from '../../tools/simulation/load.mjs'
import {openSmallTalk,openReasoning,resolveTalkMenu} from '../../models/textVSA/smalltalk.mjs'
import {ackFallbackModule} from '../../wireVMTools/common/dialog.mjs'
import {buildWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyReasonState,applyReasonAssert,solveReasonQuery} from '../../wireVMTools/misc/reasoning/solver.mjs'
import {isNumericNameValue,perform,emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {valueInSameClauseAsSubject} from '../../wireVMTools/profiling/frames.mjs'
import {sessionStateView} from '../../wireVMTools/common/state.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {handle,wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const wasmBuf=Uint8Array.from(wasmBytes).buffer
const chunker=await loadChunker(readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:wasmBytes})
const cs=await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz')))
setDefaultCommonsense(cs)

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(WS,'wireVM-webmeet/dist/build/knowledge'),
    join(WS,'sop-llm-dataset/worlds/common/catalog')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)throw Error('Missing knowledge build')
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-rev10-test-'))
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
const labels=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
const axes=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
const toBuf=p=>Uint8Array.from(readFileSync(join(ROOT,p))).buffer
const sharedBuf=toBuf('models/textVSA/weights/starts162.zip')
const stBuf=toBuf('models/textVSA/weights/smalltalk.zip')
const rBuf=toBuf('models/textVSA/weights/reasoning.zip')
const stMenu=await resolveTalkMenu(labels,axes,(await unpack(stBuf.slice(0))).get('manifest.json')?.dataset)
const rMenu=await resolveTalkMenu(labels,axes,(await unpack(rBuf.slice(0))).get('manifest.json')?.dataset)
const cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
installCircuits(cand.model)
const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})
cand.runtime.host={...cand.runtime.host,smallTalk:true,groundedContext:true,kbProvider}
cand.runtime.lib.knowledgeProvider=kbProvider
cand.runtime.dialog=[rMod,stMod,...(cand.runtime.host.acknowledge?[ackFallbackModule(cand.runtime.host.acknowledge)]:[])]

after(async()=>{
  await cand.runtime.lib.close()
  kbProvider.close()
})

const mkRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)r.fromChunker=true;return r}

test('Opus #10 §2c: numeric and cross-clause names are rejected across facts.mjs, frames.mjs, smalltalk.mjs and live Chat',async()=>{
  // 1. Numeric values rejected as names
  for(const bad of ['40','six','forty','forty-two','twenty five','first','12']){
    assert.equal(isNumericNameValue(bad),true,`expected numeric rejection on ${bad}`)
  }
  for(const good of ['Clara','Milo','Thomas','Atlas','A1']){
    assert.equal(isNumericNameValue(good),false,`expected non-numeric acceptance on ${good}`)
  }

  // Direct facts.mjs perform() rejects numeric name on any subject
  const book=cand.runtime.host.book??cand.runtime.lib.config.book
  const mem=new Map([
    ['user',wire('user','channel.turn',atom('speaker','user'))],
    ['subj',wire('subj','dialog.subject',str('key','user'),str('category','person'))],
    ['pred',wire('pred','dialog.predicate',str('name','name'),str('confirm','your name is {value}.'))],
    ['addr',wire('addr','dialog.address',ref('subject','subj'),ref('field','pred'))],
    ['val',wire('val','vm.value',str('text','forty'))]
  ])
  let n=0
  assert.throws(()=>perform({
    book,op:'write',args:{address:'addr',value:'val'},mem,evidence:new Set(['val']),
    id:()=>'w'+(++n),put:w=>{mem.set(w.id,w);return w},answer:()=>{}
  },emptyWorld(),[]),/Numeric value is not a name/)

  // 2. Same-clause check rejects cross-clause value/subject pairings and accepts same-clause pairings
  const rdMixed=mkRd('My dad is Thomas and my cat is Milo.')
  assert.equal(valueInSameClauseAsSubject(rdMixed,{subjectKey:'user',roleName:'dad',valueText:'Thomas'}),true)
  assert.equal(valueInSameClauseAsSubject(rdMixed,{subjectKey:'user',roleName:'cat',valueText:'Milo'}),true)
  assert.equal(valueInSameClauseAsSubject(rdMixed,{subjectKey:'user',roleName:'cat',valueText:'Thomas'}),false)
  assert.equal(valueInSameClauseAsSubject(rdMixed,{subjectKey:'user',roleName:'dad',valueText:'Milo'}),false)
  assert.equal(valueInSameClauseAsSubject(rdMixed,{subjectKey:'user',roleName:'',valueText:'Thomas'}),false)

  // 3. Live full-page test on Opus's exact sentence + follow-up question
  let s=start(initial([]),'')
  const r1=await cand.model.run(cand.runtime,s,mkRd('My dad is forty and my cat is six.'),'My dad is forty and my cat is six.')
  s=r1.session??s
  assert.equal((s.world?.journal??[]).some(f=>f.field==='name'),false,`expected zero stored name facts, got ${JSON.stringify(s.world?.journal)}`)
  const r2=await cand.model.run(cand.runtime,s,mkRd('What is my cat called?'),'What is my cat called?')
  const reply2=String(r2.presentation?.text??r2.response??'')
  assert.doesNotMatch(reply2,/forty/i)
})

test('Opus #10 §3: workingMemory set/conclusion is surfaced cleanly without inventing board edits, and unit comparisons are never duplicated',async()=>{
  // 1. "Name the 3 longest rivers in Africa." surfaces Nile, Congo, Niger cleanly without changing the board
  const s0=start(initial([]),'')
  const rRivers=await cand.model.run(cand.runtime,s0,mkRd('Name the 3 longest rivers in Africa.'),'Name the 3 longest rivers in Africa.')
  const repRivers=String(rRivers.presentation?.text??rRivers.response??'')
  assert.match(repRivers,/Nile/)
  assert.match(repRivers,/Congo/)
  assert.match(repRivers,/Niger/)
  assert.equal((rRivers.session?.scene?.objects??[]).length,0,'must not invent board nodes on a verbal question')

  // 2. "Group the birds." surfaces matching board node(s) before saying it left the drawing unchanged (no invented edit!)
  const sBirds=start(initial([['Pond','grey'],['Reed','grey'],['Heron','grey'],['Bridge','grey']]),'')
  const rBirds=await cand.model.run(cand.runtime,sBirds,mkRd('Group the birds.'),'Group the birds.')
  const repBirds=String(rBirds.presentation?.text??rBirds.response??'')
  assert.match(repBirds,/Heron/)
  assert.equal((rBirds.session?.scene?.objects??[]).filter(o=>o.kind==='group').length,0,'must not invent an unpredicted group op')

  // 3. Unit comparison is never printed twice and never followed by "I don't know"
  const rJug=await cand.model.run(cand.runtime,s0,mkRd('A jug holds 2 l and a glass holds 300 ml. Which holds more?'),'A jug holds 2 l and a glass holds 300 ml. Which holds more?')
  const repJug=String(rJug.presentation?.text??rJug.response??'')
  const matches=repJug.match(/jug \(2 l\) is more than glass \(300 ml\)\./gi)??[]
  assert.equal(matches.length,1,`expected comparison line exactly once, got: ${JSON.stringify(repJug)}`)
  assert.doesNotMatch(repJug,/i don’t know|i don't know/i)
  assert.doesNotMatch(repJug,/\b600\b/)
})

test('Astra #10 §4: tool.draw-bar accepts omitted amount when numeric values come from workingMemory ranked set or facts',async()=>{
  const s0=start(initial([]),'')
  const msg='Show the two largest islands of Greece.'
  const rd=mkRd(msg)
  const wm=await buildWorkingMemory(cand.runtime,s0,rd)
  assert.ok(wm.sets.length>0)
  const rtWithWm={...cand.runtime,workingMemory:wm,grounded:wm}
  const tx=request(rtWithWm,s0,rd)
  const labelWire=tx.inputWires.find(w=>w.type==='vm.value')
  assert.ok(labelWire)
  let step=0
  const res=await tx.predict({begin:()=>()=>step++===0?{type:'tool.draw-bar',args:{label:labelWire.id}}:null})
  assert.ok(!res.error,res.error)
  assert.deepEqual((res.session?.scene?.bars??[]).map(([k])=>k),['Crete','Euboea'])

  // Ungrounded bogus non-numeric amount ("the") is rejected cleanly
  const rtOff={...cand.runtime,host:{...cand.runtime.host,groundedContext:false}}
  const rdPlain=mkRd('Draw the bars.')
  const txOff=request(rtOff,s0,rdPlain)
  let step2=0
  const resBad=await txOff.predict({
    begin:()=>()=>step2++===0
      ?{type:'tool.draw-bar',args:{label:'literal.'+handle('bars'),amount:'literal.'+handle('the')}}
      :null
  })
  assert.ok(resBad.error||resBad.receipts?.some(r=>r.issue),'expected bogus literal.the bar amount to be rejected')
})

test('Astra #10 §7: narrative questions mentioning a given name ("Idris") never leak unrelated biography facts, and Turn-0 habitat contrasts stay intact',async()=>{
  const s0=start(initial([]),'')
  for(const msg of [
    'What tune was Idris humming?',
    'Idris tucked a folded note into his pocket. What did the note say?'
  ]){
    const rd=mkRd(msg)
    const wm=await buildWorkingMemory(cand.runtime,s0,rd)
    assert.equal(wm.facts.some(f=>f.source==='biography-0'),false,`${msg}: must not attach ancient biography-0 facts to narrative Idris`)
    const res=await cand.model.run(cand.runtime,s0,rd,msg)
    const reply=String(res.presentation?.text??res.response??'')
    assert.doesNotMatch(reply,/Babylon|-3500|RELIGIOUS FIGURE/i,`${msg}: leaked Idris biography in ${reply}`)
  }

  // Real biographical query still works cleanly
  const rdDarwin=mkRd('Where was Charles Darwin born?')
  const wmDarwin=await buildWorkingMemory(cand.runtime,s0,rdDarwin)
  assert.ok(wmDarwin.conclusions.some(c=>c.rel==='birthplace'&&/Shrewsbury/i.test(c.answer)))

  // solver.mjs Turn-0 same-turn at_loc premises are both retained (E_property_contrast)
  let rs=emptyReasonState()
  rs=applyReasonAssert(rs,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'tern',object:'bird'},{cs,turn:0}).reason
  rs=applyReasonAssert(rs,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'bird',object:'forest'},{cs,turn:0}).reason
  rs=applyReasonAssert(rs,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'bird',object:'coast'},{cs,turn:0}).reason
  assert.equal(rs.premises.filter(p=>p.rel==='at_loc'&&p.subject==='bird').length,2,'same-turn Turn-0 at_loc premises must not overwrite each other')
  // Later-turn correction still supersedes earlier turn
  rs=applyReasonAssert(rs,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'bird',object:'marsh'},{cs,turn:2}).reason
  assert.deepEqual(rs.premises.filter(p=>p.rel==='at_loc'&&p.subject==='bird').map(p=>p.object),['marsh'])
  assert.equal(solveReasonQuery(rs,{op:'rop.check',rel:'rel.at_loc',subject:'tern',object:'marsh'},{cs}).verdict,'yes')
})

test('Astra #10 §9: assistant question keeps openExchange unanswered until a subsequent user turn replies, and session-retrieval has zero local verb lists',async()=>{
  // 1. Ambiguous selection asks a question on Turn 1 -> openExchange stays open (answered === false) until Turn 2!
  const s0=start(initial([['Kiln 1','red'],['Kiln 2','red']]),'')
  const r1=await cand.model.run(cand.runtime,s0,mkRd('Select the red node.'),'Select the red node.')
  const s1=r1.session
  const lastEx1=s1.history.at(-1)
  assert.ok(lastEx1?.question,`expected open question on Turn 1, got ${JSON.stringify(lastEx1)}`)
  assert.equal(lastEx1.answered,false,'assistant question text on Turn 1 must never mark answered=true')
  assert.equal(sessionStateView(s1).openExchange?.id,lastEx1.id)

  // Subsequent user turn answers and closes openExchange
  const r2=await cand.model.run(cand.runtime,s1,mkRd('Select Kiln 2.'),'Select Kiln 2.')
  const s2=r2.session
  const closedEx1=s2.history.find(ex=>ex.id===lastEx1.id)
  assert.equal(closedEx1?.answered,true,'subsequent user turn must mark prior openExchange answered=true')
  assert.equal(sessionStateView(s2).openExchange,null)

  // 2. session-retrieval.mjs contains zero local stay/work/residence/birth verb lists and uses knowledgeBase
  const srSrc=readFileSync(join(ROOT,'wireVMTools/common/working-memory/session-retrieval.mjs'),'utf8')
  for(const banned of ['STAY_LEMMAS','WORK_LEMMAS','LIVE_LEMMAS','BORN_LEMMAS','GROW_LEMMAS']){
    assert.doesNotMatch(srSrc,new RegExp(`\\b${banned}\\b`),`session-retrieval.mjs must not define ${banned}`)
  }
  const wmWork=await buildWorkingMemory(cand.runtime,start(initial([]),''),mkRd('My sister Irina works as an audiologist in Brno. She lives in Vienna and was born in Graz.'))
  assert.ok(wmWork.facts.some(f=>f.subject==='Irina'&&f.relation==='occupation'&&f.value==='audiologist'))
  assert.ok(wmWork.facts.some(f=>f.subject==='Irina'&&f.relation==='workplace_loc'&&f.value==='Brno'))
  assert.ok(wmWork.facts.some(f=>f.subject==='Irina'&&f.relation==='residence'&&f.value==='Vienna'))
  assert.ok(wmWork.facts.some(f=>f.subject==='Irina'&&f.relation==='born_in'&&f.value==='Graz'))

  // 3. Multi-part model.run result is structuredClone-safe for browser Web Worker postMessage
  const msgIslands='Add Small Island and Great Island. Connect Small Island to Great Island.'
  const rIslands=await cand.model.run(cand.runtime,start(initial([]),''),mkRd(msgIslands),msgIslands)
  const cloned=structuredClone(rIslands)
  assert.deepEqual(cloned.session.scene.objects.filter(o=>o.kind==='node').map(o=>o.label).sort(),['Great Island','Small Island'])
  assert.equal(cloned.session.scene.objects.filter(o=>o.kind==='edge').length,1)
})
