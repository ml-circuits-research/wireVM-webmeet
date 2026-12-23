// ends.mjs EVERY FILE... : the arrow tool alone, no model. Taught calls are run as they are, then with one
// end of one arrow replaced by another node of the same request. How many drawings come out right?
import {readFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {close} from '../contrasts74/reader.mjs'
const [weights,every,...files]=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',weights,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);runtime.host.statesMisses=true
const look=s=>{const n=new Map(s.objects.map(o=>[o.id,o.label]));return JSON.stringify([s.objects.filter(o=>o.kind==='node').map(o=>o.label).sort(),s.objects.filter(o=>o.kind==='edge').map(o=>n.get(o.start)+'>'+n.get(o.end)).sort()])}
const T={},ex=[]
for(const file of files)for(const [i,line] of readFileSync(file,'utf8').trim().split('\n').entries()){
  if(i%+every)continue
  const r=JSON.parse(line);if(r.history?.length)continue
  const at=r.calls.map((c,k)=>c.type==='tool.draw-arrow'?k:-1).filter(k=>k>=0);if(!at.length)continue
  const ids=[...new Set(at.flatMap(k=>[r.calls[k].args.from,r.calls[k].args.to]))]
  const k=at[i%at.length],good=r.calls[k].args,tests=[['right',r.calls]]
  for(const side of ['from','to']){
    const other=ids.filter(x=>x!==good.from&&x!==good.to);if(!other.length)continue
    tests.push(['wrong '+side,r.calls.map((c,j)=>j===k?{...c,args:{...good,[side]:other[i%other.length]}}:c)])
  }
  for(const [kind,calls] of tests)for(const mode of [false,'strong',true]){
    runtime.host.parameterRules.pairs=mode
    let n=0,ok=false,done
    try{done=await request(runtime,{...start(r.scene),focus:r.focus??''},sentences(r.syntax,r.sourceOrder)).predict({begin:()=>()=>calls[n++]??null})
      ok=look(done.session.scene)===look(r.after)}catch{}
    const t=T[kind]??={cases:0,false:0,strong:0,true:0};if(mode===false)t.cases++
    t[mode]+=ok
    if(kind==='right'&&mode===true&&!ok&&done?.receipts?.some(x=>JSON.stringify(x).includes('states this arrow')))ex.push(r.say.slice(0,220).replaceAll('\n',' / '))
  }
}
console.log(JSON.stringify(T));for(const e of ex.slice(0,7))console.log('HARM',e)
await model.close?.();await runtime.lib.close();await close()
