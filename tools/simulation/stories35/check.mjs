import assert from 'node:assert/strict'
import {execute,call,nodes,edges,name,target} from '../backward31/core.mjs'
export function visible(s){
 const attrs=({id,start,end,...o})=>o
 const row=nodes(s).map(attrs)
 const links=edges(s).map(e=>[name(s,e.start),name(s,e.end),attrs(e)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'))
 return {row,links,bars:s.bars}
}
export function interpret(runtime,scene,changes){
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
