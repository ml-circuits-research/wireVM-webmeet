// Offline question-bank audit. No visitor answers and no learned policy calls.
import {plans,writing} from './briefs.mjs'
import {digest} from './sol.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
import {config} from '../../models/profiling/interview/config.mjs'
import {ask} from './observations.mjs'
import assert from 'node:assert/strict'
const list=await plans()
const rows=[]
for(const p of list){
  const t=interviewTools(config,p.bank)
  const {world,question}=t.execute(t.initial,0,[],[ask])
  const q=t.snapshot(world).questions[0]
  assert.equal(q.axis,p.bank[0].id)
  assert.equal(question,p.bank[0].question)
  assert.equal(writing(p,q,[]).intended[0],q.axis)
  rows.push({id:p.id,wave:p.wave,axis:q.axis,side:Math.sign(p.reference[q.axis]-3),
    prompt:digest(question),background:digest(p.brief)})
}
console.log(JSON.stringify({plan:digest(JSON.stringify(list)),count:rows.length,rows},null,2))
