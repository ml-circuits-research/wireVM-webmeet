// Offline worlds only. All inputs to this module are structured scene fields,
// planned roles or previously verified editor receipts. No request text is read.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {initial,edit,nodes,lookup} from '../../../wireVMTools/diagram/scene.mjs'

export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const digest=value=>sha(JSON.stringify(value))
export const ordinal=(scene,id)=>{
  const items=nodes(scene),o=items.find(a=>a.id===id)
  if(!o)return null
  assert.equal(items.filter(q=>q.x===o.x).length,1,'tied coordinates')
  return {left:items.filter(q=>q.x<o.x).length+1,right:items.filter(q=>q.x>o.x).length+1}
}

// The seed is independent of the action, wording, target, writer and outcome.
// A single cycle has no fixed point when there are two or more elements.
function cycle(values,seed){
  const result=values.slice()
  for(let i=result.length-1;i>0;i--){
    const j=parseInt(digest([seed,i]).slice(0,12),16)%i
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}

export function rekey(scene,seed,move){
  const items=nodes(scene),edges=scene.objects.filter(o=>o.kind==='edge')
  assert(items.length>1,'no alternative creation order')
  assert.equal(scene.serial,scene.objects.length)
  assert.equal(scene.revision,0)
  assert.equal(scene.objects.length,items.length+edges.length)
  assert(scene.layout.manual&&scene.layout.axis==='row')
  assert.deepEqual(scene.objects.map(o=>o.id),scene.objects.map((_,i)=>'obj'+(i+1)))
  assert.deepEqual(scene.objects,[...items,...edges])
  assert.deepEqual(scene.bars,[])
  assert(items.every(o=>o.y===items[0].y)&&new Set(items.map(o=>o.x)).size===items.length)
  const order=[...cycle(items,[seed,'creation']),...cycle(edges,[seed,'edge-order'])]
  const ids=Object.fromEntries(order.map((o,i)=>[o.id,scene.objects[i].id]))
  const slots=move?cycle(items,[seed,'placement']):items
  const x=Object.fromEntries(items.map((o,i)=>[o.id,slots[i].x]))
  const result={ids,x,move}
  const next=image(scene,result)
  result.creation=nodes(next).map(o=>o.id)
  result.layout=next.layout.order
  result.nodes=items.map(item=>({before:item.id,after:ids[item.id],
    ordinal:ordinal(scene,item.id),actual:ordinal(next,ids[item.id])}))
  for(const t of result.nodes){
    assert.notEqual(t.before,t.after)
    assert.equal(t.ordinal.left!==t.actual.left,move)
  }
  return result
}

export function mapped(change,id){
  return change?.ids[id]??id
}

export function image(scene,change){
  if(!change)return scene
  const map=id=>mapped(change,id)
  const objects=scene.objects.map(o=>{
    const item={...o,id:map(o.id),members:o.members.map(map),start:map(o.start),end:map(o.end)}
    if(Object.hasOwn(change.x,o.id))item.x=change.x[o.id]
    return item
  })
  // A newly created object keeps the next live serial, never a placeholder.
  const byId=new Map(objects.map(o=>[o.id,o]))
  assert.equal(byId.size,objects.length)
  const ordered=scene.objects.map(o=>byId.get(o.id))
  assert(ordered.every(Boolean))
  return {...scene,objects:ordered,layout:{...scene.layout,order:scene.layout.order.map(map)}}
}

// Construct the alternate board as real creations, layout and movements using
// the editor itself. The neutral revision starts at the imported seed boundary.
export function construct(host,scene,change){
  const expected=image(scene,change)
  const items=nodes(expected)
  let made=initial(items.map(o=>[o.label,o.colour]))
  const apply=(op,args)=>{[made]=edit(host,made,op,args)}
  for(const t of items){
    for(const property of ['size','shape']){
      if(t[property]!==lookup(made,t.id)[property])apply('set',{target:t.id,property,value:t[property]})
    }
  }
  apply('layout',{axis:expected.layout.axis,members:expected.layout.order})
  for(const t of items){
    const actual=lookup(made,t.id)
    if(t.x!==actual.x||t.y!==actual.y)apply('at',{target:t.id,x:String(t.x),y:String(t.y)})
  }
  for(const e of expected.objects.filter(o=>o.kind==='edge')){
    apply('arrow',{from:e.start,to:e.end})
    assert.equal(made.objects.at(-1).id,e.id)
  }
  change.constructionRevisions=made.revision
  made={...made,revision:scene.revision}
  assert.deepEqual(made,expected,'cannot construct mapped board')
  change.original=digest(scene)
  change.rebuilt=digest(made)
  return made
}

export function translate(calls,change){
  if(!change)return calls
  const links=new Set(['from','to','target'])
  return calls.map(call=>{
    const args={...call.args}
    for(const [k,v] of Object.entries(args)){
      if(!Object.hasOwn(change.ids,v))continue
      assert(links.has(k),'unrecognized object pointer')
      args[k]=change.ids[v]
    }
    return {...call,args}
  })
}

// Only a complete collection of positive, non-spatial witnesses can authorize
// a new physical arrangement. Missing or weak evidence keeps every coordinate.
export function placement(work,originals){
  const references=new Set(['label','colour','shape','size','focus','kind'])
  const subjectModes=new Set(['name','colour','shape','size','pronoun','selection'])
  let observed=0
  for(const [index,item] of work.cases.entries()){
    const refs=item.plan.goal?.references??[]
    if(refs.some(r=>!subjectModes.has(r.mode)))return 'position-in-plan'
    if(item.plan.goal?.action==='node')return 'creation'
    if(item.rows.length>1)return 'prior-inspection'
    for(const event of originals[index].proof){
      if(event.ops.some(k=>k==='tool.draw-inspect'))return 'prior-inspection'
      if(event.ops.some(k=>k==='tool.draw-node'))return 'creation'
      if(!event.edits)continue
      if(!event.lookups.length)return 'missing-lookup'
      for(const outcome of event.lookups){
        if(outcome.guessed||outcome.skipped||outcome.status!=='found'||outcome.objects.length!==1)
          return 'weak-lookup'
        if(!outcome.basis.length||!outcome.basis.every(b=>b.split(' ').every(f=>references.has(f))))
          return 'position-or-unknown-basis'
        if(!outcome.basis.some(b=>b.split(' ').some(f=>f!=='kind')))return 'weak-lookup'
        observed++
      }
    }
  }
  return observed?'verified-nonspatial':'no-edit-witness'
}
