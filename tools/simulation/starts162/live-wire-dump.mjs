// live-wire-dump.mjs WEIGHTS SHOWN_JSON < ROWS.jsonl > LIVE.jsonl
// Run the exact live page path of textVSA in syntacticChunker mode (from raw row.say + state, never reading
// saved syntax/sourceOrder/chunks) and dump every wire's exact type, gone flag, bundled VSA vector hash & count,
// WordPiece pieces & weights, structural + agreement edges, and byDependency order for wire-by-wire comparison
// against packed input4.npz + links.npz + said.npz.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {editorExecution} from '../../../models/common/editor-execution.mjs'
import {constantFeatures,bundle,seed} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {wireKeys} from '../../../models/common/wires.mjs'
import {byDependency} from '../../../models/common/propagation.mjs'
import {pieces,spans,takenOut} from '../../../models/textVSA/words.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {chunkReading} from '../../../models/common/chunker-reading.mjs'
import {chunkProjector} from '../../../wireVMTools/common/chunker-input.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {sentences} from './translate.mjs'
import {agreement} from '../match110/runtime.mjs'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'

const [weightsPath,shownPath,vocabPath]=process.argv.slice(2)
process.env.WEBMEET_SHOWN=shownPath
const chunker=await loadChunker(readFileSync(weightsPath))
const vocabArr=JSON.parse(readFileSync(vocabPath,'utf8'))
const vocab=new Map(vocabArr.map((p,i)=>[p,i]))
const keyNames=JSON.parse(readFileSync(new URL('../../../models/common/assets/keys.json',import.meta.url),'utf8'))
const form=wireKeys(keyNames)

const run=execution(Number(process.env.WEBMEET_EXECUTION??20))
const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true,syntacticChunker:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.readReply=async()=>''
runtime.inputCondition='input4'
const questionOrder=[...policyConfig.bank]
const active=await policy(runtime,'frozen',questionOrder)
const cfg=active.lib.config
versionEncoder(run,cfg)
const S=cfg.public.length
const transform=space(cfg)
const base=constantFeatures(cfg)
const cache=new Map()
const position=seed('rposition'),before=[seed('rpause'),seed('vbefore')],after=[seed('rpause'),seed('vafter')],most=2048

const recorded1=editorExecution()
function asRecorded(on){
  for(const host of new Set([runtime.host,active.host])){
    for(const key of Object.keys(run.host))delete host[key]
    Object.assign(host,structuredClone(on?recorded1:run.host))
    host.syntacticChunker=!on
    if(on)host.inputView={world:'rest',requests:false,replies:false}
  }
  if(on)delete cfg.words
  else versionEncoder(run,cfg)
}

const shaInt16=arr=>{
  const buf=Buffer.allocUnsafe(arr.length*4)
  for(let i=0;i<arr.length;i++)buf.writeInt32LE(Math.round(arr[i]),i*4)
  return createHash('sha256').update(buf).digest('hex').slice(0,16)
}

for await(const line of createInterface({input:process.stdin})){
  if(!line)continue
  const row=JSON.parse(line)
  active.host.sourceOrder=true
  active.host.discussionFocus=true
  active.host.composeKnowledge=!!row.composeKnowledge
  const first=row.openingAxis
  if(row.bankOrder)questionOrder.splice(0,questionOrder.length,...row.bankOrder.map(id=>policyConfig.bank.find(b=>b.id===id)))
  else questionOrder.splice(0,questionOrder.length,...policyConfig.bank.filter(b=>b.id===first),...policyConfig.bank.filter(b=>b.id!==first))
  const init=row.history?.[0]??row
  let state={...start(init.scene),focus:init.focus??'',...(init.mentions?{mentions:init.mentions}:{}),...(init.namedGroups?{namedGroups:init.namedGroups}:{}),...(init.story?{story:init.story}:{}),...(init.back?{back:init.back,forward:init.forward}:{}),...(init.memory??{}),...(init.initial?{initial:init.initial}:{})}
  if(row.initialQuestion){
    const {withInitialQuestion}=await import('../connections86/context.mjs')
    state=withInitialQuestion(active,state,row.initialQuestion)
  }
  if(row.interviewLog&&!row.history?.length){
    const {withInterviewLog}=await import('../connections86/context.mjs')
    state=withInterviewLog(active,state,row.interviewLog)
  }
  if(row.history?.length){
    asRecorded(true)
    for(const past of row.history){
      const pastRules=past.receipts&&!past.receipts.some(r=>r.resolution)?{}:recorded1.parameterRules
      for(const host of new Set([runtime.host,active.host]))host.parameterRules=structuredClone(pastRules)
      const tx=request(active,state,sentences(past.syntax,past.sourceOrder,past.chunks))
      for(const c of past.calls)await tx.step(c)
      state=(await active.remember({...tx.finish(),calls:past.calls,observations:tx.observations})).session
    }
    asRecorded(false)
  }

  // Live page path: run syntacticChunker fresh from raw row.say (never reading row.syntax/sourceOrder/chunks).
  const fullLive=chunkReading(row.say,chunker.read(row.say))
  const partMatch=/-p(\d+)$/.exec(row.id)
  const liveInput=partMatch
    ?Object.assign([],chunkProjector(fullLive).parts[Number(partMatch[1])],{completeReading:fullLive})
    :fullLive

  const tx=request(active,state,liveInput)
  const rep=tx.enc
  const firstIdx=rep.handles.length-rep.features.length
  const at=new Map(rep.handles.map((h,i)=>[h,i-firstIdx]))
  const {wires:msgWires,markers=[],words:said,pauses}=rep.message

  // Exact models/textVSA/words.mjs logic with manifest.said.noLiveSource = true
  const gone=new Set(),held=new Map()
  let liveSourceCount=0
  for(const {id,type,slots} of msgWires){
    const cell=at.get(id)
    if(!(cell>=0))continue
    if(takenOut(type,true))gone.add(cell)
    else if(type==='vm.value'){
      const text=String(slots.find(([k])=>k==='text')?.[2]??''),places=[]
      for(const [from,to] of spans(said,text)){
        for(let k=from;k<=to;k++)places.push([position,seed('vPLACE '+Math.min(k,most-1))])
        if(pauses[from])places.push(before)
        if(pauses[to+1]??true)places.push(after)
      }
      const own=text.split(/\s+/u).filter(Boolean)
      const pcs=[],wts=[]
      for(const w of own){
        const cut=pieces(w,vocab)
        for(const id of cut){pcs.push(id);wts.push(1/cut.length/own.length)}
      }
      held.set(cell,{places,pcs,wts})
    }
  }
  for(const {id,type} of markers){
    if(type!=='profile.live-source')continue
    const cell=at.get(id)
    if(cell>=0){gone.add(cell);liveSourceCount++}
  }

  // Build exact input items (constants + features) with wireKeys + bundle + agreement links, as network.mjs does
  const items=base.map(f=>{const z=transform(f);return {edges:z.edges}})
  const L=rep.features.length
  const linkFirst=(rep.linkFeatures??rep.features).slice(0,L-1),linkItems=linkFirst.map(transform)
  const agreeEdges=agreement(linkFirst,rep.worldCount,i=>linkItems[i].edges,S)
  const extraEdges=Array.from({length:L},()=>[])
  for(const [src,dst,role] of agreeEdges)extraEdges[src].push([S+dst,role])

  const cellDumps=[]
  for(let c=0;c<L;c++){
    if(gone.has(c)){
      items.push({edges:[]})
      cellDumps.push({c,gone:true,type:rep.types[S+c]})
      continue
    }
    const z=transform(rep.features[c])
    const pairs=form(z.linked)
    const h=held.get(c)
    const fullPairs=h?pairs.concat(h.places):pairs
    const vec=bundle(fullPairs,cfg.dim,cache)
    const rawEdges=[...z.edges,...extraEdges[c]].filter(([to])=>!(to>=S&&gone.has(to-S)))
    items.push({edges:rawEdges})
    cellDumps.push({
      c,gone:false,type:rep.types[S+c],
      count:fullPairs.length,
      vsa:shaInt16(vec),
      pcs:h?.pcs??[],
      wts:h?.wts??[],
      edges:rawEdges.map(([to,role])=>[to,role]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    })
  }
  const order=byDependency(items,S).filter(c=>!gone.has(c))
  console.log(JSON.stringify({id:row.id,S,L,world:rep.worldCount,liveSourceCount,order,cells:cellDumps}))
}
await runtime.lib.close()
process.exit(0)
