// Tests for dialog-start / dialog-reply interface (wireVMTools/common/dialog.mjs)
// and smallTalk as a dialogue module (models/textVSA/smalltalk.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {activeModules,classifyOutcome,ackFallbackModule,dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {acknowledgement} from '../../wireVMTools/misc/acknowledge.mjs'
import {chunkReading} from '../../models/common/chunker-reading.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {emptyWorld,view as worldView} from '../../wireVMTools/profiling/facts.mjs'
import {wire,atom,str,ref,get} from '../../wireVMTools/common/wires.mjs'
import {talkMenu,smallTalkModule,applyThresholds,canCloseAtStart,talkInputFromReading} from '../../models/textVSA/smalltalk.mjs'
import {composeReply} from '../../wireVMTools/misc/talk.mjs'

const sampleLabels={
  act:[{value:'greeting'},{value:'interest'},{value:'sympathy'},{value:'thanks'},{value:'plain'}],
  topic:[{value:'work'},{value:'place'},{value:'books'},{value:'money',sensitive:true},{value:'drawing'},{value:'other'}],
  tone:[{value:'cheerful'},{value:'neutral'},{value:'low'}],
  move:[{value:'ask'},{value:'more'},{value:'comment'},{value:'offer'},{value:'none'}],
  field:[{value:'name'},{value:'city'},{value:'work'},{value:'hobby'},{value:'likes'},{value:'age'},{value:'feeling'},{value:'goal'}],
  sensitiveTopics:['money']
}
const sampleAxes=[
  {id:'work',axes:[{id:'lead'},{id:'craft'}]},
  {id:'personality',axes:[{id:'social'},{id:'steady'}]}
]

function makeReading(text,chunksSpec){
  const words=text.match(/[A-Za-z0-9'->]+/g)??[]
  const spans=[]
  let at=0
  for(const w of words){const s=text.indexOf(w,at);spans.push([s,s+w.length]);at=s+w.length}
  const chunks=chunksSpec??words.map((w,i)=>({id:'k'+(i+1),text:w,kind:'nominal',request:1,first:i,last:i}))
  return chunkReading(text,{text,words,spans,chunks})
}

async function openTestRuntime(){
  const {runtime:base}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
  base.host.extensions=true
  base.host.partialResults=true
  base.host.parameterRules={name:true}
  const runtime=await interviewPolicy(base,policyConfig,{positions:4096,windowSize:4096})
  return {runtime,close:()=>base.lib.close()}
}

test('module validation rejects invalid names, duplicates, and hookless modules',()=>{
  assert.throws(()=>activeModules({dialog:[{name:'1bad',start:()=>null}]}),/Invalid dialogue module name/)
  assert.throws(()=>activeModules({dialog:[{name:'a',start:()=>null},{name:'a',reply:()=>null}]}),/Duplicate dialogue module/)
  assert.throws(()=>activeModules({dialog:[{name:'empty'}]}),/needs start or reply/)
  assert.equal(activeModules({}).length,0)
})

test('with no module on, model.run returns the exact result object untouched byte for byte',async()=>{
  const exact={session:start(initial([])),calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],
    receipts:[{position:1,type:'tool.dialog-reply',status:'done',rows:['t1']}],observations:[],changed:false,
    response:'Sure, noted.',presentation:{text:'Sure, noted.',sources:[],citations:[],knowledge:false},decisions:1}
  const model={async run(){return exact}}
  installCircuits(model)
  const reading=makeReading('Okay')
  const out=await model.run({host:{smallTalk:false}},exact.session,reading)
  assert.strictEqual(out,exact)
  assert.deepEqual(JSON.stringify(out),JSON.stringify(exact))
})

test('start and reply receive syntactic-chunk reading and world state, never scene, runtime, raw text or other modules',async()=>{
  let seenStart=null,seenReply=null
  const mod={
    name:'observer',
    start(ctx){seenStart=ctx;return {action:'pass'}},
    reply(ctx){seenReply=ctx;return {action:'pass'}}
  }
  const s0=start(initial([['SecretNode','red']]))
  const model={async run(rt,state){
    return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],
      receipts:[{position:1,type:'tool.dialog-reply',status:'done',rows:['t1']}],observations:[],changed:false,
      response:'Noted.',presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}
  }}
  installCircuits(model)
  const reading=makeReading('Bristol')
  await model.run({dialog:[mod]},s0,reading)
  assert.ok(Array.isArray(seenStart.chunks)&&seenStart.chunks[0][0].value==='Bristol')
  assert.ok(seenStart.world&&Array.isArray(seenStart.world.journal))
  assert.equal('scene' in seenStart,false)
  assert.equal('runtime' in seenStart,false)
  assert.equal('text' in seenStart,false)
  assert.equal('message' in seenStart,false)
  assert.equal('dialog' in seenStart,false)
  assert.equal(seenReply.outcome,'nothing')
  assert.equal(seenReply.nothing,true)
  assert.equal(seenReply.changed,false)
  assert.equal(seenReply.answered,false)
  assert.equal(seenReply.refused,false)
  assert.equal(seenReply.policyCalls.length,1)
})

test('start prepare executes ordinary validated tools with origin, updates world before policy, and does not double-increment index',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    let seenByPolicy=null
    const model={
      async run(rt,state){
        seenByPolicy=worldView(state.world).facts.get(JSON.stringify(['user','city']))?.value
        return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],
          receipts:[{position:1,type:'tool.dialog-reply',status:'done',rows:['t1']}],observations:[],changed:false,
          response:'Noted.',presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}
      }
    }
    installCircuits(model)
    const mod={
      name:'facts-prep',
      start(){
        return {
          action:'prepare',
          calls:[
            {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Bristol'}},
            {type:'tool.profile-infer',args:{axis:'axis.social',score:'score.4'}}
          ]
        }
      }
    }
    const s0=start(initial([]))
    const reading=makeReading('I live in Bristol')
    const out=await model.run({...runtime,dialog:[mod]},s0,reading)
    assert.equal(seenByPolicy,'Bristol')
    assert.equal(worldView(out.session.world).facts.get(JSON.stringify(['user','city']))?.value,'Bristol')
    assert.equal(out.session.interviewView.axes.social,4)
    assert.equal(out.session.index,2)
    assert.equal(out.calls[0].origin,'facts-prep')
    assert.equal(out.calls[1].origin,'facts-prep')
    assert.equal(out.calls[2].origin,undefined)
  }finally{await close()}
})

test('start close executes ordinary calls, skips selected policy and reply modules, and tags origin',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    let policyRan=false,replyRan=false
    const model={async run(){policyRan=true;throw Error('policy must not run')}}
    installCircuits(model)
    const mod={
      name:'closer',
      start(){
        return {
          action:'close',
          calls:[{type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Bristol'}}],
          reply:'Bristol is lovely.'
        }
      },
      reply(){replyRan=true;return {action:'pass'}}
    }
    const s0=start(initial([]))
    const out=await model.run({...runtime,dialog:[mod]},s0,makeReading('Bristol'))
    assert.equal(policyRan,false)
    assert.equal(replyRan,false)
    assert.equal(out.decisions,0)
    assert.equal(out.closedBy,'closer')
    assert.equal(out.origin,'closer')
    assert.equal(out.presentation.text,'Bristol is lovely.')
    assert.equal(out.session.index,2)
    assert.equal(worldView(out.session.world).facts.get(JSON.stringify(['user','city']))?.value,'Bristol')
    assert.ok(out.calls.every(c=>c.origin==='closer'))
  }finally{await close()}
})

test('VM forbids drawing requests from modules and forbids draw-sketch at start or when something was drawn',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const baseModel=changed=>({
      async run(rt,state){
        return {session:{...state,index:state.index+2},calls:[{type:changed?'tool.draw-node':'tool.dialog-reply',args:{}}],
          receipts:[],observations:[],changed,response:changed?'I added “X”.':'Noted.',
          presentation:{text:changed?'I added “X”.':'Noted.',sources:[],citations:[],knowledge:false},decisions:1}
      }
    })
    const s0=start(initial([]))
    const reading=makeReading('Add Bristol')

    // Drawing tool forbidden at start
    const m1=baseModel(false);installCircuits(m1)
    await assert.rejects(
      m1.run({...runtime,dialog:[{name:'bad',start:()=>({action:'prepare',calls:[{type:'tool.draw-node',args:{name:'literal.Bristol'}}]})}]},s0,reading),
      /not allowed to call tool\.draw-node at prepare/
    )
    // draw-sketch forbidden at start
    const m2=baseModel(false);installCircuits(m2)
    await assert.rejects(
      m2.run({...runtime,dialog:[{name:'bad',start:()=>({action:'prepare',calls:[{type:'tool.draw-sketch',args:{subject:'literal.Bristol'}}]})}]},s0,reading),
      /not allowed to call tool\.draw-sketch at prepare/
    )
    // draw-sketch forbidden at reply when drawing changed
    const m3=baseModel(true);installCircuits(m3)
    await assert.rejects(
      m3.run({...runtime,dialog:[{name:'bad',reply:()=>({action:'reply',calls:[{type:'tool.draw-sketch',args:{subject:'literal.Bristol'}}],reply:'Ok.'})}]},s0,reading),
      /not allowed to call tool\.draw-sketch at reply/
    )
    // close forbidden at reply
    const m4=baseModel(false);installCircuits(m4)
    await assert.rejects(
      m4.run({...runtime,dialog:[{name:'bad',reply:()=>({action:'close',reply:'No.'})}]},s0,reading),
      /may not close at reply/
    )
  }finally{await close()}
})

test('smallTalk module: start/startPart always pass so textVSA runs first; dialogReply handles delegated turns and never overrides drawing requests',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const config=await talkMenu(sampleLabels,sampleAxes)
    const makeStub=(callsFn,margins)=>smallTalkModule({
      config,
      compose:composeReply,
      predictReading(session,reading){
        const inp=talkInputFromReading(reading,session.index)
        return {calls:callsFn(inp),wires:inp.wires,margins}
      }
    })
    const sureMargins={act:0.25,topic:0.20,about:0.25}
    const cityAnswer=(inp)=>[
      {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Bristol'},margins:{field:0.20,value:0.30}},
      {type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.comment',kind:'kind.none'}}
    ]
    const st=makeStub(cityAnswer,sureMargins)
    const askedSession={...start(initial([])),index:2,talk:{lastMove:'ask',lastField:'city',lastQuestion:'Where do you live?',askedTurn:2,sinceDraw:1}}

    // 1. Bare answer "Bristol." right after smallTalk asked city -> textVSA runs first, delegates via ack, smallTalk handles at reply
    let policyCalled=false
    const mClose={async run(rt,state){policyCalled=true;return {session:{...state,index:state.index+2},calls:[],receipts:[],observations:[],changed:false,response:'Noted.',presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mClose)
    const resClose=await mClose.run({...runtime,dialog:[st]},askedSession,makeReading('Bristol'))
    assert.equal(policyCalled,true)
    assert.equal(resClose.closedBy,undefined)
    assert.equal(resClose.smallTalk?.action,'reply')
    assert.equal(resClose.smallTalk?.replaced,true)
    assert.equal(worldView(resClose.session.world).facts.get(JSON.stringify(['user','city']))?.value,'Bristol')

    // Verify start() and startPart() always pass on both bare and mixed inputs
    const startCheck=await st.start({reading:makeReading('Bristol'),chunks:[],world:askedSession.world,talk:askedSession.talk,index:2})
    assert.equal(startCheck.action,'pass')
    const startPartCheck=await st.startPart({reading:makeReading('Bristol'),chunks:[],world:askedSession.world,talk:askedSession.talk,index:2})
    assert.equal(startPartCheck.action,'pass')

    // 2. Mixed with imperative drawing request "Bristol and make River blue" -> MUST NOT close
    const mixedReading=makeReading('Bristol and make River blue',[
      {id:'k1',text:'Bristol',kind:'nominal',request:1,first:0,last:0},
      {id:'k2',text:'and',kind:'conjunction',request:1,first:1,last:1},
      {id:'k3',text:'make',kind:'verb',form:'imperative',request:1,first:2,last:2},
      {id:'k4',text:'River',kind:'nominal',request:1,first:3,last:3},
      {id:'k5',text:'blue',kind:'modifier',request:1,first:4,last:4}
    ])
    let mixedPolicyRan=false
    const mMixed={async run(rt,state){mixedPolicyRan=true;return {session:{...state,index:state.index+2},calls:[{type:'tool.draw-set',args:{}}],receipts:[],observations:[],changed:true,response:'I made “River” blue.',presentation:{text:'I made “River” blue.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mMixed)
    const resMixed=await mMixed.run({...runtime,dialog:[st]},askedSession,mixedReading)
    assert.equal(mixedPolicyRan,true)
    assert.equal(resMixed.closedBy,undefined)
    assert.ok(resMixed.presentation.text.startsWith('I made “River” blue.'))

    // 3. Stale question (askedTurn !== index) -> MUST NOT close
    const staleSession={...askedSession,index:4}
    let stalePolicyRan=false
    const mStale={async run(rt,state){stalePolicyRan=true;return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],receipts:[],observations:[],changed:false,response:'Noted.',presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mStale)
    const resStale=await mStale.run({...runtime,dialog:[st]},staleSession,makeReading('Bristol'))
    assert.equal(stalePolicyRan,true)
    assert.equal(resStale.closedBy,undefined)

    // 4. Declarative drawing sentence not answering asked field ("A connects to B") -> MUST NOT close
    const nonAnswerSt=makeStub(()=>[
      {type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.work',tone:'tone.neutral',move:'move.comment',kind:'kind.none'}}
    ],sureMargins)
    const connReading=makeReading('A connects to B',[
      {id:'k1',text:'A',kind:'nominal',request:1,first:0,last:0},
      {id:'k2',text:'connects',kind:'verb',form:'declarative',request:1,first:1,last:1},
      {id:'k3',text:'to',kind:'marker',request:1,first:2,last:2},
      {id:'k4',text:'B',kind:'nominal',request:1,first:3,last:3}
    ])
    assert.equal(canCloseAtStart({talk:askedSession.talk,index:2,pending:false,reading:connReading,chunks:[connReading[0].chunks]},[],{act:'interest',topic:'work'},{sure:true}),false)
    let connPolicyRan=false
    const mConn={async run(rt,state){connPolicyRan=true;return {session:{...state,index:state.index+2},calls:[{type:'tool.draw-arrow',args:{}}],receipts:[],observations:[],changed:true,response:'I drew an arrow.',presentation:{text:'I drew an arrow.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mConn)
    const resConn=await mConn.run({...runtime,dialog:[nonAnswerSt]},askedSession,connReading)
    assert.equal(connPolicyRan,true)
    assert.equal(resConn.closedBy,undefined)
  }finally{await close()}
})

test('installCircuits preserves 4th argument text through withDialog and parted',async()=>{
  let receivedText=null
  const model={async run(rt,state,reading,text){
    receivedText=text
    return {session:{...state,index:state.index+2},calls:[],receipts:[],observations:[],changed:false,response:'ok',decisions:1}
  }}
  installCircuits(model)
  const reading=makeReading('Connect A to B')
  await model.run({dialog:[{name:'noop',start:()=>({action:'pass'})}]},start(initial([])),reading,'Connect A to B')
  assert.equal(receivedText,'Connect A to B')
})

test('smallTalk at reply: replaces courtesy when nothing done, social beside reaction when drawn, absent when not sure or answered, zero extraCalls on doubt, never replaces protected replies',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const config=await talkMenu(sampleLabels,sampleAxes)
    const makeSt=(margins,{act='sympathy',extra=[],requireAbout=false,seedOffset=0}={})=>smallTalkModule({
      config,
      compose:composeReply,
      requireAbout,
      seedOffset,
      predictReading(session,reading){
        const inp=talkInputFromReading(reading,session.index)
        return {
          calls:[
            ...extra,
            {type:'tool.dialog-say',args:{act:'act.'+act,topic:'topic.work',tone:'tone.low',move:'move.comment',kind:'kind.none'}}
          ],
          wires:inp.wires,
          margins
        }
      }
    })
    const s0=start(initial([]))
    const reading=makeReading('Tough day at work')

    // 1. Nothing done + sure -> replaces today's courtesy wording
    const mNothing={async run(rt,state){return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],receipts:[{position:1,type:'tool.dialog-reply',status:'done',rows:['t1']}],observations:[],changed:false,response:'Sure, noted.',presentation:{text:'Sure, noted.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mNothing)
    const rReplace=await mNothing.run({...runtime,dialog:[makeSt({act:0.25,topic:0.2,about:0.2})]},s0,reading)
    assert.equal(rReplace.dialogReplaced,true)
    assert.notEqual(rReplace.presentation.text,'Sure, noted.')
    assert.ok(rReplace.presentation.text.length>0)

    // 2. Nothing done + not sure -> absent, today's courtesy stays, ZERO extraCalls executed
    const rDoubt=await mNothing.run({...runtime,dialog:[makeSt({act:0.05,topic:0.2,about:0.2},{extra:[{type:'tool.draw-sketch',args:{subject:'literal.work'}}]})]},s0,reading)
    assert.equal(rDoubt.dialogReplaced,false)
    assert.equal(rDoubt.presentation.text,'Sure, noted.')
    assert.equal(rDoubt.calls.some(c=>c.origin==='smallTalk'),false)
    assert.ok(rDoubt.smallTalk?.doubt)

    // 2a. With default requireAbout=true, non-direct non-sensitive act WITHOUT {about} template passes so today's reply stays
    const rNoAbout=await mNothing.run({...runtime,dialog:[makeSt({act:0.25,topic:0.2,about:0.02},{requireAbout:true})]},s0,reading)
    assert.equal(rNoAbout.dialogReplaced,false)
    assert.equal(rNoAbout.presentation.text,'Sure, noted.')
    assert.ok(rNoAbout.smallTalk?.doubt?.generic==='sympathy')

    // 2a2. Two separate greeting conversations get different seeds (never stuck at seed=0)
    const greetReading=makeReading('Hi there')
    const stVar=makeSt({act:0.25,topic:0.2,about:0.2},{act:'greeting',requireAbout:true})
    const g1=await mNothing.run({...runtime,dialog:[stVar]},s0,greetReading)
    const g2=await mNothing.run({...runtime,dialog:[stVar]},s0,greetReading)
    assert.equal(g1.dialogReplaced,true)
    assert.equal(g2.dialogReplaced,true)
    assert.notEqual(g1.smallTalk.say.act,undefined)
    assert.notEqual(g1.session.talk?.seed,g2.session.talk?.seed)

    // 2b. profile-infer is disabled by default even when sure
    const rNoProf=await mNothing.run({...runtime,dialog:[makeSt({act:0.25,topic:0.2,about:0.2},{extra:[{type:'tool.profile-infer',args:{axis:'axis.social',score:'score.4'},margins:{axis:0.4,score:0.4}}]})]},s0,reading)
    assert.equal(rNoProf.calls.some(c=>c.type==='tool.profile-infer'),false)

    // 2c. start() never prepares dialog.claim into world before the selected policy runs
    const tomaReading=makeReading('My name is Toma')
    const stStartNoPrep=smallTalkModule({
      config,
      compose:composeReply,
      predictReading(session,rd){
        const inp=talkInputFromReading(rd,session.index)
        return {
          calls:[
            {type:'tool.frame-set',args:{subject:'party.user',field:'field.name',value:'literal.Toma'},margins:{field:0.4,value:0.4}},
            {type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.work',tone:'tone.neutral',move:'move.comment',kind:'kind.none'}}
          ],
          wires:inp.wires,
          margins:{act:0.25,topic:0.2,about:0.2}
        }
      }
    })
    let worldSeenByPolicy=null
    const mToma={async run(rt,state){
      worldSeenByPolicy=worldView(state.world??emptyWorld()).facts.get(JSON.stringify(['user','name']))?.value??null
      return {session:{...state,index:state.index+2},calls:[{type:'tool.frame-set',args:{}}],receipts:[],observations:[],changed:false,response:'Your name is Toma.',presentation:{text:'Your name is Toma.',sources:[],citations:[],knowledge:false},decisions:1}
    }}
    installCircuits(mToma)
    const rToma=await mToma.run({...runtime,dialog:[stStartNoPrep]},s0,tomaReading)
    assert.equal(worldSeenByPolicy,null,'start() must not inject dialog.claim before policy runs')
    assert.equal(rToma.presentation.text,'Your name is Toma.')

    // 3. Something drawn + sure social act (>= 0.18) -> short reaction appended after drawing reply
    const mDrawn={async run(rt,state){return {session:{...state,index:state.index+2},calls:[{type:'tool.draw-node',args:{}}],receipts:[{position:1,type:'tool.draw-node',status:'changed',rows:['t1']}],observations:[],changed:true,response:'I added “Kiln”.',presentation:{text:'I added “Kiln”.',sources:[],citations:[],knowledge:false},decisions:1}}}
    installCircuits(mDrawn)
    const rDrawn=await mDrawn.run({...runtime,dialog:[makeSt({act:0.25,topic:0.2,about:0.2},{act:'sympathy'})]},s0,reading)
    assert.equal(rDrawn.dialogReplaced,false)
    const [firstLine,secondLine]=rDrawn.presentation.text.split('\n')
    assert.equal(firstLine,'I added “Kiln”.')
    assert.ok(secondLine&&secondLine.split(/\s+/).length<=5&&!secondLine.includes('?'))

    // 3b. Something drawn + filler act (plain) -> suppressed
    const rFiller=await mDrawn.run({...runtime,dialog:[makeSt({act:0.35,topic:0.2,about:0.2},{act:'plain'})]},s0,reading)
    assert.equal(rFiller.presentation.text,'I added “Kiln”.')

    // 3c. Something drawn + social act below besideSure (0.15 < 0.18) -> suppressed
    const rWeakSocial=await mDrawn.run({...runtime,dialog:[makeSt({act:0.15,topic:0.2,about:0.2},{act:'sympathy'})]},s0,reading)
    assert.equal(rWeakSocial.presentation.text,'I added “Kiln”.')

    // 4. Protected replies are NEVER replaced: unchanged note, question, refusal, error
    const protectedCases=[
      {label:'unchanged-obs',result:{session:{...s0,index:2},calls:[{type:'tool.draw-cancel',args:{}}],receipts:[{position:1,type:'tool.draw-cancel',status:'unchanged',rows:['d1']}],observations:[wire('d1','draw.result',ref('by','t1'),atom('status','unchanged'),str('text','I left the drawing unchanged.'))],changed:false,response:'I left the drawing unchanged.',presentation:{text:'I left the drawing unchanged.',sources:[],citations:[],knowledge:false},decisions:1}},
      {label:'untouched',result:{session:{...s0,index:2},calls:[{type:'tool.dialog-reply',args:{}}],receipts:[],observations:[],untouched:['obj1'],changed:false,response:'I left “Kiln” as it was.',presentation:{text:'I left “Kiln” as it was.',sources:[],citations:[],knowledge:false},decisions:1}},
      {label:'question',result:{session:{...s0,index:2,pending:['which','',['obj1','obj2']]},calls:[{type:'tool.draw-ask',args:{}}],receipts:[{position:1,type:'tool.draw-ask',status:'question',rows:['d1']}],observations:[wire('d1','draw.result',ref('by','t1'),atom('status','question'),str('text','Which one, A or B?'))],changed:false,response:'Which one, A or B?',presentation:{text:'Which one, A or B?',sources:[],citations:[],knowledge:false},decisions:1}},
      {label:'refusal',result:{session:{...s0,index:2},calls:[{type:'tool.draw-delete',args:{}}],receipts:[{position:1,type:'tool.draw-delete',status:'failed',issue:'Nothing was removed.',rows:['t1']}],observations:[],changed:false,response:'Nothing was removed.',presentation:{text:'Nothing was removed.',sources:[],citations:[],knowledge:false},decisions:1}},
      {label:'error',result:{session:s0,calls:[],receipts:[],observations:[],changed:false,error:'I could not work out what to do with that.',response:'',presentation:{text:'I could not work out what to do with that.',sources:[],citations:[],knowledge:false},decisions:1}}
    ]
    for(const {label,result} of protectedCases){
      const m={async run(){return result}}
      installCircuits(m)
      const out=await m.run({...runtime,dialog:[makeSt({act:0.25,topic:0.2,about:0.2})]},s0,reading)
      assert.equal(out.dialogReplaced??false,false,`must not replace ${label}`)
      assert.equal(out.presentation.text,result.presentation.text,`text changed for ${label}`)
    }
  }finally{await close()}
})

test('same fact is never recorded twice within a turn or across turns',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const config=await talkMenu(sampleLabels,sampleAxes)
    const st=smallTalkModule({
      config,
      compose:composeReply,
      predictReading(session,reading){
        const inp=talkInputFromReading(reading,session.index)
        return {
          calls:[
            {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Bristol'},margins:{field:0.25,value:0.35}},
            {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Bristol'},margins:{field:0.25,value:0.35}},
            {type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.place',tone:'tone.neutral',move:'move.comment',kind:'kind.none'}}
          ],
          wires:inp.wires,
          margins:{act:0.25,topic:0.20,about:0.25}
        }
      }
    })
    const model={
      async run(rt,state){
        return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],
          receipts:[],observations:[],changed:false,response:'Noted.',
          presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}
      }
    }
    installCircuits(model)
    const s0=start(initial([]))
    const reading=makeReading('I live in Bristol')
    const r1=await model.run({...runtime,dialog:[st]},s0,reading)
    const cityEntries1=r1.session.world.journal.filter(f=>f.subject==='user'&&f.field==='city')
    assert.equal(cityEntries1.length,1)
    assert.equal(r1.calls.filter(c=>c.type==='tool.frame-set').length,1)

    // Repeat the same message on turn 2: must NOT record city=Bristol a second time
    const r2=await model.run({...runtime,dialog:[st]},r1.session,reading)
    const cityEntries2=r2.session.world.journal.filter(f=>f.subject==='user'&&f.field==='city')
    assert.equal(cityEntries2.length,1)
    assert.equal(r2.calls.filter(c=>c.type==='tool.frame-set').length,0)
  }finally{await close()}
})

test('applyThresholds suppresses unsure topic lines (e.g. money on schoolbooks) and unsure about spans',()=>{
  // Money on schoolbooks with low topic margin (0.043 < 0.18) and low about margin (0.095 < 0.15)
  const raw={act:'sympathy',topic:'money',tone:'low',move:'comment',field:null,kind:'thing',about:'three civil procedure textbooks'}
  const checked=applyThresholds(raw,{act:0.25,topic:0.043,about:0.095})
  assert.equal(checked.sure,true)
  assert.equal(checked.say.topic,'other')
  assert.equal(checked.say.kind,'none')
  assert.equal(checked.say.about,null)
  assert.equal(checked.doubt.topic.from,'money')
  assert.equal(checked.doubt.about.about,'three civil procedure textbooks')
  const composed=composeReply({session:{talk:{seed:7}},say:checked.say,drawn:'nothing'})
  assert.equal(composed.parts.line,null,'unsure topic must emit no topic line')
  assert.equal(composed.parts.template,null,'unsure about must fall back to general reply')
  assert.ok(!composed.reply.toLowerCase().includes('money'))

  // Sure topic and sure about are preserved
  const sureCheck=applyThresholds(raw,{act:0.25,topic:0.22,about:0.22})
  assert.equal(sureCheck.sure,true)
  assert.equal(sureCheck.say.topic,'money')
  assert.equal(sureCheck.say.about,'three civil procedure textbooks')
  assert.equal(sureCheck.doubt,null)
})

test('reply allows draw-sketch only when nothing was done, and multiple modules compose without seeing each other',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const s0=start(initial([]))
    const reading=makeReading('My friend Paul brought compost to the greenhouse',[
      {id:'k1',text:'My friend Paul',kind:'nominal',role:'subject',verb:'k2',request:1,first:0,last:2},
      {id:'k2',text:'brought',kind:'verb',form:'declarative',request:1,first:3,last:3},
      {id:'k3',text:'compost',kind:'nominal',role:'complement',verb:'k2',request:1,first:4,last:4},
      {id:'k4',text:'to',kind:'marker',verb:'k2',request:1,first:5,last:5},
      {id:'k5',text:'the greenhouse',kind:'nominal',role:'complement',verb:'k2',marker:'to',request:1,first:6,last:7}
    ])
    const model={
      async run(rt,state){
        return {session:{...state,index:state.index+2},calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack'}}],
          receipts:[],observations:[],changed:false,response:'Noted.',
          presentation:{text:'Noted.',sources:[],citations:[],knowledge:false},decisions:1}
      }
    }
    installCircuits(model)
    const seenByB=[]
    const modA={
      name:'mod-a',
      start(){return {action:'prepare',calls:[{type:'tool.frame-set',args:{subject:'party.user',field:'field.name',value:'literal.Paul'}}]}}
    }
    const modB={
      name:'mod-b',
      start(ctx){seenByB.push(worldView(ctx.world).facts.get(JSON.stringify(['user','name']))?.value);return {action:'pass'}},
      reply(){return {action:'reply',calls:[{type:'tool.draw-sketch',args:{subject:'literal.Paul'}}],reply:'Sounds busy.',replace:true}}
    }
    const out=await model.run({...runtime,dialog:[modA,modB]},s0,reading)
    assert.deepEqual(seenByB,['Paul'])
    assert.equal(out.changed,true)
    assert.ok(out.session.scene.objects.some(o=>o.kind==='node'&&o.label==='Paul'))
    assert.ok(out.calls.some(c=>c.origin==='mod-a'&&c.type==='tool.frame-set'))
    assert.ok(out.calls.some(c=>c.origin==='mod-b'&&c.type==='tool.draw-sketch'))
    assert.ok(out.presentation.text.includes('Sounds busy.'))
  }finally{await close()}
})

test('ackFallbackModule fills bare STOP when smallTalk is unsure, leaves non-empty replies untouched, and exposes unhandledParts',async()=>{
  const s0=start(initial([]))
  const r1=makeReading('Quiet afternoon today')
  const fb=ackFallbackModule(acknowledgement)
  const unsureSt={name:'smallTalk',reply:()=>({action:'pass',doubt:{act:{margin:0.04}}})}

  // Bare STOP (0 calls, empty response) + unsure smallTalk -> ack-fallback supplies reply
  const mBare={async run(rt,state){
    return {session:{...state,index:state.index+2},calls:[],receipts:[],observations:[],changed:false,response:'',
      presentation:{text:'',sources:[],citations:[],knowledge:false},decisions:1}
  }}
  installCircuits(mBare)
  const outBare=await mBare.run({dialog:[unsureSt,fb]},s0,r1)
  assert.equal(outBare.dialogReplaced,true)
  assert.equal(outBare.dialogSpoke,true)
  assert.ok(outBare.presentation.text.length>0)
  const fbEvent=outBare.dialog.find(e=>e.module==='ack-fallback')
  assert.ok(fbEvent)
  assert.equal(fbEvent.origin,'ack-fallback')
  assert.equal(fbEvent.replaced,true)

  // Non-empty reply from smallTalk -> ack-fallback passes
  const sureSt={name:'smallTalk',reply:()=>({action:'reply',reply:'Sounds peaceful.',replace:true})}
  const mSure={async run(rt,state){
    return {session:{...state,index:state.index+2},calls:[],receipts:[],observations:[],changed:false,response:'',
      presentation:{text:'',sources:[],citations:[],knowledge:false},decisions:1}
  }}
  installCircuits(mSure)
  const outSure=await mSure.run({dialog:[sureSt,fb]},s0,r1)
  assert.equal(outSure.presentation.text,'Sounds peaceful.')
  assert.equal(outSure.dialog.some(e=>e.module==='ack-fallback'),false)

  // Two-part message via real assembleCircuits: Part 1 changed (via draw.result observation), Part 2 did nothing -> unhandledParts has Part 2
  const rPart1=makeReading('Add Kiln')
  const rPart2=makeReading('Long afternoon')
  const rTwo=[rPart1[0],rPart2[0]]
  let seenUnhandled=null,step=0
  const spy={name:'spy',reply(ctx){seenUnhandled=ctx.unhandledParts;return {action:'pass'}}}
  const mTwo={async run(rt,state){
    if(step++===0){
      return {
        session:{...state,index:state.index+2},
        calls:[{type:'tool.draw-node',args:{}}],
        receipts:[],
        observations:[wire('d1','draw.result',ref('by','t1'),atom('status','changed'),str('text','I added “Kiln”.'))],
        changed:true,
        response:'I added “Kiln”.',
        presentation:{text:'I added “Kiln”.',sources:[],citations:[],knowledge:false},
        decisions:1
      }
    }
    return {
      session:{...state,index:state.index+2},
      calls:[],
      receipts:[],
      observations:[],
      changed:false,
      response:'',
      presentation:{text:'',sources:[],citations:[],knowledge:false},
      decisions:1
    }
  }}
  installCircuits(mTwo)
  const outTwo=await mTwo.run({dialog:[spy,fb]},s0,rTwo)
  assert.equal(seenUnhandled.length,1)
  assert.equal(seenUnhandled[0].index,2)
  assert.equal(seenUnhandled[0].chunks.length,1)
  assert.equal(outTwo.dialog?.some(e=>e.module==='ack-fallback')??false,false)
})

test('multi-part delegated frame-set calls do not emit duplicate interviewHistory wire IDs',async()=>{
  const {runtime,close}=await openTestRuntime()
  try{
    const s0=start(initial([]))
    const p1=makeReading('I am Max.')
    const p2=makeReading('I live in Lyon.')
    const combined=[...p1,...p2]
    let partSeen=0
    const mod={
      name:'multiFact',
      reply(ctx){
        partSeen++
        const tx=request(runtime,s0,ctx.reading)
        const val=partSeen===1?'Max':'Lyon'
        const fld=partSeen===1?'field.name':'field.city'
        const lit=tx.inputWires.find(w=>w.type==='vm.value'&&get(w,'text')===val)
        return {
          action:'reply',
          replace:true,
          useToolReply:true,
          calls:[{type:'tool.frame-set',args:{subject:'party.user',field:fld,value:lit.id}}],
          reply:''
        }
      }
    }
    const base={
      session:{...s0,index:s0.index+2},
      calls:[],receipts:[],observations:[],changed:false,response:'Noted.',
      circuits:[
        {calls:[],receipts:[],observations:[],changed:false,response:'Noted.'},
        {calls:[],receipts:[],observations:[],changed:false,response:'Noted.'}
      ],
      partReadings:[p1,p2]
    }
    const res=await dialogReply({...runtime,dialog:[mod]},s0,combined,base,{calls:[],receipts:[],observations:[],events:[]},'Noted.')
    assert.ok(!res.error)
    // Next turn encoding must succeed with zero "Duplicate or absent wire ID" error!
    request(runtime,res.session,makeReading('What is my name?'))
  }finally{await close()}
})
