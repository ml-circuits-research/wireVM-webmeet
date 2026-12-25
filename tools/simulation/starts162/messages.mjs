// messages.mjs ROWS.jsonl OUT.json WEIGHTS.zip...: single messages of written conversations, each from the drawing
// that stands before it, against the drawing that the real editor makes of the declared operations.
// ROWS is the output of build.mjs on the conversations of a case set (one name version): the drawing before a
// message, the message, the drawing after it. The policy is given the drawing and the message, never the rest.
//   exact      every object is as declared: nodes with their look, size and place, arrows, groups
//   destroyed  a node is gone that should stay
// A question or a request for help changes nothing: there exact also asks for the declared tool.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {close} from '../contrasts74/reader.mjs'

const [source,out,...archives]=process.argv.slice(2)
const rows=readFileSync(source,'utf8').trim().split('\n').map(l=>JSON.parse(l)).filter(r=>r.id.endsWith('-w'))
const field=['id','kind','label','colour','shape','size','x','y','width','height','start','end','members']
const drawing=scene=>JSON.stringify(scene.objects.map(o=>field.map(k=>o[k]??null)).sort((a,b)=>a[0]<b[0]?-1:1))
const tools=calls=>(calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.',''))
const report={}
for(const file of archives){
  const {model,runtime}=await loadCandidate('wireVSS',file,undefined,undefined,{reusePrefix:process.env.WEBMEET_REUSE==='1',circuits:false})
  await configure('place111',model,runtime)
  installCircuits(model,projector(runtime.execution))
  const kinds={},seen=[]
  for(const row of rows){
    const state={...start(structuredClone(row.scene)),focus:row.focus??'',mentions:row.mentions??[],...(row.story?{story:row.story}:{}),back:row.back??[],forward:row.forward??[]}
    let r
    try{r=await model.run(runtime,state,sentences(row.syntax,row.sourceOrder))}catch(e){r={error:String(e.message).slice(0,120),calls:[]}}
    const after=r.error||!r.session?row.scene:r.session.scene,got=tools(r.calls),asked=tools(row.calls)
    const still=drawing(row.after)===drawing(row.scene)
    const exact=drawing(after)===drawing(row.after)&&(!still||asked.at(-1)==='dialog-reply'?!still||!r.error:got.includes(asked.at(-1)))
    const destroyed=row.after.objects.some(o=>o.kind==='node'&&!after.objects.some(q=>q.id===o.id))
    const last=asked.filter(t=>t!=='find').at(-1)
    for(const k of [last,'all']){const t=kinds[k]??={messages:0,exact:0,destroyed:0};t.messages++;t.exact+=exact;t.destroyed+=destroyed}
    seen.push({id:row.id,say:row.say,exact,destroyed,asked,got,reply:String(r.presentation?.text??r.response??r.error??'').slice(0,160)})
  }
  report[file]={kinds,rows:seen}
  console.log(file.split('/').slice(-2).join('/'),'| exact',kinds.all.exact,'of',kinds.all.messages,'| destroyed',kinds.all.destroyed,'|',
    Object.entries(kinds).filter(([k])=>k!=='all').map(([k,t])=>k+' '+t.exact+'/'+t.messages).join(', '))
  await model.close?.();await runtime.lib.close()
}
writeFileSync(out,JSON.stringify(report)+'\n')
await close()
