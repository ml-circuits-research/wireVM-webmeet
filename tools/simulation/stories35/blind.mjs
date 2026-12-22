// Create independent packets of anonymous requests with no later turns in a packet.
import assert from 'node:assert/strict'
import {load,mk,put,render,shuffled,rng} from '../backward31/core.mjs'
const root='subscription/stories/'
const index=Number(process.argv[2])
assert([1,2,3].includes(index))
const boards=load(root+'boards.jsonl')
const cut=[0,60,120,boards.length]
const folder='subscription/audit'+index+'/'
const byTurn=[]
for(let i=cut[index-1];i<cut[index];i++){
 const {records}=load(root+'replay/'+i+'.json')[0]
 for(const {id,say,turn} of records){
   const past=records.slice(0,turn).map(r=>[r.say,r.reply])
   const board=render(boards[i].turns[turn].scene)
   ;(byTurn[turn]??=[]).push({id,board,past,current:say})
 }
}
const system='For each independent case interpret ONLY the current diagram request. The row is the board as it stands before that message, printed as name/colour/shape/size in left to right order. Arrows are [source,destination]. Past user and assistant exchanges provide context. Preserve exact label text, spacing and case. Return JSON {"messages":[{"key":0,"changes":[["add","","Intake"],["add","","Second Step"],["arrow","Intake","Second Step"]]}]}. A change is [field,target,value]. field must be add, arrow, rename, colour, shape or size. For add use empty target and value equal to the new name. Create nodes in order of introduction. A new box defaults to grey rounded medium. For arrow use the source label as target, destination label as value. For rename, target the existing name and give the new name as value. For colour or shape use the lowercase word. Increase size to large, decrease to small. Make each reference by exact node label. Do not repeat earlier actions. If genuinely ambiguous return empty changes. Preserve all requested effects and only those effects.'
const packets=[]
const mix=rng('stories35-'+index)
for(const group of byTurn){
 const rows=shuffled(group,mix)
 for(let j=0;j<rows.length;j+=8){
   const batch=rows.slice(j,j+8)
   const ids=batch.map(t=>t.id)
   const messages=batch.map(({board,past,current},key)=>({key,board,past,current}))
   packets.push({i:packets.length,ids,body:{system,messages:[{role:'user',content:JSON.stringify(messages)}]}})
 }
}
mk(folder)
put(folder+'inputs.jsonl',packets)
console.log(index,packets.length,packets.flatMap(q=>q.ids).length)
