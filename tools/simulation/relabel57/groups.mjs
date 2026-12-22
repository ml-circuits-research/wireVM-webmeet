// Training-only reconstruction of review 62 strata, before scoring any repairs.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import defaults from '../../../wireVMTools/diagram/lookup-book.mjs'

const path='tests/lineage/simulation/'
const read=p=>JSON.parse(readFileSync(p))
const original=read(path+'relabel54/schedule.json')
const fixed=new Map(gunzipSync(readFileSync('../sop-llm-dataset/datasets/common/simulation/batches/relabel57/repairs.jsonl.gz'))
  .toString().trimEnd().split('\n').map(JSON.parse).map(r=>[r.key+':'+r.i,r]))
const selected=new Set()
for(const [key,r] of Object.entries(original.ledger)){
  if(key==='exchanges-v1'||!r.omitted)continue
  const [kind,tag]=r.selected.split('/')
  const raw=gunzipSync(readFileSync(path+'relabel54/'+(kind==='bound54'?'bound':'nominal')+'/'+tag+'.jsonl.gz'))
  for(const row of raw.toString().trimEnd().split('\n').map(JSON.parse)){
    if(row.reason==='no unique offered description')selected.add(key+':'+row.i)
  }
}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
  const {book,ink}=runtime.host
  const terms=new Set([book.scale,book.shape,ink,...Object.values(defaults)].flatMap(v=>Array.isArray(v)?v:Object.keys(v)))
  const norm=s=>s.toLowerCase().trim().replace(/\s+/gu,' ')
  const report={rows:selected.size,groups:{}}
  for(const r of readFileSync(join(process.argv[2],'omitted.jsonl'),'utf8').trimEnd().split('\n').map(JSON.parse)){
    const id=r.key+':'+r.i
    if(!selected.delete(id))continue
    const args=new Set(r.calls.flatMap(c=>Object.values(c.args)))
    const targets=r.scene.objects.filter(o=>args.has(o.id))
    const said=o=>!!o.label&&new RegExp('\\b'+norm(o.label).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','u').test(norm(r.say))
    const key=targets.some(o=>terms.has(norm(o.label))&&said(o))?'label':
      targets.some(o=>o.id===r.focus&&!said(o))?'selection':'other'
    const stat=report.groups[key]??={rows:0,recovered:0}
    stat.rows++
    if(fixed.get(id).plan)stat.recovered++
  }
  assert(!selected.size)
  console.log(report)
  writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}finally{await runtime.lib.close()}
