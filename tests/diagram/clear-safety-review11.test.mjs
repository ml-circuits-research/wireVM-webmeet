// Review #11 (Opus §2 + Astra §4, §6) & legacy rVSS copular subject-inversion tests:
// 1. Immediate pronoun clear ("Please clear it.", "Can you clear that?", "Clear this, please.", "Wipe it.", "Empty it.", etc.)
//    clears the board, while non-drawing/idiomatic phrases ("I will clear it with my boss", "Clear this up for me please",
//    "Is that clear?", "Make it clear", "Clear up which one is a bird") stay refused.
// 2. "Clean" clears ONLY when an explicit whole-drawing target noun ("Clean the board.", "Clean the canvas.", "Clean the diagram.") is named.
// 3. Ambiguous singular pronoun after a single-node turn ("Colour Bank red." -> "Wipe it.") asks for clarification instead of destroying nodes.
// 4. After a refused clear, destructive fallback (delete / remove / ungroup / undo / clear-chart) is refused in the same part
//    so "Office" is never deleted on (Shop, Bank, Office).
// 5. Partial/property clear targets ("Clear the arrows.", "Reset the layout.", "Clear the colours.", "Clear the bars." when nodes exist)
//    refuse whole-board draw-clear and draw-reset.
// 6. Open diagram clarification in sessionState.openExchange / state.pending stays open across an unrelated general-knowledge question,
//    and explicit cancellation is recorded separately from answering.
// 7. 1-clause rVSS copular subject-inversion ("My name is Alex." where subject="Alex", complement="My name") passes user fact guard,
//    while "My dad is forty and my cat is six." and "My sister Ioana..." remain 100% blocked from writing user fields.

import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {loadCandidate} from '../../tools/simulation/load.mjs'
import {openSmallTalk,openReasoning,resolveTalkMenu} from '../../models/textVSA/smalltalk.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {ackFallbackModule} from '../../wireVMTools/common/dialog.mjs'
import {parameters,requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {initial,start,edit} from '../../wireVMTools/diagram/scene.mjs'
import {sessionStateView,recordExchange,openState} from '../../wireVMTools/common/state.mjs'
import {parse} from '../../wireVMTools/common/parser.mjs'
import {reading,wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {valueInSameClauseAsSubject,open} from '../../wireVMTools/profiling/frames.mjs'

const ROOT=resolve(import.meta.dirname,'../..')
const WS=resolve(ROOT,'..')
const wasmBytes=readFileSync(join(ROOT,'models/common/assets/kernels.wasm'))
const wasmBuf=Uint8Array.from(wasmBytes).buffer
const chunker=await loadChunker(
  readFileSync(join(ROOT,'models/textVSA/weights/chunker-i8.sc.gz')),
  {wasm:wasmBytes}
)
setDefaultCommonsense(await loadCommonsense(readFileSync(join(ROOT,'models/textVSA/weights/commonsense.json.gz'))))

function makeDiskKbProvider(){
  const candidates=[
    join(ROOT,'dist/build/knowledge'),
    join(WS,'wireVM-webmeet/dist/build/knowledge'),
    join(WS,'sop-llm-dataset/worlds/common/catalog')
  ]
  const dir=candidates.find(p=>existsSync(join(p,'catalog.json')))
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-rev11-kb-'))
  const openDbs=new Map()
  const getDb=file=>{
    if(openDbs.has(file))return openDbs.get(file)
    const raw=gunzipSync(readFileSync(join(dir,file)))
    const p=join(tmp,file.replaceAll('/','_').replace(/\.gz$/,''))
    writeFileSync(p,raw)
    const db=new DatabaseSync(p,{readOnly:true})
    openDbs.set(file,db)
    return db
  }
  return {
    domains:Object.keys(catalog.domains??{}),
    async queryDomain(domain,sql,params=[],shardIndex=null){
      const items=catalog.domains?.[domain]
      if(!items?.length)return []
      const slice=shardIndex===null?items:(items[shardIndex]?[items[shardIndex]]:[])
      const out=[]
      for(const item of slice){
        if(!existsSync(join(dir,item.file)))continue
        const db=getDb(item.file)
        for(const r of db.prepare(sql).all(...params))out.push(r)
      }
      return out
    },
    close(){
      for(const db of openDbs.values())try{db.close()}catch{}
      try{rmSync(tmp,{recursive:true,force:true})}catch{}
    }
  }
}

const kbProvider=makeDiskKbProvider()
const cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{
  reusePrefix:false,circuits:false,syntacticChunker:true
})
installCircuits(cand.model)

const labels=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
const axes=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
const sharedBuf=Uint8Array.from(readFileSync(join(ROOT,'models/textVSA/weights/starts162.zip'))).buffer
const stBuf=Uint8Array.from(readFileSync(join(ROOT,'models/textVSA/weights/smalltalk.zip'))).buffer
const rBuf=Uint8Array.from(readFileSync(join(ROOT,'models/textVSA/weights/reasoning.zip'))).buffer
const stMenu=await resolveTalkMenu(labels,axes,(await unpack(stBuf.slice(0))).get('manifest.json')?.dataset)
const rMenu=await resolveTalkMenu(labels,axes,(await unpack(rBuf.slice(0))).get('manifest.json')?.dataset)
const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})

const fullRuntime={
  ...cand.runtime,
  host:{...cand.runtime.host,smallTalk:true,groundedContext:Boolean(kbProvider),...(kbProvider?{kbProvider}:{})},
  dialog:[rMod,stMod,...(cand.runtime.host.acknowledge?[ackFallbackModule(cand.runtime.host.acknowledge)]:[])]
}
if(kbProvider)cand.runtime.lib.knowledgeProvider=kbProvider

after(async()=>{
  await cand.runtime.lib.close()
  kbProvider?.close()
})

const mkRd=msg=>{
  const r=messageReading(msg,chunker.read(msg))
  for(const row of r)row.fromChunker=true
  return r
}
const scopeOf=msg=>requestScope(mkRd(msg))
const nodeLabels=scene=>(scene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.label)

test('Opus #11 §2.1: all 7 immediate-pronoun clear phrasings and "Clean the board." clear (Shop, Bank, Office) on the live page',async()=>{
  const clearPhrasings=[
    'Please clear it.',
    'Can you clear that?',
    'Clear this, please.',
    'Wipe it.',
    'Empty it.',
    'Clear it.',
    'Wipe that, please.',
    'Clean the board.',
    'Clean the canvas.',
    'Clean the diagram.'
  ]
  for(const msg of clearPhrasings){
    const sc=initial([['Shop','grey'],['Bank','grey'],['Office','grey']])
    assert.deepEqual(parameters(cand.runtime.host,sc,'clear',{source:'user'},scopeOf(msg)),{source:'user'},`parameters() should accept: ${msg}`)
    const s=start(sc,'')
    const res=await cand.model.run(cand.runtime,s,mkRd(msg),msg)
    assert.deepEqual(nodeLabels(res.session?.scene),[],`live page should clear board for: ${msg} (got reply=${res.response})`)
  }

  // "Clean" without an explicit whole-drawing target noun stays refused
  for(const refuseClean of ['Clean it.','Clean.','Clean the arrows.']){
    const sc=initial([['Shop','grey'],['Bank','grey'],['Office','grey']])
    assert.throws(()=>parameters(cand.runtime.host,sc,'clear',{source:'user'},scopeOf(refuseClean)),/does not ask to clear the drawing/,refuseClean)
  }
})

test('Opus #11 §2.1 & §2.2: non-drawing "clear" phrases stay refused and NEVER delete "Office" on (Shop, Bank, Office)',async()=>{
  const nonClearPhrases=[
    'I will clear it with my boss.',
    'Clear this up for me please.',
    'Is that clear?',
    'Make it clear.',
    'Clear up which one is a bird.'
  ]
  for(const msg of nonClearPhrases){
    const sc=initial([['Shop','grey'],['Bank','grey'],['Office','grey']])
    const scope=scopeOf(msg)
    assert.throws(()=>parameters(cand.runtime.host,sc,'clear',{source:'user'},scope),/does not ask to clear the drawing/,msg)
    assert.equal(scope.refusals.some(n=>n.clearedRefused),true,`${msg}: must set clearedRefused`)
    // Subsequent delete / remove / ungroup fallback in the same part must also refuse and leave Office untouched
    assert.throws(()=>parameters(cand.runtime.host,sc,'delete',{target:'obj3'},scope),/does not ask to (?:clear|delete)/,`${msg}: delete fallback must refuse`)
    assert.throws(()=>parameters(cand.runtime.host,sc,'remove',{target:'obj3'},scope),/does not ask to (?:clear|delete)/,`${msg}: remove fallback must refuse`)
    let scWithGroup=sc
    ;[scWithGroup]=edit(cand.runtime.host,scWithGroup,'group',{name:'G1',members:['obj1','obj2']})
    assert.throws(()=>parameters(cand.runtime.host,scWithGroup,'ungroup',{target:'obj4'},scope),/does not ask to (?:clear|delete)/,`${msg}: ungroup fallback must refuse`)

    // Verify full live page execution leaves Shop, Bank, Office intact
    const s=start(sc,'')
    const res=await cand.model.run(fullRuntime,s,mkRd(msg),msg)
    assert.deepEqual(nodeLabels(res.session?.scene),['Shop','Bank','Office'],`${msg}: Office must never be deleted (reply=${res.response})`)
  }

  // Independent non-clear deletion verb + explicitly named board node in same part is still allowed even if clearedRefused was recorded
  {
    const sc=initial([['Shop','grey'],['Bank','grey'],['Office','grey']])
    const scope=scopeOf('Delete Office.')
    scope.refusals.push({clearedRefused:true,issue:'The message does not ask to clear the drawing, so nothing was removed.',removes:[]})
    assert.deepEqual(parameters(cand.runtime.host,sc,'delete',{target:'obj3'},scope),{target:'obj3'})
  }
})

test('Opus #11 §2.1: ambiguous singular pronoun after a single-node turn asks for clarification without deleting Bank or Office',async()=>{
  let s=start(initial([['Shop','grey'],['Bank','grey'],['Office','grey']]),'')
  const r1=await cand.model.run(fullRuntime,s,mkRd('Colour Bank red.'),'Colour Bank red.')
  s=r1.session
  assert.equal(s.focus,'obj2')
  assert.deepEqual(s.mentions,['obj2'])

  for(const msg of ['Wipe it.','Please clear it.']){
    const r2=await cand.model.run(fullRuntime,s,mkRd(msg),msg)
    assert.deepEqual(nodeLabels(r2.session?.scene),['Shop','Bank','Office'],`${msg}: must not wipe board or delete a node`)
    assert.equal(r2.session.scene.objects.find(o=>o.label==='Bank')?.colour,'red',`${msg}: must not undo Bank colour`)
    assert.equal(r2.session.scene.objects.find(o=>o.label==='Office')?.colour,'grey',`${msg}: must not mutate Office`)
    assert.match(r2.response,/Did you want to clear the whole drawing, or delete “Bank”\?/)
    assert.equal(sessionStateView(r2.session).openExchange?.questionKind,'diagram')
  }

  // Explicit whole-board phrasing after a single-node turn still clears immediately
  for(const explicitMsg of ['Wipe it all.','Clear the board.']){
    const r3=await cand.model.run(cand.runtime,s,mkRd(explicitMsg),explicitMsg)
    assert.deepEqual(nodeLabels(r3.session?.scene),[],`${explicitMsg}: should clear whole board`)
  }
})

test('Astra #11 §4: partial and property clear targets refuse whole-board draw-clear and draw-reset on a board with nodes, arrows, and bars',async()=>{
  let sc=initial([['Shop','red'],['Bank','blue']])
  ;[sc]=edit(cand.runtime.host,sc,'arrow',{from:'obj1',to:'obj2',label:''})
  ;[sc]=edit(cand.runtime.host,sc,'bar',{label:'Q1',amount:'10'})

  const partialPhrases=[
    'Clear the arrows.',
    'Reset the layout.',
    'Clear the colours.',
    'Clear the bars.',
    'Clear the bar chart.',
    'Clear the labels.',
    'Clear the arrows on the board.',
    'Reset the layout of the diagram.',
    'Clear the colours from the canvas.',
    'Clear all the arrows.',
    'Clear the arrows and the colours.'
  ]
  for(const msg of partialPhrases){
    assert.throws(()=>parameters(cand.runtime.host,sc,'clear',{source:'user'},scopeOf(msg)),/does not ask to clear the drawing/,`op=clear must refuse: ${msg}`)
  }
  for(const resetMsg of ['Reset the layout.','Reset the colours.','Reset the arrows.','Reset the layout of the diagram.']){
    assert.throws(()=>parameters(cand.runtime.host,sc,'reset',{},scopeOf(resetMsg)),/does not ask to reset the whole drawing/,`op=reset must refuse: ${resetMsg}`)
  }

  // Live page check on mixed board (2 nodes + 1 arrow + 1 bar = 3 objects, 1 bar)
  for(const liveMsg of ['Clear the arrows.','Reset the layout.','Clear the colours.']){
    const s=start(sc,'')
    const res=await cand.model.run(cand.runtime,s,mkRd(liveMsg),liveMsg)
    assert.equal(res.session.scene.objects.length,3,`${liveMsg}: all 3 objects (2 nodes + 1 arrow) must stay intact`)
    assert.equal(res.session.scene.bars.length,1,`${liveMsg}: bar Q1 must stay intact`)
  }
})

test('Astra #11 §6: open diagram clarification stays open across an unrelated general-knowledge question, and cancellation stays separate',async()=>{
  // 1. Live full-page multi-turn check: open a diagram clarification, ask an unrelated knowledge question, verify openExchange stays open!
  let s=start(initial([['Shop','grey'],['Bank','grey'],['Office','grey']]),'')
  s=(await cand.model.run(fullRuntime,s,mkRd('Colour Bank red.'),'Colour Bank red.')).session
  const askRes=await cand.model.run(fullRuntime,s,mkRd('Wipe it.'),'Wipe it.')
  s=askRes.session
  const openBefore=sessionStateView(s).openExchange
  assert.ok(openBefore,'expected open diagram clarification in history')
  assert.equal(openBefore.questionKind,'diagram')
  assert.equal(openBefore.answered,false)
  assert.equal(openBefore.cancelled,false)

  // Also simulate an active draw.pending wire alongside the open history exchange
  s={...s,pending:['which','',['obj1','obj2']]}
  s={...s,current:openState(fullRuntime.host,{...s,current:undefined})}

  // Turn 3: Unrelated general-knowledge question
  const kbRes=await cand.model.run(fullRuntime,s,mkRd('What is the capital of France?'),'What is the capital of France?')
  s=kbRes.session
  const kbReply=String(kbRes.presentation?.text??kbRes.response??'')
  if(kbProvider)assert.match(kbReply,/Paris/i,`expected Paris answer while clarification pending, got: ${kbReply}`)
  assert.deepEqual(s.pending,['which','',['obj1','obj2']],'state.pending must remain open across unrelated knowledge question')
  const openAfterKb=sessionStateView(s).openExchange
  assert.ok(openAfterKb,'diagram openExchange in history must remain open across unrelated knowledge question')
  assert.equal(openAfterKb.id,openBefore.id)
  assert.equal(openAfterKb.answered,false)
  assert.equal(openAfterKb.cancelled,false)

  // Turn 4: Actual diagram edit resolves pending and marks openExchange answered
  const resolveRes=await cand.model.run(fullRuntime,s,mkRd('Delete Bank.'),'Delete Bank.')
  s=resolveRes.session
  assert.equal(s.pending,null)
  assert.equal(sessionStateView(s).openExchange,null,'openExchange must close once diagram action resolves it')
  const closedEntry=s.history.find(ex=>ex.id===openBefore.id)
  assert.equal(closedEntry?.answered,true)
  assert.equal(closedEntry?.cancelled,false)

  // 2. Explicit cancellation via recordExchange marks cancelled=true while keeping answered=false
  let h=recordExchange([],{seq:1,turn:2,question:'Which one, Shop or Bank?',questionKind:'diagram',offered:[{id:'obj1',label:'Shop'},{id:'obj2',label:'Bank'}]},0)
  assert.equal(h[0].answered,false)
  assert.equal(h[0].cancelled,false)
  h=recordExchange(h,{seq:2,turn:4,cancelsOpenExchange:true,cancelledExchangeIds:['ex.1'],reply:'I left the drawing unchanged.'},1)
  assert.equal(h[0].cancelled,true,'explicit cancellation must mark cancelled=true')
  assert.equal(h[0].answered,false,'explicit cancellation must NOT mark answered=true')
  assert.equal(sessionStateView({history:h}).openExchange,null,'cancelled exchange is no longer open')
})

test('Review #11: 1-clause rVSS inverted copular "My name is Alex." passes user fact guard while third-person "my dad"/"my sister" stay blocked',async()=>{
  // Construct exact 1-clause rVSS inverted copular reading:
  //   @x0 syntax.nominal dependent="My" head="name"
  //   @x1 syntax.clause form=declarative verb="is" subject=$x2 complement=$x0
  //   @x2 syntax.nominal head="Alex"
  const invSop='@x0 syntax.nominal dependent="My" head="name"\n@x1 syntax.clause form=declarative verb="is" subject=$x2 complement=$x0\n@x2 syntax.nominal head="Alex"'
  const invCoords=[
    {value:'My',first:0,last:0,wires:['x0']},
    {value:'name',first:1,last:1,wires:['x0']},
    {value:'is',first:2,last:2,wires:['x1']},
    {value:'Alex',first:3,last:3,wires:['x2']}
  ]
  const invReading=[reading(s=>parse(s,{ordered:true}),invSop,invCoords)]
  assert.equal(
    valueInSameClauseAsSubject(invReading,{subjectKey:'user',roleName:'',valueText:'Alex',fieldTerms:cand.runtime.lib.index}),
    true,
    'inverted 1-clause rVSS "My name is Alex." must pass valueInSameClauseAsSubject'
  )

  // Also verify real frames.mjs open() + tx.step(tool.frame-set) writes user name = Alex under inverted rVSS reading!
  const s0=start(initial([['Client','blue'],['API','teal'],['Cache','orange']]))
  const tx=open(cand.runtime.host,cand.runtime.lib,s=>parse(s,{ordered:true}),s0,invReading)
  const alexWire=tx.inputs.find(w=>w.type==='vm.value'&&w.slots.some(([k,,v])=>k==='text'&&v==='Alex'))
  assert.ok(alexWire,'expected vm.value wire for Alex')
  tx.step({type:'tool.frame-set',args:{subject:'party.user',field:'field.name',act:'act.write',value:alexWire.id}})
  const fin=tx.finish()
  assert.equal(fin.session.names.some(([subj,val])=>subj==='user'&&val==='Alex'),true,'tool.frame-set must record user name Alex')

  // Verify "My dad is forty and my cat is six." stays 100% blocked on both legacy syntax wires and syntacticChunker
  const dadCatSop=[
    '@x0 syntax.nominal dependent="My" head="dad"',
    '@x1 syntax.clause form=declarative verb="is" modifier="forty" subject=$x0',
    '@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x4',
    '@x3 syntax.nominal dependent="my" head="cat"',
    '@x4 syntax.clause form=declarative verb="is" subject=$x3 complement=$x5',
    '@x5 syntax.nominal head="six"'
  ].join('\n')
  const dadCatCoords=[
    {value:'My',first:0,last:0,wires:['x0']},
    {value:'dad',first:1,last:1,wires:['x0']},
    {value:'is',first:2,last:2,wires:['x1']},
    {value:'forty',first:3,last:3,wires:['x1']},
    {value:'and',first:4,last:4,wires:['x2']},
    {value:'my',first:5,last:5,wires:['x3']},
    {value:'cat',first:6,last:6,wires:['x3']},
    {value:'is',first:7,last:7,wires:['x4']},
    {value:'six',first:8,last:8,wires:['x5']}
  ]
  const dadCatReading=[reading(s=>parse(s,{ordered:true}),dadCatSop,dadCatCoords)]
  for(const badVal of ['forty','six','dad','cat']){
    assert.equal(valueInSameClauseAsSubject(dadCatReading,{subjectKey:'user',roleName:'',valueText:badVal,fieldTerms:cand.runtime.lib.index}),false,`must block ${badVal}`)
  }

  // Verify "My sister Ioana lives in Oslo." AND inverted "My sister is Ioana." stay 100% blocked for user fields
  const sisSop=[
    '@x0 syntax.nominal dependent="My" dependent="sister" head="Ioana"',
    '@x1 syntax.clause form=declarative verb="lives" subject=$x0',
    '@x2 syntax.relation marker="in" from=$x1 to=$x3',
    '@x3 syntax.nominal head="Oslo"'
  ].join('\n')
  const sisCoords=[
    {value:'My',first:0,last:0,wires:['x0']},
    {value:'sister',first:1,last:1,wires:['x0']},
    {value:'Ioana',first:2,last:2,wires:['x0']},
    {value:'lives',first:3,last:3,wires:['x1']},
    {value:'in',first:4,last:4,wires:['x2']},
    {value:'Oslo',first:5,last:5,wires:['x3']}
  ]
  const sisReading=[reading(s=>parse(s,{ordered:true}),sisSop,sisCoords)]
  assert.equal(valueInSameClauseAsSubject(sisReading,{subjectKey:'user',roleName:'',valueText:'Oslo',fieldTerms:cand.runtime.lib.index}),false,'must block Oslo as user city')

  // Live full-page check on "My sister Ioana lives in Oslo." and "My dad is forty and my cat is six.": zero user facts written!
  for(const thirdPartyMsg of ['My sister Ioana lives in Oslo.','My dad is forty and my cat is six.']){
    const resTp=await cand.model.run(fullRuntime,start(initial([]),''),mkRd(thirdPartyMsg),thirdPartyMsg)
    const userFacts=(resTp.session?.world?.journal??[]).filter(f=>f.subject==='user'&&f.positive)
    assert.deepEqual(userFacts,[],`${thirdPartyMsg}: must never write user facts, got ${JSON.stringify(userFacts)}`)
  }

  const invSisSop='@x0 syntax.nominal dependent="My" head="sister"\n@x1 syntax.clause form=declarative verb="is" subject=$x2 complement=$x0\n@x2 syntax.nominal head="Ioana"'
  const invSisCoords=[
    {value:'My',first:0,last:0,wires:['x0']},
    {value:'sister',first:1,last:1,wires:['x0']},
    {value:'is',first:2,last:2,wires:['x1']},
    {value:'Ioana',first:3,last:3,wires:['x2']}
  ]
  const invSisReading=[reading(s=>parse(s,{ordered:true}),invSisSop,invSisCoords)]
  assert.equal(
    valueInSameClauseAsSubject(invSisReading,{subjectKey:'user',roleName:'',valueText:'Ioana',fieldTerms:cand.runtime.lib.index}),
    false,
    'inverted "My sister is Ioana." must stay blocked for user'
  )
})

test('Astra #11 §9: eval-coherence.mjs separates proposed board-mutating calls, refused calls, and effective scene mutations',()=>{
  const tmpDir=mkdtempSync(join(tmpdir(),'wvm-rev11-coh-'))
  try{
    const casesPath=join(tmpDir,'cases.jsonl')
    const outPath=join(tmpDir,'preds.jsonl')
    const miniCases=[
      {id:'coh-refused-1',turns:['Add Shop and Bank.','Clear this up for me please.']},
      {id:'coh-effective-2',turns:['Add Shop.']},
      {id:'coh-readonly-3',turns:['What is the capital of France?']}
    ]
    writeFileSync(casesPath,miniCases.map(x=>JSON.stringify(x)).join('\n')+'\n')
    const stdout=execFileSync(process.execPath,[
      join(ROOT,'tools/reasoning/eval-coherence.mjs'),
      '--cases',casesPath,
      '--mode','full-page',
      '--ack-fallback',
      ...(kbProvider?['--grounded']:[]),
      '--out',outPath
    ],{encoding:'utf8'})
    assert.match(stdout,/Board mutation summary \(final turn, N=3\): proposed=2 \| refusedNoMutation=1 .* \| effective=1 \(objects=1, bars=0\)/)
    const rows=readFileSync(outPath,'utf8').trim().split('\n').map(JSON.parse)
    assert.equal(rows.length,3)
    // Case 1: final turn proposed board-mutating clear/arrow, all refused, effective=false!
    assert.equal(rows[0].mutated,false)
    assert.equal(rows[0].boardMutation.proposed,true)
    assert.equal(rows[0].boardMutation.refused,true)
    assert.equal(rows[0].boardMutation.effective,false)
    assert.equal(rows[0].boardMutation.anyTurnEffective,true)
    // Case 2: final turn effectively mutated board objects
    assert.equal(rows[1].mutated,true)
    assert.equal(rows[1].boardMutation.proposed,true)
    assert.equal(rows[1].boardMutation.effective,true)
    assert.equal(rows[1].boardMutation.objectsChanged,true)
    // Case 3: pure knowledge question -> proposed=false, effective=false
    assert.equal(rows[2].mutated,false)
    assert.equal(rows[2].boardMutation.proposed,false)
    assert.equal(rows[2].boardMutation.effective,false)
  }finally{
    rmSync(tmpDir,{recursive:true,force:true})
  }
})
