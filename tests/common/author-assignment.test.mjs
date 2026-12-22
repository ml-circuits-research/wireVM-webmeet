// Offline dispatch contract. No provider calls.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {validateAssignments,reserve,beforeWriting} from '../../tools/simulation/contrasts74/dispatch.mjs'
const list=Array.from({length:103},(_,k)=>({id:'p'+k,key:'worldAndPlan'+k,campaign:'author'}))
const packets=[{i:0,ids:list.slice(0,100).map(x=>x.id)},{i:1,ids:list.slice(100).map(x=>x.id)}]
test('one writer owns each plan and the final packet holds only the remaining plans',()=>{
  assert.equal(validateAssignments({author:packets},list),103)
  assert.throws(()=>validateAssignments({author:packets,other:packets},list),/different writer/)
  assert.throws(()=>validateAssignments({author:packets},[...list,{...list[0],id:'clone'}]),/Duplicate world/)
  assert.throws(()=>validateAssignments({author:[packets[0]]},list),/Unassigned/)
  assert.throws(()=>validateAssignments({author:[packets[0],{i:1,ids:['p1']}]},list),/already assigned/)
  assert.throws(()=>validateAssignments({author:[{i:0,ids:list.map(x=>x.id)}]},list),/Batch size/)
  assert.throws(()=>validateAssignments({author:[{i:0,ids:['p1']},packets[1]]},list),/last batch/)
})
test('dispatch is reserved even when no output exists yet',()=>{
  const path=join(mkdtempSync(join(tmpdir(),'assignment-')),'reservation.json')
  reserve(path,{packet:4})
  assert.throws(()=>reserve(path,{packet:5}),/Already dispatched/)
  assert.deepEqual(JSON.parse(readFileSync(path)),{packet:4})
  assert.throws(()=>beforeWriting('opusmixed72',{}),/read only/)
  assert.throws(()=>beforeWriting('composeauthor60',{}),/read only/)
})
