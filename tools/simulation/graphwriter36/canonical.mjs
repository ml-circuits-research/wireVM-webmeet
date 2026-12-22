// Reconstruct all directed graph types from final boards only.
import {readFileSync} from 'node:fs'
import {assert,load,original,store,plans} from './core.mjs'
function* permutations(remaining,p=[]){
  if(!remaining.length){yield p;return}
  for(const i of remaining)yield* permutations(remaining.filter(x=>x!==i),p.concat(i))
}
function canonical(scene){
  const nodes=scene.objects.filter(o=>o.kind==='node')
  const index=new Map(nodes.map((o,i)=>[o.id,i]))
  const pairs=scene.objects.filter(o=>o.kind==='edge').map(e=>[index.get(e.start),index.get(e.end)])
  assert(pairs.every(([i,j])=>i!==j&&i!==undefined&&j!==undefined))
  assert.equal(new Set(pairs.map(e=>e.join('>'))).size,pairs.length)
  const codes=[]
  for(const p of permutations([...index.values()])){
    codes.push(pairs.map(([i,j])=>p[i]+'>'+p[j]).sort().join(' '))
  }
  return nodes.length+'/'+codes.sort()[0]
}
const classes=readFileSync(new URL('../../../tests/lineage/simulation/topology36/classes.jsonl',import.meta.url),
  'utf8').trimEnd().split('\n').map(JSON.parse).filter(t=>t.connected)
const accepted=load(original+'accepted.jsonl')
const grouped=new Map()
const syntax=new Set()
const requestLengths=[]
const responseCounts={},actions={}
for(const t of accepted){
  assert.equal(t.split,'train')
  const key=canonical(t.after)
  assert.equal(t.code,key)
  assert.equal(t.scene.objects.length,0)
  assert.equal(t.calls.length,t.after.objects.length)
  assert(t.calls.length<=9)
  const prior=grouped.get(key)??[]
  if(prior.length){
    assert.equal(t.parent,prior[0].parent)
    assert.deepEqual(t.scene,prior[0].scene)
    assert.deepEqual(t.calls,prior[0].calls)
    assert.deepEqual(t.after,prior[0].after)
  }
  prior.push(t)
  grouped.set(key,prior)
  requestLengths.push(t.say.trim().split(/\s+/u).length)
  syntax.add(t.syntax)
  responseCounts[t.reply]=(responseCounts[t.reply]??0)+1
  actions[t.calls.length]=(actions[t.calls.length]??0)+1
}
const goals=new Set(classes.map(t=>t.code))
assert([...grouped.keys()].every(k=>goals.has(k)))
assert.deepEqual(new Set(plans.map(p=>p.code)),goals)
const cases=classes.map(t=>({code:t.code,nodes:t.nodes,arrows:t.arrows,kind:t.kind,
  rehearsal:t.replay,backward:t.backward,admitted:(grouped.get(t.code)??[]).map(x=>x.id)}))
const perSize=[]
for(const n of [1,2,3,4,5,null]){
  const rows=cases.filter(c=>n===null||n===c.nodes)
  perSize.push({nodes:n,possible:rows.length,rehearsal:rows.filter(t=>t.rehearsal).length,
    backward:rows.filter(t=>t.backward).length,new:rows.filter(t=>t.admitted.length).length,
    allFive:rows.filter(t=>t.admitted.length===5).length,turns:rows.flatMap(t=>t.admitted).length})
}
requestLengths.sort((a,b)=>a-b)
const middle=Math.floor(requestLengths.length/2)
const report={perSize,actions,distinctReadings:syntax.size,replyCounts:responseCounts,
  words:{min:requestLengths[0],median:(requestLengths[middle]+requestLengths[requestLengths.length-1-middle])/2,
    max:requestLengths.at(-1)}}
store(original+'classes.jsonl',cases)
store(original+'coverage.json',[report])
console.log(report)
