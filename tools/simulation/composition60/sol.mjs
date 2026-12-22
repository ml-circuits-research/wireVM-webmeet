import {beforeWriting} from '../contrasts74/dispatch.mjs'
// Registered training writer. Send only fictional names and action descriptions.
import assert from 'node:assert/strict'
import {load,put,digest,file} from '../backward31/core.mjs'
import {existsSync} from 'node:fs'
const [writer='sol',split='train']=process.argv.slice(2)
const models={sol:'gpt-6.2-sol',terra:'gpt-6.1-terra',luna:'gpt-6-luna'}
assert(Object.hasOwn(models,writer)&&['train','dev','fill','mixed72','mixdev72','mixfill72','mixcatch72'].includes(split))
const mixed=split.endsWith('72')
const name=mixed?writer+split:split==='fill'?writer+'fill60':split==='dev'?writer+'dev60':writer==='sol'?'composeauthor60':writer+'compose60'
const dir='subscription/'+name+'/'
const packets=load(dir+'inputs.jsonl')
assert.equal(load(dir+'allocation.json')[0].inputs,digest(packets))
const model=models[writer],upstream='openai-'+writer,purpose='sop:diagram-description'
const root='/v1/control/jobs'
async function send(path,body,tags={}){
  const headers={'content-type':'application/json','x-client-name':'webmeet-composition60',...tags}
  if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
  const res=await fetch('http://127.0.0.1:18080'+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(480000)})
  const data=await res.json()
  if(!res.ok)throw Error('pworker '+res.status+' '+(data.error?.code??data.error?.type??'request failure'))
  if(path.startsWith('/u/')){
    assert.equal(res.headers.get('x-pworker-upstream'),upstream)
    assert(!res.headers.has('x-pworker-fallback')&&res.headers.get('x-pworker-cache')!=='hit')
    assert.equal(data.model,model)
  }
  return data
}
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const schema=object({messages:{type:'array',items:object({key:{type:'integer'},say:{type:'string'}})}})
const pending=packets.filter(p=>!existsSync(file(dir+writer+'-'+p.i+'.jsonl')))
assert(pending.length)
assert(!mixed&& !name.endsWith('60'),'Shared writer assignments are closed')
const {id}=await send(root,{kind:'external',name:mixed?name:'composition60-'+split+'-'+writer,purpose,total:pending.length,priority:'normal',upstreams:[upstream]})
const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off','x-pworker-priority':'normal','x-pworker-no-fallback':'1'}
console.log(id,pending.length)
let done=0,failed=0
async function write(packet){
  beforeWriting(name,packet)
  const {i,ids,body}=packet
  const request={model,reasoning_effort:'low',max_completion_tokens:16000,stream:false,
    messages:[{role:'system',content:body.system},...body.messages],
    response_format:{type:'json_schema',json_schema:{name:'messages',strict:true,schema}}}
  const record={i,ids,job:id,provider:upstream,model,request:digest(body),payload:digest(request)}
  try{
    const res=await send('/u/'+upstream+'/v1/chat/completions',request,tags)
    record.raw=res.choices[0].message.content
    record.usage=res.usage
    const {messages}=JSON.parse(record.raw)
    record.output=ids.map((_,key)=>{
      const options=messages.filter(r=>r.key===key&&r.say?.trim())
      return options.length===1?options[0]:{error:'Missing or duplicate answer'}
    })
    done++
  }catch(e){record.error=e.message.slice(0,180);failed++}
  put(dir+writer+'-'+i+'.jsonl',[record])
  console.log(i,done,failed,record.error??'')
  await send(root+'/'+id+'/progress',{done,failed})
}
try{
  await write(pending.shift())
  if(!done)throw Error('Writer unavailable')
  await Promise.all([0,1].map(async()=>{while(pending.length)await write(pending.shift())}))
}finally{await send(root+'/'+id+'/finish',{state:failed||pending.length?'failed':'completed'})}
