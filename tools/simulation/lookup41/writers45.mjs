// Human language is supplied exclusively by the external writer. This script
// constructs boards, assigns typed slots, and shuffles the training tasks.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {digest,rng,shuffled,literal,mk,put} from '../backward31/core.mjs'
const dir=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const zip=name=>new URL(name+'.jsonl.gz',dir)
const read=name=>gunzipSync(readFileSync(zip(name))).toString().trimEnd().split('\n').map(JSON.parse)
const write=(name,rows)=>{
  const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
  if(existsSync(zip(name)))assert.equal(gunzipSync(readFileSync(zip(name))).toString(),body)
  else writeFileSync(zip(name),gzipSync(body),{flag:'wx'})
}
const [campaign,...sources]=process.argv.slice(2)
const control=campaign==='controlauthor45'
if(control){
  const input=read('controls'),arms=new Map(),pairs=[]
  const bank=shuffled([...new Set(input.flatMap(r=>r.scene.objects.map(o=>o.label)))],rng(campaign))
  function pair(r){
    const {id,parent,scene,focus,history,calls,hints,intent,scenario,keys,split}=r
    const node=scene.objects.find(o=>o.id===hints[0].objects[0])
    for(const action of ['inspect','remark']){
      const copy=action==='inspect'?r:inputByID.get(id.replace(/-inspect$/,'-remark'))
      const task={id:id.replace(/-inspect$/,'-'+action),parent,scene,focus,history,split,
        intent:{action},topic:node.id,keys:copy.keys,scenario:copy.scenario,
        calls:action==='inspect'?calls:copy.calls,hints:action==='inspect'?hints:[]}
      pairs.push(task)
    }
  }
  const inputByID=new Map(input.map(r=>[r.id,r]))
  for(const r of input)if(r.intent.action==='inspect'){
    pair(r)
    if(!arms.has(r.parent))arms.set(r.parent,[])
    arms.get(r.parent).push(r)
  }
  for(const [parent,group] of arms){
    const x=structuredClone(group[0])
    const used=new Set(group.flatMap(r=>r.scene.objects.map(o=>o.label.toLowerCase())))
    const names=group.map(r=>r.hints[0].phrase)
    const options=()=>{let v;do{v=bank.pop();assert(v)}while(used.has(v.toLowerCase()));used.add(v.toLowerCase());return v}
    for(const o of x.scene.objects)o.label=options()
    const s=x.hints[0],v=x.scene.objects.find(o=>o.id===s.objects[0]).label
    s.features.label=s.phrase=v
    x.calls[0].args.query=literal(v)
    const prior=inputByID.get(x.id.replace(/-inspect$/,'-remark'))
    x.id=parent+'-added-inspect'
    inputByID.set(parent+'-added-remark',prior)
    assert(!names.includes(v))
    pair(x)
  }
  assert.equal(pairs.length,arms.size*10)
  write('controls45',pairs)
}
const path='subscription/'+campaign+'/'
mk(path)
const systems={
  controls:'Write as a person talking while looking at a diagram. For remark, make a personal observation or recollection mentioning the exact name, with no question or instruction. For inspect, ask about one visible property of the named object (colour, shape, size, label, position) without asking for a change. Use the exact label, sometimes in quotes. Never mention IDs or artificial task numbers. Vary the length and how people speak, use personal details and realistic context. Avoid repeated openings.',
  drawing:'Write as a person editing a diagram. Each assignment gives independent actions in required order. Ask for all actions together, with each entire target description and new value spelled exactly as supplied. Use plain English, varied lengths and rhythms, natural reasons, short notes, colloquial expressions, questions and longer requests. For arrow give source then destination. Use occasional double quotes around names. Do not mention keys, IDs, matching, clarification or tools. Do not ask for other changes. Avoid repeated openings.'
}
const system=(control?systems.controls:systems.drawing)+' Write one different message per assignment. Return {"messages":[{"key":0,"say":"..."},...]} for each key exactly once.'
const provenance={},tasks=[]
for(const name of sources){
  const rows=read(name)
  provenance[name]=digest(gunzipSync(readFileSync(zip(name))).toString())
  for(const r of rows){
    assert.equal(r.split,'train')
    const data=control?{action:r.intent.action,...Object.fromEntries(Object.entries(r.scene.objects.find(o=>o.id===r.topic)).filter(([k])=>['label','shape','colour','size','x','y'].includes(k)))}:
      {actions:(r.intents??[r]).map(t=>({...t.intent,descriptions:t.hints.map(h=>h.phrase)}))}
    tasks.push({id:r.id,data})
  }
}
assert.equal(new Set(tasks.map(r=>r.id)).size,tasks.length)
const mix=shuffled(tasks,rng(campaign)),packets=[]
for(let i=0;i<mix.length;i+=100){
  const group=mix.slice(i,i+100)
  const content=JSON.stringify(group.map((r,key)=>({key,...r.data})))
  packets.push({i:packets.length,ids:group.map(r=>r.id),body:{system,messages:[{role:'user',content}]}})
}
put(path+'inputs.jsonl',packets)
put(path+'allocation.json',[{campaign,provenance,inputs:digest(packets),n:tasks.length}])
console.log(campaign,tasks.length,packets.length)
