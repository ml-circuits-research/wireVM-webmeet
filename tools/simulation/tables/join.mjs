// Commit training labels after comparing the blind reading to the private sheet.
// Missing directions, dissent and unreliable quotations stay explicit in the ledger.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {base,roster} from './write.mjs'
import {order,lengthSummary} from './answers.mjs'
import {digest} from '../../interview/sol.mjs'
import {propose} from '../../interview/observations.mjs'
import release from '../../../../nlu-demo/docs/build/manifest.mjs'
const hash=value=>digest(JSON.stringify(value))
const [batch,mode]=process.argv.slice(2)
assert(/^[a-z0-9-]+$/.test(batch)&&['write','verify'].includes(mode))
const folder=join(base,batch)
const lines=async file=>(await readFile(join(folder,file),'utf8')).trimEnd().split('\n').map(JSON.parse)
const json=async file=>JSON.parse(await readFile(join(folder,file)))
const {rows,failed}=await order(folder)
assert.equal(failed.length,0)
const readings=(await readdir(folder)).filter(k=>/^syntax-\d+-of-\d+\.jsonl$/.test(k))
const syntax=(await Promise.all(readings.map(lines))).flat().sort((a,b)=>a.i-b.i)
const labels=await lines('blind/scores.jsonl')
const inputs=rows.map(({question,reply,id})=>({question,reply,id}))
const reader=(await json('blind/rate.job.json'))
assert.equal(reader.input,hash(inputs))
assert.equal(reader.model,'gpt-6.2-sol')
assert.equal(labels.length,rows.length)
assert.equal(syntax.length,rows.length)
const groups={},evidence=[],report={proposals:0,primary:{},secondary:{},byLength:{},byVisitor:{},
  reader:reader.id,inputs:reader.input,syntaxFailures:0,failedLabels:0,invalidCitations:0,lengths:lengthSummary(rows)}
const inc=(o,k)=>o[k]=(o[k]??0)+1
for(const [i,row] of rows.entries()){
  const {visitor,id,question,reply,extra}=row
  const v=roster.find(v=>v.id===visitor)
  const read=syntax[i],label=labels[i]
  assert(i===read.i&&i===label.i)
  assert.equal(read.reader,release.files['nlu/rvss.zip'].sha256)
  assert.equal(digest(reply),read.input)
  assert.equal(hash([question,reply]),label.key)
  const ratings=[],claims=[]
  const record={id,question,reply,syntax:read.syntax,ratings,complete:!label.failed&&!!read.syntax}
  ;(groups[visitor]??=[]).push(record)
  evidence.push({visitor,id,i,extra,claims})
  const primary=v.reference[id],conflict=(k,s)=>Math.sign(v.reference[k]-3)!==Math.sign(s-3)
  if(!read.syntax)report.syntaxFailures++
  if(label.failed)report.failedLabels++
  if(label.scores)assert.equal(label.scores[0][0],id)
  const score=label.scores?.[0]?.[1]
  const outcome=label.failed?'failed':primary?(score==null?'missed':conflict(id,score)?'opposite':'correct'):
    (score==null?'neutral':'spurious')
  inc(report.primary,outcome)
  inc(report.byLength[row.length]??={},outcome)
  inc(report.byVisitor[visitor]??={},outcome)
  for(const [k,s,word,stated] of label.scores??[]){
    const ref=v.reference[k]
    const reason=s==null?'unknown':!ref?'absent':conflict(k,s)?'opposite':'confirmed'
    const item={axis:k,reason,hint:extra.includes(k)}
    claims.push(item)
    if(k!==id)inc(report.secondary,reason)
    if(reason==='opposite')record.complete=false
    if(reason!=='confirmed'||!read.syntax)continue
    // Confirm direction. Do not copy an intensity that only the author sees.
    const value=3+Math.sign(s-3)*Math.min(Math.abs(ref-3),Math.abs(s-3))
    const exact=stated&&!!word&&!propose({},1,read.syntax,{[k]:value},[[k,value,word,true]]).rejected.length
    if(stated&&!exact){report.invalidCitations++;item.unverifiedQuote=true}
    ratings.push([k,value,exact?word:'',exact])
    report.proposals++
  }
}
const records=Object.entries(groups).sort(([a],[b])=>a.localeCompare(b)).map(([visitor,answers])=>{
  const partner=roster.find(r=>r.pair===roster.find(x=>x.id===visitor).pair&&r.id!==visitor)
  assert(groups[partner.id])
  assert.equal(answers.length,54)
  return {visitor,answers}
})
const serialize=items=>items.map(row=>JSON.stringify(row)+'\n').join('')
const output=serialize(records)
report.sha256=digest(output)
report.complete=records.flatMap(v=>v.answers).filter(r=>r.complete).length
for(const [name,text] of [['evidence.jsonl',serialize(evidence)],['verified.jsonl',output],['audit.json',JSON.stringify(report,null,2)+'\n']]){
  if(mode==='write')await writeFile(join(folder,name),text,{flag:'wx'})
  else assert.equal(await readFile(join(folder,name),'utf8'),text)
}
console.log(report.primary,report.secondary,report.syntaxFailures,report.failedLabels,report.invalidCitations)
