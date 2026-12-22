// Explain the archived availability result without changing the test, scorer,
// actual queries, vocabulary or runtime. Every extra match is diagnostic only.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {sentences} from '../../../models/common/training/translate.mjs'
import {get,perception} from '../../../wireVMTools/common/wires.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'

const dir=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const read=f=>readFileSync(new URL(f,dir))
const digest=b=>createHash('sha256').update(b).digest('hex')
const cases=read('cases.jsonl'),raw=gunzipSync(read('toolVSS-names-cases.jsonl.gz'))
const receipt=JSON.parse(read('toolVSS-names-cases.json'))
assert.equal(receipt.raw,digest(raw))
assert.equal(receipt.fixtures,digest(cases))
const parse=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const source=new Map(parse(raw).map(r=>[r.id,r]))
const tokens=s=>s.toLowerCase().split(/[^\p{L}\d-]+/u)
const hyphens=s=>s.toLowerCase().replace(/-/gu,' ').split(/[^\p{L}\d]+/u).filter(Boolean)
const report={cases:digest(cases),syntaxSource:receipt.raw,counts:{},details:[]}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
try{
  for(const row of parse(cases)){
    const entry=source.get(row.id),syntax=sentences(entry.syntax)
    const wires=perception(active.lib.config,syntax,1)
    const values=wires.filter(w=>w.type==='vm.value').map(w=>get(w,'text'))
    const available=values.some(v=>row.required.every(t=>tokens(v).includes(t)))
    assert.equal(available,entry.base.flags.available)
    const covers=xs=>row.required.every(t=>hyphens(t).every(w=>xs.includes(w)))
    const approximate=values.filter(v=>covers(hyphens(v)))
    // Count weak components using only explicit syntax references.
    const components=[]
    for(const ws of syntax){
      const remaining=new Set(ws.map(w=>w.id))
      const links=ws.flatMap(w=>w.slots.filter(([,type])=>type==='ref').map(([,type,id])=>[w.id,id]))
      while(remaining.size){
        const ids=new Set([remaining.values().next().value])
        for(const id of ids){
          remaining.delete(id)
          for(const [a,b] of links){
            if(id===a&&remaining.has(b))ids.add(b)
            if(id===b&&remaining.has(a))ids.add(a)
          }
        }
        components.push(ws.filter(w=>ids.has(w.id)).flatMap(w=>w.slots.filter(([,k])=>k==='str').flatMap(s=>hyphens(s[2]))))
      }
    }
    const kind=available?'strict':approximate.length?'punctuation':components.some(covers)?'connected':
      covers(components.flat())?'disconnected':'absent'
    report.counts[kind]=(report.counts[kind]??0)+1
    if(!available)report.details.push({id:row.id,required:row.required,kind,approximate,values,components,syntax:entry.syntax})
  }
}finally{await active.lib.close()}
const path=new URL('splits.json',dir)
const body=JSON.stringify(report,null,2)+'\n'
if(existsSync(path))assert.equal(body,readFileSync(path,'utf8'))
else writeFileSync(path,body,{flag:'wx'})
console.log(report.counts)
