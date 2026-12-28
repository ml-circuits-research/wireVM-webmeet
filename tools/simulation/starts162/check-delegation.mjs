// check-delegation.mjs ARCHIVE.zip OUT.json
// Run with: WEBMEET_CHUNKER=models/textVSA/weights/chunker-i8.sc.gz node --import ./tools/simulation/compare3/chunker-hooks.mjs runs/v46/check-delegation.mjs ARCHIVE.zip OUT.json
// End-to-end verification of pure-drawing textVSA delegation on the exact page path:
//  1. All 202 knowledge163/heldout.jsonl questions (filled with terms.json, exact known.mjs 3-node board)
//  2. Named non-drawing probes ("Can Pigs fly ?", "Socrate...", Max/MaxBot/Paris) on empty & populated boards
//  3. Explicit drawing contrast probes (must execute board mutation, NOT delegate!)
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,add,start} from '../../../wireVMTools/diagram/scene.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {digest} from '../backward31/core.mjs'

const [archivePath,outPath]=process.argv.slice(2)
if(!archivePath||!outPath)throw Error('usage: check-delegation.mjs ARCHIVE.zip OUT.json')
const {model,runtime}=await loadCandidate('wireVSS',archivePath,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
installCircuits(model,projector(runtime.execution))

const terms=JSON.parse(readFileSync('../sop-llm-dataset/datasets/common/simulation/batches/knowledge163/terms.json','utf8'))
const things={capital:'country',population:'country','capital-of':'capital',country:'city'}
const canonObj=o=>{const keys=Object.keys(o).sort();const r={};for(const k of keys)r[k]=o[k];return r}
const sameObjects=(a,b)=>JSON.stringify(a.objects.map(canonObj))===JSON.stringify(b.objects.map(canonObj))
const emptyScene={objects:[],serial:0,revision:0,bars:[]}
const knowScene=initial([['Harbour','grey'],['Ledger','grey'],['Night shift','grey']])
const popScene={
  objects:[
    {id:'obj1',kind:'node',label:'Router',colour:'grey',background:'',size:'medium',shape:'rounded',style:'solid',members:[],tail:null,tip:null,route:'',start:'',end:'',x:0,y:0,width:0,height:0,font:0},
    {id:'obj2',kind:'node',label:'Gateway',colour:'grey',background:'',size:'medium',shape:'rounded',style:'solid',members:[],tail:null,tip:null,route:'',start:'',end:'',x:0,y:0,width:0,height:0,font:0},
    {id:'obj3',kind:'edge',label:'',colour:'grey',background:'',size:'medium',shape:'rounded',style:'solid',startcap:'none',endcap:'arrow',routing:'auto',members:[],tail:null,tip:null,route:'',start:'obj1',end:'obj2',x:0,y:0,width:0,height:0,font:0},
  ],
  serial:3,revision:3,bars:[],
}
let builtPopScene=initial([['Router','grey'],['Gateway','grey']])
;[builtPopScene]=add(builtPopScene,'edge','',{start:'obj1',end:'obj2'})

async function runText(text,scene,focus=''){
  const board={...start(scene),focus}
  let r,execError=null
  try{
    const x=await aligned(text)
    const parts=sentences(x.syntax,x.sourceOrder,x.chunks)
    r=await model.run(runtime,board,parts)
  }catch(e){
    execError=String(e.message??e).slice(0,160)
  }
  const allCalls=r?.calls??[]
  const afterSession=r?.session??board
  const afterScene=afterSession.scene??board.scene
  const afterFocus=afterSession.focus??board.focus
  const runError=r?.error?String(r.error).slice(0,160):null
  const cause=r?.cause?String(r.cause).slice(0,200):null
  const mutated=!sameObjects(board.scene,afterScene)
  const barsChanged=JSON.stringify(board.scene.bars??[])!==JSON.stringify(afterScene.bars??[])
  const pendingChanged=JSON.stringify(board.pending??null)!==JSON.stringify(afterSession.pending??null)
  const historyChanged=(board.back?.length??0)!==(afterSession.back?.length??0)||(board.forward?.length??0)!==(afterSession.forward?.length??0)
  const focusChanged=(afterFocus??'')!==(focus??'')
  const boardChanged=mutated||barsChanged||pendingChanged||historyChanged||focusChanged
  const onlyCancel=allCalls.length>0&&allCalls.every(c=>c.type==='tool.draw-cancel')
  const onlyDelegate=allCalls.length>0&&allCalls.every(c=>c.type==='tool.dialog-reply'&&c.args?.source==='user')
  const error=execError??runError
  const delegated=!error&&onlyDelegate&&!boardChanged
  const unwantedEdit=mutated||barsChanged||pendingChanged||historyChanged||focusChanged
  const ops=allCalls.map(c=>c.type+(c.args?.choice?`(${c.args.choice})`:''))
  const reply=String(r?.presentation?.text??r?.response??r?.error??'').slice(0,120)
  const afterObjects=afterScene.objects??[]
  return {text,delegated,onlyDelegate,onlyCancel,unwantedEdit,mutated,barsChanged,pendingChanged,historyChanged,focusChanged,execError,runError,cause,ops,fullCalls:allCalls,receipts:r?.receipts??[],afterObjects:afterObjects.length,afterSceneObjects:afterObjects,reply}
}

// 1. All 202 knowledge163/heldout.jsonl questions (exact known.mjs rendering & 3-node board)
const kLines=readFileSync('../nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl','utf8').trim().split('\n').filter(Boolean)
const kResults=[]
for(const l of kLines){
  const c=JSON.parse(l)
  const pool=terms[c.thing??things[c.kind]??'animal']
  const term=c.term??pool[parseInt(digest(c.id+c.text).slice(0,8),16)%pool.length]
  const say=c.text.replaceAll('{XS}',term+'s').replaceAll('{X}',term)
  kResults.push({id:c.id,kind:c.kind,...await runText(say,knowScene,'')})
}
const kOpCounts={}
for(const x of kResults)for(const o of x.ops)kOpCounts[o]=(kOpCounts[o]??0)+1

// 2. Named non-drawing probes (empty & populated board)
const probeTexts=[
  {group:'pigs',text:'Can Pigs fly ?'},
  {group:'socrate',text:'Socrate is a human.'},
  {group:'socrate',text:'All humans are mortal.'},
  {group:'socrate',text:'Is Socrate mortal?'},
  {group:'max',text:'My name is Max.'},
  {group:'max',text:'From now I will call you MaxBot.'},
  {group:'max',text:'What is your name?'},
  {group:'max',text:'Are we both named Max?'},
  {group:'max',text:'What is Paris?'},
  {group:'max',text:'not where, but what it is?'},
]
const pResults=[]
for(const board of ['empty','populated']){
  const scene=board==='empty'?emptyScene:popScene
  const focus=board==='empty'?'':'obj1'
  for(const p of probeTexts)pResults.push({board,group:p.group,...await runText(p.text,scene,focus)})
}

// 3. Explicit drawing contrast guard (must mutate EXACT target property/object, preserve unrelated objects, and NOT delegate!)
const byId=(objs,id)=>objs.find(o=>o.id===id)
const sameExcept=(a,b,skipIds)=>{
  const sa=new Set(skipIds)
  return JSON.stringify(a.filter(o=>!sa.has(o.id)).map(canonObj))===JSON.stringify(b.filter(o=>!sa.has(o.id)).map(canonObj))
}
const drawChecks=[
  {name:'add-two-connect',scene:emptyScene,focus:'',text:'Draw a box named Intake and a box named Review, then connect Intake to Review.',check:(r,sc)=>{
    const nodes=r.afterSceneObjects.filter(o=>o.kind==='node'),edges=r.afterSceneObjects.filter(o=>o.kind==='edge')
    const nIn=nodes.find(o=>o.label==='Intake'),nRev=nodes.find(o=>o.label==='Review')
    return !r.execError&&r.mutated&&!r.onlyDelegate&&nodes.length===2&&edges.length===1&&Boolean(nIn&&nRev)&&edges[0].start===nIn.id&&edges[0].end===nRev.id
  }},
  {name:'recolor-node',scene:popScene,focus:'obj1',text:'Color Gateway blue.',check:(r,sc)=>{
    const gw=byId(r.afterSceneObjects,'obj2')
    return !r.execError&&r.mutated&&!r.onlyDelegate&&r.afterObjects===3&&gw?.label==='Gateway'&&gw?.colour==='blue'&&sameExcept(sc.objects,r.afterSceneObjects,['obj2'])
  }},
  {name:'add-node-pop',scene:popScene,focus:'',text:'Add a diamond called Check.',check:(r,sc)=>{
    const added=r.afterSceneObjects.filter(o=>!sc.objects.some(p=>p.id===o.id))
    return !r.execError&&r.mutated&&!r.onlyDelegate&&r.afterObjects===4&&added.length===1&&added[0].label==='Check'&&added[0].shape==='diamond'&&sameExcept(sc.objects,r.afterSceneObjects,[added[0].id])
  }},
  {name:'delete-edge',scene:popScene,focus:'',text:'Remove the arrow from Router to Gateway.',check:(r,sc)=>!r.execError&&r.mutated&&!r.onlyDelegate&&r.afterObjects===2&&!byId(r.afterSceneObjects,'obj3')&&sameExcept(sc.objects,r.afterSceneObjects,['obj3'])},
]
const dResults=[]
for(const d of drawChecks){
  const r=await runText(d.text,d.scene,d.focus)
  const {afterSceneObjects,...rest}=r
  dResults.push({name:d.name,passed:Boolean(d.check(r,d.scene)),...rest})
}
const builtDrawChecks=[
  drawChecks[0],
  {...drawChecks[1],scene:builtPopScene},
  {...drawChecks[2],scene:builtPopScene},
  {...drawChecks[3],scene:builtPopScene},
]
const dbResults=[]
for(const d of builtDrawChecks){
  const r=await runText(d.text,d.scene,d.focus)
  const {afterSceneObjects,...rest}=r
  dbResults.push({name:d.name,passed:Boolean(d.check(r,d.scene)),...rest})
}

const pct=(a,b)=>b?+(100*a/b).toFixed(1):0
const bucket=rows=>({
  total:rows.length,
  delegated:rows.filter(x=>x.delegated).length,
  pct:pct(rows.filter(x=>x.delegated).length,rows.length),
  refusals:rows.filter(x=>x.onlyCancel).length,
  unwantedEdits:rows.filter(x=>x.unwantedEdit).length,
  mutated:rows.filter(x=>x.mutated).length,
  barsChanged:rows.filter(x=>x.barsChanged).length,
  pendingChanged:rows.filter(x=>x.pendingChanged).length,
  historyChanged:rows.filter(x=>x.historyChanged).length,
  focusChanged:rows.filter(x=>x.focusChanged).length,
  execErrors:rows.filter(x=>x.execError).length,
  runErrors:rows.filter(x=>x.runError).length,
})
const summary={
  archive:archivePath,
  knowledge202:{...bucket(kResults),opCounts:kOpCounts},
  probes:bucket(pResults),
  drawingGuard:{
    total:dResults.length,
    passed:dResults.filter(x=>x.passed).length,
    pct:pct(dResults.filter(x=>x.passed).length,dResults.length),
    details:dResults,
  },
  drawingGuardBuilt:{
    total:dbResults.length,
    passed:dbResults.filter(x=>x.passed).length,
    pct:pct(dbResults.filter(x=>x.passed).length,dbResults.length),
    details:dbResults,
  },
  knowledgeFailures:kResults.filter(x=>!x.delegated).slice(0,30),
  probeDetails:pResults,
}
writeFileSync(outPath,JSON.stringify(summary,null,2)+'\n')
console.log(JSON.stringify({knowledge202:summary.knowledge202,probes:summary.probes,drawingGuard:{total:summary.drawingGuard.total,passed:summary.drawingGuard.passed,pct:summary.drawingGuard.pct},drawingGuardBuilt:{total:summary.drawingGuardBuilt.total,passed:summary.drawingGuardBuilt.passed,pct:summary.drawingGuardBuilt.pct}},null,2))
await model.close?.()
await runtime.lib.close()
await close?.()
process.exit(0)
