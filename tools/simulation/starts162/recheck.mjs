// recheck.mjs IN.jsonl[.gz] KEPT.jsonl REJECTED.jsonl
// Earlier training rows, run again with the tools of version 2 of execution. A row is kept when its taught calls
// still give the drawing that was recorded, or give with the tools of the page the same drawing as with version 2. It is written without its earlier turns: the drawing before the request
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
// The tools of the version the rows are rebuilt for, and the tools of the page, version 1, to tell a drawing that
// was recorded with older tools from a drawing that the new tool rules change.
const make=async version=>{
  const run=execution(version)
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true},run.host)
  if(run.extensions)runtime.host.extensions=true
  if(run.setTargets)runtime.host.setTargets=run.setTargets
  Object.assign(runtime,{inputCondition:'input4',readReply})
  return {runtime,active:await policy(runtime,'frozen')}
}
const {runtime,active}=await make(Number(process.env.WEBMEET_EXECUTION??2)),page=await make(1)
const taught=async(side,row)=>{
  const tx=request(side.active,{...start(row.scene),focus:row.focus??'',...(row.mentions?{mentions:row.mentions}:{}),...(row.namedGroups?{namedGroups:row.namedGroups}:{}),...(row.story?{story:row.story}:{})},sentences(row.syntax,row.sourceOrder))
  let i=0
  return tx.predict({begin:()=>()=>row.calls[i++]??null})
}
const kept=[],rejected=[],counts={}
let rerecorded=0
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
      const r=await taught({active},row)
      if(r.error||r.partial||r.interrupted||r.session.pending&&!row.calls.some(c=>c.type.startsWith('tool.draw-ask')))why='the tools of version 2 stop: '+String(r.error||r.interrupted||'partial').split('\n')[0].slice(0,50)
      // Some rows record the drawing after the request, others only its hash.
      else if(row.after?!same(r.session.scene,row.after):sha(r.session.scene)!==row.afterDigest){
        // The same steps with the tools of the page. The same drawing again: the record is older than the tools,
        // the steps are still what the tools do, and the row is kept with the drawing of today.
        const old=await taught(page,row)
        if(!old.error&&same(old.session.scene,r.session.scene)){
          if(row.after)row.after=r.session.scene
          row.afterDigest=sha(r.session.scene);row.drawingOfToday=true;rerecorded++
        }else why='another drawing with the tools of version 2'
      }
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
console.log(JSON.stringify({source:source.split('/').at(-1),...counts,'kept with the drawing of today':rerecorded}))
await runtime.lib.close();await page.runtime.lib.close();await close()
