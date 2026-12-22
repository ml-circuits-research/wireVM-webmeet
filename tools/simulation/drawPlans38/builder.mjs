import assert from 'node:assert/strict'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {render,verifyImage} from '../../../wireVMTools/diagram/svg.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {digest} from '../backward31/core.mjs'
import {menu,classes,catalog} from './menu.mjs'
import {tool} from './world.mjs'

const cfg={...menu,classes,public:catalog}
assert.equal(catalog.length,menu.constants)
export function builder(runtime){
  const c=runtime.host
  function replay(state,provided,execute){
    const result={calls:[],stages:[],ok:false}
    let stage='begin'
    try{
      const tx=begin(c,runtime.parse,state,[],provided)
      const enc=encodeCircuit(cfg,tx.state,tx.inputs)
      function step(call){
        stage='pointers'
        result.calls.push(call)
        const target=wireTarget(cfg,enc,call)
        const types=target.slice(2).filter(i=>i>=0).map(i=>classes[enc.types[i]])
        stage='step'
        const events=tx.step(call)
        result.stages.push({types,events:events.map(w=>w.type)})
        assert.equal(events[0].type,call.type)
        enc.add(events)
        return events.find(w=>w.type==='draw.selection')?.id
      }
      execute(step)
      stage='finish'
      const txResult=tx.finish()
      const {scene,focus,pending}=txResult.session
      Object.assign(result,{ok:true,goal:scene,focus,pending,reply:txResult.response,
        image:txResult.svg?digest(txResult.svg):null})
      return {result,session:txResult.session}
    }catch(error){
      return {result:{...result,failed:stage,reason:error.message}}
    }
  }
  const selectOut=new Set(['tool.draw-all','tool.draw-pair','tool.draw-include'])
  function witness(item,row){
    const {scene,history,provided,call,selection}=item
    verifyImage(c,scene,render(c,scene))
    let state=start(scene)
    for(const turn of history){
      const {result,session}=replay(state,turn.provided,step=>turn.calls.forEach(step))
      assert(result.ok,result.reason)
      Object.assign(turn,{reply:result.reply,goal:result.goal,focus:result.focus,pending:result.pending})
      state=session
    }
    const direct=replay(state,provided,step=>step(call)).result
    const preliminary=selectOut.has(call.type)
    if(direct.stages.length)assert.deepEqual(direct.stages[0].types,row.types)
    let composed
    if(selection||preliminary){
      composed=replay(state,provided.filter(w=>w.type!=='draw.selection'),step=>{
        const q=structuredClone(call)
        if(selection){
          const [first,second]=selection.members
          const selected=step(selection.scope==='all'?tool('all',{revision:'rev'}):tool('pair',{first,second}))
          q.args[q.type==='tool.draw-include'?'selection':'members']=selected
        }
        const members=step(q)
        if(preliminary)step(tool('layout',{members,axis:'p.row'}))
      }).result
      if(composed.ok&&direct.ok)assert.deepEqual(composed.goal,direct.goal)
    }
    const accepted=composed?.ok??direct.ok
    const form=accepted?(composed?'composition':history.length?'prior-turn':'single'):'rejected'
    return {...item,before:{scene:state.scene,focus:state.focus,pending:state.pending},direct,composed,form}
  }
  return {replay,witness}
}
