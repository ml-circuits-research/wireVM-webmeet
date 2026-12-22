// Batch fiction uses a longer generation budget than the frozen single-turn writer.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {digest} from '../../interview/sol.mjs'
const model='claude-opus-5-5',upstream='anthropic-opus'
const root='/v1/control/jobs'
async function send(path,body,tags={}){
  const headers={'content-type':'application/json','x-client-name':'webmeet-training-tables','anthropic-version':'2023-06-01',...tags}
  if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
  const res=await fetch('http://127.0.0.1:18080'+path,{method:'POST',headers,body:JSON.stringify(body),
    redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(480000)})
  if(!res.ok)throw Error('pworker '+res.status)
  if(path.startsWith('/u/')){
    assert.equal(res.headers.get('x-pworker-upstream'),upstream)
    assert(!res.headers.has('x-pworker-fallback')&&res.headers.get('x-pworker-cache')!=='hit')
  }
  return res.json()
}
export const openWriter=(folder,total,cap,options={})=>openClient(folder,total,cap,options,'sop:interview-author')
export const openCheck=(folder,total,cap,options={})=>openClient(folder,total,cap,options,'sop:profile-annotation')
async function openClient(folder,total,cap,options,purpose){
  const author=purpose==='sop:interview-author'
  const {id}=await send(root,{kind:'external',purpose,name:author?'training-interview-branches':'training-branch-annotation',total,priority:'normal',upstreams:[upstream]})
  assert.match(id,/^job-[A-Za-z0-9-]+$/)
  const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off','x-pworker-priority':'normal','x-pworker-no-fallback':'1'}
  return {id,model,upstream,async complete({system,text},visitor){
    const body={model,system,messages:[{role:'user',content:text}],max_tokens:cap,stream:false,...options}
    const log={visitor,request:digest(JSON.stringify(body))}
    try{
      const data=await send('/u/'+upstream+'/v1/messages',body,tags)
      log.model=data.model
      log.stop=data.stop_reason
      log.usage=data.usage
      log.raw=data.content?.filter(x=>x.type==='text').map(x=>x.text).join('').trim()
      assert.equal(log.model,model)
      assert.equal(log.stop,'end_turn')
      assert(log.raw)
      return log.raw
    }catch(e){log.error=e.message;throw e}
    finally{await writeFile(join(folder,id+(author?'.author.jsonl':'.reader.jsonl')),JSON.stringify(log)+'\n',{flag:'a'})}
  },progress:(done,failed)=>send(root+'/'+id+'/progress',{done,failed}),
  finish:state=>send(root+'/'+id+'/finish',{state})}
}
