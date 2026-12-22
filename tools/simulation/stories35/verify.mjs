// Confirm a narrative using only typed edits from a fresh Claude Code session.
// Previous prefixes must be reliable, even if a later edit succeeds.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {existsSync,readFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {load,file,put,render,digest,execute,call,nodes,edges,name,target} from '../backward31/core.mjs'
const root='subscription/stories/',partial=process.argv.includes('--partial')
const review=JSON.parse(readFileSync(new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/stories35/exclude.json',import.meta.url)))
const hidden=new Set(review)
const known=new Set()
for(const p of ['clutter/requests','references31/pairs']){
 const rows=readFileSync(new URL('../../../../nlu-demo/benchmarks/webmeet/cases/context/'+p+'.jsonl',import.meta.url),'utf8').trimEnd().split('\n').map(JSON.parse)
 for(const r of rows)for(const s of [r.say,r.last,r.detour,...(r.branches??[]).map(b=>b.request)])if(s)known.add(hashText(s))
}
function hashText(s){return digest(s.trim().replace(/\s+/gu,' ').toLowerCase())}
function visible(s){
 const attrs=({id,start,end,...o})=>o
 const row=nodes(s).map(attrs)
 const links=edges(s).map(e=>[name(s,e.start),name(s,e.end),attrs(e)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'))
 return {row,links,bars:s.bars}
}
function interpret(runtime,scene,changes){
 assert(Array.isArray(changes)&&changes.length)
 const calls=[],values=[]
 let state=scene
 for(const triple of changes){
   assert(Array.isArray(triple)&&triple.length===3&&triple.every(t=>typeof t==='string'))
   const [field,label,value]=triple
   assert(['add','arrow','rename','colour','shape','size'].includes(field))
   const find=l=>nodes(state).find(o=>o.label===l)
   const object=find(label)
   if(field==='add')assert.equal(label,'')
   else assert(object)
   const argument=field==='arrow'?find(value):value
   calls.push(call(object,field,argument))
   if(!['size','arrow'].includes(field))values.push(value)
   if(field==='add')state=target(state,[[-1,'add',value]])
   if(field==='rename')state=target(state,[[nodes(state).indexOf(object),'rename',value]])
 }
 const result=execute(runtime,scene,calls,values)
 assert(!result.session.pending)
 return result.session.scene
}
const batches=new Map()
for(const lane of [1,2,3]){
 const folder='subscription/audit'+lane+'/'
 if(partial&&!existsSync(file(folder+'inputs.jsonl')))continue
 for(const {i,body,ids} of load(folder+'inputs.jsonl')){
   const key=folder+'part-'+i+'.jsonl'
   if(partial&&!existsSync(file(key)))continue
   const r=load(key)[0]
   assert.equal(r.request,digest(body))
   assert.equal(r.provider,'claude-code')
   assert.deepEqual(r.ids,ids)
   const prompts=JSON.parse(body.messages[0].content)
   const parents=new Set()
   for(const [j,id] of ids.entries()){
     const parent=id.slice(0,id.lastIndexOf('-'))
     assert(!parents.has(parent)&&!batches.has(id))
     parents.add(parent)
     batches.set(id,{batch:key,prompt:prompts[j],item:r.output?.[j],error:r.error})
   }
 }
}
const books=load(root+'boards.jsonl')
const accepted=[],reports=[],summaries=[]
const {runtime}=await openModel('wireVSS',{weights:false})
try{
 for(const [i,story] of books.entries()){
   const key=root+'replay/'+i+'.json'
   if(partial&&!existsSync(file(key)))continue
   const {records,error}=load(key)[0]
   assert(records.length===story.turns.length||error)
   const overlap=records.some(t=>known.has(hashText(t.say))||hidden.has(hashText(t.say)))
   const history=[]
   let eligible=!overlap
   for(const r of records){
     const t=story.turns[r.turn]
     assert.equal(r.id,t.id)
     assert.equal(digest(t.scene),r.before)
     const values=nodes(t.goal).flatMap(o=>[o.label,o.colour,o.shape])
     const actual=execute(runtime,t.scene,t.calls,values).session.scene
     assert.deepEqual(actual,t.goal)
     assert.equal(digest(actual),r.after)
     if(!batches.has(r.id)&&partial)break
     const {batch,prompt,item,error:failure}=batches.get(r.id)
     assert.deepEqual(prompt,{key:prompt.key,board:render(t.scene),past:records.slice(0,r.turn).map(p=>[p.say,p.reply]),current:r.say})
     const audit={id:t.id,batch,overlap,previousPassed:eligible,exact:false,matched:false,calls:t.calls.length,accepted:false}
     reports.push(audit)
     if(failure||item?.error)audit.error=failure??item.error
     else try{
       const out=interpret(runtime,t.scene,item.changes)
       audit.exact=equal(t.goal,out)
       audit.matched=equal(visible(t.goal),visible(out))
       audit.outcome=digest(out)
     }catch(e){audit.error=String(e.message).slice(0,150)}
     eligible=eligible&&audit.matched
     if(!eligible)continue
     audit.accepted=true
     const current={scene:t.scene,focus:r.focus,say:r.say,syntax:r.syntax,calls:t.calls,after:t.goal,reply:r.reply,replySyntax:r.replySyntax}
     accepted.push({id:r.id,parent:story.id,split:'train',writer:'opus',size:nodes(t.scene).length,history:history.slice(),...current})
     history.push(current)
   }
   summaries.push({id:story.id,planned:story.turns.length,reachable:records.length,admitted:history.length,overlap,error})
 }
}finally{await runtime.lib.close()}
const lengths=a=>a.reduce((s,n)=>{s[n]=(s[n]||0)+1;return s},{})
const summary={planned:books.reduce((n,s)=>n+s.turns.length,0),reachable:summaries.reduce((n,s)=>n+s.reachable,0),
   confirmed:reports.filter(t=>t.matched).length,exact:reports.filter(t=>t.exact).length,accepted:accepted.length,
   complete:summaries.filter(t=>t.planned===t.admitted).length,acceptedLengths:lengths(summaries.map(t=>t.admitted)),
   operations:lengths(accepted.map(t=>t.calls.length)),exclusions:summaries.filter(t=>t.overlap).length}
console.log(summary)
if(!partial){
 assert.equal(batches.size,reports.length)
 assert.equal(summary.reachable,reports.length)
 for(const [f,rows] of [['verification.jsonl',reports],['prefixes.jsonl',summaries],['accepted.jsonl',accepted],['summary.json',[summary]]]){
   if(process.argv.includes('--check'))assert.deepEqual(load(root+f),JSON.parse(JSON.stringify(rows)))
   else put(root+f,rows)
 }
}
