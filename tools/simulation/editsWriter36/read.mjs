// Assign the independently worded statements to new isolated readers.
// All siblings of a given plan are separated before any interpretation.
import assert from 'node:assert/strict'
import {digest,load,rng,shuffled} from '../backward31/core.mjs'
import {first,byPlan,plans,planHash,save,snapshot,folder,packet,receipts} from './common.mjs'
const round=Number(process.argv[2])
assert([36,37].includes(round))
const root=folder('reader',round),writers=folder('writer',round)
const system=`You are a blind annotator. For each independent English message say exactly which changes the speaker requests on the given whiteboard. The row lists the two starting nodes from left to right, each as [label, colour, shape, size]. Identify a node by its starting position, integer 1 or 2, even after a rename. Directed arrows point from the first endpoint to the second. Never invent extra changes. If a requested change, its target, or a connection direction is unclear, mark clear=false. If the speaker explicitly requires a particular execution order, set ordered=true. Mere mention order or linking with "and" is not an order requirement. Preserve the user's mention order in your changes array.
Return JSON {"messages":[{"key":0,"clear":true,"ordered":false,"changes":[]}]} with one record per key. For clear messages list each requested change as an array in this grammar.
["colour",node,lowercaseColour,reference] for a node colour.
["shape",node,lowercaseShape,reference] for a node shape.
["rename",node,newLabel,reference] with exact spelling, spaces and case of the new label.
["size",node,integerSteps,reference] where positive grows and negative shrinks. One step unless the request gives more. The ordered levels are tiny, small, medium, large, larger, huge.
["arrow",sourceNode,destinationNode,sourceReference,destinationReference] per directed arrow. Two-way movement requires one in each direction.
In each reference field identify HOW the speaker referred to that object. Choose exactly "name" for its old or updated label, "position" for order or spatial relations, "property" for a visible distinguishing attribute like colour, "pronoun" for a pronoun or an implicit repeated subject, "mixed" for several simultaneous cues, or "other". A new label supplied for a rename does not count as referring to the old node by name. Use clear=false if an interpretation cannot be expressed exactly. Do not offer suggestions or infer unstated work from a motivation. No commentary.`
const draw=rng('editsReader36-'+round)
const board=snapshot(plans[0].scene)
const authored=receipts('writer',round)
const allocation=load(writers+'allocation.jsonl')
assert.equal(authored.size,allocation.length)
const variants=[],buckets=[]
for(const row of allocation){
  const p=byPlan.get(row.parent)
  const result=authored.get(row.parent)
  assert.equal(result.i,row.writerPacket)
  assert.equal(result.key,row.key)
  assert.deepEqual(result.prompt,{key:row.key,before:snapshot(p.scene),after:snapshot(p.goal),styles:row.styles})
  const list=result.value?.requests
  for(const [j,requestedStyle] of row.styles.entries()){
    const q={id:row.parent+'-r'+round+'-'+j,parent:row.parent,split:'train',round,requestedStyle,
      writerPacket:row.writerPacket,writerKey:row.key,variant:j,author:result.digest,writerModel:result.model}
    if(result.error)q.error=result.error
    else if(!Array.isArray(list)||list.length!==row.styles.length)q.error='Incorrect variant count'
    else if(typeof list[j]!=='string'||!list[j].trim())q.error='Empty user message'
    else{
      q.say=list[j].trim()
      ;(buckets[j]??=[]).push(q)
    }
    variants.push(q)
  }
}
assert.equal(new Set(variants.map(r=>r.id)).size,variants.length)
const packets=[]
for(const rows of buckets){
  if(!rows?.length)continue
  const group=shuffled(rows,draw)
  for(let i=0;i<group.length;i+=10){
    const batch=group.slice(i,i+10)
    assert.equal(new Set(batch.map(r=>r.parent)).size,batch.length)
    const examples=batch.map((q,key)=>({key,board,request:q.say}))
    packets.push(packet(packets.length,batch.map(q=>q.id),system,examples))
  }
}
assert(packets.length)
save(writers+'variants.jsonl',variants)
save(root+'inputs.jsonl',packets)
const lock={round,planHash,variants:digest(variants),packets:digest(packets),
  groups:allocation.length,requests:variants.length,submitted:packets.reduce((n,p)=>n+p.ids.length,0),calls:packets.length}
save(root+'freeze.json',[lock])
console.log(lock)
