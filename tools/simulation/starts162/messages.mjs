// messages.mjs ROWS.jsonl OUT.json WEIGHTS.zip...: single messages of written conversations, each from the drawing
// that stands before it, against the drawing that the real editor makes of the declared operations.
// ROWS is the output of build.mjs on the conversations of a case set (one name version): the drawing before a
// message, the message, the drawing after it. The policy is given the drawing and the message, never the rest.
//   exact      every object is as declared: nodes with their look, size and place, arrows, groups, and the same
//              internal numbers, so the objects were also made in the declared order
//   right      the drawing a visitor sees is the declared one: the same nodes by name with their look and size, the
//              same arrows between the same names, the same groups; the places where the message asks for a place.
//              The order in which the objects were made does not count. `exact` alone, until 26 December, counted
//              every other order as a failure: of messages with four arrows or more it passed 9 in 100.
//   destroyed  a node that stood before the message, and should stay, is gone. Until 26 December, 21:30, a node that
//              was asked for and not drawn counted too, so the older counts are too high
//   complete   right, and every question in the message was answered with its declared tool. "Remove water skins and supply
//              cart, what stays?" is right when the two are gone, and complete when the reply also says what stays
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
const placing=new Set(['shift','at','move','place','swap','layout','undo','redo','reset'])
// The drawing by names: no internal number, and places only where asked for.
function seenDrawing(scene,places){
  const name=new Map(scene.objects.map(o=>[o.id,o.label])),looks=['kind','label','colour','shape','size','width','height',...places?['x','y']:[]]
  return JSON.stringify(scene.objects.map(o=>JSON.stringify([...looks.map(k=>o[k]??null),name.get(o.start)??null,name.get(o.end)??null,
    (o.members??[]).map(k=>name.get(k)??null).sort()])).sort())
}
const plain=scene=>{const name=new Map(scene.objects.map(o=>[o.id,o.label]));return scene.objects.map(o=>o.kind==='edge'?name.get(o.start)+' > '+name.get(o.end)+(o.label?' "'+o.label+'"':''):[o.label,o.colour,o.shape,o.size].join(' '))}
const answers=new Set(['inspect','list','count','links','inventory','help','cancel','knowledge-get'])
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
    const places=asked.some(t=>placing.has(t)),told=!still||asked.at(-1)==='dialog-reply'?!still||!r.error:got.includes(asked.at(-1))
    const right=exact||seenDrawing(after,places)===seenDrawing(row.after,places)&&told
    const complete=right&&asked.every(t=>!answers.has(t)||got.includes(t))
    const has=(s,o)=>s.objects.some(q=>q.id===o.id),destroyed=row.after.objects.some(o=>o.kind==='node'&&has(row.scene,o)&&!has(after,o))
    const last=asked.filter(t=>t!=='find').at(-1)
    for(const k of [last,'all']){const t=kinds[k]??={messages:0,exact:0,right:0,complete:0,destroyed:0};t.messages++;t.exact+=exact;t.right+=right;t.complete+=complete;t.destroyed+=destroyed}
    seen.push({id:row.id,say:row.say,exact,right,complete,destroyed,asked,got,...right?{}:{wanted:plain(row.after).filter(t=>!plain(after).includes(t)),drew:plain(after).filter(t=>!plain(row.after).includes(t))},rules:(r.receipts??[]).filter(t=>t.resolution).map(t=>[t.resolution.decision,t.resolution.rule,t.resolution.reason].filter(Boolean).join(': ')),reply:String(r.presentation?.text??r.response??r.error??'').slice(0,160)})
  }
  report[file]={kinds,rows:seen}
  console.log(file.split('/').slice(-2).join('/'),'| right',kinds.all.right,'complete',kinds.all.complete,'exact',kinds.all.exact,'of',kinds.all.messages,'| destroyed',kinds.all.destroyed,'|',
    Object.entries(kinds).filter(([k])=>k!=='all').map(([k,t])=>k+' '+t.right+'/'+t.messages).join(', '))
  await model.close?.();await runtime.lib.close()
}
writeFileSync(out,JSON.stringify(report)+'\n')
await close()
