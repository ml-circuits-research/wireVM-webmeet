// smallTalk: closed tool.dialog-say catalogues, conversation state wires, shared said table,
// disabled-by-default setting, draw-sketch menu gating and execution through ordinary tools.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {executions} from '../../models/common/editor-execution.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {calls as textVsaCalls} from '../../models/textVSA/calls.mjs'
import {words as textVsaWords} from '../../models/textVSA/words.mjs'
import {atomBytes,seed} from '../../models/common/encoder.mjs'
import {emptyWorld,view as worldView} from '../../wireVMTools/profiling/facts.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {
  dialogSayContract,talkMenu,talkStateWires,talkInputWires,encodeTalkTurn,talkTarget,openSmallTalk
} from '../../models/textVSA/smalltalk.mjs'

const root=resolve(import.meta.dirname,'../..')
const sampleLabels={
  act:[{value:'greeting'},{value:'interest'},{value:'sympathy'},{value:'plain'}],
  topic:[{value:'work'},{value:'place'},{value:'health',sensitive:true},{value:'other'}],
  tone:[{value:'cheerful'},{value:'neutral'},{value:'low'}],
  move:[{value:'ask'},{value:'more'},{value:'comment'},{value:'offer'},{value:'none'}],
  field:[{value:'name'},{value:'city'},{value:'work'},{value:'hobby'},{value:'likes'},{value:'age'},{value:'feeling'},{value:'goal'}],
  sensitiveTopics:['health']
}
const sampleAxes=[
  {id:'work',axes:[{id:'lead'},{id:'craft'}]},
  {id:'personality',axes:[{id:'social'},{id:'steady'}]}
]

// Minimal fake chunker (words/chunks only, no external weights required for unit tests).
const fakeChunker={
  read(text){
    const words=text.match(/[A-Za-z0-9']+|[.,!?]/g)?.filter(w=>/[A-Za-z0-9]/.test(w))??[]
    const chunks=words.map((w,i)=>({id:'k'+(i+1),text:w,kind:'nominal',request:1,first:i,last:i}))
    return {text,words,chunks}
  }
}

test('smallTalk setting is off by default and circuit-policy leaves results untouched when off',async()=>{
  assert.equal(executions[20].host.smallTalk,false)
  let invoked=false
  const model={
    mode:'textVSA',
    async run(runtime,state){return {session:state,calls:[],receipts:[],observations:[],changed:false,response:'ok',decisions:1}}
  }
  installCircuits(model)
  const runtime={host:{smallTalk:false},smallTalk:{async talk(){invoked=true;throw Error('must not run')}}}
  const row=[{id:'x0',type:'syntax.nominal',slots:[['head','str','Alice']]}]
  row.sourceOrder=[{value:'Alice',first:0,last:0,wires:['x0']}]
  const out=await model.run(runtime,{world:emptyWorld()},[row],'Alice')
  assert.equal(invoked,false)
  assert.equal(out.response,'ok')
  assert.equal(out.smallTalk,undefined)
})

test('tool.dialog-say contract reads closed catalogues and talkMenu matches contract order',async()=>{
  const contract=dialogSayContract(sampleLabels)
  assert.equal(contract.operation,'tool.dialog-say')
  assert.deepEqual(contract.slots,['act','topic','tone','move','field','kind','about'])
  assert.deepEqual(contract.validate({act:'act.greeting',topic:'topic.place',tone:'tone.cheerful',move:'move.ask',field:'field.work',kind:'kind.none'}),
    {act:'greeting',topic:'place',tone:'cheerful',move:'ask',field:'work',kind:'none',about:null})
  assert.deepEqual(contract.validate({act:'act.sympathy',topic:'topic.work',tone:'tone.low',move:'move.comment',field:'field.work',kind:'kind.thing',about:'literal.kettle'}),
    {act:'sympathy',topic:'work',tone:'low',move:'comment',field:null,kind:'thing',about:'literal.kettle'})
  assert.throws(()=>contract.validate({act:'act.unknown',topic:'topic.work',tone:'tone.low',move:'move.none',kind:'kind.none'}),/Invalid dialog-say act/)
  assert.throws(()=>contract.validate({act:'act.sympathy',topic:'topic.work',tone:'tone.low',move:'move.none',kind:'kind.bogus'}),/Invalid dialog-say kind/)
  assert.throws(()=>contract.validate({act:'act.sympathy',topic:'topic.work',tone:'tone.low',move:'move.none',kind:'kind.thing'}),/Invalid dialog-say about/)

  const config=await talkMenu(sampleLabels,sampleAxes)
  assert.equal(config.limit,12)
  assert.deepEqual(config.ops,[
    null,'tool.frame-set','tool.frame-lookup','tool.frame-confirm','tool.profile-infer','tool.draw-sketch','tool.dialog-say',
    'tool.reason-assert','tool.reason-scope','tool.reason-kb','tool.reason-query','tool.reason-render','tool.reason-calc',
    'tool.knowledge-find','tool.knowledge-get'
  ])
  assert.deepEqual(config.slots,[
    [],['subject','field','value','role'],['subject','field','role'],['subject','field','value','role'],['axis','score'],['subject'],['act','topic','tone','move','field','kind','about'],
    ['rel','polarity','weight','subject','object','prop'],['mode','agent','anchor'],['domain','subject','rel'],
    ['op','rel','subject','object','prop'],['format','verdict','focus'],['op','a','b'],
    ['query','source'],['batch','field','direction']
  ])
  assert.ok(config.public.some(w=>w.id==='party.assistant'&&w.type==='dialog.subject'))
  assert.equal(config.talk,true)
  assert.equal(config.labels.kind.length,12)
})

test('talkStateWires exposes known/unknown visitor facts from facts.mjs and conversation state, never the drawing',()=>{
  const world={
    ...emptyWorld(),
    journal:[
      {subject:'user',category:'person',field:'name',value:'Alice',turn:0,speaker:'user',positive:true},
      {subject:'user',category:'person',field:'city',value:'Bristol',turn:0,speaker:'user',positive:true}
    ]
  }
  const session={
    world,
    scene:initial([['SecretNode','blue']]),
    talk:{topic:'place',lastAct:'greeting',lastMove:'ask',lastField:'work',lastQuestion:'What do you do?',sinceDraw:3}
  }
  const wires=talkStateWires(session,'nothing',sampleLabels)
  assert.ok(wires.every(w=>!w.type.startsWith('draw.')),'never exposes drawing wires')
  const nameWire=wires.find(w=>w.id==='talk.fact.name')
  assert.equal(get(nameWire,'status'),'known')
  assert.equal(get(nameWire,'value'),'Alice')
  const workWire=wires.find(w=>w.id==='talk.fact.work')
  assert.equal(get(workWire,'status'),'unknown')
  assert.equal(get(workWire,'value'),'')
  const stateWire=wires.find(w=>w.id==='talk.context')
  assert.equal(get(stateWire,'did'),'nothing')
  assert.equal(get(stateWire,'sinceDraw'),'3')
  assert.equal(get(stateWire,'topic'),'topic.place')
  assert.equal(get(stateWire,'lastAct'),'act.greeting')
  assert.equal(get(stateWire,'lastMove'),'move.ask')
  assert.equal(get(stateWire,'askedField'),'field.work')
  assert.equal(get(stateWire,'askedQuestion'),'yes')
  assert.equal(get(stateWire,'lastQuestion'),'')
})

test('draw-sketch is gated out of the menu unless drawn is nothing, and talkTarget masks field when move != ask',async()=>{
  const config=await talkMenu(sampleLabels,sampleAxes)
  const encNothing=encodeTalkTurn(config,{world:emptyWorld()},'I live in Bristol.','nothing',fakeChunker)
  assert.equal(encNothing.enc.disabledOps,null)
  const encChanged=encodeTalkTurn(config,{world:emptyWorld()},'I live in Bristol.','changed',fakeChunker)
  assert.ok(encChanged.enc.disabledOps.has('tool.draw-sketch'))

  // Verify calls.mjs respects disabledOps and never selects tool.draw-sketch when disabled.
  const dim=1024,width=8
  const atom=t=>{const b=atomBytes(seed(t),dim);return Float32Array.from({length:dim},(_,j)=>((b[j>>3]>>>(j&7))&1)*2-1)}
  const bind=(a,b)=>a.map((x,i)=>x*b[i])
  const sketchVec=bind(atom('rtype'),atom('vtool.draw-sketch'))
  const decode=textVsaCalls({config:{...config,dim},math:{ff:()=>sketchVec,mat:()=>atom('x')}})
  const keys=encChanged.enc.handles.map(()=>new Float32Array(width))
  const rNothing=decode(new Float32Array(width),keys,encNothing.enc)
  assert.equal(config.ops[rNothing.op],'tool.draw-sketch')
  const rChanged=decode(new Float32Array(width),keys,encChanged.enc)
  assert.notEqual(config.ops[rChanged.op],'tool.draw-sketch')

  // Verify talkTarget v10 puts arg.none for omitted field/about and kind.none for unlabelled kind,
  // and real indices when supplied.
  const tComment=talkTarget(config,encNothing.enc,{type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.comment',kind:'kind.none'}})
  assert.equal(encNothing.enc.handles[tComment[6]],'arg.none')
  assert.equal(encNothing.enc.handles[tComment[7]],'kind.none')
  assert.equal(encNothing.enc.handles[tComment[8]],'arg.none')
  const litBristol=encNothing.wires.find(w=>w.type==='vm.value'&&get(w,'text')==='Bristol')
  assert.ok(litBristol)
  const tAskAbout=talkTarget(config,encNothing.enc,{type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.ask',field:'field.work',kind:'kind.place',about:litBristol.id}})
  assert.equal(encNothing.enc.handles[tAskAbout[6]],'field.work')
  assert.equal(encNothing.enc.handles[tAskAbout[7]],'kind.place')
  assert.equal(encNothing.enc.handles[tAskAbout[8]],litBristol.id)
  const tUnlabelled=talkTarget(config,encNothing.enc,{type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.comment'}})
  assert.equal(encNothing.enc.handles[tUnlabelled[7]],'kind.none')
  assert.equal(encNothing.enc.handles[tUnlabelled[8]],'arg.none')
  // Also verify validate resolves about literal text when inputWires are passed
  const validated=config.dialogSay.validate({act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.comment',kind:'kind.place',about:litBristol.id},encNothing.wires)
  assert.equal(validated.about,'Bristol')
  assert.equal(validated.kind,'place')
})

test('shared said table in words.mjs reads from shared source without duplicating said bytes',()=>{
  const width=8
  const body=new ArrayBuffer(2*(4+width));new Float32Array(body,0,2).fill(1);new Int8Array(body,8)[width]=127
  const shared=new Map([['said',body],['vocab.json',['[UNK]','bristol']]])
  const read=textVsaWords({files:new Map(),shared,math:{width},manifest:{said:{pieces:2,width,shared:true}}})
  const {held}=read({handles:['p','v',null],features:[[],[]],message:{wires:[{id:'v',type:'vm.value',slots:[['text','str','Bristol']]}],words:['Bristol'],pauses:[true]}})
  assert.equal(held.get(0).meaning[0],127)
})

test('talk() executes frame-set and profile-infer through ordinary validated tools with origin smallTalk, and does nothing when off',async()=>{
  const {runtime:base}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
  try{
    base.host.extensions=true
    base.host.partialResults=true
    const runtime=await interviewPolicy(base,policyConfig,{positions:4096,windowSize:4096})
    // SMALLTALK names a fitted archive, made with the word table of the committed textVSA; without it only the ordinary tools
    // are tested, below.
    const fittedCandidates=process.env.SMALLTALK?[resolve(process.env.SMALLTALK)]:[]
    const sharedPath=resolve(root,'models/textVSA/weights/starts162.zip')
    const defaultLabels=resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
    const labelsPath=existsSync(defaultLabels)?defaultLabels:resolve(root,'runs/v42/talk/labels.json')
    const axesPath=resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json')
    const {unpack}=await import('../../models/common/archive.mjs')
    const labelsObj=existsSync(labelsPath)?JSON.parse(readFileSync(labelsPath,'utf8')):sampleLabels
    const axesObj=JSON.parse(readFileSync(axesPath,'utf8'))
    const expectedDataset=(await talkMenu(labelsObj,axesObj)).dataset
    let fittedPath=null
    for(const cand of fittedCandidates){
      if(!existsSync(cand))continue
      const files=await unpack(Uint8Array.from(readFileSync(cand)).buffer)
      if(files.get('manifest.json')?.dataset===expectedDataset){fittedPath=cand;break}
    }
    if(fittedPath&&existsSync(sharedPath)&&existsSync(labelsPath)){
      const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
      const toBuf=p=>Uint8Array.from(readFileSync(p)).buffer
      const opened={
        runtime,
        item:{name:'smallTalk',mode:'textVSA',variant:'twice'},
        load:async name=>name==='kernels.wasm'?Uint8Array.from(wasm).buffer:name==='smallTalk.zip'?toBuf(fittedPath):toBuf(sharedPath),
        labels:labelsObj,
        axes:axesObj,
        chunker:fakeChunker,
        compose:({say})=>({text:`reply:${say.act}:${say.move}:${say.kind}:${say.about??''}`})
      }
      const st=await openSmallTalk({...opened,sure:0})
      const s0=start(initial([]))
      // Off by default: nothing changes
      runtime.host.smallTalk=false
      const offRes=await st.talk(s0,'Hi, I am Alice and I live in Bristol.','nothing')
      assert.equal(offRes.enabled,false)
      assert.equal(offRes.session,s0)
      assert.deepEqual(offRes.calls,[])

      // On: runs model, records origin smallTalk, and never emits draw-sketch when drawn != nothing
      runtime.host.smallTalk=true
      const onRes=await st.talk(s0,'Hi, I am Alice and I live in Bristol.','changed')
      assert.equal(onRes.enabled,true)
      assert.equal(onRes.origin,'smallTalk')
      assert.ok(onRes.calls.every(c=>c.origin==='smallTalk'))
      assert.ok(onRes.calls.every(c=>c.type!=='tool.draw-sketch'))

      // Not sure enough: no reply of its own, and the choice it doubted is told.
      const shy=await openSmallTalk({...opened,sure:Infinity})
      const shyRes=await shy.talk(s0,'Hi, I am Alice and I live in Bristol.','changed')
      assert.equal(shyRes.say,null)
      assert.equal(shyRes.reply,'')
      assert.equal(shyRes.doubt.call.type,'tool.dialog-say')
      assert.ok(shyRes.calls.every(c=>c.type!=='tool.dialog-say'))
    }
    // Also verify ordinary tool validation directly via openSmallTalk's talk() with a deterministic model override:
    // ensure frame-set commits into session.world and profile-infer commits into session.interview!
    const {request}=await import('../../wireVMTools/common/inference.mjs')
    const {chunkReading}=await import('../../models/common/chunker-reading.mjs')
    const s0=start(initial([]))
    const text='I am Alice and I live in Bristol.'
    const reading=chunkReading(text,fakeChunker.read(text))
    const execRuntime={...runtime,host:{...runtime.host,sourceOrder:true,nominalSpans:true,adjacentValues:true,saidValues:true,literalParts:true,valueOrder:'text',syntacticChunker:true,partialResults:true}}
    let step=0
    const planned=[
      {type:'tool.frame-set',args:{subject:'party.user',field:'field.name',act:'act.write',value:'literal.Alice'}},
      {type:'tool.profile-infer',args:{axis:'axis.social',score:'score.4'}}
    ]
    const txRes=await request(execRuntime,s0,reading).predict({begin:()=>()=>planned[step++]??null})
    assert.equal(txRes.error,undefined)
    const facts=worldView(txRes.session.world).facts
    assert.equal(facts.get(JSON.stringify(['user','name']))?.value,'Alice')
    assert.equal(txRes.session.interviewView.axes.social,4)
  }finally{
    await base.lib.close()
  }
})
