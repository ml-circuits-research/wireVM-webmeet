// Verify that every assignment has a full execution proof. Include all
// prior failures and reused immutable results with their source hashes.
import assert from 'node:assert/strict'
import {gunzipSync,gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest,file} from '../backward31/core.mjs'

const [src,...stages]=process.argv.slice(2)
const dest=file('../interleave88')
function save(name,bytes){
  const path=join(dest,name)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  assert(readFileSync(path).equals(Buffer.from(bytes)))
}
mkdirSync(join(dest,'checks'),{recursive:true})
const meta=JSON.parse(readFileSync(join(src,'candidates.json')))
const body=gunzipSync(readFileSync(join(src,'candidates.jsonl.gz'))).toString()
assert.equal(meta.sha256,digest(body))
const items=body.trimEnd().split('\n').map(JSON.parse)
const results=new Map(),ledger={}
for(const round of stages){
  const history=ledger[round]=[]
  for(let lane=0;lane<6;lane++){
    const path=join(src,round,String(lane))
    const summary=JSON.parse(readFileSync(path+'.json'))
    const raw=readFileSync(path+'.jsonl.gz')
    const text=gunzipSync(raw).toString()
    assert.equal(summary.raw,digest(text))
    assert.equal(summary.source,meta.sha256)
    assert.equal(summary.stride,6)
    history.push(summary)
    let carried=0,verified=0
    for(const [k,line] of text.trimEnd().split('\n').entries()){
      const row=JSON.parse(line),i=lane+6*k
      assert.equal(row.i,i)
      assert.equal(row.id,items[i].id)
      assert.equal(row.key,items[i].key)
      if(results.get(i)?.verified){
        assert.deepEqual(results.get(i),row)
        carried++
      }
      if(row.verified)verified++
      results.set(i,row)
    }
    assert.equal(carried,summary.inherited)
    assert.equal(verified,summary.verified)
    save('checks/'+round+'-'+lane+'.jsonl.gz',raw)
  }
}
assert.equal(results.size,meta.count)
const approved=items.map((p,i)=>{
  const t=results.get(i)
  assert(t.verified,p.id)
  return JSON.stringify({...p,verified:true,proof:t.proof})+'\n'
}).join('')
const summary={...meta,candidates:meta.sha256,sha256:digest(approved),ledger}
save('plans.jsonl.gz',gzipSync(approved,{level:6}))
save('allocation.json',JSON.stringify(summary)+'\n')
console.log(meta.count,'verified',summary.sha256)
