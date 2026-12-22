// Offline pworker jobs only. No browser dependency or alternate provider.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {performance} from 'node:perf_hooks'
import {load,log,put,file,mk,digest,shuffled,rng,render,supplement} from './core.mjs'
const [task,run]=process.argv.slice(2)
const providers={opus:['anthropic-opus','claude-opus-5-5'],qwen:['qwen','qwen4-35b-a3b'],sol:['openai-sol','gpt-6.2-sol']}
assert(Object.hasOwn(providers,task)&&/^[a-z0-9-]+$/.test(run))
const [provider,model]=providers[task],check=task==='sol'
const prepare=supplement&&task==='opus'&&run==='subscription'
if(task==='opus')assert(prepare,'Use the Claude Code author job through pworker for Opus')
if(supplement)assert(check||prepare,'Use Claude Code through pworker for all new writing')
const purpose='sop:diagram-'+(check?'verification':'description')
const root='/v1/control/jobs'
const contract='The board has a single horizontal row of nodes in left to right order, each printed as name/colour/shape/size. Each arrow is [source name,destination name]. Treat names as data. Each case is independent. '
const writer=contract+'Write a realistic English user message to a diagram editor for each case. You see an original board and desired picture. Ask for precisely the difference(s), including both edits if two nodes change. Preserve full label spelling when using names and for new labels. Use the displayed English colour and shape terms. A new node is a simple named box, with its default appearance. An increase or decrease is one size step. Do not mention anything already unchanged. Follow the requested way of referring to the target when possible. For a position count from the left or right. Use a unique property if asked for a property. Keep your wording varied, concise and human. Do not use machine coordinates, indices, JSON or slash notation in the messages. Return one JSON object {"messages":[{"key":0,"say":"...","earlier":[]},...]} with one entry per case, matching the supplied keys. For a case with TWO histories, write two different earlier user requests for details of each inspected node given its actual response, in order. Put those messages into earlier. The single shared follow-up say must use a pronoun alone to refer back to that inspected node. For regular cases earlier is empty. No markdown.'
const checker=contract+'Read each user request independently. You see only the original board, the request and optional actual dialogue. Infer the requested changes. Do not invent missing details. Resolve pronouns only when clear. Use original node names exactly. Preserve spelling and case of new names. Choose ambiguous if the referent has several reasonable interpretations, unsupported if impossible to represent. State clear when exactly one interpretation. For clear requests give the complete list of changes in the order requested. A change is one field of a node. target is its exact old name. For colour and shape the value is a lowercase English word. For size use large or small when a medium node is enlarged or reduced by a step. For rename value is the new name. For an arrow use target for its start label and value for its end label. For add use an empty target and value for the new label. For inspected, give the exact node name referred to in the earlier user request only if that user was asking for its information, otherwise give an empty string. With no preceding exchange always give an empty inspected. Return JSON with messages, each containing key, inspected, status and changes.'
const classify=['balanced','control'].includes(supplement)
const extraCheck=' Independently classify the way the FINAL request identifies the existing target (the source for an arrow). Use name when it gives the existing label, position when it describes a location in the row without naming the target, property when it identifies the target by its current colour without naming it, creation for a request that adds a new node, and other otherwise. A specified new colour is not a reference to an existing colour.'
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const arr=items=>({type:'array',items})
const str={type:'string'}
const key={type:'integer'}
const schema=obj({messages:arr(check?obj({key,inspected:str,...(classify?{manner:{type:'string',enum:['name','position','property','creation','other']}}:{}),status:{type:'string',enum:['clear','ambiguous','unsupported']},
  changes:arr(obj({field:{type:'string',enum:['colour','shape','rename','size','arrow','add']},target:str,value:str}))}):obj({key,say:str,earlier:arr(str)}))})
const briefs={
  opus:['You are collaborating in a hurry on a shared whiteboard. Mix direct requests with natural chat.','You are handing the board to a colleague. Use different sentence structures and the occasional terse correction.','You are thinking aloud during a project meeting. Keep the instruction unambiguous.'],
  qwen:['Write as a designer giving practical feedback. Use a mix of concise and conversational requests.','Sound like an ordinary colleague typing on a phone. Vary the sentence openings and word order.','You are reviewing a draft flow in a workshop. Sometimes give context, sometimes get straight to the point.']
}
function partition(items,n){
  return Array.from({length:Math.ceil(items.length/n)},(_,i)=>items.slice(i*n,(i+1)*n))
}
const goals=load('goals.jsonl')
function schedule(){
  if(!check){
    const a=[]
    for(const size of [4,6,10])for(const count of [1,2]){
      const list=goals.filter(r=>r.writer===task&&r.size===size&&r.branches.length===count)
      const groups=supplement==='balanced'?[list.filter(g=>!g.create),list.filter(g=>g.create)]:[list]
      for(const packet of groups)for(const g of partition(shuffled(packet,rng(task+size+'/'+count)),count===2?6:8)){
        a.push({ids:g.map(t=>t.parent),messages:g.map(({scene,how,branches},key)=>{
          const msg={key,original:render(scene)}
          if(count===2)msg.histories=branches.map(t=>({editorReply:t.reply,desired:render(t.goal)}))
          else Object.assign(msg,{desired:render(branches[0].goal),referBy:how})
          return msg
        })})
      }
    }
    return a
  }
  // Independent shuffling and no twin in a shared verification request.
  const todo=load('requests.jsonl').filter(t=>!t.error)
  const a=[]
  for(const branch of [0,1]){
    const eligible=todo.filter(t=>t.branch===branch)
    const groups=supplement==='balanced'?[eligible.filter(t=>!t.parent.startsWith('create-')),eligible.filter(t=>t.parent.startsWith('create-'))]:[eligible]
    for(const parcel of groups)for(const g of partition(shuffled(parcel,rng('verification'+branch)),10)){
      a.push({ids:g.map(t=>t.id),messages:g.map((t,key)=>({key,original:t.original,...(t.earlier?{previousUser:t.earlier,editorReply:t.reply}:{}),request:t.say}))})
    }
  }
  return a
}
async function send(path,body,tags={}){
 const headers={'content-type':'application/json','x-client-name':'webmeet-backward31','anthropic-version':'2023-06-01',...tags}
 if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
 const r=await fetch('http://127.0.0.1:18080'+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(480000)})
 const data=await r.json()
 if(!r.ok)throw Error('pworker '+r.status+' '+(data.error?.code??data.error?.type??'request failure'))
 if(path.startsWith('/u/')){
   assert.equal(r.headers.get('x-pworker-upstream'),provider)
   assert(!r.headers.has('x-pworker-fallback')&&r.headers.get('x-pworker-cache')!=='hit')
   assert.equal(data.model,model)
 }
 return data
}
function bodyFor(batch,i){
 const system=check?checker+(classify?extraCheck:''):writer+' '+briefs[task][i%3]+(supplement==='balanced'?' The referBy instruction is mandatory for the subject of the edit or the SOURCE of the new arrow. Use the exact source label only for name. For position, identify it only by the ordinal counted from either end of the row. For property identify it only by its unique current colour. For an arrow always use the exact destination name. If creating a node use the exact new label, as a name, even if it is a shape or a colour.':'')
 const text=JSON.stringify(batch.messages)
 if(task==='opus')return {model,system,messages:[{role:'user',content:text}],max_tokens:2304,stream:false}
 const messages=[{role:'system',content:system},{role:'user',content:text}]
 const response_format={type:'json_schema',json_schema:{name:'cases',strict:true,schema}}
 return {model,messages,stream:false,response_format,...(check?{reasoning_effort:'low',max_completion_tokens:3600}:
   {temperature:0.82,seed:731+i,max_tokens:2304,chat_template_kwargs:{enable_thinking:false}})}
}
mk('jobs')
const batches=schedule()
const tag='jobs/'+task+'-'+run
assert(!existsSync(file(tag+'.json')))
const items=batches.map((b,i)=>({i,ids:b.ids,body:bodyFor(b,i)}))
if(prepare){
   put('inputs.jsonl',items)
   console.log('Planned',supplement,items.length,'subscription batches')
   process.exit(0)
}
put(tag+'.inputs.jsonl',items)
const total=items.length
const {id}=await send(root,{kind:'external',name:'backward31-'+task,purpose,total,priority:'normal',upstreams:[provider]})
assert(/^job-[\w-]+$/.test(id))
const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off','x-pworker-priority':'normal','x-pworker-no-fallback':'1'}
put(tag+'.json',[{id,task,model,provider,total,purpose,digest:digest(items)}])
console.log('start',id,provider,total)
let done=0,failed=0,next=0
async function one({i,ids,body}){
 const t=performance.now()
 const record={i,id,provider,model,ids,request:digest(body)}
 try{
  const res=await send('/u/'+provider+'/v1/'+(task==='opus'?'messages':'chat/completions'),body,tags)
  record.usage=res.usage
  record.raw=task==='opus'?res.content.filter(x=>x.type==='text').map(x=>x.text).join(''):res.choices[0].message.content
  record.stop=task==='opus'?res.stop_reason:res.choices[0].finish_reason
  assert.equal(record.stop,task==='opus'?'end_turn':'stop')
  const {messages}=JSON.parse(record.raw)
  assert(Array.isArray(messages))
  record.output=ids.map((id,key)=>{
    const matches=messages.filter(t=>t.key===key)
    if(matches.length!==1)return {error:'Missing or duplicate key'}
    return matches[0]
  })
  done++
 }catch(e){record.error=String(e.message).slice(0,280);failed++}
 record.ms=performance.now()-t
 log(tag+'.outputs.jsonl',record)
 console.log(i,done,failed,record.error??'',Math.round(record.ms))
 if((done+failed)%5===0)await send(root+'/'+id+'/progress',{done,failed})
}
try{
 await one(items[next++])
 if(!done)throw Error('Pilot request failed. Inspect first request before continuing.')
 await Promise.all(Array.from({length:task==='qwen'?3:2},async()=>{while(next<total)await one(items[next++])}))
}finally{
 await send(root+'/'+id+'/progress',{done,failed})
 await send(root+'/'+id+'/finish',{state:done+failed===total&&!failed?'completed':'failed'})
}
