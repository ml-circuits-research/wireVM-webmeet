// A reader sees only anonymous, independently shuffled requests.
import {assert,section,all,usable,round,store,packet,parent} from './core.mjs'
import {rng,shuffled} from '../backward31/core.mjs'
const random=rng('graphreader36-'+round)
const queue=shuffled(all('writer').filter(usable),random)
const system='Each anonymous request starts with an empty drawing. Read it independently. Return JSON {"messages":[{"key":0,"nodes":["Alpha","Beta"],"arrows":[["Alpha","Beta"]],"extra":false,"unclear":false}]}. For each key recover all distinct requested node labels with their original spelling and capitalization. Give every directed edge once as [source,destination]. Two-way connections require both directions. Include isolated nodes. Only represent diagram elements explicitly requested or clearly implied by the wording. Ignore background actors and scenery. If the speaker asks for an additional visual effect such as specific placement, styling, edge labels or nondefault shapes, mark extra true. A box or node is the default shape. If the node identities or arrow directions genuinely cannot be determined, mark unclear true. There are no preset graph sizes or expected counts.'
const packets=[]
while(queue.length){
  const batch=[],used=new Set()
  for(let k=0;k<queue.length&&batch.length<10;){
    const key=parent(queue[k].id)
    if(used.has(key)){k++;continue}
    used.add(key)
    batch.push(queue.splice(k,1)[0])
  }
  const ids=batch.map(r=>r.id)
  const contents=batch.map(({answer})=>({request:answer.say}))
  packets.push(packet(packets.length,system,ids,contents))
}
assert(packets.length>0)
store(section('reader')+'inputs.jsonl',packets)
console.log(round,packets.length,packets.flatMap(r=>r.ids).length)
