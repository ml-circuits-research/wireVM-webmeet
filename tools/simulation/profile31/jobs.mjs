// Explicit pworker registration, no hidden fallback, every returned completion is recorded.
import {assert,put,append,families,hash,join} from './common.mjs'
import {decode} from '../writer-json.mjs'
const api='/v1/control/jobs'
async function send(path,body,custom={}){
  const headers={'content-type':'application/json','x-client-name':'webmeet-fictitious-profile31',...custom}
  if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
  const started=Date.now()
  const response=await fetch('http://127.0.0.1:18080'+path,{
    method:'POST',body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',
    headers,signal:AbortSignal.timeout(420000)})
  if(!response.ok)throw Error('pworker '+response.status)
  if(path.startsWith(api))return response.json()
  assert.equal(response.headers.get('x-pworker-upstream'),path.split('/')[2])
  assert(!response.headers.has('x-pworker-fallback')&&response.headers.get('x-pworker-cache')!=='hit')
  const data=await response.json()
  const usage=data.usage??null
  return {elapsedMs:Date.now()-started,model:data.model,usage,
    stop:data.stop_reason??data.choices?.[0]?.finish_reason,
    raw:data.content?.filter(c=>c.type==='text').map(c=>c.text).join('')??data.choices?.[0]?.message?.content}
}
function payload(family,{system,input,max}){
  const model=families[family][1]
  const text={role:'user',content:JSON.stringify(input)}
  if(family==='opus')return {model,system,messages:[text],max_tokens:max,stream:false,output_config:{effort:'low'}}
  const options=family==='sol'?{reasoning_effort:'low',max_completion_tokens:max}:
    {temperature:.75,seed:Number(process.env.PROFILE31_SEED??731),...(process.env.PROFILE31_SEED?{response_format:{type:"json_object"}}:{}),max_tokens:max,chat_template_kwargs:{enable_thinking:false}}
  if(process.env.PROFILE31_STRICT==='votes'){
    assert(Array.isArray(input))
    const votes={type:'array',minItems:input.length,maxItems:input.length,items:{type:'string',enum:['A','B','?']}}
    options.response_format={type:'json_schema',json_schema:{name:'anonymous_votes',strict:true,schema:{
      type:'object',additionalProperties:false,properties:{votes},required:['votes']}}}
  }
  return {model,...options,stream:false,messages:[{role:'system',content:system},text]}
}
export async function batch({folder,family,role,items,decodeAnswer}){
  const [upstream,model]=families[family]
  const total=items.length
  assert(total>0)
  const purpose='sop:profile31-'+role
  const {id}=await send(api,{kind:'external',purpose,name:role+'-'+family+'-profile31',total,priority:'normal',upstreams:[upstream]})
  assert.match(id,/^job-[A-Za-z0-9-]+$/)
  console.log(id,role,family,total)
  const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off',
    'x-pworker-priority':'normal','x-pworker-no-fallback':'1',...(family==='opus'?{'anthropic-version':'2023-06-01'}:{})}
  const route='/u/'+upstream+(family==='opus'?'/v1/messages':'/v1/chat/completions')
  let done=0,failed=0
  const tasks=items.map(item=>({key:item.key,body:payload(family,item)}))
  await put(join(folder,id+'.json'),{id,purpose,role,family,route,model,total,tasks})
  const queue=[...tasks]
  async function next(){
    for(;;){
      const task=queue.shift()
      if(!task)break
      const r={id,key:task.key,request:hash(task.body)}
      try{
        Object.assign(r,await send(route,task.body,tags))
        assert.equal(r.model,model)
        assert.equal(r.stop,family==='opus'?'end_turn':'stop')
        decodeAnswer(decode(r.raw.trim()),task.key)
        r.accepted=true
        done++
      }catch(e){r.accepted=false;r.reason=e.message;failed++}
      await append(join(folder,id+'.jsonl'),r)
      console.log(id,task.key,done,failed,r.reason??'')
    }
  }
  try{
    await Promise.all([next(),next()])
    await send(api+'/'+id+'/progress',{done,failed})
  }finally{await send(api+'/'+id+'/finish',{state:failed||done<total?'failed':'completed'})}
}
