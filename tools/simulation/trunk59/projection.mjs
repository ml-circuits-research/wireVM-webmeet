// Count actual changes in the offered values of previously encoded lookup training rows.
// Join by original row ID and exact SOP hash. This does not run a policy or label text.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {perception,get} from '../../../wireVMTools/common/wires.mjs'
const root=new URL('../../../',import.meta.url)
const sources=new URL('../sop-llm-dataset/datasets/common/simulation/batches/lookup41/receipts/',root)
const dest=new URL('tests/lineage/simulation/trunk59/',root)
const schedule=JSON.parse(readFileSync(new URL('schedule.json',dest)))
const sha=x=>createHash('sha256').update(x).digest('hex')
const parse=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const selected=new Map()
let rebuilt=0,openings=0,oldKnowledge=[]
for(const [name,batch] of Object.entries(schedule.sources)){
  const data=readFileSync(new URL('runs/'+name+'/input4.jsonl',root))
  assert.equal(sha(data),batch.trace)
  if(!batch.rows)continue
  if(name.includes('lookup41-')){
    for(const r of parse(data)){
      assert(!selected.has(r.id))
      selected.set(r.id,r.input)
    }
  }else if(name.includes('bound54-exchanges-v1')){
    rebuilt+=parse(data).filter(r=>r.corrected||r.liveOpening).length
  }else if(name.includes('/changed-')){
    rebuilt+=batch.rows
    for(const row of parse(data))if(row.key==='conversationPlans38/knowledge'){
      assert.equal(row.origin,'opening')
      openings++
      oldKnowledge.push(row.id)
    }
  }
}
const old=readFileSync(new URL('runs/conversationPlans38/knowledge/input4.jsonl',root))
const parent=JSON.parse(readFileSync(new URL('../relabel54/schedule.json',dest)))
assert.equal(sha(old),parent.sources['conversationPlans38/knowledge'].trace)
assert.deepEqual(oldKnowledge.sort(),parse(old).map(r=>r.id).sort())
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const records=[],hashes={}
try{
  for(const name of readdirSync(sources).filter(f=>f.endsWith('.jsonl.gz')).sort()){
    const bytes=readFileSync(new URL(name,sources))
    hashes[name]=sha(bytes)
    for(const row of parse(gunzipSync(bytes))){
      if(!selected.has(row.id)||!row.syntax||selected.get(row.id)!==sha(JSON.stringify(row.syntax)))continue
      const syntax=sentences(row.syntax)
      const offer=nominalSpans=>perception({...runtime.host,nominalSpans},syntax,0).filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
      const original=offer(false),expanded=offer(true)
      const added=expanded.filter(s=>!original.includes(s))
      if(added.length)records.push({name,id:row.id,added})
      selected.delete(row.id)
    }
  }
}finally{await runtime.lib.close()}
const total=Object.entries(schedule.sources).filter(([name])=>name.includes('lookup41-')).reduce((n,[,r])=>n+r.rows,0)
const raw=records.map(r=>JSON.stringify(r)+'\n').join('')
const summary={scheduled:schedule.rows,rebuiltWithSpans:rebuilt,knowledgeOpenersMoved:openings,
  originalLookupRows:total,joined:total-selected.size,unmatched:[...selected.keys()],extraOptions:records.length,raw:sha(raw),hashes}
console.log(summary.scheduled,rebuilt,openings,total,selected.size,records.length)
writeFileSync(new URL('projection.json',dest),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
writeFileSync(new URL('projection.jsonl.gz',dest),gzipSync(raw),{flag:'wx'})
