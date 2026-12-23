// Archived training syntax only. No reader, model, writer, held-out row or
// browser. A blocked relation stops that request. We never repair its state.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {Readable} from 'node:stream'
import {isDeepStrictEqual} from 'node:util'
import {gunzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception,wire,ref,get,handle as key} from '../../../wireVMTools/common/wires.mjs'
import {openState,readState,handle} from '../../../wireVMTools/common/state.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {edit,start} from '../../../wireVMTools/diagram/scene.mjs'
import {add,describe,increment,registry,structural} from './plans.mjs'
import {assets,data,digest,hash,json,read} from './source.mjs'
import {operation,relation,relationInputs} from './relation.mjs'

const [lane,limit]=process.argv.slice(2)
assert(['whole','pieces'].includes(lane)&&(!limit||Number.isSafeInteger(+limit)&&+limit>0))
const sources=registry()
const {host,menu,checks}=await assets()
const menu0=json('runs/mass38/order74-A-opus/input4.json').menu
const parts=lane==='pieces'
const groups=new Map(),shards={},seen=new Set()
for await(const {p,entry} of sources.plans()){
  if(entry.fold!=='train'||entry.quarantine||!entry.verified[lane]||parts&&p.goals.length===1)continue
  groups.set(p.id,{groups:describe(p,parts),program:p.program,parent:p.family,writer:entry.writer,
    kind:p.context.kind,layout:p.context.layout,first:digest(p.scene),focus:p.focus})
}

function state(scene,focus){
  const r=readState(host,openState(host,{...start(scene),focus}))
  return {scene:r.scene,focus:r.focus}
}
function literal(mem,id){
  const w=mem.get(id)
  assert.equal(w?.type,'vm.value')
  return get(w,'text')
}
function standalone({scene,focus},item,mem){
  const a=item.args
  if(item.type==='tool.dialog-reply')return {scene,focus}
  if(item.type==='tool.draw-node')return state(...edit(host,scene,'node',{name:literal(mem,a.name)}))
  assert.equal(item.type,'tool.draw-set')
  const property=literal(mem,a.property)
  return state(...edit(host,scene,'set',{target:a.target,property,value:literal(mem,a.value)},property==='shape'))
}

// Pre-author plans hold the intended spelling. The archived teacher could
// bind a different existing query or property value from this exact reading.
// Recover only the admitted pointer, never recompute an equivalent wording.
const bindings=[]
function actualGroups(groups,row){
  const prescribed=groups.flatMap(u=>u.before)
  if(isDeepStrictEqual(prescribed,row.calls))return groups
  const packet=sources.collection.packets[row.packet]
  const path=data+packet.stream+'/part-'+row.packet
  assert.equal(packet.part,row.packet)
  assert.equal(hash(read(path+'.json')),packet.header)
  const bytes=read(path+'.jsonl.gz')
  assert.equal(hash(bytes),packet.compressed)
  const raw=gunzipSync(bytes)
  assert.equal(hash(raw),packet.raw)
  const line=raw.toString().split('\n')[row.packetIndex]
  assert.equal(hash(line),row.receipt)
  const source=JSON.parse(line)
  assert.equal(source.id,row.situation)
  assert.equal(source.program,row.program)
  const trace=parts?source.parts[row.turn]:source.whole
  assert(trace.verified&&source.verified[lane])
  assert.deepEqual(trace.calls,row.calls)
  assert.deepEqual(trace.result.calls,row.calls)
  assert.deepEqual(trace.targets,row.targets)
  assert.equal(trace.result.afterDigest,row.afterDigest)
  assert.equal(trace.expectedStart,row.expectedStart)
  const copy=structuredClone(groups)
  let i=0,q=0
  for(const u of copy){
    for(const planned of u.before){
      const actual=row.calls[i],receipt=trace.receipts[i]
      const evidence=planned.type==='tool.draw-find'?trace.queries[q++]:null
      assert.equal(actual.type,planned.type)
      assert.equal(receipt.type,actual.type)
      assert.equal(receipt.position,i+1)
      assert(!receipt.issue&&!receipt.resolution)
      if(!isDeepStrictEqual(actual,planned)){
        const slot=planned.type==='tool.draw-find'?'query':'value'
        const expected=planned.args[slot],chosen=actual.args[slot]
        assert(expected&&chosen&&expected!==chosen)
        const change={id:row.id,receipt:row.receipt,step:i,slot,expected,chosen}
        if(evidence){
          const last=u.after.at(-1),target=u.before.at(-1)
          assert.equal(last.type,operation)
          const roles=Object.keys(last.args).filter(k=>last.args[k]===expected)
          assert.equal(roles.length,1)
          const [role]=roles
          assert.equal(u.forms[role],'lookup')
          assert.equal(expected,'literal.'+key(evidence.expected.phrase))
          assert.equal(evidence.chosen,chosen)
          assert(['phrase','equivalent'].includes(evidence.via))
          assert.deepEqual(evidence.expected.objects,[target.args[role]])
          assert.deepEqual(receipt.matches,evidence.expected.objects)
          assert.equal(receipt.status,'found')
          last.args[role]=chosen
          Object.assign(change,{role,via:evidence.via,matched:receipt.matches})
        }else{
          assert.equal(planned.type,'tool.draw-set')
          assert(u.keep.includes(planned)&&u.after.includes(planned))
          assert.equal(receipt.status,'changed')
        }
        planned.args[slot]=chosen
        bindings.push(change)
      }
      i++
    }
  }
  assert.equal(q,trace.queries.length)
  assert.deepEqual(copy.flatMap(u=>u.before),row.calls)
  return copy
}

const summaries={},reasons={},proofs=[],rejected=[]
function inspect(row){
  const plan=groups.get(row.situation)
  assert(plan&&plan.program===row.program&&plan.parent===row.parent&&plan.writer===row.writer)
  assert.equal(row.kind,lane)
  assert.equal(row.split,'train')
  assert.equal(row.history.length,row.turn)
  assert(!seen.has(row.id))
  seen.add(row.id)
  const units=actualGroups(parts?[plan.groups[row.turn]]:plan.groups,row)
  assert.equal(row.afterDigest,units.at(-1).effect)
  assert.equal(row.focus,row.turn?plan.groups[row.turn-1].focus:plan.focus)
  assert.equal(digest(row.scene),row.turn?plan.groups[row.turn-1].effect:plan.first)
  assert.deepEqual(units.flatMap(u=>u.before),row.calls)
  const shape=structural(units)
  const stats={rows:1,controls:shape.controls,relations:shape.links,compactable:shape.compactRows,
    withNew:shape.rowsWithNew,withHistory:Number(row.turn>0),plannedSavings:shape.oldSteps-shape.newSteps,
    plannedNodes:shape.foldedNodes,plannedFinds:shape.oldLookups,checkedRelations:0,
    checkedNew:0,passed:0,passedWithNew:0,passedCompact:0,savedCalls:0,savedNodes:0,savedFinds:0}
  const reading=sentences(row.syntax,row.sourceOrder)
  const inputs=perception(host,reading,row.turn*2)
  const options=relationInputs(inputs,requestScope(reading))
  const added=options.added.length
  stats.aliases=added
  const limitBefore=row.targets.at(-1)[0]+1
  stats.originalPositions=limitBefore
  stats.projectedUpper=limitBefore+added
  stats.overflow=Number(limitBefore+added>host.positions)
  // Three earlier requests in a session, for example, may have generated
  // different responses. The recorded earlier states remain conditional.
  // The VM opens and reads the world before the first action, even for a
  // no-op acknowledgement. Serialization puts fields in the world's order.
  let snapshot=state(row.scene,row.focus)
  assert.deepEqual(snapshot,{scene:row.scene,focus:row.focus})
  const input=[...host.public,...inputs,...options.added]
  const base=new Map(input.map(w=>[w.id,w]))
  assert.equal(base.size,input.length)
  let index=0,blocked=null,changed=0
  const proof=[]
  for(const [j,u] of units.entries()){
    for(const action of u.keep){
      snapshot=standalone(snapshot,action,base)
      index++
    }
    if(u.forms){
      const label=u.after.at(-1)
      assert.equal(label.type,operation)
      const mem=new Map(base)
      for(const o of snapshot.scene.objects)mem.set(o.id,handle(o))
      const args=Object.entries(label.args)
      const unavailable=args.filter(([,key])=>!mem.has(key)).map(([k])=>k)
      if(unavailable.length){
        blocked={j,index,reason:'missing current reference',unavailable,forms:u.forms}
        break
      }
      const call=wire('t'+(index+1),operation,...args.map(([k,v])=>ref(k,v)))
      for(const [role,id] of args){
        const pos=menu.slots[menu.ops.indexOf(operation)].indexOf(role)
        assert(menu.domain[menu.ops.indexOf(operation)][pos][menu.classes.indexOf(mem.get(id).type)])
      }
      // Use the original full prefix for a conservative budget. No credit
      // for earlier compacted steps. Reserve preview, check and halt wires.
      const prefix=row.targets[index][0]+added
      const remainingWires=Math.min(host.workingWires-mem.size,host.workingWires-menu0.constants-prefix-5)
      const remainingPositions=host.positions-prefix
      let result
      try{
        result=relation({host,...snapshot,mem,options,remainingWires,remainingPositions},call)
      }catch(error){
        if(!error.resolution||error instanceof TypeError||error instanceof ReferenceError)throw error
        blocked={j,index,reason:error.message,resolution:error.resolution}
        break
      }
      const {receipt}=result
      const direct=u.before.at(-1)
      assert.equal(receipt.created.length,u.fresh.length)
      const newSnapshot=state(result.scene,result.focus)
      if(receipt.resolved.from!==direct.args.from||receipt.resolved.to!==direct.args.to||
          newSnapshot.focus!==u.focus||digest(newSnapshot.scene)!==u.effect){
        blocked={j,index,reason:'different committed scene or endpoint',expected:direct.args,
          actual:digest(newSnapshot.scene),wanted:u.effect,resolution:receipt}
        break
      }
      stats.checkedRelations++
      stats.checkedNew+=receipt.created.length
      proof.push([j,digest(receipt),digest(result.events)])
      snapshot=newSnapshot
      changed+=u.before.length-u.after.length
    }
    assert.equal(digest(snapshot.scene),u.effect)
    assert.equal(snapshot.focus,u.focus)
    index+=u.before.length-u.keep.length
  }
  if(blocked){
    increment(reasons,blocked.reason)
    rejected.push({id:row.id,...blocked})
  }else{
    assert.equal(index,row.calls.length)
    assert.equal(stats.checkedRelations,shape.links)
    assert.equal(stats.checkedNew,shape.foldedNodes)
    assert.equal(changed,stats.plannedSavings)
    assert.equal(digest(snapshot.scene),row.afterDigest)
    Object.assign(stats,{passed:1,passedCompact:stats.compactable,passedWithNew:stats.withNew,
      savedCalls:changed,savedNodes:stats.plannedNodes,savedFinds:stats.plannedFinds})
  }
  for(const key of new Set(['all',plan.kind,plan.layout,row.writer]))add(summaries[key]??={},stats)
  proofs.push([row.id,digest(proof),added,blocked?.j??null])
}

for(const [name,spec] of Object.entries(sources.collection.shards)){
  if(spec.lane!==lane)continue
  const blob=read('runs/'+name+'/scene.jsonl')
  assert.equal(hash(blob),spec.accepted)
  shards[name]=spec.accepted
  let n=0
  for await(const line of createInterface({input:Readable.from([blob])})){
    inspect(JSON.parse(line))
    n++
    if(limit&&seen.size>=+limit)break
  }
  if(limit&&seen.size>=+limit)break
  assert.equal(n,spec.rows)
}
const expected=sources.collection.counts.train[parts?'pieceRows':'whole']
assert.equal(seen.size,limit?Math.min(expected,+limit):expected)
assert.equal(summaries.all.passed+rejected.length,seen.size)
console.log(JSON.stringify({study:'relation107',lane,limit:limit?+limit:null,policyRun:false,readerRun:false,
  scope:'Conditional scene and focus check on archived input4 training projections. No policy score or replay admission.',
  provenance:sources.provenance,checks,shards,script:hash(read('tools/simulation/relation107/audit.mjs')),
  summaries,reasons,bindings,proofDigest:digest(proofs),rejected},null,2))
