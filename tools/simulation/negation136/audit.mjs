import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {reading} from '../../../wireVMTools/common/wires.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import {editor} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/reference.mjs'
import {hash,sha} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/order108/io.mjs'
import {marks,ownership,planned} from './syntax.mjs'
import {observe} from './events.mjs'
import {open,panels,sources} from './archive.mjs'
import {summarize,report} from './results.mjs'

const [root,out,...rest]=process.argv.slice(2)
assert(root&&!rest.length,'Usage: node audit.mjs RECTANGLE_ROOT [NEW_DIRECTORY]')
assert(!out||!existsSync(out),'Use a fresh destination')
const code=Object.fromEntries(['archive.mjs','syntax.mjs','events.mjs','results.mjs','audit.mjs']
  .map(file=>[file,hash(new URL(file,import.meta.url))]))
const files=sources(),study={version:'negation136.v1',split:'development',files,code,panels:{}}
const raw=[]
const host=Object.assign(await editor(),{sourceOrder:true,nominalSpans:true,segmentValues:false})
for(const name of panels){
  const a=open(root,name,files)
  const rows=[]
  for(const {packet,offset,query:q,plan:p,actual,grades} of a.rows()){
    const s=q.whole
    const row={id:q.id,panel:name,packet,offset,kind:p.kind==='remark'?'remark':'edit',
      scenario:p.operation??p.kind,read:!!s?.syntax,source:sha(JSON.stringify(s??null)),arms:{}}
    if(row.read){
      const syntax=reading(text=>parse(text,{ordered:true}),s.syntax,s.sourceOrder)
      const marked=marks(syntax,s.sourceOrder)
      Object.assign(row,marked)
      if(marked.clauses.length||marked.relations.length){
        row.structure=syntax.map(w=>({id:w.id,type:w.type,refs:w.slots.filter(x=>x[1]==='ref')}))
        if(!a.network)row.assignmentScope=planned(ownership(syntax),marked,s.sourceOrder,grades.before.markers.items)
      }
    }
    for(const k of a.keys){
      const hasMark=!!(row.clauses?.length||row.relations?.length)
      row.arms[k]=observe(host,q,actual[k],grades[k],a.network,hasMark)
    }
    rows.push(row)
    raw.push(JSON.stringify(row)+'\n')
  }
  const table=summarize(rows,a.keys)
  a.verify(table)
  study.panels[name]={proof:a.proof,table}
}
const md=report(study.panels)
if(out){
  const text=raw.join(''),compressed=gzipSync(text,{level:9})
  study.records={n:raw.length,raw:sha(text),compressed:sha(compressed)}
  study.report=sha(md)
  mkdirSync(out)
  const save=(file,value)=>writeFileSync(join(out,file),value,{flag:'wx'})
  save('cases.jsonl.gz',compressed)
  save('report.md',md)
  save('summary.json',JSON.stringify(study,null,2)+'\n')
}
console.log(md)
