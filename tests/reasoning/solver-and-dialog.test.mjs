import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {
  loadCommonsense,emptyReasonState,applyReasonScope,applyReasonAssert,
  applyReasonKb,solveReasonQuery,renderReasoning
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {
  talkMenu,talkStateWires,smallTalkModule,reasonRels,reasonModalities,
  reasonWeights,reasonScopes,reasonKbDomains,reasonOps,reasonOutputs,
  reasonMenuOps,talkCallWires,talkTarget
} from '../../models/textVSA/smalltalk.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {wire,atom,str,ref} from '../../wireVMTools/common/wires.mjs'
import {vsaFactorPerplexity,evaluatePlausibility} from '../../models/textVSA/plausibility.mjs'
import {dialogReply} from '../../wireVMTools/common/dialog.mjs'

const root=resolve(import.meta.dirname,'../..')
const labels=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
const axes=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
const cs=await loadCommonsense(readFileSync(resolve(root,'models/textVSA/weights/commonsense.json.gz')))

function assertChain(state,items){
  let rs=state
  for(const [i,item] of items.entries()){
    if(item.scope){
      rs=applyReasonScope(rs,item.scope)
    }else{
      rs=applyReasonAssert(rs,item,{cs,turn:i+1}).reason
    }
  }
  return rs
}

test('commonsense graph loads with sourced triples and expected size',()=>{
  assert.ok(cs.size>=35000&&cs.size<=65000,`expected 35k-65k triples, got ${cs.size}`)
  assert.ok(cs.sources.includes('commonsense-core'))
  assert.ok(cs.sources.includes('pubchem-elements'))
  assert.ok(cs.sources.includes('wordnet-3.1'))
  assert.ok(cs.sources.includes('conceptnet-5.7'))
  assert.ok(cs.sources.includes('sop-commons'))
  assert.ok(cs.areDisjoint('animal','plant'))
  assert.ok(cs.prerequisitesOf('fly').some(r=>r.object==='wings'))
})

test('talkMenu matches exact 5-op reasoning contract with limit=12 and optional slots',async()=>{
  const cfg=await talkMenu(labels,axes)
  assert.equal(cfg.limit,12)
  for(const op of reasonMenuOps)assert.ok(cfg.ops.includes(op),'missing '+op)
  assert.equal(reasonRels.length,23)
  assert.equal(reasonModalities.length,9)
  assert.equal(reasonWeights.length,8)
  assert.equal(reasonScopes.length,6)
  assert.equal(reasonKbDomains.length,5)
  assert.equal(reasonOps.length,7)
  assert.equal(reasonOutputs.length,4)
  assert.deepEqual(cfg.slots[cfg.ops.indexOf('tool.reason-assert')],['rel','polarity','weight','subject','object','prop'])
  assert.deepEqual(cfg.slots[cfg.ops.indexOf('tool.reason-scope')],['mode','agent','anchor'])
  assert.deepEqual(cfg.slots[cfg.ops.indexOf('tool.reason-kb')],['domain','subject','rel'])
  assert.deepEqual(cfg.slots[cfg.ops.indexOf('tool.reason-query')],['op','rel','subject','object','prop'])
  assert.deepEqual(cfg.slots[cfg.ops.indexOf('tool.reason-render')],['format','verdict','focus'])
  assert.deepEqual(cfg.optional['tool.reason-assert'],['prop'])
  assert.deepEqual(cfg.optional['tool.reason-scope'],['agent','anchor'])
  assert.deepEqual(cfg.optional['tool.reason-query'],['object','prop'])
  assert.deepEqual(cfg.optional['tool.reason-render'],['focus'])
  const sw=talkStateWires({world:{...emptyWorld(),reason:emptyReasonState()},index:0,talk:{}},'nothing',labels)
  const ctx=sw.find(w=>w.type==='talk.state')
  assert.ok(ctx.slots.some(s=>s[0]==='mentionsBoardNode'&&s[2]==='no'))
  assert.ok(ctx.slots.some(s=>s[0]==='premiseCount'&&s[2]==='0'))
  // Ensure tool.reason-query emits verdict.<k> wire
  const qWires=talkCallWires(2,{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.capable_of',subject:'literal.pig',object:'literal.fly'}})
  assert.ok(qWires.some(w=>w.id==='verdict.2'&&w.type==='reason.verdict'))
})

test('1. cold zero-premise: "Can Pigs fly ?" -> No (pig -> mammal -> cannot fly, requires wings)',()=>{
  const res=solveReasonQuery(emptyReasonState(),{
    op:'rop.check',rel:'rel.capable_of',subject:'Pigs',object:'fly'
  },{cs})
  assert.equal(res.verdict,'no')
  assert.ok(res.steps.some(s=>s.includes('pig')&&s.includes('mammal')),JSON.stringify(res))
  assert.ok(res.prerequisites.some(p=>p.includes('wings')),JSON.stringify(res))
  const out=renderReasoning(res,'rout.explain')
  assert.match(out.text,/^No — pig is a mammal, but mammal cannot fly\.$/i)
})

test('1b. counterfactual session override: "Suppose pigs have wings and anything with wings can fly"',()=>{
  const rs=assertChain(emptyReasonState(),[
    {rel:'rel.has_part',polarity:'mod.pos',weight:'wt.all',subject:'pigs',object:'wings'},
    {rel:'rel.implies',polarity:'mod.can',weight:'wt.all',subject:'wings',object:'fly'}
  ])
  const res=solveReasonQuery(rs,{op:'rop.check',rel:'rel.capable_of',subject:'pig',object:'fly'},{cs})
  assert.equal(res.verdict,'yes')
  assert.equal(res.counterfactual,true)
  const out=renderReasoning(res,'rout.explain')
  assert.match(out.text,/^Yes, in your scenario — /i)
})

test('2. Socrates syllogism with plural lemmatization: "Socrate is a man. All Mans are mortals. Is Socrate a mortal?"',()=>{
  const rs=assertChain(emptyReasonState(),[
    {rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Socrate',object:'man'},
    {rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'Mans',object:'mortals'}
  ])
  const res=solveReasonQuery(rs,{op:'rop.check',rel:'rel.has_prop',subject:'Socrate',object:'mortal'},{cs})
  assert.equal(res.verdict,'yes')
  assert.ok(res.steps.some(s=>s.includes('socrate')&&s.includes('man')))
  assert.ok(res.steps.some(s=>s.includes('man')&&s.includes('mortal')))
})

test('3. PubChem exception overrides metal default: "Is mercury solid?" -> No',()=>{
  const res=solveReasonQuery(emptyReasonState(),{
    op:'rop.check',rel:'rel.has_prop',subject:'mercury',object:'solid'
  },{cs})
  assert.equal(res.verdict,'no')
  const out=renderReasoning(res,'rout.explain')
  assert.match(out.text,/^No — mercury is liquid, unlike most metals\.$/i)
  assert.ok(!out.text.includes('\n'))
  // Bat overrides mammal default cannot fly; penguin overrides bird default can fly
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:'bat',object:'fly'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:'penguin',object:'fly'},{cs}).verdict,'no')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:'whale',object:'breathe_underwater'},{cs}).verdict,'no')
})

test('4. disjointness propagation: "Can a terrier photosynthesize?" -> No',()=>{
  const res=solveReasonQuery(emptyReasonState(),{
    op:'rop.check',rel:'rel.capable_of',subject:'terrier',object:'photosynthesize'
  },{cs})
  assert.equal(res.verdict,'no')
  assert.ok(res.steps.some(s=>s.includes('terrier')&&s.includes('dog')),JSON.stringify(res))
  assert.ok(res.steps.some(s=>s.includes('animal')),JSON.stringify(res))
})

test('5. intelligent abductive Unknown: "Can Zorgons fly?" cites wings prerequisite',()=>{
  const res=solveReasonQuery(emptyReasonState(),{
    op:'rop.check',rel:'rel.capable_of',subject:'Zorgons',object:'fly'
  },{cs})
  assert.equal(res.verdict,'unknown')
  assert.equal(res.knownEntity,false)
  assert.ok(res.prerequisites.some(p=>p.includes('wings')))
  const out=renderReasoning(res,'rout.explain')
  assert.equal(out.text,'I don’t know.')
})

test('6. Sally-Anne epistemic false belief test',()=>{
  const rs=assertChain(emptyReasonState(),[
    {scope:{mode:'scope.world',anchor:'1'}},
    {rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'marble',object:'basket'},
    {scope:{mode:'scope.world',anchor:'2'}},
    {rel:'rel.sees',polarity:'mod.neg',weight:'wt.all',subject:'Sally',object:'marble'},
    {scope:{mode:'scope.world',anchor:'3'}},
    {rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'marble',object:'box'}
  ])
  const res=solveReasonQuery(rs,{op:'rop.belief',rel:'rel.at_loc',subject:'Sally',object:'marble'},{cs})
  assert.equal(res.believedLocation,'basket')
  assert.equal(res.worldLocation,'box')
  assert.equal(res.falseBelief,true)
  const out=renderReasoning(res,'rout.explain')
  assert.match(out.text,/Sally believes marble is at basket/i)
  assert.match(out.text,/actually in box/i)
})

test('7. deontic conflict detection (contractor vs admin)',()=>{
  const rs=assertChain(emptyReasonState(),[
    {rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'alice',object:'contractor'},
    {rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'alice',object:'admin'},
    {rel:'rel.capable_of',polarity:'mod.must_not',weight:'wt.all',subject:'contractor',object:'delete_logs'},
    {rel:'rel.capable_of',polarity:'mod.may',weight:'wt.all',subject:'admin',object:'delete_logs'}
  ])
  const res=solveReasonQuery(rs,{op:'rop.deontic',rel:'rel.capable_of',subject:'alice',object:'delete_logs'},{cs})
  assert.equal(res.verdict,'conflict')
  const out=renderReasoning(res,'rout.explain')
  assert.match(out.text,/Those rules conflict/i)
})

test('8. temporal cycle contradiction + bAbI fluent persistence',()=>{
  const cyclic=assertChain(emptyReasonState(),[
    {rel:'rel.before',polarity:'mod.pos',weight:'wt.all',subject:'alpha',object:'beta'},
    {rel:'rel.before',polarity:'mod.pos',weight:'wt.all',subject:'beta',object:'gamma'},
    {rel:'rel.before',polarity:'mod.pos',weight:'wt.all',subject:'gamma',object:'alpha'}
  ])
  const cycRes=solveReasonQuery(cyclic,{op:'rop.temporal',rel:'rel.before',subject:'alpha',object:'gamma'},{cs})
  assert.equal(cycRes.verdict,'contradiction')
  assert.ok(Array.isArray(cycRes.cycle)&&cycRes.cycle.length>=3)

  const babi=assertChain(emptyReasonState(),[
    {scope:{mode:'scope.temporal',anchor:'1'}},
    {rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'Mary',object:'hallway'},
    {scope:{mode:'scope.temporal',anchor:'2'}},
    {rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'Mary',object:'kitchen'}
  ])
  const fluRes=solveReasonQuery(babi,{op:'rop.temporal',rel:'rel.at_loc',subject:'Mary',object:'kitchen'},{cs})
  assert.equal(fluRes.verdict,'yes')
  assert.equal(fluRes.location,'kitchen')
  const fluOld=solveReasonQuery(babi,{op:'rop.temporal',rel:'rel.at_loc',subject:'Mary',object:'hallway'},{cs})
  assert.equal(fluOld.verdict,'no')
})

test('9. probabilistic chain product, Fréchet bounds & Bayes base-rate trap',()=>{
  const chain=assertChain(emptyReasonState(),[
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.most',subject:'rain',object:'wet_road'},
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.likely',subject:'wet_road',object:'slip'}
  ])
  const pRes=solveReasonQuery(chain,{op:'rop.prob',rel:'rel.causes',subject:'rain',object:'slip'},{cs})
  // 0.85 * 0.70 = 0.595
  assert.equal(pRes.probability,0.595)
  assert.equal(pRes.verdict,'yes')

  // Convergent two paths -> Noisy-OR + Fréchet bounds
  const conv=assertChain(emptyReasonState(),[
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.most',subject:'heat',object:'fire'},
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.even',subject:'heat',object:'spark'},
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.likely',subject:'spark',object:'fire'}
  ])
  const cRes=solveReasonQuery(conv,{op:'rop.prob',rel:'rel.causes',subject:'heat',object:'fire'},{cs})
  assert.equal(cRes.pathCount,2)
  assert.ok(cRes.frechetBounds)
  assert.ok(cRes.probability>0.85)

  // Bayes base-rate trap: P(disease | positive) without prior P(disease)
  const bayes=assertChain(emptyReasonState(),[
    {rel:'rel.causes',polarity:'mod.pos',weight:'wt.most',subject:'disease',object:'positive_test'}
  ])
  const bRes=solveReasonQuery(bayes,{op:'rop.prob',rel:'rel.causes',subject:'positive_test',object:'disease'},{cs})
  assert.equal(bRes.verdict,'unknown')
  assert.equal(bRes.missingBaseRate,true)
  assert.match(renderReasoning(bRes,'rout.explain').text,/I don’t know — there is no base rate/i)
})

test('10. mixed reasoning + drawing turn: parts 1-3 closed by smallTalk, part 4 handed to drawing engine',async()=>{
  const cfg=await talkMenu(labels,axes)
  const mkReading=(words)=>{
    const rows=words.map((w,i)=>wire('n'+i,'syntax.nominal',str('head',w)))
    rows.sourceOrder=words.map((w,i)=>({value:w,wires:['n'+i],boundary:i===0}))
    return rows
  }
  const parts=[
    mkReading(['Socrate','is','a','man']),
    mkReading(['All','Mans','are','mortals']),
    mkReading(['Is','Socrate','a','mortal']),
    mkReading(['Add','a','blue','box','for','Socrate'])
  ]
  const complete=[...parts]
  complete.sourceOrder=parts.flatMap(p=>p.sourceOrder)

  const planByIndex=[
    [{type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'lit.s',object:'lit.m'}}],
    [{type:'tool.reason-assert',args:{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'lit.ms',object:'lit.mt'}}],
    [
      {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.has_prop',subject:'lit.s',object:'lit.mt'}},
      {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.1'}}
    ],
    [] // drawing part: pass to drawing engine!
  ]
  const wiresByIndex=[
    [wire('lit.s','vm.value',str('text','Socrate')),wire('lit.m','vm.value',str('text','man'))],
    [wire('lit.ms','vm.value',str('text','Mans')),wire('lit.mt','vm.value',str('text','mortals'))],
    [wire('lit.s','vm.value',str('text','Socrate')),wire('lit.mt','vm.value',str('text','mortal'))],
    []
  ]
  let callIdx=0
  const mod=smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading:()=>{
      const i=callIdx++
      return {calls:planByIndex[i]??[],wires:wiresByIndex[i]??[],margins:{act:1,topic:1,about:1}}
    }
  })

  const drawCalls=[]
  const fakePolicy={
    async run(runtime,state,reading){
      const txt=(reading[0]?.sourceOrder??[]).map(x=>x.value).join(' ')
      if(txt.startsWith('Add a blue box')){
        drawCalls.push(txt)
        return {
          session:{...state,index:state.index+2},
          decisions:1,
          calls:[{type:'tool.draw-node',args:{label:'Socrate'}}],
          receipts:[],
          observations:[],
          changed:true,
          response:'Added a blue box for Socrate.',
          presentation:{text:'Added a blue box for Socrate.',sources:['drawing'],citations:[],knowledge:false}
        }
      }
      // Delegated non-drawing part: textVSA returns empty acknowledgement (nothing && !protectedReply).
      return {
        session:{...state,index:state.index+2},
        decisions:1,
        calls:[],
        receipts:[],
        observations:[],
        changed:false,
        response:'Noted.',
        presentation:{text:'Noted.',sources:['textVSA'],citations:[],knowledge:false}
      }
    }
  }
  installCircuits(fakePolicy,()=>({parts:parts.map(p=>[p]),original:parts.map(()=>({joins:[]}))}))
  const runtime={host:{smallTalk:true},smallTalk:mod}
  const initial={world:emptyWorld(),scene:{objects:[]},index:0,back:[],forward:[],mentions:[],talk:{}}
  const res=await fakePolicy.run(runtime,initial,complete,'Socrate is a man. All Mans are mortals. Is Socrate a mortal? Add a blue box for Socrate.')

  assert.equal(drawCalls.length,1)
  assert.equal(drawCalls[0],'Add a blue box for Socrate')
  assert.equal(res.circuits.length,4)
  // Opus 2F.3: premise-only parts prepare state without suppressing smallTalk; query part closes with verdict.
  assert.ok(res.dialog.some(e=>e.part===1&&e.action==='prepare'&&e.origin==='smallTalk'))
  assert.ok(res.dialog.some(e=>e.part===2&&e.action==='prepare'&&e.origin==='smallTalk'))
  assert.equal(res.circuits[2].origin,'smallTalk')
  assert.match(res.circuits[2].response,/^Yes — socrate is a man, and man is mortal\.$/i)
  assert.equal(res.changed,true)
  assert.equal(res.circuits[3].response,'Added a blue box for Socrate.')
  assert.equal(res.session.world.reason.premises.length,2)
})

test('11. board-collision guard: mentionsBoardNode="yes" -> pass',async()=>{
  const cfg=await talkMenu(labels,axes)
  let predicted=false
  const mod=smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading:()=>{predicted=true;return {calls:[{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'lit.a',object:'lit.b'}}],wires:[],margins:{act:1,topic:1,about:1}}}
  })
  const rows=[wire('n0','syntax.nominal',str('head','AuthService'))]
  rows.sourceOrder=[{value:'AuthService',wires:['n0'],boundary:true}]
  const decision=await mod.start({
    reading:[rows],
    chunks:[],
    world:emptyWorld(),
    scene:{objects:[{id:'o1',label:'AuthService'}]},
    talk:{},
    index:0
  })
  assert.equal(decision.action,'pass')
  assert.equal(predicted,false)
})

test('12. premiseKeys dedup guard + proof_graph guard',()=>{
  let rs=emptyReasonState()
  const a1=applyReasonAssert(rs,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Socrate',object:'man'},{cs})
  const a2=applyReasonAssert(a1.reason,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'socrate',object:'man'},{cs})
  assert.equal(a1.added,true)
  assert.equal(a2.added,false)
  assert.equal(a2.duplicate,true)
  assert.equal(a2.reason.premises.length,1)

  const res=solveReasonQuery(a2.reason,{op:'rop.check',rel:'rel.is_a',subject:'Socrate',object:'man'},{cs})
  const blocked=renderReasoning(res,'rout.proof_graph',{mentionsBoardNode:'yes',sceneEmpty:false})
  assert.equal(blocked.drawCalls.length,0)
  const blockedNonEmpty=renderReasoning(res,'rout.proof_graph',{mentionsBoardNode:'no',sceneEmpty:false})
  assert.equal(blockedNonEmpty.drawCalls.length,0)
  const allowed=renderReasoning(res,'rout.proof_graph',{mentionsBoardNode:'no',sceneEmpty:true})
  assert.ok(allowed.drawCalls.some(c=>c.type==='tool.draw-node'))
  assert.ok(allowed.drawCalls.some(c=>c.type==='tool.draw-arrow'))
})

test('13. unified smallTalk: party.assistant frame-set, frame-lookup, 2-call frame-confirm short-circuit, and knowledgeFocus anaphora',async()=>{
  const {openModel}=await import('../../models/common/release.mjs')
  const {withAcknowledgement}=await import('../../wireVMTools/misc/acknowledgement.mjs')
  const {execution,encoder}=await import('../../tools/simulation/execution.mjs')
  const {policy}=await import('../../tools/simulation/arms.mjs')
  const {policyConfig}=await import('../../models/profiling/interview/policy-config.mjs')
  const {initial,start}=await import('../../wireVMTools/diagram/scene.mjs')
  const {unpack}=await import('../../models/common/archive.mjs')
  const {dialogStart,dialogReply}=await import('../../wireVMTools/common/dialog.mjs')
  const {talkStateWires}=await import('../../models/textVSA/smalltalk.mjs')

  const cfg=await talkMenu(labels,axes)
  assert.ok(cfg.public.some(w=>w.id==='party.assistant'&&w.type==='dialog.subject'))
  const kfState=talkStateWires({world:emptyWorld(),index:2,talk:{},knowledgeFocus:{term:'paris',source:'knowledge.places'}},'nothing',labels).find(w=>w.type==='talk.state')
  assert.ok(kfState.slots.some(s=>s[0]==='hasKnowledgeFocus'&&s[2]==='yes'))
  const noKfState=talkStateWires({world:emptyWorld(),index:0,talk:{}},'nothing',labels).find(w=>w.type==='talk.state')
  assert.ok(noKfState.slots.some(s=>s[0]==='hasKnowledgeFocus'&&s[2]==='no'))

  const archive=await unpack(Uint8Array.from(readFileSync(resolve(root,'models/textVSA/weights/starts162.zip'))).buffer)
  const shown=archive.get('manifest.json').simulation.shown
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  try{
    const run=execution(20,shown)
    Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,composeKnowledge:true,syntacticChunker:true,smallTalk:true},run.host,{extensions:true,setTargets:run.setTargets})
    const active=await policy(runtime,'frozen',[...policyConfig.bank])
    encoder(run,active.lib.config)

    const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
    const {messageReading}=await import('../../models/common/chunker-reading.mjs')
    const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
    const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})
    const mkReading=msg=>{
      const r=messageReading(msg,chunker.read(msg))
      for(const row of r)row.fromChunker=true
      return r
    }
    const litWire=(id,text)=>wire(id,'vm.value',str('text',text),ref('source','user'))
    let stepCalls=[],stepWires=[]
    const mod=smallTalkModule({config:cfg,commonsense:cs,predictReading:()=>({calls:stepCalls,wires:stepWires,margins:{act:1,topic:1,about:1}})})
    const rt={...active,dialog:[mod]}
    let s=start(initial([]))

    // Confirm dialogStart passes everything to textVSA first (Owner 14:59 architecture)
    let rStart=await dialogStart(rt,s,mkReading('What is your name?'))
    assert.equal(rStart.closed,false)

    // Helper representing a delegated part after textVSA ran and returned nothing/ack (advancing index like textVSA does)
    const delegate=async (state,msg)=>{
      const rd=mkReading(msg)
      const base={session:{...state,index:state.index+2},calls:[],receipts:[],observations:[],changed:false,response:'Noted.'}
      return await dialogReply(rt,state,rd,base,{calls:[],receipts:[],observations:[],events:[]},'Noted.')
    }

    // Unnamed assistant
    stepCalls=[{type:'tool.frame-lookup',args:{subject:'party.assistant',field:'field.name'}}];stepWires=[]
    let r=await delegate(s,'What is your name?')
    assert.equal(r.response,'I don’t have a name yet — you can give me one.')
    s=r.session

    // Set assistant name to MaxBot
    stepWires=[litWire('literal.MaxBot','MaxBot')]
    stepCalls=[{type:'tool.frame-set',args:{subject:'party.assistant',field:'field.name',value:'literal.MaxBot'}}]
    r=await delegate(s,'From now I will call you MaxBot.')
    assert.equal(r.response,'My name is MaxBot.')
    s=r.session

    // Set user name to Max (via ordinary VM tool as textVSA does)
    const {request}=await import('../../wireVMTools/common/inference.mjs')
    const rMax=mkReading('I am Max.')
    const txMax=request(active,s,rMax)
    await txMax.step({type:'tool.frame-set',args:{subject:'party.user',field:'field.name',act:'act.write',value:txMax.inputWires.find(w=>w.type==='vm.value'&&w.slots.find(sl=>sl[0]==='text')?.[2]==='Max').id}})
    s=txMax.finish().session

    // Recall assistant name
    stepCalls=[{type:'tool.frame-lookup',args:{subject:'party.assistant',field:'field.name'}}];stepWires=[]
    r=await delegate(s,'What is your name?')
    assert.equal(r.response,'MaxBot.')
    s=r.session

    // 2-call frame-confirm short-circuit -> "No."
    stepWires=[litWire('literal.Max','Max')]
    stepCalls=[
      {type:'tool.frame-confirm',args:{subject:'party.user',field:'field.name',value:'literal.Max'}},
      {type:'tool.frame-confirm',args:{subject:'party.assistant',field:'field.name',value:'literal.Max'}}
    ]
    r=await delegate(s,'We are both named Max?')
    assert.equal(r.response,'No.')
    s=r.session

    // Real tool.knowledge-find + tool.knowledge-get (NO tryKnowledgeLookup bypass!)
    // (a) Forward: "What is the capital of France?" (kb.capital, direction.out)
    const rFr=mkReading('What is the capital of France?')
    const txFr=request(active,s,rFr)
    const frLit=txFr.inputWires.find(w=>w.type==='vm.value'&&w.slots.find(sl=>sl[0]==='text')?.[2]==='France')
    stepWires=[frLit]
    stepCalls=[
      {type:'tool.knowledge-find',args:{query:frLit.id,source:'knowledge.places'}},
      {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.out'}}
    ]
    r=await delegate(s,'What is the capital of France?')
    assert.match(r.response,/Paris/i)
    assert.equal(r.calls.some(c=>c.type==='tool.knowledge-find'),true)
    assert.equal(r.calls.some(c=>c.type==='tool.knowledge-get'),true)
    s=r.session

    // (b) Reverse + board-collision resilience (Astra Point 6: node named "Paris" on board must NOT block geography question!)
    const sParis={...s,scene:{...s.scene,objects:[{id:'obj1',label:'Paris'}]}}
    const rPa=mkReading('Paris is the capital of which country?')
    const txPa=request(active,sParis,rPa)
    const paLit=txPa.inputWires.find(w=>w.type==='vm.value'&&w.slots.find(sl=>sl[0]==='text')?.[2]==='Paris')
    stepWires=[paLit]
    stepCalls=[
      {type:'tool.knowledge-find',args:{query:paLit.id,source:'knowledge.places'}},
      {type:'tool.knowledge-get',args:{batch:'batch.t1',field:'kb.capital',direction:'direction.in'}}
    ]
    r=await delegate(sParis,'Paris is the capital of which country?')
    assert.match(r.response,/France/i)

    // (c) Astra Point 1: askedTurn off-by-2 (askedTurn=2, textVSA delegates so session.index=4, turnIndex=2)
    const askedWires=talkStateWires({world:emptyWorld(),index:4,turnIndex:2,talk:{lastMove:'ask',lastField:'city',askedQuestion:true,askedTurn:2}},'nothing',labels)
    assert.ok(askedWires.find(w=>w.type==='talk.state').slots.some(sl=>sl[0]==='askedField'&&sl[2]==='field.city'))
    const askedWiresNoTi=talkStateWires({world:emptyWorld(),index:4,talk:{lastMove:'ask',lastField:'city',askedQuestion:true,askedTurn:2}},'nothing',labels)
    assert.ok(askedWiresNoTi.find(w=>w.type==='talk.state').slots.some(sl=>sl[0]==='askedField'&&sl[2]==='field.city'))

    // (d) Opus Point 4: wrapReasoningModule passes to smallTalk when opMargin < sure
    const {wrapReasoningModule}=await import('../../models/textVSA/smalltalk.mjs')
    const unsureMod=wrapReasoningModule({async reply(){return {action:'reply',calls:[{type:'tool.reason-assert',args:{}}],margins:{op:0.05}}}},{sure:0.12})
    assert.equal((await unsureMod.reply({})).action,'pass')
    const sureMod=wrapReasoningModule({async reply(){return {action:'reply',calls:[{type:'tool.reason-assert',args:{}}],margins:{op:0.20}}}},{sure:0.12})
    assert.equal((await sureMod.reply({})).action,'reply')
    assert.equal((await sureMod.reply({})).calls[0].origin,'reasoning')

    // (e) Astra Point 2: two consecutive distinct frame-set facts in one turn are BOTH saved without duplicate history IDs
    const rAna=mkReading('I am Ana. I live in Porto.')
    const anaLit=litWire('literal.Ana','Ana')
    const portoLit=litWire('literal.Porto','Porto')
    stepWires=[anaLit,portoLit]
    stepCalls=[
      {type:'tool.frame-set',args:{subject:'party.user',field:'field.name',value:'literal.Ana'}},
      {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Porto'}},
      {type:'tool.dialog-say',args:{act:'act.greeting',topic:'topic.other',tone:'tone.neutral',move:'move.none',kind:'kind.none'}}
    ]
    const rTwo=await dialogReply(rt,sParis,rAna,{session:{...sParis,index:sParis.index+2},calls:[],receipts:[],observations:[],changed:false,response:'Noted.'},{calls:[],receipts:[],observations:[],events:[]},'Noted.')
    const {view:wView}=await import('../../wireVMTools/profiling/facts.mjs')
    const fMap=wView(rTwo.session.world).facts
    assert.equal(fMap.get(JSON.stringify(['user','name']))?.value,'Ana')
    assert.equal(fMap.get(JSON.stringify(['user','city']))?.value,'Porto')
    // Next request must encode cleanly with zero duplicate past.* wire IDs
    request(active,rTwo.session,mkReading('Where do I live?'))
  }finally{
    await runtime.lib.close()
  }
})

test('14. Opus Type F computeReasonCalc, Type B/E register wires, and Type D premise+question grouping',async()=>{
  const {computeReasonCalc}=await import('../../wireVMTools/misc/reasoning/index.mjs')
  const {talkStateWires}=await import('../../models/textVSA/smalltalk.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')

  // Typed calculation & comparison tool (Opus Type F)
  assert.equal(computeReasonCalc('add','17','25').text,'42')
  assert.equal(computeReasonCalc('sub','100','37').text,'63')
  assert.equal(computeReasonCalc('mul','6','7').text,'42')
  assert.equal(computeReasonCalc('div','15','4').text,'3.75')
  assert.equal(computeReasonCalc('div','10','0').ok,false)
  assert.equal(computeReasonCalc('compare','12','20').relation,'less')
  assert.equal(computeReasonCalc('compare','20','12').relation,'greater')
  assert.equal(computeReasonCalc('compare','5','5').relation,'equal')
  assert.equal(computeReasonCalc('time_diff','9:30 am','2:15 pm').text,'4 hours 45 minutes')
  assert.equal(computeReasonCalc('time_diff','14:00','15:30').value,90)

  // Callable conversational register wires (Opus Type B & E)
  const ws={
    world:{...emptyWorld(),reason:{...emptyReasonState(),lastSubject:'Hypatia'}},
    index:4,
    talk:{},
    knowledgeFocus:{term:'Spain',source:'knowledge.places',field:'kb.capital',direction:'direction.out'}
  }
  const sw=talkStateWires(ws,'nothing',labels)
  const ctx=sw.find(w=>w.type==='talk.state')
  assert.ok(ctx.slots.some(s=>s[0]==='lastKbField'&&s[2]==='kb.capital'))
  assert.ok(ctx.slots.some(s=>s[0]==='lastKbSource'&&s[2]==='knowledge.places'))
  const kfReg=sw.find(w=>w.id==='register.kf.term')
  const rsReg=sw.find(w=>w.id==='register.reason.subject')
  assert.ok(kfReg&&kfReg.slots.some(s=>s[0]==='text'&&s[2]==='Spain'))
  assert.ok(rsReg&&rsReg.slots.some(s=>s[0]==='text'&&s[2]==='Hypatia'))

  // Premise + question sharing nominal terms stays together; imperative command + question splits (Opus Type D)
  const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})
  const syl='All men are mortal. Socrate is a man. Is Socrate a mortal?'
  assert.equal(messageReading(syl,chunker.read(syl)).length,1)
  const imp='Add a blue box called Leo. Is Leo connected to Fog?'
  assert.equal(messageReading(imp,chunker.read(imp)).length,2)
})

test('15. 3-tier grounding bridge (world.journal > VM knowledge > commonsense) and ungrounded unknown',async()=>{
  const {journalToFacts,knowledgeWiresToFacts,solveReasonQuery}=await import('../../wireVMTools/misc/reasoning/index.mjs')
  const {wire,str,ref,atom}=await import('../../wireVMTools/common/wires.mjs')
  // Tier 3: active positive visitor journal fact (correction overrides earlier city)
  const world={
    ...emptyWorld(),
    journal:[
      {subject:'user',category:'person',field:'city',value:'Lyon',turn:0,speaker:'user',positive:true},
      {subject:'user',category:'person',field:'city',value:'Paris',turn:2,speaker:'user',positive:true}
    ]
  }
  const jFacts=journalToFacts(world,cs)
  assert.ok(jFacts.some(f=>f.subject==='user'&&f.rel==='at_loc'&&f.object==='paris'&&f.tier===3))
  assert.ok(!jFacts.some(f=>f.object==='lyon'),'latest correction overrides earlier city')
  // Tier 2: VM knowledge fact (Paris -> France)
  const kbWires=[wire('fact.t1.1','knowledge.fact',ref('batch','batch.t1'),str('source','natural-earth 5.1.2'),str('subject','Paris'),str('relation','at_loc'),str('value','France'),atom('partial','false'))]
  const kFacts=knowledgeWiresToFacts(kbWires,cs)
  assert.ok(kFacts.some(f=>f.subject==='paris'&&f.rel==='at_loc'&&f.object==='france'))
  // Cross-tier multi-hop: user at_loc Paris (journal T3) + Paris at_loc France (knowledge T2) => yes!
  const hit=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'user',object:'France'},{cs,knowledgeFacts:[...jFacts,...kFacts]})
  assert.equal(hit.verdict,'yes')
  // Ungrounded across all 3 tiers => unknown
  const miss=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'Zorgon',object:'Mars'},{cs,knowledgeFacts:[...jFacts,...kFacts]})
  assert.equal(miss.verdict,'unknown')
})

test('16. smalltalk-v8: time_add, existential non-transitivity, disjunctive syllogism, frame-set preservation, resolveTalkMenu',async()=>{
  const {computeReasonCalc,applyReasonAssert,solveReasonQuery,renderReasoning}=await import('../../wireVMTools/misc/reasoning/index.mjs')
  const {resolveTalkMenu,legacyV7TalkMenu,legacyV6TalkMenu,legacyTalkMenu,smallTalkModule}=await import('../../models/textVSA/smalltalk.mjs')
  const {wire,str}=await import('../../wireVMTools/common/wires.mjs')

  // time_add & single-number extraction
  assert.equal(computeReasonCalc('time_add','12:45','45 minutes').text,'13:30')
  assert.equal(computeReasonCalc('time_add','9:30 am','90 min').text,'11:00 am')
  assert.equal(computeReasonCalc('time_add','09:00','1 hour 30 minutes').text,'10:30')
  assert.equal(computeReasonCalc('add','12 apples','5 apples').text,'17')
  assert.equal(computeReasonCalc('sub','100 liters','28 liters').text,'72')

  // Existential non-transitivity: All A are B + Some B are C => unknown (NOT yes!)
  let rs=emptyReasonState()
  rs=applyReasonAssert(rs,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'glorb',object:'blint'},{cs}).reason
  rs=applyReasonAssert(rs,{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.some',subject:'blint',object:'shiny'},{cs}).reason
  const u1=solveReasonQuery(rs,{op:'rop.check',rel:'rel.has_prop',subject:'glorb',object:'shiny'},{cs})
  assert.equal(u1.verdict,'unknown')
  assert.equal(u1.partial,true)
  assert.match(renderReasoning(u1,'rout.explain').text,/^Not necessarily/i)

  // All A are B + Some B are C (is_a chain) => blocked (unknown)
  let rs2=emptyReasonState()
  rs2=applyReasonAssert(rs2,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'frob',object:'plim'},{cs}).reason
  rs2=applyReasonAssert(rs2,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.some',subject:'plim',object:'tall'},{cs}).reason
  const u2=solveReasonQuery(rs2,{op:'rop.check',rel:'rel.is_a',subject:'frob',object:'tall'},{cs})
  assert.equal(u2.verdict,'unknown')

  // Disjunctive syllogism: either Brno or Coimbra + not Brno => Coimbra; alone => unknown (partial)
  let rs3=emptyReasonState()
  rs3=applyReasonAssert(rs3,{rel:'rel.either_or',polarity:'mod.pos',weight:'wt.all',subject:'Brno',object:'Coimbra'},{cs}).reason
  const djUnknown=solveReasonQuery(rs3,{op:'rop.check',rel:'rel.at_loc',subject:'Sonia',object:'Brno'},{cs})
  assert.equal(djUnknown.verdict,'unknown')
  assert.equal(djUnknown.partial,true)
  rs3=applyReasonAssert(rs3,{rel:'rel.at_loc',polarity:'mod.neg',weight:'wt.all',subject:'Sonia',object:'Brno'},{cs}).reason
  const djYes=solveReasonQuery(rs3,{op:'rop.check',rel:'rel.at_loc',subject:'Sonia',object:'Coimbra'},{cs})
  assert.equal(djYes.verdict,'yes')

  // smallTalkModule preserves high-confidence frame-set even when dialog-say fails `sure`
  const cfg=await talkMenu(labels,axes)
  const mod=smallTalkModule({
    config:cfg,
    predictReading:()=>({
      calls:[
        {type:'tool.frame-set',args:{subject:'party.user',field:'field.city',value:'literal.Lyon'},margins:{field:0.5,value:0.5}},
        {type:'tool.dialog-say',args:{act:'act.plain',topic:'topic.other',tone:'tone.neutral',move:'move.none',kind:'kind.none'}}
      ],
      wires:[wire('literal.Lyon','vm.value',str('text','Lyon'))],
      margins:{act:0.01,topic:0.01,about:0.01}
    })
  })
  const kept=await mod.reply({
    reading:[Object.assign([],{sourceOrder:[{value:'I'},{value:'live'},{value:'in'},{value:'Lyon'}],chunks:[]})],
    chunks:[[]],world:emptyWorld(),talk:{},index:0,nothing:true,changed:false,protectedReply:false
  })
  assert.equal(kept.action,'reply')
  assert.equal(kept.useToolReply,true)
  assert.equal(kept.calls[0].type,'tool.frame-set')

  // resolveTalkMenu matches v8, v7, v6, v3
  const v7=await legacyV7TalkMenu(labels,axes)
  const v6=await legacyV6TalkMenu(labels,axes)
  const v3=await legacyTalkMenu(labels,axes)
  assert.equal((await resolveTalkMenu(labels,axes,cfg.dataset)).dataset,cfg.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v7.dataset)).dataset,v7.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v6.dataset)).dataset,v6.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v3.dataset)).dataset,v3.dataset)

  // Opus 2F.3: premise-only reason-assert returns action:'prepare' so smallTalk still speaks
  const modAssert=smallTalkModule({
    config:cfg,
    predictReading:()=>({
      calls:[{type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'literal.Socrates',object:'literal.man'}}],
      wires:[wire('literal.Socrates','vm.value',str('text','Socrates')),wire('literal.man','vm.value',str('text','man'))],
      margins:{op:0.3}
    })
  })
  const prep=await modAssert.reply({
    reading:[Object.assign([],{sourceOrder:[{value:'Socrates'},{value:'is'},{value:'a'},{value:'man'}],chunks:[]})],
    chunks:[[]],world:emptyWorld(),talk:{},index:0,nothing:true,changed:false,protectedReply:false
  })
  assert.equal(prep.action,'prepare')
  assert.equal(prep.replace,false)
})

test('17. vsaFactorPerplexity referent grouping & dialogReply multi-turn world.reason/talk persistence',async()=>{
  const wOven=wire('v1','vm.value',str('text','my oven'))
  const wOvenShort=wire('v2','vm.value',str('text','oven'))
  const wFridge=wire('v3','vm.value',str('text','fridge'))
  const scoresOverlap={v1:0.50,v2:0.45,v3:0.10}
  const stOverlap=vsaFactorPerplexity(scoresOverlap,[wOven,wOvenShort,wFridge])
  assert.equal(stOverlap.clusters,2)
  assert.ok(Math.abs(stOverlap.disjointMargin-0.40)<1e-9,'overlapping spans should reinforce one cluster')
  assert.ok(stOverlap.ppl<1.05,'single dominant referent should have near-1 perplexity')

  const stDisjoint=vsaFactorPerplexity({v1:0.50,v3:0.49},[wOven,wFridge])
  assert.equal(stDisjoint.clusters,2)
  assert.ok(Math.abs(stDisjoint.disjointMargin-0.01)<1e-9,'disjoint spans stay separate')
  assert.ok(stDisjoint.ppl>1.8,'two tied disjoint referents yield perplexity near 2')

  const reading=[Object.assign([],{
    sourceOrder:[{value:'My'},{value:'oven'},{value:'broke'}],
    chunks:[{kind:'nominal',parts:[0,1]}]
  })]
  const plCovered=evaluatePlausibility({
    reading,calls:[{type:'tool.dialog-say',args:{about:'v2'}}],inputWires:[wOven,wOvenShort],
    factorStats:[stOverlap],question:false,answered:true
  })
  const plEmpty=evaluatePlausibility({
    reading,calls:[],inputWires:[wOven,wOvenShort],
    factorStats:[stDisjoint],question:true,answered:false,changed:true
  })
  assert.equal(plCovered.coverage,1)
  assert.ok(plCovered.q>0.8)
  assert.equal(plEmpty.coverage,0)
  assert.equal(plEmpty.q,0)

  // Verify dialogReply preserves world.reason, talk, and knowledgeFocus across vm.finish()-like results
  const reasonState=applyReasonAssert(emptyReasonState(),{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Socrates',object:'man'},{cs,turn:0}).reason
  const before={
    index:0,
    world:{...emptyWorld(),reason:reasonState},
    talk:{lastAct:'plain',said:['x'],turn:1},
    knowledgeFocus:{term:'Paris',source:'knowledge.places',field:'kb.country',direction:'direction.out',turn:0}
  }
  const vmResult={
    session:{index:2,world:emptyWorld()},
    calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}],
    receipts:[],observations:[],changed:false,response:'Noted.'
  }
  let seenCtx=null
  const rt={dialog:[{name:'probe',reply(ctx){seenCtx=ctx;return {action:'pass'}}}]}
  const out=await dialogReply(rt,before,reading,vmResult,{calls:[],receipts:[],observations:[],events:[]},'Noted.')
  assert.ok(seenCtx?.world?.reason?.premises?.length===1,'world.reason must survive delegated turn')
  assert.deepEqual(seenCtx?.talk,before.talk,'session.talk must survive delegated turn')
  assert.deepEqual(seenCtx?.knowledgeFocus,before.knowledgeFocus,'knowledgeFocus must survive delegated turn')
  assert.ok(out.session.world.reason.premises.length===1)
  assert.deepEqual(out.session.talk,before.talk)
})

test('18. Milestone 3A: Opus 2A-2E, 4.4, Astra 4B either_or, more_than/less_than, legacyV8TalkMenu',async()=>{
  const {spansOverlap}=await import('../../models/textVSA/plausibility.mjs')
  const {sentenceReadings}=await import('../../models/common/chunker-reading.mjs')
  const {saidThing}=await import('../../wireVMTools/diagram/said.mjs')
  const {compose}=await import('../../wireVMTools/misc/talk.mjs')
  const {isStatedInDeclarativeSentence,executeReasonPlan,legacyV8TalkMenu,resolveTalkMenu,talkMenu,defaultThresholds}=await import('../../models/textVSA/smalltalk.mjs')

  // Opus 4.4: whole final head word matching
  assert.equal(spansOverlap('oven','my oven'),true)
  assert.equal(spansOverlap('art','the party'),false)
  assert.equal(spansOverlap('Ann','Joanna'),false)
  assert.equal(spansOverlap('my sister',"my sister's car"),false)

  // Opus 2A: separate sureFact threshold
  assert.equal(defaultThresholds.sureFact,0.10)
  assert.equal(defaultThresholds.sureTopic,0.18)

  // smalltalk-v9 vs legacyV8TalkMenu hash preservation
  const m9=await talkMenu(labels,axes)
  const m8=await legacyV8TalkMenu(labels,axes)
  assert.notEqual(m9.dataset,m8.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,m8.dataset)).dataset,m8.dataset)
  assert.ok(m9.optional['tool.frame-set'].includes('role'))
  assert.ok(m9.optional['tool.reason-assert'].includes('prop'))

  // Opus 2B Step 1: refuse premise asserted from interrogative sentence
  const qSo=[{value:'Is'},{value:'Olga'},{value:'a'},{value:'singer'}]
  for(const p of qSo){Object.defineProperty(p,'sent',{value:0,enumerable:false});Object.defineProperty(p,'ask',{value:true,enumerable:false})}
  const qRead=[Object.assign([],{sourceOrder:qSo,chunks:[{kind:'verb',form:'interrogative',parts:[0]}]})]
  assert.equal(isStatedInDeclarativeSentence(qRead,'Olga','singer','literal.Olga'),false)
  const wOlga=wire('literal.Olga','vm.value',str('text','Olga'))
  const wSinger=wire('literal.singer','vm.value',str('text','singer'))
  const blocked=executeReasonPlan(emptyWorld(),[{
    type:'tool.reason-assert',
    args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'literal.Olga',object:'literal.singer'}
  }],[wOlga,wSinger],{cs,reading:qRead})
  assert.equal(blocked.reason.premises.length,0,'question must not write a premise')
  assert.equal(blocked.calls[0].rejected,'not-stated-in-declarative-sentence')

  // Opus 2B Step 2: sentenceReadings splits multi-sentence readings cleanly
  const s0=[{value:'All'},{value:'ferries'},{value:'are'},{value:'boats'}]
  const s1=[{value:'All'},{value:'boats'},{value:'float'}]
  const s2=[{value:'Do'},{value:'ferries'},{value:'float'}]
  for(const p of s0)Object.defineProperty(p,'sent',{value:0,enumerable:false})
  for(const p of s1)Object.defineProperty(p,'sent',{value:1,enumerable:false})
  for(const p of s2){Object.defineProperty(p,'sent',{value:2,enumerable:false});Object.defineProperty(p,'ask',{value:true,enumerable:false})}
  const multiRead=[Object.assign([],{sourceOrder:[...s0,...s1,...s2],chunks:[
    {id:'c0',kind:'nominal',parts:[0,1]},{id:'c1',kind:'verb',form:'declarative',parts:[2]},
    {id:'c2',kind:'nominal',parts:[3]},{id:'c3',kind:'nominal',parts:[4,5]},
    {id:'c4',kind:'verb',form:'declarative',parts:[6]},{id:'c5',kind:'verb',form:'interrogative',parts:[7]},
    {id:'c6',kind:'nominal',parts:[8]},{id:'c7',kind:'verb',form:'declarative',parts:[9]}
  ]})]
  const splitSents=sentenceReadings(multiRead)
  assert.equal(splitSents.length,3)
  assert.equal(isStatedInDeclarativeSentence(splitSents[0],'ferry','boat','literal.ferry'),true)
  assert.equal(isStatedInDeclarativeSentence(splitSents[2],'ferry','float','literal.ferry'),false)

  // Opus 2C: saidThing prepends labelled arrow sentences
  const storyScene={objects:[
    {id:'n1',kind:'node',label:'Mira',size:'medium',colour:'grey',shape:'rounded'},
    {id:'n2',kind:'node',label:'Gym',size:'medium',colour:'grey',shape:'rounded'},
    {id:'e1',kind:'edge',label:'went to',start:'n1',end:'n2'}
  ]}
  assert.ok(saidThing(storyScene,storyScene.objects[0]).startsWith('Mira went to Gym.'))
  const plainScene={objects:[
    {id:'n1',kind:'node',label:'Mira',size:'medium',colour:'grey',shape:'rounded'},
    {id:'n2',kind:'node',label:'Gym',size:'medium',colour:'grey',shape:'rounded'},
    {id:'e1',kind:'edge',label:'',start:'n1',end:'n2'}
  ]}
  assert.ok(saidThing(plainScene,plainScene.objects[0]).startsWith('“Mira” is a medium'))

  // Opus 2E: suppress sketch offer when draw-sketch just ran
  const compSk=compose({act:'plain',topic:'other',tone:'neutral',move:'offer',kind:'none'},{sketched:true,seed:7,turn:0})
  assert.notEqual(compSk.choice.move,'offer')

  // Transitive comparative relations (more_than / less_than with prop)
  let crs=emptyReasonState()
  crs=applyReasonAssert(crs,{rel:'rel.more_than',polarity:'mod.pos',weight:'wt.all',subject:'Nora',object:'Felix',prop:'taller'},{cs,turn:0}).reason
  crs=applyReasonAssert(crs,{rel:'rel.more_than',polarity:'mod.pos',weight:'wt.all',subject:'Felix',object:'Leo',prop:'taller'},{cs,turn:0}).reason
  const qTall=solveReasonQuery(crs,{op:'rop.check',rel:'rel.more_than',subject:'Nora',object:'Leo',prop:'taller'},{cs})
  assert.equal(qTall.verdict,'yes')
  const qShort=solveReasonQuery(crs,{op:'rop.check',rel:'rel.more_than',subject:'Leo',object:'Nora',prop:'taller'},{cs})
  assert.equal(qShort.verdict,'no')
  const qLess=solveReasonQuery(crs,{op:'rop.check',rel:'rel.less_than',subject:'Leo',object:'Nora',prop:'taller'},{cs})
  assert.equal(qLess.verdict,'yes')
  const qInv=solveReasonQuery(crs,{op:'rop.check',rel:'rel.more_than',subject:'Leo',object:'Nora',prop:'shorter'},{cs})
  assert.equal(qInv.verdict,'yes')

  // Astra 4B / Review #3: either_or must not eliminate across different subjects (with or without prop owner)
  let ers=emptyReasonState()
  ers=applyReasonAssert(ers,{rel:'rel.either_or',polarity:'mod.pos',weight:'wt.all',subject:'tea',object:'coffee',prop:'Viktor'},{cs,turn:0}).reason
  ers=applyReasonAssert(ers,{rel:'rel.has_prop',polarity:'mod.neg',weight:'wt.all',subject:'Olga',object:'tea'},{cs,turn:0}).reason
  const qOlga=solveReasonQuery(ers,{op:'rop.check',rel:'rel.has_prop',subject:'Olga',object:'coffee'},{cs})
  assert.equal(qOlga.verdict,'unknown','negation on Olga must not eliminate from Viktor either_or')
  ers=applyReasonAssert(ers,{rel:'rel.has_prop',polarity:'mod.neg',weight:'wt.all',subject:'Viktor',object:'tea'},{cs,turn:1}).reason
  const qViktor=solveReasonQuery(ers,{op:'rop.check',rel:'rel.has_prop',subject:'Viktor',object:'coffee'},{cs})
  assert.equal(qViktor.verdict,'yes','negation on Viktor should eliminate Viktor either_or')

  // Quantifier wt.some on rel.is_a must NOT yield yes
  let qrs=emptyReasonState()
  qrs=applyReasonAssert(qrs,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.some',subject:'teacher',object:'singer'},{cs,turn:0}).reason
  qrs=applyReasonAssert(qrs,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Olga',object:'teacher'},{cs,turn:1}).reason
  const qSome=solveReasonQuery(qrs,{op:'rop.check',rel:'rel.is_a',subject:'Olga',object:'singer'},{cs})
  assert.equal(qSome.verdict,'unknown','some teachers are singers must not conclude Olga is a singer')

  // Backfilled everyday is_a parents (Opus §3.4)
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'hammer',object:'tool'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'chair',object:'furniture'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'carrot',object:'vegetable'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'rose',object:'flower'},{cs}).verdict,'yes')

  // Open WH-query for used_for and at_loc
  const whUsed=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.used_for',subject:'ladder',object:''},{cs})
  assert.equal(whUsed.verdict,'yes')
  assert.equal(whUsed.openQuery,true)
  assert.ok(renderReasoning(whUsed,'rout.explain').text.toLowerCase().includes('used for'))
  const whLoc=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.at_loc',subject:'armoire',object:''},{cs})
  assert.equal(whLoc.verdict,'yes')
  assert.ok(renderReasoning(whLoc,'rout.explain').text.toLowerCase().includes('find'))
  // Non-WH query with unknown object must NOT turn into an open list query ("Can a dog climb trees?")
  const nonWh=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.capable_of',subject:'dog',object:'climb trees'},{cs,isWhQuestion:false})
  assert.notEqual(nonWh.openQuery,true)
})

test('19. Review #3 loadCandidate end-to-end page path: roles, boss/sister, story sketch, dolphin, dog',async()=>{
  const {readFileSync}=await import('node:fs')
  const {resolve}=await import('node:path')
  const {loadCandidate}=await import('../../tools/simulation/load.mjs')
  const {installCircuits}=await import('../../models/common/circuit-policy.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')
  const {unpack}=await import('../../models/common/archive.mjs')
  const {openSmallTalk,openReasoning,resolveTalkMenu}=await import('../../models/textVSA/smalltalk.mjs')
  const {setDefaultCommonsense}=await import('../../wireVMTools/misc/reasoning/commonsense.mjs')
  const {initial,start}=await import('../../wireVMTools/diagram/scene.mjs')
  setDefaultCommonsense(cs)
  const root=resolve(import.meta.dirname,'../..')
  const labels=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
  const axes=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))
  const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
  const wasmBuf=Uint8Array.from(wasm).buffer
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})
  const toBuf=p=>Uint8Array.from(readFileSync(resolve(root,p))).buffer
  const sharedBuf=toBuf('models/textVSA/weights/starts162.zip')
  const stBuf=toBuf('models/textVSA/weights/smalltalk.zip')
  const rBuf=toBuf('models/textVSA/weights/reasoning.zip')
  const stMenu=await resolveTalkMenu(labels,axes,(await unpack(stBuf.slice(0))).get('manifest.json')?.dataset)
  const rMenu=await resolveTalkMenu(labels,axes,(await unpack(rBuf.slice(0))).get('manifest.json')?.dataset)
  const cand=await loadCandidate('textVSA',resolve(root,'models/textVSA/weights/starts162.zip'),undefined,undefined,{reusePrefix:false,circuits:false,syntacticChunker:true})
  try{
    installCircuits(cand.model)
    const stMod=await openSmallTalk({runtime:cand.runtime,menu:stMenu,hideReasonState:true,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('smallTalk.zip')?stBuf:sharedBuf,labels,axes,chunker})
    const rMod=await openReasoning({runtime:cand.runtime,menu:rMenu,load:async n=>n==='kernels.wasm'?wasmBuf:n.endsWith('reasoning.zip')||n.endsWith('smallTalk.zip')?rBuf:sharedBuf,labels,axes,chunker})
    cand.runtime.host={...cand.runtime.host,smallTalk:true}
    cand.runtime.dialog=[rMod,stMod]
    const mkRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)row.fromChunker=true;return r}
    const runTurns=async turns=>{
      let s=start(initial([]),'')
      const out=[]
      for(const t of turns){const res=await cand.model.run(cand.runtime,s,mkRd(t),t);s=res.session;out.push({reply:res.response,scene:s.scene})}
      return out
    }
    const job=await runTurns(["I'm a taxi driver.",'What is my job?'])
    assert.ok(job[1].reply.toLowerCase().includes('taxi driver'),job[1].reply)
    const sister=await runTurns(['My sister lives in Oslo.','Where do I live?','Where does my sister live?'])
    assert.ok(!sister[1].reply.toLowerCase().includes('oslo'),sister[1].reply)
    assert.ok(sister[2].reply.toLowerCase().includes('oslo'),sister[2].reply)
    const boss=await runTurns(['My boss lives in Oslo.','Where do I live?','Where does my boss live?'])
    assert.ok(!boss[1].reply.toLowerCase().includes('oslo'),boss[1].reply)
    assert.ok(boss[2].reply.toLowerCase().includes('oslo'),boss[2].reply)
    const story=await runTurns(['Julia wrote a letter to Marek. Marek burned the letter.'])
    assert.ok((story[0].scene?.objects?.length??0)>=2,'expected story sketch objects')
    const facts=await runTurns(['Is a dolphin a fish?','Can a dog climb trees?'])
    assert.ok(facts[0].reply.toLowerCase().startsWith('no')&&facts[0].reply.toLowerCase().includes('mammal'),facts[0].reply)
    assert.ok(!facts[1].reply.toLowerCase().includes('bark'),facts[1].reply)
    const remark=await runTurns(["I'm Tomasz.",'I was nervous for her, honestly.'])
    assert.ok(!remark[1].reply.toLowerCase().includes('tomasz'),`declarative remark must not trigger frame-lookup: ${remark[1].reply}`)
  }finally{await cand.runtime.lib.close()}
})

test('20. dialogReply suppresses tool.draw-sketch on multi-part questions and reasoning-prepared premises',async()=>{
  const {dialogReply}=await import('../../wireVMTools/common/dialog.mjs')
  const {initial,start}=await import('../../wireVMTools/diagram/scene.mjs')
  const cfg=await talkMenu(labels,axes)
  const seen=[]
  const mkReading=(text,ask=false)=>{
    const rows=[wire('n0','syntax.nominal',str('head',text.split(' ')[0]))]
    rows.sourceOrder=text.split(' ').map((v,i)=>({value:v,wires:['n0'],boundary:i===text.split(' ').length-1,ask:ask&&v.endsWith('?')}))
    return rows
  }
  const rDecl=mkReading('Box A weighs five.',false)
  const rQ=mkReading('Which weighs more?',true)
  const rMod={
    name:'reasoning',
    reply:async ctx=>{
      seen.push({mod:'reasoning',part:ctx.partIndex,messageQuestion:ctx.messageQuestion,reasonPrepared:ctx.reasonPrepared})
      if(ctx.partIndex===0)return {action:'prepare',replace:false,calls:[{type:'tool.reason-assert',args:{rel:'rel.has_prop',subject:'A',object:'five'}}],reply:''}
      return {action:'pass'}
    }
  }
  const stMod=smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading:()=>{
      seen.push({mod:'smallTalk'})
      return {
        calls:[{type:'tool.draw-sketch',args:{subject:'lit.a'}}],
        wires:[wire('lit.a','vm.value',str('text','Alpha'),ref('source','user'))],
        margins:{act:0.5,topic:0.5,about:0.5,op:0.5}
      }
    }
  })
  const baseState=start(initial([]))
  const mockRuntime={host:{sketching:true},dialog:[rMod,stMod]}
  const baseResult={
    session:{...baseState,index:2},
    calls:[],receipts:[],observations:[],changed:false,response:'Noted.',
    circuits:[
      {calls:[],receipts:[],observations:[],changed:false,response:'Noted.'},
      {calls:[],receipts:[],observations:[],changed:false,response:'Noted.'}
    ],
    partReadings:[[rDecl],[rQ]]
  }
  const res=await dialogReply(mockRuntime,baseState,[rDecl,rQ],baseResult,{calls:[],receipts:[],observations:[],events:[]},'Noted.')
  assert.equal(res.changed,false,'multi-part turn ending in question must not draw')
  assert.ok(!res.calls.some(c=>c.type==='tool.draw-sketch'),'tool.draw-sketch must be suppressed when messageQuestion or reasonPrepared')
  assert.ok(seen.some(s=>s.mod==='reasoning'&&s.part===0&&s.messageQuestion===true))

  // Pure declarative narrative (no question): reasoning may prepare tentatively for follow-up questions,
  // while smallTalk must still be allowed to sketch the story.
  const stStoryMock=smallTalkModule({
    config:cfg,
    commonsense:cs,
    predictReading:()=>({
      calls:[{type:'tool.draw-sketch',args:{subject:'lit.a'},margins:{subject:0.5}}],
      wires:[wire('lit.a','vm.value',str('text','Alpha'),ref('source','user'))],
      margins:{act:0.5,topic:0.5,about:0.5,op:0.5}
    })
  })
  // Declarative story turn with no question still keeps allowSketch=true even if reasoning prepared tentatively
  const dStory=await stStoryMock.reply({
    reading:[rDecl],chunks:[[]],world:emptyWorld(),talk:{},index:0,
    nothing:true,changed:false,protectedReply:false,messageQuestion:false,reasonPrepared:true
  })
  assert.ok(dStory.calls?.some(c=>c.type==='tool.draw-sketch'),'declarative story turn must still emit tool.draw-sketch')
  const dBlocked=await stStoryMock.reply({
    reading:[rDecl],chunks:[[]],world:emptyWorld(),talk:{},index:0,
    nothing:true,changed:false,protectedReply:false,messageQuestion:true,reasonPrepared:true
  })
  assert.ok(!dBlocked.calls?.some(c=>c.type==='tool.draw-sketch'),'question turn must suppress tool.draw-sketch')
})

test('21. Review #4: 80-word everyday taxonomy (0/80 person), property correction, some-edge text, most-probable',async()=>{
  const groups=[
    {kind:['fish'],words:['trout','salmon','shark','carp','cod','tuna','perch','pike','herring','catfish']},
    {kind:['bird'],words:['robin','sparrow','eagle','parrot','turkey','penguin','ostrich','owl','swan','hawk']},
    {kind:['tool'],words:['hammer','wrench','screwdriver','pliers','chisel','saw','drill','shovel','rake','ladder']},
    {kind:['fruit'],words:['apple','banana','orange','pear','peach','cherry','grape','lemon','plum','mango']},
    {kind:['vehicle','machine','conveyance'],words:['bus','car','truck','bicycle','train','boat','ship','airplane','tractor','van']},
    {kind:['furniture'],words:['chair','table','bed','desk','sofa','bench','cabinet','shelf','stool','wardrobe']},
    {kind:['clothing','garment'],words:['shirt','coat','jacket','sweater','dress','skirt','trousers','hat','glove','boot']},
    {kind:['animal','mammal'],words:['dog','cat','horse','cow','pig','sheep','goat','bear','lion','tiger']}
  ]
  const personHits=[],missedKind=[]
  let rightKind=0,total=0
  for(const g of groups){
    for(const w of g.words){
      total++
      const rp=solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:w,object:'person'},{cs})
      if(rp.verdict==='yes')personHits.push({w,steps:rp.steps})
      const ok=g.kind.some(k=>solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:w,object:k},{cs}).verdict==='yes')
      if(ok)rightKind++;else missedKind.push(w)
    }
  }
  assert.equal(personHits.length,0,`Everyday non-human words must not be person: ${JSON.stringify(personHits)}`)
  assert.ok(rightKind>=66,`Expected >=66/80 right kind, got ${rightKind}/80 (missed: ${missedKind.join(',')})`)
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'trout',object:'fish'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'dog',object:'person'},{cs}).verdict,'no')
  assert.equal(solveReasonQuery(emptyReasonState(),{op:'rop.check',rel:'rel.is_a',subject:'bus',object:'person'},{cs}).verdict,'no')

  // Later-turn made_of correction supersedes older value cleanly
  let rs=emptyReasonState()
  rs=applyReasonAssert(rs,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'kiosk',object:'steel'},{cs,turn:0}).reason
  rs=applyReasonAssert(rs,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'kiosk',object:'stone'},{cs,turn:2}).reason
  const qMat=solveReasonQuery(rs,{op:'rop.check',rel:'rel.made_of',subject:'kiosk',object:''},{cs,isWhQuestion:true})
  assert.deepEqual(qMat.values,['stone'])

  // Session at_loc beats generic commonsense habitat on WH-query
  let rsP=emptyReasonState()
  rsP=applyReasonAssert(rsP,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'pony',object:'oak woods'},{cs,turn:0}).reason
  const qPony=solveReasonQuery(rsP,{op:'rop.check',rel:'rel.at_loc',subject:'pony',object:''},{cs,isWhQuestion:true})
  assert.deepEqual(qPony.values,['oak woods'])

  // Quantifier wording: "some bakers are rich" and "Yes, probably" for most
  let rsSome=emptyReasonState()
  rsSome=applyReasonAssert(rsSome,{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.some',subject:'bakers',object:'rich'},{cs,turn:0}).reason
  rsSome=applyReasonAssert(rsSome,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Ivo',object:'baker'},{cs,turn:2}).reason
  const qSome=solveReasonQuery(rsSome,{op:'rop.check',rel:'rel.has_prop',subject:'Ivo',object:'rich'},{cs})
  assert.equal(qSome.verdict,'unknown')
  assert.match(renderReasoning(qSome,'rout.explain').text.toLowerCase(),/some bakers are rich/)

  let rsMost=emptyReasonState()
  rsMost=applyReasonAssert(rsMost,{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.most',subject:'dentists',object:'rich'},{cs,turn:0}).reason
  rsMost=applyReasonAssert(rsMost,{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Ivo',object:'dentist'},{cs,turn:2}).reason
  const qMost=solveReasonQuery(rsMost,{op:'rop.check',rel:'rel.has_prop',subject:'Ivo',object:'rich'},{cs})
  assert.equal(qMost.verdict,'yes')
  assert.match(renderReasoning(qMost,'rout.explain').text,/^Yes, probably/)
})

test('22. Review #5: turnIndex parity & session material/location contrast with subkind safety',async()=>{
  const {encodeTalkReading,talkMenu}=await import('../../models/textVSA/smalltalk.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')
  const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})
  const cfg=await talkMenu(labels,axes)
  const rDog=messageReading('Is a dog a person?',chunker.read('Is a dog a person?'))
  for(const row of rDog)row.fromChunker=true
  const enc=encodeTalkReading(cfg,{world:emptyWorld(),talk:{},index:2,turnIndex:0},rDog,'nothing')
  const turnWire=enc.wires.find(w=>w.type==='channel.turn')
  const idxSlot=turnWire?.slots?.find(s=>s[0]==='index')
  assert.equal(idxSlot?.[2],'0','encodeTalkReading must use turnIndex (0), not post-step index (2)')

  // Material honest unknown reminder (Opus B3: never false "no" on unstated material; NO cross-relation has_prop<->made_of or temporal->has_prop fallback per Astra #4/#5)
  let rsMat=emptyReasonState()
  rsMat=applyReasonAssert(rsMat,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'lantern',object:'brass'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsMat,{op:'rop.check',rel:'rel.made_of',subject:'lantern',object:'brass'},{cs}).verdict,'yes')
  const qMatDiff=solveReasonQuery(rsMat,{op:'rop.check',rel:'rel.made_of',subject:'lantern',object:'wood'},{cs})
  assert.equal(qMatDiff.verdict,'unknown')
  assert.match(renderReasoning(qMatDiff,'rout.explain').text,/I don’t know — you told me (?:the )?lantern is made of brass\.$/i)
  const qLocUnk=solveReasonQuery(rsMat,{op:'rop.temporal',rel:'rel.at_loc',subject:'lantern',object:''},{cs,isWhQuestion:true})
  assert.equal(qLocUnk.verdict,'unknown','temporal at_loc query must not fabricate material brass when location is unknown')
  assert.equal(renderReasoning(qLocUnk,'rout.explain').text,'I don’t know.')

  // has_prop(gold) does not cross-map to made_of(gold) (colour vs material, Astra #5)
  let rsGoldProp=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'crown',object:'gold'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsGoldProp,{op:'rop.check',rel:'rel.made_of',subject:'crown',object:'gold'},{cs}).verdict,'unknown')

  // Object subkind entailment (oak -> wood, gold -> metal, porcelain -> ceramic)
  let rsOak=emptyReasonState()
  rsOak=applyReasonAssert(rsOak,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'table',object:'oak'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsOak,{op:'rop.check',rel:'rel.made_of',subject:'table',object:'wood'},{cs}).verdict,'yes')

  // Multi-material same-turn/additive objects keep both values
  let rsMulti=emptyReasonState()
  rsMulti=applyReasonAssert(rsMulti,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'bench',object:'wood'},{cs,turn:0}).reason
  rsMulti=applyReasonAssert(rsMulti,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'bench',object:'steel'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsMulti,{op:'rop.check',rel:'rel.made_of',subject:'bench',object:'wood'},{cs}).verdict,'yes')
  assert.equal(solveReasonQuery(rsMulti,{op:'rop.check',rel:'rel.made_of',subject:'bench',object:'steel'},{cs}).verdict,'yes')
  const qBenchGlass=solveReasonQuery(rsMulti,{op:'rop.check',rel:'rel.made_of',subject:'bench',object:'glass'},{cs})
  assert.equal(qBenchGlass.verdict,'unknown')
  assert.match(renderReasoning(qBenchGlass,'rout.explain').text,/wood and steel/i)
})

test('23. Opus Review #5 B1-B4 & Astra #G/#4/#5/#7 regression suite',async()=>{
  const {executeReasonPlan}=await import('../../models/textVSA/smalltalk.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')
  const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})
  const mkRd=msg=>{const r=messageReading(msg,chunker.read(msg));for(const row of r)row.fromChunker=true;return r}

  // B2: Places nest — unknown for cellar vs house, drawer vs kitchen; 'no' only for same leaf place kind (cellar vs kitchen)
  let rsCrate=applyReasonAssert(emptyReasonState(),{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'crate',object:'cellar'},{cs,turn:0}).reason
  const qHouse=solveReasonQuery(rsCrate,{op:'rop.check',rel:'rel.at_loc',subject:'crate',object:'house'},{cs})
  assert.equal(qHouse.verdict,'unknown')
  assert.match(renderReasoning(qHouse,'rout.explain').text,/I don’t know — you told me (?:the )?crate is in cellar/i)
  const qHouseTemp=solveReasonQuery(rsCrate,{op:'rop.temporal',rel:'rel.at_loc',subject:'crate',object:'house'},{cs})
  assert.equal(qHouseTemp.verdict,'unknown')
  assert.match(renderReasoning(qHouseTemp,'rout.explain').text,/I don’t know — you told me (?:the )?crate is in cellar/i)
  const qKitchen=solveReasonQuery(rsCrate,{op:'rop.check',rel:'rel.at_loc',subject:'crate',object:'kitchen'},{cs})
  assert.equal(qKitchen.verdict,'no')
  let rsKeys=applyReasonAssert(emptyReasonState(),{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'keys',object:'drawer'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsKeys,{op:'rop.check',rel:'rel.at_loc',subject:'keys',object:'kitchen'},{cs}).verdict,'unknown')

  // B1: Same-turn multi-material & multi-colour stay both true (never contradiction)
  let rsTable=applyReasonAssert(emptyReasonState(),{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'table',object:'wood'},{cs,turn:0}).reason
  rsTable=applyReasonAssert(rsTable,{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'table',object:'glass'},{cs,turn:0,additive:true}).reason
  assert.equal(solveReasonQuery(rsTable,{op:'rop.check',rel:'rel.made_of',subject:'table',object:'glass'},{cs}).verdict,'yes')
  let rsFlag=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'flag',object:'red'},{cs,turn:0}).reason
  rsFlag=applyReasonAssert(rsFlag,{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'flag',object:'white'},{cs,turn:0,additive:true}).reason
  assert.equal(solveReasonQuery(rsFlag,{op:'rop.check',rel:'rel.has_prop',subject:'flag',object:'white'},{cs}).verdict,'yes')

  // B3: Bike made of steel -> rubber? unknown with reminder
  let rsBike=applyReasonAssert(emptyReasonState(),{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'bike',object:'steel'},{cs,turn:0}).reason
  const qRubber=solveReasonQuery(rsBike,{op:'rop.check',rel:'rel.made_of',subject:'bike',object:'rubber'},{cs})
  assert.equal(qRubber.verdict,'unknown')
  assert.match(renderReasoning(qRubber,'rout.explain').text,/I don’t know — you told me (?:the )?bike is made of steel/i)

  // B4: Subkinds of material & colour shade
  let rsRing=applyReasonAssert(emptyReasonState(),{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'ring',object:'gold'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsRing,{op:'rop.check',rel:'rel.made_of',subject:'ring',object:'metal'},{cs}).verdict,'yes')
  let rsVase=applyReasonAssert(emptyReasonState(),{rel:'rel.made_of',polarity:'mod.pos',weight:'wt.all',subject:'vase',object:'porcelain'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsVase,{op:'rop.check',rel:'rel.made_of',subject:'vase',object:'ceramic'},{cs}).verdict,'yes')
  let rsCar1=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'car',object:'navy'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsCar1,{op:'rop.check',rel:'rel.has_prop',subject:'car',object:'blue'},{cs}).verdict,'yes')
  let rsCar2=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'car',object:'crimson'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsCar2,{op:'rop.check',rel:'rel.has_prop',subject:'car',object:'red'},{cs}).verdict,'yes')

  // Polysemous light/hard do not falsely trigger heavy/soft 'no'
  let rsLight=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'room',object:'light'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsLight,{op:'rop.check',rel:'rel.has_prop',subject:'room',object:'heavy'},{cs}).verdict,'unknown')
  let rsHard=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'question',object:'hard'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsHard,{op:'rop.check',rel:'rel.has_prop',subject:'question',object:'soft'},{cs}).verdict,'unknown')

  // B5: No noun-list guessing for is_a -> at_loc ("ottoman is a chair", "Selby is a village")
  let rsOtt=applyReasonAssert(emptyReasonState(),{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'ottoman',object:'chair'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsOtt,{op:'rop.temporal',rel:'rel.at_loc',subject:'ottoman',object:''},{cs,isWhQuestion:true}).verdict,'unknown')
  const qOttCheck=solveReasonQuery(rsOtt,{op:'rop.check',rel:'rel.at_loc',subject:'ottoman',object:''},{cs,isWhQuestion:true})
  assert.ok(!qOttCheck.values?.includes('chair')&&!qOttCheck.sources?.includes('session'))
  let rsSelby=applyReasonAssert(emptyReasonState(),{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Selby',object:'village'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsSelby,{op:'rop.temporal',rel:'rel.at_loc',subject:'Selby',object:''},{cs,isWhQuestion:true}).verdict,'unknown')
  const qSelbyCheck=solveReasonQuery(rsSelby,{op:'rop.check',rel:'rel.at_loc',subject:'Selby',object:''},{cs,isWhQuestion:true})
  assert.ok(!qSelbyCheck.values?.includes('village')&&!qSelbyCheck.sources?.includes('session'))

  // AGENTS.md / Review 79 (Astra #4): executeReasonPlan must preserve the model's chosen relation (no marker rewriting!)
  const rIn=mkRd('The crate is in the cellar.')
  const planIn=executeReasonPlan(emptyWorld(),[{type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'l.c',object:'l.cell'}}],[
    wire('l.c','vm.value',str('text','crate'),ref('source','user')),
    wire('l.cell','vm.value',str('text','cellar'),ref('source','user'))
  ],{cs,turn:0,reading:rIn})
  assert.equal(planIn.reason.premises[0]?.rel,'is_a')
  assert.equal(planIn.calls[0]?.correctedRel,undefined)

  // Astra #G: location-based implication rules + explicit entity exception beats rule-derived inference
  let rsHab=applyReasonAssert(emptyReasonState(),{rel:'rel.implies',polarity:'mod.pos',weight:'wt.all',subject:'tundra',object:'shy'},{cs,turn:0}).reason
  rsHab=applyReasonAssert(rsHab,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'lynx',object:'tundra'},{cs,turn:0}).reason
  rsHab=applyReasonAssert(rsHab,{rel:'rel.has_prop',polarity:'mod.neg',weight:'wt.all',subject:'lynx',object:'shy'},{cs,turn:0}).reason
  rsHab=applyReasonAssert(rsHab,{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'fox',object:'tundra'},{cs,turn:0}).reason
  const qExc=solveReasonQuery(rsHab,{op:'rop.check',rel:'rel.has_prop',subject:'lynx',object:'shy'},{cs})
  assert.equal(qExc.verdict,'no')
  const qMem=solveReasonQuery(rsHab,{op:'rop.check',rel:'rel.has_prop',subject:'fox',object:'shy'},{cs})
  assert.equal(qMem.verdict,'yes')
  assert.match(renderReasoning(qMem,'rout.explain').text,/fox is in tundra/i)

  // Astra #7 & #5: openQuery supports is_a profession & filters negative/contested session facts
  let rsJob=applyReasonAssert(emptyReasonState(),{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Marco',object:'carpenter'},{cs,turn:0}).reason
  const qJob=solveReasonQuery(rsJob,{op:'rop.check',rel:'rel.is_a',subject:'Marco',object:''},{cs,isWhQuestion:true})
  assert.equal(qJob.verdict,'yes')
  assert.deepEqual(qJob.values,['carpenter'])
  assert.match(renderReasoning(qJob,'rout.explain').text,/^Marco is a carpenter\.$/i)
  let rsNegOpen=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'shed',object:'dry'},{cs,turn:0}).reason
  rsNegOpen=applyReasonAssert(rsNegOpen,{rel:'rel.has_prop',polarity:'mod.neg',weight:'wt.all',subject:'shed',object:'dry'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsNegOpen,{op:'rop.check',rel:'rel.has_prop',subject:'shed',object:''},{cs,isWhQuestion:true}).verdict,'contradiction')

  // Astra #5: either_or requires matching relation (not living in Oslo does not imply traveled to Rome)
  let rsEo=applyReasonAssert(emptyReasonState(),{rel:'rel.either_or',polarity:'mod.pos',weight:'wt.all',subject:'Oslo',object:'Rome'},{cs,turn:0}).reason
  rsEo=applyReasonAssert(rsEo,{rel:'rel.at_loc',polarity:'mod.neg',weight:'wt.all',subject:'Nora',object:'Oslo'},{cs,turn:0}).reason
  assert.equal(solveReasonQuery(rsEo,{op:'rop.check',rel:'rel.has_prop',subject:'Nora',object:'Rome'},{cs}).verdict,'unknown')
  assert.equal(solveReasonQuery(rsEo,{op:'rop.check',rel:'rel.at_loc',subject:'Nora',object:'Rome'},{cs}).verdict,'yes')

  // Point A side-effect: invalid reason-calc sets calcFailed=true and omits error text reply
  const badCalc=executeReasonPlan(emptyWorld(),[{type:'tool.reason-calc',args:{op:'calcop.add',a:'l.a',b:'l.b'}}],[
    wire('l.a','vm.value',str('text','cats'),ref('source','user')),
    wire('l.b','vm.value',str('text','dogs'),ref('source','user'))
  ],{cs,turn:0})
  assert.equal(badCalc.calcFailed,true)
  assert.equal(badCalc.reply,'')
})

test('24. Review #6: smalltalk-v10 arg.none, COLOUR_GROUP, berlin/rome, Rialto, moves_to, interrogative assert, currencies',async()=>{
  const {talkMenu,legacyV9TalkMenu,resolveTalkMenu,talkTarget,normalizeTalkCall,executeReasonPlan}=await import('../../models/textVSA/smalltalk.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')
  const labels=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'),'utf8'))
  const axes=JSON.parse(readFileSync(resolve(root,'../sop-llm-dataset/worlds/profiling/discovery/axes.json'),'utf8'))

  // v10 arg.none round-trip & v9 backward compatibility
  const v10=await talkMenu(labels,axes)
  const v9=await legacyV9TalkMenu(labels,axes)
  assert.equal(v10.hasArgNone,true)
  assert.equal(v9.hasArgNone,false)
  assert.notEqual(v10.dataset,v9.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v9.dataset)).dataset,v9.dataset)
  assert.equal((await resolveTalkMenu(labels,axes,v10.dataset)).dataset,v10.dataset)
  const noneEnc={handles:['party.user','arg.none','rel.at_loc','rop.check','lit.bench',''],types:[
    v10.classes.indexOf('dialog.subject'),v10.classes.indexOf('talk.none'),
    v10.classes.indexOf('reason.rel'),v10.classes.indexOf('reason.op'),v10.classes.indexOf('vm.value'),0
  ],features:[[]]}
  const tOpen=talkTarget(v10,noneEnc,{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.at_loc',subject:'lit.bench'}})
  assert.equal(tOpen[2+v10.slots[tOpen[1]].indexOf('object')],1)
  assert.equal(tOpen[2+v10.slots[tOpen[1]].indexOf('prop')],1)
  const stripped=normalizeTalkCall({type:'tool.reason-query',args:{op:'rop.check',rel:'rel.at_loc',subject:'lit.bench',object:'arg.none',prop:'arg.none'}})
  assert.deepEqual(stripped.args,{op:'rop.check',rel:'rel.at_loc',subject:'lit.bench'})

  // Trimmed COLOUR_GROUP: gold does not exclude yellow
  const csLocal=await loadCommonsense(readFileSync(resolve(root,'models/textVSA/weights/commonsense.json.gz')))
  let rsGold=applyReasonAssert(emptyReasonState(),{rel:'rel.has_prop',polarity:'mod.pos',weight:'wt.all',subject:'coin',object:'gold'},{cs:csLocal,turn:0}).reason
  assert.equal(solveReasonQuery(rsGold,{op:'rop.check',rel:'rel.has_prop',subject:'coin',object:'yellow'},{cs:csLocal}).verdict,'unknown')

  // Berlin & Rome both reach city via types.json geo backfill -> mutually exclusive locations
  let rsCity=applyReasonAssert(emptyReasonState(),{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'Nora',object:'Berlin'},{cs:csLocal,turn:0}).reason
  assert.equal(solveReasonQuery(rsCity,{op:'rop.check',rel:'rel.at_loc',subject:'Nora',object:'Rome'},{cs:csLocal}).verdict,'no')

  // Rialto is a bridge -> generic CS bridge location must NOT leak for visitor-named instance
  let rsRialto=applyReasonAssert(emptyReasonState(),{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'Rialto',object:'bridge'},{cs:csLocal,turn:0}).reason
  assert.equal(solveReasonQuery(rsRialto,{op:'rop.check',rel:'rel.at_loc',subject:'Rialto',object:''},{cs:csLocal,isWhQuestion:true}).verdict,'unknown')

  // rop.check at_loc resolves latest moves_to fluent
  let rsBike=applyReasonAssert(emptyReasonState(),{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'bike',object:'shed'},{cs:csLocal,turn:0}).reason
  rsBike=applyReasonAssert(rsBike,{rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'bike',object:'garage'},{cs:csLocal,turn:0}).reason
  rsBike=applyReasonAssert(rsBike,{rel:'rel.moves_to',polarity:'mod.pos',weight:'wt.all',subject:'bike',object:'yard'},{cs:csLocal,turn:0}).reason
  const qBike=solveReasonQuery(rsBike,{op:'rop.check',rel:'rel.at_loc',subject:'bike',object:''},{cs:csLocal,isWhQuestion:true})
  assert.equal(qBike.verdict,'yes')
  assert.equal(qBike.location,'yard')

  // directKnown reminder must not echo self ("nurse is in nurse")
  let rsSelf=applyReasonAssert(emptyReasonState(),{rel:'rel.at_loc',polarity:'mod.pos',weight:'wt.all',subject:'nurse',object:'nurse'},{cs:csLocal,turn:0}).reason
  const qSelf=solveReasonQuery(rsSelf,{op:'rop.check',rel:'rel.at_loc',subject:'nurse',object:'Leeds'},{cs:csLocal})
  assert.equal(qSelf.knownValues,undefined)

  // executeReasonPlan rejects tool.reason-assert on a purely interrogative single sentence
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm:readFileSync(resolve(root,'models/common/assets/kernels.wasm'))})
  const qRd=messageReading('Are some teachers artists?',chunker.read('Are some teachers artists?'))
  for(const row of qRd)row.fromChunker=true
  const badAssert=executeReasonPlan(emptyWorld(),[{type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.some',subject:'l.t',object:'l.a'}}],[
    wire('l.t','vm.value',str('text','teachers'),ref('source','user')),
    wire('l.a','vm.value',str('text','artists'),ref('source','user'))
  ],{cs:csLocal,turn:0,reading:qRd})
  assert.equal(badAssert.calls[0]?.added,false)
  assert.equal(badAssert.calls[0]?.rejected,'not-stated-in-declarative-sentence')
  assert.equal(badAssert.reason.premises.length,0)

  // CLDR 48 currency lookup embedded in commonsense.json.gz (both directions)
  const jpy=csLocal.lookupCurrency('Japan','direction.out')
  assert.ok(jpy&&/Japanese yen \(JPY\)/.test(jpy.body))
  const eur=csLocal.lookupCurrency('euro','direction.in')
  assert.ok(eur&&/EUR/.test(eur.body)&&eur.citations[0].includes('k.units.currency.EUR'))

  // Darii existential syllogism: "Some teachers are singers. All singers are artists."
  const dariiWires=[
    wire('l.t','vm.value',str('text','teachers'),ref('source','user')),
    wire('l.s','vm.value',str('text','singers'),ref('source','user')),
    wire('l.a','vm.value',str('text','artists'),ref('source','user'))
  ]
  const runDarii=(text,p2Weight='wt.all')=>{
    const rd=messageReading(text,chunker.read(text))
    for(const row of rd)row.fromChunker=true
    return executeReasonPlan(emptyWorld(),[
      {type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.some',subject:'l.t',object:'l.s'}},
      {type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:p2Weight,subject:'l.s',object:'l.a'}},
      {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'l.t',object:'l.a'}},
      {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.3'}}
    ],dariiWires,{cs:csLocal,turn:0,reading:rd})
  }
  const dYes=runDarii('Some teachers are singers. All singers are artists. Are some teachers artists?')
  assert.equal(dYes.lastVerdict.verdict,'yes')
  assert.match(dYes.reply,/^Yes — some teachers are singers/i)
  const dAll=runDarii('Some teachers are singers. All singers are artists. Are all teachers artists?')
  assert.equal(dAll.lastVerdict.verdict,'unknown')
  assert.match(dAll.reply,/^Not necessarily —/i)
  const dSomeSome=runDarii('Some teachers are singers. Some singers are artists. Are some teachers artists?','wt.some')
  assert.equal(dSomeSome.lastVerdict.verdict,'unknown')
  assert.match(dSomeSome.reply,/^I don’t know\./i)

  // Merged-nominal Darii ("some bakers athletes" as one syntax.nominal wire)
  const bMsg='Some bakers are dancers. All dancers are athletes. Are some bakers athletes?'
  const bRd=messageReading(bMsg,chunker.read(bMsg))
  for(const row of bRd)row.fromChunker=true
  const bYes=executeReasonPlan(emptyWorld(),[
    {type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.some',subject:'l.b',object:'l.d'}},
    {type:'tool.reason-assert',args:{rel:'rel.is_a',polarity:'mod.pos',weight:'wt.all',subject:'l.d',object:'l.a'}},
    {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'l.b',object:'l.a'}},
    {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.3'}}
  ],[
    wire('l.b','vm.value',str('text','bakers'),ref('source','user')),
    wire('l.d','vm.value',str('text','dancers'),ref('source','user')),
    wire('l.a','vm.value',str('text','athletes'),ref('source','user'))
  ],{cs:csLocal,turn:0,reading:bRd})
  assert.equal(bYes.lastVerdict.verdict,'yes')
  assert.match(bYes.reply,/^Yes — some bakers are dancers/i)

  // normalizeTalkCall guards arg.none on move.ask / kind without crashing dialogSay.validate
  const normAsk=normalizeTalkCall({type:'tool.dialog-say',args:{act:'act.plain',topic:'topic.day',tone:'tone.neutral',move:'move.ask',field:'arg.none',kind:'arg.none'}})
  assert.equal(normAsk.args.move,'move.none')
  assert.equal(normAsk.args.kind,'kind.none')
  assert.doesNotThrow(()=>v10.dialogSay.validate(normAsk.args,[]))
})

test('21. 6.9.188 live transcript regressions: sourced geo, degenerate self-check, grounding, quoted inside labels',async()=>{
  const {loadCommonsense,setDefaultCommonsense}=await import('../../wireVMTools/misc/reasoning/commonsense.mjs')
  const {applyReasonKb,solveReasonQuery,renderReasoning}=await import('../../wireVMTools/misc/reasoning/index.mjs')
  const {executeReasonPlan,smallTalkModule,talkMenu}=await import('../../models/textVSA/smalltalk.mjs')
  const {loadChunker}=await import('../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs')
  const {messageReading}=await import('../../models/common/chunker-reading.mjs')
  const {wire,str,ref}=await import('../../wireVMTools/common/wires.mjs')
  const {placeholders}=await import('../../models/common/placeholders.mjs')
  const {initial,start}=await import('../../wireVMTools/diagram/scene.mjs')
  const {request}=await import('../../wireVMTools/common/inference.mjs')
  const {openModel}=await import('../../models/common/release.mjs')
  const {withAcknowledgement}=await import('../../wireVMTools/misc/acknowledgement.mjs')
  const {execution,encoder}=await import('../../tools/simulation/execution.mjs')
  const {policy}=await import('../../tools/simulation/arms.mjs')
  const {policyConfig}=await import('../../models/profiling/interview/policy-config.mjs')

  const csLocal=await loadCommonsense(readFileSync(resolve(root,'models/textVSA/weights/commonsense.json.gz')))
  setDefaultCommonsense(csLocal)
  const wasm=readFileSync(resolve(root,'models/common/assets/kernels.wasm'))
  const chunker=await loadChunker(readFileSync(resolve(root,'models/textVSA/weights/chunker-i8.sc.gz')),{wasm})

  // Sourced geography via places-2.sqlite.gz (no ancestor coffin/funeral/germany leak)
  const romeKb=applyReasonKb(emptyReasonState(),{domain:'kbdom.places',subject:'Rome',rel:'rel.is_a'},{cs:csLocal}).reason
  const romeRes=solveReasonQuery(romeKb,{op:'rop.check',rel:'rel.is_a',subject:'Rome'},{cs:csLocal,isWhQuestion:true})
  assert.equal(renderReasoning(romeRes,'rout.answer').text,'Rome is the capital of Italy.')

  const lonKb=applyReasonKb(emptyReasonState(),{domain:'kbdom.places',subject:'London',rel:'rel.at_loc'},{cs:csLocal}).reason
  const lonRes=solveReasonQuery(lonKb,{op:'rop.check',rel:'rel.at_loc',subject:'London'},{cs:csLocal,isWhQuestion:true})
  assert.equal(renderReasoning(lonRes,'rout.answer').text,'London is the capital of the United Kingdom.')

  // Degenerate Yes/No rop.check ("Are you a human?" -> check(is_a, human, human)) is rejected
  const humanRd=messageReading('Are you a human?',chunker.read('Are you a human?'))
  const deg=executeReasonPlan(emptyWorld(),[
    {type:'tool.reason-kb',args:{domain:'kbdom.taxonomy',subject:'l.h',rel:'rel.is_a'}},
    {type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'l.h',object:'l.h'}},
    {type:'tool.reason-render',args:{format:'rout.explain',verdict:'verdict.2'}}
  ],[wire('l.h','vm.value',str('text','human'),ref('source','user'))],{cs:csLocal,turn:0,reading:humanRd})
  assert.equal(deg.lastVerdict,null)
  assert.equal(deg.calls.some(c=>c.rejected==='degenerate-self-check'),true)

  // Ungrounded party.user frame-lookup rejected when "me" is only inside quotes or absent
  const v10=await talkMenu(labels,axes)
  const modUser=smallTalkModule({
    config:v10,
    predictReading:(_s,rd)=>({
      calls:[{type:'tool.frame-lookup',args:{subject:'party.user',field:'field.work'},origin:'smallTalk'}],
      wires:[],margins:{op:0.5}
    })
  })
  const qMeRd=messageReading('Where is node "me"? Draw it',chunker.read('Where is node "me"? Draw it'))
  assert.equal((await modUser.reply({reading:qMeRd,chunks:qMeRd.map(r=>r.chunks??[]),world:emptyWorld(),talk:{},index:0,nothing:true,changed:false,protectedReply:false})).action,'pass')
  const cesarRd=messageReading('Who was Cesar?',chunker.read('Who was Cesar?'))
  assert.equal((await modUser.reply({reading:cesarRd,chunks:cesarRd.map(r=>r.chunks??[]),world:emptyWorld(),talk:{},index:0,nothing:true,changed:false,protectedReply:false})).action,'pass')

  // Bare copula "I am an alien." is rejected for field.work
  const modWork=smallTalkModule({
    config:v10,
    predictReading:()=>({
      calls:[
        {type:'tool.frame-set',args:{subject:'party.user',field:'field.work',value:'l.alien'},origin:'smallTalk',margins:{field:0.4,value:0.8}},
        {type:'tool.dialog-say',args:{act:'act.interest',topic:'topic.day',tone:'tone.neutral',move:'move.comment',kind:'kind.none'},origin:'smallTalk'}
      ],
      wires:[wire('l.alien','vm.value',str('text','alien'),ref('source','user'))],
      margins:{op:0.4,act:0.3,topic:0.3,about:0.3}
    }),
    compose:async()=>({text:'Noted.'})
  })
  const alienRd=messageReading('I am an alien.',chunker.read('I am an alien.'))
  const alienRes=await modWork.reply({reading:alienRd,chunks:alienRd.map(r=>r.chunks??[]),world:emptyWorld(),talk:{},index:0,nothing:true,changed:false,protectedReply:false})
  assert.equal((alienRes.calls??[]).some(c=>c.type==='tool.frame-set'&&c.args.field==='field.work'),false)

  // Use-Mention placeholders: quoted inside-vocabulary vm.value gets P1 without altering unquoted pronouns
  const ph=placeholders(new Set(['me','draw','node','a']),new Set(['me','draw','node','a']),new Set(['me']))
  const qRows=[wire('literal.me','vm.value',str('text','me'),ref('source','user'))]
  ph.scan(qRows)
  assert.equal(ph.write('me','vm.value','text'),'P1')
  assert.equal(ph.write('me','syntax.nominal','head'),'me')

  // Diagram tool parameter resolution for "Draw a node \"me\"" and duplicate quoted piece refusal
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  try{
    const {unpack}=await import('../../models/common/archive.mjs')
    const stBytes=readFileSync(resolve(root,'models/textVSA/weights/starts162.zip'))
    const shown=(await unpack(Uint8Array.from(stBytes).buffer)).get('manifest.json').simulation.shown
    const run=execution(20,shown)
    Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,composeKnowledge:true,syntacticChunker:true,literalParts:true},run.host,{extensions:true,setTargets:run.setTargets})
    const active=await policy(runtime,'frozen',[...policyConfig.bank])
    encoder(run,active.lib.config)
    const rMe=messageReading('Draw a node "me"',chunker.read('Draw a node "me"'))
    const tx=request(active,start(initial([])),rMe)
    const nodeLit=tx.inputWires.find(w=>w.type==='vm.value'&&w.slots.find(sl=>sl[0]==='text')?.[2]==='node')
    await tx.step({type:'tool.draw-node',args:{name:nodeLit.id}})
    const added=tx.finish()
    assert.deepEqual(added.session.scene.objects.filter(o=>o.kind==='node').map(o=>o.label),['me'])
  }finally{
    await runtime.lib.close()
  }
})
