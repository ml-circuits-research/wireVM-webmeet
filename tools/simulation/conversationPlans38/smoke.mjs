import {suite,contract,opening,close,score,ask,knowledge} from './run.mjs'
import {load} from '../backward31/core.mjs'
const {run,close:end}=await suite()
try{
 for(const [campaign,n] of [['sources38',0],['observe38',0]]){
   const dir='subscription/'+campaign+'/'
   const [r]=load(dir+'part-'+n+'.jsonl')
   const specs=load(dir+'plans.jsonl')
   for(const [i,id] of r.ids.slice(0,2).entries()){
     const {axis,question,parent,score:value,...meta}=specs.find(t=>t.id===id)
     const {say}=r.output[i]
     const steps=axis?[opening(id),{say,calls:[close(),score('observe',axis,value),ask()]}]:[{say,calls:knowledge(meta)}]
     const doc=await run({id,parent,axis,question,steps})
     console.log(id,doc.accepted,doc.failure?.stage,doc.failure?.error?.slice(0,300),doc.turns.map(t=>t.reply))
   }
 }
}finally{await end()}
