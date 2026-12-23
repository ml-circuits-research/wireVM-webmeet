// Reconstruct only archived one-to-one training alignments. No projector,
// author or editor is run. The unit-to-turn mapping must be unambiguous.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {canonical,decode} from './features.mjs'

const [input,output]=process.argv.slice(2)
assert(input)
const root=fileURLToPath(new URL('../../../',import.meta.url))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const meta=JSON.parse(readFileSync(join(input,'capture.json')))
function archived(path,hash){
  const bytes=readFileSync(path)
  assert.equal(sha(bytes),hash,path)
  return bytes
}
const parse=bytes=>bytes.toString().trimEnd().split('\n').map(JSON.parse)
const aligned=new Map(parse(gunzipSync(archived(join(input,'alignment.jsonl.gz'),
  meta.outputs.alignment.compressed))).filter(x=>x.status==='aligned').map(x=>[x.situation,x]))
function rows(fold,lane){
  const key='runs/paths100-'+lane+'-'+fold+'/scene.jsonl'
  return parse(archived(join(root,key),meta.files[key])).filter(x=>aligned.has(x.situation))
}
for(const key of ['tools/simulation/remaining120/features.mjs','models/common/circuits.mjs',
  'wireVMTools/common/wires.mjs','wireVMTools/common/parser.mjs'])archived(join(root,key),meta.files[key])

function minimal(groups,dropBoundary,dropOffsets){
  const result=canonical(groups)
  for(const [j,g] of result.entries())for(const [i,t] of g.order.entries()){
    if(dropBoundary&&!i&&!j)delete t.boundary
    if(dropOffsets){delete t.first;delete t.last}
  }
  return result
}
const report={},records=[]
const count=(obj,k,add=1)=>obj[k]=(obj[k]??0)+add
const keys=['exact','withoutFirstBoundary','withoutOffsets','neitherMarker','sameSlots','sameTokens','sameIndicators']
for(let fold=0;fold<5;fold++){
  const pieces=new Map()
  for(const p of rows(fold,'pieces')){
    if(!pieces.has(p.situation))pieces.set(p.situation,[])
    pieces.get(p.situation).push(p)
  }
  for(const w of rows(fold,'whole')){
    const g=pieces.get(w.situation)
    const source=decode(w.syntax,w.sourceOrder)
    const {units}=syntaxCircuits([source]).original[0]
    const owners=g.flatMap((x,i)=>x.sourceOrder.map(()=>i))
    assert.equal(owners.length,w.sourceOrder.length)
    const byGoal=g.map(()=>[])
    for(const part of units){
      const ids=new Set(part.map(t=>t.id))
      const assigned=new Set(w.sourceOrder.flatMap((token,index)=>
        token.wires.some(k=>ids.has(k))?[owners[index]]:[]))
      assert.equal(assigned.size,1)
      byGoal[[...assigned][0]].push(part)
    }
    const parts=byGoal.map((actual,i)=>{
      assert(actual.length)
      const prior=[decode(g[i].syntax,g[i].sourceOrder)]
      const strip=(b,o)=>same(minimal(prior,b,o),minimal(actual,b,o))
      const original=aligned.get(w.situation).compared[i]
      const compared={exact:strip(false,false),withoutFirstBoundary:strip(true,false),
        withoutOffsets:strip(false,true),neitherMarker:strip(true,true),
        sameSlots:same(canonical(prior).map(s=>s.wires),canonical(actual).map(s=>s.wires)),
        sameTokens:original.sameTokens,sameIndicators:original.sameFeatures}
      assert.equal(original.sameSOP,compared.exact)
      for(const k of ['all',i?'later':'first']){
        const set=report[k]??={}
        count(set,'parts')
        for(const feature of keys)count(set,feature,Number(compared[feature]))
      }
      return compared
    })
    const total=report.situations??={}
    count(total,'messages')
    for(const feature of keys)count(total,feature,Number(parts.every(p=>p[feature])))
    records.push({id:w.situation,fold,parts})
  }
}
assert.equal(records.length,aligned.size)
assert.equal(report.all.exact,meta.roll.all.sameSOP)
assert.equal(report.all.parts,meta.roll.all.comparedParts)
if(output)writeFileSync(output,JSON.stringify({capture:sha(readFileSync(join(input,'capture.json'))),
  script:sha(readFileSync(fileURLToPath(import.meta.url))),report,records})+'\n',{flag:'wx'})
console.log(report)
