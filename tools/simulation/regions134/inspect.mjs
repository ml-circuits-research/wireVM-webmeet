// No policy or linguistic reader. The saved SOP groups and public value
// domain are read as evidence after the official scores have been produced.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {classify} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/tolerance93/classify.mjs'
import {projector} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/offered.mjs'
import {editor,reference} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/reference.mjs'
import {hashObject} from './files.mjs'
import {labels} from './names.mjs'

const observedFlags=['semantic','strict','completeSemantic','completeStrict','unasked','originalChanged',
  'lost','lossAfterRefusal','unchanged','question','blocked','partial','clean','allArrows','failedLookup']
export const options={flags:[...observedFlags,'toleranceUnasked','reversal','missingEnd','ignored','slip'],
  key:'completeSemantic',harms:['unasked','toleranceUnasked','lost'],extra:['N'],
  otherBounds:['semantic','strict','completeStrict']}

function observe(q,p,target,r,x){
  if(!x.observed)return {observed:false,status:x.status}
  const {node,arrow,style}=x.detail
  assert.deepEqual([node.length,arrow.length,style.length],[p.nodes.length,p.arrows.length,p.styles.length])
  const outcome=classify({id:p.id,before:q.scene,expected:target,scene:r.scene,exact:x.exactBoard,
    effects:[...p.nodes,...p.arrows,...p.styles],hits:[...node,...arrow,...style],success:x.completeStrict})
  const seen={observed:true,status:x.status,parts:x.parts,node,arrow,style,
    program:hashObject(r.steps.map(t=>t.calls)),result:hashObject([r.scene,r.focus]),
    toleranceUnasked:outcome.outcome==='unasked',ignored:outcome.outcome==='ignored',
    slip:outcome.outcome==='slip',reversal:!!x.reverse,missingEnd:!!x.missingEndpoint}
  for(const flag of observedFlags){
    assert.equal(typeof x[flag],'boolean',flag)
    seen[flag]=x[flag]
  }
  return seen
}

const present=(v,a)=>v.names.has(a)
function exposure(p,v){
  const position=a=>v.parts.flatMap((part,i)=>present(part,a)?[i]:[])
  const labels=[...new Set([...p.nodes,...p.arrows.flat()])]
  const names=labels.map(name=>({intact:present(v.whole,name),positions:position(name)}))
  const edges=p.arrows.map(([from,to])=>{
    const [a,b]=[from,to].map(name=>names[labels.indexOf(name)])
    if(!a.intact||!b.intact)return 'missingIntact'
    if(!a.positions.length||!b.positions.length)return 'lost'
    if(a.positions.some(i=>b.positions.includes(i)))return 'together'
    return a.positions[0]<b.positions[0]?'sourceFirst':'targetFirst'
  })
  const separated=edges.some(e=>e==='sourceFirst'||e==='targetFirst')
  return {names,edges,separated,lost:names.some(n=>n.intact&&!n.positions.length)}
}

export async function inspector(policy){
  const host=await editor()
  // Same vm.value domain for all four signatures, checked in archive.mjs.
  // Use the original projection reader for the recorded regions only.
  const catalog=await projector(policy)
  const inspect=({index,offset,q,p,runs})=>{
    const target=reference(host,q,p)
    const {id,program,family,kind,graph,edits,parts}=p
    const entry={id,index,offset,program,family,kind,graph,edits,parts,teacher:p.teacher.whole}
    const domains={}
    for(const [k,{actual:r,grade:x}] of Object.entries(runs)){
      const snap=entry[k]=observe(q,p,target,r,x)
      if(!snap.observed)continue
      // The intact path never enters installCircuits, so it has no regions
      // logged. The runner uses exactly one input with the cached source order.
      if(k==='I')assert(r.regions.length===0&&r.steps.length===1)
      const regions=k==='I'?[[q.whole.sourceOrder]]:r.regions
      const partition=snap.partition=hashObject(regions)
      const v=domains[k]=catalog.read(q.whole,{steps:r.steps,regions})
      assert(!v.reason,id+' '+k+' '+v.reason)
      assert.equal(v.signature,partition)
      if(k==='B'||k==='C')snap.exposure=exposure(p,v)
      else if(k==='N')assert.equal(partition,entry.B.partition)
    }
    if(domains.B&&domains.N){
      entry.labels=labels(q,p,runs,domains)
    }
    return entry
  }
  return {inspect,lock:catalog.lock}
}
