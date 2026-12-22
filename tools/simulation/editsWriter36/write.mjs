// The author sees visible training pictures and a writing brief, never calls.
import assert from 'node:assert/strict'
import {digest,load,rng,shuffled} from '../backward31/core.mjs'
import {first,byPlan,plans,planHash,save,styles,snapshot,folder,packet} from './common.mjs'
const round=Number(process.argv[2])
assert([36,37].includes(round))
const root=folder('writer',round)
const system=`Write realistic English chat messages asking a whiteboard assistant to change the BEFORE drawing into the AFTER drawing. Each example is independent. The row gives two nodes left to right in [label, colour, shape, size] order. A directed arrow [1,2] goes from the left node to the right. Two opposite arrows mean one in each direction. A rename keeps the same position. Size order is tiny, small, medium, large, larger, huge. If a size changes by two steps, make the two steps clear. Ask for ALL and ONLY the visible changes, with no implementation jargon, serial numbers, machine notation or explanations of the pictures. Preserve exact spelling and case of any node names and new labels you use. State requested colour and shape names explicitly. A change in the outline's shape is about the existing node.

Provide one standalone request per style in the supplied styles array, in that order. Make them genuinely different thoughts, word order and ways of referring, not five lightly reworded substitutes. For pairs vary which change you mention first when natural, and use pronouns where clear. Vary tone organically across examples. Imagine an actual colleague in a diagram session. Limit each to one or two sentences. Do not invent extra actions.
named-brief = terse, identifying current objects by their labels.
by-position = identify objects by left or right, without their old labels.
named-context = a person with a reason for a change, using current labels. Vary the situation and sentence structure.
relative-position = refer by row order or relation to the other item. Avoid naming the target if its position suffices.
free = a different natural reading you might hear in a design meeting. Avoid canned introductions.
Return {"messages":[{"key":0,"requests":["..."]}]} with the requested number of strings per key. Write no commentary.`
const retryBrief=`
Write a fresh, very clear formulation. Keep each request natural. Quote a new multiword label as a single title. Use the exact lowercase colour or shape words shown. Avoid implying a required order when asking for independent changes. Use a single size step for an adjacent size and explicitly request two steps for a two-level change. A two-way pair of arrows needs both directions. Never add a change to an unchanged item.`
const missing=new Map()
if(round===37)for(const r of load(first+'verification.jsonl')){
  if(!r.accepted){
    if(!missing.has(r.parent))missing.set(r.parent,[])
    missing.get(r.parent).push(r.requestedStyle)
  }
}
const draw=rng('editsWriter36-'+round)
const groups=shuffled(plans.filter(p=>round===36||missing.has(p.id)),draw)
const packets=[],assignments=[]
for(let k=0;k<groups.length;k+=4){
  const batch=groups.slice(k,k+4)
  const examples=batch.map((p,key)=>{
    assert.equal(byPlan.get(p.id),p)
    const list=shuffled(round===36?styles:missing.get(p.id),draw)
    assignments.push({parent:p.id,split:'train',styles:list,writerPacket:packets.length,key})
    return {key,before:snapshot(p.scene),after:snapshot(p.goal),styles:list}
  })
  packets.push(packet(packets.length,batch.map(p=>p.id),round===36?system:system+retryBrief,examples))
}
assert(groups.length)
if(round===36)save(first+'plans.jsonl',plans)
save(root+'allocation.jsonl',assignments)
save(root+'inputs.jsonl',packets)
const lock={round,planHash,assignments:digest(assignments),packets:digest(packets),
  groups:groups.length,requests:assignments.reduce((n,r)=>n+r.styles.length,0),calls:packets.length}
save(root+'freeze.json',[lock])
console.log(lock)
