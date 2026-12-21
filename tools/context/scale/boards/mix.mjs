// Offline only. All object fields and relationships come from verified train
// snapshots. No text parsing, naming rules or data from scoring cases.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as same} from 'node:util'
import {dimensions} from '../../../../wireVMTools/diagram/scene.mjs'
import {restore} from '../../../../wireVMTools/common/state.mjs'
import {get} from '../../../../wireVMTools/common/wires.mjs'

export const hash=s=>createHash('sha256').update(s).digest('hex')
export function reject(reason,detail=''){
  throw Object.assign(new Error(detail||reason),{reason})
}
function rng(index,purpose){
  let x=parseInt(hash('731/'+index+'/'+purpose).slice(0,8),16)||731
  return ()=>{
    x^=x<<13;x^=x>>>17;x^=x<<5
    return (x>>>0)/4294967296
  }
}
export const sizeFor=index=>Math.floor(Math.exp(rng(index,'size')()*Math.log(1994)))
function shuffle(a,r){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(r()*(i+1)),tmp=a[i]
    a[i]=a[j];a[j]=tmp
  }
  return a
}
const lower=s=>s.toLowerCase()
const identity=(source,session)=>JSON.stringify([source,session])
const fields=['focus','pending','world','names','associations','index','last']
const named=new Set(['set','rename','scale','swap','move','arrow','stretch','dimensions','shift',
  'delete','remove','select','inspect','place','reverse','redirect','reconnect','pair','include','group','ungroup'])
const independent=new Set(['help','examples','bar','clear-chart','cancel','explain'])
const global=new Set(['all','clear','count','inventory','find','export'])
const quantity=new Set(['node','shape','copy'])
const history=new Set(['undo','redo','reset'])
export function evidence(before,tx,calls){
  const seen=new Set(tx.inputWires.filter(w=>w.type==='vm.value').map(w=>lower(get(w,'text'))))
  const objects=new Map(before.scene.objects.map(o=>[o.id,o]))
  const targets=new Set()
  function explicit(id){
    const o=objects.get(id)
    if(!o)return false
    if(o.label&&seen.has(lower(o.label)))return true
    return o.kind==='edge'&&explicit(o.start)&&explicit(o.end)
  }
  for(const call of calls){
    if(!call.type.startsWith('tool.draw-'))continue
    const op=call.type.slice('tool.draw-'.length)
    if(independent.has(op))continue
    if(global.has(op))reject('global-or-property-query',op)
    if(quantity.has(op))reject('creation-or-quantity',op)
    if(history.has(op))reject('history-action',op)
    if(!named.has(op))reject('unproved-operation',op)
    const refs=Object.values(call.args).filter(id=>objects.has(id))
    if(!refs.length&&!(op==='group'&&targets.size>=2))reject('no-explicit-object',op)
    for(const id of refs){
      if(!explicit(id))reject('implicit-or-property-target',op)
      targets.add(id)
    }
  }
  return {seen,targets}
}

// Each tile preserves relative coordinates, geometry and routes. Every object
// including those in the target board receives the same placement procedure.
function bounds(host,objects){
  const centres=objects.filter(o=>o.kind==='node')
  if(!centres.length)return {x:0,y:0}
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
  for(const o of centres){
    const [w,h]=dimensions(host,o)
    minX=Math.min(minX,o.x-w/2);maxX=Math.max(maxX,o.x+w/2)
    minY=Math.min(minY,o.y-h/2);maxY=Math.max(maxY,o.y+h/2)
  }
  if(maxX-minX>2960||maxY-minY>2160)return null
  return {x:Math.floor((minX+maxX)/2),y:Math.floor((minY+maxY)/2)}
}

export class Pool{
  constructor(host){
    this.host=host
    this.full=[];this.edges=[];this.single=[]
    this.stats={sessions:0,failedRestore:0,unsupported:0,duplicates:0,oversize:0}
  }
  add([source,session,state]){
    this.stats.sessions++
    let scene
    try{scene=restore(this.host,state).scene}
    catch{this.stats.failedRestore++;return}
    const origin=identity(source,session)
    const nodes=new Map(scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o]))
    const edges=scene.objects.filter(o=>o.kind==='edge')
    const include=(array,objects)=>{
      const labels=objects.filter(o=>o.label).map(o=>lower(o.label))
      if(new Set(labels).size!==labels.length){this.stats.duplicates++;return}
      const centre=bounds(this.host,objects)
      if(!centre){this.stats.oversize++;return}
      array.push({origin,objects,labels,centre})
    }
    for(const o of nodes.values())include(this.single,[o])
    for(const e of edges){
      const left=nodes.get(e.start),right=nodes.get(e.end)
      if(left&&right&&left!==right)include(this.edges,[left,right,e])
    }
    if(nodes.size&&nodes.size+edges.length===scene.objects.length&&
       edges.every(e=>nodes.has(e.start)&&nodes.has(e.end)))include(this.full,scene.objects)
    else this.stats.unsupported++
  }
  finish(){
    assert(this.single.length&&this.edges.length&&this.full.length)
    const r=rng(0,'pool')
    for(const a of [this.single,this.edges,this.full])shuffle(a,r)
    Object.assign(this.stats,{single:this.single.length,edges:this.edges.length,complete:this.full.length,
      uniqueNames:new Set(this.single.map(item=>item.labels[0])).size})
  }
  draw(origin,blocked,number,r){
    const used=new Set([origin])
    const chosen=[]
    let remaining=number
    const next=(list,mandatory)=>{
      const start=Math.floor(r()*list.length)
      // Failed optional whole-board draws can fall back to actual single
      // nodes. The mandatory search exhausts the pool before dropping a row.
      for(let i=0;i<(mandatory?list.length:Math.min(list.length,32));i++){
        const d=list[(start+i)%list.length]
        if(d.objects.length>remaining||used.has(d.origin)||d.labels.some(v=>blocked.has(v)))continue
        chosen.push(d)
        used.add(d.origin)
        for(const name of d.labels)blocked.add(name)
        remaining-=d.objects.length
        return true
      }
      return false
    }
    if(number>=3&&!next(this.edges,true))reject('no-independent-edge')
    while(remaining){
      if(remaining>=2&&next(this.full,false))continue
      if(!next(this.single,true))reject('no-independent-node')
    }
    return chosen
  }
}

const number=id=>Number(id.slice(3))
function moved(o,map,dx,dy){
  const result={...o,id:map(o.id),start:map(o.start),end:map(o.end),members:o.members.map(map).sort()}
  if(o.kind==='node'){result.x+=dx;result.y+=dy}
  if(o.route)result.route=o.route.split(' ').map(p=>{
    const [x,y]=p.split(',').map(Number)
    return (x+dx)+','+(y+dy)
  }).join(' ')
  return result
}

export function enlarge(pool,row,index,count,before,after,calls,{seen,targets}){
  const blocked=new Set(seen)
  for(const scene of [before.scene,after.scene,before.initial,
    ...before.back.map(h=>h[0]),...before.forward.map(h=>h[0])]){
    for(const o of scene.objects)if(o.label)blocked.add(lower(o.label))
  }
  const centre=bounds(pool.host,before.scene.objects)
  if(!centre)reject('target-footprint')
  const r=rng(index,'mixture')
  const donors=pool.draw(identity(row.source,row.session),blocked,count,r)
  const n=before.scene.serial,total=n+count
  const ids=shuffle(Array.from({length:total},(_,i)=>'obj'+(i+1)),r)
  function map(id){
    if(!id)return id
    const ordinal=number(id)
    assert(Number.isSafeInteger(ordinal)&&ordinal>0)
    return ordinal<=n?ids[ordinal-1]:'obj'+(ordinal+count)
  }
  const width=Math.ceil(Math.sqrt(donors.length+1))
  const seats=shuffle(Array.from({length:width**2},(_,i)=>[
    (i%width-Math.floor(width/2))*3200, (Math.floor(i/width)-Math.floor(width/2))*2400]),r)
  const dx=seats[0][0]-centre.x,dy=seats[0][1]-centre.y
  const extra=[]
  let cursor=n
  for(const [j,d] of donors.entries()){
    const local=new Map(d.objects.map(o=>[o.id,ids[cursor++]]))
    const [x,y]=seats[j+1]
    for(const o of d.objects)extra.push(moved(o,k=>k?local.get(k):k,x-d.centre.x,y-d.centre.y))
  }
  assert.equal(cursor,total)
  const memo=new Map()
  function mixed(scene){
    if(memo.has(scene))return memo.get(scene)
    const objects=[...extra,...scene.objects.map(o=>moved(o,map,dx,dy))]
    objects.sort((a,b)=>number(a.id)-number(b.id))
    const layout={axis:'grid',manual:true,order:objects.filter(o=>o.kind==='node').map(o=>o.id)}
    const result={...scene,serial:Math.max(n,scene.serial)+count,objects,layout}
    memo.set(scene,result)
    return result
  }
  function session(s){
    const stack=a=>a.map(([scene,focus])=>[mixed(scene),map(focus)])
    const pending=s.pending?[s.pending[0],map(s.pending[1]),s.pending[2].map(map)]:null
    return {...s,scene:mixed(s.scene),current:undefined,initial:mixed(s.initial),
      back:stack(s.back),forward:stack(s.forward),focus:map(s.focus),pending}
  }
  const start=session(before)
  const changed= calls.map(({type,args})=>({type,args:Object.fromEntries(Object.entries(args).map(([k,v])=>
    [k,/^obj[1-9][0-9]*$/.test(v)?map(v):v]))}))
  const position=new Map(start.scene.objects.map((o,i)=>[o.id,i]))
  const slots=[...targets].map(k=>position.get(map(k)))
  const meta={sourceNodes:before.scene.objects.filter(o=>o.kind==='node').length,
    totalObjects:position.size,added:extra.length,edges:extra.filter(o=>o.kind==='edge').length,
    donorCount:donors.length,layoutNodes:start.scene.layout.order.length,slots,
    originsHash:hash(JSON.stringify(donors.map(d=>[d.origin,d.objects.map(o=>o.id)]))),
    boardHash:hash(JSON.stringify(start.scene)),callsHash:hash(JSON.stringify(changed))}
  function verify(actual,reference){
    const goal=session(after),observed=actual.session
    if(!same(goal.scene,observed.scene))reject('scene-or-collateral-change')
    for(const field of [...fields,'initial','back','forward'])
      if(!same(goal[field],observed[field]))reject('session-change',field)
    if(reference.response!==actual.response||reference.changed!==actual.changed)
      reject('response-or-status-change')
  }
  return {start,changed,meta,verify}
}
