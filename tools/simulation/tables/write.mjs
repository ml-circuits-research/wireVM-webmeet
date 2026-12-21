// Offline fiction only. None of these fields or generated texts enters inference.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {openWriter} from './author-client.mjs'
import {digest,home,definitions} from '../../interview/sol.mjs'
import {describe} from '../character.mjs'
import {decode} from '../writer-json.mjs'

export const root=join(home,'../../common/simulation')
export const base=join(root,'tables/tables-v1')
const bytes=await readFile(join(root,'authors/tables-v1/roster.jsonl'))
export const roster=bytes.toString().trim().split('\n').map(JSON.parse)
assert.equal(digest(bytes),'46d56076307dee36feb6984dd84e0dc43ba8e9da25e3ecb4daaad657c5de5e6d')
const {bank}=policyConfig
assert.equal(bank.length,54)
assert.deepEqual(bank.map(q=>q.id),definitions.map(q=>q.id))
const system=`Write the visitor's side of 54 possible branches of a private, friendly chat. One fictional adult, one consistent voice and biography. Each answer is an independent alternative to that exact question. No answer can refer to another question. Keep the supplied facts straight. Invent additional everyday details to make this person specific and believable. Ground the answers in what this person did, chose, avoided, noticed, felt, or said. Allow small digressions, self-corrections, awkwardness, humour, and occasional terseness where the voice fits. They may express conflicting impulses while giving a clear example of the one they lean towards.

When the entry has a preference, bring it out naturally. Don't quote the instructions or the wording of the preference. For an entry without a preference, leave that issue genuinely open. Vary the reasons and don't turn this into 25 variants of "it depends". A neutral anecdote, a misunderstanding, asking for an example or an aside can all work. Avoid assigning the person an unintended direction. Don't disclose any of this setup. Never name dimensions or scores in the answer. Both poles are equally ordinary human choices.

When a story naturally also shows a different preference already supplied for this person, list those other ids in extra. Use [] when there is no such evidence. Do not list the asked id. Only list a secondary preference when it is supported independently by that answer. Don't force a connection.
Short means 1 to 12 words. Medium means 13 to 65, usually around 30. Long means 66 to 105, aim for 80. Use natural English. Return exactly one valid JSON object with 54 entries in input order. Schema {"answers":[{"id":"the question id","reply":"visitor's exact words","extra":["another id"]}]}. No commentary or markdown.`
const cap=14000
export function prompt(v){
  assert.equal(v.split,'train')
  const questions=bank.map(({id,question})=>({id,question,length:v.lengths[id],
    preference:v.reference[id]?describe(id,v.reference[id]):null}))
  return {system,text:JSON.stringify({setting:v.brief,questions})}
}
export function validate(raw,v){
  const {answers}=decode(raw)
  assert.equal(answers.length,bank.length)
  const indexed=new Map(answers.map(t=>[t.id,t]))
  return bank.map(({id,question})=>{
    const row=indexed.get(id)
    assert(row&&typeof row.reply==='string'&&row.reply.trim().length)
    assert(Array.isArray(row.extra)&&row.extra.every(k=>k!==id&&definitions.some(d=>d.id===k)))
    const words=row.reply.trim().split(/\s+/u).length
    return {id,question,reply:row.reply,extra:row.extra,words,
      length:words<=12?'short':words>65?'long':'medium',target:v.lengths[id]}
  })
}
export async function generate(folder,visitors,low=false){
  await mkdir(folder,{recursive:true})
  const options=low?{output_config:{effort:'low'}}:{}
  const meta={options,roster:digest(bytes),code:digest(await readFile(import.meta.filename)),
    api:digest(await readFile(new URL('./author-client.mjs',import.meta.url))),
    maxTokens:low?24000:cap,ids:visitors.map(v=>v.id),prompts:visitors.map(v=>prompt(v))}
  const save=(name,obj)=>writeFile(join(folder,name+'.json'),JSON.stringify(obj)+'\n',{flag:'wx'})
  await save('prompts',meta)
  const api=await openWriter(folder,visitors.length,meta.maxTokens,options)
  await save('writer',{id:api.id,model:api.model,upstream:api.upstream,total:visitors.length})
  console.log(api.id,api.model,visitors.length)
  let next=0,done=0,failed=0
  async function worker(){
    while(next<visitors.length){
      const i=next++,v=visitors[i],t=Date.now()
      const log={i,id:v.id}
      try{
        const raw=await api.complete(meta.prompts[i],v.id)
        log.hash=digest(raw)
        log.answers=validate(raw,v)
        done++
      }catch(e){failed++;log.error=e.message}
      log.ms=Date.now()-t
      await save(v.id,log)
      console.log(v.id,log.ms,log.error??'ok')
      await api.progress(done,failed)
      if(log.error?.startsWith('pworker 4'))throw Error(log.error)
    }
  }
  try{
    const result=await Promise.allSettled([worker(),worker()])
    for(const r of result)if(r.status==='rejected')throw r.reason
    assert.equal(done+failed,visitors.length)
    console.log('Visitors',done,'failures',failed)
  }finally{
    await api.finish(failed||done!==visitors.length?'failed':'completed')
  }
}
if(import.meta.main){
  const [batch,from,to,effort]=process.argv.slice(2)
  assert(!effort||effort==='low')
  for(const v of roster)assert.equal(JSON.parse(prompt(v).text).questions.length,54)
  if(!batch)console.log('Checked all writer prompts')
  else{
    assert(/^[a-z0-9-]+$/.test(batch)&&Number(from)>0&&Number(to)<=roster.length&&Number(to)>=Number(from))
    await generate(join(base,batch),roster.slice(Number(from)-1,Number(to)),effort==='low')
  }
}
