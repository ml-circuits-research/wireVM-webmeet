// No weights. Check the world circuit, the fixed controls and stored training programs.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {dataset,openModel} from '../../../models/common/release.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {ask} from '../../interview/observations.mjs'
import {digest} from '../../interview/sol.mjs'
import {compile,withDefinitions} from './policy.mjs'
const read=path=>readFile(join(dataset,path))
const definitions=JSON.parse(await read('worlds/profiling/editor/interview/definitions-rvss.json'))
const corpus='datasets/common/simulation/batches/consensus-v1/'
const raw=gunzipSync(await read(corpus+'records.jsonl.gz'))
assert.equal(digest(raw),JSON.parse(await read(corpus+'manifest.json')).sha256)
const training=raw.toString().trimEnd().split('\n').map(JSON.parse)
const people=[]
for(const k of ['dev-a','dev-b','dev-c']){
  const bytes=await read('datasets/profiling/interview-v6/development/'+k+'.jsonl')
  people.push(...bytes.toString().trimEnd().split('\n').map(JSON.parse))
}
assert.equal(people.length,108)
const actual=new Set(definitions.readings.map(r=>r.prompt))
const exactRepeats=people.flatMap(v=>v.answers).filter(t=>actual.has(t)).length
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const {bank}=policyConfig
const find=text=>bank.find(q=>q.question===text)
try{
  const source=compile(runtime,definitions)
  const counts=Object.fromEntries([...source.table].map(([k,g])=>[k,g.length]))
  const report={definitions:source.sha256,reader:definitions.reader,skipped:source.skipped,
    total:source.all.length,counts,exactRepeats,training:digest(raw),arms:{}}
  const lengths=new Map()
  for(const condition of ['none','asked','all']){
    const list=[]
    const active=await withDefinitions(runtime,condition,list)
    const tools=active.interview
    const config=active.lib.config
    const stats={menu:config.dataset,capacity:config.positions,turns:0,maxPositions:0,maxWork:0}
    for(const s of training){
      list.splice(0,list.length,find(s.turns[0].open.prompt))
      const {world}=tools.execute(tools.initial,0,[],[ask])
      let state={...start(initial([])),interview:world,interviewView:tools.snapshot(world)}
      for(const t of s.turns){
        assert.equal(state.interviewView.questions.at(-1).prompt,t.open.prompt)
        list.splice(0,list.length,find(t.response))
        const tx=request(active,state,sentences(t.syntax))
        const extra=tx.enc.definitionCount
        const count=condition==='none'?0:condition==='asked'?counts['axis.'+t.open.axis]:source.all.length
        assert.equal(extra,count)
        for(const step of t.steps){
          wireTarget(config,tx.enc,step.call)
          await tx.step(step.call)
        }
        wireTarget(config,tx.enc,null)
        const size=tx.enc.features.length
        const key=s.visitor+'/'+t.index
        if(condition==='none')lengths.set(key,[size,tx.enc.worldCount])
        assert.deepEqual([size-extra,tx.enc.worldCount-extra],lengths.get(key))
        const result=tx.finish()
        assert.equal(result.response,t.response)
        state=result.session
        stats.maxPositions=Math.max(stats.maxPositions,size)
        stats.maxWork=Math.max(stats.maxWork,size-tx.enc.worldCount)
        assert(size<=config.positions)
        stats.turns++
      }
      assert.equal(state.interview.toSOP(),s.final.profile)
    }
    assert.equal(stats.turns,510)
    report.arms[condition]=stats
    console.log(condition,stats)
  }
  console.log('Definition rows',source.all.length,'skipped',source.skipped.length,'exact repeats in 540 replies',exactRepeats)
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
}finally{await runtime.lib.close()}
