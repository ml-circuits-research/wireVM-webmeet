// The language model on the sets of wireVSS: the policy of models/toolLLM, asked through a server of llama.cpp. What it
// wrote that is no usable call is counted by its kind and written to COMPARE_LOG, with the time of each decision.
import {readFileSync,writeFileSync} from 'node:fs'
import {createStrategy,partWords} from '../../../models/toolLLM/policy.mjs'
import {textOf} from './texts.mjs'

export function language(runtime,{server,declarations}){
  const opening=readFileSync(declarations,'utf8')
  const seen={parts:0,decisions:0,calls:0,malformed:{},milliseconds:0,longest:0,examples:[]}
  if(process.env.COMPARE_LOG)process.on('exit',()=>writeFileSync(process.env.COMPARE_LOG+'-'+process.pid+'.json',JSON.stringify(seen,null,1)+'\n'))
  async function generate(prompt){
    const began=performance.now()
    const r=await fetch(server+'/completion',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(
      {prompt:opening+prompt,n_predict:160,temperature:0,top_k:1,cache_prompt:true,stop:['<end_function_call>']})})
    if(!r.ok)throw Error('The server of the language model answered '+r.status)
    const {content}=await r.json(),took=performance.now()-began
    seen.decisions++;seen.milliseconds+=took;seen.longest=Math.max(seen.longest,took)
    return content
  }
  const words=partWords(whole=>{
    const text=textOf(whole.flatMap(u=>u.sourceOrder))
    if(text===undefined)throw Error('No text for this reading')
    return text
  })
  function note({part,call,wrong,text,why}){
    if(part)seen.parts++
    if(call)seen.calls++
    if(!wrong)return
    seen.malformed[wrong]=(seen.malformed[wrong]??0)+1
    if(seen.examples.length<40)seen.examples.push({kind:wrong,why,text})
  }
  const {model}=createStrategy({runtime,link:{generate},words,note}),run=model.run
  model.run=async(...args)=>{const result=await run(...args);return runtime.remember?runtime.remember(result):result}
  return model
}
