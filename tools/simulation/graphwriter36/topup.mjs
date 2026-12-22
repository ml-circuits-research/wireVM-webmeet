// Extra attempts are limited by the previous admission ledger. Never replace a receipt.
import {assert,section,round,original,lookup,store,packet,load,digest} from './core.mjs'
import {rng,shuffled} from '../backward31/core.mjs'
assert(round>0)
const prior=section('writer',round-1)
const tail=section('writer')
const groups=load(prior+'groups.jsonl')
const base=load(original+'inputs.jsonl')[0].body.system
const voices=[
  'A concise practical instruction to a coworker. Use short sentences. Include every label in exactly the supplied form.',
  'Talk through the destination first, then explain the other paths. Emphasize the direction of each arrow.',
  'A visitor explaining the routes to a friend. Use simple sentences and keep the story short.',
  'A brief note for a handout. Describe the main paths in a fresh order and spell out any return connections.',
  'Someone explaining a drawing on the phone. Give each label clearly and say exactly which way each link runs.'
]
const random=rng('topup-graphwriter36-'+round)
const system=base+' Use two to four short sentences for larger graphs and a single sentence for small graphs if natural. Keep every label exactly as given, with surrounding spaces. Use simple names rather than possessives. No arrows outside the requested list.'+
  (round>=4?' Only describe which items feed which other items. Omit all spatial words, including "in the middle", "central", "around" or "center". The board decides where everything goes.':'')
const packets=[],tasks=[]
for(const group of groups){
  assert(group.remaining===Math.min(10-group.attempts,5-group.accepted.length))
  const p=lookup.get(group.id)
  assert.equal(group.code,p.code)
  for(let j=0;j<group.remaining;j++){
    const i=group.attempts+j
    assert(i>=5&&i<10)
    const id=p.id+'-'+i
    tasks.push({id,p,voice:voices[(+p.id.slice(-3)+i)%voices.length]})
  }
}
const queue=shuffled(tasks,random)
while(queue.length){
  const batch=[],used=new Set()
  for(let k=0;k<queue.length&&batch.length<10;){
    const name=queue[k].p.id
    if(used.has(name)){k++;continue}
    used.add(name)
    batch.push(queue.splice(k,1)[0])
  }
  const messages=batch.map(({p,voice})=>({situation:p.topic,nodes:shuffled(p.labels,random),arrows:shuffled(p.arrows,random),voice}))
  packets.push(packet(packets.length,system,batch.map(t=>t.id),messages))
}
assert(packets.length)
store(tail+'inputs.jsonl',packets)
store(tail+'protocol.json',[{round,prior,digest:digest(groups),planned:tasks.length,ids:tasks.map(t=>t.id)}])
console.log(round,packets.length,tasks.length)
