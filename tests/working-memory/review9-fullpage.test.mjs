// Full-page verification for Opus Review #9 and Astra Review #9 fixes.
// Runs real messages through loadCandidate('textVSA') + installCircuits + openReasoning + openSmallTalk
// + ackFallbackModule + real disk knowledgeBase (NOT handcrafted records).
import test from 'node:test'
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
import {dialogReply,ackFallbackModule} from '../../wireVMTools/common/dialog.mjs'
import {buildWorkingMemory,lookupInferredKnowledge} from '../../wireVMTools/common/working-memory/index.mjs'
import {openKnowledgeBase} from '../../wireVMTools/common/knowledge-base/index.mjs'
import {begin} from '../../wireVMTools/common/vm.mjs'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {computeReasonCalc} from '../../wireVMTools/misc/reasoning/calc.mjs'
import {loadCommonsense,setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {recordExchange,previousLabelOf,deletedObjectsFromHistory} from '../../wireVMTools/common/state.mjs'
import {emptyWorld,view as worldView} from '../../wireVMTools/profiling/facts.mjs'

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
  if(!dir)return null
  const catalog=JSON.parse(readFileSync(join(dir,'catalog.json'),'utf8'))
  const tmp=mkdtempSync(join(tmpdir(),'wvm-rev9-'))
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
const mkRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)row.fromChunker=true;return r}

let cand,rt
test.before(async()=>{
  assert.ok(kbProvider,'knowledge build required')
  const labels=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
  const axes=JSON.parse(readFileSync(join(WS,'sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
  const toBuf=p=>Uint8Array.from(readFileSync(join(ROOT,p))).buffer
  const sharedBuf=toBuf('models/textVSA/weights/starts162.zip')
  const stBuf=toBuf('models/textVSA/weights/smalltalk.zip')
  const rBuf=toBuf('models/textVSA/weights/reasoning.zip')
  const stMenu=await resolveTalkMenu(labels,axes,(await unpack(stBuf.slice(0))).get('manifest.json')?.dataset)
  const rMenu=await resolveTalkMenu(labels,axes,(await unpack(rBuf.slice(0))).get('manifest.json')?.dataset)
  cand=await loadCandidate('textVSA',join(ROOT,'models/textVSA/weights/starts162.zip'),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
  installCircuits(cand.model)
  const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
  const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})
  cand.runtime.host={...cand.runtime.host,smallTalk:true,groundedContext:true,kbProvider}
  cand.runtime.lib.knowledgeProvider=kbProvider
  cand.runtime.dialog=[rMod,stMod,...(cand.runtime.host.acknowledge?[ackFallbackModule(cand.runtime.host.acknowledge)]:[])]
  rt=cand.runtime
})

test.after(()=>{
  cand?.runtime?.lib?.close()
  kbProvider?.close()
})

async function runTurns(turns,runtime=rt){
  let s=start(initial([]),'')
  const results=[]
  for(const msg of turns){
    const res=await cand.model.run(runtime,s,mkRd(msg),msg)
    if(res.session)s=res.session
    results.push({msg,reply:String(res.presentation?.text??res.response??''),scene:s.scene,session:s,res})
  }
  return results
}

const nodeLabels=scene=>(scene?.objects??[]).filter(o=>o.kind==='node').map(o=>o.label)
const edgePairs=scene=>{
  const byId=new Map((scene?.objects??[]).map(o=>[o.id,o]))
  return (scene?.objects??[]).filter(o=>o.kind==='edge').map(o=>[byId.get(o.start)?.label??o.start,byId.get(o.end)?.label??o.end])
}

test('Opus #9 §2a + Astra #9 §3: real page history rename & delete + monotonic exchangeSeq past 48',async()=>{
  // Rename through the real page
  const ren=await runTurns(['Add Paris and Oslo.','Rename Paris to Lyon.','What was Lyon called before?'])
  assert.ok(Array.isArray(ren[1].session.history)&&ren[1].session.history.length===2,'history must be populated on real page turns')
  assert.equal(ren[1].session.exchangeSeq,2)
  assert.ok(ren[1].session.history[1].renames.some(r=>r.from==='Paris'&&r.to==='Lyon'),'scene diff must record rename Paris -> Lyon')
  assert.match(ren[2].reply,/Paris/i,'expected previous label Paris in reply, got: '+ren[2].reply)
  assert.match(ren[2].reply,/Lyon/i,'expected Lyon in reply, got: '+ren[2].reply)

  // Delete through the real page: history MUST record Bee's deletion AND real page reply MUST say Bee (NEVER Cow!).
  const del=await runTurns(['Add three nodes: Ant, Bee and Cow.','Delete Bee.','Which node did I delete?'])
  assert.ok(deletedObjectsFromHistory(del[1].session.history).some(d=>d.label==='Bee'),'history must record deletion of Bee')
  const delWm=await buildWorkingMemory(rt,del[1].session,mkRd('Which node did I delete?'))
  assert.ok(delWm.conclusions.some(c=>c.rel==='deleted'&&/Bee/i.test(c.answer)),'workingMemory must conclude Bee was deleted: '+JSON.stringify(delWm.conclusions))
  assert.match(delWm.conclusions.find(c=>c.rel==='deleted')?.explanation??'',/You deleted “Bee”\./)
  assert.match(del[2].reply,/Bee/i,'real page reply must name deleted node Bee, got: '+del[2].reply)
  assert.doesNotMatch(del[2].reply,/Cow/i,'real page reply must NOT describe remaining node Cow, got: '+del[2].reply)

  // Possessive "of X’s old name" regression guard (must never create a nominal PP cycle in repairNominalPP / untouchedNodes)
  const milan=await runTurns(['Add Rome and Vienna.','Rename Rome to Milan.','Remind me of Milan’s old name.'])
  assert.match(milan[2].reply,/Rome/i,'expected Rome for Milan’s old name, got: '+milan[2].reply)

  // Monotonic exchangeSeq beyond 48-entry cap
  let h=[],seq=0
  const ids=[]
  for(let i=0;i<55;i++){
    h=recordExchange(h,{reply:'ok '+i},seq)
    seq=h.at(-1).seq
    ids.push(h.at(-1).id)
  }
  assert.equal(h.length,48,'history must remain capped at 48 entries')
  assert.equal(new Set(ids).size,55,'exchange IDs must never repeat past 48')
  assert.equal(ids.at(-1),'ex.55')
  assert.equal(previousLabelOf(recordExchange([],{renames:[{id:'obj1',from:'Paris',to:'Lyon'}]},0),'obj1'),'Paris')
})

test('Opus #9 §2b: "Add Upper Lake and Lower Lake. Connect Upper Lake to Lower Lake." draws both nodes and edge',async()=>{
  const out=await runTurns(['Add Upper Lake and Lower Lake. Connect Upper Lake to Lower Lake.'])
  const labels=nodeLabels(out[0].scene)
  assert.ok(labels.includes('Upper Lake'),'missing Upper Lake in '+JSON.stringify(labels))
  assert.ok(labels.includes('Lower Lake'),'missing Lower Lake in '+JSON.stringify(labels))
  assert.ok(edgePairs(out[0].scene).some(([a,b])=>a==='Upper Lake'&&b==='Lower Lake'),'missing edge Upper Lake -> Lower Lake, got '+JSON.stringify(edgePairs(out[0].scene)))
  assert.doesNotMatch(out[0].reply,/matches 100/i,'must not treat Lower Lake as KB query: '+out[0].reply)
})

test('Opus #9 §2c: "Turn the arrows around." emits zero near-me error and matches workingMemory OFF identically',async()=>{
  const setup=await runTurns(['Add Alpha and Beta. Connect Alpha to Beta.'])
  const s=setup[0].session
  const wm=await buildWorkingMemory(rt,s,mkRd('Turn the arrows around.'))
  assert.equal(wm.nothings.length,0,'must not emit near-me nothing for verbal particle around')
  assert.equal(wm.sets.length,0)
  const rOn=await cand.model.run(rt,s,mkRd('Turn the arrows around.'),'Turn the arrows around.')
  const rtWmNoSum={...rt,host:{...rt.host,groundedContext:true,inferredSummary:false}}
  const rWmNoSum=await cand.model.run(rtWmNoSum,s,mkRd('Turn the arrows around.'),'Turn the arrows around.')
  const rtOff={...rt,host:{...rt.host,groundedContext:false,inferredSummary:false}}
  const rOff=await cand.model.run(rtOff,s,mkRd('Turn the arrows around.'),'Turn the arrows around.')
  const replyOn=String(rOn.presentation?.text??rOn.response??'')
  const replyWmNoSum=String(rWmNoSum.presentation?.text??rWmNoSum.response??'')
  const replyOff=String(rOff.presentation?.text??rOff.response??'')
  assert.doesNotMatch(replyOn,/knowledge base|location is unknown/i,'spurious near-me error: '+replyOn)
  assert.equal(replyWmNoSum,replyOff,'workingMemory Retrieval/Deduction without summary wires must match OFF identically for Turn the arrows around.')
  assert.deepEqual(edgePairs(rOn.session?.scene),edgePairs(rOff.session?.scene))
})

test('Opus #9 §2d: sessionState type & question guards reject Porto age and musical name',async()=>{
  const trip=await runTurns(['We stayed three nights in Lisbon and ten days in Porto.'])
  assert.doesNotMatch(trip[0].reply,/Porto years old/i,'must never set age=Porto: '+trip[0].reply)
  const ageFact=[...worldView(trip[0].session.world).facts.values()].find(f=>f.field==='age')
  assert.equal(ageFact,undefined,'age must not be written to sessionState')

  const inst=await runTurns(['Add trumpet, piano and shovel.','Which one is not a musical instrument?'])
  assert.doesNotMatch(inst[1].reply,/My name is musical/i,'must never set name=musical: '+inst[1].reply)
  const nameFacts=[...worldView(inst[1].session.world).facts.values()].filter(f=>f.field==='name')
  assert.equal(nameFacts.length,0,'question must not write name into sessionState')
})

test('Opus #9 §4a: answering tools consult verified workingMemory conclusions first',async()=>{
  // 3 kg vs 900 g unit-aware comparison (both computeReasonCalc and full page)
  const wmWeight=await buildWorkingMemory(rt,start(initial([]),''),mkRd('The lamp weighs 3 kg and the vase weighs 900 g. Which is heavier?'))
  const calcRes=computeReasonCalc('compare','3','900',{workingMemory:wmWeight})
  assert.equal(calcRes.fromWorkingMemory,true)
  assert.match(calcRes.text,/lamp/i)
  const pageWeight=await runTurns(['The lamp weighs 3 kg and the vase weighs 900 g. Which is heavier?'])
  assert.match(pageWeight[0].reply,/lamp/i,'expected lamp to be heavier on full page, got: '+pageWeight[0].reply)
  assert.doesNotMatch(pageWeight[0].reply,/3 is less than 900/i)

  // KB ranked sets in workingMemory & real full-page runTurns
  const wmIslands=await buildWorkingMemory(rt,start(initial([]),''),mkRd('Draw the two biggest islands of Greece.'))
  assert.deepEqual([...(wmIslands.sets.find(s=>s.op==='rank')?.items??[])],['Crete','Euboea'])
  const pageIslands=await runTurns(['Draw the two biggest islands of Greece.'])
  assert.match(pageIslands[0].reply,/Crete/i,'expected Crete on full page, got: '+pageIslands[0].reply)
  assert.match(pageIslands[0].reply,/Euboea/i,'expected Euboea on full page, got: '+pageIslands[0].reply)
  assert.doesNotMatch(pageIslands[0].reply,/Athens/i,'must never answer capital Athens: '+pageIslands[0].reply)

  const wmRivers=await buildWorkingMemory(rt,start(initial([]),''),mkRd('Show me the three longest rivers in Africa.'))
  assert.deepEqual([...(wmRivers.sets.find(s=>s.op==='rank')?.items??[])],['Nile','Congo','Niger'])
  // Verify real full-page runTurns when textVSA delegates ("Draw the three longest rivers in Africa." / "Show the three biggest rivers in Africa.")
  // AND dialogReply on delegated "Show me the three longest rivers in Africa." (note: un-retrained v50-soup-p50 emits draw-cancel on "Show me...").
  const pageRiversDraw=await runTurns(['Draw the three longest rivers in Africa.'])
  for(const r of ['Nile','Congo','Niger'])assert.match(pageRiversDraw[0].reply,new RegExp(r,'i'),'missing '+r+' in '+pageRiversDraw[0].reply)
  assert.doesNotMatch(pageRiversDraw[0].reply,/Sorry, I can’t do that one/i)
  const pageRiversShow=await runTurns(['Show the three biggest rivers in Africa.'])
  for(const r of ['Nile','Congo','Niger'])assert.match(pageRiversShow[0].reply,new RegExp(r,'i'),'missing '+r+' in '+pageRiversShow[0].reply)
  const s0=start(initial([]),'')
  const rdShowMe=mkRd('Show me the three longest rivers in Africa.')
  const delRivers=await dialogReply(rt,s0,rdShowMe,{
    session:s0,calls:[{type:'tool.dialog-reply',args:{source:'user'}}],receipts:[],observations:[],
    changed:false,response:'',workingMemory:wmRivers,inferred:wmRivers
  },{calls:[],receipts:[],observations:[],events:[]},'')
  for(const r of ['Nile','Congo','Niger'])assert.match(delRivers.response,new RegExp(r,'i'),'missing '+r+' in delegated reply: '+delRivers.response)
})

test('Opus #9 §4b + Astra #9 §1: 3 workingMemory gaps on real full page + destructive-safety contrastNotes invariant',async()=>{
  const board=labels=>({
    index:0,
    scene:{objects:labels.map((l,i)=>({id:'obj'+(i+1),kind:'node',label:l,colour:'black',background:'white',shape:'box',size:'medium',style:'solid'})),serial:labels.length,revision:1,bars:[]},
    focus:'',pending:null,world:emptyWorld(),talk:{}
  })

  // Gap 1: plain-noun board kinds in workingMemory AND full-page runTurns
  const wmMammals=await buildWorkingMemory(rt,board(['goat','cow','eagle','shark']),mkRd('Group the mammals.'))
  assert.deepEqual([...(wmMammals.sets.find(s=>s.kind==='board.node')?.items??[])].sort(),['cow','goat'])

  const wmLand=await buildWorkingMemory(rt,board(['lion','horse','dolphin','shark']),mkRd('Make the land animals yellow.'))
  assert.deepEqual([...(wmLand.sets.find(s=>s.kind==='board.node')?.items??[])].sort(),['horse','lion'])
  const pageLand=await runTurns(['Add lion, horse, dolphin and shark.','Make the land animals yellow.'])
  const landObjs=pageLand[1].scene.objects.filter(o=>o.kind==='node')
  assert.equal(landObjs.find(o=>o.label==='lion')?.colour,'yellow')
  assert.equal(landObjs.find(o=>o.label==='horse')?.colour,'yellow')
  assert.notEqual(landObjs.find(o=>o.label==='dolphin')?.colour,'yellow')
  assert.notEqual(landObjs.find(o=>o.label==='shark')?.colour,'yellow')

  const wmFruit=await buildWorkingMemory(rt,board(['apple','banana','hammer','owl']),mkRd('Paint the fruit orange.'))
  assert.deepEqual([...(wmFruit.sets.find(s=>s.kind==='board.node')?.items??[])].sort(),['apple','banana'])
  const pageFruit=await runTurns(['Add apple, banana, hammer and owl.','Paint the fruit orange.'])
  const fruitObjs=pageFruit[1].scene.objects.filter(o=>o.kind==='node')
  assert.equal(fruitObjs.find(o=>o.label==='apple')?.colour,'orange')
  assert.equal(fruitObjs.find(o=>o.label==='banana')?.colour,'orange')
  assert.notEqual(fruitObjs.find(o=>o.label==='hammer')?.colour,'orange')
  assert.notEqual(fruitObjs.find(o=>o.label==='owl')?.colour,'orange')

  const wmBirds=await buildWorkingMemory(rt,board(['eagle','penguin','dog','shark']),mkRd('Which of these are birds?'))
  assert.deepEqual([...(wmBirds.sets.find(s=>s.kind==='board.node')?.items??[])].sort(),['eagle','penguin'])
  const pageBirds=await runTurns(['Add eagle, penguin, dog and shark.','Which of these are birds?'])
  assert.match(pageBirds[1].reply,/eagle/i,'expected eagle in reply: '+pageBirds[1].reply)
  assert.match(pageBirds[1].reply,/penguin/i,'expected penguin in reply: '+pageBirds[1].reply)
  assert.doesNotMatch(pageBirds[1].reply,/shark/i,'must not include shark in birds reply: '+pageBirds[1].reply)

  // Negated board questions on real page ("Which thing on the board is no tool?", "Which one is not a musical instrument?")
  const pageNoTool=await runTurns(['Add hammer, saw and shovel.','Add apple.','Delete shovel.','Which thing on the board is no tool?'])
  assert.match(pageNoTool[3].reply,/apple/i,'expected apple as non-tool: '+pageNoTool[3].reply)
  assert.doesNotMatch(pageNoTool[3].reply,/The drawing has/i,'must not dump whole board inventory: '+pageNoTool[3].reply)

  const pageNoInst=await runTurns(['Add trumpet, piano and shovel.','Which one is not a musical instrument?'])
  assert.match(pageNoInst[1].reply,/shovel/i,'expected shovel as non-instrument: '+pageNoInst[1].reply)

  // Gap 2: resultative property stripped from filter condition in workingMemory AND full-page runTurns
  const wmSeaGreen=await buildWorkingMemory(rt,board(['shark','dolphin','owl','horse']),mkRd('Turn everything that lives in the sea green.'))
  const seaSet=wmSeaGreen.sets.find(s=>s.kind==='board.node')
  assert.ok(seaSet,'expected board keep set for sea animals')
  assert.equal(seaSet.value,'sea','must strip trailing resultative colour green')
  assert.deepEqual([...seaSet.items].sort(),['dolphin','shark'])
  const pageSeaGreen=await runTurns(['Add shark, dolphin, owl and horse.','Turn everything that lives in the sea green.'])
  const seaObjs=pageSeaGreen[1].scene.objects.filter(o=>o.kind==='node')
  assert.equal(seaObjs.find(o=>o.label==='shark')?.colour,'green')
  assert.equal(seaObjs.find(o=>o.label==='dolphin')?.colour,'green')
  assert.notEqual(seaObjs.find(o=>o.label==='owl')?.colour,'green')
  assert.notEqual(seaObjs.find(o=>o.label==='horse')?.colour,'green')

  // Verify grounded-step1.mjs consumption in real VM for draw-find + draw-group ("Group the mammals.")
  // and draw-find + draw-delete ("Erase whatever is unable to fly." & destructive contrastNotes invariant!)
  const parseWithLits=(s,rdList,lits)=>{
    const baseP=rt.lib.parse(s,rdList)
    const turnId=baseP.inputs.find(w=>w.type==='channel.turn')?.id??'user'
    const existing=new Set(baseP.inputs.filter(w=>w.type==='vm.value').map(w=>w.slots.find(([k])=>k==='text')?.[2]))
    const extra=lits.filter(t=>!existing.has(t)).map((t,idx)=>wire('lit.t'+idx,'vm.value',str('text',t),ref('source',turnId)))
    return {...baseP,inputs:[...baseP.inputs,...extra]}
  }
  const litIdOf=(tx,t)=>tx.inputs.find(w=>w.type==='vm.value'&&String(w.slots.find(([k])=>k==='text')?.[2]??'').toLowerCase()===t.toLowerCase())?.id

  const sMam=start(initial([['goat','grey'],['cow','grey'],['eagle','grey'],['shark','grey']]),'')
  const rdMam=mkRd('Group the mammals.')
  const wmMamExec=await buildWorkingMemory(rt,sMam,rdMam)
  const txMam=begin(rt.host,(st,r)=>parseWithLits(st,r,['the mammals','mammals']),sMam,rdMam)
  txMam.attachInferred(wmMamExec)
  const findMamEvents=txMam.step({type:'tool.draw-find',args:{query:litIdOf(txMam,'the mammals')}})
  const selMamId=findMamEvents.find(w=>w.type==='draw.selection')?.id
  assert.ok(selMamId,'expected draw.selection wire from multi-match draw-find')
  txMam.step({type:'tool.draw-group',args:{members:selMamId,name:litIdOf(txMam,'mammals')}})
  const resMam=txMam.finish()
  assert.ok(!resMam.error,resMam.error)
  const grp=resMam.session.scene.objects.find(o=>o.kind==='group')
  assert.ok(grp,'expected group created from board.node keep set')
  const grpLabels=grp.members.map(id=>resMam.session.scene.objects.find(o=>o.id===id)?.label).sort()
  assert.deepEqual(grpLabels,['cow','goat'])

  // Also verify draw-find + draw-delete on "Erase whatever is unable to fly." (deletes flightless, leaves owl & unknown rock!)
  const sFly=start(initial([['shark','grey'],['dolphin','grey'],['owl','grey'],['horse','grey'],['rock','grey']]),'')
  const rdFly=mkRd('Erase whatever is unable to fly.')
  const wmFlyExec=await buildWorkingMemory(rt,sFly,rdFly)
  const txFly=begin(rt.host,(st,r)=>parseWithLits(st,r,['whatever is unable to fly']),sFly,rdFly)
  txFly.attachInferred(wmFlyExec)
  const findFlyEvents=txFly.step({type:'tool.draw-find',args:{query:litIdOf(txFly,'whatever is unable to fly')}})
  const selFlyId=findFlyEvents.find(w=>w.type==='draw.selection')?.id
  assert.ok(selFlyId,'expected draw.selection wire for unable-to-fly keep set')
  txFly.step({type:'tool.draw-delete',args:{target:selFlyId}})
  const resFly=txFly.finish()
  assert.ok(!resFly.error,resFly.error)
  assert.deepEqual(nodeLabels(resFly.session.scene).sort(),['owl','rock'])

  // Astra §1 destructive-safety invariant on contrastNotes:
  // 1) Question keep set keeps items=[] and boardIds=[] (contrastNotes NEVER enters items or boardIds!)
  const wmContrastQ=await buildWorkingMemory(rt,board(['trumpet','piano','shovel']),mkRd('Which one is not a musical instrument?'))
  const setContrastQ=wmContrastQ.sets.find(s=>s.kind==='board.node')
  assert.deepEqual([...(setContrastQ?.items??[])],[],'contrastNotes must NEVER enter set.items')
  assert.deepEqual([...(setContrastQ?.boardIds??[])],[],'contrastNotes must NEVER enter set.boardIds')
  assert.ok(setContrastQ?.keptUnknown.some(u=>u.label==='shovel'),'shovel must remain in keptUnknown')
  // 2) Imperative deletion ("Delete what is not a musical instrument.") produces ZERO contrast conclusion and deletes NOTHING!
  const sDelNeg=start(initial([['trumpet','grey'],['piano','grey'],['shovel','grey']]),'')
  const rdDelNeg=mkRd('Delete what is not a musical instrument.')
  const wmDelNeg=await buildWorkingMemory(rt,sDelNeg,rdDelNeg)
  assert.equal(wmDelNeg.conclusions.length,0,'imperative deletion must emit zero contrastNotes question conclusion')
  const setDelNeg=wmDelNeg.sets.find(s=>s.kind==='board.node')
  assert.deepEqual([...(setDelNeg?.items??[])],[])
  assert.deepEqual([...(setDelNeg?.boardIds??[])],[])

  // Gap 3: inapplicable scope place never returns global list (workingMemory AND full-page runTurns)
  const wmSwiss=await buildWorkingMemory(rt,board([]),mkRd('Draw the seas of Switzerland.'))
  assert.equal(wmSwiss.sets.length,0,'must NOT return global list of 22 seas for Switzerland')
  assert.ok(wmSwiss.nothings.length>0,'must emit nothing-found for seas of Switzerland')
  const pageSwiss=await runTurns(['Draw the seas of Switzerland.'])
  assert.match(pageSwiss[0].reply,/no sea records|nothing|not found/i,'expected honest no-seas reply: '+pageSwiss[0].reply)
  assert.doesNotMatch(pageSwiss[0].reply,/Pacific|Atlantic|Mediterranean|22/i,'must never return global seas for Switzerland: '+pageSwiss[0].reply)
  assert.equal(nodeLabels(pageSwiss[0].scene).length,0,'must not draw global seas on board')
})

test('Astra #9 §3: multi-part workingMemory isolation and state-mutation refresh (never falls back to whole message)',async()=>{
  const seen=[]
  const state0=start(initial([]),'')
  const part1Rd=mkRd('My sister lives in Madrid.')
  const part2Rd=mkRd('Where does my sister live?')
  const wholeRd=[...part1Rd,...part2Rd]
  const wmWhole={referents:[],facts:[],sets:[],conclusions:[{id:'bad',verdict:'value',subject:'WHOLE',rel:'wrong',answer:'WHOLE_FALLBACK',explanation:'WHOLE_FALLBACK',sources:['bad']}],nothings:[],doubts:[],graph:{entities:[],edges:[]},knowledgeFacts:()=>[]}
  const wm1=await buildWorkingMemory(rt,state0,part1Rd)
  const wm2Initial=await buildWorkingMemory(rt,state0,part2Rd)

  const spyMod={
    name:'spy',
    async reply(ctx){
      seen.push({partIndex:ctx.partIndex,wm:ctx.workingMemory,facts:ctx.workingMemory?.facts?.filter(f=>f.relation==='residence')??[]})
      if(ctx.partIndex===0){
        return {
          action:'reply',replace:true,calls:[],reply:'Got it.',
          world:{...ctx.world,entities:[['e1','user','sister']],journal:[{subject:'e1',speaker:'user',category:'person',field:'city',value:'Madrid',turn:1,positive:true}]}
        }
      }
      return {action:'reply',replace:true,calls:[],reply:'Checked.'}
    }
  }
  const testRt={...rt,dialog:[spyMod]}
  const base={
    session:state0,calls:[],receipts:[],observations:[],changed:false,response:'',
    workingMemory:wmWhole,inferred:wmWhole,
    partReadings:[part1Rd,part2Rd],
    circuits:[
      {index:1,calls:[],receipts:[],observations:[],response:'',workingMemory:wm1,inferred:wm1,partReading:part1Rd},
      {index:2,calls:[],receipts:[],observations:[],response:'',workingMemory:wm2Initial,inferred:wm2Initial,partReading:part2Rd}
    ]
  }
  await dialogReply(testRt,state0,wholeRd,base,{calls:[],receipts:[],observations:[],events:[]},'')
  assert.equal(seen.length,2)
  assert.notEqual(seen[0].wm,wmWhole,'part 1 must never receive whole-message workingMemory')
  assert.notEqual(seen[1].wm,wmWhole,'part 2 must never receive whole-message workingMemory')
  assert.notEqual(seen[1].wm,wm2Initial,'part 2 workingMemory must rebuild after part 1 mutated state.world')
  assert.ok(seen[1].facts.some(f=>f.value==='Madrid'),'rebuilt part 2 workingMemory must contain Madrid from part 1')

  // Real full-page multi-part messages through runTurns:
  const twoCities=await runTurns(['Where is Rome? Where is Tokyo?'])
  assert.match(twoCities[0].reply,/Italy/i,'expected Italy for Rome in multi-part reply: '+twoCities[0].reply)
  assert.match(twoCities[0].reply,/Japan/i,'expected Japan for Tokyo in multi-part reply: '+twoCities[0].reply)

  const nameCorr=await runTurns(['My name is Elena. Sorry, my name is Clara. What is my name?'])
  const finalNameLine=nameCorr[0].reply.trim().split('\n').at(-1)??''
  assert.match(finalNameLine,/Clara/i,'expected updated name Clara in final part reply: '+nameCorr[0].reply)
  assert.doesNotMatch(finalNameLine,/Elena/i,'final part reply must not return stale name Elena: '+nameCorr[0].reply)
  assert.equal(worldView(nameCorr[0].session.world).facts.get(JSON.stringify(['user','name']))?.value,'Clara')
})

test('Task 3: relationKeyFor derives mappings from taxonomy-0 + language-0 with zero canonicalPairs',async()=>{
  const lexSrc=readFileSync(join(ROOT,'wireVMTools/common/knowledge-base/lexical.mjs'),'utf8')
  assert.doesNotMatch(lexSrc,/canonicalPairs/,'lexical.mjs must not hardcode canonicalPairs')
  const kb=await openKnowledgeBase(rt)
  const checks=[
    ['live','animal','habitat'],['dwell','animal','habitat'],['inhabit','animal','habitat'],['reside','animal','habitat'],['habitat','animal','habitat'],
    ['eat','animal','eats'],['feeds','animal','eats'],['consume','animal','eats'],['diet','animal','eats'],
    ['born','person','birthplace'],['birth','person','birthplace'],['birthplace','person','birthplace'],['birth_year','person','birth_year'],
    ['lifespan','animal','lifespan'],['lifetime','animal','lifespan'],
    ['produce','animal','produces'],['make','animal','produces'],['create','animal','produces'],
    ['currency','country','currency'],['money','country','currency'],
    ['capital','country','capital'],['continent','country','continent']
  ]
  await kb.prefetchTerms(checks.map(c=>c[0]))
  for(const [word,kind,want] of checks){
    assert.equal(kb.relationKeyFor(word,kind),want,`expected relationKeyFor(${word}, ${kind}) === ${want}`)
  }
})

test('Astra #9 §4: negative polarity separation in replies.mjs & eval-coherence passes acknowledge',async()=>{
  const wm=await buildWorkingMemory(rt,start(initial([]),''),mkRd('penguin'))
  const other=lookupInferredKnowledge(wm,'penguin','kb.other')
  assert.ok(other,'expected kb.other result for penguin')
  assert.doesNotMatch(other.body,/\bcan:[^\n;]*\bfly\b/i,'must NOT list fly under positive can: '+other.body)
  assert.match(other.body,/\bcannot:[^\n;]*\bfly\b/i,'must list fly under cannot: '+other.body)

  const evalSrc=readFileSync(join(ROOT,'tools/reasoning/eval-coherence.mjs'),'utf8')
  assert.match(evalSrc,/ackFallbackModule\(cand\.runtime\.host\?\.acknowledge\)/,'eval-coherence must pass runtime.host?.acknowledge to ackFallbackModule')

  // Astra #9 §4: end-to-end speaker alias on real full page ("My name is Ana." -> sketch "Me" -> "Make Ana blue.")
  let stAna=start(initial([['Me','grey'],['Bay','grey']]),'')
  stAna={...stAna,story:{speaker:'obj1',sketchIds:['obj1','obj2']}}
  const rName=await cand.model.run(rt,stAna,mkRd('My name is Ana.'),'My name is Ana.')
  stAna=rName.session??stAna
  assert.equal(stAna.story?.speaker,'obj1','story.speaker must survive delegated frame-set turn')
  const rEdit=await cand.model.run(rt,stAna,mkRd('Make Ana blue.'),'Make Ana blue.')
  const meNode=(rEdit.session?.scene?.objects??[]).find(o=>o.id==='obj1')
  assert.equal(meNode?.colour,'blue','confirmed visitor name Ana must alias speaker node Me end-to-end')
})
