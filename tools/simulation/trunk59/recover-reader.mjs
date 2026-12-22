// Replay newly readable visitor turns against the original training actions.
// This is a training diagnostic. No model-selected actions are scored here.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {suite,contract} from '../conversationPlans38/run.mjs'
import {replay} from '../lookup41/replay-plan.mjs'
import {digest} from '../backward31/core.mjs'

const root=new URL('../../../../',import.meta.url)
const dir=new URL('sop-llm-dataset/datasets/common/simulation/batches/',root)
const inputs=new URL('soplang-nlu/tests/fixtures/webmeet/',root)
const read=file=>gunzipSync(readFileSync(file)).toString().trimEnd().split('\n').map(JSON.parse)
const key=r=>r.source+'/'+r.id
const items=read(new URL('failures.jsonl.gz',inputs))
const repaired=new Map(read(new URL('after.jsonl.gz',inputs)).map(r=>[key(r),r]))
const {run,active,close}=await suite({interactive:true})
active.host.nominalSpans=true
const joint=process.argv.includes('--joint')
const prefix=joint?'reader-joint':'reader-replay'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.host.nominalSpans=true
runtime.inputCondition='input4'
const acknowledgements=await policy(runtime,'frozen')
const audit=[],records=[]
try{
  for(const source of new Set(items.map(r=>r.source))){
    const group=source.endsWith('.gz')?'diagram':'profile'
    const path=group==='profile'?'response48/'+source+'/records.jsonl.gz':'lookup41/receipts/'+source
    const ids=new Set(items.filter(r=>r.source===source).map(r=>r.id))
    const rows=read(new URL(path,dir)).filter(r=>ids.has(r.id))
    assert.equal(rows.length,ids.size)
    const wanted=new Set(rows.map(r=>r.origin))
    const plans=group==='diagram'?new Map(read(new URL('lookup41/'+source.split('-')[0]+'.jsonl.gz',dir))
      .filter(r=>wanted.has(r.id)).map(r=>[r.id,r])):null
    for(const row of rows){
      const {id}=row
      const result=repaired.get(key({source,id}))
      const rec={source,group,id,reading:result.valid}
      audit.push(rec)
      if(!result.valid)continue
      rec.input=digest(result.sop)
      if(group==='profile'){
        const axis=row.axisFirst
        const question=contract.bank.find(q=>q.id===axis).question
        const steps=row.failure.steps
        assert.equal(steps.length,2)
        const updated=await run({id,kind:row.kind,parent:row.parent,origin:row.origin,axis,question,steps},
          {turns:[row.turns[0],{say:steps[1].say,syntax:result.sop}]})
        rec.accepted=updated.accepted
        if(rec.accepted)records.push({group,source,id,record:updated})
        else rec.reason=updated.failure?.error??'unreachable or silent'
      }else{
        const plan=plans.get(row.origin)
        assert.equal(plan.split,'train')
        const updated={id,writer:row.writer,say:row.say,origin:row.origin,parent:row.parent}
        try{
          await replay(joint&&source.startsWith('controls')?acknowledgements:active,plan,updated,result.sop)
          rec.accepted=updated.accepted
          records.push({group,source,id,record:updated})
        }catch(e){rec.accepted=false;rec.reason=e.message.slice(0,180)}
      }
    }
  }
}finally{await close();await runtime.lib.close()}
assert.equal(audit.length,items.length)
const dest=new URL('../../../tests/lineage/simulation/trunk59/',import.meta.url)
const counts={}
for(const r of audit){
  const s=counts[r.group]??={rows:0,readable:0,confirmed:0}
  s.rows++
  if(r.reading)s.readable++
  if(r.accepted)s.confirmed++
}
const raw=records.map(r=>JSON.stringify(r)+'\n').join('')
writeFileSync(new URL(prefix+'.jsonl.gz',dest),gzipSync(raw),{flag:'wx'})
writeFileSync(new URL(prefix+'.json',dest),JSON.stringify({counts,hash:digest(raw),audit},null,2)+'\n',{flag:'wx'})
console.log(counts)
