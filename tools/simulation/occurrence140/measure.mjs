// Offline inspection of an archived outcome. These functions have no policy,
// executor or grading side effects. Labels come from the typed assignment.
import assert from 'node:assert/strict'
import {literalSpans} from '../spans132/literals.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {retry} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/trace.mjs'

const key=JSON.stringify
const address=name=>'literal.'+handle(name)
const nodes=scene=>new Map(scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
const sum=xs=>xs.reduce((a,b)=>a+Number(b),0)

// Use the same SOP spelling and interval boundaries as the training audit.
// Every mention stays separate. The full request is one archived reading.
function occurrences(sentences,wanted){
  const rows=sentences.filter(s=>s.length).map(sourceOrder=>({sourceOrder}))
  return literalSpans(rows,wanted).spans
}

function order(map,[u,v]){
  const a=map.get(u),b=map.get(v)
  if(!a||!b)return 'absent'
  if(a.length!==1||b.length!==1)return 'repeat'
  if(a[0][1]<=b[0][0])return 'source'
  if(b[0][1]<=a[0][0])return 'destination'
  return 'overlap'
}

export function scopes(sourceOrder,regions,edges){
  const pairs=edges.map(e=>e.map(address))
  const wanted=new Set(pairs.flat())
  const whole=occurrences([sourceOrder],wanted)
  // The intact runner does not install a projection hook.
  const parts=regions.length?regions.map(r=>occurrences(r,wanted)):[whole]
  return pairs.map(e=>{
    const together=parts.map(part=>order(part,e)).filter(x=>x!=='absent')
    return {whole:order(whole,e),local:together.length>1?'multiple':together[0]??'separate'}
  })
}

function inventory(values){
  const result=new Map()
  for(const x of values)result.set(x,(result.get(x)??0)+1)
  return result
}

// Ignore order and direction. Every delivered endpoint supplies one incidence
// of that label. Exhaustive search is exact on this panel of 1–5 goal edges.
function matching(goals,stock,i=0){
  if(i===goals.length)return 0
  const [a,b]=goals[i]
  const left=matching(goals,stock,i+1)
  if(!stock.get(a)||!stock.get(b))return left
  const rest=new Map(stock)
  rest.set(a,stock.get(a)-1)
  rest.set(b,stock.get(b)-1)
  return Math.max(left,1+matching(goals,rest,i+1))
}

export function capacity(goals,actual){
  assert.equal(new Set(goals.map(key)).size,goals.length)
  assert(goals.every(([a,b])=>a!==b))
  const directed=new Set(actual.map(key))
  const hit=goals.map(e=>directed.has(key(e)))
  const unordered=edges=>inventory(edges.map(e=>key([...e].sort())))
  const delivered=unordered(actual)
  const pairs=sum([...unordered(goals)].map(([name,n])=>Math.min(n,delivered.get(name)??0)))
  const loose=matching(goals,inventory(actual.flat()))
  const correct=sum(hit),limit=Math.min(goals.length,actual.length)
  assert(correct<=pairs&&pairs<=loose&&loose<=limit)
  return {hit,counts:{needed:goals.length,delivered:actual.length,correct,
    flipGain:pairs-correct,repairPairGain:loose-pairs,replaceIdentityGain:limit-loose,
    additionalEdges:goals.length-limit}}
}

export function lookups(steps,initial,goals){
  const wanted=new Set(goals.map(key))
  const counts={arrowCalls:0,retries:0,afterTwo:0,orderKept:0,lookupCorrect:0,
    lookupReversed:0,reverseKept:0,lookupOther:0,repeatedEnd:0,newEnd:0}
  const events=[]
  for(const [part,step] of steps.entries()){
    const receipts=new Map()
    for(const x of step.receipts??[]){
      assert(!receipts.has(x.position))
      receipts.set(x.position,x)
    }
    const found=position=>{
      const r=receipts.get(position)
      if(step.calls[position-1]?.type==='tool.draw-find'&&r?.type==='tool.draw-find'&&
        r.status==='found'&&r.matches?.length===1)return r.matches[0]
    }
    for(const [i,cmd] of step.calls.entries()){
      if(cmd.type!=='tool.draw-arrow')continue
      counts.arrowCalls++
      const position=i+1
      if(retry(step,i,receipts.get(position),receipts.get(i)))counts.retries++
      const first=found(i-1),second=found(i)
      if(!first||!second)continue
      if(first===second){counts.repeatedEnd++;continue}
      if(!initial.has(first)||!initial.has(second)){counts.newEnd++;continue}
      const a=initial.get(first),b=initial.get(second)
      const kept=cmd.args.from===first&&cmd.args.to===second
      const correct=wanted.has(key([a,b]))
      const reversed=!correct&&wanted.has(key([b,a]))
      counts.afterTwo++
      counts.orderKept+=+kept
      counts.lookupCorrect+=+correct
      counts.lookupReversed+=+reversed
      counts.reverseKept+=+(kept&&reversed)
      counts.lookupOther+=+(!reversed&&!correct)
      events.push({part,position,lookup:correct?'goal':reversed?'reverse':'other',kept})
    }
  }
  return {counts,events}
}

export function observe(input,plan,record,grade){
  if(!grade.observed)return {status:grade.status}
  assert(record.invoked&&record.scene&&!record.failure)
  const old=new Set(input.scene.objects.map(o=>o.id))
  const now=nodes(record.scene)
  const received=record.scene.objects.filter(o=>o.kind==='edge'&&!old.has(o.id))
    .map(o=>[now.get(o.start),now.get(o.end)])
  assert(received.flat().every(x=>typeof x==='string'))
  const {hit,counts}=capacity(plan.arrows,received)
  assert.deepEqual(hit,grade.detail.arrow)
  assert.equal(counts.correct,grade.arrowHits)
  const available=new Set(now.values())
  const groups=scopes(input.whole.sourceOrder,record.regions,plan.arrows)
  const edges=plan.arrows.map(([a,b],i)=>({...groups[i],hit:hit[i],
    blocked:!available.has(a)||!available.has(b),
    reversed:!hit[i]&&received.some(([u,v])=>u===b&&v===a)}))
  assert.equal(sum(edges.map(e=>e.blocked)),grade.missingEndpoint)
  assert.equal(sum(edges.map(e=>e.reversed)),grade.reverse)
  const calls=lookups(record.steps,nodes(input.scene),plan.arrows)
  return {status:grade.status,edges,counts:{...counts,...calls.counts,blocked:grade.missingEndpoint,
    allArrows:+grade.allArrows,complete:+grade.completeSemantic,unasked:+grade.unasked},
    events:calls.events}
}
