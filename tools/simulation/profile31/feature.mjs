// Experimental VSS feature. The group belongs to the open question at request entry.
// Its lookup cannot see a later question, utterance text, visitor plan or expected direction.
import {get} from '../../../wireVMTools/common/wires.mjs'
import {hasher} from '../../../models/common/encoder.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {ask} from '../../interview/observations.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {assert,digest} from './common.mjs'

export function activeGroup(state){
  const world=state.interview
  if(!world)return null
  const open=world.select('profile.question').filter(w=>!world.select('profile.answer',{question:w.id}).length)
  if(!open.length)return null
  assert.equal(open.length,1)
  const axis=world.get(get(open[0],'axis'))
  const group=get(axis,'group')
  assert(group)
  return group
}
export function crossing(values,group,bins){
  if(!group)return []
  const pair=hasher(bins)
  return values.map(value=>pair(group,String(value))[2])
}
export function extendedModel(model){
  return {run(runtime,state,reading){
    const group=activeGroup(state)
    const bins=runtime.lib.config.bins
    return request(runtime,state,reading).predict({begin(){
      const choose=model.begin()
      return enc=>{
        const ordinary=enc.currentValues
        const currentValues=ordinary.concat(crossing(ordinary,group,bins))
        return choose({...enc,currentValues})
      }
    }})
  }}
}
export function opened(tools,available,row){
  const state=start(initial([]))
  available.splice(0,available.length,...policyConfig.bank)
  if(!row.axis){
    assert.equal(activeGroup(state),null)
    return state
  }
  available.sort((x,y)=>Number(y.id===row.axis)-Number(x.id===row.axis))
  const {world,question}=tools.execute(tools.initial,0,[],[ask])
  assert.equal(question,row.question)
  assert.equal(digest(world.toSOP()),row.state)
  state.interview=world
  state.interviewView=tools.snapshot(world)
  assert.equal(activeGroup(state),row.group)
  return state
}
