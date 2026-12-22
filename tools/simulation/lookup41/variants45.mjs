// Training plans only. Reallocate existing typed boards before any visitor
// text is requested. No model, SOP reader, lookup engine or executor runs here.
// Run node tools/simulation/lookup41/variants45.mjs from wireVM-webmeet.
// Previous means accepted by the archived Opus replay. Training may apply
// further filters. New plans still need writing, syntax and real execution.
import assert from 'node:assert/strict'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {gunzipSync, gzipSync} from 'node:zlib'
import {digest, rng, shuffled} from '../backward31/core.mjs'
import {callsFor} from './plans.mjs'
import {labelPool} from '../drawPlans38/world.mjs'

const base = new URL('../../../../sop-llm-dataset/', import.meta.url)
const data = new URL('datasets/common/simulation/batches/lookup41/',base)
const editor = new URL('worlds/diagram/editor/',base)
const read = name => gunzipSync(readFileSync(new URL(name+'.jsonl.gz',data))).toString()
function save(name, bytes) {
  const path = new URL(name,data)
  const zipped = name.endsWith('.gz')
  if(!existsSync(path))writeFileSync(path,zipped ? gzipSync(bytes) : bytes,{flag:'wx'})
  const raw = readFileSync(path)
  assert.equal((zipped ? gunzipSync(raw) : raw).toString(),bytes)
}
const lookup = JSON.parse(readFileSync(new URL('lookup.json',editor)))
const blocked = new Set(Object.values(lookup).flatMap(item =>
  Array.isArray(item) ? item : typeof item==='object' ? Object.keys(item) : []))
const palette = readFileSync(new URL('palette.csv',editor),'utf8').trimEnd().split('\n').slice(1)
  .map(s=>s.split(',')[0].split('.').at(-1))
for(const c of palette)blocked.add(c)
for(const line of readFileSync(new URL('catalog.sop',editor),'utf8').split('\n'))
  if(line.includes('name="'))blocked.add(line.split('name="')[1].split('"')[0])

const ordinary = 'Emil Rina Mona Ravi Nadia Alina Adele Damon Rayan Lena Tobias Aria Lucas Olivia Dima Mia Jae Karim Helen Victor Zuri Nolan Margo Vera Otto Sasha Mason Sofia Diego Bruno Mira Zurich Ankara Boston Bristol Trondheim Milan Cardiff Naples Berlin Beirut Cork Dallas Florence Halifax Houston Kyoto Lima Paris Austin Copenhagen Valencia Faro Montreal Puebla Vancouver Athens Porto Zagreb Zagreb Oslo Prague Custody Shipping Depot Assembly Records Sorting Panel Accounts Sales Purchases Terminal Patrol Ledger Shift Update Review Orders Intake Catering Stock Retail Finance Rentals Library Samples Cart Delivery Storage Station Briefing Dispatch Support Demand Rates Funds Billing Warehouse Repairs Finance Service'.split(' ')
const chunks = 'be ko ra mi to ma lu nel tin de ca lar no zi ri van pel dor sev tan la mo na ro ver si nu ve lom so ki ce re tal fen ly da do ta son lo tya ben'.split(' ')
function relabel(r,seed) {
  const choose = list=>list[r(list.length)]
  const letter = ()=>choose('ABCDEFGHJKLMNPQRSTUVWXYZ')
  const syllables = ()=>Array.from({length:2+r(3)},()=>choose(chunks)).join('')
  const invent = ()=>letter()+syllables()
  const styles = [()=>choose(ordinary),()=>choose(ordinary),()=>choose(labelPool),
    invent,invent,()=>letter()+letter()+String(100+r(900)),()=>letter()+String(10+r(990))+letter(),
    ()=>invent()+String(10+r(990)),()=>choose(ordinary)+choose(chunks)]
  // A bijection on label components preserves shared-word distractors and
  // absent labels. No style depends on which object a request targets.
  const used = new Set([...blocked,...seed.flatMap(s=>s.toLowerCase().split(' '))])
  const replacements = new Map()
  return text=>text.split(' ').map(part=>{
    const key=part.toLowerCase()
    if(replacements.has(key))return replacements.get(key)
    let word
    do word=choose(styles)()
    while(used.has(word.toLowerCase()))
    replacements.set(key,word)
    used.add(word.toLowerCase())
    return word
  }).join(' ')
}

function variant(source,n) {
  const row = structuredClone(source)
  row.id = row.parent+'-board45-'+n
  row.variant45 = {source:source.id,index:n}
  const r = rng(row.id)
  const all = row.intents??[row]
  const board = row.scene.objects
  const rename = relabel(r,[...board.map(o=>o.label),...row.hints.map(h=>h.features.label??h.features.anchor?.label??''),
    ...all.filter(t=>t.intent.action==='rename').map(t=>t.intent.value)])
  const ordered=shuffled(board,r)
  const ids=new Map(ordered.map((o,i)=>[o.id,'obj'+(i+1)]))
  const id=old=>{assert(ids.has(old));return ids.get(old)}
  const dx=r(901)-450,dy=r(901)-450
  row.scene.objects=ordered.map(o=>{
    assert.equal(o.kind,'node')
    // Preserve the intended name/colour collision in ambiguity controls.
    const label=palette.includes(o.label)?o.label:rename(o.label)
    return {...o,id:id(o.id),label,x:o.x+dx,y:o.y+dy}
  })
  assert.equal(new Set(row.scene.objects.map(o=>o.label.toLowerCase())).size,board.length)
  row.scene.layout.order=row.scene.layout.order.map(id)
  if(row.focus)row.focus=id(row.focus)
  assert.deepEqual(row.history,[])
  for(const task of all){
    assert.deepEqual(task.calls,callsFor(task.hints,task.intent))
    for(const h of task.hints){
      h.objects=h.objects.map(id).sort((a,b)=>Number(a.slice(3))-Number(b.slice(3)))
      const ref=h.features.anchor??h.features
      if(ref.label){
        const prior=ref.label
        assert(h.phrase.endsWith(prior))
        ref.label=rename(prior)
        h.phrase=h.phrase.slice(0,-prior.length)+ref.label
      }
    }
    if(task.intent.action==='rename')task.intent.value=rename(task.intent.value)
    task.calls=callsFor(task.hints,task.intent)
  }
  if(row.intents){
    row.hints=all.flatMap(g=>g.hints)
    row.calls=all.flatMap(g=>g.calls)
  }
  for(const [i,old] of source.hints.entries()){
    const next=row.hints[i]
    assert.equal(next.status,old.status)
    assert.deepEqual(new Set(next.objects),new Set(old.objects.map(id)))
    const prior=(old.features.anchor??old.features).label
    if(prior){
      const current=(next.features.anchor??next.features).label
      assert.notEqual(prior,current)
      assert.deepEqual(board.filter(o=>o.label===prior).map(o=>id(o.id)),
        row.scene.objects.filter(o=>o.label===current).map(o=>o.id))
    }
  }
  assert.deepEqual(row.calls.map(c=>c.type),source.calls.map(c=>c.type))
  for(const [i,t] of source.calls.entries())for(const key of ['from','to','target'])
    if(key in t.args)assert.equal(row.calls[i].args[key],id(t.args[key]))
  return row
}

const scenes = new Set(), rows = new Set(), ledger = {}
function register(row){
  const hash=digest(row.scene)
  assert(!rows.has(row.id)&&!scenes.has(hash))
  assert(row.split==='train'&&!row.say&&!row.writer)
  scenes.add(hash)
  rows.add(row.id)
}
for(const name of ['plans','compound','relative']){
  const source=read(name), receipts=read('receipts/'+name+'-opus')
  const families=new Map(), origins=new Map()
  for(const text of source.trimEnd().split('\n')){
    const row=JSON.parse(text)
    register(row)
    if(!families.has(row.parent))families.set(row.parent,[])
    families.get(row.parent).push(row)
    origins.set(row.id,row)
  }
  const accepted=new Set(),attempted=new Set()
  for(const text of receipts.trimEnd().split('\n')){
    const {writer,parent,origin,accepted:ok}=JSON.parse(text)
    assert.equal(parent,origins.get(origin).parent)
    assert(!attempted.has(origin))
    attempted.add(origin)
    if(ok){
      assert.equal(writer,'claude-code-opus')
      accepted.add(origin)
    }
  }
  const plans=[],parents={}
  let skipped=0
  for(const [parent,original] of families){
    const prior=original.filter(x=>accepted.has(x.id))
    // Twelve-board families have a full set of earlier author attempts.
    // Keep them intact, including families with few or no admissions.
    assert([1,2,4,12].includes(original.length))
    const add=original.length===12?0:5-prior.length
    if(original.length===12)skipped++
    const pool=prior.length?prior:original
    const result=[]
    const labels=scene=>JSON.stringify(scene.objects.map(o=>o.label).sort())
    const names=new Set(original.map(row=>labels(row.scene)))
    for(let n=0;n<add;n++){
      const board=variant(pool[n%pool.length],n)
      register(board)
      assert(!names.has(labels(board.scene)))
      names.add(labels(board.scene))
      plans.push(JSON.stringify(board))
      result.push(board.id)
    }
    parents[parent]={previous:original.length,accepted:prior.map(r=>r.id),allocated:result}
  }
  const body=plans.join('\n')+'\n'
  const stats={original:origins.size,attempted:attempted.size,accepted:accepted.size,skippedTwelve:skipped,
    added:plans.length,source:digest(source),receipts:digest(receipts),hash:digest(body)}
  save(name+'45.jsonl.gz',body)
  ledger[name]={...stats,parents}
  console.log(name,stats)
}
save('variants45.json',JSON.stringify(ledger)+'\n')
