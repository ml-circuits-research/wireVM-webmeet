// Review 11 workingMemory people/things/events retrieval, KB unit-conversion comparisons,
// knowledge-get explanatory coverage guard, and real intermediate knowledge-find step outcomes
// (Opus #11 §4 + Astra #11 §7, §8).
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
import {openSmallTalk,openReasoning,resolveTalkMenu,computeTalkStepOutcome,talkCallWires,talkInputWires,findLiteralWire} from '../../models/textVSA/smalltalk.mjs'
import {ackFallbackModule,dialogReply,isGroundedKnowledgeGetSubject} from '../../wireVMTools/common/dialog.mjs'
import {buildWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import {computeReasonCalc} from '../../wireVMTools/misc/reasoning/calc.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'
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
  const tmp=mkdtempSync(join(tmpdir(),'wvm-rev11-test-'))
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
const replyOf=res=>String(res?.presentation?.text??res?.response??'')

test('Opus #11 §4 Task 1.1: named third-party people and possessed things answer from workingMemory/sessionState on full page path',async()=>{
  // 1. "My aunt Greta is a nurse." -> "What is Greta's job?"
  let s1=start(initial([]),'')
  const t1=await cand.model.run(cand.runtime,s1,mkRd('My aunt Greta is a nurse.'),'My aunt Greta is a nurse.')
  s1=t1.session??s1
  const q1Rd=mkRd("What is Greta's job?")
  const wm1=await buildWorkingMemory(cand.runtime,s1,q1Rd)
  assert.equal(wm1.facts.some(f=>f.source==='biography-0'&&f.subject==='Job'),false,"lowercase 'job' must never attach ancient biography-0 Job")
  const t2=await cand.model.run(cand.runtime,s1,q1Rd,"What is Greta's job?")
  const repGreta=replyOf(t2)
  assert.match(repGreta,/nurse/i)
  assert.doesNotMatch(repGreta,/nothing on record|don['’]t know/i)

  // Possessive role query ("What is my aunt's job?") also resolves Greta -> nurse
  const t2Role=await cand.model.run(cand.runtime,s1,mkRd("What is my aunt's job?"),"What is my aunt's job?")
  assert.match(replyOf(t2Role),/nurse/i)

  // 2. "My sister Ioana lives in Oslo. My brother Pavel lives in Rome." -> "Where does Ioana live?" & "Where does Pavel live?"
  let s2=start(initial([]),'')
  const fam1=await cand.model.run(cand.runtime,s2,mkRd('My sister Ioana lives in Oslo. My brother Pavel lives in Rome.'),'My sister Ioana lives in Oslo. My brother Pavel lives in Rome.')
  s2=fam1.session??s2
  const famIoana=await cand.model.run(cand.runtime,s2,mkRd('Where does Ioana live?'),'Where does Ioana live?')
  s2=famIoana.session??s2
  const repIoana=replyOf(famIoana)
  assert.match(repIoana,/Oslo/)
  assert.doesNotMatch(repIoana,/Rome|nothing on record|don['’]t have that detail/i)

  const famPavel=await cand.model.run(cand.runtime,s2,mkRd('Where does Pavel live?'),'Where does Pavel live?')
  const repPavel=replyOf(famPavel)
  assert.match(repPavel,/Rome/)
  assert.doesNotMatch(repPavel,/Oslo|nothing on record|don['’]t have that detail/i)

  // 3. "Kurt has a boat." -> "What does Kurt have?"
  let s3=start(initial([]),'')
  const k1=await cand.model.run(cand.runtime,s3,mkRd('Kurt has a boat.'),'Kurt has a boat.')
  s3=k1.session??s3
  const k2=await cand.model.run(cand.runtime,s3,mkRd('What does Kurt have?'),'What does Kurt have?')
  const repKurt=replyOf(k2)
  assert.match(repKurt,/boat/i)
  assert.doesNotMatch(repKurt,/can['’]t find|nothing on record|don['’]t know/i)
  assert.equal((k2.session?.scene?.objects??[]).length,0,'question about Kurt must not invent board nodes')
})

test('Opus #11 §4 Task 1.2: visitor event/schedule dates and places are stored and answered cleanly on full page path',async()=>{
  // 1. "The dentist is on Thursday." -> "When is the dentist?"
  let s1=start(initial([]),'')
  s1=(await cand.model.run(cand.runtime,s1,mkRd('The dentist is on Thursday.'),'The dentist is on Thursday.')).session??s1
  const rDentist=await cand.model.run(cand.runtime,s1,mkRd('When is the dentist?'),'When is the dentist?')
  assert.match(replyOf(rDentist),/Thursday/i)

  // 2. "The party is on Saturday at Rita's place." -> "When is the party?" & "Where is the party?"
  let s2=start(initial([]),'')
  s2=(await cand.model.run(cand.runtime,s2,mkRd("The party is on Saturday at Rita's place."),"The party is on Saturday at Rita's place.")).session??s2
  const rPartyWhen=await cand.model.run(cand.runtime,s2,mkRd('When is the party?'),'When is the party?')
  s2=rPartyWhen.session??s2
  assert.match(replyOf(rPartyWhen),/Saturday/i)
  const rPartyWhere=await cand.model.run(cand.runtime,s2,mkRd('Where is the party?'),'Where is the party?')
  assert.match(replyOf(rPartyWhere),/Rita['’]s place/i)

  // 3. "Our meeting is on Friday in Berlin." -> "When is our meeting?" & "Where is our meeting?" & "Where is the meeting?"
  let s3=start(initial([]),'')
  s3=(await cand.model.run(cand.runtime,s3,mkRd('Our meeting is on Friday in Berlin.'),'Our meeting is on Friday in Berlin.')).session??s3
  const rMeetWhen=await cand.model.run(cand.runtime,s3,mkRd('When is our meeting?'),'When is our meeting?')
  s3=rMeetWhen.session??s3
  assert.match(replyOf(rMeetWhen),/Friday/i)
  const rMeetWhere=await cand.model.run(cand.runtime,s3,mkRd('Where is our meeting?'),'Where is our meeting?')
  s3=rMeetWhere.session??s3
  assert.match(replyOf(rMeetWhere),/Berlin/i)
  const rMeetThe=await cand.model.run(cand.runtime,s3,mkRd('Where is the meeting?'),'Where is the meeting?')
  assert.match(replyOf(rMeetThe),/Berlin/i)

  // 4. Physical movable artifacts without temporal schedule are NOT stored as static event_place
  const wmCoat=await buildWorkingMemory(cand.runtime,start(initial([]),''),mkRd('The coat is in the closet. Hana brings the coat to the porch. Where is the coat now?'))
  assert.equal(wmCoat.facts.some(f=>f.relation==='event_place'),false,'movable artifact must not create static event_place fact')
})

test('Opus #11 §4 Task 2: unit-conversion comparisons convert via knowledgeBase in both Deduction and tool.reason-calc, and refuse incompatible dimensions',async()=>{
  const s0=start(initial([]),'')

  // Full-page path across all 5 Opus unit prompts + negative polar + incompatible units
  const cases=[
    {q:'Is 3 km longer than 2500 m?',expect:/Yes.*3 km \(3000 m\).*2500 m/i,forbid:/3 is less than 2500/i},
    {q:'Which is heavier, 2 kg or 1500 g?',expect:/2 kg \(2000 g\).*heavier.*1500 g/i,forbid:/1500 is greater/i},
    {q:'Is 2 hours longer than 90 minutes?',expect:/Yes.*2 hours \(120 min\).*90 minutes/i,forbid:/2 is less than 90/i},
    {q:'Is 500 m shorter than 1 km?',expect:/Yes.*500 m.*shorter.*1 km \(1000 m\)/i,forbid:/500 is greater than 1/i},
    {q:'Is 150 cm taller than 1.2 m?',expect:/Yes.*150 cm.*taller.*1\.2 m \(120 cm\)/i,forbid:/150 is greater than 1\.2/i},
    {q:'Is 2 km longer than 2500 m?',expect:/No.*2 km \(2000 m\)/i,forbid:/Yes/i},
    {q:'Is 3 km heavier than 2 kg?',expect:/Cannot compare.*3 km.*2 kg/i,forbid:/3 is greater than 2/i}
  ]

  for(const {q,expect,forbid} of cases){
    const rd=mkRd(q)
    const wm=await buildWorkingMemory(cand.runtime,s0,rd)
    assert.ok(wm.conclusions.length>0,`${q}: expected workingMemory conclusion`)
    const res=await cand.model.run(cand.runtime,s0,rd,q)
    const rep=replyOf(res)
    assert.match(rep,expect,`${q}: unexpected reply ${JSON.stringify(rep)}`)
    assert.doesNotMatch(rep,forbid,`${q}: forbidden bare-number reply ${JSON.stringify(rep)}`)
  }

  // Direct tool.reason-calc (with workingMemory OFF) also converts units and refuses incompatible/bare mismatches
  const c1=computeReasonCalc('compare','3 km','2500 m',{reading:mkRd('Is 3 km longer than 2500 m?')})
  assert.equal(c1.ok,true)
  assert.equal(c1.relation,'greater')
  assert.match(c1.text,/Yes — 3 km \(3000 m\) is longer than 2500 m\./)

  const cBadDim=computeReasonCalc('compare','3 km','2 kg',{reading:mkRd('Is 3 km heavier than 2 kg?')})
  assert.equal(cBadDim.ok,false)
  assert.equal(cBadDim.incompatible,true)
  assert.match(cBadDim.text,/Cannot compare 3 km \(length\) and 2 kg \(mass\)/)

  const cBareVsUnit=computeReasonCalc('compare','2','90 minutes')
  assert.equal(cBareVsUnit.ok,false)
  assert.equal(cBareVsUnit.incompatible,true)

  const cPure=computeReasonCalc('compare','12','8')
  assert.equal(cPure.ok,true)
  assert.equal(cPure.relation,'greater')
})

test('Astra #11 §7 Task 3.1: knowledge-get explanatory coverage guard blocks ungrounded subjects while preserving valid follow-up anaphora and ellipsis',async()=>{
  const s0=start(initial([]),'')

  // 1. Direct coverage guard check: "What is the weight of that stone?" with subject="perch" -> false
  //    (even when prior turn had knowledgeFocus.term = 'perch', because 'that' modifies 'stone', NOT a standalone pronoun!)
  const rdStone=mkRd('What is the weight of that stone?')
  const sWithPerchFocus={...s0,knowledgeFocus:{term:'perch',source:'knowledge.general'}}
  const wmStone=await buildWorkingMemory(cand.runtime,sWithPerchFocus,rdStone)
  assert.equal(isGroundedKnowledgeGetSubject(rdStone,'perch',sWithPerchFocus,wmStone),false)

  // Execute forced knowledge-find("that" -> resolves via stale knowledgeFocus to "perch") + knowledge-get("kb.legs")
  // on "What is the weight of that stone?" -> must hit knowledge-get Explanatory Coverage Guard (status: 'no-evidence')!
  const stubMod={
    name:'smallTalk',
    async reply(ctx){
      const preview=talkInputWires('What is the weight of that stone?',chunker,0)
      const qWire=findLiteralWire(preview.wires,'that')
      return {
        action:'reply',
        replace:true,
        useToolReply:true,
        reply:'',
        calls:[
          {type:'tool.knowledge-find',args:{query:qWire.id,source:'knowledge.general'}},
          {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.legs',direction:'direction.value'}}
        ]
      }
    }
  }
  const rtStub={...cand.runtime,dialog:[stubMod]}
  const forcedRes=await dialogReply(rtStub,sWithPerchFocus,rdStone,{session:sWithPerchFocus,calls:[],receipts:[],observations:[],changed:false,response:''},null,'')
  assert.equal(forcedRes.response,"I don't know — I don't have enough information to answer that.")
  assert.ok(forcedRes.receipts.some(r=>r.type==='tool.knowledge-get'&&r.status==='no-evidence'))

  // 2. Full-page dlw-C-unk-221 / 239 oblique modifier false-subject cases ("under the vole's/quail's perch")
  for(const q of [
    "What is the exact weight of the unseen stone under the vole's perch?",
    "What is the exact weight of the unseen stone under the quail's perch?"
  ]){
    const rd=mkRd(q)
    const wm=await buildWorkingMemory(cand.runtime,s0,rd)
    assert.equal(isGroundedKnowledgeGetSubject(rd,'perch',s0,wm),false,`${q}: perch inside 'under' modifier must be rejected`)
    assert.equal(isGroundedKnowledgeGetSubject(rd,'vole',s0,wm),false,`${q}: vole inside 'under' modifier must be rejected`)
    assert.equal(isGroundedKnowledgeGetSubject(rd,'quail',s0,wm),false,`${q}: quail inside 'under' modifier must be rejected`)
    const delRes=await dialogReply({...cand.runtime,workingMemory:wm,grounded:wm},s0,rd,{session:s0,calls:[],receipts:[],observations:[],changed:false,response:''},null,'')
    assert.equal(delRes.response,"I don't know — I don't have enough information to answer that.")
    const res=await cand.model.run(cand.runtime,s0,rd,q)
    const rep=replyOf(res)
    if(!(res.calls??[]).some(c=>c.type.startsWith('tool.draw-'))){
      assert.equal(rep,"I don't know — I don't have enough information to answer that.")
    }
    assert.doesNotMatch(rep,/perch has 0 legs|quail has 2 legs/i)
  }

  // 3. Valid ellipsis & anaphora continue to work!
  let sFollow=start(initial([]),'')
  const f1=await cand.model.run(cand.runtime,sFollow,mkRd('What is the capital of Peru?'),'What is the capital of Peru?')
  sFollow=f1.session??sFollow
  assert.match(replyOf(f1),/Lima/)

  const f2=await cand.model.run(cand.runtime,sFollow,mkRd('And of Greece?'),'And of Greece?')
  sFollow=f2.session??sFollow
  assert.match(replyOf(f2),/Athens/)

  // Pronoun anaphora ("What is its population?" with knowledgeFocus='Greece', "How many legs does it have?" with knowledgeFocus='spider')
  const rdItsPop=mkRd('What is its population?')
  const wmItsPop=await buildWorkingMemory(cand.runtime,{...sFollow,knowledgeFocus:{term:'Greece',source:'knowledge.places'}},rdItsPop)
  assert.equal(isGroundedKnowledgeGetSubject(rdItsPop,'Greece',{...sFollow,knowledgeFocus:{term:'Greece',source:'knowledge.places'}},wmItsPop),true)

  const rdItLegs=mkRd('How many legs does it have?')
  const sSpider={...s0,knowledgeFocus:{term:'spider',source:'knowledge.general'}}
  const wmItLegs=await buildWorkingMemory(cand.runtime,sSpider,rdItLegs)
  assert.equal(isGroundedKnowledgeGetSubject(rdItLegs,'spider',sSpider,wmItLegs),true)
})

test('Astra #11 §8 Task 3.2: computeTalkStepOutcome emits real found vs empty vs unavailable outcomes for intermediate knowledge-find',async()=>{
  const s0=start(initial([]),'')
  // Prime KB with Peru and zxqvkblort tokens
  await buildWorkingMemory(cand.runtime,s0,mkRd('What is the capital of Peru?'))
  const hitRes=computeTalkStepOutcome(
    {type:'tool.knowledge-find',args:{query:'q1',source:'knowledge.places'}},
    {facts:null,reason:null},
    {textOfWire:()=>'Peru'}
  )
  assert.equal(hitRes.outcome?.status,'found')
  assert.ok(Number(hitRes.outcome?.total)>0)
  const hitWires=talkCallWires(1,{type:'tool.knowledge-find',args:{query:'literal.Peru',source:'knowledge.places'}},undefined,hitRes.outcome)
  assert.equal(get(hitWires[1],'status'),'found')
  assert.ok(Number(get(hitWires[2],'total'))>0)

  await buildWorkingMemory(cand.runtime,s0,mkRd('What is the capital of zxqvkblort?'))
  const missRes=computeTalkStepOutcome(
    {type:'tool.knowledge-find',args:{query:'q2',source:'knowledge.places'}},
    {facts:null,reason:null},
    {textOfWire:()=>'zxqvkblort'}
  )
  assert.equal(missRes.outcome?.status,'empty')
  assert.equal(missRes.outcome?.total,0)
  const missWires=talkCallWires(1,{type:'tool.knowledge-find',args:{query:'literal.zxqvkblort',source:'knowledge.places'}},undefined,missRes.outcome)
  assert.equal(get(missWires[1],'status'),'empty')
  assert.equal(get(missWires[2],'total'),'0')

  const unavailRes=computeTalkStepOutcome(
    {type:'tool.knowledge-find',args:{query:'q3',source:'knowledge.places'}},
    {facts:null,reason:null},
    {kb:null,workingMemory:null,textOfWire:()=>'Peru'}
  )
  assert.deepEqual(unavailRes.outcome,{status:'unavailable'})
})
