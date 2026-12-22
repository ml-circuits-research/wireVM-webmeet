// Independent development boards. The evaluator passes only an initial world and an rVSS reading.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {isDeepStrictEqual as equal} from 'node:util'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {loadCandidate} from '../load.mjs'
import {file,digest} from '../backward31/core.mjs'
import {closeReader} from '../exchanges/reader.mjs'

const [mode,stage,writer,execution='atomic']=process.argv.slice(2)
assert(['wireVSS','toolVSS'].includes(mode)&&/^[a-z]+[0-9]+$/.test(stage))
assert(['opus','sonnet','haiku','sol','terra','luna'].includes(writer))
assert(['atomic','partial'].includes(execution))
const base=new URL('../../../tests/lineage/simulation/composition60/',import.meta.url)
const result=new URL(stage+'/',base)
mkdirSync(result,{recursive:true})
const name=[mode,writer,execution].join('-')
assert(!existsSync(new URL(name+'.jsonl.gz',result)))
const archive=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-'+stage+'-731.zip',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const id=hash(readFileSync(archive))
assert.equal(JSON.parse(readFileSync(new URL(archive.href.replace(/zip$/,'json')))).sha256,id)
const data=k=>file('../composition60/'+k)
const text=k=>gunzipSync(readFileSync(data(k))).toString()
const plans=text('plans.jsonl.gz')
const all=plans.trimEnd().split('\n').map(JSON.parse)
const held=new Map(all.filter(p=>p.split==='writer-transfer').map(p=>[p.id,p]))
const fixture=JSON.parse(readFileSync(data('transfer/'+writer+'.json')))
const raw=text('transfer/'+writer+'.jsonl.gz')
assert.equal(digest(plans),fixture.plans)
assert.equal(digest(raw),fixture.raw)
assert.equal(fixture.split,'writer-transfer')
const inputs=raw.trimEnd().split('\n').map(JSON.parse)
assert.equal(new Set(inputs.map(r=>r.parent)).size,held.size)
assert.equal(inputs.length,held.size)
assert(inputs.every(r=>held.has(r.parent)))
assert(all.filter(r=>r.split==='train').every(r=>!held.has(r.id)))

function effects(plan,scene){
  const original=new Set(plan.scene.objects.map(o=>o.id))
  return plan.intents.map(({intent,hints})=>{
    const {action,value}=intent
    const [first,second]=hints.map(h=>h.objects[0])
    const target=scene.objects.find(o=>o.id===first)
    if(action==='arrow')return scene.objects.some(o=>!original.has(o.id)&&o.kind==='edge'&&o.start===first&&o.end===second)
    if(action==='node')return scene.objects.some(o=>!original.has(o.id)&&o.kind==='node'&&o.label===value)
    if(action==='rename')return target?.label===value
    assert(['colour','size','shape'].includes(action))
    return target?.[action]===value
  })
}
// Retain a reconstructible scene delta, including every unexpected change.
function delta(before,after){
  const result={}
  for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
    if(equal(before[k],after[k]))continue
    if(k!=='objects'){result[k]=after[k];continue}
    result.objects=after.objects.map(o=>equal(before.objects.find(x=>x.id===o.id),o)?o.id:o)
  }
  const rebuilt={...before,...result}
  if(result.objects)rebuilt.objects=result.objects.map(o=>typeof o==='string'?before.objects.find(x=>x.id===o):o)
  assert.deepEqual(rebuilt,after)
  return result
}
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,
  {reusePrefix:false,acknowledgement:true,partialResults:execution==='partial'})
const rows=[]
async function run(scene,focus,syntax){
  const session=trainingSession(scene,focus)
  const t=performance.now()
  const tx=request(runtime,session,sentences(syntax))
  verifyWorld(session,tx)
  const input=digest([tx.enc.features,tx.enc.handles])
  const outcome=await tx.predict(model)
  return {outcome,input,durationMs:performance.now()-t}
}
try{
  for(const r of inputs){
    const plan=held.get(r.parent)
    const actions=plan.intents.map(g=>g.intent.action)
    const entry={id:r.id,parent:r.parent,actions,available:!!r.say,read:!!r.syntax,replay:r.accepted}
    if(!r.say||!r.syntax){
      rows.push({...entry,pass:false,steps:actions.map(()=>false),error:r.error})
      continue
    }
    const {outcome,input,durationMs}=await run(plan.scene,plan.focus,r.syntax)
    const {calls,error,session,partial,interrupted,decisions}=outcome
    const after=session.scene
    const steps=effects(plan,after)
    const exact=digest(after)===plan.effect
    assert(!exact||steps.every(Boolean))
    const extra=calls.some(c=>!c.type.startsWith('tool.draw-'))
    const pass=exact&&!error&&!partial&&!interrupted&&!session.pending&&!extra
    rows.push({...entry,input,durationMs,decisions,calls,error,partial,interrupted,
      pending:session.pending,extra,steps,exact,pass,delta:delta(plan.scene,after),after:digest(after)})
    if(rows.length%100===0)console.log(name,rows.length)
  }
}finally{
  await runtime.lib.close()
  await closeReader()
}
const sum=f=>rows.reduce((s,r)=>s+Number(f(r)),0)
const body=rows.map(r=>JSON.stringify(r)+'\n').join('')
const count={mode,stage,writer,execution,model:id,plans:fixture.plans,inputs:fixture.raw,raw:digest(body),
  evaluator:hash(readFileSync(new URL(import.meta.url))),n:rows.length,available:sum(r=>r.available),
  read:sum(r=>r.read),pass:sum(r=>r.pass),exact:sum(r=>!!r.exact),effects:sum(r=>r.steps.filter(Boolean).length),
  goals:sum(r=>r.steps.length),failed:sum(r=>!!r.error),partial:sum(r=>!!r.partial)}
writeFileSync(new URL(name+'.jsonl.gz',result),gzipSync(body),{flag:'wx'})
writeFileSync(new URL(name+'.json',result),JSON.stringify(count,null,2)+'\n',{flag:'wx'})
console.log(count)
