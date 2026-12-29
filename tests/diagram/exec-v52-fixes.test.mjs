// Unit tests for the 5 Review-79 Execution-step diagram tool fixes uncovered by drawing-topology-v52 replay.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref,handle} from '../../wireVMTools/common/wires.mjs'
import {initial,start,edit} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {bound} from '../../wireVMTools/common/register.mjs'
import registerBook from '../../wireVMTools/diagram/register-book.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {executions} from '../../models/common/editor-execution.mjs'

const c={
  ink:{red:1,blue:2,green:3,grey:4},
  cat:{style:{solid:1}},
  book:{
    shape:{circle:1,box:2,diamond:3},
    scale:{tiny:0.6,small:0.8,medium:1,large:1.25,huge:1.6},
    delta:{grow:1,shrink:-1},
    primitives:{circle:'circle',box:'box',diamond:'diamond'},
    category:{node:'node',edge:'edge',object:'object',box:'box'},
    issue:{which:'Which one?',target:'Which target?'}
  },
  parameterRules:{arrow:true,pairs:true,name:true,size:true,lookup:true}
}

const nom=(id,...words)=>wire(id,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))
const sym=(id,v)=>Object.assign(nom(id,v),{symbol:true})
const rel=(id,marker,from,to)=>wire(id,'syntax.relation',str('marker',marker),ref('from',from),ref('to',to))
const clause=(id,verb,form,...slots)=>wire(id,'syntax.clause',str('form',form),str('verb',verb),...slots)

function scopeFrom(sentences){
  return requestScope(sentences.map(items=>{
    const rows=[],sourceOrder=[]
    for(const item of items){
      const w=item.w??item
      rows.push(w)
      const vals=item.vals??w.slots.filter(([k,t])=>t==='str'&&k!=='form').map(([,,v])=>v)
      for(const value of vals){
        sourceOrder.push({
          value,first:sourceOrder.length,last:sourceOrder.length,wires:[w.id],
          symbol:!!w.symbol,literal:w.literal,boundary:!!item.boundary
        })
      }
    }
    rows.sourceOrder=sourceOrder
    return rows
  }))
}

// ---------- 1. Coordinated fan-in/merge arrow-source override ----------
test('bug 1: coordinated fan-in clauses preserve each policy-selected source endpoint',()=>{
  const scene=initial([['A','grey'],['B','grey'],['C','grey'],['D','grey'],['E','grey']])
  // "Combine A and B into C"
  const combine=()=>scopeFrom([[
    {w:clause('v','Combine','imperative',ref('complement','g'))},
    {w:nom('a','A')},
    {w:wire('g','syntax.coordination',str('conjunction','and'),ref('conjunct','a'),ref('conjunct','b'))},
    {w:nom('b','B')},
    {w:rel('r','into','v','c')},
    {w:nom('c','C')}
  ]])
  const r1=parameters(c,scene,'arrow',{from:'obj1',to:'obj3'},combine())
  assert.deepEqual(r1,{from:'obj1',to:'obj3'})
  const [afterAC]=edit(c,scene,'arrow',{from:'obj1',to:'obj3'})
  const r2=parameters(c,afterAC,'arrow',{from:'obj2',to:'obj3'},combine())
  assert.deepEqual(r2,{from:'obj2',to:'obj3'})

  // "A, B and C all point into D"
  const allPoint=()=>scopeFrom([[
    {w:nom('a','A')},{w:sym('c1',',')},
    {w:nom('b','B')},
    {w:wire('g','syntax.coordination',str('conjunction','and'),ref('conjunct','a'),ref('conjunct','b'),ref('conjunct','c'))},
    {w:nom('c','C')},
    {w:nom('all','all')},
    {w:clause('v','point','declarative',ref('subject','g'))},
    {w:rel('r','into','v','d')},
    {w:nom('d','D')}
  ]])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj4'},allPoint()),{from:'obj1',to:'obj4'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj4'},allPoint()),{from:'obj2',to:'obj4'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj4'},allPoint()),{from:'obj3',to:'obj4'})

  // "Draw arrows from A, B, C, D into E"
  const multiFrom=()=>scopeFrom([[
    {w:clause('v','Draw','imperative',ref('complement','arr'))},
    {w:nom('arr','arrows')},
    {w:rel('rf','from','arr','g')},
    {w:nom('a','A')},{w:sym('c1',',')},
    {w:nom('b','B')},{w:sym('c2',',')},
    {w:nom('c','C')},{w:sym('c3',',')},
    {w:nom('d','D')},
    {w:wire('g','syntax.coordination',str('conjunction','and'),ref('conjunct','a'),ref('conjunct','b'),ref('conjunct','c'),ref('conjunct','d')),vals:[]},
    {w:rel('rt','into','arr','e')},
    {w:nom('e','E')}
  ]])
  for(const src of ['obj1','obj2','obj3','obj4']){
    assert.deepEqual(parameters(c,scene,'arrow',{from:src,to:'obj5'},multiFrom()),{from:src,to:'obj5'})
  }
})

test('bug 1 regression: symbolic pairs and fan-out clauses still correct wrong endpoints',()=>{
  const scene=initial([['Ferry','red'],['Quarry','red'],['Choir','red'],['Pilot','red']])
  const syms=scopeFrom([
    [{w:nom('a','Ferry')},{w:sym('s1','->')},{w:nom('b','Quarry')}],
    [{w:nom('c','Pilot')},{w:sym('s2','->')},{w:nom('d','Choir')}]
  ])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj4',to:'obj1'},syms),{from:'obj4',to:'obj3'})
  // Symbolic comma-separated pair: "Ferry -> Quarry, Pilot -> Choir" (obj4=Pilot, obj3=Choir)
  const sameLine=scopeFrom([[
    {w:nom('a','Ferry')},{w:sym('s1','->')},{w:nom('b','Quarry')},
    {w:sym('cm',',')},
    {w:nom('c','Pilot')},{w:sym('s2','->')},{w:nom('d','Choir')}
  ]])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},sameLine),{from:'obj4',to:'obj3'})
})

// ---------- 2. Cycle verb "move to" direction flip ----------
test('bug 2: sequential "move to B, then C" does not flip B->C to C->B',()=>{
  const scene=initial([['A','grey'],['B','grey'],['C','grey'],['D','grey']])
  const cycle=()=>scopeFrom([[
    {w:clause('v1','Begin','imperative')},
    {w:rel('r1','at','v1','a1')},
    {w:nom('a1','A')},
    {w:sym('c1',',')},
    {w:clause('v2','move','imperative')},
    {w:rel('r2','to','v2','b')},
    {w:nom('b','B')},
    {w:sym('c2',',')},
    {w:wire('k1','syntax.coordination',str('conjunction','then'))},
    {w:nom('c','C')},
    {w:sym('c3',',')},
    {w:wire('k2','syntax.coordination',str('conjunction','then'))},
    {w:nom('d','D')},
    {w:sym('c4',',')},
    {w:wire('k3','syntax.coordination',str('conjunction','and'))},
    {w:clause('v3','loop','imperative'),vals:['loop']},
    {w:nom('bk','back')},
    {w:rel('r3','to','v3','a2')},
    {w:nom('a2','A')}
  ]])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},cycle()),{from:'obj1',to:'obj2'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},cycle()),{from:'obj2',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj4'},cycle()),{from:'obj3',to:'obj4'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj4',to:'obj1'},cycle()),{from:'obj4',to:'obj1'})

  // Same-segment sequential variant: "move to B then C"
  const sameSeg=()=>scopeFrom([[
    {w:clause('v','move','imperative')},
    {w:rel('r','to','v','b')},
    {w:nom('b','B')},
    {w:nom('th','then')},
    {w:nom('c','C')}
  ]])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},sameSeg()),{from:'obj2',to:'obj3'})
})

test('bug 2 regression: same-segment "Connect C to B" still flips B->C to C->B',()=>{
  const scene=initial([['A','grey'],['B','grey'],['C','grey']])
  const ctx=scopeFrom([[
    {w:clause('v','Connect','imperative',ref('complement','cc'))},
    {w:nom('cc','C')},
    {w:rel('r','to','v','b')},
    {w:nom('b','B')}
  ]])
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},ctx),{from:'obj3',to:'obj2'})
})

// ---------- 3. Verbless ordinal / "Route A" / single-letter "a" ----------
test('bug 3: leading ordinal/discourse adverbs, imperative "Route", and single-letter "a"',()=>{
  const empty=initial([])
  const ord=()=>scopeFrom([
    [{w:nom('x','First','X')}],
    [{w:nom('y','Then','Y')}],
    [{w:nom('z','Finally','Z')}]
  ])
  assert.equal(parameters(c,empty,'node',{name:'X'},ord()).name,'X')
  assert.equal(parameters(c,empty,'node',{name:'Y'},ord()).name,'Y')
  assert.equal(parameters(c,empty,'node',{name:'Then Y'},ord()).name,'Y')
  assert.equal(parameters(c,empty,'node',{name:'Z'},ord()).name,'Z')
  assert.equal(parameters(c,empty,'node',{name:'Finally Z'},ord()).name,'Z')

  // Quoted "Finally Z" stays intact
  const quotedFin=scopeFrom([[
    {w:clause('v','Add','imperative')},
    {w:Object.assign(nom('q','Finally Z'),{literal:'quote'})}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'Finally Z'},quotedFin).name,'Finally Z')

  // Imperative verb "Route" in "Route A, B" is stripped
  const routeImp=()=>scopeFrom([[
    {w:clause('v','Route','imperative',ref('complement','a'))},
    {w:nom('a','A')},{w:sym('cm',',')},{w:nom('b','B')}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'Route A'},routeImp()).name,'A')
  assert.equal(parameters(c,empty,'node',{name:'A'},routeImp()).name,'A')

  // Quoted "Route A" and non-leading "Add Route A" keep "Route A"
  const routeQuoted=scopeFrom([[
    {w:clause('v','Add','imperative')},
    {w:Object.assign(nom('q','Route A'),{literal:'quote'})}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'Route A'},routeQuoted).name,'Route A')
  const routeNominal=scopeFrom([[
    {w:clause('v','Add','imperative',ref('complement','n'))},
    {w:nom('n','Route','A')}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'Route A'},routeNominal).name,'Route A')

  // Single-letter "a" in a list of node names is accepted
  const abc=scopeFrom([[
    {w:clause('v','Put','imperative')},
    {w:nom('bx','boxes')},
    {w:nom('na','a')},{w:nom('nb','b')},{w:nom('nc','c')}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'a'},abc).name,'a')

  const abcComma=scopeFrom([[
    {w:clause('v','Add','imperative')},
    {w:nom('nd','nodes')},
    {w:nom('na','a')},{w:sym('c1',',')},{w:nom('nb','b')},{w:sym('c2',',')},{w:nom('nc','c')}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'a'},abcComma).name,'a')

  const cba=scopeFrom([[
    {w:clause('v','Put','imperative')},
    {w:nom('bx','boxes')},
    {w:nom('nc','c')},{w:sym('c1',',')},{w:nom('nb','b')},{w:sym('c2',',')},{w:nom('na','a')}
  ]])
  assert.equal(parameters(c,empty,'node',{name:'a'},cba).name,'a')

  // Indefinite article "a" before a regular word is still refused
  const aBox=scopeFrom([[
    {w:clause('v','Add','imperative')},
    {w:nom('n','a','box')}
  ]])
  assert.throws(()=>parameters(c,empty,'node',{name:'a'},aBox),/not written as a name/)
})

// ---------- 4. Scale "twice" without "step" ----------
test('bug 4: "Enlarge X twice" and "Reduce X twice" scale by 2 steps; "twice as large" still doubles',()=>{
  const scene=initial([['X','grey']])
  const enlargeTwice=scopeFrom([[
    {w:clause('v','Enlarge','imperative',ref('complement','x'))},
    {w:nom('x','X')},
    {w:wire('m','syntax.clause',str('modifier','twice')),vals:['twice']}
  ]])
  const up=parameters(c,scene,'scale',{target:'obj1',direction:'grow'},enlargeTwice)
  assert.deepEqual(up.measurement,{direction:'grow',steps:2})
  const [upScene]=edit(c,scene,'scale',up)
  assert.equal(upScene.objects[0].size,'huge')

  const reduceTwice=scopeFrom([[
    {w:clause('v','Reduce','imperative',ref('complement','x'))},
    {w:nom('x','X')},
    {w:wire('m','syntax.clause',str('modifier','twice')),vals:['twice']}
  ]])
  const down=parameters(c,scene,'scale',{target:'obj1',direction:'shrink'},reduceTwice)
  assert.deepEqual(down.measurement,{direction:'shrink',steps:2})
  const [downScene]=edit(c,scene,'scale',down)
  assert.equal(downScene.objects[0].size,'tiny')

  const shrinkThrice=scopeFrom([[
    {w:clause('v','Shrink','imperative',ref('complement','x'))},
    {w:nom('x','X')},
    {w:wire('m','syntax.clause',str('modifier','thrice')),vals:['thrice']}
  ]])
  const s3=parameters(c,scene,'scale',{target:'obj1',direction:'shrink'},shrinkThrice)
  assert.deepEqual(s3.measurement,{direction:'shrink',steps:3})

  const growOnce=scopeFrom([[
    {w:clause('v','Grow','imperative',ref('complement','x'))},
    {w:nom('x','X')},
    {w:wire('m','syntax.clause',str('modifier','once')),vals:['once']}
  ]])
  const g1=parameters(c,scene,'scale',{target:'obj1',direction:'grow'},growOnce)
  assert.deepEqual(g1.measurement,{direction:'grow'})

  // Regression: "Make X twice as large" still produces factor: 2
  const twiceAs=scopeFrom([[
    {w:clause('v','Make','imperative',ref('complement','x'))},
    {w:nom('x','X')},
    {w:wire('m','syntax.clause',str('modifier','twice')),vals:['twice']},
    {w:nom('as','as')},{w:nom('lg','large')}
  ]])
  const dbl=parameters(c,scene,'scale',{target:'obj1',direction:'grow'},twiceAs)
  assert.deepEqual(dbl.measurement,{factor:2})
})

// ---------- 5. Multi-turn sessionState recent mentions for "both of them" ----------
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,executions[20].host)
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())

function readWords(...words){
  const rows=words.map((value,i)=>wire('a'+i,'syntax.nominal',str('head',value)))
  rows.sourceOrder=words.map((value,i)=>({first:i,last:i,value,wires:['a'+i],boundary:false}))
  return [rows]
}

async function runCalls(state,words,calls){
  let next=0
  const r=await request(active,state,readWords(...words)).predict({begin:()=>()=>calls[next++]??null})
  assert(!r.error,r.error)
  return r
}

test('bug 5: editing A in Turn 1 and B in Turn 2 lets "both of them" resolve to [B, A]',async()=>{
  let s=start(initial([['A','grey'],['B','grey'],['C','grey']]))
  // Turn 1: Colour A red
  let r=await runCalls(s,['Colour','A','red'],[
    {type:'tool.draw-find',args:{query:'literal.A'}},
    {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  s=r.session
  assert.equal(s.focus,'obj1')
  assert.deepEqual(s.mentions,['obj1'])
  assert.deepEqual(s.recentMentions,['obj1'])

  // Turn 2: Colour B blue
  r=await runCalls(s,['Colour','B','blue'],[
    {type:'tool.draw-find',args:{query:'literal.B'}},
    {type:'tool.draw-set',args:{target:'obj2',property:'p.colour',value:'literal.blue'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  s=r.session
  assert.equal(s.focus,'obj2')
  assert.deepEqual(s.mentions,['obj2'])
  assert.deepEqual(s.recentMentions,['obj2','obj1'])

  // Remark naming nothing preserves recentMentions and focus
  r=await runCalls(s,['Thanks'],[
    {type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}},
    {type:'tool.halt',args:{answer:'d1'}}
  ])
  s=r.session
  assert.equal(s.focus,'obj2')
  assert.deepEqual(s.recentMentions,['obj2','obj1'])

  // Turn 3: find "both of them" -> resolves to [obj2, obj1] and edits both!
  r=await runCalls(s,['Turn','both of them','into','circles'],[
    {type:'tool.draw-find',args:{query:'literal.'+handle('both of them')}},
    {type:'tool.draw-set',args:{target:'d2',property:'p.shape',value:'literal.circles'}},
    {type:'tool.halt',args:{answer:'d3'}}
  ])
  const out=r.events.find(w=>w.type==='draw.outcome')
  assert.equal(out.slots.find(([k])=>k==='status')[2],'found')
  assert.deepEqual(out.slots.filter(([k])=>k==='object').map(([,,v])=>v),['obj2','obj1'])
  assert.equal(r.session.scene.objects.find(o=>o.id==='obj1').shape,'circle')
  assert.equal(r.session.scene.objects.find(o=>o.id==='obj2').shape,'circle')
  assert.equal(r.session.scene.objects.find(o=>o.id==='obj3').shape,'rounded')
  s=r.session

  // Editing C pushes window to [obj3, obj2, obj1] -> "both of them" gives [obj3, obj2]
  r=await runCalls(s,['Colour','C','green'],[
    {type:'tool.draw-find',args:{query:'literal.C'}},
    {type:'tool.draw-set',args:{target:'obj3',property:'p.colour',value:'literal.green'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  s=r.session
  assert.deepEqual(s.recentMentions,['obj3','obj2','obj1'])
  r=await runCalls(s,['both of them','diamond'],[
    {type:'tool.draw-find',args:{query:'literal.'+handle('both of them')}},
    {type:'tool.draw-set',args:{target:'d2',property:'p.shape',value:'literal.diamond'}},
    {type:'tool.halt',args:{answer:'d3'}}
  ])
  const out2=r.events.find(w=>w.type==='draw.outcome')
  assert.deepEqual(out2.slots.filter(([k])=>k==='object').map(([,,v])=>v),['obj3','obj2'])

  // Deleting obj2 removes it from live recentMentions (never resurrected)
  r=await runCalls(s,['Delete','B'],[
    {type:'tool.draw-find',args:{query:'literal.B'}},
    {type:'tool.draw-delete',args:{target:'obj2'}},
    {type:'tool.halt',args:{answer:'d2'}}
  ])
  s=r.session
  assert.deepEqual(s.recentMentions,['obj3','obj1'])

  // Regression: "the other one" / "it" / single-turn mentions unchanged in bound()
  assert.deepEqual(bound(registerBook,{mentions:['obj1','obj2'],focus:'obj2'},'the other one').objects,['obj1'])
  assert.deepEqual(bound(registerBook,{mentions:['obj1'],recent:['obj1','obj2'],focus:'obj1'},'both of them').objects,['obj1','obj2'])
  assert.equal(bound(registerBook,{mentions:['obj1'],recent:['obj1'],focus:'obj1'},'both of them'),undefined)
  assert.equal(bound(registerBook,{mentions:['obj1'],recent:['obj1','obj2','obj3'],focus:'obj1'},'all three'),undefined)
})
