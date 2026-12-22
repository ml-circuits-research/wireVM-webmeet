// Training only. Paired executor audit of *every* previously empty relative
// plan. No reader calls for the question. Reuse its original SOP verbatim.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {digest} from '../backward31/core.mjs'
import {replay} from './replay-plan.mjs'

const dir=new URL('../../../tests/lineage/simulation/lookup41/balanced45/',import.meta.url)
const data=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/lookup41/',import.meta.url)
const read=(root,name)=>gunzipSync(readFileSync(new URL(name+'.jsonl.gz',root))).toString().trimEnd().split('\n').map(JSON.parse)
const empty=new Set(read(dir,'coverage').filter(r=>r.plan.startsWith('relative/')&&!r.opus.rows&&!r.agent.rows&&!r.synthetic.rows).map(r=>r.plan.slice(9)))
assert.equal(empty.size,518)
const history=JSON.parse(readFileSync(new URL('gaps.json',dir))).totals.empty
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const fresh={...active,host:{...active.host,valueProjection:'connected-nominals-v2'}}
const output=[]
const reasons={},authors={},plans=new Set()
async function check(engine,p,r){
  if(!r.syntax)return {error:'No archived reading'}
  const record={}
  try{await replay(engine,p,record,r.syntax)}
  catch(e){return {error:e.message.slice(0,160)}}
  return {calls:record.calls,hits:record.hits,after:digest(record.after),reply:record.reply,replySyntax:digest(record.replySyntax)}
}
try{
  for(const [source,parts] of [['relative',['opus','0-1']],['relative45',['opus']]]){
    const all=new Map(read(data,source).map(row=>[row.id,row]))
    for(const part of parts)for(const r of read(data,'receipts/'+source+'-'+part)){
      if(!empty.has(r.parent))continue
      const p=all.get(r.origin)
      assert(!r.accepted&&p.parent===r.parent&&p.split==='train')
      const control=await check(active,p,r)
      assert(control.error,'Original rejected receipt unexpectedly passed '+r.id)
      const result=await check(fresh,p,r)
      const key=result.error?.split('"')[0].slice(0,50)??'replayed'
      reasons[key]=(reasons[key]??0)+1
      const group=authors[r.writer]??={attempts:0,passed:0}
      group.attempts++
      if(!result.error){plans.add(p.parent);group.passed++}
      output.push({id:r.id,parent:p.parent,writer:r.writer,archive:source+'-'+part,syntax:r.syntax?digest(r.syntax):null,control,...result})
      if(output.length%250===0)console.log(output.length,plans.size)
    }
  }
}finally{await active.lib.close();await closeReader()}
assert.equal(output.length,history.rows)
const raw=output.map(r=>JSON.stringify(r)+'\n').join('')
const stats={original:empty.size,represented:plans.size,rows:output.length,authors,reasons,sha256:digest(raw)}
for(const [file,bytes] of [['connected.jsonl.gz',gzipSync(raw)],['connected.json',Buffer.from(JSON.stringify(stats,null,2)+'\n')]]){
  const path=new URL(file,dir)
  if(existsSync(path))assert.deepEqual(readFileSync(path),bytes)
  else writeFileSync(path,bytes,{flag:'wx'})
}
console.log(stats)
