// words.mjs < ROWS.jsonl > WORDS.jsonl: for each row the wires of the message as the policy is shown them, in the order of the pack, with what the pack
// keeps only as a hash: the text of every vm.value. For textVSA (owner, 27 December 2026, 12:29), which reads the words of a message and not its syntax.
// Run with the same environment as `fit.py pack`, see words.sh. No call is run: the message stands before the first choice.
// {id, cells, wires: [[cell, type, text, [cells it names]]]}, only vm.value, vm.evidence and syntax.* wires; words: the words of the message, the cells they stand in and their role.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {policy} from '../arms.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import * as currentReader from '../contrasts74/reader.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'}),run=execution(Number(process.env.WEBMEET_EXECUTION))
runtime.host.nominalSpans=true;Object.assign(runtime.host,run.host)
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.readReply=currentReader.readReply
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true});runtime.inputCondition='input4'
const questions=[...policyConfig.bank],active=await policy(runtime,'frozen',questions);versionEncoder(run,runtime.host,active.lib.config)
// The words in order. A row of several sentences has a list for each.
const said=list=>!list?[]:Array.isArray(list[0])?list.flatMap((l,s)=>l.map(o=>[o,s])):list.map(o=>[o,0])
// What the reading makes of a word: the key it stands under in its wire, verb, head, dependent, modifier, marker.
const role=(o,s,wires)=>{for(const x of o.wires??[]){const w=wires.find(w=>w.id==='u'+s+'.'+x),k=w?.slots.find(([,kind,v])=>kind==='str'&&(v===o.value||String(v).split(' ').includes(o.value)));if(k)return k[0]}return ''}
const wanted=t=>t==='vm.value'||t==='vm.evidence'||t.startsWith('syntax.')
for await(const line of createInterface({input:process.stdin})){
  const row=JSON.parse(line)
  try{
    active.host.sourceOrder=active.host.discussionFocus=!!row.sourceOrder;active.host.composeKnowledge=!!row.composeKnowledge
    const first=row.openingAxis,bank=policyConfig.bank
    questions.splice(0,questions.length,...(row.bankOrder?row.bankOrder.map(id=>bank.find(b=>b.id===id)):[...bank.filter(b=>b.id===first),...bank.filter(b=>b.id!==first)]))
    let state={...start(row.scene),focus:row.focus??''};for(const k of ['mentions','namedGroups','story'])if(row[k])state[k]=row[k]
    if(row.back)Object.assign(state,{back:row.back,forward:row.forward})
    if(row.initialQuestion)state=(await import('../connections86/context.mjs')).withInitialQuestion(active,state,row.initialQuestion)
    if(row.interviewLog&&!row.history.length)state=(await import('../connections86/context.mjs')).withInterviewLog(active,state,row.interviewLog)
    const tx=request(active,state,sentences(row.syntax,row.sourceOrder)),known=tx.enc.handles.length-tx.enc.features.length,at=new Map(tx.enc.handles.map((h,i)=>[h,i-known]).filter(([,i])=>i>=0)),wires=[]
    for(const w of tx.inputWires)if(at.has(w.id)&&wanted(w.type)){
      const refs=w.slots.filter(s=>s[1]==='ref'&&at.has(s[2])).map(s=>at.get(s[2]))
      wires.push([at.get(w.id),w.type,w.type==='vm.value'?String(w.slots.find(s=>s[0]==='text')?.[2]??''):'',refs])
    }
    console.log(JSON.stringify({id:row.id,cells:tx.enc.features.length,world:tx.enc.worldCount,say:row.say,words:said(row.sourceOrder).map(([o,s])=>[o.value,(o.wires??[]).map(x=>at.get('u'+s+'.'+x)??-1),role(o,s,tx.inputWires)]),wires}))
  }catch(e){console.log(JSON.stringify({id:row.id,error:String(e.message).slice(0,160)}))}
}
await closeReader?.();await runtime.lib.close();process.exit(0)
