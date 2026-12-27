// Released chat behaviour on requests with a known final drawing. The model
// receives the board and the text only. Prints totals; details go to a file.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector,released} from './cutter.mjs'
import {grade} from './grade.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {initial,start,add,nodes} from '../../../wireVMTools/diagram/scene.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
// QUESTION=1: every case starts with a question of the interview open and unanswered, as it mostly is on the page.
// The review of 24 December, 21:08, found that the same request draws differently in that state.
const opening=process.env.QUESTION==='1'?policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id):null
const [stem,file,out,mode='split',lane='0',lanes='1']=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',stem,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
// The archive names its version of execution; the loader has set the tools, the encoder and nothing is set here.
// How a message is divided before the policy sees it. split: the learned splitter of the version of execution.
// released: the learned splitter of the page of 23 December. components: the symbolic division of
// the syntax graph. whole: no division, the policy gets the message at once.
if(mode==='split')installCircuits(model,projector(runtime.execution))
else if(mode==='released')installCircuits(model,released)
else if(mode==='components')installCircuits(model)
else if(mode!=='whole')throw Error('Unknown division '+mode)
const totals={},rows=[]
for(const [i,q] of readFileSync(file,'utf8').trim().split('\n').map(JSON.parse).entries()){
  if(i%+lanes!==+lane)continue
  let scene=initial(q.board.nodes.map(n=>[n,'grey']))
  const id=label=>nodes(scene).find(o=>o.label===label).id
  for(const [a,b] of q.board.edges)[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
  let state=start(scene),r,error
  if(opening)state=withInitialQuestion(runtime,state,{axis:opening.id,prompt:opening.prompt,syntax:opening.syntax})
  // refusals: the rules of the tools that refused a call, each with its reason, to see which rules a model still needs.
  const calls=[],untouched=[],refusals=[]
  // A case is one message, or several in order: the drawing and what was last worked on carry over.
  for(const text of q.turns??[q.text]){
    try{
      const x=await aligned(text)
      r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))
      if(!r.error&&!r.cancelled)state=r.session
      calls.push(...(r.calls??[]))
      refusals.push(...(r.receipts??[]).filter(t=>t.resolution?.decision==='refuse').map(t=>t.resolution.rule+': '+t.resolution.reason))
      // What the reply says was left: the labels of the named nodes nothing acted on.
      if(r.untouched)untouched.push(...r.untouched.map(k=>state.scene.objects.find(o=>o.id===k)?.label??k))
    }catch(e){error=e.message}
  }
  const {m,got,links,look,wanted}=grade(q,state.scene.objects,runtime.host.book.shape)
  // The drawing may be right though a call was refused: `exact` scores the drawing alone, and this says so beside it.
  if(m.exact&&(error??r?.error??refusals[0]))m.exactThoughRefused=1
  for(const g of [q.group,'ALL'])for(const k in m)(totals[g]??={})[k]=(totals[g][k]??0)+m[k]
  rows.push({id:q.id,...m,error:error??r?.error,got,links,...q.colours||q.shapes?{look,wanted}:{},calls,...(untouched.length?{untouched}:{}),...(refusals.length?{refusals}:{})})
}
writeFileSync(out,JSON.stringify({stem,mode,totals,rows}),{flag:'wx'})
await model.close?.();await runtime.lib.close();await close()
