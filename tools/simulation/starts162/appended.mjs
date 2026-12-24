// appended.mjs WEIGHTS.zip CASES.jsonl OUT.json [id,...]: the three tools that version 8 of execution appends,
// measured by steps on conversations the fit never saw. A case is a written conversation with its declared
// operations, as in the batch. Only the messages are given to the policy; the declarations stay here.
//   links        asked: all the nodes connected at once. Done when the policy calls the tool. Whether arrows
//                appeared is counted apart: the tool refuses where every pair is connected already.
//   sketch       asked: what a sentence tells about a subject. Done when the policy sketches that subject.
//   discussion   asked: the switch. Done when the policy calls the tool and the switch stands as asked.
// A step is done, ignored (the tool is not called) or wrong (called and the result is another). Counted apart:
// sketches nobody declared, which crowd a drawing; a links or switch call nobody asked; a node of the drawing that
// is gone or renamed where no message asked for it.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
// QUESTION=1: every conversation starts with a question of the interview open, as it mostly is on the page.
const opening=process.env.QUESTION==='1'?policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id):null

const [weights,casesFile,outFile,only]=process.argv.slice(2)
const lines=p=>readFileSync(p,'utf8').trim().split('\n').map(l=>JSON.parse(l))
const batch=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/starts162/',import.meta.url)
const families=lines(new URL('names.jsonl',batch)).map(f=>f.labels.filter(x=>!/\d/.test(x))).filter(f=>f.length>=10)
const number=s=>parseInt(createHash('sha256').update(s).digest('hex').slice(0,8),16)
const cases=lines(casesFile).filter(c=>!only||only.split(',').includes(c.id))
const {model,runtime}=await loadCandidate('wireVSS',weights,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
installCircuits(model,projector(runtime.execution))
const low=s=>String(s).toLowerCase()
const tally=()=>({asked:0,done:0,ignored:0,wrong:0})
const total={links:tally(),sketch:tally(),discussion:tally(),linksDrawn:0,unaskedSketch:0,unaskedOther:0,messages:0,quietMessages:0,quietKept:0,nodeLost:0,failed:0},rows=[]
for(const frame of cases){
  const pool=families[number('appended/'+frame.id)%families.length]
  const letters=[...new Set([...frame.board.nodes,...frame.turns.flat().flatMap(s=>[...s.text.matchAll(/\{([A-H])\}/g)].map(m=>m[1]))])]
  const name=Object.fromEntries(letters.map((k,i)=>[k,pool[(number(frame.id)+i)%pool.length]]))
  const fill=s=>s.replace(/\{([A-H])\}/g,(_,k)=>name[k])
  let scene=initial(frame.board.nodes.map(k=>[name[k],'grey']))
  const node=k=>scene.objects.find(o=>o.label===name[k]).id
  for(const [a,b] of frame.board.edges)[scene]=add(scene,'edge','',{start:node(a),end:node(b)})
  let state=start(scene)
  if(opening)state=withInitialQuestion(runtime,state,{axis:opening.id,prompt:opening.prompt,syntax:opening.syntax})
  for(const [t,turn] of frame.turns.entries()){
    const say=turn.map(s=>fill(s.text)).join(''),ops=turn.flatMap(s=>s.do)
    const before=state.scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label])
    let r
    try{const x=await aligned(say);r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))}
    catch(e){r={error:String(e.message).slice(0,100),calls:[]}}
    const after=r.session&&!r.error?r.session:state
    const calls=r.calls??[],kind=c=>c.type.replace('tool.draw-','')
    const sketched=calls.filter(c=>kind(c)==='sketch').map(c=>c.args.subject)
    const arrows=s=>s.scene.objects.filter(o=>o.kind==='edge').length
    // Profile calls: wanted after a sentence about the teller, never after a drawing request.
    const profile=calls.filter(c=>c.type.startsWith('tool.profile-')).length
    total.profileCalls=(total.profileCalls??0)+profile
    if(profile&&ops.length&&ops.every(o=>o[0]!=='sketch'&&o[0]!=='answer'))total.profileOnRequest=(total.profileOnRequest??0)+1
    const row={id:frame.id,turn:t,say,calls:calls.map(c=>kind(c).replace('tool.','')+'('+Object.values(c.args).join(',')+')').join(' '),reply:String(r.presentation?.text??r.response??r.error??'').replace(/\n/g,' / ').slice(0,200),steps:[]}
    total.messages++
    if(r.error)total.failed++
    const wanted=new Set()
    for(const [op,a] of ops){
      if(op==='links'){
        const called=calls.some(c=>kind(c)==='links'),grew=arrows(after)>arrows(state)
        const s=called?'done':'ignored'
        total.links.asked++;total.links[s]++;row.steps.push('links '+s+(called&&!grew?', no new arrow':''))
        if(called&&grew)total.linksDrawn++
      }else if(op==='sketch'){
        // The subject as written, or its last word: the policy may point at the head of the phrase.
        const forms=[a,a.split(' ').at(-1)].flatMap(x=>[x,low(x),x[0].toUpperCase()+x.slice(1)]).map(x=>'literal.'+handle(x))
        const hit=sketched.find(v=>forms.includes(v))
        if(hit)wanted.add(hit)
        const s=hit?'done':'ignored'
        total.sketch.asked++;total.sketch[s]++;row.steps.push('sketch '+a+' '+s)
      }else if(op==='discussion'){
        const called=calls.some(c=>kind(c)==='discussion'),off=!!after.story?.off
        const s=called&&off===(a==='off')?'done':called?'wrong':'ignored'
        total.discussion.asked++;total.discussion[s]++;row.steps.push('discussion '+a+' '+s)
      }
    }
    const extra=sketched.filter(v=>!wanted.has(v)).length
    if(extra){total.unaskedSketch+=extra;row.steps.push('sketch not asked x'+extra)}
    const other=calls.filter(c=>kind(c)==='links'&&!ops.some(o=>o[0]==='links')||kind(c)==='discussion'&&!ops.some(o=>o[0]==='discussion')).length
    if(other){total.unaskedOther+=other;row.steps.push('links or switch not asked x'+other)}
    // A message that asks for nothing: kept when the drawing is as it was.
    if(!ops.length){total.quietMessages++;if(JSON.stringify(after.scene.objects)===JSON.stringify(state.scene.objects))total.quietKept++;else row.steps.push('drew on a message that asks for nothing')}
    const asksRemoval=ops.some(o=>o[0]==='delete'||o[0]==='rename')
    const lost=before.filter(([id,label])=>!after.scene.objects.some(o=>o.id===id&&o.label===label)).length
    if(lost&&!asksRemoval){total.nodeLost++;row.steps.push('a node gone or renamed unasked')}
    rows.push(row)
    state=after
  }
}
const score=k=>total[k].asked?Math.round(100*(total[k].done-total[k].wrong)/total[k].asked):null
const summary={cases:cases.length,...total,score:{links:score('links'),sketch:score('sketch'),discussion:score('discussion')}}
writeFileSync(outFile,JSON.stringify({weights:weights.split('/').slice(-2).join('/'),cases:casesFile.split('/').slice(-2).join('/'),summary,rows},null,1)+'\n')
console.log(JSON.stringify(summary))
await model.close?.();await runtime.lib.close();await close()
