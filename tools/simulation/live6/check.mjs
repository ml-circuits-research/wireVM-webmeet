// No provider, weights, new data, or model quality claim. Exercise the changed
// supervision against real typed prefixes of the archived training pilot.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {plans} from '../../interview/briefs.mjs'
import {record,home} from '../record.mjs'
import {describe} from '../character.mjs'
import {request,propose,checkTarget} from './index.mjs'
import {judgments} from './judgments.mjs'

const base=join(home,'batches/live-v4')
const rows=async path=>(await readFile(path,'utf8')).trim().split('\n').map(JSON.parse)
const schedule=await rows(join(home,'authors/brief-pilot.jsonl'))
const archived=await rows(join(base,'requests.jsonl'))
const jobs=JSON.parse(await readFile(join(base,'jobs.json')))
const ratings=await rows(join(base,jobs.rater+'.jsonl'))
const people=await plans()
const {runtime}=await openModel('wireVSS',{weights:false})
const seen={visitors:0,asked:0,low:0,high:0,corrections:0,older:0,offTopic:0}
const unpack=q=>JSON.parse(q.text.split('\n')[0])

async function prefix(v,script,n){
  const {pack,state}=await record(runtime,v,{id:script.id,turns:script.turns.slice(0,n-1)})
  assert(pack.accepted,pack.rejection?.reason)
  return state
}

try{
  for(const s of schedule){
    const {script}=JSON.parse(gunzipSync(await readFile(join(base,s.id+'.json.gz'))))
    const plan=people.find(p=>p.id===s.visitor)
    const v={...plan,bank:plan.bank.map(a=>a.id)}
    const attempts=archived.filter(row=>row.id===s.id&&row.request)
    const first=attempts.find(row=>['answer','resume'].includes(row.request.behaviour))
    assert(first)
    seen.visitors++
    for(const turn of [first,...attempts.filter(row=>row.request.behaviour==='correct')]){
      const {index:n,kind}=turn
      const {history,board}=unpack(turn.request)
      const state=await prefix(v,script,n)
      const view=state.interviewView,current=view.questions.at(-1)
      assert.deepEqual(current,turn.question)
      const q=request(s,v,current,board,history,kind,null,n-1,view)
      const context=unpack(q)
      assert.equal(context.openQuestion,current.prompt)
      assert.equal(context.askedPreference,describe(current.axis,v.reference[current.axis]))
      assert(context.privateBackground.includes(context.askedPreference))
      assert.deepEqual(context.profile.axes,view.axes)
      assert.deepEqual(context.profile.observations.map(o=>o.id),view.observations.map(o=>o.id))
      seen.asked++
      seen[v.reference[current.axis]<3?'low':'high']++
      if(!q.correction)continue
      seen.corrections++
      seen.older+=Number(q.correction.older)
      seen.offTopic+=Number(q.correction.offTopic)
      assert.equal(context.correction.earlierMessage,history[q.correction.turn-1].visitor)
      assert.equal(context.correction.actualPreference,describe(q.correction.axis,v.reference[q.correction.axis]))
      checkTarget({retract:q.correction.id},q,{})
      assert.throws(()=>checkTarget({retract:null},q,{}))
      if(s.id!=='brief-002'||n!==14)continue

      // The v4 collector discarded a valid same-direction proposal on this
      // archived turn. These fixture verdicts test acceptance gates only.
      const part=script.turns[n-1]
      const old=view.observations.find(o=>o.id===part.retract)
      const rating=ratings.find(r=>r.input===turn.input)
      assert.equal(old.score,4)
      const [id,score,word,stated]=rating.scores.find(([id])=>id===old.axis)
      assert.equal(score,5)
      const inputs=judgments(current.prompt,part.say,id,view.observations,history)
      const blind=inputs.replacement
      assert.deepEqual(Object.keys(JSON.parse(blind.body.messages[1].content)),['question','reply','dimension','A','B'])
      const altered=view.observations.map(o=>({...o,score:6-o.score}))
      const other=judgments(current.prompt,part.say,id,altered,history)
      assert.deepEqual(other.replacement.body,blind.body)
      assert.notDeepEqual(other.withdrawal.body,inputs.withdrawal.body)
      const key=Object.keys(inputs.withdrawal.keys).find(k=>inputs.withdrawal.keys[k]===old.id)
      const side=blind.positiveFirst?'A':'B'
      const trial=async (target,choice,attempt={})=>{
        const corrections={async read(tasks){
          assert.deepEqual(tasks.replacement.body,blind.body)
          return {withdrawal:{value:tasks.withdrawal.parse({target})},
            replacement:{value:blind.parse(choice==='unknown'?{choice,strong:false,word:'',stated:false}:{choice,strong:true,word,stated})}}
        }}
        return propose({state,n,part,reference:v.reference,rating,attempt,corrections,history})
      }
      const {calls}=await trial(key,side)
      const turns=[...script.turns.slice(0,-1),{...part,proposal:calls}]
      const result=await record(runtime,v,{id:script.id,turns})
      assert(result.pack.accepted,result.pack.rejection?.reason)
      const active=result.state.interviewView.observations
      assert(!active.some(o=>o.id===old.id))
      assert(active.some(o=>o.turn===n&&o.axis===id&&o.score===score))
      for(const [target,choice,reason] of [['none',side,'withdrawalUnconfirmed'],[key,'unknown','replacementUnknown'],
        [key,side==='A'?'B':'A','replacementDisagreesWithSheet']]){
        const log={}
        await assert.rejects(trial(target,choice,log))
        assert.equal(log.correction.reason,reason)
        assert.deepEqual(log.correction.discardedScores,rating.scores)
        assert(view.observations.includes(old))
      }
      seen.fixture='archive 4 → 5, failed withdrawal, abstention and sheet mismatch'
    }
  }
  assert(seen.visitors===6&&seen.low&&seen.high&&seen.older&&seen.offTopic&&seen.fixture)
  console.log('Live-v6 dry check on archived training prefixes',seen)
}finally{await runtime.lib.close()}
