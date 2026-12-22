// Offline training boards only. Twins request exactly the same new label.
// Swapping that label with a near neighbour changes the physical referent.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {callsFor,pattern} from './plans.mjs'

const dir=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const ledger=new URL('../../../tests/lineage/simulation/lookup41/typed.json',import.meta.url)
const {groups}=JSON.parse(readFileSync(ledger,'utf8'))
const used=new Set(),cases=[],source={}
const add=name=>name.toLowerCase().split(' ').forEach(w=>used.add(w))
for(const group of [...Object.values(groups),{file:'relative.jsonl.gz'}]){
  const data=gunzipSync(readFileSync(new URL(group.file,dir))).toString()
  source[group.file]=digest(data)
  if(group.hash)assert.equal(digest(data),group.hash)
  const failed=new Set(group.failures?.map(f=>f.id))
  for(const line of data.trimEnd().split('\n')){
    const row=JSON.parse(line)
    assert.equal(row.split,'train')
    for(const o of row.scene.objects)if(o.label)add(o.label)
    for(const g of row.intents??[row])if(g.intent.action==='rename')add(g.intent.value)
    if(group.hash&&!failed.has(row.id)&&row.hints.some(h=>h.status==='found'&&h.features.label))cases.push(row)
  }
}
const upper='ABCDEFGHIJKLMNOPQRSTUVWXYZ',lower=upper.toLowerCase(),digits='0123456789'
const choose=(r,xs)=>xs[r(xs.length)]
function pair(r,design){
  const pick=s=>choose(r,s)
  for(;;){
    const codes=!!r(2)
    const word=()=>codes?pick(upper)+pick(lower)+pick(digits)+pick(digits)+pick(upper):
      pick(upper)+pick('aeiou')+pick('bcdfghjklmnpqrstvwxyz')+pick('aeiou')+pick(lower)
    const common=word(),left=word(),right=word()
    let names
    if(design==='oneEdit'){
      const a=common+left.slice(1,3),i=r(a.length)
      const chars=[upper,lower,digits].find(s=>s.includes(a[i]))
      names=[a,a.slice(0,i)+pick(chars.replace(a[i],''))+a.slice(i+1)]
    }else if(design==='prefix')names=[left,right].map(w=>common+w.slice(1,4))
    else if(design==='suffix')names=[left,right].map(w=>w.slice(0,3)+common)
    else names=[left,right].map(w=>design==='firstWord'?common+' '+w:w+' '+common)
    const parts=names.map(s=>s.toLowerCase())
    if(parts[0]===parts[1]||parts.flatMap(s=>s.split(' ')).some(w=>used.has(w)))continue
    names.forEach(add)
    return shuffled(names,r)
  }
}

const rows=[],designs=['oneEdit','prefix','suffix','firstWord','lastWord'],skips=[]
const counts={families:0,compound:0,arrow:0,reshuffled:0,byDesign:{}}
for(const origin of shuffled(cases,rng('neighbour41'))){
  const r=rng('n41/'+origin.id),goals=origin.intents??[origin]
  const named=goals.flatMap((g,i)=>g.hints.flatMap((h,j)=>h.features.label?[[i,j]]:[]))
  const [i,j]=choose(r,named),{action,value}=goals[i].intent
  const focal=goals[i].hints[j],a=focal.objects[0]
  assert.equal(focal.features.label,focal.phrase)
  assert(origin.hints.every(h=>h.status==='found'&&h.objects.length===1))
  const reserved=new Set(origin.hints.flatMap(h=>h.objects))
  const free=origin.scene.objects.filter(o=>!reserved.has(o.id)&&
    (!['colour','shape','size','background'].includes(action)||o[action]!==value)&&
    (action!=='grow'||o.size!=='huge')&&(action!=='shrink'||o.size!=='tiny'))
  if(!free.length){skips.push(origin.id);continue}
  const b=choose(r,free).id,ids=origin.scene.objects.map(o=>o.id)
  const first=shuffled(ids,r),vary=!!r(2)
  let second=first
  if(vary)do{second=shuffled(ids,r)}while(second.indexOf(b)===first.indexOf(a)||second.every((x,k)=>x===first[k]))
  const design=designs[counts.families%designs.length],[target,foil]=pair(r,design)
  counts.families++
  if(vary)counts.reshuffled++
  if(origin.intents)counts.compound++
  if(goals.some(g=>g.intent.action==='arrow'))counts.arrow++
  counts.byDesign[design]=(counts.byDesign[design]??0)+1
  const twins=[]
  for(const arm of [0,1]){
    const order=arm?second:first,addresses=new Map(order.map((id,k)=>[id,'obj'+(k+1)]))
    const row=structuredClone(origin),objects=new Map(row.scene.objects.map(o=>[o.id,o]))
    const selected=arm?b:a,peer=arm?a:b
    row.id='lookup41-neighbour-'+digest(origin.id).slice(0,16)+'-'+arm
    row.neighbour={source:origin.id,design,arm,reshuffled:vary,goal:i,hint:j,peer:addresses.get(peer)}
    objects.get(selected).label=target
    objects.get(peer).label=foil
    row.scene.objects=order.map(id=>({...objects.get(id),id:addresses.get(id)}))
    row.scene.layout.order=row.scene.layout.order.map(id=>addresses.get(id))
    const actions=row.intents??[row]
    const hint=actions[i].hints[j]
    hint.features.label=hint.phrase=target
    hint.objects=[selected]
    for(const g of actions){
      for(const h of g.hints)h.objects=h.objects.map(id=>addresses.get(id))
      g.calls=callsFor(g.hints,g.intent)
    }
    if(row.intents){
      row.hints=actions.flatMap(g=>g.hints)
      row.calls=actions.flatMap(g=>g.calls)
    }
    row.keys=row.calls.map(c=>pattern(c.type))
    assert.deepEqual(row.keys,origin.keys)
    const node=row.scene.objects.find(o=>o.id===hint.objects[0])
    assert.equal(node.label,target)
    twins.push(node)
    rows.push(JSON.stringify(row))
  }
  assert.notEqual(twins[0].id,twins[1].id)
  assert.notDeepEqual([twins[0].x,twins[0].y],[twins[1].x,twins[1].y])
}
const file=new URL('neighbours.jsonl.gz',dir),data=rows.join('\n')+'\n'
if(!existsSync(file))writeFileSync(file,gzipSync(data,{level:6}),{flag:'wx'})
assert.equal(gunzipSync(readFileSync(file)).toString(),data)
console.log(JSON.stringify({source,candidates:cases.length,skips,counts,rows:rows.length,hash:digest(data)}))
