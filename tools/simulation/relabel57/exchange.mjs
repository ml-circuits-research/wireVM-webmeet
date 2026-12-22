// Re-execute corrected exchange labels with their real turn history. Preserve
// the original session for the next archive assertion. Only training inputs change.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession} from '../live55/world.mjs'

const sha=s=>createHash('sha256').update(s).digest('hex')
const parse=file=>readFileSync(join(process.env.TRAIN58,file),'utf8').trimEnd().split('\n').map(JSON.parse)
const source=parse('exchanges-v1.jsonl')
const changes=new Map()
for(const file of ['correct0',...Array.from({length:6},(_,i)=>'recover'+i)]){
  for(const r of parse(file+'.jsonl')){
    if(r.key!=='exchanges-v1'||r.reason)continue
    const old=source[r.i]
    assert.equal(r.originalLabels,old.relabel.originalLabels)
    const key=sha(JSON.stringify([old.syntax,r.originalLabels,old.source57.scene,old.source57.focus]))
    if(changes.has(key))assert.deepEqual(changes.get(key).plan,r.plan)
    changes.set(key,r)
  }
}

export async function exchange(active,state,syntax,calls,result){
  const audit=result.enc.audit
  const key=sha(JSON.stringify([audit.syntax,audit.relabel.originalLabels,state.scene,state.focus]))
  const fix=changes.get(key)
  const opening=!audit.history&&!state.scene.objects.length&&!state.scene.bars.length&&!state.scene.layout
  if(!opening&&!fix)return result
  let current=state
  if(opening){
    const live=trainingSession()
    assert(!state.focus&&!state.pending)
    current={...state,...live,current:undefined}
  }
  const program=fix?.plan??audit.relabel.plan??calls
  const before=active.host.nominalSpans
  try{
    active.host.nominalSpans=true
    const tx=request(active,current,sentences(syntax)),targets=[]
    const {enc}=tx
    assert.equal(enc.context.history,audit.history)
    assert.deepEqual(enc.context.turns,audit.turns)
    if(opening)assert(tx.stateWires.some(w=>w.type==='draw.layout'))
    for(const c of program){
      targets.push(wireTarget(active.lib.config,enc,c))
      await tx.step(c)
    }
    targets.push(wireTarget(active.lib.config,enc,null))
    const final=tx.finish()
    assert.equal(final.response,result.response)
    assert.equal(final.interviewQuestion,result.interviewQuestion)
    assert.deepEqual(final.session.scene.objects,result.session.scene.objects)
    assert.deepEqual(final.session.scene.bars,result.session.scene.bars)
    assert.deepEqual(final.session.pending,result.session.pending)
    assert.equal(final.session.focus,result.session.focus)
    assert.equal(final.session.interview?.toSOP(),result.session.interview?.toSOP())
    const replacement=fix?{
      originalLabels:fix.originalLabels,labels:fix.labels,plan:fix.plan,bindings:fix.bindings,
      refs:fix.bindings.length,added:fix.plan.length-calls.length
    }:audit.relabel
    enc.audit={...audit,...enc.context,relabel:replacement,labels:fix?.labels??audit.labels,
      liveOpening:opening,corrected:!!fix}
    return {...result,enc,targets}
  }finally{active.host.nominalSpans=before}
}
