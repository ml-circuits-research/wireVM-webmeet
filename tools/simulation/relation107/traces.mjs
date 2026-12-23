// Post-hoc development census only. Reads frozen calls and final effects.
// No visitor text, teacher label or diagnostic can enter the executor here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'

const root=new URL('../../../../nlu-demo/benchmarks/webmeet/results/context/',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const inputs={}
function load(path,expected){
  const body=readFileSync(new URL(path,root))
  inputs[path]=hash(body)
  if(expected)assert.equal(inputs[path],expected)
  return body
}
const json=(...args)=>JSON.parse(load(...args))
const lines=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const receipt=json('creation101/receipt.json')
const provenance=json('creation101/sources.json',receipt.files['sources.json'])
const evidence=lines(gunzipSync(load('creation101/turns.jsonl.gz',receipt.files['turns.jsonl.gz'])))
const stories=evidence.filter(r=>r.suite==='stories')
const prefix='nlu-demo/benchmarks/webmeet/results/context/'
const anchor='delivery99/blend86-pages99/wireVSS/'
const current=json(anchor+'stories.json',provenance[prefix+anchor+'stories.json'].sha256)
assert.equal(receipt.sha256,current.weights)
assert.equal(stories.length,84)

const key=pair=>JSON.stringify(pair)
function correct(wanted,actual){
  const available=actual.map(key)
  let hits=0
  for(const pair of wanted){
    const i=available.indexOf(key(pair))
    if(i>=0){available.splice(i,1);hits++}
  }
  return hits
}
function totals(rows){
  const out={}
  for(const {counts} of rows)for(const [k,n] of Object.entries(counts))out[k]=(out[k]??0)+n
  return out
}

// An oracle count of the available slots. Count one distinct goal per
// position. This is a bipartite matching, never a prediction or a repair.
function slots(goals,calls,admit){
  const seen=new Map()
  function visit(goal,used){
    for(const call of calls){
      if(used.has(call)||!admit(goal,call))continue
      used.add(call)
      if(!seen.has(call)||visit(seen.get(call),used)){seen.set(call,goal);return true}
    }
    return false
  }
  for(const goal of goals)visit(goal,new Set())
  return seen.size
}

function inspectOpening(goal,r,same){
  assert(!r.before.objects.length)
  const intended=goal.edgeGoals.map(e=>e.pair)
  const labels=goal.names.map(q=>q.label)
  const board=new Map(r.scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
  const pairs=r.scene.objects.filter(o=>o.kind==='edge').map(o=>[board.get(o.start),board.get(o.end)])
  const receipts=r.receipts??[]
  const full=receipts.filter(x=>x.status!=='incomplete')
  const calls=r.program?parseProgram(r.program):[]
  const drawing=c=>c.type.startsWith('tool.draw-')
  const drawingReceipts=full.filter(drawing)
  if(receipts.length)assert.deepEqual(calls.filter(drawing).map(c=>c.type),drawingReceipts.map(x=>x.type))
  const arrows=[]
  let offset=0
  for(const [i,c] of calls.entries()){
    if(!drawing(c))continue
    const actual=drawingReceipts[offset++]
    if(c.type!=='tool.draw-arrow')continue
    assert.deepEqual(Object.keys(c.args).sort(),['from','to'])
    arrows.push({call:i+1,from:c.args.from,to:c.args.to,status:actual?.status??'unrecorded',
      part:actual?.circuit??1})
  }
  const complete=arrows.length,attempted=arrows.filter(a=>a.status!=='skipped')
  const applied=arrows.filter(a=>a.status==='changed')
  const good=correct(intended,pairs),named=correct(labels,[...board.values()])
  const newPointers=arrows.reduce((n,c)=>n+Number(c.from.startsWith('new.'))+Number(c.to.startsWith('new.')),0)
  const out={id:r.id,counts:{turns:1,nonDrawingReceiptGap:receipts.length?calls.length-full.length:0,
    fullNodeCalls:calls.filter(c=>c.type==='tool.draw-node').length,
    wantedNodes:labels.length,realNodes:board.size,named,extraNodes:board.size-named,
    wantedArrows:intended.length,complete,skipped:complete-attempted.length,
    incomplete:receipts.filter(x=>x.type==='tool.draw-arrow'&&x.status==='incomplete').length,
    unrecordedStatus:arrows.filter(c=>c.status==='unrecorded').length,confirmed:applied.length,
    realArrows:pairs.length,correct:good,extraArrows:pairs.length-good,newPointers,
    noCompleteArrow:Number(!complete),enoughSlots:Number(complete>=intended.length),
    maxWithCompleteSlots:Math.min(complete,intended.length),
    questions:receipts.filter(x=>x.status==='question').length,
    unresolvedLookups:receipts.filter(x=>x.type==='tool.draw-find'&&x.status!=='found').length},
    arrows,extraNodes:[...board.values()].filter(s=>!labels.includes(s)),pairs}
  assert.equal(newPointers,0)
  if(!same)return out
  assert.deepEqual(Object.fromEntries(board),goal.after)
  const map=new Map(goal.names.map(q=>[q.label,q]))
  const local=(pair,a,method)=>pair.every(t=>map.get(t).parts[method](set=>set.split(',').includes(String(a.part))))
  // Parts in the original audit are sets over all possible boundary
  // placements. Some correspondences can be uncertain, so keep both limits.
  const selected=goal.calls.filter(c=>c.op==='arrow')
  assert.deepEqual(selected.map(c=>[c.args.from,c.args.to,c.status,c.part]),
    arrows.map(a=>[a.from,a.to,a.status,a.part]))
  const candidates=applied.filter(a=>{
    const byId=id=>goal.calls.find(c=>c.op==='node'&&c.created===id&&c.part===a.part&&c.position<a.call)
    const from=byId(a.from),to=byId(a.to)
    if(!from||!to||[from,to].some(c=>c.status!=='changed'||c.proposed!==c.appliedName))return false
    const prior=goal.calls.slice(Math.min(from.position,to.position)-1,a.call-1)
    return prior.every(c=>c===from||c===to||c.op==='find'&&c.status==='found'&&c.matches?.length===1&&
      [from.appliedName,to.appliedName].includes(c.matches[0]))
  })
  const covered=candidates.map(a=>[board.get(a.from),board.get(a.to)])
  Object.assign(out.counts,{availableNames:goal.names.filter(n=>n.available==='yes').length,
    localCertain:slots(intended,arrows,(pair,a)=>local(pair,a,'every')),
    localPossible:slots(intended,arrows,(pair,a)=>local(pair,a,'some')),
    committedLocal:slots(intended,applied,(pair,a)=>local(pair,a,'every')),
    compactShape:covered.length,compactShapeCorrect:correct(intended,covered)})
  return out
}

function panel(variant){
  const dir='delivery99/'+variant+'/'
  const meta=json(dir+'stories.json')
  assert.equal(meta.cases,current.cases)
  const same=dir===anchor
  const path=dir+'stories.jsonl.gz'
  const raw=gunzipSync(load(path,same?provenance[prefix+path].sha256:undefined))
  assert.equal(hash(raw),meta.raw)
  const actual=lines(raw)
  assert.equal(actual.length,stories.length)
  const rows=[]
  for(const [i,goal] of stories.entries()){
    const row=actual[i]
    assert.equal(row.id,goal.id)
    assert(row.invoked&&row.decision===meta.mode)
    if(goal.first)rows.push(inspectOpening(goal,row,same))
  }
  assert.equal(rows.length,14)
  return {model:meta.mode,weights:meta.weights,cases:meta.cases,raw:meta.raw,counts:totals(rows),rows}
}

const panels=Object.fromEntries(['blend86-pages99/wireVSS','staged99-default/toolVSS',
  'pairs96-joint105/wireVSS','targets94-joint105/wireVSS'].map(k=>[k,panel(k)]))
console.log(JSON.stringify({study:'relation107',developmentOnly:true,policyRun:false,
  script:hash(readFileSync(import.meta.filename)),inputs,partition:receipt.partition,
  scope:'First turns only. Recorded decisions, physical effects and oracle counts are separate.',
  panels},null,2))
