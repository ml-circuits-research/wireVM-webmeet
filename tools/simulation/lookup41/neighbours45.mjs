// Offline board expansion only. This module neither writes visitor language
// nor calls the syntax reader, a policy or the editor.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {callsFor,pattern} from './plans.mjs'

const root=new URL('../../../../sop-llm-dataset/',import.meta.url)
const files=new URL('datasets/common/simulation/batches/lookup41/',root)
const book=new URL('worlds/diagram/editor/',root)
const read=name=>readFileSync(new URL(name,book),'utf8')
const shapes=read('catalog.sop').split('\n').filter(s=>s.includes('category="primitives"')).map(s=>s.split('name="')[1].split('"')[0])
const colours=read('palette.csv').trimEnd().split('\n').slice(1).map(s=>s.split(',')[0].split('.').at(-1)).filter(c=>c!=='white')
const copies=5,sourceHash='43ff5660d577c02ee577e225ce2794357bea5944cfc21764530397bd8ff3f57a'
const choose=(r,xs)=>xs[r(xs.length)]
const upper='ABCDEFGHIJKLMNOPQRSTUVWXYZ',lower=upper.toLowerCase(),digits='0123456789'
const folded=s=>s.normalize('NFKC').toLowerCase()
const groups=row=>row.intents??[row]
const focal=row=>groups(row)[row.neighbour.goal].hints[row.neighbour.hint]
const names=row=>[...row.scene.objects.map(o=>o.label),...groups(row).filter(g=>g.intent.action==='rename').map(g=>g.intent.value)]
const policyWords=Object.values(JSON.parse(read('lookup.json'))).flatMap(x=>Array.isArray(x)?x:typeof x==='object'?Object.keys(x):[])

function token(r,style){
  const pick=s=>choose(r,s)
  if(style===0)return pick(upper)+pick(lower)+pick(digits)+pick(digits)+pick(upper)
  const syllable=()=>pick('bcdfghjklmnpqrstvwxyz')+pick('aeiou')
  const a=syllable(),b=syllable()
  return a[0].toUpperCase()+a[1]+(style===1?b[0].toUpperCase()+b[1]:b)+pick(lower)
}
function reserve(used,values){
  const keys=values.map(folded)
  if(keys.some(v=>used.has(v)||v.split(' ').some(w=>reserved.has(w)))||new Set(keys).size!==keys.length)return false
  for(const key of keys)used.add(key)
  return true
}
const reserved=new Set([...policyWords,...shapes,...colours])
function near(r,used,design,style){
  for(;;){
    const a=token(r,style),b=token(r,style),c=token(r,style)
    let pair
    if(design==='oneEdit'){
      const first=a+b.slice(1,3),i=r(first.length)
      const alphabet=[upper,lower,digits].find(s=>s.includes(first[i]))
      const next=choose(r,alphabet.replace(first[i],''))
      pair=[first,first.slice(0,i)+next+first.slice(i+1)]
    }else if(design==='prefix')pair=[b,c].map(x=>a+x.slice(1,4))
    else if(design==='suffix')pair=[b,c].map(x=>x.slice(0,3)+a)
    else{
      assert(['firstWord','lastWord'].includes(design))
      if(new Set([a,b,c].map(folded)).size!==3)continue
      pair=[b,c].map(x=>design==='firstWord'?a+' '+x:x+' '+a)
    }
    if(reserve(used,pair))return shuffled(pair,r)
  }
}
function fresh(r,used,twoWords,pool){
  for(;;){
    const a=token(r,r(3)),b=token(r,r(3))
    let value
    if(twoWords){
      const part=pool.length&&r(2)?choose(r,pool):b
      if(folded(part)===folded(a))continue
      value=shuffled([a,part],r).join(' ')
    }else value=choose(r,[a+b.slice(1,3),a+b.slice(1,4),a.slice(0,3)+b])
    if(reserve(used,[value]))return value
  }
}

// A bijection on unused values preserves all comparisons to typed clues.
// Keep sizes intact since later scale operations use the categorical ladder.
function permutation(row,r,key,values){
  const keep=new Set(row.hints.map(h=>h.features[key]))
  for(const g of groups(row))if(g.intent.action===key)keep.add(g.intent.value)
  if(key==='colour')keep.add('grey')
  const rest=values.filter(v=>!keep.has(v)),dest=shuffled(rest,r)
  return new Map(rest.map((v,i)=>[v,dest[i]]))
}
function world(row,index,used,pool){
  const source=row.neighbour.source,seed='neighbours45/'+source+'/'
  const r=rng(seed+index),styles=shuffled([0,1,2,0,2],rng(seed+'styles'))
  const [label,foil]=near(r,used,row.neighbour.design,styles[index])
  const ids=row.scene.layout.order,rank=Object.fromEntries(ids.map((id,k)=>[id,k]))
  const byId=new Map(row.scene.objects.map(o=>[o.id,o]))
  const labels=ids.map(id=>fresh(r,used,byId.get(id).label.includes(' '),pool))
  const renames=groups(row).map(g=>g.intent.action==='rename'?fresh(r,used,g.intent.value.includes(' '),pool):null)
  const pinned=new Set(row.hints.filter(h=>h.features.ordinal).flatMap(h=>h.objects.map(id=>rank[id])))
  const oriented=row.hints.some(h=>h.features.side)
  const vertical=oriented?row.scene.layout.axis==='column':Boolean(r(2))
  const positions=ids.map((_,k)=>k)
  const free=shuffled(positions.filter(k=>!pinned.has(k)),r)
  if(!oriented)for(const k of positions.keys())if(!pinned.has(k))positions[k]=free.pop()
  const n=ids.length,order=shuffled(ids.map((_,k)=>k),r)
  const swapped=row.neighbour.reshuffled
  const selected=rank[focal(row).objects[0]],peer=rank[row.neighbour.peer]
  const [left,right]=row.neighbour.arm?[peer,selected]:[selected,peer]
  let other=order
  if(swapped)do{other=shuffled(order,r)}while(other.indexOf(right)===order.indexOf(left)||other.every((k,i)=>k===order[i]))
  const colour=permutation(row,r,'colour',colours),shape=permutation(row,r,'shape',shapes)
  const x0=r(600)-300,y0=r(600)-300,dx=1250+r(350),dy=420+r(150)
  return {label,foil,labels,renames,orders:[order,other],positions,vertical,x0,y0,dx,dy,colour,shape,n}
}
function apply(row,index,w){
  const copy=structuredClone(row),{arm}=copy.neighbour
  const ids=copy.scene.layout.order,rank=Object.fromEntries(ids.map((id,k)=>[id,k]))
  const byId=new Map(copy.scene.objects.map(o=>[o.id,o])),addresses=new Map()
  const target=focal(copy).objects[0],peer=copy.neighbour.peer
  const order=Array(w.n)
  copy.scene.objects=w.orders[arm].map((k,j)=>{
    const old=ids[k],o=byId.get(old),id='obj'+(j+1),p=w.positions[k]
    const label=old===target?w.label:old===peer?w.foil:w.labels[k]
    addresses.set(old,id)
    order[p]=id
    return {...o,id,label,x:w.x0+(w.vertical?0:w.dx*p),y:w.y0+(w.vertical?w.dy*p:0),
      colour:w.colour.get(o.colour)??o.colour,shape:w.shape.get(o.shape)??o.shape}
  })
  copy.scene.layout={...copy.scene.layout,order,axis:w.vertical?'column':'row'}
  copy.neighbour.peer=addresses.get(peer)
  for(const [i,g] of groups(copy).entries()){
    if(w.renames[i])g.intent.value=w.renames[i]
    for(const h of g.hints){
      h.objects=h.objects.map(id=>addresses.get(id))
      assert(h.objects.length===1&&h.objects[0]&&h.status==='found')
      if(h.features.label){
        const o=copy.scene.objects[Number(h.objects[0].slice(3))-1]
        h.features.label=h.phrase=o.label
      }
    }
    g.calls=callsFor(g.hints,g.intent)
  }
  if(copy.intents){
    copy.calls=copy.intents.flatMap(g=>g.calls)
    copy.hints=copy.intents.flatMap(g=>g.hints)
  }
  copy.id=row.id+'-w'+index
  copy.expansion={source:row.id,index}
  assert.deepEqual(copy.keys,copy.calls.map(c=>pattern(c.type)))
  for(const [i,call] of row.calls.entries()){
    const next=copy.calls[i]
    assert.equal(call.type,next.type)
    for(const role of ['target','from','to'])if(role in call.args)
      assert.equal(next.args[role],addresses.get(call.args[role]))
  }
  for(const h of copy.hints){
    const o=copy.scene.objects.find(node=>node.id===h.objects[0])
    for(const key of ['colour','shape','size','kind','label'])if(h.features[key])
      assert.equal(o[key],h.features[key])
  }
  assert.equal(new Set(names(copy).map(folded)).size,names(copy).length)
  return copy
}

export function expand(rows){
  const pairs=new Map(),used=new Set(),vocab=new Set()
  for(const row of rows){
    assert(row.split==='train'&&!row.history.length&&!row.focus&&!row.say)
    const {source,arm}=row.neighbour
    if(!pairs.has(source))pairs.set(source,[])
    const pair=pairs.get(source)
    assert(!pair[arm])
    pair[arm]=row
    for(const label of names(row)){
      used.add(folded(label))
      for(const word of label.split(' '))if(word.length>=3&&word.length<=7&&!reserved.has(folded(word)))vocab.add(word)
    }
  }
  const pool=[...vocab].sort(),out=new Map(),scenes=new Set()
  for(const source of [...pairs.keys()].sort()){
    const pair=pairs.get(source)
    assert(pair[0]&&pair[1]&&pair[0].parent===pair[1].parent)
    for(const row of pair)out.set(row.id,[])
    for(let index=0;index<copies;index++){
      const w=world(pair[0],index,used,pool)
      const arms=pair.map(row=>apply(row,index,w))
      const [a,b]=arms.map(focal)
      assert.equal(a.phrase,b.phrase)
      assert.notEqual(a.objects[0],b.objects[0])
      for(const [i,row] of arms.entries()){
        const k=row.scene.layout.order.indexOf(focal(row).objects[0])
        assert.equal(k,arms[1-i].scene.layout.order.indexOf(arms[1-i].neighbour.peer))
        const hash=digest(row.scene)
        assert(!scenes.has(hash))
        scenes.add(hash)
        out.get(pair[i].id).push(row)
      }
    }
  }
  assert.equal(scenes.size,rows.length*copies)
  return rows.flatMap(row=>out.get(row.id))
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const input=gunzipSync(readFileSync(new URL('neighbours.jsonl.gz',files))).toString()
  assert.equal(sourceHash,digest(input))
  const rows=input.trimEnd().split('\n').map(JSON.parse)
  const expanded=expand(rows)
  const sourceNames=new Set(rows.flatMap(names).map(folded))
  const newNames=new Set(expanded.flatMap(names).map(folded))
  assert.equal(new Set(expanded.map(row=>row.id)).size,expanded.length)
  for(const value of newNames)assert(!sourceNames.has(value))
  const body=expanded.map(row=>JSON.stringify(row)).join('\n')+'\n'
  const hash=digest(body),path=new URL('neighbours45.jsonl.gz',files)
  if(!existsSync(path))writeFileSync(path,gzipSync(body,{level:6}),{flag:'wx'})
  assert.equal(digest(gunzipSync(readFileSync(path)).toString()),hash)
  console.log(JSON.stringify({sourceHash,hash,plans:rows.length,copies,boards:expanded.length,
    parents:new Set(expanded.map(row=>row.parent)).size,names:new Set(expanded.map(row=>focal(row).phrase)).size,
    labelsAndRenameValues:newNames.size,
    arrows:expanded.filter(row=>groups(row).some(g=>g.intent.action==='arrow')).length}))
}
