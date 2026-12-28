import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openModel} from '../../models/common/release.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {execution,encoder} from '../../tools/simulation/execution.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {context} from '../../wireVMTools/common/vm.mjs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'

const wasm=readFileSync(new URL('../../models/common/assets/kernels.wasm',import.meta.url))
const weights=readFileSync(new URL('../../models/textVSA/weights/chunker-i8.sc.gz',import.meta.url))
const chunker=await loadChunker(weights,{wasm})

test('assistant unnamed report, naming, recall, and 2-turn knowledge anaphora work end-to-end',async t=>{
  const archive=await unpack(Uint8Array.from(readFileSync(new URL('../../models/textVSA/weights/starts162.zip',import.meta.url))).buffer)
  const shown=archive.get('manifest.json').simulation.shown
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  t.after(()=>runtime.lib.close())
  const run=execution(20,shown)
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,composeKnowledge:true,syntacticChunker:true},run.host,{extensions:true,setTargets:run.setTargets})
  const active=await policy(runtime,'frozen',[...policyConfig.bank])
  encoder(run,active.lib.config)

  let state=start(initial([]))
  const runTurn=async (msg,fn)=>{
    const reading=messageReading(msg,chunker.read(msg))
    const tx=request(active,state,reading)
    let k=0
    const res=await tx.predict({begin:()=>enc=>fn(k++,tx,enc)})
    state=res.session
    return {res,tx}
  }
  const val=(tx,text)=>tx.inputWires.find(w=>w.type==='vm.value'&&w.slots.find(s=>s[0]==='text')?.[2].toLowerCase()===text.toLowerCase()).id

  // 1. Unnamed assistant
  const r1=await runTurn('What is your name?',k=>k===0?{type:'tool.frame-lookup',args:{subject:'party.assistant',field:'field.name'}}:k===1?{type:'tool.dialog-report',args:{finding:'d2'}}:null)
  assert.equal(r1.res.response,'I don’t have a name yet — you can give me one.')

  // 2. Naming the assistant
  const r2=await runTurn('From now I will call you MaxBot.',(k,tx)=>k===0?{type:'tool.frame-set',args:{subject:'party.assistant',field:'field.name',act:'act.write',value:val(tx,'MaxBot')}}:null)
  assert.equal(r2.res.response,'My name is MaxBot.')

  // 3. Recalling assistant name
  const r3=await runTurn('What is your name?',k=>k===0?{type:'tool.frame-lookup',args:{subject:'party.assistant',field:'field.name'}}:k===1?{type:'tool.dialog-report',args:{finding:'d2'}}:null)
  assert.equal(r3.res.response,'MaxBot.')

  // 4. Knowledge query followed by anaphoric follow-up ("it")
  const r4=await runTurn('What is Paris?',(k,tx)=>k===0?{type:'tool.knowledge-find',args:{query:val(tx,'Paris'),source:'knowledge.places'}}:k===1?{type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.country',direction:'direction.out'}}:null)
  assert.match(r4.res.response,/France/)
  assert.equal(state.knowledgeFocus?.term,'paris')
  assert.equal(state.knowledgeFocus?.source,'knowledge.places')

  const hist=context(runtime.host,state).find(w=>w.id==='history')
  assert.match(hist.slots.find(s=>s[0]==='last')[2],/\[places:country\]/)
  const r5=await runTurn('not where, but what it is ?',(k,tx)=>{
    if(k===0)return {type:'tool.knowledge-find',args:{query:val(tx,'it'),source:'knowledge.places'}}
    if(k===1)return {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.in'}}
    return null
  })
  assert.match(r5.res.response,/France/)
  assert.equal(r5.res.observations.find(w=>w.type==='knowledge.batch').slots.find(s=>s[0]==='matched')[2],'paris')
})
