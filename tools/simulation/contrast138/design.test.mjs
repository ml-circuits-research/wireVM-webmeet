// No teacher, learned model, message, or release data is generated here.
// CONTRAST138_DRY may point to a completed typed-witness directory.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {allocateFamilies,design,schedule,fold,packets,categories,operations,kinds} from './design.mjs'
import {validateDraft} from './verify.mjs'
import {checkPair,drawing,inventory} from './inventory.mjs'
import {publicBrief} from './assign.mjs'

function themes(){
  const needs={development:69,train:230},pool=[]
  for(let i=0;pool.length<299;i++){
    const family='dry-'+i
    if(needs[fold(family)]===0)continue
    needs[fold(family)]--
    pool.push({family,split:'train',setting:'Topic '+i,
      labels:Array.from({length:8},(_,j)=>'Fixture '+i+'-'+j)})
  }
  return pool
}
const slots=allocateFamilies(themes())

test('writer, pair, category, order and family coverage are independent of witness acceptance',()=>{
  const writers=[[],[],[]],exposure=new Map(),all=[]
  for(const [i,packet] of slots.entries()){
    const recipe=schedule(i)
    assert.deepEqual(packet.map(({pair,indices,spec})=>({pair,indices,spec})),recipe)
    assert.equal(packet.length,50)
    assert.deepEqual(packet.flatMap(q=>q.indices).sort((a,b)=>a-b),Array.from({length:100},(_,j)=>i*100+j))
    const owners=packet.flatMap(q=>kinds.map(k=>q[k].family))
    assert.equal(new Set(owners).size,100)
    for(const k of owners)exposure.set(k,1+(exposure.get(k)??0))
    for(const q of packet){
      assert.equal(fold(q.edit.family),q.spec.fold)
      assert.equal(fold(q.remark.family),q.spec.fold)
      writers[i%3].push(q.spec)
      all.push(q.spec)
    }
  }
  assert.equal(slots.length,packets)
  assert.equal(exposure.size,299)
  assert.deepEqual(new Set(exposure.values()),new Set([20,21]))
  for(const group of writers){
    for(const key of categories)assert.equal(group.filter(q=>q.category===key).length,250)
    for(const key of ['O0','V0','O1','V1'])assert.equal(group.filter(q=>q.cell===key).length,250)
    assert.equal(group.filter(q=>q.hypotheticalQuestion).length,125)
    assert.equal(group.filter(q=>q.unrelatedNegation).length,250)
    assert.equal(group.filter(q=>q.aside==='none').length,500)
  }
  for(const op of operations)for(const category of categories){
    const cells=all.filter(q=>q.op===op&&q.category===category)
    assert.equal(cells.length,125)
    for(const f of ['train','development'])for(const mode of ['name','shape','colour','left','right'])
      assert(cells.some(q=>q.fold===f&&q.subject===mode))
  }
})

test('each twin uses an independent board and matches ordered anchors and source ownership',()=>{
  const scenes=new Set(),keys=new Set()
  for(const pair of slots.flat()){
    const drafts=design(pair,0)
    checkPair(pair,drafts)
    for(const p of drafts){
      validateDraft(p)
      scenes.add(drawing(p.scene))
      keys.add(p.program)
      assert.equal(p.focus==='',p.spec.focus==='none')
      assert.equal(p.intent.calls.at(-1).type==='tool.dialog-reply',p.kind==='remark')
      if(p.kind==='edit'&&p.operation==='arrow'){
        const [from,to]=p.goal.references.map(r=>r.object)
        assert.deepEqual(p.intent.calls.at(-1).args,{from,to})
        assert.notEqual(from,to)
        assert.deepEqual(p.intent.hints.map(h=>h.phrase),p.mention)
      }
    }
  }
  assert.equal(scenes.size,6000)
  assert.equal(keys.size,6000)
})

test('swapped endpoints and duplicated boards fail before a writer can be assigned',()=>{
  const pair=slots[0].find(p=>p.spec.op==='arrow')
  const [a,b]=design(pair,0)
  assert.throws(()=>checkPair(pair,[a,{...b,scene:a.scene}]))
  const c=structuredClone(a)
  const {from,to}=c.intent.calls.at(-1).args
  c.intent.calls.at(-1).args={from:to,to:from}
  assert.throws(()=>validateDraft(c))
  assert.throws(()=>checkPair(pair,[a,{...b,mention:b.mention.toReversed()}]))
  const reverse=structuredClone(a.scene)
  reverse.objects.reverse()
  assert.equal(drawing(a.scene),drawing(reverse))
})

const path=process.env.CONTRAST138_DRY
if(path)test('recorded editor witnesses give clean role-correct author cards for every operation',()=>{
  const raw=f=>readFileSync(join(resolve(path),f))
  const manifest=JSON.parse(raw('manifest.json'))
  for(const [k,v] of Object.entries(manifest.files))assert.equal(checksum(raw(k)),v)
  const rows=key=>gunzipSync(raw(key+'.jsonl.gz')).toString().trim().split('\n').filter(Boolean).map(JSON.parse)
  const plans=rows('plans'),authors=new Map(),ops=new Set()
  assert.equal(digest(gunzipSync(raw('plans.jsonl.gz')).toString()),JSON.parse(raw(manifest.preview?'preview.json':'allocation.json')).sha256)
  const output=inventory(plans,rows('attempts'),JSON.parse(raw('roster.json')))
  assert.deepEqual(output.summary,manifest.summary)
  for(const [i,p] of plans.entries()){
    const b=publicBrief(p,i%100)
    const expected=p.operation==='arrow'?['from','to']:['target','newValue']
    if(p.orderCell.startsWith('V'))expected.reverse()
    assert.equal(b.key,i%100)
    assert.equal(b.kind==='command',p.kind==='edit')
    assert.deepEqual(b.spans.flatMap(q=>Object.keys(q)),expected)
    assert.deepEqual(b.spans.flatMap(q=>Object.values(q)),p.mention)
    assert.equal(b.opening,p.spec.aside)
    assert.deepEqual(Object.keys(b).sort(),['change','key','kind','opening','spans','topic','voice'])
    const content=[b.change,b.spans,b.voice,b.opening]
    if(authors.has(p.pair))assert.deepEqual(authors.get(p.pair),content)
    else authors.set(p.pair,content)
    ops.add(p.operation)
  }
  assert.equal(authors.size,plans.length/2)
  assert.deepEqual(ops,new Set(operations))
})
