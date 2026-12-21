// Offline training annotation replay. The node count comes only from the author's
// structured training target. No test text or production chat enters this program.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dataset,openModel} from '../../models/common/release.mjs'
import {program,sentences} from '../../models/common/training/translate.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'
import manifest from '../../../nlu-demo/docs/build/manifest.mjs'
const docs=new URL('../../../nlu-demo/docs/',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
const name='counted-shapes-v1'
const home=join(dataset,'datasets/diagram',name)
const out=process.argv[2]
const cases=[],sources={}
for(const author of ['data','transfer']){
  const file='agent-'+author+'.jsonl'
  const raw=await readFile(join(home,file),'utf8')
  sources[file]=hash(raw)
  const rows=raw.trim().split('\n').map(JSON.parse)
  assert.equal(rows.length,36)
  for(const v of rows){
    assert.equal(v.split,'train')
    const turns=v.turns??[{say:v.say,count:v.count}]
    assert.equal(turns.length,author==='data'?1:2)
    assert(turns.every(t=>Number.isInteger(t.count)&&t.count>0&&typeof t.say==='string'&&t.say.trim()))
    assert(turns.reduce((n,t)=>n+t.count,0)<=12)
    cases.push({session:v.id,turns})
  }
}
assert.equal(new Set(cases.map(c=>c.session)).size,cases.length)
await mkdir(out)
globalThis.fetch=async url=>{
  assert(new URL(url).href.startsWith(docs.href))
  return new Response(await readFile(new URL(url)))
}
const {createReader,rvss}=await import('../../../nlu-demo/docs/build/nlu/soplang-nlu.mjs')
const weights=await readFile(new URL('build/nlu/rvss.zip',docs))
const reader=hash(weights)
assert.equal(reader,manifest.files['nlu/rvss.zip'].sha256)
const engine=await createReader({strategy:rvss,readings:1,modelUrl:Uint8Array.from(weights).buffer})
const {runtime}=await openModel('wireVSS',{weights:false})
const {config}=runtime.lib
const report={sources,reader,accepted:0,rejected:0,trainingTurns:0,counts:{}}
const append=(kind,v)=>writeFile(join(out,kind+'.jsonl'),JSON.stringify(v)+'\n',{flag:'a'})
try{
  for(const {session,turns} of cases){
    const rows=[],steps=[]
    let expectedTotal=0,state=start(initial([]))
    for(const [turn,{say:text,count}] of turns.entries()){
      const step={turn,count,text}
      steps.push(step)
      try{
        const reading=await engine.propose(text)
        const syntax=reading.candidates[0]?.sop
        assert(syntax,reading.error??'No reading')
        step.syntax=syntax
        const tx=request(runtime,state,sentences(syntax))
        const targets=Array.from({length:count},()=>({type:'tool.draw-shape',args:{shape:'p.node'}}))
        for(const item of targets){
          wireTarget(config,tx.enc,item)
          await tx.step(item)
        }
        wireTarget(config,tx.enc,null)
        assert(tx.enc.features.length<=config.positions)
        step.positions=tx.enc.features.length
        const result=tx.finish()
        step.after=dump(runtime.host,result.session)
        state=restore(runtime.host,step.after)
        expectedTotal+=count
        const {objects,bars}=state.scene
        assert.equal(objects.length,expectedTotal)
        assert(objects.every(o=>o.kind==='node'))
        assert.equal(new Set(objects.map(o=>o.label)).size,expectedTotal)
        assert.equal(bars.length,0)
        rows.push({module:'diagram',source:name,split:'train',session,turn,text,syntax,
          calls:program(targets),expected:result.response})
      }catch(e){step.error=e.message;break}
    }
    const accepted=rows.length===turns.length
    await append('traces',{id:session,accepted,steps})
    if(accepted){
      await append('verified',rows)
      for(const t of turns)report.counts[t.count]=(report.counts[t.count]??0)+1
      report.trainingTurns+=turns.length
      report.accepted++
    }else report.rejected++
    console.log(session,accepted?'accepted':steps.at(-1).error)
  }
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}finally{await engine.close();await runtime.lib.close()}
