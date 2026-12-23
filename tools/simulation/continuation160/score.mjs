// Replay-free scoring. The interpreter and the archived, unchanged efficacy
// measure are loaded only after all model runs have been recorded.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {add,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {editor,reference} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/reference.mjs'
import {measure} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/sketch139/measure.mjs'
import {base,hash,json,load,header,packets,save,document,assertInput} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/sketch139/io.mjs'

const dir=join(base,'runs/continuation160')
const control=join(base,'tests/lineage/simulation/continuation160/control.json')
const old=join(base,'runs/sketch139')
const inputs=join(old,'cache'),targets=join(inputs,'targets')
const cases=join(targets,'population.json')
assert.equal(hash(cases),'859a83a6f7c47ac2ff3c88b021e0585b0189fb3303daa8b7e8b20d2b540c5906')
const population=json(cases)
const host=await editor()
const empty=add(initial([]),'node','Default')[0].objects[0]
const cwd=join(base,'../nlu-demo/benchmarks/webmeet/results/context/titles154')
const readRows=file=>gunzipSync(readFileSync(file)).toString().trimEnd().split('\n').map(JSON.parse)
const queries=join(cwd,'paired-queries/rows.jsonl.gz')
const lookups=new Map(readRows(queries).map(r=>[r.id,r.observations.sketch127]))
const results=[],summary={},events=[],receipts=[]
const bump=(x,k,n=1)=>{x[k]=(x[k]??0)+Number(n)}
function addStats(group,row){
  const s=summary[group]??={assigned:0}
  s.assigned++
  for(const arm of ['paths100','sketch127','whole']){
    const tally=s[arm]??={}
    for(const [k,n] of Object.entries(row[arm]))bump(tally,k,n)
  }
  for(const k of ['strict','semantic','allNames','structure','usable','unasked','reverse','unobserved','noHit']){
    const a=row.sketch127[k],b=row.whole[k]
    const count=s.paired??={}
    bump(count,k+(a?b?'Both':'BeforeOnly':b?'AfterOnly':'Neither'))
  }
}

function classify(p,r,z){
  if(!z.observed)return {observed:false,unobserved:true}
  const structure=z.allNodes&&z.allArrows&&!z.extraNodes&&!z.extraArrows
  const matched=z.nodeHits+z.arrowHits+z.styleHits
  const rawNodes=r.scene.objects.filter(n=>n.kind==='node')
  const missingStyle=p.styles.filter((_,i)=>!z.detail.style[i])
  const mismatched=missingStyle.filter(({label,property})=>{
    const n=rawNodes.find(x=>x.label===label)
    return n&&n[property]!==empty[property]
  })
  const noHarm=!z.unasked&&!z.unrequestedReverse&&!z.lost&&!z.proposedDeletes&&!mismatched.length
  const clean=r.clean&&!z.question&&!z.blocked&&!r.consent&&!r.profile
  const styleOnly=!!(structure&&clean&&noHarm&&missingStyle.length)
  const usable=!!(noHarm&&(z.completeSemantic||styleOnly))
  const allNames=z.allNodes&&!z.extraNodes
  return {observed:true,unobserved:false,strict:z.completeStrict,semantic:z.completeSemantic,
    allNames,structure,usable,styleOnly,onlyMissingStructure:!!(matched&&noHarm&&(!z.allNodes||!z.allArrows)),
    nodes:z.nodeHits,arrows:z.arrowHits,styles:z.styleHits,noHit:!matched,unasked:z.unasked,
    reverse:!!z.unrequestedReverse,reversedEdges:z.unrequestedReverse,wrongNonDefault:!!mismatched.length,
    extraNode:!!z.extraNodes,extraArrow:!!z.extraArrows,deleted:z.lost,proposedDelete:!!z.proposedDeletes,
    noNode:!z.nodeHits,tooFew:rawNodes.length<p.nodes.length,tooMany:rawNodes.length>p.nodes.length,
    rightCountWrongNames:rawNodes.length===p.nodes.length&&!allNames,question:z.question,interrupted:z.partial||z.failed,
    profileChanged:z.profileChanged}
}

const stop=process.argv[2]?Number(process.argv[2]):96
for(const i of packets(0,1,stop)){
  const src=population.packets[i]
  assert.equal(hash(header(inputs,i,'input')),src.input)
  assert.equal(hash(header(targets,i,'grade')),src.grade)
  const read=load(inputs,i,'input').rows,plans=load(targets,i,'grade').rows
  const before=load(join(old,'sketch127'),i,'actual'),after=load(join(dir,'whole'),i,'actual')
  assert.deepEqual(before.meta.policy,json(control))
  assert.equal(after.meta.control,hash(control))
  assert.equal(after.meta.code,hash(new URL('run.mjs',import.meta.url)))
  const earlier=load(join(old,'paths100'),i,'actual')
  const grades=load(join(old,'report'),i,'score')
  for(const x of [before,after,earlier,grades])assert.equal(x.meta.input,src.input)
  assert.equal(grades.meta.sketch127,hash(header(join(old,'sketch127'),i,'actual')))
  assert.equal(grades.meta.paths100,hash(header(join(old,'paths100'),i,'actual')))
  receipts.push({input:src.input,prior:grades.meta.raw,whole:after.meta.raw})
  for(const [j,q] of read.entries()){
    assertInput(q)
    const id=q.id,p=plans[j],a=before.rows[j],b=after.rows[j],c=earlier.rows[j],g=grades.rows[j]
    for(const x of [p,a,b,c,g])assert.equal(x.id,id)
    const target=reference(host,q,p)
    const z=await measure(q,p,target,b.whole)
    const check=await measure(q,p,target,a.whole)
    assert.deepEqual(JSON.parse(JSON.stringify(check)),g.sketch127)
    const divided=a.whole.steps?.length>1
    const row={id,teacher:p.teacher.whole,divided,paths100:classify(p,c.whole,g.paths100),
      sketch127:classify(p,a.whole,g.sketch127),whole:classify(p,b.whole,z)}
    results.push(row)
    addStats('all',row)
    addStats(p.teacher.whole?'teacherPassed':'teacherFailed',row)
    addStats(divided?'split':a.whole.invoked?'intact':'unavailable',row)
    if(!divided&&a.whole.invoked){
      assert.deepEqual(a.whole.steps,b.whole.steps,id)
      assert.deepEqual(a.whole.scene,b.whole.scene,id)
    }
    if(g.paths100.observed&&g.sketch127.observed)addStats('bothOriginalObserved',row)
    const misses=lookups.get(id).filter(t=>t.exactLiteral&&!t.alreadyPresent&&t.status==='missing')
    if(misses.length)addStats('hasPriorMiss',row)
    for(const t of misses){
      const label=p.nodes[t.i]
      assert(t.linked&&t.samePartOffered&&!t.overrode)
      const contains=b.whole.scene?.objects.some(x=>x.kind==='node'&&x.label===label)
      events.push({id,i:t.i,part:t.part,observed:z.observed,original:t.hit,whole:contains,
        laterPublication:t.laterPublication,teacher:p.teacher.whole})
    }
    if(id==='sketch127-00335'){
      const witness=load(join(dir,'witness'),i,'actual').rows[0]
      assert.deepEqual(witness.whole.steps,a.whole.steps)
      if(stop===96)document(join(dir,'example.json'),{request:p.text,syntax:q.whole.syntax,goals:p.expectedCalls,
        split:witness,whole:b,score:row})
    }
  }
}
const misses={events:events.length,firstPart:events.filter(t=>!t.part).length,
  messages:new Set(events.map(t=>t.id)).size,referencePassed:events.filter(t=>t.teacher).length,
  laterPublication:events.filter(t=>t.laterPublication).length,restored:events.filter(t=>!t.original&&t.whole).length,
  lost:events.filter(t=>t.original&&!t.whole).length,observed:events.filter(t=>t.observed).length}
if(stop===96){
  assert.equal(summary.all.assigned,2215)
  assert.equal(summary.all.sketch127.strict,112)
  const raw=rows=>gzipSync(rows.map(x=>JSON.stringify(x)+'\n').join(''))
  const graded=save(join(dir,'graded.jsonl.gz'),raw(results))
  const eventsRaw=save(join(dir,'queries.jsonl.gz'),raw(events))
  document(join(dir,'report.json'),{script:hash(new URL(import.meta.url)),queryInput:hash(queries),graded,eventsRaw,
    population:hash(cases),receipts,summary,misses})
}
console.log('paired',results.length,'queries',misses)
