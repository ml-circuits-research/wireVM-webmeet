// Policy-only, free decoding from the *pre-turn* state. Labels are accessible only to grade().
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {isDeepStrictEqual as same} from 'node:util'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {restoreSession,consequence} from './state.mjs'
import {digest} from '../backward31/core.mjs'

const [mode,stage,cohort='trunk59',option='live',part='0',parts='1']=process.argv.slice(2)
assert(['toolVSS','wireVSS'].includes(mode)&&[stage,cohort].every(s=>/^[a-z]+[0-9]+$/.test(s)))
assert(['live','partial','packed'].includes(option))
assert(+part>=0&&+part<+parts)
const dir=new URL('../../../tests/lineage/simulation/train70/',import.meta.url)
const file=path=>new URL(path,dir)
const archive=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-'+stage+'-731.zip',import.meta.url)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const archiveId=sha(readFileSync(archive))
const sample=JSON.parse(readFileSync(file('sample-'+cohort+'.json')))
const body=gunzipSync(readFileSync(file('inputs-'+cohort+'.jsonl.gz')))
const rows=body.toString().trimEnd().split('\n').map(JSON.parse)
assert.deepEqual(rows.map(r=>r.uid),sample.rows.map(x=>x.uid))
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false,acknowledgement:true,partialResults:option==='partial'})
const log=[]
function firstStep(want,got){
  for(let i=0;i<=Math.max(want.length,got.length);i++){
    const a=want[i],b=got[i]
    if(!a&&!b)return null
    if(!a||!b)return {at:i,error:'STOP',want:a?.type??'STOP',got:b?.type??'STOP'}
    if(a.type!==b.type)return {at:i,error:'operation',want:a.type,got:b.type}
    if(!same(a.args,b.args))return {at:i,error:'argument',op:a.type,slots:Object.keys(a.args).filter(k=>a.args[k]!==b.args[k])}
  }
}
function grade({uid,source,id,reference,methods,count,history,disjoint,label,initialDigest},run){
  const {prediction,duration,start}=run
  const {calls,error,session,response,decisions,partial,interrupted}=prediction
  const complete=!error&&!partial&&!interrupted
  const first=firstStep(label.calls,calls)
  // A truncated decision is never counted as a learned STOP.
  if(first?.got==='STOP'&&!complete)first.got='interruption'
  const after=JSON.parse(JSON.stringify(consequence(runtime,session)))
  const equal=complete&&same(label.after,after)
  return {uid,source,id,reference,methods,count,history,disjoint,unchangedInput:initialDigest===start,
    exact:complete&&!first,sameScene:complete&&same(label.after.scene,after.scene),sameState:equal,
    equivalent:equal&&(!label.readOnly||response===label.reply),
    first:first??(complete?null:{error:'executor'}),failed:!!error,
    duration,calls,error,partial,interrupted,decisions,response,after}
}
try{
  for(const [i,r] of rows.entries()){
    if(i%Number(parts)!==Number(part))continue
    const state=restoreSession(runtime,r)
    if(option==='packed'){
      runtime.host.valueProjection=r.projection
      runtime.host.nominalSpans=r.spans||stage!=='trunk59'&&r.source.includes('lookup41-')
    }
    const t=performance.now()
    const turn=request(runtime,state,sentences(r.syntax))
    const start=digest([turn.enc.features,turn.enc.handles])
    const prediction=await turn.predict(model)
    const duration=performance.now()-t
    log.push(grade(r,{prediction,start,duration}))
    if(log.length%100===0)console.log(mode,stage,part,log.length)
  }
}finally{await runtime.lib.close();await closeReader()}
const raw=log.map(row=>JSON.stringify(row)+'\n').join('')
const key=[mode,stage,cohort,option,part,parts].join('-')
const name=file(key+'.jsonl.gz')
assert(!existsSync(name))
writeFileSync(name,gzipSync(raw),{flag:'wx'})
const totals={mode,stage,cohort,option,part,parts,archiveId,inputs:sha(body),script:sha(readFileSync(new URL(import.meta.url))),raw:sha(raw),rows:log.length}
for(const k of ['exact','sameScene','sameState','equivalent','unchangedInput','failed'])totals[k]=log.filter(r=>r[k]).length
writeFileSync(file(key+'.json'),JSON.stringify(totals,null,2)+'\n',{flag:'wx'})
console.log(totals)
