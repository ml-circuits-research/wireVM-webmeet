// Training plans only. The abstract graph and the board predate the wording.
import assert from 'node:assert/strict'
import {initial,add,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {edit,vocab} from '../contrasts74/world.mjs'
import {argumentKey} from '../clauses99/design.mjs'

const pick=(r,values)=>values[r(values.length)]
const graphs={
  pair:[[0,1]],
  chain3:[[0,1],[1,2]],
  chain4:[[0,1],[1,2],[2,3]],
  chain5:[[0,1],[1,2],[2,3],[3,4]],
  fork:[[0,1],[0,2]],
  fanIn:[[0,2],[1,2]],
  fork4:[[0,1],[0,2],[0,3]],
  fanIn4:[[0,3],[1,3],[2,3]],
  branch:[[0,1],[1,2],[1,3],[3,4]],
  merge:[[0,1],[2,1],[1,3],[3,4]],
  diamond:[[0,1],[0,2],[1,3],[2,3]],
  splitMerge:[[0,1],[0,2],[1,3],[2,3],[3,4]]
}
const paths=Object.keys(graphs).slice(1)
const ownership=['blank','newNetwork','missingStart','missingEnd']
const styles=['shape','colour','size','background']
const voices=['brief spoken request','note to a colleague','description of the desired result',
  'polite request','compact diagram notation','informal chat','direct instruction','change of plan']
const reasons=['a handover','the intended audience','a past mix-up','a deadline','a practical constraint',
  'a revised draft','a personal observation','a question raised by a colleague']

// Each packet has the same task proportions. The rotation keeps the first
// named role independent of both left/right and earlier/later object ID.
export function schedule(packet){
  const rows=[]
  const rotations=shuffled([0,1,2,3,4,5,6,7],rng(['paths100/roles',packet]))
  for(let i=0;i<100;i++){
    const kind=i<40?ownership[Math.floor(i/10)]:i<80?'existing':'remark'
    const shape=i%10
    const short=i<20?shape<2:i<40?shape<4:i<64||i>=80
    const graph=short?'pair':paths[(i+packet)%paths.length]
    const layout=i<40?(shape+packet)%2?'grouped':'interleaved':kind
    const style=i<40&&(shape+Math.floor(packet/2))%2?styles[(Math.floor(i/2)+Math.floor(packet/4))%4]:null
    const bits=rotations[i%8]
    rows.push({i,kind,layout,graph,style,backwards:(packet+Math.floor(i/2))%2===1,
      mentionTo:!!(bits&1),sourceLater:!!(bits&2),sourceRight:!!(bits&4),shown:kind==='remark'&&!!((i+packet)&2)})
  }
  return shuffled(rows,rng(['paths100/packet',packet]))
}

const prepared=(pairs,kind)=>{
  const all=[...new Set(pairs.flat())]
  if(kind==='blank'||kind==='newNetwork')return []
  const [from,to]=pairs[0]
  return all.filter(n=>!(kind==='missingStart'&&n===from||kind==='missingEnd'&&n===to))
}

function orderOf(indexes,first,last,reverse,r){
  const order=shuffled(indexes,r)
  const i=order.indexOf(first),j=order.indexOf(last)
  if(i>=0&&j>=0&&(i>j)!==reverse)[order[i],order[j]]=[order[j],order[i]]
  return order
}

function board(spec,pairs,labels,r){
  const size=new Set(pairs.flat()).size
  const present=prepared(pairs,spec.kind)
  const spare=labels.length-size
  const n=spec.kind==='blank'?0:spec.kind==='newNetwork'?1+r(spare):r(spare+1)
  const available=[...present,...Array.from({length:n},(_,i)=>i+size)]
  const [a,b]=pairs[0]
  const stored=orderOf(available,a,b,spec.sourceLater,r)
  const horizontal=orderOf(available,a,b,spec.sourceRight,r)
  const ink=shuffled(vocab.colour,r),shapes=shuffled(vocab.shape,r)
  const plain=r(3)===0
  let scene=initial(stored.map((j,i)=>[labels[j],plain?'grey':ink[i]]))
  const entries=nodes(scene)
  const ids=new Map(stored.map((x,i)=>[x,entries[i].id]))
  if(ids.size){
    scene.layout.manual=true
    for(const [i,o] of entries.entries()){
      o.x=horizontal.indexOf(stored[i])*860
      if(!plain)Object.assign(o,{shape:shapes[i],size:pick(r,vocab.size)})
    }
  }
  const occupied=pairs.flatMap(([x,y])=>[[x,y],[y,x]])
  const free=stored.flatMap(x=>stored.filter(y=>y!==x&&!occupied.some(([u,v])=>u===x&&v===y)).map(y=>[x,y]))
  const extra=free.length&&r(2)?shuffled(free,r).slice(0,1+r(2)):[]
  if(spec.shown)extra.unshift([a,b])
  for(const [x,y] of extra)[scene]=add(scene,'edge','',{start:ids.get(x),end:ids.get(y)})
  scene.revision=0
  const focus=ids.size&&r(2)?pick(r,entries).id:''
  return {scene,focus,ids,existing:new Set(present)}
}

function styleFor(spec,missing,r){
  if(!spec.style)return []
  const property=spec.style
  const choices=property==='background'?vocab.colour:vocab[property]
  const defaults={colour:'grey',shape:'rounded',size:'medium',background:''}
  const value=pick(r,choices.filter(v=>v!==defaults[property]))
  assert(missing.length&&value)
  return [{vertex:pick(r,missing),property,value}]
}

function createGoal(kind,created,styles,labels,relation){
  const names=created.map(k=>labels[k])
  const properties=styles.filter(s=>created.includes(s.vertex)).map(({vertex,property,value})=>({
    label:labels[vertex],property,value}))
  const spans=[...new Set([...(relation?[relation.from,relation.to]:[]),...names,...properties.map(x=>x.value)])]
  return {kind,...relation,create:names,styles:properties,spans}
}

// Identify node IDs by creation order before execution. Independent
// executor checks below reject every discrepancy, including edge placement.
function units(spec,pairs,labels,board,r){
  const {ids,scene}=board
  let serial=scene.serial
  const missing=[...new Set(pairs.flat())].filter(k=>!ids.has(k))
  const properties=styleFor(spec,missing,r)
  const groups=[]
  function unit(kind,created,edge,index){
    const old=new Set(ids.values())
    const intents=[]
    for(const v of created){
      assert(!ids.has(v))
      const label=labels[v],id='obj'+(++serial)
      ids.set(v,id)
      intents.push(edit('node',[],[],label))
      for(const s of properties.filter(p=>p.vertex===v)){
        const style=edit(s.property,[{id}],[label],s.value)
        // A freshly created object has an explicit handle in this transaction.
        intents.push({...style,hints:[],calls:[style.calls.at(-1)]})
      }
    }
    let relation
    if(edge){
      const [a,b]=edge
      const toFirst=index?r(2)===1:spec.mentionTo
      relation={from:labels[a],to:labels[b],mention:toFirst?'destination first':'source first'}
      if(kind==='remark'){
        relation.shown=spec.shown
        intents.push(edit('remark'))
      }else{
        const objects=[a,b].map(k=>({id:ids.get(k)}))
        assert(objects.every(o=>o.id))
        intents.push(edit('arrow',objects,[labels[a],labels[b]]))
        serial++
      }
    }
    groups.push({goal:createGoal(kind,created,properties,labels,relation),intents,old})
  }
  if(spec.layout==='grouped')unit('introduce',shuffled(missing,r))
  for(const [index,pair] of pairs.entries()){
    const fresh=pair.filter(v=>!ids.has(v))
    // Both may be new on the first edge. The order of first mention is
    // supplied to the author, so the target creation sequence is observable.
    if(fresh.length===2&&spec.mentionTo)fresh.reverse()
    unit(spec.kind==='remark'?'remark':'relation',fresh,pair,index)
  }
  return groups
}

// Every previously present endpoint gets its own lookup. New handles
// published earlier in this transaction can be referenced directly.
function compile(intents,old){
  const result=intents.map(t=>{
    const indexes=t.hints.flatMap((hint,j)=>old.has(hint.objects[0])?[j]:[])
    assert.equal(t.calls.length,t.hints.length+1)
    return {...t,hints:indexes.map(j=>t.hints[j]),calls:[...indexes.map(j=>t.calls[j]),t.calls.at(-1)]}
  })
  const calls=result.flatMap(t=>t.calls)
  return {intents:result,calls}
}

export function semanticKey(goals){
  const created=goals.flatMap(t=>t.create).sort()
  const edges=goals.filter(t=>t.kind==='relation').map(t=>[t.from,t.to]).sort()
  const styles=goals.flatMap(t=>t.styles.map(s=>[s.label,s.property,s.value])).sort()
  const remarks=goals.filter(t=>t.kind==='remark').map(t=>[t.from,t.to,t.shown])
  return digest([created,edges,styles,remarks])
}

export function design(spec,theme,index,attempt){
  const seed=digest(['paths100',index,theme.family,attempt])
  const r=rng(seed)
  assert(theme.split==='train'&&theme.labels.length===8)
  const labels=shuffled(theme.labels,r)
  const pairs=[...graphs[spec.graph]]
  if(spec.backwards)pairs.reverse()
  const initial=board(spec,pairs,labels,r)
  const {scene,focus}=initial
  const groups=units(spec,pairs,labels,initial,r)
  const whole=compile(groups.flatMap(t=>t.intents),groups[0].old)
  const pieces=groups.map(g=>compile(g.intents,g.old))
  const goals=groups.map(g=>g.goal)
  const coordinates=[...new Set(pairs.flat())].map(v=>({label:labels[v],id:initial.ids.get(v),old:initial.existing.has(v)}))
  const context={topic:theme.setting,kind:spec.kind,layout:spec.layout,graph:spec.graph,
    traversal:spec.backwards&&pairs.length>1?'reverse':'forward',vertices:coordinates,
    style:spec.style,voice:pick(r,voices),reason:pick(r,reasons)}
  const program=digest([scene,focus,[whole.calls]])
  return {id:'paths100-'+String(index).padStart(5,'0'),key:program,program,
    arguments:argumentKey(whole.calls),semantic:semanticKey(goals),family:theme.family,split:'train',
    zone:'paths100',context,goals,scene,focus,seed,spec,whole,pieces}
}
