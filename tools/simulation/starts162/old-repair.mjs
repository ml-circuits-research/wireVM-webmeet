// old-repair.mjs ROWS.jsonl ACTS.tsv OUT.jsonl > WHY.tsv      old rows whose taught answer the tools of today made wrong, answered again
//
// The rows that old-rows.mjs put aside, each with its reason in `why` (26 December, owner: repaired, not thrown away):
//   counts with another tool       nothing was wrong with them. "How many nodes are there?" is answered with a number;
//                                  the messages of the batch that had the whole drawing read out were changed instead
//   a comparative as a size        "X needs to be larger" is one step from the size it has: tool.draw-scale
//   asks for a node that is found  the question is replaced by the act of the message on the node that the lookup gives.
//                                  ACTS holds a row's id, who said the act, and the act: "delete", "colour pink",
//                                  "rename Checkout", "arrow from it to Billing". See the README of the batch
//   Missing syntax source ...      the message is read again with the reader of today, then answered in the same way
// Every row is carried out by the tools of WEBMEET_EXECUTION and gets the drawing and the reply that come out. A row
// that does not run, or whose act changes another number of things, is named on the standard output.
import {createWriteStream,readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'

const [source,said,target]=process.argv.slice(2)
const acts=new Map(readFileSync(said,'utf8').trim().split('\n').map(l=>l.split('\t')).map(([id,who,act])=>[id,[who,act]]))
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
const run=execution(Number(process.env.WEBMEET_EXECUTION))
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen',[...policyConfig.bank])
versionEncoder(run,runtime.host,active.lib.config)
const {aligned}=await import('../contrasts74/reader.mjs')
const low=s=>s.toLowerCase(),is=(c,...names)=>names.some(n=>c.type==='tool.draw-'+n)
const slot=(w,role)=>w.slots.filter(([r])=>r===role).map(s=>s[2])
class Skip extends Error{}
const need=(ok,why)=>{if(!ok)throw new Skip(why)}

/** The calls of an act on the node or arrow `it`. A word of the message is pointed at as one of its values. */
function done(act,it,values,objects){
  const value=text=>{
    const t=low(text),w=values.find(w=>(get(w,'text')??'')===text)??values.find(w=>low(get(w,'text')??'')===t)??values.find(w=>low(get(w,'text')??'')===t+' one')
    need(w,'a word of the act is no value of the message');return w.id
  }
  const node=text=>{const o=objects.filter(o=>o.kind!=='edge'&&low(o.label)===low(text));need(o.length===1,'the other end is no name of the drawing');return o[0].id}
  const edge=objects.find(o=>o.id===it).kind==='edge',[verb,...more]=act.split(' '),rest=more.join(' ')
  if(['select','inspect','delete','copy'].includes(act)){need(!edge||act!=='copy','no copy of an arrow');return [{type:'tool.draw-'+act,args:{target:it}}]}
  if(act==='grow'||act==='shrink')return [{type:'tool.draw-scale',args:{target:it,direction:'p.'+act}}]
  if(['size','colour','background','shape'].includes(verb))return [{type:'tool.draw-set',args:{target:it,property:'p.'+verb,value:value(rest)}}]
  if(verb==='rename')return [edge?{type:'tool.draw-set',args:{target:it,property:'p.label',value:value(rest)}}:{type:'tool.draw-rename',args:{target:it,name:value(rest)}}]
  if(act.startsWith('arrow from it to ')){const to=node(act.slice(17));return [{type:'tool.draw-find',args:{query:value(act.slice(17))}},{type:'tool.draw-arrow',args:{from:it,to}}]}
  if(act.startsWith('arrow from ')&&act.endsWith(' to it')){const t=act.slice(11,-6),from=node(t);return [{type:'tool.draw-find',args:{query:value(t)}},{type:'tool.draw-arrow',args:{from,to:it}}]}
  if(verb==='place'){const t=more.slice(1).join(' '),anchor=node(t);return [{type:'tool.draw-find',args:{query:value(t)}},{type:'tool.draw-place',args:{target:it,relation:'p.'+more[0],anchor}}]}
  need(false,'another act: '+verb)
}
async function before(row){
  let state={...start(structuredClone((row.history?.[0]??row).scene)),focus:(row.history?.[0]??row).focus??'',...(row.mentions?{mentions:row.mentions}:{})}
  for(const past of row.history??[]){
    let k=0
    const r=await request(active,state,sentences(past.syntax,past.sourceOrder)).predict({begin:()=>()=>past.calls[k++]??null})
    need(!r.error,'an earlier turn is not carried out')
    state=(await active.remember(r)).session
  }
  need(isDeepStrictEqual(state.scene,row.scene)&&(state.focus??'')===(row.focus??''),'an earlier turn gives another drawing')
  return state
}
async function repaired(row){
  let {why,...own}=row,by='the same calls'
  if(!own.sourceOrder){
    const read=await aligned(own.say);const {legacyReceipt:_,...rest}=own
    own={...rest,syntax:read.syntax,sourceOrder:read.sourceOrder}
  }
  const state=await before(own),input=()=>request(active,state,sentences(own.syntax,own.sourceOrder))
  let calls=own.calls
  const comparative=c=>is(c,'set')&&c.args.property==='p.size'&&c.args.value==='literal.larger'
  if(calls.some(comparative)&&!/\bsized?\b/i.test(own.say)){
    calls=calls.map(c=>comparative(c)?{type:'tool.draw-scale',args:{target:c.args.target,direction:'p.grow'}}:c);by='a step of size'
  }
  if(is(calls.at(-1),'ask','ask-link')){
    const tx=input(),values=tx.inputWires.filter(w=>w.type==='vm.value')
    let found
    for(const c of calls.slice(0,-1)){const n=tx.observations.length;await tx.step(c);found=tx.observations.slice(n).find(w=>w.type==='draw.outcome')??found}
    const objects=found?slot(found,'object'):[]
    need(objects.length===1&&slot(found,'status')[0]==='found','the lookup finds no single thing')
    const [who,act]=acts.get(own.id)??[];need(act,'nobody said the act')
    calls=[...calls.slice(0,-1),...done(act,objects[0],values,tx.session?.scene.objects??state.scene.objects)];by=who
  }
  let k=0
  const r=await input().predict({begin:()=>()=>calls[k++]??null})
  need(!r.error&&!r.partial&&!r.interrupted&&!r.consent&&!r.session.pending,'not carried out: '+(r.error||r.interrupted||(r.consent?'consent':r.session.pending?'a question stays open':'partial')).split('\n')[0].slice(0,80))
  // The lookup of today resolving what the lookup of that day could not is why the row is here.
  const refused=(r.receipts??[]).map(x=>x.resolution).find(x=>x?.decision==='refuse'||x?.overrode&&x.rule!=='lookup'&&!isDeepStrictEqual(x.hint,x.resolved))
  need(!refused,'a rule of the tool changes the call: '+refused?.rule)
  const end=await active.remember(r)
  const {expectedInput,afterDigest,afterFocus,hits,targets,receipts,...row2}=own
  return [{...row2,calls,after:end.session.scene,reply:end.presentation.text,replySyntax:end.replySyntax,repaired:by},by]
}
const out=createWriteStream(target),counts={}
for(const line of readFileSync(source,'utf8').trim().split('\n')){
  const row=JSON.parse(line)
  try{const [r,by]=await repaired(row);counts[by]=(counts[by]??0)+1;out.write(JSON.stringify(r)+'\n')}
  catch(e){console.log(row.id+'\t'+(e instanceof Skip?'':'stopped: ')+String(e.message).split('\n')[0].slice(0,110))}
}
await new Promise(r=>out.end(r));console.error(JSON.stringify(counts));await runtime.lib.close();process.exit(0)
