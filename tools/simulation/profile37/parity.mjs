// Numeric training parity only. Check the first accepted teaching prefix in
// each group and direction, after quantization. No evaluation cases here.
import {assert,audit,root,read,readFile,workspace,join,digest,put} from '../profile31/common.mjs'
import {opened} from '../profile31/feature.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {loadCandidate} from '../load.mjs'

const out=join(audit,'../profile37')
const {result}=await read(join(root('train'),'replies.json'))
const {records}=await read(join(root('train'),'syntax.json'))
const {decisions}=await read(join(audit,'toolVSS-packed.json'))
const ids=new Map(result.map((v,i)=>[v.key,i]))
const pick=s=>s.indexOf(Math.max(...s))

for(const mode of ['toolVSS','wireVSS']){
  const {rows,scores}=await read(join(out,mode+'-teaching.json'))
  const sample=new Map()
  for(const [j,r] of rows.entries()){
    const group=decisions[ids.get(r.key)].group+'-'+r.direction
    if(!sample.has(group))sample.set(group,j)
  }
  const checks={}
  for(const seed of [731,732,733]){
    const name=mode+'-pointer-'+seed
    const path=join(workspace,'wireVM-webmeet/runs/profile37',name+'.zip')
    const meta=await read(join(out,name+'.json'))
    assert.equal(digest(await readFile(path)),meta.sha256)
    const available=[...policyConfig.bank]
    const trace=()=>{}
    const {runtime,model}=await loadCandidate(mode,path,available,trace)
    const cfg=runtime.lib.config
    try{
      const cases=[]
      for(const [group,j] of sample){
        const row=rows[j]
        const i=ids.get(row.key)
        const calls=decisions[i].calls
        const input=sentences(records[i].syntax)
        const tx=request(runtime,opened(runtime.interview,available,result[i]),input)
        const choose=model.begin()
        let actual
        const errors=[]
        for(const call of calls){
          const target=tx.enc.features.length-1===row.step
          trace.inspect=probe=>{
            if(!target)return
            assert.equal(cfg.ops[row.op],call.type)
            const slot=cfg.slots[row.op][row.slot]
            const prev=call.args[cfg.slots[row.op][row.slot-1]]
            const values=probe(call.type,slot,prev)
            actual=scores.map(k=>values[cfg.public[k].id])
          }
          try{choose(tx.enc)}catch(e){errors.push(e.message)}
          if(target)break
          // Strictly offline. Reconstruct the approved training prefix.
          await tx.step(call)
        }
        assert(actual&&actual.every(Number.isFinite))
        const reference=meta.stats.trainingLogits[j]
        const maximum=Math.max(...actual.map((x,k)=>Math.abs(x-reference[k])))
        const agree=pick(actual)===pick(reference)
        cases.push({group,key:row.key,index:j,actual,reference,maximum,agree,errors})
      }
      const maxAbs=Math.max(...cases.map(r=>r.maximum))
      checks[name]={weights:meta.sha256,cases,maxAbs,equal:cases.filter(r=>r.agree).length}
      console.log(name,'equal',checks[name].equal,'of',cases.length,'max abs',maxAbs)
    }finally{await runtime.lib.close()}
  }
  await put(join(out,mode+'-parity.json'),checks)
}
