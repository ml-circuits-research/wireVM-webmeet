// Check that the ordinary SOP input exposes every required argument and STOP.
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {load,put,digest} from './core.mjs'

const smoke=process.argv.includes('--smoke'),prefix=smoke?'smoke-':''
const goals=new Map(load('goals.jsonl').map(g=>[g.parent,g]))
const readings=new Map(load(prefix+'readings.jsonl').map(r=>[r.input,r]))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
async function execute(state,syntax,calls){
  const t=request(active,state,sentences(syntax))
  const targets=[]
  for(const c of calls){
    targets.push(wireTarget(cfg,t.enc,c))
    await t.step(c)
  }
  targets.push(wireTarget(cfg,t.enc,null))
  return {...t.finish(),targets,observations:t.observations,calls}
}
const out=[],failed=[]
try{
  for(const r of load(prefix+'requests.jsonl')){
    const {id,parent,writer,say,earlier,branch}=r
    const {scene,branches,size,how}=goals.get(parent)
    const {calls,prior,goal,reply}=branches[branch]
    const history=[]
    try{
      if(r.error)throw Error('writer: '+r.error)
      let state=start(scene)
      if(earlier){
        const past=readings.get(digest(earlier))
        if(!past?.syntax||past.error)throw Error('Missing history reading')
        const e=await active.remember(await execute(state,past.syntax,prior))
        state=e.session
        assert.equal(e.response,reply)
        assert.deepEqual(state.scene,scene)
        assert.equal(state.focus,'')
        history.push({scene,focus:'',say:earlier,syntax:past.syntax,calls:prior,after:state.scene,reply})
      }
      const current=readings.get(digest(say))
      if(!current?.syntax||current.error)throw Error('Missing user reading')
      const e=await execute(state,current.syntax,calls)
      assert.deepEqual(e.session.scene,goal)
      assert(!e.session.pending)
      assert.deepEqual(e.session.interviewView,active.interview.snapshot())
      out.push({id,split:'train',parent,writer,size,how,history,say,syntax:current.syntax,scene,focus:'',calls,after:goal,reply:e.response})
    }catch(e){failed.push({id,error:e.message.slice(0,320)})}
  }
  put(prefix+'reachable.jsonl',out)
  put(prefix+'unreachable.jsonl',failed)
  console.log('Reachable',out.length,'unreachable',failed.length,failed.slice(0,2))
}finally{await closeReader();await runtime.lib.close()}
