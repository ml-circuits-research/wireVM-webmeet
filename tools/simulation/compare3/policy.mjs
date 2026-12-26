// The language model as the policy of the drawing: one call at a time, each carried out before the next is chosen.
// It is asked with the text of view.mjs, and what it writes is taken as it is: a text that is not a call, a tool or an
// argument that does not exist, a value that the request does not offer or an id that is not there ends the part, as an
// unfinished decision does for the two others. What was done before it stays. Each such text is counted by its kind and
// written to COMPARE_LOG.
import {readFileSync,writeFileSync} from 'node:fs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import * as view from './view.mjs'
import {textOf} from './texts.mjs'

export function language(runtime,{server,declarations}){
  const config=runtime.lib.config,opening=readFileSync(declarations,'utf8')
  const seen={parts:0,decisions:0,calls:0,malformed:{},milliseconds:0,longest:0,examples:[]},ends=new WeakMap()
  if(process.env.COMPARE_LOG)process.on('exit',()=>writeFileSync(process.env.COMPARE_LOG+'-'+process.pid+'.json',JSON.stringify(seen,null,1)+'\n'))
  function wrong(kind,text,why){
    seen.malformed[kind]=(seen.malformed[kind]??0)+1
    if(seen.examples.length<40)seen.examples.push({kind,why,text})
    return Error('The model wrote no usable call: '+why)
  }
  async function write(prompt){
    const began=performance.now()
    const r=await fetch(server+'/completion',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(
      {prompt:opening+prompt,n_predict:160,temperature:0,top_k:1,cache_prompt:true,stop:['<end_function_call>']})})
    if(!r.ok)throw Error('The server of the language model answered '+r.status)
    const {content}=await r.json(),took=performance.now()-began
    seen.decisions++;seen.milliseconds+=took;seen.longest=Math.max(seen.longest,took)
    return content.trim()
  }
  // The words of this part as they were typed. A part follows the one before it in the message.
  function words(reading){
    const whole=reading.completeReading??reading,all=whole.flatMap(u=>u.sourceOrder),text=textOf(all)
    if(text===undefined)throw Error('No text for this reading')
    if(!reading.completeReading)return text
    const part=reading.flatMap(u=>u.sourceOrder),span=view.spanOf(text,part,{from:ends.get(whole)??0})??view.spanOf(text,part)
    if(!span)return part.map(p=>p.value).join(' ')
    ends.set(whole,span.end)
    return span.text
  }
  async function run(_,state,reading){
    const tx=request(runtime,state,reading),mem=view.wiresOf(config,tx)
    let said=view.inputText(tx,state.scene,words(reading)),heard=0,last,revision='rev'
    seen.parts++
    const choose=async enc=>{
      const rows=tx.observations.slice(heard);heard=tx.observations.length
      for(const w of rows){mem.set(w.id,w);if(w.type==='draw.revision')revision=w.id}
      if(last)said+=view.answerText(last,rows)
      const text=await write(said)
      if(!text||text===view.endText)return null
      const full=text+(text.startsWith('<start_function_call>')?'<end_function_call>':'')
      const call=view.parseCall(full)
      if(!call)throw wrong('not a call',text,'not a call')
      let next
      try{next=view.fromText(config,mem,enc,call,revision)}catch(e){throw wrong(e.message.split(/ of |: /)[0].replace(/ [a-z_]+$/,''),text,e.message)}
      said+=full;last=call.name;seen.calls++
      return next
    }
    const result=await tx.predict({begin:()=>choose})
    return runtime.remember?runtime.remember(result):result
  }
  return {mode:'toolLLM',run,close(){}}
}
