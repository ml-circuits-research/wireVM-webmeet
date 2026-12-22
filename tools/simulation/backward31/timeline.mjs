import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {digest,render,root,supplement,load,put,mk,replay,decompose,rng,shuffled} from './core.mjs'
assert.equal(supplement,'timeline')
mk('.')
const given=file=>readFileSync(root+'/subscription/multiple/'+file,'utf8').trimEnd().split('\n').map(JSON.parse)
const goals=given('goals.jsonl')
const ready=new Map(given('accepted.jsonl').filter(t=>t.calls.length===2).map(t=>[t.parent,t]))
const start=performance.now()
const {runtime}=await openModel('wireVSS',{weights:false})
try{
 const scenes=[],packets=[]
 for(const g of goals){
   if(!ready.has(g.parent))continue
   const r=ready.get(g.parent)
   const [b]=g.branches
   const edits=decompose(g.scene,b.goal)
   assert.equal(edits.length,2)
   assert.deepEqual(b.calls,r.calls)
   const middle=replay(runtime,g.scene,edits.slice(1)).session.scene
   const end=replay(runtime,middle,edits.slice(0,1)).session.scene
   assert.deepEqual(end,b.goal)
   const previous=g.parent
   const parent='timeline-'+previous
   scenes.push({...g,parent,previous})
   packets.push({parent,original:render(g.scene),intermediate:render(middle),desired:render(end)})
 }
 assert.equal(scenes.length,670)
 const brief='You are writing realistic user messages to a diagram editing assistant. Each independent case is a short film with three frames, original then intermediate then desired. Each row lists name/colour/shape/size from left to right. An arrow is [source name,destination name]. Describe both changes in ONE natural English request in the order they happened in the film. State the change that produces the intermediate frame first. Mention the object names exactly, and use the displayed colours and shapes. Do not mention frames, order of objects on screen or unchanged content. Use the tone of a real person writing to a collaborator. Return exactly one JSON object {"messages":[{"key":0,"say":"...","earlier":[]},...]} with a separate matching key per case. The earlier array is always empty. '
 const styles=['You are editing during a design review. Vary the length.','You are sending a quick note to the next shift. Use short instructions with an occasional correction.','You are speaking aloud as a colleague edits. Vary sentence structure.']
 const mix=shuffled(packets,rng('timeline-731')),inputs=[]
 for(let i=0;i<mix.length;i+=8){
   const batch=mix.slice(i,i+8)
   const text=JSON.stringify(batch.map(({parent,...rest},key)=>({key,...rest})))
   inputs.push({i:inputs.length,ids:batch.map(b=>b.parent),body:{model:'opus',system:brief+styles[inputs.length%3],messages:[{role:'user',content:text}]}})
 }
 if(process.argv.includes('--check')){
   assert.deepEqual(load('goals.jsonl'),scenes)
   assert.deepEqual(load('inputs.jsonl'),inputs)
 }else{
   put('goals.jsonl',scenes)
   put('generation.json',[{parents:scenes.length,steps:scenes.length,ms:performance.now()-start,sha256:digest(scenes)}])
   put('inputs.jsonl',inputs)
 }
 console.log(scenes.length,inputs.length)
}finally{await runtime.lib.close()}
