// Compare both observation layouts on identical executed training turns.
// This check never loads a policy archive or credits a teacher decision.
import {readFile,writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {dataset,openModel} from '../../models/common/release.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {space} from '../../models/common/space.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {start,initial} from '../../wireVMTools/diagram/scene.mjs'
import {ask} from '../interview/observations.mjs'
import {digest} from '../interview/sol.mjs'
import {policy} from './arms.mjs'

const dir=join(dataset,'datasets/common/simulation/batches/consensus-v1')
const raw=gunzipSync(await readFile(join(dir,'records.jsonl.gz')))
const {sha256}=JSON.parse(await readFile(join(dir,'manifest.json')))
assert.equal(digest(raw),sha256)
const corpus=raw.toString().trimEnd().split('\n').map(JSON.parse)
const find=q=>policyConfig.bank.find(e=>e.question===q)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
try{
  const list=[]
  const same=await policy(runtime,'uniform',list)
  const changed=await policy(runtime,'distinct',list)
  const cfg=changed.lib.config
  const transform=space(cfg)
  const old=cfg.classes.indexOf('profile.open-reading')
  const past=cfg.classes.indexOf('profile.past-reading')
  assert(old>0&&past>0&&past!==old)
  assert.deepEqual(cfg.domain,same.lib.config.domain)
  const results={corpus:sha256,turns:0,targets:0,roles:changed.historyRoles,byAnswer:[]}
  for(const visitor of corpus){
    list.splice(0,list.length,find(visitor.turns[0].open.prompt))
    const tools=same.interview
    const {world}=tools.execute(tools.initial,0,[],[ask])
    let state={...start(initial([])),interview:world,interviewView:tools.snapshot(world)}
    for(const [i,t] of visitor.turns.entries()){
      const stats=results.byAnswer[i]??={answer:i+1,current:0,previous:0,turns:0,withoutVisibleHistory:0}
      assert.equal(state.interviewView.questions.at(-1).prompt,t.open.prompt)
      list.splice(0,list.length,find(t.response))
      const a=request(same,state,sentences(t.syntax)),b=request(changed,state,sentences(t.syntax))
      assert.deepEqual(a.enc.handles,b.enc.handles)
      assert.equal(a.enc.worldCount,b.enc.worldCount)
      const closed=new Set(b.markers.filter(w=>w.type==='profile.answer').map(w=>get(w,'question')))
      const markers=b.markers.filter(w=>w.type==='profile.open-reading')
      const earlier=markers.filter(w=>closed.has(get(w,'question')))
      const now=markers.filter(w=>!closed.has(get(w,'question')))
      assert.deepEqual([...new Set(now.map(w=>get(w,'question')))], [state.interviewView.questions.at(-1).id])
      stats.current+=now.length
      stats.previous+=earlier.length
      stats.turns++
      if(!earlier.length)stats.withoutVisibleHistory++
      const changedAt=new Set(earlier.map(w=>a.enc.handles.indexOf(w.id)))
      for(const [n,f] of b.enc.features.entries()){
        const pos=cfg.public.length+n
        if(changedAt.has(pos)){
          assert.equal(a.enc.types[pos],old)
          assert.equal(b.enc.types[pos],past)
          const before=transform(a.enc.features[n]).edges,after=transform(f).edges
          assert.deepEqual(before.map(e=>e[0]),after.map(e=>e[0]))
          assert.deepEqual(after.map(e=>e[1]),changed.historyRoles)
        }else{
          assert.equal(a.enc.types[pos],b.enc.types[pos])
          assert.deepEqual(f,a.enc.features[n])
        }
      }
      for(const step of t.steps){
        for(const tx of [a,b]){
          assert.deepEqual(wireTarget(cfg,tx.enc,step.call),step.target)
          await tx.step(step.call)
        }
        results.targets++
      }
      for(const tx of [a,b])assert.deepEqual(wireTarget(cfg,tx.enc,null),t.stop)
      results.targets++
      const first=a.finish(),second=b.finish()
      assert.equal(first.response,t.response)
      assert.equal(second.response,t.response)
      assert.equal(first.session.interview.toSOP(),second.session.interview.toSOP())
      state=second.session
      results.turns++
    }
    assert.equal(state.interview.toSOP(),visitor.final.profile)
  }
  assert.equal(results.turns,510)
  const text=JSON.stringify(results,null,2)+'\n'
  const file=join('tests/lineage/simulation/history.json')
  if(process.argv[2]==='--write')await writeFile(file,text,{flag:'wx'})
  else assert.equal(await readFile(file,'utf8'),text)
  console.log(text)
}finally{await runtime.lib.close()}
