import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file} from '../backward31/core.mjs'
import {modes,focused} from '../pairs96/enumerate.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {campaigns,fold,operations,quota,packets,schedule,top} from './design.mjs'
import {allocate,publicBrief} from './assign.mjs'
import {validatePlan} from './verify.mjs'

test('120 packets balance the four cells in each operation for all writers',()=>{
  const endpoints=new Map()
  const assigned=campaigns.map(()=>[])
  for(let i=0;i<packets;i++){
    const rows=schedule(i)
    assert.deepEqual(rows,schedule(i))
    assert.equal(rows.length,100)
    assigned[i%3].push(...rows)
    const edits=rows.filter(r=>r.kind==='edit')
    for(const [cell,n] of Object.entries(quota)){
      assert.equal(rows.filter(r=>r.cell===cell&&r.kind==='remark').length,1)
      for(const op of operations){
        const selected=edits.filter(r=>r.cell===cell&&r.op===op)
        assert.equal(selected.length,n)
        for(const r of selected){
          if(op==='grow'||op==='shrink')assert(r.anchor&&r.action==='scale')
          else assert.equal(r.anchor,null)
          if(op==='arrow'){
            const k=[cell,r.subject,r.destination].join('/')
            endpoints.set(k,(endpoints.get(k)??0)+1)
          }
        }
      }
    }
  }
  assert.equal(endpoints.size,240)
  for(const [cell,n] of Object.entries(quota)){
    for(const a of modes)for(const b of modes){
      assert.equal(endpoints.get([cell,a,b].join('/')),focused(a)&&focused(b)?undefined:2*n)
    }
  }
  for(const rows of assigned){
    assert.equal(rows.length,4000)
    for(const op of operations)for(const [cell,n] of Object.entries(quota)){
      const subset=rows.filter(r=>r.op===op&&r.cell===cell)
      assert.equal(subset.filter(r=>r.kind==='remark').length,5)
      const edits=subset.filter(r=>r.kind==='edit')
      assert.equal(edits.length,n*40)
      assert.deepEqual(new Set(edits.map(r=>r.subject)),new Set(modes))
    }
  }
})

const dir=process.env.RECTANGLE108_READ
test('archived terminals, folds, public cards and author order',{skip:!dir},()=>{
  const folder=dir==='full'?file(top):dir
  const read=name=>readFileSync(join(folder,name))
  const manifest=JSON.parse(read('manifest.json'))
  assert.equal(manifest.preview,dir!=='full')
  for(const [name,hash] of Object.entries(manifest.files))assert.equal(checksum(read(name)),hash)
  const roster=JSON.parse(read('roster.json'))
  const proof=JSON.parse(read(manifest.preview?'preview.json':'allocation.json'))
  const bytes=gunzipSync(read('plans.jsonl.gz')).toString()
  assert.equal(digest(bytes),proof.sha256)
  const plans=bytes.trimEnd().split('\n').map(JSON.parse)
  assert.equal(plans.length,dir==='full'?12000:100)
  const reserved=new Set(roster.locks.excludedParents)
  const train=new Set(),development=new Set()
  const worlds=new Set(),programs=new Set(),semantics=new Set()
  for(const [index,p] of plans.entries()){
    assert(!reserved.has(p.family))
    assert.equal(fold(p.family),p.fold)
    if(p.fold==='train')train.add(p.family)
    else development.add(p.family)
    assert.equal(validatePlan(p),true)
    worlds.add(digest(p.scene))
    semantics.add(p.semantic)
    programs.add(p.key)
    const brief=publicBrief(p,index%100)
    const [a,b]=brief.spans.map(s=>Object.keys(s)[0])
    assert.equal(brief.aside,p.orderCell[1]==='1')
    assert.deepEqual(brief.spans.map(item=>Object.values(item)[0]),p.mention)
    assert.deepEqual([a,b],p.orderCell[0]==='V'?
      (p.operation==='arrow'?['to','from']:[p.spec.anchor?'changePhrase':'newValue','target']):
      (p.operation==='arrow'?['from','to']:['target',p.spec.anchor?'changePhrase':'newValue']))
    for(const field of ['id','family','program','trail','focus','proof','fold','orderCell','spec']){
      assert(!Object.hasOwn(brief,field))
    }
    const [{calls,effect,proof:w}]=p.trail
    if(p.kind==='remark'){
      assert.equal(effect,w.transactionBefore)
      assert.equal(calls.length,1)
      assert.equal(calls[0].type,'tool.dialog-reply')
      assert.equal(w.delta,null)
    }else{
      assert.notEqual(effect,w.transactionBefore)
      if(p.operation==='arrow'){
        const [from,to]=p.goal.references.map(r=>r.object)
        assert.deepEqual(calls.at(-1).args,{from,to})
        assert.deepEqual(w.outcomes.map(v=>v.objects[0]),p.orderCell[0]==='O'?[from,to]:[to,from])
      }
    }
  }
  for(const f of train)assert(!development.has(f))
  for(const set of [worlds,programs,semantics])assert.equal(set.size,plans.length)
  if(dir==='full'){
    assert.equal(train.size,230)
    assert.equal(development.size,69)
    const {assignments,order,batches}=allocate(plans,new Set(roster.eligible))
    const parsed=name=>read(name).toString().trimEnd().split('\n').map(JSON.parse)
    assert.deepEqual(assignments,parsed('assignments.jsonl'))
    assert.deepEqual(order,parsed('order.jsonl'))
    for(const k of campaigns)assert.equal(batches[k].length,40)
  }
})
