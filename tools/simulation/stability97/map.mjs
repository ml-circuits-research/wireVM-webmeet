// Worker-only reconstruction from the frozen reader inputs. No editor,
// benchmark target, example text, tool, grader or execution outcome is loaded.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync,gunzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {configure} from '../shared93/variants.mjs'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const [target=join(root,'tests/lineage/simulation/stability97'),
  input=join(root,'../nlu-demo/benchmarks/webmeet/results/context/decomposition90/reader')]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex')
const files=new Set(['tools/simulation/stability97/map.mjs','tools/simulation/shared93/variants.mjs',
  'models/common/circuits.mjs','models/common/training/translate.mjs','wireVMTools/common/wires.mjs'])
const aliases={intact:'intact93',components:'common93',shared93:'shared93',
  boundary92:'joint93',joint93:'joint93',goals95:'goals95',overlap95:'overlap95'}
const variants={}
for(const [key,alias] of Object.entries(aliases)){
  const config=await configure(alias,{}, {host:{parameterRules:{}}})
  variants[key]=config.project
  for(const f of config.files)files.add(f)
}
assert.equal(variants.boundary92,variants.joint93)
const sources=Object.fromEntries([...files].sort().map(f=>[f,sha(readFileSync(join(root,f)))]))

function spaces(base){
  const owners=new Map(base.units.flatMap((group,i)=>group.map(w=>[w.id,i])))
  const coords=base.origin.sourceOrder
  const indices=coords.map(t=>owners.get(t.wires[0]))
  return base.units.slice(1).map((_,i)=>{
    const left=indices.lastIndexOf(i),right=indices.indexOf(i+1)
    assert(left>=0&&left<right)
    return [coords[left].last+1,coords[right].first]
  })
}
const signature=part=>sha(JSON.stringify(part.map(graph=>[graph,graph.sourceOrder])))
function sample(project,reading,gaps){
  const whole=()=>({cuts:[],parts:[signature(reading)]})
  if(!project)return whole()
  const result=project(reading)
  assert.equal(result.original.length,1)
  const [{units,overlap}]=result.original
  const additions=(overlap?.details??[]).flatMap(d=>d.gaps.map(g=>[g.lo,g.hi]))
  assert.equal(overlap?.retired?.length??0,0)
  const proposals=[...gaps,...additions].sort((a,b)=>a[1]-b[1])
  assert.equal(proposals.length+1,units.length)
  assert(proposals.every(([a,b],i)=>a<=b&&(!i||a>proposals[i-1][1])))
  const cuts=proposals.filter((_,i)=>{
    if(!result.decisions)return true
    const d=result.decisions[i]
    assert.equal(d.i,i)
    return d.cut
  })
  assert.equal(cuts.length+1,result.parts.length)
  // installCircuits invokes the original reading for zero or one proposal.
  if(result.parts.length===1)return whole()
  return {cuts,parts:result.parts.map(signature)}
}

const rows=[],readings={}
for(const suite of ['independent','dependent','controls']){
  const path=join(input,suite)
  const meta=JSON.parse(readFileSync(path+'.json'))
  const buf=gunzipSync(readFileSync(path+'.jsonl.gz'))
  assert.equal(sha(buf),meta.raw)
  readings[suite]={reader:meta.reader,cases:meta.cases,raw:meta.raw}
  const data=buf.toString().trimEnd().split('\n').map(JSON.parse)
  assert.equal(data.length,100)
  for(const {id,whole} of data){
    const reading=sentences(whole.syntax,whole.sourceOrder)
    assert.equal(reading.length,1)
    const [base]=syntaxCircuits(reading).original
    const gaps=spaces(base)
    const maps=Object.fromEntries(Object.entries(variants).map(([key,project])=>
      [key,sample(project,reading,gaps)]))
    assert.deepEqual(maps.joint93,maps.boundary92)
    rows.push({suite,id,maps})
  }
}
const payload=rows.map(r=>JSON.stringify(r)+'\n').join('')
const header={purpose:'Reconstructed SOP cuts only. Applied group hashes include coordinate order. Never an editor score.',
  aliases,sources,readings,n:rows.length,raw:sha(payload)}
const path=resolve(target,'cuts')
mkdirSync(dirname(path),{recursive:true})
writeFileSync(path+'.jsonl.gz',gzipSync(payload),{flag:'wx'})
writeFileSync(path+'.json',JSON.stringify(header,null,2)+'\n',{flag:'wx'})
console.log('SOP projections',rows.length,header.raw)
