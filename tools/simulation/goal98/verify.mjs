// Training only. Compare each defensible partial cut to the intact program.
// Importing the alignment and provenance functions does not start a reader.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'

export const root=resolve(import.meta.dirname,'../../..')
export const work=join(root,'runs/goal98')
export const logs=join(root,'tests/lineage/simulation')
export const data=resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches')
export const sha=x=>createHash('sha256').update(x).digest('hex')
export const hash=x=>sha(JSON.stringify(x))
export function read(path,expected){
  const bytes=readFileSync(path)
  if(expected)assert.equal(sha(bytes),expected,path)
  return bytes
}
export const json=(path,expected)=>JSON.parse(read(path,expected))
export const lines=raw=>raw.toString().trimEnd().split('\n')
export const identity=sha(read(import.meta.filename))
export const pins={
  circuit:'09f83db2d958d5ad4c34bf872ae7bdbb13544b8f0300af5c41cd4e2efd9effe8',
  screen:'173f2f4f9c31d8fd561d1f5771b2bddd07d96ffb24a14698b213d585385d2110',
  collection:'2f8f965af9e7196c35ec725355f9849a63f5cfdd068cc2d3ad9fe628f930ce5b'
}
export const prior=json(join(data,'circuit91/manifest.json'),pins.circuit)
const pin=prior.provenance
export const schedule=json(join(logs,'order74/schedule.json'),pin.schedule)
const inv=json(join(logs,'circuit91/order74.json'),pin.sourceReport)
assert.equal(inv.schedule,pin.schedule)
assert.equal(inv.projection,pin.projection)
read(join(root,'models/common/circuits.mjs'),pin.projection)
assert.deepEqual(pin.reader,schedule.reader)
const p='wireVM-webmeet/tests/lineage/simulation/find39/split.json'
const held=json(join(root,'..',p),prior.overlap.inputs[p]).development
export const collection=json(join(logs,'pairs96/collection.json'),pins.collection)
export const excluded=new Set([...held,...schedule.excludedParents,...collection.excludedParents])

// The original packed positions identify which current SOP units supply each
// call's arguments. Only fully grounded and ordered write groups are eligible.
// A gap is 1 if all partitions cut here, 0 if all join, null otherwise.
export function alignment(a){
  if(!a.ordered||a.edits<2||a.units<=a.edits)return
  if(a.reasons.length!==1||a.reasons[0]!=='moreUnits')return
  assert(!a.masked&&a.edits===a.keptEdits&&a.goals.length===a.edits)
  assert.deepEqual(a.goals.flatMap(g=>g.calls),a.operations.map((_,i)=>i))
  const spans=[]
  for(const goal of a.goals){
    assert.equal(goal.status,'changed')
    assert(goal.calls.at(-1)===goal.edit&&goal.calls.slice(0,-1).every(i=>a.operations[i]==='tool.draw-find'))
    assert(goal.dependencies.every(d=>d.via.length===1&&goal.calls.includes(d.via[0])))
    const units=goal.anchors.flatMap(anchor=>anchor.units)
    if(!units.length||units.some(i=>i<0||i>=a.units))return
    const lo=Math.min(...units),hi=Math.max(...units)
    if(spans.length&&spans.at(-1)[1]>=lo)return
    spans.push([lo,hi])
  }
  let choices=[[]]
  for(let j=1;j<spans.length;j++){
    const possible=[]
    for(let i=spans[j-1][1]+1;i<=spans[j][0];i++)possible.push(i)
    choices=choices.flatMap(prefix=>possible.map(i=>[...prefix,i]))
  }
  const labels=Array.from({length:a.units-1},(_,i)=>{
    const count=choices.filter(c=>c.includes(i+1)).length
    return count===choices.length?1:count?null:0
  })
  return {spans,choices,labels}
}

// Include the entire candidate inventory, even a fully uncertain alignment.
// Do not consult panel text, predictions or ratings.
export function* records(part=0,parts=1){
  const raw=gunzipSync(read(join(logs,'circuit91/assignments.jsonl.gz'),pin.assignments))
  let n=0,key,scenes,traces
  for(const line of lines(raw)){
    const a=JSON.parse(line),alignmentInfo=alignment(a)
    if(!alignmentInfo)continue
    const index=n++
    if(index%parts!==part)continue
    if(key!==a.source){
      key=a.source
      const pack=schedule.sources[key]
      assert(pack.accepted&&pack.trace)
      scenes=lines(read(join(root,'runs',basename(key),'scene.jsonl'),pack.accepted))
      traces=lines(read(join(root,'runs',key,'input4.jsonl'),pack.trace))
      assert.equal(traces.length,pack.rows)
      assert.equal(scenes.length,pack.rows)
    }
    const input=scenes[a.index],row=JSON.parse(input),trace=JSON.parse(traces[a.index])
    assert(row.split==='train'&&!excluded.has(row.parent)&&row.sourceOrder?.length)
    assert(row.id===trace.id&&row.id===a.id&&row.writer&&row.writer===trace.writer)
    assert(row.parent===trace.parent&&row.parent===a.parent)
    assert(!row.history.length&&!row.initialQuestion&&!trace.turns&&!trace.context.history)
    assert.equal(trace.context.condition,'input4')
    assert.deepEqual(row.calls.map(c=>c.type),a.operations)
    assert.equal(hash(row.syntax),trace.input)
    assert.equal(hash(row.scene),trace.before)
    assert.equal(hash(row.calls),trace.labels)
    assert.equal(row.afterDigest??hash(row.after),trace.after)
    const whole=sentences(row.syntax,row.sourceOrder)
    const {original}=syntaxCircuits(whole)
    assert.equal(original.length,1)
    assert.equal(original[0].units.length,a.units)
    const source={index,pack:key,row:a.index,parent:row.parent,writer:row.writer,id:row.id,
      input:sha(input),assignment:sha(line),trace:sha(traces[a.index]),...alignmentInfo}
    yield {a,row,whole,schema:original[0],source}
  }
  assert.equal(n,1512)
}

function same(x,y,why){if(!isDeepStrictEqual(x,y))throw Error(why)}
function events(result){
  return result.receipts.map(t=>{
    const ids=new Set(t.rows)
    const effects=result.observations.filter(w=>ids.has(w.id)&&
      ['draw.result','draw.outcome','draw.view','draw.focus'].includes(w.type))
    if(t.issue||!(t.type==='tool.draw-find'?t.status==='found'&&t.matches.length===1:t.status==='changed')||!effects.length)
      throw Error('Missing committed lookup or edit')
    return effects.map(w=>[w.type,w.slots.filter(([k])=>k!=='by'&&k!=='revision')])
  })
}

async function run(){
  const [part,parts]=process.argv.slice(2).map(Number)
  assert(Number.isSafeInteger(part)&&Number.isSafeInteger(parts)&&part>=0&&parts>part)
  mkdirSync(work,{recursive:true})
  const prefix=join(work,'verified-'+part+'-'+parts)
  for(const ext of ['.json','.jsonl.gz'])assert(!existsSync(prefix+ext))
  const {openModel}=await import('../../../models/common/release.mjs')
  const {editorExecution}=await import('../../../models/common/editor-execution.mjs')
  const {request}=await import('../../../wireVMTools/common/inference.mjs')
  const {wireTarget}=await import('../../../wireVMTools/common/policy-contract.mjs')
  const {start}=await import('../../../wireVMTools/diagram/scene.mjs')
  const {withAcknowledgement}=await import('../../../wireVMTools/misc/acknowledgement.mjs')
  const {policy}=await import('../arms.mjs')
  const {readerId,readReply,close}=await import('../contrasts74/reader.mjs')
  assert.deepEqual(readerId,pin.reader)
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(runtime.host,editorExecution(),{nominalSpans:true,sourceOrder:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await policy(runtime,'frozen')
  const config=active.lib.config
  const summary={part,parts,script:identity,pins,reader:readerId,menu:config.dataset,
    parameters:active.host.parameterRules,records:0,groups:0,verified:0,attempts:0,passed:0,errors:{}}
  const failures=e=>{
    const reason=e.message.split('\n')[0].slice(0,180)
    summary.errors[reason]=(summary.errors[reason]??0)+1
    return reason
  }
  async function apply(state,syntax,calls){
    const tx=request(active,state,syntax)
    const start=hash([tx.enc.features,tx.enc.handles])
    let i=0
    const result=await tx.predict({begin:()=>enc=>{
      const next=calls[i++]??null
      wireTarget(config,enc,next)
      return next
    }})
    if(result.error||result.partial||result.interrupted||result.cancelled||result.session.pending||
      result.receipts.length!==calls.length||i!==calls.length+1)throw Error('Incomplete program')
    same(result.calls,calls,'Different program')
    const trace=events(result)
    const done=await active.remember(result)
    const next=done.session
    if(next.transcript.length!==(state.transcript?.length??0)+1||!next.transcript.at(-1).reply.length)
      throw Error('Incomplete exchange')
    return {next,trace,receipt:{start,events:hash(trace),after:hash(next.scene),focus:next.focus,
      reply:hash([done.presentation.text,done.replySyntax]),context:tx.enc.context}}
  }
  const output=[]
  try{
    for(const {source,a,row,whole,schema} of records(part,parts)){
      const proof={...source,verified:false,paths:[]}
      const initial=()=>({...start(structuredClone(row.scene)),focus:row.focus??''})
      try{
        const intact=await apply(initial(),whole,row.calls)
        same(intact.receipt.start,row.expectedStart,'Different intact input')
        if(row.afterDigest)same(intact.receipt.after,row.afterDigest,'Different intact digest')
        else same(intact.next.scene,row.after,'Different intact board')
        proof.intact=intact.receipt
        for(const cuts of source.choices){
          const path={cuts,verified:false,groups:[]}
          proof.paths.push(path)
          summary.attempts++
          try{
            let state=initial(),first=0
            for(const [j,last] of [...cuts,a.units].entries()){
              const indices=a.goals[j].calls
              const inputs=schema.units.slice(first,last)
              const step=await apply(state,inputs,indices.map(i=>row.calls[i]))
              same(step.trace,indices.map(i=>intact.trace[i]),'Different ordered lookup or edit effects')
              path.groups.push({first,last,indices,...step.receipt})
              summary.groups++
              state=step.next
              first=last
            }
            same(state.scene,intact.next.scene,'Different final board')
            same(state.focus,intact.next.focus,'Different final focus')
            same(state.pending,intact.next.pending,'Different pending question')
            same(state.interviewView,intact.next.interviewView,'Different profile')
            path.verified=proof.verified=true
            summary.passed++
          }catch(e){path.error=failures(e)}
        }
      }catch(e){proof.error=failures(e)}
      if(proof.verified)summary.verified++
      output.push(JSON.stringify(proof)+'\n')
      if(++summary.records%100===0)console.log(part,summary.records,summary.verified,summary.passed)
    }
  }finally{await runtime.lib.close();await close()}
  assert(summary.records>0)
  const raw=output.join('')
  summary.raw=sha(raw)
  const zipped=gzipSync(raw)
  summary.compressed=sha(zipped)
  writeFileSync(prefix+'.jsonl.gz',zipped,{flag:'wx'})
  writeFileSync(prefix+'.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
  console.log(summary)
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await run()
