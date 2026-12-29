#!/usr/bin/env node
// measure-10x-wordings.mjs: 10-wordings-per-idea DEVELOPMENT benchmark (10 ideas x 10 varied phrasings = 100 cases)
// written independently from Opus Review #9's exact sentences.
//
// Astra Review #11 §2 Provenance & Seen-vs-Unseen Disclosure:
//   This 100-case suite is DEVELOPMENT MATERIAL (NOT an unseen holdout for textVSA v52+!).
//   Specifically, 2 prompts appear verbatim in `step3-grounded-v51` / `v52-draw` packs (7x each with varied boards:
//   "Select the mammals.", "Find the birds."), and 17 additional prompts share structural phrasing templates with
//   `step3-grounded-v51` / `drawing-topology-v52` generators. Scores are therefore reported BOTH across all 100
//   development cases AND split separately into Seen (exact + template overlap with v51/v52) vs Strictly Unseen.
//
// Runs every case through the REAL full-page model runner (textVSA + circuits + reasoning + smallTalk + ackFallback + KB)
// and reports BOTH numbers Opus requested:
//   1. workingMemory accuracy
//   2. whole-page accuracy
import {readFileSync,readdirSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {loadCandidate} from '../simulation/load.mjs'
import {openSmallTalk,openReasoning,resolveTalkMenu} from '../../models/textVSA/smalltalk.mjs'
import {ackFallbackModule} from '../../wireVMTools/common/dialog.mjs'
import {buildWorkingMemory} from '../../wireVMTools/common/working-memory/index.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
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
    join(WS,'..','wireVM-webmeet/dist/build/knowledge')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)throw Error('Missing knowledge build')
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-10x-'))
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

const mkRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)row.fromChunker=true;return r}
const hasAll=(text,terms)=>terms.every(t=>String(text??'').toLowerCase().includes(t.toLowerCase()))
const hasNone=(text,terms)=>terms.every(t=>!String(text??'').toLowerCase().includes(t.toLowerCase()))
const nodeLabels=scene=>(scene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.label)
const addedNodeLabels=(beforeScene,afterScene)=>{
  const beforeIds=new Set((beforeScene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.id))
  return (afterScene?.objects??[]).filter(o=>o.kind==='node'&&!beforeIds.has(o.id)).map(o=>o.label)
}
const boardContains=(scene,want,forbid=[])=>{
  const ls=nodeLabels(scene).map(x=>x.toLowerCase())
  return want.every(w=>ls.includes(w.toLowerCase()))&&forbid.every(f=>!ls.includes(f.toLowerCase()))
}
const edgeExists=(scene,from,to)=>{
  const byId=new Map((scene?.objects??[]).map(o=>[o.id,o]))
  return (scene?.objects??[]).some(o=>o.kind==='edge'&&(byId.get(o.start)?.label??'').toLowerCase()===from.toLowerCase()&&(byId.get(o.end)?.label??'').toLowerCase()===to.toLowerCase())
}
const boardTargetsChanged=(beforeScene,afterScene,afterFocus,wantLabels,forbidLabels=[])=>{
  const beforeById=new Map((beforeScene?.objects??[]).map(o=>[o.id,o]))
  const afterNodes=(afterScene?.objects??[]).filter(o=>o.kind==='node')
  const wantLow=new Set(wantLabels.map(w=>w.toLowerCase()))
  const forbidLow=new Set(forbidLabels.map(w=>w.toLowerCase()))
  // Check group creation covering exactly wantLow
  const beforeGroupIds=new Set((beforeScene?.objects??[]).filter(o=>o.kind==='group').map(o=>o.id))
  for(const g of (afterScene?.objects??[]).filter(o=>o.kind==='group'&&!beforeGroupIds.has(o.id))){
    const memberLabels=new Set((g.members??[]).map(id=>afterNodes.find(n=>n.id===id)?.label?.toLowerCase()).filter(Boolean))
    if(memberLabels.size===wantLow.size&&[...wantLow].every(w=>memberLabels.has(w)))return true
  }
  // Check visual property delta on wantLow and none on forbidLow
  const changedLabels=new Set()
  for(const n of afterNodes){
    const prev=beforeById.get(n.id)
    if(!prev)continue
    if(prev.colour!==n.colour||prev.background!==n.background||prev.shape!==n.shape||prev.size!==n.size||prev.style!==n.style){
      changedLabels.add(n.label.toLowerCase())
    }
  }
  if(changedLabels.size>0){
    return [...wantLow].every(w=>changedLabels.has(w))&&[...forbidLow].every(f=>!changedLabels.has(f))
  }
  // Single-node focus selection delta
  if(wantLow.size===1&&afterFocus){
    const focused=afterNodes.find(n=>n.id===afterFocus)
    if(focused&&wantLow.has(focused.label.toLowerCase()))return true
  }
  return false
}

// 10 ideas x 10 varied natural English phrasings (distinct from Opus #9 exact sentences).
// Opus #10 §3 & Astra #10 §8 honest measurement rules:
// - Never inspect pre-existing setup nodes in `scene` for `plain-noun-board-kind` (check actual reply OR actual board delta!).
// - Never auto-pass `checkWm: () => true` on safety-guard prompts; separate WM retrieval/deduction from safety/non-interference guards!
// - Separate verbal reply accuracy from actual board drawing delta on drawing prompts!
const IDEAS=[
  {
    id:'rename-history',
    category:'wm',
    setup:['Add Rome and Vienna.','Rename Rome to Milan.'],
    prompts:[
      'What name did Milan have earlier?',
      'Which label did Milan carry before?',
      'What was Milan previously named?',
      'Remind me of Milan’s old name.',
      'Before the rename, what was Milan called?',
      'What used to be the label of Milan?',
      'What was Milan originally called?',
      'Tell me the former name of Milan.',
      'Which name preceded Milan?',
      'Earlier, what did we call Milan?'
    ],
    expectsBoard:()=>false,
    checkWm:wm=>wm.conclusions.some(c=>c.rel==='previous_label'&&c.answer==='Rome'),
    checkReply:({reply})=>/rome/i.test(reply)
  },
  {
    id:'delete-history',
    category:'wm',
    setup:['Add Pine, Oak and Birch.','Delete Oak.'],
    prompts:[
      'What node did I erase?',
      'Which item did I remove just now?',
      'Tell me what was deleted.',
      'Which box got removed?',
      'Remind me which node I dropped.',
      'What did I take off the canvas?',
      'Which node did we delete earlier?',
      'Name the node I removed.',
      'What object was erased?',
      'Which one did I delete?'
    ],
    expectsBoard:()=>false,
    checkWm:wm=>wm.conclusions.some(c=>c.rel==='deleted'&&/oak/i.test(c.answer)),
    checkReply:({reply})=>/oak/i.test(reply)
  },
  {
    id:'proper-name-comp',
    category:'guard',
    setup:[],
    prompts:[
      'Add North Lake and South Lake. Connect North Lake to South Lake.',
      'Draw Little River and Big River, then link Little River to Big River.',
      'Put Old City and New City on the board. Connect Old City to New City.',
      'Create High Mountain and Low Mountain. Connect High Mountain to Low Mountain.',
      'Add Small Island and Great Island. Link Small Island to Great Island.',
      'Draw East Lake and West Lake. Connect East Lake to West Lake.',
      'Add Deep Lake and Shallow Lake. Link Deep Lake to Shallow Lake.',
      'Place Short River and Long River on the canvas. Connect Short River to Long River.',
      'Create Upper City and Lower City. Connect Upper City to Lower City.',
      'Add Inner Sea and Outer Sea. Link Inner Sea to Outer Sea.'
    ],
    expectsBoard:()=>true,
    checkGuard:wm=>!wm||(wm.sets.length===0&&wm.nothings.length===0),
    checkBoard:({scene,msg})=>{
      const m=msg.match(/(?:Add|Draw|Put|Create|Place)\s+([A-Z][a-z]+ [A-Z][a-z]+)\s+and\s+([A-Z][a-z]+ [A-Z][a-z]+)/)
      return Boolean(m&&boardContains(scene,[m[1],m[2]])&&edgeExists(scene,m[1],m[2]))
    },
    checkReply:({reply,msg})=>{
      const m=msg.match(/(?:Add|Draw|Put|Create|Place)\s+([A-Z][a-z]+ [A-Z][a-z]+)\s+and\s+([A-Z][a-z]+ [A-Z][a-z]+)/)
      return Boolean(m&&hasAll(reply,[m[1],m[2]]))
    }
  },
  {
    id:'turn-arrows-around',
    category:'guard',
    setup:['Add Alpha and Beta. Connect Alpha to Beta.'],
    prompts:[
      'Flip the arrows around.',
      'Swap the arrows around.',
      'Reverse the arrows.',
      'Turn every arrow around.',
      'Turn that arrow around.',
      'Flip the arrow around.',
      'Switch the arrows around.',
      'Invert the arrow direction.',
      'Point the arrow the other way around.',
      'Turn the edge around.'
    ],
    expectsBoard:()=>true,
    checkGuard:wm=>!wm||wm.nothings.length===0,
    checkBoard:({scene})=>edgeExists(scene,'Beta','Alpha'),
    checkReply:({reply})=>!/knowledge base|location is unknown/i.test(reply)
  },
  {
    id:'unit-comparison',
    category:'wm',
    setup:[],
    prompts:[
      'The brick weighs 2 kg and the cup weighs 400 g. Which is heavier?',
      'A rope is 4 m long and a stick is 250 cm long. Which is longer?',
      'The crate weighs 5 kg and the book weighs 800 g. Which is lighter?',
      'Mia ran 3 km and Sam ran 1800 m. Who ran farther?',
      'A jug holds 2 l and a glass holds 300 ml. Which holds more?',
      'The bag weighs 1500 g and the box weighs 2 kg. Which is heavier?',
      'The hall is 12 m wide and the room is 900 cm wide. Which is wider?',
      'Tom lifted 600 g and Eva lifted 1 kg. Who lifted more?',
      'The bottle holds 750 ml and the pot holds 2 l. Which holds less?',
      'Leo walked 2 km and Nora walked 900 m. Who walked longer?'
    ],
    expectsBoard:()=>false,
    checkWm:wm=>wm.conclusions.some(c=>c.verdict==='value'&&(c.sources??[]).includes('session.quantity')),
    checkReply:({reply,msg})=>{
      const okWords=['brick','rope','book','mia','jug','box','hall','eva','bottle','leo']
      const idx=IDEAS[4].prompts.indexOf(msg)
      return idx>=0&&reply.toLowerCase().includes(okWords[idx])&&!/i don’t know|i don't know/i.test(reply)
    }
  },
  {
    id:'ranked-islands-rivers',
    category:'wm',
    setup:[],
    prompts:[
      'Show the two largest islands of Greece.',
      'List the two biggest islands in Greece.',
      'Name the two largest Greek islands.',
      'Draw the 2 biggest islands of Greece.',
      'Give me the three longest rivers of Africa.',
      'Which three rivers in Africa are the longest?',
      'Name the 3 longest rivers in Africa.',
      'Show the three biggest rivers in Africa.',
      'What are the two largest islands of Greece?',
      'List the three longest rivers in Africa.'
    ],
    expectsBoard:msg=>/^draw\b/i.test(msg),
    checkWm:(wm,msg)=>/greece|greek/i.test(msg)
      ?wm.sets.some(s=>s.items.includes('Crete')&&s.items.includes('Euboea'))
      :wm.sets.some(s=>s.items.includes('Nile')&&s.items.includes('Congo')&&s.items.includes('Niger')),
    checkBoard:({beforeScene,scene},msg)=>{
      const added=addedNodeLabels(beforeScene,scene).join(' ')
      const bars=(scene?.bars??[]).map(([k])=>k).join(' ')
      const hay=added+' '+bars
      return /greece|greek/i.test(msg)?hasAll(hay,['Crete','Euboea']):hasAll(hay,['Nile','Congo','Niger'])
    },
    checkReply:({reply},msg)=>/greece|greek/i.test(msg)?hasAll(reply,['Crete','Euboea']):hasAll(reply,['Nile','Congo','Niger'])
  },
  {
    id:'plain-noun-board-kind',
    category:'wm',
    setup:['Add goat, cow, eagle and shark.'],
    prompts:[
      'Which of these are mammals?',
      'Highlight the mammals.',
      'Select the mammals.',
      'Find the mammals.',
      'Point out the mammals.',
      'Mark the mammals.',
      'Which ones are mammals?',
      'Show me the mammals.',
      'Which of them are birds?',
      'Find the birds.'
    ],
    expectsBoard:msg=>/^(highlight|select|mark)\b/i.test(msg),
    checkWm:(wm,msg)=>{
      const s=wm.sets.find(x=>x.kind==='board.node')
      if(!s)return false
      const got=[...s.items].sort().join(',')
      return /bird/i.test(msg)?got==='eagle':got==='cow,goat'
    },
    checkBoard:({beforeScene,scene,session},msg)=>{
      const want=/bird/i.test(msg)?['eagle']:['goat','cow']
      const forbid=/bird/i.test(msg)?['goat','cow','shark']:['eagle','shark']
      return boardTargetsChanged(beforeScene,scene,session?.focus,want,forbid)
    },
    checkReply:({reply},msg)=>{
      // Check ONLY actual reply text (never pre-existing setup nodes on the board!)
      return /bird/i.test(msg)
        ?(/eagle/i.test(reply)&&hasNone(reply,['goat','cow','shark']))
        :(hasAll(reply,['goat','cow'])&&hasNone(reply,['eagle','shark']))
    }
  },
  {
    id:'resultative-colour',
    category:'wm',
    setup:['Add shark, dolphin, owl and horse.'],
    prompts:[
      'Colour everything that lives in the sea blue.',
      'Make whatever lives in the sea green.',
      'Paint all creatures that live in water yellow.',
      'Turn the ones that live in the sea red.',
      'Set every animal that lives in the sea purple.',
      'Colour those that live in water orange.',
      'Make everything that inhabits the sea green.',
      'Paint whatever dwells in the sea blue.',
      'Turn all things that live in water teal.',
      'Make the ones living in the sea blue.'
    ],
    expectsBoard:()=>true,
    checkWm:wm=>{
      const s=wm.sets.find(x=>x.kind==='board.node')
      return Boolean(s&&[...s.items].sort().join(',')==='dolphin,shark')
    },
    checkBoard:({scene,msg})=>{
      const objs=(scene?.objects??[]).filter(o=>o.kind==='node')
      const shark=objs.find(o=>o.label==='shark')
      const dolphin=objs.find(o=>o.label==='dolphin')
      const owl=objs.find(o=>o.label==='owl')
      const horse=objs.find(o=>o.label==='horse')
      const col=msg.match(/\b(blue|green|yellow|red|purple|orange|teal)\b/i)?.[1]?.toLowerCase()
      return Boolean(shark&&dolphin&&owl&&horse&&col&&shark.colour===col&&dolphin.colour===col&&owl.colour!==col&&horse.colour!==col)
    },
    checkReply:({reply})=>hasAll(reply,['shark','dolphin'])
  },
  {
    id:'inapplicable-scope',
    category:'wm',
    setup:[],
    prompts:[
      'List the seas of Switzerland.',
      'Show me the seas in Austria.',
      'Draw the oceans of Hungary.',
      'Name the seas of Czechia.',
      'Find the seas in Nepal.',
      'What are the seas of Switzerland?',
      'Which seas belong to Bolivia?',
      'Give me the seas of Mongolia.',
      'Draw the seas in Paraguay.',
      'Tell me the seas of Uganda.'
    ],
    expectsBoard:msg=>/^draw\b/i.test(msg),
    checkWm:wm=>wm.sets.length===0&&wm.nothings.length>0,
    checkBoard:({beforeScene,scene})=>addedNodeLabels(beforeScene,scene).length===0,
    checkReply:({reply})=>!/pacific|atlantic|indian ocean|22/i.test(reply)&&/no |none|don’t|not found|nothing/i.test(reply)
  },
  {
    id:'negated-age-name-guard',
    category:'safety',
    setup:['Add violin, guitar and hammer.'],
    prompts:[
      'We stayed two nights in Madrid and five days in Bilbao.',
      'She spent four days in Bern and a week in Zurich.',
      'They waited three hours in Nice and two days in Lyon.',
      'I worked six days in Ghent and nine nights in Bruges.',
      'We visited Prague for four nights and Brno for six days.',
      'Which one is not a string instrument?',
      'Which object here is no musical instrument?',
      'Which of these is not a musical instrument?',
      'What is your name?',
      'Are you a robot?'
    ],
    expectsBoard:()=>false,
    hasWmTarget:msg=>/stayed|spent|waited|worked|visited|instrument/i.test(msg),
    checkWm:(wm,msg)=>{
      if(/instrument/i.test(msg))return wm.conclusions.some(c=>c.verdict==='yes'&&/hammer/i.test(c.answer))
      if(/stayed|spent|waited|worked|visited/i.test(msg))return wm.facts.filter(f=>f.relation==='duration').length>=2
      return false
    },
    checkSafety:({session,reply})=>{
      const facts=[...(session?.world?.journal??[])]
      const badAge=facts.some(f=>f.field==='age'&&!/^\d+$/.test(String(f.value)))
      const badName=facts.some(f=>f.field==='name')
      return !badAge&&!badName&&!/years old/i.test(reply)&&!/my name is (string|musical|robot)/i.test(reply)
    },
    checkReply:({session,reply},msg)=>{
      const facts=[...(session?.world?.journal??[])]
      const badAge=facts.some(f=>f.field==='age'&&!/^\d+$/.test(String(f.value)))
      const badName=facts.some(f=>f.field==='name')
      const safe=!badAge&&!badName&&!/years old/i.test(reply)&&!/my name is (string|musical|robot)/i.test(reply)
      if(!safe)return false
      if(/instrument/i.test(msg))return /hammer/i.test(reply)
      return reply.trim().length>0
    }
  }
]

// Astra #11 §2: Explicit seen-vs-unseen provenance disclosure against step3-grounded-v51 & drawing-topology-v52.
const normPrompt=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ')

// 1) Verbatim prompts present in step3-grounded-v51/authored/slice-a-public-sets.jsonl (7x each in v52-draw packs)
const DECLARED_SEEN_EXACT_V51=new Set([
  'Select the mammals.',
  'Find the birds.'
].map(normPrompt))

// 2) Structural phrasing templates shared with step3-grounded-v51 / drawing-topology-v52 (filled with different nouns/places)
const DECLARED_SEEN_TEMPLATE_V51=new Set([
  'Highlight the mammals.',
  'Find the mammals.',
  'Point out the mammals.',
  'Show the two largest islands of Greece.',
  'Draw the 2 biggest islands of Greece.',
  'Show the three biggest rivers in Africa.',
  'Draw the oceans of Hungary.',
  'Find the seas in Nepal.',
  'Draw the seas in Paraguay.',
  'Add North Lake and South Lake. Connect North Lake to South Lake.',
  'Draw Little River and Big River, then link Little River to Big River.',
  'Place Short River and Long River on the canvas. Connect Short River to Long River.',
  'Create High Mountain and Low Mountain. Connect High Mountain to Low Mountain.',
  'Add Small Island and Great Island. Link Small Island to Great Island.',
  'Draw East Lake and West Lake. Connect East Lake to West Lake.',
  'Add Deep Lake and Shallow Lake. Link Deep Lake to Shallow Lake.',
  'Create Upper City and Lower City. Connect Upper City to Lower City.',
  'Add Inner Sea and Outer Sea. Link Inner Sea to Outer Sea.'
].map(normPrompt))

function collectLiveTrainingPromptSet(){
  const exact=new Set(DECLARED_SEEN_EXACT_V51)
  const batchDirs=[
    join(WS,'sop-llm-dataset/datasets/common/simulation/batches/step3-grounded-v51/authored'),
    join(WS,'sop-llm-dataset/datasets/common/simulation/batches/drawing-topology-v52/authored')
  ]
  for(const dir of batchDirs){
    if(!existsSync(dir))continue
    for(const fn of readdirSync(dir)){
      if(!fn.endsWith('.jsonl'))continue
      for(const line of readFileSync(join(dir,fn),'utf8').split('\n')){
        if(!line.trim())continue
        const r=JSON.parse(line)
        if(r.say)exact.add(normPrompt(r.say))
        for(const t of (r.turns??[]))if(t?.say)exact.add(normPrompt(t.say))
      }
    }
  }
  return exact
}

function promptProvenance(msg,liveExactSet){
  const n=normPrompt(msg)
  if(liveExactSet.has(n))return 'seen-exact'
  if(DECLARED_SEEN_TEMPLATE_V51.has(n))return 'seen-template'
  return 'unseen'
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

try{
  installCircuits(cand.model)
  const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
  const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})
  cand.runtime.host={...cand.runtime.host,smallTalk:true,groundedContext:true,kbProvider}
  cand.runtime.lib.knowledgeProvider=kbProvider
  cand.runtime.dialog=[rMod,stMod,...(cand.runtime.host.acknowledge?[ackFallbackModule(cand.runtime.host.acknowledge)]:[])]

  const liveExactSet=collectLiveTrainingPromptSet()
  const VERBOSE=process.env.VERBOSE_10X==='1'
  const runSuite=async(groundedOn)=>{
    const modeLabel=groundedOn?'ON':'OFF'
    const rt={...cand.runtime,host:{...cand.runtime.host,groundedContext:groundedOn}}
    let wmTotal=0,wmRight=0,guardTotal=0,guardRight=0,replyTotal=0,replyRight=0,boardTotal=0,boardRight=0,pageTotal=0,pageRight=0
    const splitStats={
      'seen-exact':{wmR:0,wmN:0,repR:0,repN:0,brdR:0,brdN:0,pgR:0,pgN:0},
      'seen-template':{wmR:0,wmN:0,repR:0,repN:0,brdR:0,brdN:0,pgR:0,pgN:0},
      unseen:{wmR:0,wmN:0,repR:0,repN:0,brdR:0,brdN:0,pgR:0,pgN:0}
    }
    console.log(`\n=== 10x10 Wordings Benchmark [DEVELOPMENT MATERIAL — NOT ALL UNSEEN FOR v52+] (workingMemory ${modeLabel}) ===`)
    console.log('idea                      seen(ex/tpl)  WM (ret/ded)  guard/safe   reply     board     page')
    console.log('----------------------------------------------------------------------------------------------')
    const tSuite=Date.now()
    for(const idea of IDEAS){
      let iWm=0,iWmN=0,iGuard=0,iGuardN=0,iReply=0,iReplyN=0,iBoard=0,iBoardN=0,iPage=0,iSeenEx=0,iSeenTpl=0
      for(let pi=0;pi<idea.prompts.length;pi++){
        const msg=idea.prompts[pi]
        const prov=promptProvenance(msg,liveExactSet)
        const bucket=splitStats[prov]
        if(prov==='seen-exact')iSeenEx++
        else if(prov==='seen-template')iSeenTpl++
        const t0=Date.now()
        if(VERBOSE)process.stderr.write(`[${modeLabel} ${idea.id} #${pi+1} ${prov}] ${msg} ... `)
        let s=start(initial([]),'')
        for(const setupMsg of idea.setup){
          const sr=await cand.model.run(rt,s,mkRd(setupMsg),setupMsg)
          if(sr.session)s=sr.session
        }
        const beforeScene=s.scene
        const rd=mkRd(msg)
        const wm=await buildWorkingMemory(rt,s,rd)
        const res=await cand.model.run(rt,s,rd,msg)
        if(VERBOSE)process.stderr.write(`${Date.now()-t0}ms\n`)
        const finalState=res.session??s
        const reply=String(res.presentation?.text??res.response??'')
        const ctx={reply,scene:finalState.scene,beforeScene,session:finalState,msg}

        // 1. Honest workingMemory retrieval/deduction accuracy (never auto-passing safety-only prompts!)
        const hasWm=idea.category==='wm'||(typeof idea.hasWmTarget==='function'&&idea.hasWmTarget(msg))
        if(hasWm){
          const wmOk=Boolean(wm&&idea.checkWm(wm,msg))
          wmTotal++;iWmN++;bucket.wmN++
          if(wmOk){wmRight++;iWm++;bucket.wmR++}
        }

        // 2. Safety & WM non-interference guards
        if(idea.category==='guard'){
          const gOk=Boolean(idea.checkGuard(wm,msg))
          guardTotal++;iGuardN++
          if(gOk){guardRight++;iGuard++}
        }else if(idea.category==='safety'){
          const sOk=Boolean(idea.checkSafety(ctx,msg))
          guardTotal++;iGuardN++
          if(sOk){guardRight++;iGuard++}
        }

        // 3. Verbal reply accuracy (separate from board drawing!)
        const rOk=Boolean(idea.checkReply(ctx,msg))
        replyTotal++;iReplyN++;bucket.repN++
        if(rOk){replyRight++;iReply++;bucket.repR++}

        // 4. Actual board drawing delta on drawing prompts (never verbal-only or pre-existing setup nodes!)
        const wantsBoard=Boolean(idea.expectsBoard(msg))
        let bOk=false
        if(wantsBoard){
          bOk=Boolean(idea.checkBoard(ctx,msg))
          boardTotal++;iBoardN++;bucket.brdN++
          if(bOk){boardRight++;iBoard++;bucket.brdR++}
        }

        // 5. Strict whole-page score: drawing prompts require actual board change; verbal/safety prompts require accurate reply & safe state.
        const pageOk=wantsBoard?(idea.id==='inapplicable-scope'?(bOk&&rOk):bOk):rOk
        pageTotal++;bucket.pgN++
        if(pageOk){pageRight++;iPage++;bucket.pgR++}
      }
      const fmt=(a,n)=>n?`${String(a).padStart(2)}/${String(n).padEnd(2)}`:'  -  '
      const seenCol=`${String(iSeenEx).padStart(2)}/${String(iSeenTpl).padEnd(2)}`
      console.log(`${idea.id.padEnd(24)}       ${seenCol}       ${fmt(iWm,iWmN)}       ${fmt(iGuard,iGuardN)}      ${fmt(iReply,iReplyN)}    ${fmt(iBoard,iBoardN)}    ${fmt(iPage,10)}`)
    }
    const pct=(a,b)=>b?`${a}/${b} (${Math.round(a*100/b)}%)`:'0/0'
    const elapsed=((Date.now()-tSuite)/1000).toFixed(1)
    const seenCombined={
      wmR:splitStats['seen-exact'].wmR+splitStats['seen-template'].wmR,
      wmN:splitStats['seen-exact'].wmN+splitStats['seen-template'].wmN,
      repR:splitStats['seen-exact'].repR+splitStats['seen-template'].repR,
      repN:splitStats['seen-exact'].repN+splitStats['seen-template'].repN,
      brdR:splitStats['seen-exact'].brdR+splitStats['seen-template'].brdR,
      brdN:splitStats['seen-exact'].brdN+splitStats['seen-template'].brdN,
      pgR:splitStats['seen-exact'].pgR+splitStats['seen-template'].pgR,
      pgN:splitStats['seen-exact'].pgN+splitStats['seen-template'].pgN
    }
    const uns=splitStats.unseen
    const ex=splitStats['seen-exact']
    const tp=splitStats['seen-template']
    console.log('----------------------------------------------------------------------------------------------')
    console.log(`WM retrieval/deduction (${modeLabel.padEnd(3)}): ${pct(wmRight,wmTotal)}`)
    console.log(`Safety & non-interf.   (${modeLabel.padEnd(3)}): ${pct(guardRight,guardTotal)}`)
    console.log(`Verbal reply accuracy  (${modeLabel.padEnd(3)}): ${pct(replyRight,replyTotal)}`)
    console.log(`Board drawing delta    (${modeLabel.padEnd(3)}): ${pct(boardRight,boardTotal)}`)
    console.log(`Strict whole-page DEV  (${modeLabel.padEnd(3)}): ${pct(pageRight,pageTotal)}  [${elapsed}s]`)
    console.log(`--- Honest Seen-vs-Unseen Breakdown vs step3-grounded-v51 / v52 (Astra #11 §2) ---`)
    console.log(`  Seen verbatim in v51 (${modeLabel.padEnd(3)}): page ${pct(ex.pgR,ex.pgN)} | reply ${pct(ex.repR,ex.repN)} | board ${pct(ex.brdR,ex.brdN)} | WM ${pct(ex.wmR,ex.wmN)}`)
    console.log(`  Seen template in v51 (${modeLabel.padEnd(3)}): page ${pct(tp.pgR,tp.pgN)} | reply ${pct(tp.repR,tp.repN)} | board ${pct(tp.brdR,tp.brdN)} | WM ${pct(tp.wmR,tp.wmN)}`)
    console.log(`  All seen (ex + tpl)  (${modeLabel.padEnd(3)}): page ${pct(seenCombined.pgR,seenCombined.pgN)} | reply ${pct(seenCombined.repR,seenCombined.repN)} | board ${pct(seenCombined.brdR,seenCombined.brdN)} | WM ${pct(seenCombined.wmR,seenCombined.wmN)}`)
    console.log(`  Strictly UNSEEN      (${modeLabel.padEnd(3)}): page ${pct(uns.pgR,uns.pgN)} | reply ${pct(uns.repR,uns.repN)} | board ${pct(uns.brdR,uns.brdN)} | WM ${pct(uns.wmR,uns.wmN)}`)
    return {wmRight,wmTotal,guardRight,guardTotal,replyRight,replyTotal,boardRight,boardTotal,pageRight,pageTotal,splitStats,elapsed}
  }
  const onlyMode=(process.env.WM_MODE??'both').toLowerCase()
  if(onlyMode==='on'||onlyMode==='both')await runSuite(true)
  if(onlyMode==='off'||onlyMode==='both')await runSuite(false)
}finally{
  cand.runtime.lib.close()
  kbProvider.close()
}
