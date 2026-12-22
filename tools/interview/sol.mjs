// Training-only client for the free-response annotation task calibrated in nlu-demo.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {dataset} from '../../models/common/release.mjs'
export const digest=b=>createHash('sha256').update(b).digest('hex')
export const home=join(dataset,'datasets/profiling/interview-v6')
const calibration=JSON.parse(await readFile(join(home,'sol-calibration/job-9f192aa6e5fe.json')))
const axes=await readFile(join(dataset,'worlds/profiling/discovery/axes.json'),'utf8')
assert.equal(calibration.definitionHash,digest(axes))
const {instruction}=JSON.parse(await readFile(join(home,'calibration',calibration.promptSource+'.json')))
const {upstream,options}=calibration
assert.equal(upstream,'openai-sol')
assert.equal(options.model,'gpt-6.2-sol')
const groups=JSON.parse(axes)
export const definitions=groups.flatMap(g=>g.axes)
const base='http://127.0.0.1:18080'
const jobs='/v1/control/jobs'
async function send(path,body,tags={}){
  const headers={'content-type':'application/json','x-client-name':'webmeet-annotations',...tags}
  if(process.env.PWORKER_TOKEN)headers.authorization='Bearer '+process.env.PWORKER_TOKEN
  const res=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',
    cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(180000)})
  if(!res.ok)throw Error('pworker '+res.status)
  if(path.startsWith('/u/')){
    assert.equal(res.headers.get('x-pworker-upstream'),upstream)
    assert(!res.headers.has('x-pworker-fallback')&&res.headers.get('x-pworker-cache')!=='hit')
  }
  return res.json()
}
export {send as sendSol}
export function requestFor(say,example){
  const input=digest(say)
  const signs={}
  const system=instruction+groups.map(g=>g.name+' — '+g.summary+'\n'+g.axes.map(a=>{
    const highFirst=parseInt(digest('731/'+input+'/'+a.id)[0],16)%2===1
    signs[a.id]=highFirst?1:-1
    const pair=[a.low+' — '+a.lowExamples[example],a.name+' — '+a.highExamples[example]]
    if(highFirst)pair.reverse()
    return a.id+' | '+a.question+' A) '+pair[0]+' B) '+pair[1]
  }).join('\n')).join('\n')
  return {input,system,signs}
}
export async function openRater(folder,total){
  const purpose='sop:profile-adaptive'
  const {id}=await send(jobs,{kind:'external',purpose,name:'sol-profile-adaptive',total,priority:'normal',upstreams:[upstream]})
  assert.match(id,/^job-[A-Za-z0-9-]+$/)
  const tags={'x-pworker-job':id,'x-pworker-purpose':purpose,'x-pworker-cache':'off','x-pworker-priority':'normal','x-pworker-no-fallback':'1'}
  await writeFile(join(folder,id+'.json'),JSON.stringify({id,upstream,purpose,options,total,calibration:calibration.id,
    scriptHash:digest(await readFile(import.meta.filename))})+'\n',{flag:'wx'})
  let done=0,failed=0
  return {id,async rate(say,question=null){
    const example=parseInt(digest(say)[0],16)%2
    const {input,system,signs}=requestFor(say,example)
    const record={input,example,systemHash:digest(system),positiveFirst:Object.keys(signs).filter(k=>signs[k]===1)}
    // A paired calibration can add the genuine preceding question without
    // changing pole order, examples, definitions or visitor input.
    const messages=[{role:'system',content:system}]
    if(question!==null){
      assert(typeof question==='string'&&question.trim())
      messages.push({role:'assistant',content:question})
      record.question=digest(question)
    }
    messages.push({role:'user',content:say})
    try{
      const data=await send('/u/'+upstream+'/v1/chat/completions',{...options,
        messages},tags)
      record.model=data.model
      record.usage=data.usage
      record.raw=data.choices?.[0]?.message?.content
      assert.equal(data.model,options.model)
      assert.equal(data.choices[0].finish_reason,'stop')
      record.scores=JSON.parse(record.raw).observations.map(({dimension,choice,word,strong,stated})=>{
        assert(Object.hasOwn(signs,dimension)&&['A','B'].includes(choice))
        assert(typeof word==='string'&&typeof stated==='boolean'&&typeof strong==='boolean')
        return [dimension,3+signs[dimension]*(choice==='A'?1:-1)*(strong?2:1),word,stated]
      })
      done++
      return record
    }catch(e){failed++;record.error=e.message;throw e}
    finally{
      await writeFile(join(folder,id+'.jsonl'),JSON.stringify(record)+'\n',{flag:'a'})
      if((done+failed)%20===0)await send(jobs+'/'+id+'/progress',{done,failed})
    }
  },async finish(ok){
    await send(jobs+'/'+id+'/progress',{done,failed})
    await send(jobs+'/'+id+'/finish',{state:ok&&!failed?'completed':'failed'})
  }}
}
