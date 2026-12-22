// Application of the training guard to the archived reference bindings.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {guard} from './guard.mjs'
import {findObjects} from '../../../wireVMTools/diagram/lookup.mjs'

const [folder]=process.argv.slice(2)
const dest='tests/lineage/simulation/relabel57/'
const sha=b=>createHash('sha256').update(b).digest('hex')
const source=readFileSync(join(folder,'references.jsonl'))
const report={referenceFile:sha(source),rows:0,bindings:0,strictConfirmed:0,flaggedRows:0,flaggedBindings:0,reasons:{}}
const rows=[]
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
  for(const line of source.toString().trimEnd().split('\n')){
    const {scene,focus,values,calls,say,i,index54,audit}=JSON.parse(line)
    const options=values.map(([query,text])=>({query,text}))
    const checks=guard(runtime.host,scene,focus,calls,options,say)
    const issues=[]
    for(const b of audit.bindings){
      const query=options.find(q=>q.query===b.query)
      assert(query)
      const result=findObjects(runtime.host,scene,query.text,focus)
      report.bindings++
      if(result.status==='found'&&result.objects.length===1&&result.objects[0]===b.id)report.strictConfirmed++
      const why=checks.reasons(b.id,b.query)
      if(!why.length)continue
      for(const key of why)report.reasons[key]=(report.reasons[key]??0)+1
      report.flaggedBindings++
      issues.push({lookup:b.lookup,query:b.query,object:b.id,why})
    }
    report.rows++
    report.flaggedRows+=Number(issues.length>0)
    rows.push({i,index54,message:sha(say),labels:audit.originalLabels,bindings:audit.bindings.length,issues})
  }
}finally{await runtime.lib.close()}
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
report.raw=sha(raw)
writeFileSync(dest+'exchanges.jsonl.gz',gzipSync(raw),{flag:'wx'})
writeFileSync(dest+'exchanges.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
