// Unit tests for Step 1 & Step 2 grounded-context tool consumers using fixture InferredContext objects.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {draw} from '../../wireVMTools/diagram/draw.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
import {checkEffect} from '../../wireVMTools/common/tool-contract.mjs'
import {ackFallbackModule,dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {wire,str,atom,ref,get} from '../../wireVMTools/common/wires.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/scope.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {executeReasonPlan} from '../../models/textVSA/smalltalk.mjs'
import {emptyCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {lookupInferredKnowledge,lookupInferredFrame} from '../../wireVMTools/diagram/grounded-step2.mjs'

const fold=v=>String(v??'').trim().toLowerCase()

function makeInferred(spec={}){
  const referents=spec.referents??[]
  const facts=spec.facts??[]
  const sets=spec.sets??[]
  const conclusions=spec.conclusions??[]
  const nothings=spec.nothings??[]
  const doubts=spec.doubts??[]
  const graph=spec.graph??{entities:[],edges:[]}
  const wires=spec.wires??[]
  return {
    wires,referents,facts,sets,conclusions,nothings,doubts,graph,
    forSpan(span){
      const key=fold(span)
      return {
        set:sets.find(s=>fold(s.spanLabel)===key||fold(s.normSpan)===key)??null,
        nothing:nothings.find(n=>fold(n.spanLabel)===key||fold(n.normSpan)===key)??null,
        referent:referents.find(r=>fold(r.spanLabel)===key||fold(r.normSpan)===key)??null,
        facts:facts.filter(f=>fold(f.subject)===key||fold(f.subjectId)===key),
        doubt:doubts.find(d=>fold(d.spanLabel)===key)??null
      }
    },
    forSubject(nameOrId){
      const key=fold(nameOrId)
      return {
        referent:referents.find(r=>fold(r.label)===key||fold(r.entityId)===key||fold(r.spanLabel)===key)??null,
        facts:facts.filter(f=>fold(f.subject)===key||fold(f.subjectId)===key),
        graph:{
          entities:(graph.entities??[]).filter(e=>fold(e.label)===key||fold(e.id)===key),
          edges:(graph.edges??[]).filter(e=>fold(e.from)===key||fold(e.to)===key)
        }
      }
    },
    knowledgeFacts(){
      return facts.map(f=>({
        subject:f.subject,
        rel:f.relation,
        object:String(f.value??''),
        polarity:f.polarity??'pos',
        tier:f.origin==='public'?'public':'session',
        source:f.source??f.origin??'inferred'
      }))
    }
  }
}

function makeHost(extra={}){
  return {
    ...runtime.host,
    extensions:true,
    fullReplies:true,
    reuseNodes:true,
    setTargets:true,
    parameterRules:{lookup:true,negation:true,name:true},
    describedLookup:true,
    groundedContext:true,
    ...extra
  }
}

function runDraw(host,s,op,a,{inferred=null,parts=[],evidenceIds=[],args=null,row=null}={}){
  const mem=new Map()
  const emitted=[]
  let seq=0
  const id=()=>'w'+(++seq)
  const add=(type,...slots)=>{
    const w=wire(id(),'draw.'+type,...slots)
    mem.set(w.id,w)
    emitted.push(w)
    return w
  }
  const put=w=>{mem.set(w.id,w);emitted.push(w);return w}
  const by='t1'
  const scope={parts,chunks:[],notes:[],references:[],refusals:[],sentences:[],...(inferred?{inferred}:{})}
  const callArgs=args??Object.fromEntries(Object.keys(a).map(k=>[k,'lit.'+k]))
  const evidence=new Set(evidenceIds.length?evidenceIds:Object.values(callArgs))
  const draft={
    scene:s.scene,
    focus:s.focus??'',
    pending:s.pending??null,
    revision:'rev',
    matches:[],
    history:null,
    response:'',
    svg:null,
    story:s.story??{}
  }
  const out=draw({c:host,s,op,args:callArgs,a:{...a},by,id,add,put,mem,evidence,same:(x,y)=>JSON.stringify(x)===JSON.stringify(y),scope,register:null,row},draft)
  return {out,emitted,scope}
}

test('Step 1 draw-node: expands 5 European capitals with provenance and skips when inferred is absent',()=>{
  const host=makeHost()
  const capitals=['Moscow','Paris','London','Madrid','Berlin']
  const inferred=makeInferred({
    sets:[{
      id:'s1',spanLabel:'the five largest capitals of Europe',normSpan:'five largest capitals of europe',
      op:'rank',kind:'city',items:capitals,boardIds:[],pairs:[],measures:[13000000,2161000,8982000,3223000,3645000],
      axis:'population',scale:'linear',unit:'people',way:'down',limit:5,confidence:'strong',source:'public',
      summary:'five largest capitals of Europe by population'
    }]
  })
  const s=start(initial([]))
  const {out,emitted}=runDraw(host,s,'node',{name:'the five largest capitals of Europe'},{inferred})
  assert.deepEqual(out.scene.objects.filter(o=>o.kind==='node').map(o=>o.label),capitals)
  assert.match(out.response,/by population, from my records/)
  assert.equal(emitted.filter(w=>w.type==='draw.view').length,5)

  // Calling again recognizes existing nodes instead of throwing Duplicate name.
  const again=runDraw(host,{...s,scene:out.scene},'node',{name:'the five largest capitals of Europe'},{inferred})
  assert.equal(again.out.scene.objects.length,5)
  assert.match(again.out.response,/already on the drawing/)
  assert.ok(again.emitted.some(w=>w.type==='draw.outcome'&&get(w,'status')==='found'))

  // With inferred absent: byte-for-byte original single literal node behavior.
  const plain=runDraw(host,s,'node',{name:'the five largest capitals of Europe'})
  assert.deepEqual(plain.out.scene.objects.map(o=>o.label),['the five largest capitals of Europe'])
  assert.doesNotMatch(plain.out.response,/from my records/)
})

test('Step 1 draw-node: refuses nothing-found cleanly without drawing a literal node',()=>{
  const host=makeHost()
  const inferred=makeInferred({
    nothings:[{
      id:'n1',spanLabel:'rivers of Malta',normSpan:'rivers of malta',
      reason:'no-records',knownKind:'river',
      detail:'I looked for rivers of Malta and found none in my records.',source:'public'
    }]
  })
  const s=start(initial([]))
  assert.throws(
    ()=>runDraw(host,s,'node',{name:'rivers of Malta'},{inferred}),
    err=>err.message.includes('found none')&&err.resolution?.rule==='grounded'&&err.resolution?.decision==='refuse'
  )
  // Without inferred: normal single literal node.
  const plain=runDraw(host,s,'node',{name:'rivers of Malta'})
  assert.equal(plain.out.scene.objects.length,1)
  assert.equal(plain.out.scene.objects[0].label,'rivers of Malta')
})

test('Step 1 draw-find/draw-group: resolves semantic boardIds and blocks spurious fallback on nothing',()=>{
  const host=makeHost()
  const s=start(initial([['shark','grey'],['camel','grey'],['dolphin','grey'],['crow','grey']]))
  const sharkId=s.scene.objects.find(o=>o.label==='shark').id
  const dolphinId=s.scene.objects.find(o=>o.label==='dolphin').id
  const inferred=makeInferred({
    sets:[{
      id:'s2',spanLabel:'the ones that live in water',normSpan:'the ones that live in water',
      op:'filter',kind:'animal',items:['shark','dolphin'],boardIds:[sharkId,dolphinId],pairs:[],measures:[],
      axis:'',scale:'',unit:'',way:'up',limit:0,confidence:'strong',source:'public',summary:'animals living in water'
    }],
    nothings:[{
      id:'n2',spanLabel:'the shark animals from Mars',normSpan:'the shark animals from mars',
      reason:'no-match',knownKind:'animal',detail:'Nothing on the drawing matches animals from Mars.',source:'board'
    }]
  })
  const scopeWith={parts:[],chunks:[],notes:[],references:[],refusals:[],sentences:[],inferred}
  const found=findParameters(host,s.scene,'the ones that live in water','',scopeWith)
  assert.equal(found.status,'found')
  assert.deepEqual(found.objects,[sharkId,dolphinId])
  assert.deepEqual(found.basis,['inferred','inferred'])

  // Nothing-found returns missing directly without falling back to "shark" word overlap.
  const miss=findParameters(host,s.scene,'the shark animals from Mars','',scopeWith)
  assert.equal(miss.status,'missing')
  assert.deepEqual(miss.objects,[])

  // Without inferred: misses normally.
  const scopeOff={parts:[],chunks:[],notes:[],references:[],refusals:[],sentences:[]}
  const plain=findParameters(host,s.scene,'the ones that live in water','',scopeOff)
  assert.equal(plain.status,'missing')
})

test('Step 2 draw-discussion: materializes canonical Irina/Cluj graph when on, keeps toggle when off',()=>{
  const host=makeHost()
  const inferred=makeInferred({
    graph:{
      entities:[
        {id:'e0',label:'Me',kind:'person',role:'speaker'},
        {id:'e1',label:'Irina',kind:'person',role:'sister'},
        {id:'e2',label:'nurse',kind:'occupation',role:''},
        {id:'e3',label:'Cluj',kind:'city',role:''}
      ],
      edges:[
        {from:'e0',to:'e1',label:'sister',origin:'told',source:'turn 1'},
        {from:'e1',to:'e2',label:'is',origin:'told',source:'turn 1'},
        {from:'e1',to:'e3',label:'works in',origin:'told',source:'turn 2'}
      ]
    }
  })
  const s=start(initial([]))
  const {out,emitted}=runDraw(host,s,'discussion',{},{inferred})
  const labels=out.scene.objects.filter(o=>o.kind==='node').map(o=>o.label)
  assert.deepEqual(new Set(labels),new Set(['Me','Irina','nurse','Cluj']))
  const edges=out.scene.objects.filter(o=>o.kind==='edge')
  assert.equal(edges.length,3)
  assert.ok(emitted.some(w=>w.type==='draw.revision'))
  assert.match(out.response,/Irina/)

  // Off toggle request: still switches off and does not draw.
  const offScope=[{key:'stop',literal:false,kind:'verb'}]
  const offRes=runDraw(host,s,'discussion',{},{inferred,parts:offScope})
  assert.equal(offRes.out.story.off,true)
  assert.equal(offRes.out.scene.objects.length,0)

  // Without inferred: plain toggle unchanged.
  const plain=runDraw(host,s,'discussion',{})
  assert.equal(plain.out.scene.objects.length,0)
  assert.equal(plain.out.response,'I will draw what you tell me.')

  // Contract check: draw-discussion allows sketch outputs when draw.revision is emitted, strict otherwise.
  const rev0=wire('rev','draw.revision',atom('number',0))
  const call=wire('t1','tool.draw-discussion',ref('revision','rev'))
  const rev=wire('r1','draw.revision',atom('number',1),ref('by','t1'))
  const node=wire('obj1','draw.node',str('id','obj1'),str('label','Irina'))
  const res=wire('res1','draw.result',ref('by','t1'),ref('revision','r1'),atom('status','changed'),str('text','Drew Irina.'))
  const mem=new Map([rev0,call,rev,node,res].map(w=>[w.id,w]))
  checkEffect([call,rev,node,res],mem,['document'],false)
  const plainRes=wire('res2','draw.result',ref('by','t1'),ref('revision','rev'),atom('status','answer'),str('text','I will draw what you tell me.'))
  const mem2=new Map([rev0,call,plainRes].map(w=>[w.id,w]))
  assert.throws(()=>checkEffect([call,plainRes],mem2,['document'],false),/Cannot write document/)
})

test('Step 2 draw-sketch: enriches chronological Newton/Darwin/Einstein timeline',()=>{
  const host=makeHost()
  const inferred=makeInferred({
    sets:[{
      id:'tl1',spanLabel:'timeline',normSpan:'timeline',
      op:'rank',kind:'person',items:['Newton','Darwin','Einstein'],boardIds:[],pairs:[],
      measures:[1643,1809,1879],axis:'birth year',scale:'linear',unit:'year',way:'up',limit:3,
      confidence:'strong',source:'public',summary:'birth years timeline'
    }]
  })
  const s=start(initial([]))
  const {out}=runDraw(host,s,'sketch',{subject:'timeline'},{inferred})
  const labels=out.scene.objects.filter(o=>o.kind==='node').map(o=>o.label)
  assert.deepEqual(labels,['Newton (1643)','Darwin (1809)','Einstein (1879)'])
  const edges=out.scene.objects.filter(o=>o.kind==='edge')
  assert.equal(edges.length,2)
  assert.equal(edges[0].label,'then')
  assert.match(out.response,/by birth year, from my records/)

  // Without inferred: unchanged ("Noted.").
  const plain=runDraw(host,s,'sketch',{subject:'timeline'})
  assert.equal(plain.out.scene.objects.length,0)
  assert.equal(plain.out.response,'Noted.')
})

test('Step 2 draw-bar: uses verified numeric set when groundedContext is true and refuses when off',()=>{
  const host=makeHost({groundedContext:true})
  const inferred=makeInferred({
    sets:[{
      id:'b1',spanLabel:'population of Paris and Berlin',normSpan:'population of paris and berlin',
      op:'project',kind:'city',items:['Paris','Berlin'],boardIds:[],pairs:[],
      measures:[2161000,3645000],axis:'population',scale:'linear',unit:'people',way:'down',limit:2,
      confidence:'strong',source:'public',summary:'population of Paris and Berlin'
    }]
  })
  const s=start(initial([]))
  const {out,emitted}=runDraw(host,s,'bar',{label:'population of Paris and Berlin',amount:'population'},{inferred})
  assert.deepEqual(out.scene.bars,[['Paris',2161000],['Berlin',3645000]])
  assert.equal(emitted.filter(w=>w.type==='draw.bar').length,2)
  assert.match(out.response,/by population, from my records/)

  // Contract check allows multiple draw.bar wires.
  const call=wire('t1','tool.draw-bar',ref('label','l1'),ref('amount','a1'))
  const rev=wire('r1','draw.revision',atom('number',2),ref('by','t1'))
  const b0=wire('b0','draw.bar',str('label','Paris'),atom('amount',2161000))
  const b1=wire('b1','draw.bar',str('label','Berlin'),atom('amount',3645000))
  const res=wire('res1','draw.result',ref('by','t1'),ref('revision','r1'),atom('status','changed'),str('text','Bars drawn.'))
  const mem=new Map([wire('l1','vm.value',str('text','Paris')),wire('a1','vm.value',str('text','population')),call,rev,b0,b1,res].map(w=>[w.id,w]))
  checkEffect([call,rev,b0,b1,res],mem,['document'],false)

  // With groundedContext false: refuses non-numeric explicit values just like before.
  const offHost=makeHost({groundedContext:false})
  assert.throws(
    ()=>runDraw(offHost,s,'bar',{label:'Paris',amount:'population'},{inferred,evidenceIds:['none']}),
    /Bar chart needs explicit values/
  )
})

test('Step 2 draw-arrow: expands relational pairs from inferred set and leaves explicit arrow alone',()=>{
  const host=makeHost()
  const s=start(initial([['cow','grey'],['grass','grey'],['lion','grey'],['meat','grey']]))
  const inferred=makeInferred({
    sets:[{
      id:'p1',spanLabel:'what each eats',normSpan:'what each eats',
      op:'project',kind:'animal',items:['cow','lion'],boardIds:[],
      pairs:[{from:'cow',to:'grass',label:'eats'},{from:'lion',to:'meat',label:'eats'}],
      measures:[],axis:'',scale:'',unit:'',way:'up',limit:0,confidence:'strong',source:'public',summary:'animal diet'
    }]
  })
  const {out}=runDraw(host,s,'arrow',{from:'what each eats',to:'what each eats'},{inferred})
  const edges=out.scene.objects.filter(o=>o.kind==='edge')
  assert.equal(edges.length,2)
  assert.ok(edges.every(e=>e.label==='eats'))
  assert.match(out.response,/from my records/)

  // Explicit arrow between existing nodes is not hijacked.
  const cowId=s.scene.objects.find(o=>o.label==='cow').id
  const lionId=s.scene.objects.find(o=>o.label==='lion').id
  const explicit=runDraw(host,s,'arrow',{from:cowId,to:lionId},{inferred})
  assert.equal(explicit.out.scene.objects.filter(o=>o.kind==='edge').length,1)
  assert.equal(explicit.out.scene.objects.find(o=>o.kind==='edge').start,cowId)
  assert.equal(explicit.out.scene.objects.find(o=>o.kind==='edge').end,lionId)
})

test('Step 2 reason-query: knowledgeFacts flows into executeReasonPlan for violin/drum/ladle board check',()=>{
  const inferred=makeInferred({
    facts:[
      {id:'f1',subject:'violin',subjectId:'obj1',relation:'is_a',value:'instrument',polarity:'pos',origin:'public',source:'public:categories'},
      {id:'f2',subject:'drum',subjectId:'obj2',relation:'is_a',value:'instrument',polarity:'pos',origin:'public',source:'public:categories'},
      {id:'f3',subject:'ladle',subjectId:'obj3',relation:'is_a',value:'instrument',polarity:-1,origin:'public',source:'public:categories'}
    ]
  })
  const wires=[
    wire('l1','vm.value',str('text','ladle')),
    wire('l2','vm.value',str('text','instrument'))
  ]
  const calls=[{type:'tool.reason-query',args:{op:'rop.check',rel:'rel.is_a',subject:'l1',object:'l2'}}]
  const ranWith=executeReasonPlan(emptyWorld(),calls,wires,{
    cs:emptyCommonsense(),
    knowledgeFacts:inferred.knowledgeFacts().map(f=>({...f,polarity:f.polarity==='neg'?-1:f.polarity==='pos'?1:f.polarity}))
  })
  assert.equal(ranWith.lastVerdict?.verdict,'no')
  const ranWithout=executeReasonPlan(emptyWorld(),calls,wires,{
    cs:emptyCommonsense(),
    knowledgeFacts:[]
  })
  assert.equal(ranWithout.lastVerdict?.verdict,'unknown')
})

test('Step 2 dialog-reply & ackFallbackModule: replaces bare nods with conclusions, nothings, doubts',async()=>{
  const ack=()=>({wording:'Aye.'})
  const mod=ackFallbackModule(ack)
  const baseCtx={reading:[],chunks:[],nothing:true,protectedReply:false,policyCalls:[{type:'tool.dialog-reply',args:{}}],hasReply:false,groundedContext:true}

  const cInf=makeInferred({conclusions:[{id:'c1',verdict:'value',subject:'stay',rel:'longer',object:'Rome',answer:'Rome',explanation:'A week (7 days) is longer than five days, so you stayed longer in Rome.',sources:['told'],steps:[]}]})
  assert.equal(mod.reply({...baseCtx,inferred:cInf}).reply,'A week (7 days) is longer than five days, so you stayed longer in Rome.')

  const nInf=makeInferred({nothings:[{id:'n1',spanLabel:'restaurants near me',normSpan:'restaurants near me',reason:'no-records',knownKind:'restaurant',detail:'I have no record of restaurants near you.',source:'public'}]})
  assert.equal(mod.reply({...baseCtx,inferred:nInf}).reply,'I have no record of restaurants near you.')

  const dInf=makeInferred({doubts:[{id:'d1',spanLabel:'Mercury',kind:'entity',candidates:['the planet','the element'],preferred:'the planet',reason:'two records match'}]})
  assert.match(mod.reply({...baseCtx,inferred:dInf}).reply,/the planet or the element/)

  // Off when inferred is absent: original nod fallback unchanged.
  assert.equal(mod.reply({...baseCtx,inferred:null}).reply,'Noted.')

  // Verify dialogReply tags origin strictly as ack-fallback.
  const rt={host:{...runtime.host,groundedContext:true},dialog:[mod]}
  const before=start(initial([]))
  const res=await dialogReply(rt,before,[],{session:before,calls:[{type:'tool.dialog-reply',args:{}}],receipts:[],observations:[],changed:false,response:'Aye.',inferred:nInf},{events:[]},'Aye.')
  assert.equal(res.response,'I have no record of restaurants near you.')
  assert.equal(res.dialog[0].origin,'ack-fallback')

  // Unified knowledge & frame helpers preserve citations.
  const kInf=makeInferred({facts:[{id:'fk1',subject:'Irina',subjectId:'e1',relation:'kb.workplace',value:'Cluj',polarity:'pos',origin:'told',source:'turn 2'}]})
  const kb=lookupInferredKnowledge(kInf,'Irina','kb.workplace')
  assert.equal(kb.kind,'facts')
  assert.deepEqual(kb.citations,['turn 2'])
  const fr=lookupInferredFrame(kInf,'Irina','field.workplace')
  assert.equal(fr.status,'known')
  assert.equal(fr.value,'Cluj')
  assert.equal(fr.source,'turn 2')
})
