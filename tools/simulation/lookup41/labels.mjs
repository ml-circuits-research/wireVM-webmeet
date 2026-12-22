// Structural audit of enumerated training boards. No visitor text, inference,
// tokenization or ranking of model predictions.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const root=new URL('../../../../sop-llm-dataset/',import.meta.url)
const plans=new URL('datasets/common/simulation/batches/lookup41/',root)
const book=new URL('worlds/diagram/editor/',root)
const sha=x=>createHash('sha256').update(x).digest('hex')
const lower=s=>s.normalize('NFKC').toLowerCase()
const read=(root,name)=>readFileSync(new URL(name,root),'utf8')
const lookup=JSON.parse(read(book,'lookup.json'))
const reserved=JSON.parse(read(book,'lookup-extension.json'))
const terms=b=>Object.entries(b).flatMap(([,v])=>Array.isArray(v)?v:typeof v==='object'?Object.keys(v):[])
const aliases=new Set(terms(lookup))
const colours=new Set(read(book,'palette.csv').trimEnd().split('\n').slice(1).map(line=>line.split(',')[0].split('.').at(-1)))
colours.add('gray')
const shapes=new Set(),sizes=new Set()
for(const line of read(book,'catalog.sop').split('\n')){
  const value=line.split('name="')[1]?.split('"')[0]
  if(line.includes('category="shape"'))shapes.add(value)
  if(line.includes('category="scale"'))sizes.add(value)
}
for(const key of ['colour','shape','size']){
  const table={colour:colours,shape:shapes,size:sizes}[key]
  for(const name of Object.keys(lookup[key]))table.add(name)
}
const args=process.argv.slice(2),neighbours=args[0]==='--neighbours'
if(neighbours)args.shift()
const subset=args.length>0
if(subset)assert(args[0]==='--accepted'&&args.length>1,'Expected --accepted and one or more ID files')
const admitted=new Set(),receipts=[]
function accept(item){
  if(typeof item==='string')admitted.add(item)
  else{
    if(item.accepted===false)return
    if(item.split)assert.equal(item.split,'train')
    const id=item.origin??item.id
    assert(typeof id==='string'&&id.length)
    admitted.add(id)
  }
}
for(const file of args.slice(1)){
  const raw=readFileSync(file),s=(file.endsWith('.gz')?gunzipSync(raw):raw).toString().trim()
  receipts.push(sha(raw))
  if(s.startsWith('['))for(const v of JSON.parse(s))accept(v)
  else if(s)for(const line of s.split('\n')){
    const t=line.trim()
    if(t)accept(t.startsWith('{')||t.startsWith('"')?JSON.parse(t):t)
  }
}
if(subset)assert(admitted.size>0)
const hit=(table,k,n=1)=>table[k]=(table[k]??0)+n
function close(a,b){
  if(a===b||Math.abs(a.length-b.length)>1)return false
  if(a.length>b.length)return close(b,a)
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  return a.slice(i+(a.length===b.length?1:0))===b.slice(i+1)
}
function shape(s){
  const words=s.split(' ')
  const digit=Array.from(s).some(c=>c>='0'&&c<='9')
  const mixed=words.some(w=>w.slice(1)!==w.slice(1).toLowerCase())
  return [words.length>1?'multiple':'single',digit?'digits':'noDigits',mixed?'internalCapitals':'other'].join('/')
}
function axis(){
  return {varying:0,constant:0,ties:0,min:0,max:0,midrank:{},sum:0}
}
function sample(){
  return {labels:new Set(),folded:new Set(),count:0,styles:{},collision:0,hasClosePeer:0,id:axis(),x:axis(),y:axis()}
}
function include(g,o){
  g.labels.add(o.name);g.folded.add(o.norm)
  g.count++;hit(g.styles,o.style)
  if(o.collision)g.collision++
  if(o.close)g.hasClosePeer++
  for(const k of ['id','x','y']){
    const a=g[k],{start,end,length,same}=o.ranks[k]
    if(same){a.constant++;continue}
    a.varying++
    if(start!==end)a.ties++
    if(start===0)a.min++
    if(end===length-1)a.max++
    const rank=(start+end)/2
    hit(a.midrank,1+rank)
    a.sum+=rank/(length-1)
  }
}
function finish(g){
  g.unique=g.labels.size
  g.uniqueFolded=g.folded.size
  delete g.labels
  delete g.folded
  for(const k of ['id','x','y']){
    const a=g[k]
    a.meanFraction=a.varying?Number((a.sum/a.varying).toFixed(6)):null
    delete a.sum
  }
}
const group=()=>({targets:sample(),distractors:sample()})
const byAction={},bySource={},totals=group()
const all=sample(),candidates=sample(),others=sample()
const seen=new Set(),parents=new Set()
const pairs={all:0,sameFolded:0,commonWord:0,oneEdit:0,close:0,betweenTargetAndDistractor:0}
const clashes={colour:0,shape:0,size:0,other:0,sameBoardColour:0,sameBoardShape:0,sameBoardSize:0}
const sourceHashes={},counts={}
const twins=new Map()
function noteTwin(row){
  const {source,design,arm,reshuffled,goal,hint,peer}=row.neighbour
  assert(seen.has(source))
  const g=(row.intents??[row])[goal]
  const h=g.hints[hint],label=h.features.label
  const selected=row.scene.objects.find(o=>o.id===h.objects[0])
  assert.equal(selected.label,label)
  const foil=row.scene.objects.find(o=>o.id===peer)
  assert(!row.hints.some(k=>k.objects.includes(peer)))
  const [a,b]=[label,foil.label].map(lower)
  assert.notEqual(a,b)
  switch(design){
    case 'oneEdit':assert(close(a,b));break
    case 'prefix':assert.equal(a.slice(0,5),b.slice(0,5));break
    case 'suffix':assert.equal(a.slice(-5),b.slice(-5));break
    case 'firstWord':assert.equal(a.split(' ')[0],b.split(' ')[0]);break
    case 'lastWord':assert.equal(a.split(' ')[1],b.split(' ')[1]);break
    default:assert.fail('Unknown design')
  }
  if(!twins.has(source))twins.set(source,[])
  const arms=twins.get(source)
  assert.equal(arms[arm],undefined)
  arms[arm]={design,reshuffled,action:g.intent.action,slot:h.slot,target:label,foil:foil.label,
    address:selected.id,location:[selected.x,selected.y],foilLocation:[foil.x,foil.y],
    keep:!subset||admitted.has(row.id)}
}
function pairStats(){
  const table={all:twins.size,neither:0,one:0,both:0,byDesign:{},byAction:{},bySlot:{},reshuffled:0}
  for(const [a,b] of twins.values()){
    for(const key of ['design','reshuffled','action','slot','target','foil'])assert.equal(a[key],b[key])
    assert.notEqual(a.address,b.address)
    assert.notDeepEqual(a.location,b.location)
    assert.deepEqual(a.location,b.foilLocation)
    assert.deepEqual(b.location,a.foilLocation)
    if(!a.keep&&!b.keep){table.neither++;continue}
    if(!a.keep||!b.keep){table.one++;continue}
    table.both++
    hit(table.byDesign,a.design)
    hit(table.byAction,a.action)
    hit(table.bySlot,a.slot)
    if(a.reshuffled)table.reshuffled++
  }
  return table
}
function processRow(row,stats){
  const goals=row.intents??[row]
  const labels=row.scene.objects.filter(o=>o.kind==='node')
  const classified=labels.map(o=>{
    const name=o.label,norm=lower(name)
    const ranks={}
    for(const k of ['id','x','y']){
      const position=p=>k==='id'?Number(p.id.slice(3)):p[k]
      const values=labels.map(position).sort((a,b)=>a-b)
      assert(values.every(Number.isFinite))
      ranks[k]={start:values.indexOf(position(o)),end:values.lastIndexOf(position(o)),
        length:values.length,same:values[0]===values.at(-1)}
    }
    if(colours.has(norm))clashes.colour++
    else if(shapes.has(norm))clashes.shape++
    else if(sizes.has(norm))clashes.size++
    else if(aliases.has(norm))clashes.other++
    if(labels.some(v=>v.colour===norm))clashes.sameBoardColour++
    if(labels.some(v=>v.shape===norm))clashes.sameBoardShape++
    if(labels.some(v=>v.size===norm))clashes.sameBoardSize++
    const collision=aliases.has(norm)||colours.has(norm)||shapes.has(norm)||sizes.has(norm)
    return {id:o.id,name,norm,style:shape(name),ranks,collision,close:false}
  })
  const roles=goals.map(goal=>{
    const valid=goal.hints.every(h=>h.status==='found'&&h.objects.length===1)
    const targets=new Set(valid?goal.hints.map(h=>h.objects[0]):[])
    for(const id of targets)assert(classified.some(o=>o.id===id))
    return {action:goal.intent.action,targets,valid}
  })
  const target=new Set(roles.flatMap(r=>[...r.targets]))
  const possible=new Set(goals.flatMap(g=>g.hints.flatMap(h=>h.objects)))
  const distractor=o=>!possible.has(o.id)&&target.size>0
  for(let i=0;i<classified.length;i++)for(let j=0;j<i;j++){
    const a=classified[i],b=classified[j]
    pairs.all++
    if(a.norm===b.norm)pairs.sameFolded++
    const common=a.norm.split(' ').some(w=>b.norm.split(' ').includes(w))
    const edit=close(a.norm,b.norm)
    if(common)pairs.commonWord++
    if(edit)pairs.oneEdit++
    if(common||edit){
      a.close=b.close=true
      pairs.close++
      if(target.has(a.id)&&distractor(b)||target.has(b.id)&&distractor(a))pairs.betweenTargetAndDistractor++
    }
  }
  stats.rows++
  if(target.size)stats.withTarget++
  for(const o of classified){
    include(all,o)
    const key=target.has(o.id)?'targets':distractor(o)?'distractors':null
    if(key){include(totals[key],o);include(stats[key],o)}
    else include(possible.has(o.id)?candidates:others,o)
  }
  for(const role of roles){
    const action=byAction[role.action]??={...group(),goals:0,uniqueGoals:0}
    action.goals++
    if(!role.valid)continue
    action.uniqueGoals++
    for(const o of classified){
      if(role.targets.has(o.id))include(action.targets,o)
      if(distractor(o))include(action.distractors,o)
    }
  }
  parents.add(row.parent)
  hit(counts,'rows')
}
for(const name of ['plans','compound','relative',...(neighbours?['neighbours']:[])]){
  const raw=gunzipSync(readFileSync(new URL(name+'.jsonl.gz',plans)))
  sourceHashes[name]=sha(raw)
  const text=raw.toString()
  if(name==='plans'||name==='compound'){
    const expected=JSON.parse(read(plans,'coverage.json'))[name==='plans'?'main':name]
    assert.equal(expected.hash,sourceHashes[name])
  }
  const stats=bySource[name]={...group(),rows:0,withTarget:0,total:0}
  for(const line of text.trimEnd().split('\n')){
    const r=JSON.parse(line)
    assert.equal(r.split,'train')
    assert(!seen.has(r.id))
    seen.add(r.id)
    if(name==='neighbours')noteTwin(r)
    stats.total++
    if(subset&&!admitted.has(r.id))continue
    processRow(r,stats)
  }
}
if(subset)assert.equal(counts.rows,admitted.size,'Each admitted ID must identify a source row')
for(const g of [...Object.values(bySource),...Object.values(byAction),totals]){
  finish(g.targets)
  finish(g.distractors)
}
const extensionCollisions=terms(reserved).filter(term=>all.folded.has(term))
for(const q of [all,candidates,others])finish(q)
assert.equal(all.count,totals.targets.count+totals.distractors.count+candidates.count+others.count)
const selection=subset?{phase:'admitted',receipts,origins:sha(JSON.stringify([...admitted].sort()))}:{phase:'planned'}
console.log(JSON.stringify({selection,sourceHashes,book:sha(read(book,'lookup.json')),counts:{...counts,parents:parents.size},
  all,...totals,candidates,others,pairs,clashes,extensionCollisions,bySource,byAction,
  ...(neighbours?{pairedOrigins:pairStats()}:{})},null,2))
