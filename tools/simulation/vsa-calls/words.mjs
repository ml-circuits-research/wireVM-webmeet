// words.mjs < ROWS.jsonl > WORDS.jsonl: for each row the wires of the message as the policy is shown them, in the order of the pack, with what the pack
// keeps only as a hash: the text of every vm.value. For textVSA (owner, 27 December 2026, 12:29), which reads the words of a message and not its syntax.
// Run with the same environment as `fit.py pack`, see words.sh. No call is run: the message stands before the first choice.
// {id, cells, wires: [[cell, type, text, [cells it names]]]}, only vm.value, vm.evidence and syntax.* wires; words: the words of the message with the cells they stand in and 1 where a pause stands before.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {policy} from '../arms.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {prepareGroundedContext} from '../../../wireVMTools/common/grounded-context/index.mjs'
const useChunker=Boolean(process.env.WEBMEET_CHUNKER)
const useGrounded=process.env.WEBMEET_GROUNDED==='1'||process.env.GROUNDED==='1'
const currentReader=useChunker?null:await import('../contrasts74/reader.mjs')
const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'}),run=execution(Number(process.env.WEBMEET_EXECUTION))
runtime.host.nominalSpans=true;Object.assign(runtime.host,run.host)
if(useChunker)runtime.host.syntacticChunker=true
if(useGrounded){runtime.host.groundedContext=true;runtime.host.inferredSummary=true}
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.readReply=useChunker?async()=>'':currentReader.readReply
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true});runtime.inputCondition='input4'
const questions=[...policyConfig.bank],active=await policy(runtime,'frozen',questions);versionEncoder(run,active.lib.config)
// The words in order, and whether a pause stands before each: a mark, the end of a line, or the start of a sentence. A row of several sentences has a list for each.
const said=list=>!list?[]:(Array.isArray(list[0])?list:[list]).flatMap((l,s)=>l.map((o,k)=>[o,s,+(!k||!!o.boundary)]))
const wanted=t=>t==='vm.value'||t==='vm.evidence'||t.startsWith('syntax.')
for await(const line of createInterface({input:process.stdin})){
  const row=JSON.parse(line)
  try{
    active.host.sourceOrder=active.host.discussionFocus=!!row.sourceOrder;active.host.composeKnowledge=!!row.composeKnowledge
    const first=row.openingAxis,bank=policyConfig.bank
    questions.splice(0,questions.length,...(row.bankOrder?row.bankOrder.map(id=>bank.find(b=>b.id===id)):[...bank.filter(b=>b.id===first),...bank.filter(b=>b.id!==first)]))
    let state={...start(row.scene),focus:row.focus??''};for(const k of ['mentions','namedGroups','story','last','lastSet','lastEdit'])if(row[k])state[k]=row[k]
    if(row.knowledgeFocus)Object.assign(state,{knowledgeFocus:row.knowledgeFocus,index:row.knowledgeFocus.turn+2})
    if(row.back)Object.assign(state,{back:row.back,forward:row.forward})
    if(row.memory)Object.assign(state,row.memory)
    if(row.initial)state.initial=row.initial
    if(row.initialQuestion)state=(await import('../connections86/context.mjs')).withInitialQuestion(active,state,row.initialQuestion)
    if(row.interviewLog&&!row.history.length)state=(await import('../connections86/context.mjs')).withInterviewLog(active,state,row.interviewLog)
    const read=sentences(row.syntax,row.sourceOrder,row.chunks)
    if(useGrounded){
      active.host.groundedContext=true;active.host.inferredSummary=true
      await prepareGroundedContext(active,state,read)
    }
    const tx=request(active,state,read),known=tx.enc.handles.length-tx.enc.features.length,at=new Map(tx.enc.handles.map((h,i)=>[h,i-known]).filter(([,i])=>i>=0)),wires=[]
    const orderRows=said(row.sourceOrder),inside=active.lib.config.nominalWords
    const quotedWires=new Set(),unquotedWires=new Set()
    for(const [o,s] of orderRows){
      const isQ=o?.literal==='quote'
      for(const x of (o.wires??[])){
        const wid='u'+s+'.'+x
        if(isQ)quotedWires.add(wid);else unquotedWires.add(wid)
      }
    }
    const exclusivelyQuotedWires=new Set([...quotedWires].filter(w=>!unquotedWires.has(w)))
    const evMap=new Map()
    for(const w of tx.inputWires)if(w.type==='vm.evidence')evMap.set(w.id,w.slots.filter(s=>s[0]==='source'&&s[1]==='ref').map(s=>s[2]))
    const quotedCells=[]
    for(const w of tx.inputWires)if(at.has(w.id)&&wanted(w.type)){
      const cell=at.get(w.id)
      const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
      const valText=w.type==='vm.value'?String(w.slots.find(s=>s[0]==='text')?.[2]??''):''
      wires.push([cell,w.type,valText,refs])
      if(w.type==='vm.value'&&inside?.size){
        const toks=valText.toLowerCase().split(' ').filter(Boolean)
        const srcRefs=w.slots.filter(s=>s[0]==='source'&&s[1]==='ref').flatMap(s=>evMap.has(s[2])?evMap.get(s[2]):[s[2]])
        if(toks.length&&toks.every(t=>inside.has(t))&&srcRefs.length&&srcRefs.every(id=>exclusivelyQuotedWires.has(id)))quotedCells.push(cell)
      }
    }
    if(useChunker)for(const w of tx.markers)if(w.type==='profile.live-source'&&at.has(w.id)){
      const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
      wires.push([at.get(w.id),w.type,'',refs])
    }
    if(useGrounded&&Array.isArray(tx.inferredSummary))for(const w of tx.inferredSummary)if(at.has(w.id)){
      wires.push([at.get(w.id),w.type,'',[]])
    }
    console.log(JSON.stringify({id:row.id,cells:tx.enc.features.length,world:tx.enc.worldCount,say:row.say,...(useChunker?{noLiveSource:true}:{}),...(useGrounded?{inferredSummary:true}:{}),...(quotedCells.length?{quotedCells}:{}),words:orderRows.map(([o,s,pause])=>[o.value,(o.wires??[]).map(x=>at.get('u'+s+'.'+x)??-1),pause,+(o?.literal==='quote')]),wires}))
  }catch(e){console.log(JSON.stringify({id:row.id,error:String(e.message).slice(0,160)}))}
}
await closeReader?.();await currentReader?.close?.();await runtime.lib.close();process.exit(0)
