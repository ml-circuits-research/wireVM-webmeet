// negated.mjs WEIGHTS.zip CASES.jsonl OUT.json: messages with a negation, and the Auto-draw box said in words, on
// conversations no fit saw. A case is a written conversation with its declared operations and the nodes that the
// message rules out (keep). Only the drawing and the messages are given to the policy.
//   exact      the drawing after the conversation is the declared one: nodes, colours, shapes, arrows; for the
//              box, the switch stands as asked
//   excluded   a node of keep is gone, renamed, recoloured, reshaped, or has an arrow it had not
// QUESTION=1 starts every conversation with a question of the interview open, as it mostly is on the page; the
// profile calls made by a message that is a drawing request are then counted.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {withInitialQuestion} from '../connections86/context.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'

const [weights,casesFile,outFile,only]=process.argv.slice(2)
const lines=p=>readFileSync(p,'utf8').trim().split('\n').map(l=>JSON.parse(l))
const batch=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/starts162/',import.meta.url)
const families=lines(new URL('names.jsonl',batch)).map(f=>f.labels.filter(x=>!/\d/.test(x))).filter(f=>f.length>=10)
const number=s=>parseInt(createHash('sha256').update(s).digest('hex').slice(0,8),16)
const cases=lines(casesFile).filter(c=>!only||only.split(',').includes(c.id))
const {model,runtime}=await loadCandidate('wireVSS',weights,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
installCircuits(model,projector(runtime.execution))
const question=process.env.QUESTION==='1'
const first=policyConfig.questions.readings.find(v=>v.id===policyConfig.bank[0].id)
const low=s=>String(s).toLowerCase()
const total={},rows=[]
const count=(kind,key)=>{(total[kind]??={cases:0,exact:0,excluded:0,profileCalls:0})[key]++;(total.all??={cases:0,exact:0,excluded:0,profileCalls:0})[key]++}
for(const frame of cases){
  const pool=families[number('negated/'+frame.id)%families.length]
  const letters=[...new Set([...frame.board.nodes,...frame.turns.flat().flatMap(s=>[...s.text.matchAll(/\{([A-H])\}/g)].map(m=>m[1]))])]
  const name=Object.fromEntries(letters.map((k,i)=>[k,pool[(number(frame.id)+i)%pool.length]]))
  const fill=s=>s.replace(/\{([A-H])\}/g,(_,k)=>name[k])
  let scene=initial(frame.board.nodes.map(k=>[name[k],'grey']))
  const node=k=>scene.objects.find(o=>o.label===name[k]).id
  for(const [a,b] of frame.board.edges)[scene]=add(scene,'edge','',{start:node(a),end:node(b)})
  // The declared drawing: the operations applied to the board.
  const want=new Map(frame.board.nodes.map(k=>[low(name[k]),{colour:'grey',shape:'rounded'}])),arrows=new Set(frame.board.edges.map(([a,b])=>low(name[a])+'>'+low(name[b])))
  let asked
  for(const [op,a,b] of frame.turns.flat().flatMap(s=>s.do)){
    const n=low(name[a]??a)
    if(op==='node')want.set(n,{colour:'grey',shape:'rounded'})
    else if(op==='colour')want.get(n).colour=b
    else if(op==='shape')want.get(n).shape=b
    else if(op==='delete'){want.delete(n);for(const e of [...arrows])if(e.split('>').includes(n))arrows.delete(e)}
    else if(op==='arrow')arrows.add(n+'>'+low(name[b]))
    else if(op==='unlink')arrows.delete(n+'>'+low(name[b]))
    else if(op==='discussion')asked=a
  }
  let state=start(scene)
  if(question)state=withInitialQuestion(runtime,state,{axis:first.id,prompt:first.prompt,syntax:first.syntax})
  const before=state.scene,said=[],calls=[]
  for(const turn of frame.turns){
    const say=turn.map(s=>fill(s.text)).join('')
    let r
    try{const x=await aligned(say);r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))}
    catch(e){r={error:String(e.message).slice(0,100),calls:[]}}
    said.push(say);calls.push(...(r.calls??[]).map(c=>c.type.replace('tool.draw-','').replace('tool.','')))
    if(r.session&&!r.error)state=r.session
  }
  const label=id=>low(state.scene.objects.find(o=>o.id===id)?.label)
  const got=new Map(state.scene.objects.filter(o=>o.kind==='node').map(o=>[low(o.label),{colour:o.colour,shape:o.shape}]))
  const links=new Set(state.scene.objects.filter(o=>o.kind==='edge').map(o=>label(o.start)+'>'+label(o.end)))
  const same=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x))
  const drawing=want.size===got.size&&[...want].every(([n,v])=>got.get(n)?.colour===v.colour&&got.get(n)?.shape===v.shape)&&same(arrows,links)
  const exact=drawing&&(asked===undefined||!!state.story?.off===(asked==='off'))
  // A node of keep: as it was, and no arrow at it that the board did not have.
  const was=new Set(before.objects.filter(o=>o.kind==='edge').map(o=>low(before.objects.find(n=>n.id===o.start).label)+'>'+low(before.objects.find(n=>n.id===o.end).label)))
  const excluded=(frame.keep??[]).some(k=>{
    const n=low(name[k]),now=got.get(n)
    return !now||now.colour!=='grey'||now.shape!=='rounded'||[...links].some(e=>e.split('>').includes(n)&&!was.has(e))
  })
  const profile=calls.filter(c=>c.startsWith('profile-')).length
  count(frame.kind,'cases');if(exact)count(frame.kind,'exact');if(excluded)count(frame.kind,'excluded')
  for(let i=0;i<profile;i++)count(frame.kind,'profileCalls')
  rows.push({id:frame.id,kind:frame.kind,say:said.join(' ⏎ '),calls:calls.join(' '),exact,excluded,keep:(frame.keep??[]).map(k=>name[k])})
}
writeFileSync(outFile,JSON.stringify({weights:weights.split('/').slice(-2).join('/'),cases:casesFile.split('/').slice(-2).join('/'),question,total,rows},null,1)+'\n')
console.log(JSON.stringify(total))
await model.close?.();await runtime.lib.close();await close()
