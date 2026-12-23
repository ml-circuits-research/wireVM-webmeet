import test from 'node:test'
import assert from 'node:assert/strict'
import {bounds,summarize} from './paired.mjs'
import {exposureCounts,analyze} from './tables.mjs'
import {diff} from './archive.mjs'
import {options} from './inspect.mjs'
import {labels,nameCounts} from './names.mjs'
import {markdown} from './report.mjs'

test('the source change consists of four exact additions to the registry',()=>{
  const d=diff()
  assert.equal(d.additions.length,4)
  assert.notEqual(d.original,d.updated)
})

test('projection ceiling is a union of complete outcomes and excludes N',()=>{
  const rows=['000','001','010','011','100','101','110','111'].map((s,i)=>{
    const r={family:i<4?'a':'b',graph:'test',N:{observed:true,ok:true}}
    for(const [index,k] of ['B','I','C'].entries())r[k]={observed:true,ok:s[index]==='1'}
    return r
  })
  const q=structuredClone(rows[0])
  q.B.observed=false
  rows.push(q)
  const t=bounds(rows,'ok')
  assert.equal(t.matched,8)
  assert.equal(t.unmatched,1)
  assert.equal(t.any,7)
  assert.equal(t.none,1)
  assert.equal(t.bestPerFamily,6)
  assert.equal(t.bestPerGraph,4)
  assert.deepEqual(Object.values(t.patterns),Array(8).fill(1))
})

const arm=(ok,harm=false)=>({observed:true,completeSemantic:ok,completeStrict:ok,semantic:ok,strict:ok,
  unasked:harm,toleranceUnasked:harm,lost:false,node:[],arrow:[ok],style:[],parts:1,
  exposure:{names:[],edges:['together']}})
const row=()=>({family:'f',graph:'test',kind:'blank',edits:1,B:arm(true),
  I:arm(false,true),C:arm(true),N:arm(false)})
test('direction and missing values are preserved in pairs',()=>{
  const a=row(),b=row()
  b.B.observed=false
  const t=summarize([a,b],options)
  assert.equal(t.paired.BI.paired,1)
  assert.equal(t.paired.BI.unpaired,1)
  assert.equal(t.paired.BI.outcome.completeSemantic.leftOnly,1)
  assert.equal(t.paired.BI.harm.unasked.introduced.restored,1)
  assert.equal(t.paired.IC.harm.unasked.avoided.restored,2)
  assert.equal(t.paired.NB.outcome.completeSemantic.rightOnly,1)
  assert.equal(t.hindsight.unasked.all,0)
})

test('a separated edge can survive through a live handle',()=>{
  const v=row()
  v.B.exposure={names:[{intact:true,positions:[0]},{intact:true,positions:[1]}],edges:['targetFirst']}
  v.B.parts=2
  const counts=exposureCounts([v],'B')
  assert.equal(counts.lost,0)
  assert.equal(counts.separated,1)
  assert.equal(counts.byStatus.separated.delivered,1)
  assert.equal(counts.byStatus.targetFirst.versus.I.leftOnly,1)
})

function observed(hint,label,active=true){
  const creation='tool.draw-node'
  const changed=hint!==label
  const wire={type:'draw.node',id:'obj1',slots:[['id','str','obj1'],['label','str',label]]}
  const receipt={type:creation,position:1,status:'changed',rows:['obj1']}
  if(changed)receipt.resolution={rule:'name',hint:{name:hint},resolved:{name:label},overrode:true}
  const step={calls:[{type:creation,args:{name:'literal.x'}}],observations:[wire],receipts:[receipt],decisions:2}
  if(!active)step.error='rollback'
  return {actual:{steps:[step],scene:{objects:active?[{id:'obj1',kind:'node',label}]:[]}}}
}

test('a successful local correction and a rolled-back correction have different credit',()=>{
  const domain={parts:[{values:new Map([['literal.x','West']])}]}
  const make=active=>labels({scene:{objects:[]}},{nodes:['West Hall']},
    {N:observed('West','West'),B:observed('West','West Hall',active)},{N:domain,B:domain})
  const v=make(true),w=make(false)
  assert.equal(v.first.membership,'gained')
  assert.equal(v.first.assignedAdded,'gained')
  assert.equal(w.first.membership,'gained')
  assert.equal(w.first.assignedAdded,'neither')
  const a=row(),b=row()
  a.labels=v
  b.labels=w
  const counts=nameCounts([a,b])
  assert.equal(counts.B.corrections,2)
  assert.equal(counts.B.committed,1)
  assert.equal(counts.first.assignedAdded.gained,1)
})

test('a matching outcome before a program divergence is not a name correction',()=>{
  const domain={parts:[{values:new Map([['literal.x','West'],['literal.y','Gate']])}]}
  const B=observed('Gate','West Hall')
  B.actual.steps[0].calls[0].args.name='literal.y'
  const result=labels({scene:{objects:[]}},{nodes:['West Hall']},
    {N:observed('West','West'),B},{N:domain,B:domain})
  assert.equal(result.first.kind,'differentProgram')
})

test('complete report covers drawings and no-edit controls',()=>{
  const rows=[row(),{...row(),edits:0,kind:'remark'}]
  const t=analyze(rows)
  const md=markdown({tables:t})
  assert.match(md,/N to B enables/)
  assert.match(md,/No|None/)
  assert(!md.includes('undefined'))
})
