// stories.mjs WEIGHTS.zip DEMOS.json OUT.json: the replay stories of the page on the loader path, each as one
// conversation with its state carried from message to message, as the page does. A demo scripts the visitor's
// messages only; nothing here is expected of the policy but counted: the nodes and arrows at the end, the
// messages with a profile call, the scores of the profile, the questions asked, and what went wrong on the way.
//   refused    a message whose calls were all refused or that failed
//   harm       messages after which a node is gone or has another name; no message of these stories asks for that.
//              Until 27 December every call of a rename or a deletion counted, also one that its tool had refused
// The fit of 24 December, 23:00, read well on every development set and stopped drawing these stories once a
// question of the interview was open: they are run before any other measure of a fit.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
// QUESTION=1: every story starts with a question of the interview open, as after a greeting that the policy
// answered with a question.
const opening=process.env.QUESTION==='1'?policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id):null

const [weights,demosFile,outFile]=process.argv.slice(2)
const demos=JSON.parse(readFileSync(demosFile,'utf8'))
const {model,runtime}=await loadCandidate((await unpack(Uint8Array.from(readFileSync(weights)).buffer)).get('manifest.json').mode,weights,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
installCircuits(model,projector(runtime.execution))
const stories=[],total={stories:demos.length,messages:0,nodes:0,arrows:0,profileMessages:0,scores:0,questions:0,severalQuestions:0,refused:0,harm:0,failed:0}
for(const demo of demos){
  let state=start(initial([]))
  if(opening)state=withInitialQuestion(runtime,state,{axis:opening.id,prompt:opening.prompt,syntax:opening.syntax})
  const row={id:demo.id??demo.title,messages:0,profileMessages:0,questions:0,refused:0,harm:0,failed:0,turns:[]}
  for(const {say} of demo.turns){
    let r
    try{const x=await aligned(say);r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))}
    catch(e){r={error:String(e.message).slice(0,100),calls:[]}}
    const calls=(r.calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.',''))
    const reply=String(r.presentation?.text??r.error??'')
    const asked=(r.circuits??[r]).map(c=>c.interviewQuestion).filter(Boolean)
    row.messages++
    if(calls.some(c=>c.startsWith('profile-')))row.profileMessages++
    if(asked.length)row.questions++
    if(new Set(asked).size>1)total.severalQuestions++
    if(r.error&&!r.session)row.failed++
    else if(r.error||(r.receipts?.length&&r.receipts.every(t=>t.issue)))row.refused++
    const refusals=(r.receipts??[]).filter(t=>t.resolution?.decision==='refuse').map(t=>t.resolution.rule+': '+t.resolution.reason)
    row.turns.push({say,calls:calls.join(' '),reply:reply.slice(0,300),...(refusals.length?{refusals}:{})})
    if(r.session&&!r.error){
      const after=new Map(r.session.scene.objects.map(o=>[o.id,o.label]))
      if(state.scene.objects.some(o=>o.kind==='node'&&after.get(o.id)!==o.label))row.harm++
      state=r.session
    }
  }
  const objects=state.scene.objects,view=state.interviewView
  row.nodes=objects.filter(o=>o.kind==='node').length
  row.arrows=objects.filter(o=>o.kind==='edge').length
  row.scores=view?.observations.length??0
  row.labels=objects.filter(o=>o.kind==='node').map(o=>o.label)
  stories.push(row)
  for(const k of ['messages','nodes','arrows','profileMessages','scores','questions','refused','harm','failed'])total[k]+=row[k]
}
writeFileSync(outFile,JSON.stringify({weights:weights.split('/').slice(-2).join('/'),total,stories},null,1)+'\n')
console.log(JSON.stringify(total))
console.log(stories.map(s=>s.id+': '+s.nodes+' nodes '+s.arrows+' arrows, profile in '+s.profileMessages+' of '+s.messages+', scores '+s.scores+', refused '+s.refused).join('\n'))
await model.close?.();await runtime.lib.close();await close()
