// Mechanical typed witness census. No user text, language model or policy weights.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {digest} from '../backward31/core.mjs'
import {enumerate,width,contract,lineage} from './menu.mjs'
import {specimen} from './world.mjs'
import {builder} from './builder.mjs'

const out=process.argv[2]?resolve(process.argv[2]):new URL('drawPlans38/',lineage).pathname
mkdirSync(out,{recursive:true})
const save=(name,data,z=false)=>{
  const path=resolve(out,name)
  const source=Array.isArray(data)?data.map(x=>JSON.stringify(x)).join('\n')+'\n':JSON.stringify(data,null,2)+'\n'
  if(!existsSync(path))writeFileSync(path,z?gzipSync(source,{level:9}):source,{flag:'wx'})
  const read=readFileSync(path)
  assert.equal(digest((z?gunzipSync(read):read).toString()),digest(source),name)
  return digest(source)
}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const {witness}=builder(runtime)
const c=runtime.host
const count=(a,k,n=1)=>a[k]=(a[k]??0)+n
try{
  const census=enumerate(c)
  const frozen=save('plans.jsonl',census)
  const ledger=[],entries=[],seen=new Set(),outcomes={},operations={}
  const aggregate={}
  for(const row of census){
    const worlds=[],errors={},forms={}
    const attempts=Array.from({length:row.constraint?0:width},(_,i)=>i)
    for(const i of attempts){
      const item=witness(specimen(c,row,i),row)
      // Retain an overlapping placement, then try the same writing brief on one new world.
      if(i<width&&row.op==='tool.draw-place'&&item.direct.failed==='finish')attempts.push(i+width)
      const stamp=digest(item.scene)
      assert(!seen.has(stamp))
      seen.add(stamp)
      worlds.push({id:item.id,form:item.form,scene:stamp})
      for(const [style,t] of [['direct',item.direct],['composed',item.composed]]){
        if(t&&!t.ok)count(errors,style+'/'+t.failed+'/'+t.reason)
      }
      entries.push(item)
      count(forms,item.form)
      count(outcomes,item.form)
      count(operations[row.op]??={},item.form)
    }
    const valid=worlds.filter(w=>w.form!=='rejected').length
    const disposition=row.constraint?'abstract':valid===width?'complete':valid?'partial':'rejected'
    count(aggregate,disposition)
    ledger.push({...row,worlds,valid,forms,disposition,errors})
    if(ledger.length%100===0)console.log(ledger.length,entries.length,outcomes)
  }
  const rows=save('rows.jsonl',ledger),witnesses=save('witnesses.jsonl.gz',entries,true)
  const keys=[...new Set(census.map(r=>r.key))]
  const typed=keys.map(key=>{
    const members=ledger.filter(r=>r.key===key)
    const valid=members.reduce((n,r)=>n+r.valid,0)
    return {key,op:members[0].op,rows:members.length,worlds:members.reduce((n,r)=>n+r.worlds.length,0),
      valid,solo:members.reduce((n,r)=>n+(r.forms.single??0),0),constraint:members[0].constraint}
  })
  const summary={contract,frozen,width,rows,witnesses,operations,signatures:keys.length,
    supported:typed.filter(t=>t.valid>0).length,facets:ledger.length,aggregate,worlds:entries.length,outcomes,typed}
  save('summary.json',summary)
  console.log(summary.signatures,summary.supported,summary.aggregate,summary.outcomes)
}finally{await runtime.lib.close()}
