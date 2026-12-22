// Training data diagnostics only. An unassigned axis is missing information.
import {join} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {digest} from '../../interview/sol.mjs'
import {order,lengthSummary} from './answers.mjs'
import {base,roster} from './write.mjs'
const [batch,mode]=process.argv.slice(2)
const folder=join(base,batch)
const {rows,failed,recovered}=await order(folder)
const raw=await readFile(join(folder,'blind/scores.jsonl'))
const labels=raw.toString().trimEnd().split('\n').map(JSON.parse)
assert.equal(labels.length,rows.length)
const report={batch,split:'train',policyDecisions:false,answers:rows.length,failed,recovered,
  reader:digest(raw),lengths:lengthSummary(rows),assigned:{},unassigned:{},secondary:{},byLength:{},byVisitor:{}}
const inc=(table,k)=>table[k]=(table[k]??0)+1
for(const [i,r] of rows.entries()){
  const label=labels[i]
  assert(i===label.i&&label.key===digest(JSON.stringify([r.question,r.reply])))
  const {reference}=roster.find(v=>v.id===r.visitor)
  const intended=reference[r.id]
  const primary=label.scores?.[0]
  if(primary)assert.equal(primary[0],r.id)
  const score=primary?.[1]
  const agrees=(axis,value)=>(value-3)*(reference[axis]-3)>0
  const result=label.failed?'readError':intended?(score==null?'missed':agrees(r.id,score)?'matched':'opposite'):
    score==null?'noDirection':'unexpected'
  inc(intended?report.assigned:report.unassigned,result)
  inc(report.byLength[r.length]??={},result)
  inc(report.byVisitor[r.visitor]??={},result)
  for(const [axis,value] of label.scores?.slice(1)??[]){
    const result=!reference[axis]?'unexpected':agrees(axis,value)?'matched':'opposite'
    inc(report.secondary,result)
  }
}
const path=join(folder,'coverage.json')
const text=JSON.stringify(report,null,2)+'\n'
if(mode==='write')await writeFile(path,text,{flag:'wx'})
else assert.equal(await readFile(path,'utf8'),text)
console.log(report.assigned,report.unassigned,report.secondary)
