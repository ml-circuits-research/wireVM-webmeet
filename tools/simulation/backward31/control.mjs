// Build named controls from real inspection histories. The writer sees only the boards.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {root,digest,render,supplement,nodes,decompose,target,program,replay,load,put,mk,rng,shuffled} from './core.mjs'
assert.equal(supplement,'control')
mk('.')
const memory=file=>readFileSync(root+'/subscription/memory/'+file,'utf8').trimEnd().split('\n').map(JSON.parse)
const start=performance.now()
const active=new Set(memory('accepted.jsonl').map(r=>r.parent))
const goals=[],inputs=[]
const {runtime}=await openModel('wireVSS',{weights:false})
try{
 for(const g of memory('goals.jsonl')){
   if(!active.has(g.parent))continue
   const sampled='control-'+g.parent
   const ns=nodes(g.scene)
   const options=ns.map((_,i)=>i).filter(n=>!g.branches.some(b=>b.referent===ns[n].label))
   const original=decompose(g.scene,g.branches[0].goal)
   assert.equal(original.length,1)
   const [[,key,value]]=original
   const candidates=options.filter(i=>ns[i][key]!==value)
   const n=candidates[rng(sampled)(candidates.length)]
   const edits=[[n,key,value]]
   const goal=target(g.scene,edits)
   const {calls}=program(g.scene,edits)
   assert.deepEqual(replay(runtime,g.scene,edits).session.scene,goal)
   const branches=g.branches.map(b=>({...b,goal,calls}))
   assert(branches.every(b=>b.referent!==ns[n].label))
   goals.push({...g,parent:sampled,previous:g.parent,branches,how:'name'})
 }
 assert.equal(goals.length,192)
 const system='Write one English user request for each before and after diagram. In each horizontal row the node format is name/colour/shape/size and arrows are ordered endpoint names. Describe exactly the visible change. Use the full name of the node being changed. Requests should sound as if a colleague switched attention to a different task, but do not describe earlier turns or mention any other node. Vary your voice and syntax. Preserve the given spelling of labels, colours and shapes. No markdown. Output only a JSON object {"messages":[{"key":0,"say":"...","earlier":[]},...]} with a matching numeric key for each case. Keep earlier empty.'
 const mix=shuffled(goals,rng('controls'))
 for(let i=0;i<mix.length;i+=8){
   const group=mix.slice(i,i+8)
   const content=JSON.stringify(group.map((g,key)=>({key,original:render(g.scene),desired:render(g.branches[0].goal)})))
   inputs.push({i:inputs.length,ids:group.map(g=>g.parent),body:{model:'opus',system,messages:[{role:'user',content}]}})
 }
 if(process.argv.includes('--check')){
   assert.deepEqual(load('goals.jsonl'),goals)
   assert.deepEqual(load('inputs.jsonl'),inputs)
 }else{
   put('goals.jsonl',goals)
   put('generation.json',[{parents:goals.length,steps:goals.length*2,ms:performance.now()-start,sha256:digest(goals)}])
   put('inputs.jsonl',inputs)
 }
 console.log(goals.length,inputs.length)
}finally{await runtime.lib.close()}
