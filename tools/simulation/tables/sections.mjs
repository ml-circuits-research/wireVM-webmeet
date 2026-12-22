// Smaller writer requests for tables that exceed a transport or generation limit.
// All blocks see the same visitor sheet. Only complete 54-answer tables are admitted.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openWriter} from './author-client.mjs'
import {base,prompt,roster} from './write.mjs'
import {digest} from '../../interview/sol.mjs'
import {decode} from '../writer-json.mjs'
import {describe} from '../character.mjs'
export const cap=12000
export const options={output_config:{effort:'low'}}
export function prompts(v,design='original'){
  assert(['original','contrasts','whole'].includes(design))
  const {system,text}=prompt(v)
  const {setting,questions}=JSON.parse(text)
  const preferences=Object.fromEntries(questions.filter(q=>q.preference).map(q=>[q.id,q.preference]))
  return Array.from({length:3},(_,i)=>{
    const subset=questions.filter((_,n)=>n%3===i)
    if(design==='contrasts'||design==='whole'){
      const instruction=`The unassigned questions include two possible readings to keep open. Make both readings genuinely possible. A reader will use implicit evidence from actions. Telling a vivid story about doing one of the two is already taking a side. Instead tell what happened around the event and leave out which way you acted, describe someone else's reaction, ask back about the situation, or talk about a part unrelated to that choice. For past experience give no evidence of either experience or lack of it. Vary these choices. Avoid repetitive disclaimers. Make your voice and level of detail as personal as in the other answers. Avoid a stock phrase for any category. In assigned questions give clear first-person evidence for the preference. Keep all other supplied preferences consistent. If listing an extra, only name ids in preferences and support that preference with a specific detail from the same reply.`
      const items=subset.map(({id,question,length,preference})=>preference?
        {id,question,length,show:preference}:{id,question,length,leaveBothOpen:[describe(id,2),describe(id,4)]})
      if(design==='whole'){
        const profile=Object.entries(preferences).map(([axis,preference])=>axis+' — '+preference).join('\n')
        const notes='Write every answer as the one person described at the beginning. No answer may contradict the whole character, even in passing on a different subject. For a lower preference describe what the person actually chooses instead. For little or no experience, be clear about the part they have never done themselves. Avoid creating a positive example qualified by a last-minute caveat. Distinguish choosing, merely considering, watching, helping, doing and managing. If the preferences pull in different directions, choose a specific situation where they can coexist. Follow the 18 question ids exactly, once each. Leave extra empty unless the story supports another preference on the sheet.'
        return {visitor:v.id+'-'+i,system:system.replaceAll('54','18')+' '+notes+' '+instruction,
          text:setting+'\nWhole character\n'+profile+'\n'+JSON.stringify({questions:items})}
      }
      return {visitor:v.id+'-'+i,system:system.replaceAll('54','18')+' Only answer the 18 supplied questions. '+instruction,
        text:JSON.stringify({setting,preferences,questions:items})}
    }
    return {visitor:v.id+'-'+i,system:system.replaceAll('54','18')+' Only answer the 18 supplied questions. The wider preference list gives background for consistency and any secondary evidence.',
      text:JSON.stringify({setting,preferences,questions:subset})}
  })
}
export function unpack(raw,p){
  const {answers}=decode(raw)
  const ids=JSON.parse(p.text.split('\n').at(-1)).questions.map(q=>q.id).sort()
  assert.deepEqual(answers.map(a=>a.id).sort(),ids)
  for(const a of answers)assert(typeof a.reply==='string'&&a.reply.trim())
  return answers
}
const json=async path=>JSON.parse(await readFile(path))
export async function verifySection(folder){
  const meta=await json(join(folder,'parts.json'))
  const writer=await json(join(folder,'writer.json'))
  const logs=(await readFile(join(folder,writer.id+'.author.jsonl'),'utf8')).trim().split('\n').map(JSON.parse)
  assert.equal(logs.length,writer.total)
  assert.equal(writer.total,meta.prompts.length)
  const successful=new Map(),failed=[]
  for(const p of meta.prompts){
    const v=roster.find(v=>p.visitor.startsWith(v.id+'-'))
    assert.deepEqual(p,prompts(v,meta.design).find(q=>q.visitor===p.visitor))
    const log=logs.find(r=>r.visitor===p.visitor)
    const body={model:writer.model,system:p.system,messages:[{role:'user',content:p.text}],max_tokens:meta.maxTokens,stream:false,...meta.options}
    assert.equal(log.request,digest(JSON.stringify(body)))
    const report=await json(join(folder,p.visitor+'.json'))
    if(log.error){assert(report.error);failed.push(p.visitor);continue}
    assert(log.model===writer.model&&log.stop==='end_turn')
    if(report.error){
      assert.throws(()=>unpack(log.raw,p))
      failed.push(p.visitor)
    }else{
      assert.equal(digest(log.raw),report.hash)
      const answers=unpack(log.raw,p)
      assert(!successful.has(p.visitor))
      successful.set(p.visitor,answers)
    }
  }
  return {successful,failed}
}
async function generate(folder,requests,design){
  await mkdir(folder,{recursive:true})
  const save=(name,o)=>writeFile(join(folder,name+'.json'),JSON.stringify(o)+'\n',{flag:'wx'})
  const concurrency=Number(process.env.TABLE_WRITERS??3)
  assert([1,2,3].includes(concurrency))
  const meta={design,prompts:requests,maxTokens:cap,options,concurrency,sha256:digest(await readFile(import.meta.filename))}
  await save('parts',meta)
  const api=await openWriter(folder,requests.length,cap,options)
  await save('writer',{id:api.id,model:api.model,upstream:api.upstream,total:requests.length})
  console.log(api.id,requests.length)
  let next=0,done=0,failed=0
  async function worker(){
    while(next<requests.length){
      const p=requests[next++],t=Date.now(),report={visitor:p.visitor}
      try{
        const raw=await api.complete(p,p.visitor)
        report.hash=digest(raw)
        unpack(raw,p)
        done++
      }catch(e){report.error=e.message;failed++}
      report.ms=Date.now()-t
      await save(p.visitor,report)
      console.log(p.visitor,report.ms,report.error?.slice(0,80)??'ok')
      await api.progress(done,failed)
      if(report.error?.startsWith('pworker 4'))throw Error(report.error)
    }
  }
  try{
    const result=await Promise.allSettled(Array.from({length:concurrency},worker))
    for(const r of result)if(r.status==='rejected')throw r.reason
    assert.equal(done+failed,requests.length)
  }finally{
    await api.finish(failed||done!==requests.length?'failed':'completed')
  }
}
if(import.meta.main){
  const [batch,...ids]=process.argv.slice(2)
  assert(/^[a-z0-9-]+$/.test(batch))
  if(ids.length){
    const design=process.env.TABLE_DESIGN??'original'
    const requests=roster.flatMap(v=>prompts(v,design).filter(p=>ids.includes(v.id)||ids.includes(p.visitor)))
    assert(requests.length&&ids.every(id=>requests.some(p=>p.visitor===id||p.visitor.startsWith(id+'-'))))
    await generate(join(base,batch),requests,design)
  }
  const {successful,failed}=await verifySection(join(base,batch))
  console.log('Usable sections',successful.size,'Missing sections',failed)
}
