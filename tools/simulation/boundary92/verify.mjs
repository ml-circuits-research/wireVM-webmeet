// Compare all held decisions and logits, including mistakes, with the fit.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {score} from './project.mjs'
const root=new URL('../../../',import.meta.url)
const read=p=>readFileSync(new URL(p,root))
const dir='tests/lineage/simulation/boundary92/'
const fit=JSON.parse(read(dir+'fit.json'))
const rows=(p,digest)=>{
  const b=read(p)
  assert.equal(createHash('sha256').update(b).digest('hex'),digest)
  return gunzipSync(b).toString().trimEnd().split('\n')
}
const tests=rows(dir+'held.jsonl.gz',fit.scores)
let checked=0,discrepancies=0,peak=0
for(const line of rows('runs/boundary92/rows.jsonl.gz',JSON.parse(read(dir+'inputs.json')).raw)){
  const {fold,episode,pairs}=JSON.parse(line)
  if(fold)continue
  for(const [i,pair] of pairs.entries()){
    const t=JSON.parse(tests[checked++])
    assert.equal(episode,t.episode)
    assert.equal(i,t.index)
    const [a,b]=score(pair)
    const [x,y]=t.logits[fit.choice]
    peak=Math.max(peak,Math.abs(a-x),Math.abs(b-y))
    if((a<b)!==(x<y))discrepancies++
  }
}
console.log(JSON.stringify({checked,discrepancies,peak}))
assert.equal(checked,fit.internal)
assert.equal(discrepancies,0)
