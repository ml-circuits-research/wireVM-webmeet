// Read the frozen training records only. Never call the model or the editor.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {hasher} from '../../../models/common/encoder.mjs'
import {root,digest,sha} from './selection.mjs'

const receipt=readFileSync(join(root,'tests/lineage/simulation/recover158/a/summary.json'))
assert.equal(sha(receipt),'37e8091d5554f63c49100ae2a74208c46538de7a1f2f2a2137ac93b579d19caa')
const doc=JSON.parse(receipt)
const base=join(root,doc.archive)
const head=readFileSync(join(base,'header.json'))
assert.equal(sha(head),doc.header)
const {config}=JSON.parse(head)
const choose=[hasher(config.bins)('control','choose')]
const read=(name,ref)=>{
  const body=readFileSync(join(base,name+'.jsonl.gz'))
  assert.equal(sha(body),ref.compressed)
  const bytes=gunzipSync(body)
  assert.equal(sha(bytes),ref.raw)
  const rows=bytes.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(rows.length,ref.lines)
  return rows
}
const attempts=read('attempts',doc.rows)
const pairs=read('matched',doc.physical)
const symbols=r=>r.ids.map(k=>r.symbols[k])
const markers=r=>symbols(r).flatMap((s,i)=>JSON.parse(s)[1].length===1?[i]:[])

test('only both verified twins enter both physical arms',()=>{
  const seen=new Set()
  for(const {id,original,recovery} of pairs){
    const key=id+'/'+original.kind
    assert(!seen.has(key))
    seen.add(key)
    assert.equal(original.kind,recovery.kind)
    const trials=attempts.filter(a=>a.id===id&&a.kind===original.kind&&a.arm!=='control')
    assert.equal(trials.length,2)
    for(const [i,item] of [original,recovery].entries()){
      const p=trials[i].proof
      assert.equal(digest(item),p.physical)
      assert(p.complete&&p.correct&&p.stop)
      assert.equal(p.split,'train')
      if(i)assert.equal(p.fact.status,'missing')
      assert.deepEqual(p.board,trials[0].proof.board)
    }
  }
  for(const {id} of pairs)assert(seen.has(id+'/edit')&&seen.has(id+'/remark'))
  assert.equal(seen.size,176)
})

test('an inserted lookup keeps the complete input and first marker with no supervised lookup',()=>{
  for(const {original,recovery} of pairs){
    const a=original.record,b=recovery.record
    const [first,last]=markers(a)
    assert.deepEqual(markers(a),[first,last])
    assert.deepEqual(markers(b),[first,first+3,last+3])
    assert.deepEqual(JSON.parse(symbols(b)[first])[1],choose)
    assert.deepEqual(symbols(b).slice(0,first+1),symbols(a).slice(0,first+1))
    assert.deepEqual(b.gold.map(t=>t[1]),[first+3,last+3])
    assert.deepEqual(b.gold.map(t=>t.slice(2)),a.gold.map(t=>t.slice(2)))
    assert.equal(config.ops[b.gold[0][2]],original.kind==='edit'?'tool.draw-node':'tool.dialog-reply')
    assert.equal(b.gold[1][2],0)
    assert(!b.gold.some(t=>config.ops[t[2]]==='tool.draw-find'))
  }
})

test('the non-missing, failed and alternative-hint attempts remain in the archive',()=>{
  const main=attempts.filter(r=>r.arm==='exact')
  assert.equal(main.filter(t=>t.proof.fact.status==='found').length,2)
  assert.equal(main.filter(t=>t.proof.fact.status==='ambiguous').length,2)
  assert.equal(main.filter(t=>!t.proof.correct).length,2)
  assert.equal(attempts.filter(t=>t.arm==='control').length,412)
})
