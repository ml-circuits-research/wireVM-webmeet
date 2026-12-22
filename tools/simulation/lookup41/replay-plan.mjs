// Training labels only. Execute one typed goal on the supplied reader output.
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {digest,literal} from '../backward31/core.mjs'
const clean=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
export async function replay(active,row,record,syntax){
  const cfg=active.lib.config
  record.syntax=syntax
  const state=trainingSession(row.scene,row.focus)
  assert.deepEqual(state.scene,row.scene,'Rebuild a non-interactive seed before storing its training plan')
  const tx=request(active,state,sentences(syntax))
  verifyWorld(state,tx)
  const values=tx.inputWires.filter(w=>w.type==='vm.value')
  const calls=[],hits=[]
  record.calls=calls
  record.hits=hits
  for(const goal of row.intents??[row]){
    let index=0
    for(const step of goal.calls){
      const item=structuredClone(step)
      let hint
      if(item.type==='tool.draw-find'){
        hint=goal.hints[index++]
        assert.equal(step.args.query,literal(hint.phrase))
        const phrase=clean(hint.phrase)
        const options=[phrase,'the '+phrase,phrase+' one','the '+phrase+' one']
        const candidates=values.filter(w=>options.includes(clean(get(w,'text'))))
        if(!candidates.length)throw Error('unavailable description')
        item.args.query=candidates.sort((a,b)=>get(b,'text').length-get(a,'text').length)[0].id
      }
      calls.push(item)
      wireTarget(cfg,tx.enc,item)
      await tx.step(item)
      if(hint){
        const w=tx.observations.at(-1)
        assert.equal(w.type,'draw.outcome')
        const o={objects:all(w,'object'),status:get(w,'status'),basis:all(w,'basis')}
        hits.push(o)
        if(o.status!==hint.status||digest([...o.objects].sort())!==digest([...hint.objects].sort()))throw Error('incorrect lookup')
      }
    }
    assert.equal(index,goal.hints.length)
  }
  assert.equal(calls.length,row.calls.length)
  wireTarget(cfg,tx.enc,null)
  const result=await active.remember({...tx.finish(),observations:tx.observations,calls})
  const after=result.session.scene
  const expected=(row.intents??[row]).flatMap(goal=>goal.calls).filter(t=>t.type!=='tool.draw-find')
  // Replay the assigned effects without lookup using the original handles.
  // A wrong result cannot be admitted just because a search succeeded.
  const control=request(active,state,sentences(syntax))
  for(const t of expected)await control.step(t)
  const oracle=control.finish().session
  assert.deepEqual(after,oracle.scene)
  assert.equal(oracle.focus,result.session.focus)
  if(expected.at(-1).type==='tool.draw-ask'){
    assert(result.session.pending)
    assert.deepEqual(result.session.pending[2],hits.at(-1).objects)
  }else assert(!result.session.pending)
  assert(result.replySyntax&&result.presentation.text)
  Object.assign(record,{after,reply:result.presentation.text,replySyntax:result.replySyntax,accepted:true})
}
