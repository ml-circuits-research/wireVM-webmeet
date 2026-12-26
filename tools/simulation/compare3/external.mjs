// external.mjs MESSAGES.jsonl OUT.jsonl [LANE LANES]      the policy of the external model (models/apiLLM) on messages of
// one's own, each on a drawing of its own: {"id","say","nodes":[["Kiln","red"]],"arrows":[["Kiln","Glaze"]]}. Written to
// read what a change of its instructions does. The model is reached through the subscription of the command `claude`
// (CLAUDE_MODEL, sonnet by default), which has no function calling here: the tools stand in the prompt and the answer is
// one JSON object. The page sends the same instructions and tools through the function calling of the provider.
import {readFileSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from '../starts162/cutter.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start,edit} from '../../../wireVMTools/diagram/scene.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {createStrategy} from '../../../models/apiLLM/policy.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
const [input,out,lane=0,lanes=1]=process.argv.slice(2),model=process.env.CLAUDE_MODEL??'sonnet'
const {runtime}=await loadCandidate('wireVSS',new URL('../../../models/review/candidate.zip',import.meta.url).pathname,undefined,undefined,{menuOnly:true})
let calls=0
const ask=prompt=>new Promise((resolve,reject)=>{
  const p=spawn('claude',['-p','--model',model,'--tools','','--output-format','text'],{stdio:['pipe','pipe','ignore'],cwd:'/tmp'});let text=''
  p.stdout.on('data',d=>text+=d);p.on('error',reject);p.on('close',code=>code?reject(Error('claude ended '+code)):resolve(text));p.stdin.end(prompt)
})
const client={provider:'subscription',model,async step({system,tools,text}){
  calls++
  const said=await ask(system+'\n\nTools (JSON Schema)\n'+tools.map(t=>JSON.stringify(t)).join('\n')+'\n\n'+text+
    '\n\nAnswer with one JSON object {"name":...,"args":{...}} for one tool and nothing else.')
  let pick=null
  try{const j=JSON.parse(said.slice(said.indexOf('{'),said.lastIndexOf('}')+1));if(typeof j.name==='string')pick={name:j.name,args:j.args??{}}}catch{}
  return {pick,usage:{}}
}}
const policy=createStrategy({runtime,client}),{model:external}=policy
await configure('place111',external,runtime)
const once=external.run;external.run=async(...a)=>runtime.remember(await once(...a))
installCircuits(external,projector(runtime.execution));external.whole()
const rows=[]
for(const m of readFileSync(input,'utf8').trim().split('\n').map(JSON.parse).filter((_,i)=>i%lanes===+lane)){
  let state=start(initial(m.nodes??[]))
  for(const [a,b] of m.arrows??[]){
    const id=n=>state.scene.objects.find(o=>o.label===n).id
    state={...state,scene:edit(runtime.host,state.scene,'arrow',{from:id(a),to:id(b)})[0]}
  }
  const x=await aligned(m.say),r=await external.run(runtime,state,sentences(x.syntax,x.sourceOrder),m.say)
  const names=o=>r.session.scene.objects.find(n=>n.id===o)?.label
  rows.push({id:m.id,say:m.say,reply:r.presentation?.text??r.response??r.error,error:r.error,nodes:r.session.scene.objects.filter(o=>o.kind==='node').map(o=>[o.label,o.colour,o.shape,o.size].join(' ')),
    arrows:r.session.scene.objects.filter(o=>o.kind==='edge').map(e=>names(e.start)+'>'+names(e.end)),lines:r.apiLines})
}
writeFileSync(out,rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
console.log('messages',rows.length,'requests',calls)
await runtime.lib.close();await close();process.exit(0)
