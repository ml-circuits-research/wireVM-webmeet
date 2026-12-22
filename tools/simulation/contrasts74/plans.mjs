// Training labels only. Execute all plans before exposing tasks to a writer.
import {writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {digest} from '../backward31/core.mjs'
import {verify} from './world.mjs'
import {cases,counts} from './cases.mjs'

const [out,check]=process.argv.slice(2)
assert(out)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.host.discussionFocus=true
const seen=new Set(),errors=[],rows=[],summary={}
try{
  for(const [zone,n] of Object.entries(counts)){
    const start=rows.length
    const maximum=check?Math.min(n,Number(check)):n
    let i=0
    while(rows.length-start<maximum){
      for(let attempt=0;;attempt++){
        try{
          const group=cases(zone,i,attempt).map(({steps,...p})=>{
            const trail=verify(runtime,p.scene,steps)
            const key=digest([p.scene,trail.map(r=>r.calls)])
            return {...p,split:'train',key,trail}
          })
          assert(group.every(r=>!seen.has(r.key))&&new Set(group.map(r=>r.key)).size===group.length,'duplicate case')
          for(const r of group){seen.add(r.key);rows.push(r)}
          break
        }catch(e){
          errors.push({zone,i,attempt,error:e.message.slice(0,160)})
          if(attempt>=20){console.error(zone,i,errors.slice(-2));throw e}
        }
      }
      i++
    }
    assert.equal(rows.length-start,maximum)
    summary[zone]={situations:maximum,boards:i,failures:errors.filter(e=>e.zone===zone).length}
    console.log(zone,summary[zone])
  }
}finally{await runtime.lib.close()}
assert.equal(new Set(rows.map(p=>p.id)).size,rows.length)
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
const info={count:rows.length,sha256:digest(raw),summary}
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'plans.jsonl.gz'),gzipSync(raw),{flag:'wx'})
writeFileSync(join(out,'allocation.json'),JSON.stringify(info,null,2)+'\n',{flag:'wx'})
writeFileSync(join(out,'attempts.jsonl.gz'),gzipSync(errors.map(r=>JSON.stringify(r)+'\n').join('')),{flag:'wx'})
