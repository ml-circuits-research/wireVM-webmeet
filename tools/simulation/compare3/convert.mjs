// convert.mjs ROWS.jsonl[.gz]... > TEXT.jsonl        training rows as the conversation of a language model with the tools
//
// Reads rows of the builder (starts162/build.mjs and the earlier batches), carries out their taught calls through the
// tools of the version WEBMEET_EXECUTION, and writes for each row {id, input, turns}: the text the model is shown, then
// by turns what it writes and what the tool answered (view.mjs). The label is only in the turns of the model: the input
// is made before the first call, from the drawing, the open question and the text of the message.
// A row is left out, with the reason on the error output, when the calls do not run, when the drawing they give is not
// the recorded one, or when a call read back from its text is another call: such a row cannot be taught as text.
// LEFT_OUT=ids.txt      conversations built again elsewhere, as in repack.sh
// SHARE=n/m             the rows of place n modulo m, to divide the work
// EVERY=k               one row in k, for a sample
// KEPT=1                only the written requests kept out of the training, for the test
import {createReadStream,readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {createGunzip} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {withInitialQuestion,withInterviewLog} from '../connections86/context.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import * as view from './view.mjs'

const files=process.argv.slice(2),every=Number(process.env.EVERY??1),[part,parts]=(process.env.SHARE??'0/1').split('/').map(Number)
const gone=new Set(process.env.LEFT_OUT?readFileSync(process.env.LEFT_OUT,'utf8').split(/\s+/):[])
// The rows a fit trains on, by the rule of whole.py: written requests kept for the tests are never converted.
const batch=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/starts162/left-out.jsonl',import.meta.url)
const left=new Set(readFileSync(batch,'utf8').trim().split('\n').map(l=>JSON.parse(l).id))
const without=(process.env.WITHOUT??'n:9c').split(':').filter(Boolean)
const twelfth=p=>parseInt(createHash('sha256').update(p).digest('hex').slice(0,8),16)%12===0
export function trained(r){
  const p=r.parent||r.id
  if(left.has(r.id)||left.has(p))return 'left out'
  if(!p.startsWith('starts162-'))return ''
  if(without.some(x=>p.startsWith('starts162-'+x)))return 'left out'
  if(twelfth(p))return 'kept for the test'
  return Number(r.id.slice(p.length+1).split('-')[0])>=10?'other names':''
}
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const run=execution(Number(process.env.WEBMEET_EXECUTION))
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.inputCondition='input4'
const order=[...policyConfig.bank]
const active=await policy(runtime,'frozen',order)
const config=active.lib.config
versionEncoder(run,runtime.host,config)
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const count={},why={},kept=!!process.env.KEPT
const refuse=reason=>{throw Object.assign(Error(reason),{plain:true})}

async function convert(row){
  if(!row.sourceOrder&&row.legacyReceipt)refuse('row of the old reading')
  // Before the row: the drawing, what was worked on, and the interview. The model is shown no earlier message.
  const first=row.openingAxis
  order.splice(0,order.length,...row.bankOrder?row.bankOrder.map(id=>policyConfig.bank.find(b=>b.id===id)):
    [...policyConfig.bank.filter(b=>b.id===first),...policyConfig.bank.filter(b=>b.id!==first)])
  active.host.composeKnowledge=!!row.composeKnowledge||run.host.composeKnowledge||false
  let state={...start(structuredClone(row.scene)),focus:row.focus??'',...(row.mentions?{mentions:row.mentions}:{}),...(row.namedGroups?{namedGroups:row.namedGroups}:{}),
    ...(row.story?{story:row.story}:{}),...(row.back?{back:row.back,forward:row.forward}:{})}
  if(row.initialQuestion)state=withInitialQuestion(active,state,row.initialQuestion)
  if(row.interviewLog)state=withInterviewLog(active,state,row.interviewLog)
  for(const past of row.history??[]){
    // The earlier turns are carried out again: their interview is what the row starts from.
    let k=0
    const r=await request(active,state,sentences(past.syntax,past.sourceOrder)).predict({begin:()=>()=>past.calls[k++]??null})
    if(r.error)refuse('an earlier turn is not carried out')
    state=(await active.remember(r)).session
  }
  if(row.history?.length){
    if(!isDeepStrictEqual(state.scene,row.scene))refuse('earlier turns give another drawing')
    state={...state,focus:row.focus??''}
  }
  const rules=active.host.parameterRules
  if(row.rulesOff)active.host.parameterRules={...rules,...Object.fromEntries(row.rulesOff.map(k=>[k,false]))}
  try{
    const tx=request(active,state,sentences(row.syntax,row.sourceOrder)),mem=view.wiresOf(config,tx)
    // A row of one part of a message carries the whole message: its own words are found by its reading.
    const nth=/-p(\d+)(?:-|$)/.exec(row.id)?.[1]
    let text=row.say
    if(row.sourceOrder){
      const span=view.spanOf(row.say,row.sourceOrder,{later:Number(nth)>0})
      // A part that left out a word between its own is told by the words of its reading.
      text=nth===undefined?row.say:span?.text??row.sourceOrder.flat().map(p=>p.value).join(' ')
      if(nth!==undefined)count[span?'part as written':'part by its reading']=(count[span?'part as written':'part by its reading']??0)+1
    }
    const input=view.inputText(tx,state.scene,text),turns=[]
    let revision='rev'
    for(const call of row.calls){
      const said=view.toText(config,mem,call)
      const back=view.fromText(config,mem,tx.enc,view.parseCall(said)??refuse('a value breaks the format'),revision)
      const same=Object.entries(call.args).every(([k,id])=>back.args[k]===id||mem.get(id)?.type==='vm.value'&&view.faceOf(mem.get(back.args[k]))===view.faceOf(mem.get(id)))
      if(!same)refuse('the text of a call reads as another call')
      const n=tx.observations.length
      await tx.step(back)
      const rows=tx.observations.slice(n)
      for(const w of rows){mem.set(w.id,w);if(w.type==='draw.revision')revision=w.id}
      turns.push(said,view.answerText(view.nameOf(call.type),rows))
    }
    const r=tx.finish()
    if(row.after?!isDeepStrictEqual(r.session.scene,row.after)&&!(row.afterDigest&&sha(r.session.scene)===row.afterDigest):row.afterDigest&&sha(r.session.scene)!==row.afterDigest)refuse('another drawing than the recorded one')
    turns.push(view.endText)
    return {id:row.id,input,turns}
  }finally{active.host.parameterRules=rules}
}
let n=0,out=[]
// Awaited: what a pipe has not yet taken is lost when the process ends.
const flush=async()=>{const text=out.map(l=>l+'\n').join('');out=[];if(text)await new Promise((yes,no)=>process.stdout.write(text,e=>e?no(e):yes()))}
const lines=file=>createInterface({input:file.endsWith('.gz')?createReadStream(file).pipe(createGunzip()):createReadStream(file)})
for(const file of files)for await(const line of lines(file)){
  n++
  if(n%parts!==part||every>1&&Math.floor(n/parts)%every)continue
  const at=line.indexOf('"parent"'),id=/"parent": ?"([^"]*)"/.exec(line.slice(Math.max(0,at),at+200))?.[1]
  if(gone.has(id)){count.replaced=(count.replaced??0)+1;continue}
  const row=JSON.parse(line),skip=trained(row)
  if(kept?skip!=='kept for the test':skip){count[skip]=(count[skip]??0)+1;continue}
  try{out.push(JSON.stringify(await convert(row)));count.written=(count.written??0)+1;if(out.length>500)await flush()}
  catch(e){if(process.env.TRACE&&!e.plain)console.error(row.id,e.stack);const w=String(e.message).split('\n')[0].slice(0,70);count.failed=(count.failed??0)+1;(why[w]??=[0,row.id])[0]++}
}
await flush()
await runtime.lib.close()
console.error(JSON.stringify({files:files.map(f=>f.split('/').slice(-3).join('/')),count,why}))
process.exit(0)
