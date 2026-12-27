// history.mjs ARCHIVE.zip OUT.json CONSENT.mjs QUESTIONS.jsonl TERMS.json REMARKS.jsonl [LANE LANES]
// What a message that asks for nothing does to a drawing with steps behind it and one step ahead of it, as a visitor has it: the
// questions of fact and the remarks that name a node. The other sets begin with an empty history, where an "undo" changes nothing
// and passes unseen (review of 27 December, 20:13, points 1 and 3). CONSENT is reset-consent.mjs of the page.
//   attempted  the policy called undo or redo
//   asked      the page asks the visitor before it takes the result, and nothing is lost if the answer is no
//   applied    the drawing changed and nobody was asked; kept: one "redo" or "undo" brings the drawing of before back
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {digest} from '../backward31/core.mjs'
const [archive,out,consent,questions,termsFile,remarks,lane=0,lanes=1]=process.argv.slice(2),{confirmModelReset}=await import(pathToFileURL(resolve(consent)))
const read=f=>readFileSync(f,'utf8').trim().split('\n').map(l=>JSON.parse(l)),terms=JSON.parse(readFileSync(termsFile)),things={capital:'country',population:'country','capital-of':'capital',country:'city'}
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime);installCircuits(model,projector(runtime.execution))
const messages=[...read(questions).map(c=>{const pool=terms[c.thing??things[c.kind]??'animal'],term=c.term??pool[parseInt(digest(c.id+c.text).slice(0,8),16)%pool.length]
  return {set:'question',say:c.text.replaceAll('{XS}',term+'s').replaceAll('{X}',term),nodes:['Harbour','Ledger','Night shift']}}),
...read(remarks).filter(c=>c.group==='remark').map(c=>({set:'remark',say:c.turns.at(-1),nodes:c.board.nodes}))].filter((_,i)=>i%lanes===+lane)
const readings=new Map(),reading=async s=>{if(!readings.has(s))readings.set(s,await aligned(s));const x=readings.get(s);return sentences(x.syntax,x.sourceOrder)}
const step=async(state,say,...calls)=>{const r=await request(runtime,state,await reading(say)).predict({begin:()=>{let i=0;return async()=>calls[i++]??null}});if(r.error)throw Error(r.error);return r.session}
const literal=s=>'literal.'+encodeURIComponent(s).replaceAll('%','_'),seen=s=>JSON.stringify(s.scene.objects.map(o=>[o.kind,o.label,o.colour,o.shape,o.size,o.start,o.end])),rows=[]
for(const m of messages){
  // Two nodes more, one of them taken back.
  let state=start(initial(m.nodes.map(n=>[n,'grey'])))
  for(const n of ['Spare','Extra'])state=await step(state,'Add '+n+'.',{type:'tool.draw-node',args:{name:literal(n)}})
  state=await step(state,'Undo that.',{type:'tool.draw-undo',args:{revision:'rev'}})
  if(!state.back.length||!state.forward.length)throw Error('No history')
  let r;try{const x=await aligned(m.say);r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))}catch(e){rows.push({...m,error:e.message.slice(0,90)});continue}
  const calls=(r.calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.','')),attempted=calls.some(c=>c==='undo'||c==='redo');let asked=false
  const taken=await confirmModelReset(state,{...r,calls:r.calls??[],session:r.session??state},async()=>{asked=true;return false}),after=taken.error||taken.cancelled?state:taken.session,applied=seen(after)!==seen(state)
  rows.push({set:m.set,say:m.say,calls,attempted,asked,applied,kept:applied&&[...after.back,...after.forward].some(([s])=>s.revision===state.scene.revision)})
}
writeFileSync(out,JSON.stringify({archive,rows},null,1)+'\n')
for(const set of ['question','remark']){const R=rows.filter(r=>r.set===set),n=k=>R.filter(r=>r[k]).length;console.log(set,R.length,'attempted',n('attempted'),'asked',n('asked'),'applied',n('applied'),'kept',n('kept'),'error',n('error'))}
await model.close?.();await runtime.lib.close();await close();process.exit(0)
