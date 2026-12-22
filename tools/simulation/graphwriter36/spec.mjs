// Offline training fixtures only. Neither labels nor class identifiers enter inference.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {digest,mk,put,load,rng,shuffled} from '../backward31/core.mjs'
const folder='subscription/graphwriter36/'
const topology=readFileSync(new URL('../../../tests/lineage/simulation/topology36/classes.jsonl',import.meta.url))
const topics=readFileSync(new URL('./topics.tsv',import.meta.url))
const classes=topology.toString().trimEnd().split('\n').map(JSON.parse).filter(t=>t.connected)
const stories=topics.toString().trimEnd().split('\n').map(s=>s.split('\t'))
assert.equal(stories.length,classes.length)
assert.equal(new Set(classes.map(r=>r.code)).size,110)
const voices=[
  'Brief and practical. Ask for the diagram naturally, with clear directions and no preamble if that fits.',
  'Tell the little story behind the diagram, then work the exact flow into it. Use the vocabulary of someone doing the job.',
  'Explain it starting at a destination or result. Describe which things feed into it, in ordinary speech.',
  'Casual spoken request, perhaps a thought added at the end. Vary the order of introduction. Give enough context to understand the diagram.',
  'Write a colleague a short note about what the drawing needs to show. Group related routes in a different order, emphasizing direction.'
]
const random=rng('graphwriter36-v1')
const specs=classes.map((source,i)=>{
  const [number,words,topic]=stories[i]
  assert.equal(+number,i)
  const labels=words.split(' ')
  assert.equal(labels.length,source.nodes)
  assert.equal(new Set(labels).size,labels.length)
  const indices=source.code.split('/')[1].split(' ').filter(Boolean).map(x=>x.split('>').map(Number))
  assert.equal(indices.length,source.arrows)
  const arrows=indices.map(([a,b])=>[labels[a],labels[b]])
  assert(arrows.every(([a,b])=>a&&b&&a!==b))
  assert.equal(new Set(arrows.map(JSON.stringify)).size,arrows.length)
  const id='graph36-'+String(i).padStart(3,'0')
  return {id,split:'train',code:source.code,kind:source.kind,topic,labels,arrows,
    ids:voices.map((_,k)=>id+'-'+k)}
})
const system='Author independent English opening messages from people asking a diagram assistant for help on a completely empty board. Each item gives a situation, all exact node labels, a list of directed arrows as [source,destination], and a suggested voice. Return JSON {"messages":[{"key":0,"say":"one request"}]} covering every key. Generate a single natural self-contained request for each. A person must be able to reconstruct the exact directed graph from the words alone. Include every specified node name literally in the same case and spelling as the given label. Refer to each node unambiguously. If a connection runs both ways say so clearly or state both directions. If there are no arrows request a single named item. Use ordinary prose, no arrow symbols or lists of edges, no Markdown, no numbered steps. Ask for a drawing, never a text answer. Do not mention codes, IDs or this exercise. Do not add other nodes, styling, placements or details. Vary how you start and end, the order of ideas and sentence lengths. Avoid canned patterns, filler, or stock jokes. Do not reuse wording across cases.'
const requests=[]
const ids=new Set()
for(let pass=0;pass<voices.length;pass++){
  const deck=shuffled(specs,random)
  for(let offset=0;offset<deck.length;offset+=10){
    const batch=deck.slice(offset,offset+10)
    const labels=batch.map(s=>s.ids[pass])
    const tasks=batch.map((s,key)=>{
      const n=+s.id.slice(-3)
      const voice=voices[(n+pass)%voices.length]
      return {key,situation:s.topic,nodes:shuffled(s.labels,random),arrows:shuffled(s.arrows,random),voice}
    })
    const body={system,messages:[{role:'user',content:JSON.stringify(tasks)}]}
    requests.push({i:requests.length,ids:labels,body})
    for(const label of labels){assert(!ids.has(label));ids.add(label)}
  }
}
assert.equal(ids.size,550)
const contract={split:'train',source:'wireVM-webmeet/tests/lineage/simulation/topology36/classes.jsonl',
  topology:digest(topology),topics:digest(topics),plans:specs.length,variants:voices.length,total:ids.size,
  campaign:'graphwriter36',reader:'graphreader36',seed:'graphwriter36-v1',
  writer:'claude-code',readerRule:'A separate session must recover exactly the labeled directed graph from the request alone.',
  eligibility:'First attempt must pass the structural blind read, exact state, all argument positions, nonempty committed reply and both readings.',
  policyDecisions:0}
mk(folder)
for(const [f,rows] of [['protocol.json',[contract]],['plans.jsonl',specs],['inputs.jsonl',requests]]){
  if(process.argv.includes('--check'))assert.deepEqual(load(folder+f),rows)
  else put(folder+f,rows)
}
console.log(specs.length,ids.size,requests.length,digest(requests))
