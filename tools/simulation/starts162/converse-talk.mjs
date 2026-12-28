// converse-talk.mjs: play whole conversations with textVSA and smallTalk off vs on side by side.
// Scripts visitor messages only; compares every drawing state turn by turn and counts/lists every difference.
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {openSmallTalk,defaultThresholds} from '../../../models/textVSA/smalltalk.mjs'
import {composeReply} from '../../../wireVMTools/misc/talk.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {view as worldView,emptyWorld} from '../../../wireVMTools/profiling/facts.mjs'
import {loadCandidate} from '../load.mjs'

const args=process.argv.slice(2)
const opt=(flag,fallback)=>{const i=args.indexOf(flag);return i>=0?args[i+1]:fallback}
const root=resolve(import.meta.dirname,'../../..')
const weightsPath=resolve(opt('--weights',resolve(root,'models/textVSA/weights/starts162.zip')))
const smallTalkPath=resolve(opt('--smalltalk',resolve(root,'runs/v42/talk/fits/talk-b-pass8.zip')))
const chunkerPath=resolve(opt('--chunker',resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')))
const defaultLabels=resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
const fallbackLabels=resolve(root,'runs/v42/talk/labels.json')
const labelsPath=resolve(opt('--labels',existsSync(defaultLabels)?defaultLabels:fallbackLabels))
const axesPath=resolve(opt('--axes',resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const convPath=resolve(opt('--conversations'))
const outPath=opt('--out')
const sure=Number(opt('--sure',String(defaultThresholds.sure)))
const sureTopic=Number(opt('--sure-topic',String(defaultThresholds.sureTopic)))
const sureAbout=Number(opt('--sure-about',String(defaultThresholds.sureAbout)))

const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
const chunker=await loadChunker(readFileSync(chunkerPath),{wasm})
const labels=JSON.parse(readFileSync(labelsPath,'utf8'))
const axes=JSON.parse(readFileSync(axesPath,'utf8'))
const toBuf=p=>Uint8Array.from(readFileSync(p)).buffer
const sharedBuf=toBuf(weightsPath),archiveBuf=toBuf(smallTalkPath),wasmBuf=Uint8Array.from(wasm).buffer

const {model,runtime}=await loadCandidate('textVSA',weightsPath,undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
installCircuits(model)

const st=await openSmallTalk({
  runtime,
  item:{name:'smallTalk',mode:'textVSA',variant:'twice'},
  load:async name=>{
    if(name==='kernels.wasm')return wasmBuf
    if(name==='smallTalk.zip')return archiveBuf
    if(name.endsWith('.zip'))return sharedBuf
    throw Error('Unexpected asset '+name)
  },
  labels,axes,chunker,compose:composeReply,sure,sureTopic,sureAbout
})

function loadConversations(path){
  const raw=readFileSync(path,'utf8').trim()
  if(raw.startsWith('['))return JSON.parse(raw)
  return raw.split('\n').filter(Boolean).map(JSON.parse)
}

function sceneSignature(scene){
  const byId=new Map(scene.objects.map(o=>[o.id,o]))
  const nodes=scene.objects.filter(o=>o.kind==='node')
    .map(o=>({label:o.label,colour:o.colour,background:o.background,size:o.size,shape:o.shape,style:o.style}))
    .sort((a,b)=>a.label.localeCompare(b.label))
  const edges=scene.objects.filter(o=>o.kind==='edge')
    .map(o=>({from:byId.get(o.start)?.label??o.start,to:byId.get(o.end)?.label??o.end,label:o.label,colour:o.colour,style:o.style}))
    .sort((a,b)=>(a.from+'>'+a.to+':'+a.label).localeCompare(b.from+'>'+b.to+':'+b.label))
  const groups=scene.objects.filter(o=>o.kind==='group')
    .map(o=>({label:o.label,members:o.members.map(id=>byId.get(id)?.label??id).sort()}))
    .sort((a,b)=>a.label.localeCompare(b.label))
  const bars=scene.bars.map(([k,v])=>[k,v])
  return {nodes,edges,groups,bars,layout:scene.layout?.axis??null}
}

const sameScene=(a,b)=>JSON.stringify(sceneSignature(a))===JSON.stringify(sceneSignature(b))
const fmtCalls=calls=>(calls??[]).map(c=>(c.origin?c.origin+':':'')+c.type.replace('tool.draw-','').replace('tool.','')).join(' ')
const factsObj=world=>Object.fromEntries([...worldView(world??emptyWorld()).facts.values()].filter(f=>f.subject==='user'&&f.positive).map(f=>[f.field,f.value]))

const convs=loadConversations(convPath)
const runtimeOff={...runtime,host:{...runtime.host,smallTalk:false},dialog:[]}
const runtimeOn={...runtime,host:{...runtime.host,smallTalk:true},dialog:[st]}

const summary={
  conversations:convs.length,turns:0,
  drawingDiffTurns:0,sketchDiffTurns:0,unexpectedDiffTurns:0,
  finalDrawingDiffs:0,finalUnexpectedDiffs:0,
  startPrepare:0,startClose:0,replyReplaced:0,replyAppended:0,replySketch:0,doubtCount:0,
  differences:[]
}
const results=[]

for(const conv of convs){
  let offState=start(initial([])),onState=start(initial([]))
  let hadSketch=false
  const turns=[]
  for(const [ti,item] of conv.turns.entries()){
    const say=typeof item==='string'?item:item.say
    const reading=messageReading(say,chunker.read(say))
    const rOff=await model.run(runtimeOff,offState,reading)
    const rOn=await model.run(runtimeOn,onState,reading)
    const nextOff=rOff.session&&!rOff.error?rOff.session:offState
    const nextOn=rOn.session&&!rOn.error?rOn.session:onState

    const dialog=rOn.dialog??[]
    if(dialog.some(e=>e.stage==='start'&&e.action==='prepare'))summary.startPrepare++
    if(dialog.some(e=>e.stage==='start'&&e.action==='close'))summary.startClose++
    if(dialog.some(e=>e.stage==='reply'&&e.replaced))summary.replyReplaced++
    if(dialog.some(e=>e.stage==='reply'&&!e.replaced&&e.reply))summary.replyAppended++
    if(dialog.some(e=>e.doubt))summary.doubtCount++
    const sketchedNow=(rOn.calls??[]).some(c=>c.origin==='smallTalk'&&c.type==='tool.draw-sketch')
    if(sketchedNow){summary.replySketch++;hadSketch=true}

    const diff=!sameScene(nextOff.scene,nextOn.scene)
    const prevDiff=!sameScene(offState.scene,onState.scene)
    const newDiff=diff&&!prevDiff
    let diffKind=null
    if(diff){
      summary.drawingDiffTurns++
      const bySketch=sketchedNow||(hadSketch&&prevDiff)
      diffKind=bySketch?'sketch':'unexpected'
      if(bySketch)summary.sketchDiffTurns++
      else summary.unexpectedDiffTurns++
      if(newDiff||!bySketch){
        summary.differences.push({
          conversation:conv.id,turn:ti+1,say,kind:diffKind,newAtTurn:newDiff,
          closedAtStart:Boolean(rOn.closedBy),
          offCalls:fmtCalls(rOff.calls),onCalls:fmtCalls(rOn.calls),
          offScene:sceneSignature(nextOff.scene),onScene:sceneSignature(nextOn.scene)
        })
      }
    }
    turns.push({
      turn:ti+1,say,
      off:{calls:fmtCalls(rOff.calls),reply:rOff.presentation?.text??rOff.response??rOff.error??'',changed:Boolean(rOff.changed)},
      on:{calls:fmtCalls(rOn.calls),reply:rOn.presentation?.text??rOn.response??rOn.error??'',changed:Boolean(rOn.changed),
        closedBy:rOn.closedBy??null,replaced:Boolean(rOn.dialogReplaced),
        dialog:dialog.map(e=>({stage:e.stage,action:e.action,replaced:e.replaced,doubt:e.doubt??null,say:e.say??null}))},
      drawingDiff:diffKind
    })
    offState=nextOff
    onState=nextOn
    summary.turns++
  }
  const finalDiff=!sameScene(offState.scene,onState.scene)
  if(finalDiff){
    summary.finalDrawingDiffs++
    if(!hadSketch)summary.finalUnexpectedDiffs++
  }
  results.push({
    id:conv.id,title:conv.title,hadSketch,finalDiff,
    offFacts:factsObj(offState.world),onFacts:factsObj(onState.world),
    offScene:sceneSignature(offState.scene),onScene:sceneSignature(onState.scene),
    turns
  })
}

const report={weights:weightsPath,smallTalk:smallTalkPath,thresholds:{sure,sureTopic,sureAbout},summary,results}
if(outPath)writeFileSync(resolve(outPath),JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(summary,null,2))
await model.close?.()
await runtime.lib?.close?.()
