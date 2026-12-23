// recheck.mjs IN.jsonl[.gz] KEPT.jsonl REJECTED.jsonl
// Earlier training rows, run again with the tools of version 2 of execution. A row is kept when its taught calls
// still give the drawing that was recorded. It is written without its earlier turns: the drawing before the request
// is in the row itself. A row that asks for more than drawing needs the state of its conversation and is set aside.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {isDeepStrictEqual as same} from 'node:util'
import {createHash} from 'node:crypto'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {execution} from '../execution.mjs'
import {readReply,close} from '../rootcause161/reader.mjs'
const [source,keptFile,rejectedFile]=process.argv.slice(2)
const text=source.endsWith('.gz')?gunzipSync(readFileSync(source)).toString():readFileSync(source,'utf8')
const run=execution(2)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true},run.host)
Object.assign(runtime,{inputCondition:'input4',readReply})
const active=await policy(runtime,'frozen')
active.lib.config.words=run.words
const kept=[],rejected=[],counts={}
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const drawing=c=>c.type.startsWith('tool.draw-')||c.type==='tool.dialog-reply'&&c.args.choice==='speech.ack'
for(const line of text.trim().split('\n')){
  const row=JSON.parse(line)
  let why=null
  if(!row.sourceOrder?.length)why='no source order in the reading'
  else if(!row.scene||!row.after&&!row.afterDigest)why='no drawing recorded in the row'
  else if(!row.calls?.length||!row.calls.every(drawing))why='asks for more than drawing'
  else{
    try{
      const state={...start(row.scene),focus:row.focus??''}
      const tx=request(active,state,sentences(row.syntax,row.sourceOrder))
      let i=0
      const r=await tx.predict({begin:()=>()=>row.calls[i++]??null})
      if(r.error||r.partial||r.interrupted||r.session.pending&&!row.calls.some(c=>c.type.startsWith('tool.draw-ask')))why='the tools of version 2 stop: '+String(r.error||r.interrupted||'partial').split('\n')[0].slice(0,50)
      // Some rows record the drawing after the request, others only its hash.
      else if(row.after?!same(r.session.scene,row.after):sha(r.session.scene)!==row.afterDigest)why='another drawing with the tools of version 2'
    }catch(e){why='cannot run: '+e.message.split('\n')[0].slice(0,50)}
  }
  counts[why??'kept']=(counts[why??'kept']??0)+1
  if(why)rejected.push(JSON.stringify({id:row.id,why}))
  else{
    const {history,expectedStart,...rest}=row
    kept.push(JSON.stringify({...rest,history:[]}))
  }
}
writeFileSync(keptFile,kept.length?kept.join('\n')+'\n':'')
writeFileSync(rejectedFile,rejected.length?rejected.join('\n')+'\n':'')
console.log(JSON.stringify({source:source.split('/').at(-1),...counts}))
await runtime.lib.close();await close()
