// Training visitor only. Independent SOL labels and the future sealed scorer are separate.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {digest,definitions} from './sol.mjs'
const origin='http://127.0.0.1:18080'
const root='/v1/control/jobs'
const model='claude-opus-5-5',upstream='anthropic-opus'
const purpose='sop:interview-author'
const guidance='This is an ordinary phone chat, not a writing exercise. Answer in about 10 to 50 words. Keep the short replies genuinely short. If the character is inexperienced, say what they have not tried yet. It is OK to sound hesitant or to use contractions. Avoid ornamental prose.'
async function send(path,body,tags={}){
  const headers={'content-type':'application/json','x-client-name':'webmeet-interviews','anthropic-version':'2023-06-01',...tags}
  if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
  const res=await fetch(origin+path,{method:'POST',body:JSON.stringify(body),headers,
    redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(180000)})
  const data=await res.json()
  if(!res.ok)throw Error('pworker '+res.status+' '+(data.error?.type??'failure')+' '+(data.error?.code??''))
  if(path.startsWith('/u/')){
    assert.equal(res.headers.get('x-pworker-upstream'),upstream)
    assert(!res.headers.has('x-pworker-fallback')&&res.headers.get('x-pworker-cache')!=='hit')
  }
  return data
}
export async function openWriter(folder,total,style=guidance){
  const {id}=await send(root,{kind:'external',purpose,name:'opus-interview-visitor',total,priority:'normal',upstreams:[upstream]})
  assert.match(id,/^job-[A-Za-z0-9-]+$/)
  const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off','x-pworker-priority':'normal','x-pworker-no-fallback':'1'}
  return {id,model,upstream,guidance:style,async complete({system,text},{intended,reference}){
    const background=intended.map(k=>{
      const a=definitions.find(x=>x.id===k)
      const [example]=reference[k]<3?a.lowExamples:a.highExamples
      return 'Illustration of the intended preference: '+example
    }).join('\n')
    const context=background?'\n'+background+'\nWrite a different example from this visitor’s life. Use your own words. Make the preference clear even to a reader who cannot see the question. Do not echo the illustrations.':''
    const maxTokens=1024
    const body={model,system:system+' '+style+context,messages:[{role:'user',content:text}],max_tokens:maxTokens,stream:false}
    const log={request:digest(JSON.stringify(body)),context,maxTokens}
    try{
      const data=await send('/u/'+upstream+'/v1/messages',body,tags)
      log.model=data.model
      log.stop=data.stop_reason
      log.usage=data.usage
      log.raw=data.content?.filter(x=>x.type==='text').map(x=>x.text).join('').trim()
      assert.equal(data.model,model)
      assert.equal(data.stop_reason,'end_turn')
      assert(log.raw)
      return log.raw
    }catch(e){log.error=e.message;throw e}
    finally{await writeFile(join(folder,id+'.author.jsonl'),JSON.stringify(log)+'\n',{flag:'a'})}
  },progress:(done,failed)=>send(root+'/'+id+'/progress',{done,failed}),
  finish:state=>send(root+'/'+id+'/finish',{state})}
}
