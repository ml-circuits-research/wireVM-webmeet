// Registered pworker reader job. No text interpretation outside soplang-nlu.
import {load,log,put,digest} from './core.mjs'
import {readReply,closeReader,readerHash} from '../exchanges/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {performance} from 'node:perf_hooks'
const [mode]=process.argv.slice(2),prefix=mode==='smoke'?'smoke-':''
const tasks=load(prefix+'requests.jsonl')
const seen=new Set(),start=performance.now()
try{
 for(const t of tasks){
   if(t.error)continue
   for(const text of [t.say,t.earlier].filter(Boolean)){
     const input=digest(text)
     if(seen.has(input))continue
     seen.add(input)
     const row={input,readerHash}
     try{
       row.syntax=await readReply(text)
       const syntax=sentences(row.syntax)
       row.shape=digest(syntax.map(sentence=>sentence.map(w=>[w.type,w.slots.map(([k,kind,v])=>[k,kind,kind==='ref'?v:null])])))
     }catch(e){row.error=e.message}
     log(prefix+'readings.jsonl',row)
     if(seen.size%100===0)console.log(seen.size,Math.round(performance.now()-start))
   }
 }
 put(prefix+'reader.json',[{count:seen.size,readerHash,ms:performance.now()-start}])
}finally{await closeReader()}
