import {beforeWriting} from '../author38/dispatch.mjs'
// Run only as a pworker command job. One independent author session per batch.
import {spawn} from 'node:child_process'
import {mkdtempSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {mk,load,log,put,file,digest} from './core.mjs'
const [campaign,part]=process.argv.slice(2)
assert(/^[a-z]+[0-9]*$/.test(campaign)&&/^\d+$/.test(part))
const base=campaign==='inquiry'?'../mixed35/annotation/subscription':'subscription/'+campaign
mk(base)
if(campaign==='retry'&&!existsSync(file(base+'/inputs.jsonl'))){
 const failed=new Set(load('jobs/opus-a.outputs.jsonl').filter(q=>q.error).map(q=>q.i))
 const items=load('jobs/opus-a.inputs.jsonl').filter(q=>failed.has(q.i))
 assert.equal(items.length,8)
 put(base+'/inputs.jsonl',items)
}
const items=['confirm','proof'].includes(campaign)?{[part]:load(base+'/input-'+part+'.json')[0]}:load(base+'/inputs.jsonl')
const {i,ids,body}=items[Number(part)]
assert(body.messages.length===1&&body.messages[0].role==='user')
const out=base+'/part-'+part+'.jsonl'
assert(!existsSync(file(out)))
const prompt=body.system+'\nReturn the JSON object directly. Do not use markdown fences.\n'+body.messages[0].content
const writer=campaign.startsWith('sonnet')?'sonnet':campaign.startsWith('haiku')?'haiku':'opus'
const args=['--print','--safe-mode','--model',writer,'--no-session-persistence','--tools','','--strict-mcp-config','--disable-slash-commands','--output-format','json','--effort','low']
const env={HOME:process.env.HOME,LANG:'C.UTF-8',PATH:process.env.HOME+'/.local/bin:'+process.env.PATH}
const cwd=mkdtempSync(join(tmpdir(),'board-writer-'))
const result={i,ids,provider:'claude-code',args,request:digest(body),prompt:digest(prompt)}
await beforeWriting(campaign,items[Number(part)])
const start=performance.now()
try{
 const child=spawn('claude',args,{cwd,env,stdio:['pipe','pipe','pipe']})
 let raw=''
 child.stdout.setEncoding('utf8').on('data',s=>{raw+=s})
 child.stderr.resume()
 child.stdin.end(prompt)
 result.code=await new Promise((resolve,reject)=>{child.on('error',reject).on('close',resolve)})
 const {result:text,is_error,modelUsage,usage,subtype,stop_reason,num_turns}=JSON.parse(raw)
 Object.assign(result,{raw:text,modelUsage,usage,subtype,stop_reason,num_turns})
 result.model=Object.keys(modelUsage??{}).find(k=>k.includes(writer))
 assert(result.model&&!is_error&&result.code===0&&num_turns===1)
 const {messages}=JSON.parse(text)
 assert(Array.isArray(messages))
 result.output=ids.map((id,key)=>{
   const matches=messages.filter(t=>t.key===key)
   if(matches.length!==1)return {error:'Missing or duplicate key'}
   return matches[0]
 })
}catch(e){result.error=String(e.message).slice(0,220)}
result.ms=performance.now()-start
log(out,result)
console.log(campaign,part,result.code,result.model,result.subtype,result.output?.length,Math.round(result.ms))
if(result.error)process.exitCode=1
