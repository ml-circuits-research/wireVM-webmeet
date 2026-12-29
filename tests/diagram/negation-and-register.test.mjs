// Review-79 diagram tool & exception scoping unit tests: negation/exception guards, arrow orientation cues,
// described-node & 2-turn anaphora resolution, landing-node vs arrow-label, group heading span & endpoint disambiguation.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {initial,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {outOfReach} from '../../wireVMTools/diagram/parameters/negation.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
import {repeatedFocus} from '../../wireVMTools/common/register.mjs'
import {openModel} from '../../models/common/release.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const c={...runtime.host,describedLookup:true,setTargets:true,parameterRules:{lookup:true,arrow:true,negation:true,name:'whole',property:true,delete:true}}
await runtime.lib.close()

const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').flatMap(s=>(['marker','conjunction'].includes(s[0])?[s[2]]:String(s[2]).split(' ')).map(v=>[v,row.id])))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
const flat=text=>{
  const words=text.split(' ').map(v=>v.split('/')),rows=words.map(([v,role],i)=>role?wire('w'+i,'syntax.clause',str(role,v)):wire('w'+i,'syntax.nominal',str('head',v)))
  rows.sourceOrder=words.map(([value],i)=>({value,first:i,last:i,wires:['w'+i],...(/^\p{L}/u.test(value)?{}:{symbol:true})}))
  return requestScope([rows])
}
const idOf=(sc,label)=>nodes(sc).find(o=>o.label===label).id

test('fronted negated object, trailing ", no." and non-arrow negated preposition put targets out of reach',()=>{
  const sc=initial([['regulation','grey'],['chutes','grey'],['city vans','grey'],['pantry','grey'],['Canned Goods','grey']])
  // Fronted negated object: "regulation you must not erase"
  const fronted=reading(
    [w('n1','nominal',['head','regulation']),
     w('c0','clause',['form','declarative'],['subject','→n2'],['auxiliary','must'],['negation','not'],['verb','erase']),
     w('n2','nominal',['head','you'])]
  )
  // Mark regulation as complement of no verb (as syntacticChunker emits it).
  const fScope=requestScope(fronted)
  fScope.chunks[0][0].role='complement'
  assert.equal(outOfReach(fScope,sc).get(idOf(sc,'regulation'))?.how,'negated')

  // Trailing ", no." after a nominal: "Hexagon for chutes; for city vans, no."
  const trailing=reading(
    [w('x0','nominal',['head','Hexagon']),
     w('r1','relation',['marker','for'],['from','→x0'],['to','→x1']),w('x1','nominal',['head','chutes']),
     w('r2','relation',['marker','for'],['from','→x0'],['to','→x2']),w('x2','nominal',['head','city vans']),
     w('d0','discourse',['text','no'])]
  )
  const tScope=requestScope(trailing)
  tScope.chunks[0].at(-1).kind='discourse'
  tScope.chunks[0].at(-1).key='no'
  assert.equal(outOfReach(tScope,sc).get(idOf(sc,'city vans'))?.how,'excepted')
  assert.equal(outOfReach(tScope,sc).has(idOf(sc,'chutes')),false)

  // Non-arrow negated preposition ("on"): "Gold goes on pantry, and not on Canned Goods."
  const nonArrow=reading(
    [w('c1','clause',['form','declarative'],['subject','→s1'],['verb','goes']),
     w('s1','nominal',['head','Gold']),
     w('r1','relation',['marker','on'],['from','→c1'],['to','→p1']),w('p1','nominal',['head','pantry']),
     w('c2','clause',['form','imperative'],['negation','not'],['verb','repeat']),
     w('r2','relation',['marker','on'],['from','→c2'],['to','→p2']),w('p2','nominal',['head','Canned Goods'])]
  )
  const nScope=requestScope(nonArrow)
  nScope.chunks[0].find(g=>g.key==='canned goods').negated=true
  assert.equal(outOfReach(nScope,sc).get(idOf(sc,'Canned Goods'))?.how,'excepted')
})

test('redirect guard blocks excepted destination while allowing "not at <old start>" reconnect',()=>{
  let sc=initial([['North Arrow','grey'],['Contour Lines','grey'],['Foragers','grey'],['Swarm','grey'],['Pollen Cards','grey']])
  const [s1,e1]=add(sc,'edge','',{start:idOf(sc,'North Arrow'),end:idOf(sc,'Contour Lines')})
  const [s2,e2]=add(s1,'edge','',{start:idOf(sc,'Foragers'),end:idOf(sc,'Swarm')})
  sc=s2
  const exc=reading(
    [w('c0','clause',['form','interrogative'],['auxiliary','Can'],['subject','→n1'],['verb','be'],['complement','→n2']),
     w('n1','nominal',['head','North Arrow']),w('n2','nominal',['dependent','the'],['head','star']),
     w('r0','relation',['marker','instead of'],['from','→c0'],['to','→n3']),w('n3','nominal',['head','Contour Lines'])],
    [w('c1','clause',['form','declarative'],['subject','→n4'],['verb','is'],['modifier','boring']),w('n4','nominal',['head','Contour Lines'])]
  )
  assert.throws(()=>parameters(c,sc,'redirect',{edge:e1,to:idOf(sc,'Foragers')},requestScope(exc)),/leaves “Contour Lines” out/)

  // "not at Foragers" uses marker "at" (endpoint marker -> "end"), so moving start OFF Foragers is allowed.
  const rec=reading(
    [w('c0','clause',['form','declarative'],['verb','start']),
     w('r1','relation',['marker','at'],['from','→c0'],['to','→p1']),w('p1','nominal',['head','Pollen Cards']),
     w('c1','clause',['form','fragment'],['negation','not']),
     w('r2','relation',['marker','at'],['from','→c1'],['to','→p2']),w('p2','nominal',['head','Foragers'])]
  )
  const rScope=requestScope(rec)
  rScope.chunks[0].find(g=>g.key==='foragers').negated=true
  assert.doesNotThrow(()=>parameters(c,sc,'reconnect',{edge:e2,start:idOf(sc,'Pollen Cards')},rScope))
})

test('arrow orientation resolves nominal origin/destination, prerequisite through, and causative feed',()=>{
  const sc=initial([['Approval','grey'],['Review','grey'],['Hub','grey'],['Leaf','grey']])
  // "Approval is the origin, Review the destination."
  const roles=flat('Approval is/verb the origin , Review the destination')
  const r1=parameters(c,sc,'arrow',{from:idOf(sc,'Review'),to:idOf(sc,'Approval')},roles)
  assert.equal(r1.from,idOf(sc,'Approval'))
  assert.equal(r1.to,idOf(sc,'Review'))

  // "Whoever wants Approval has to go through Review." -> Review -> Approval
  const prereq=flat('Whoever wants/verb Approval has/verb to go/verb through Review')
  const r2=parameters(c,sc,'arrow',{from:idOf(sc,'Approval'),to:idOf(sc,'Review')},prereq)
  assert.equal(r2.from,idOf(sc,'Review'))
  assert.equal(r2.to,idOf(sc,'Approval'))

  // "Have Hub feed both of them."
  const feed=reading(
    [w('c0','clause',['form','imperative'],['verb','Have'],['complement','→c1']),
     w('c1','clause',['form','nonfinite'],['subject','→n1'],['verb','feed'],['complement','→n2']),
     w('n1','nominal',['head','Hub']),w('n2','nominal',['head','both'])]
  )
  const r3=parameters(c,sc,'arrow',{from:idOf(sc,'Leaf'),to:idOf(sc,'Hub')},requestScope(feed))
  assert.equal(r3.from,idOf(sc,'Hub'))
  assert.equal(r3.to,idOf(sc,'Leaf'))
})

test('described node resolves possessive target/source, end of chain, landing node, and "on second thought"',()=>{
  let sc=initial([['Quarry','grey'],['Store','grey'],['Kiln','grey'],['Glaze','grey']])
  ;[sc]=add(sc,'edge','',{start:idOf(sc,'Quarry'),end:idOf(sc,'Store')})
  ;[sc]=add(sc,'edge','',{start:idOf(sc,'Store'),end:idOf(sc,'Kiln')})
  ;[sc]=add(sc,'edge','',{start:idOf(sc,'Kiln'),end:idOf(sc,'Glaze')})

  // "where the arrow from Quarry lands" -> Store (NOT the edge)
  const land=findParameters(c,sc,'the arrow from Quarry','',flat('where the arrow from Quarry lands/verb'))
  assert.deepEqual(land.objects,[idOf(sc,'Store')])

  // "Quarry 's target" -> Store
  const poss=findParameters(c,sc,"Quarry 's target",'',flat("make Quarry 's target blue"))
  assert.deepEqual(poss.objects,[idOf(sc,'Store')])

  // "end of the chain from Quarry" -> Glaze
  const chain=findParameters(c,sc,'end of the chain from Quarry','',flat('colour end of the chain from Quarry red'))
  assert.deepEqual(chain.objects,[idOf(sc,'Glaze')])

  // "On second thought, delete it altogether." -> focused node, NOT ordinal #2 (Store)
  const thought=findParameters(c,sc,'second',idOf(sc,'Glaze'),flat('On second thought , delete/verb it altogether'))
  assert.deepEqual(thought.objects,[idOf(sc,'Glaze')])
})

test('describedArrows disambiguates "X replaces Y at the beginning of the arrow to Z"',()=>{
  let sc=initial([['Pulse','grey'],['Stream','grey'],['Drift','grey'],['Timing','grey']])
  const [s1,e1]=add(sc,'edge','',{start:idOf(sc,'Pulse'),end:idOf(sc,'Drift')})
  const [s2,e2]=add(s1,'edge','',{start:idOf(sc,'Stream'),end:idOf(sc,'Drift')})
  sc=s2
  const r=findParameters(c,sc,'arrow to Drift','',flat('Timing replaces/verb Stream at the beginning of the arrow to Drift'))
  assert.equal(r.status,'found')
  assert.deepEqual(r.objects,[e2])
  assert.notEqual(r.objects[0],e1)
})

test('wholeName expands group heading span after "heading"',()=>{
  const sc=initial([['Edge Trim','grey'],['Rollers','grey']])
  const heading=reading(
    [w('r0','relation',['marker','under'],['from','→c0'],['to','→n0']),
     w('n0','nominal',['dependent','the'],['dependent','heading'],['dependent','thickness'],['head','sensor']),
     w('c0','clause',['form','imperative'],['verb','gather'])]
  )
  const res=parameters(c,sc,'group',{members:[idOf(sc,'Edge Trim'),idOf(sc,'Rollers')],name:'sensor'},requestScope(heading))
  assert.equal(res.name,'thickness sensor')
})

test('arrowByEnds ignores edge words inside a node label',()=>{
  let sc=initial([['north arrow','grey'],['contour lines','grey']])
  ;[sc]=add(sc,'edge','',{start:idOf(sc,'contour lines'),end:idOf(sc,'north arrow')})
  const r=findParameters(c,sc,'north arrow','',flat('Can north arrow be the star instead of contour lines'))
  assert.equal(r.status,'found')
  assert.deepEqual(r.objects,[idOf(sc,'north arrow')])
})

test('nominal endpoint role handles role-before-name without crossing commas and skips non-relational anchor redirects',()=>{
  // z007012 / z007020: role before name, never crossing commas
  const scArrow=initial([['Next Train','grey'],['Itinerary','grey'],['Fern Gully 78','grey'],['Lily Pond 54','grey']])
  const r1=parameters(c,scArrow,'arrow',{from:idOf(scArrow,'Itinerary'),to:idOf(scArrow,'Next Train')},
    flat('origin upgrade I mean origin Next Train , destination Itinerary'))
  assert.equal(r1.from,idOf(scArrow,'Next Train'))
  assert.equal(r1.to,idOf(scArrow,'Itinerary'))

  const r2=parameters(c,scArrow,'arrow',{from:idOf(scArrow,'Fern Gully 78'),to:idOf(scArrow,'Lily Pond 54')},
    flat('whose destination is Fern Gully 78 , whose source is Lily Pond 54'))
  assert.equal(r2.from,idOf(scArrow,'Lily Pond 54'))
  assert.equal(r2.to,idOf(scArrow,'Fern Gully 78'))

  // p075a / p080b / z041070 / z042038 / z049031 / z043025: anchor-label redirect must stay on the named node.
  let sc=initial([['API Server','grey'],['Cache','grey'],['Builder','grey'],['Scaffolding','grey'],['Repository','grey'],['Bundler','grey'],['Service Record','grey'],['bucket truck','grey'],['reflection','grey'],['role play','grey'],['Landing Party','grey'],['chase vehicle','grey']])
  for(const [a,b] of [['API Server','Cache'],['Builder','Scaffolding'],['Repository','Bundler'],['Service Record','bucket truck'],['reflection','role play'],['Landing Party','chase vehicle']])
    [sc]=add(sc,'edge','',{start:idOf(sc,a),end:idOf(sc,b)})
  const keep=[
    ['Where does the name Cache come from','Cache'],
    ['who put Scaffolding in there','Scaffolding'],
    ['About the middle one , Bundler','Bundler'],
    ['Two things : Service Record is the weak name','Service Record'],
    ['the thing called role play isnt called that anymore','role play'],
    ['whatever is left in chase vehicle moves to Burner','chase vehicle'],
  ]
  for(const [say,label] of keep){
    const r=findParameters(c,sc,label,'',flat(say))
    assert.deepEqual(r.objects,[idOf(sc,label)],say)
  }

  // z021028: group strips leading kind word "group" even before a lower-case group name.
  const grp=parameters(c,sc,'group',{members:[idOf(sc,'API Server'),idOf(sc,'Cache')],name:'group uprights'},flat('API Server and Cache become group uprights'))
  assert.equal(grp.name,'uprights')
})

test('repeatedFocus identifies the singled-out member of a 2-node pair',()=>{
  const sc=initial([['Pantry','grey'],['Patio','grey'],['Kitchen','grey']])
  assert.equal(repeatedFocus(nodes(sc),'Pantry and Patio Patio is fine as it is'.split(' ')),idOf(sc,'Patio'))
  assert.equal(repeatedFocus(nodes(sc),'Pantry and Patio are both fine'.split(' ')),undefined)
  assert.equal(repeatedFocus(nodes(sc),'Pantry and Patio and Kitchen Kitchen stays'.split(' ')),undefined)
})

test('propertyParameters inherits lastSet on explicit same-again cues under conversationRegister',async()=>{
  const {withAcknowledgement}=await import('../../wireVMTools/misc/acknowledgement.mjs')
  const {policy}=await import('../../tools/simulation/arms.mjs')
  const {request}=await import('../../wireVMTools/common/inference.mjs')
  const {start}=await import('../../wireVMTools/diagram/scene.mjs')
  const {executions}=await import('../../models/common/editor-execution.mjs')
  const {runtime:r2}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(r2.host,executions[20].host,{extensions:true})
  const active=await policy(r2,'frozen')
  try{
    const read=(...words)=>{
      const rows=words.map((value,i)=>wire('a'+i,'syntax.nominal',str('head',value)))
      rows.sourceOrder=words.map((value,i)=>({first:i,last:i,value,wires:['a'+i],boundary:false}))
      return [rows]
    }
    const say=async(state,words,calls)=>{
      let next=0
      const r=await request(active,state,read(...words)).predict({begin:()=>()=>calls[next++]??null})
      assert(!r.error,r.error)
      return r.session
    }
    let s=start(initial([['Sauce','grey'],['Cheese','grey']]))
    // Turn 1: "Make Sauce red."
    s=await say(s,['Make','Sauce','red'],[
      {type:'tool.draw-find',args:{query:'literal.Sauce'}},
      {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.deepEqual(s.lastSet,{property:'colour',value:'red'})

    // Remark turn preserves lastSet.
    s=await say(s,['nice'],[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.deepEqual(s.lastSet,{property:'colour',value:'red'})

    // Turn 2: "Cheese too." -> tool.draw-find("Cheese") + tool.draw-set(target, colour, "too") turns Cheese red.
    s=await say(s,['Cheese','too'],[
      {type:'tool.draw-find',args:{query:'literal.Cheese'}},
      {type:'tool.draw-set',args:{target:'obj2',property:'p.colour',value:'literal.too'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.equal(s.scene.objects.find(o=>o.label==='Cheese').colour,'red')

    // Incompatible explicit surface cue ("same shape") does NOT inherit colour.
    const r3=reading([w('n0','nominal',['head','Cheese']),w('n1','nominal',['dependent','same'],['head','shape'])])
    const sBad=parameters({...r2.host,conversationRegister:true},s.scene,'set',{target:'obj2',property:'shape',value:'same shape'},{...requestScope(r3),lastSet:s.lastSet})
    assert.equal(sBad.value,'same shape')

    // Non-set mutation (delete), arrow, and undo all clear lastSet so "Cheese too." asks instead of painting red.
    let sDel=start(initial([['Sauce','grey'],['Cheese','grey'],['Milk','grey']]))
    sDel=await say(sDel,['Make','Sauce','red'],[
      {type:'tool.draw-find',args:{query:'literal.Sauce'}},
      {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.deepEqual(sDel.lastSet,{property:'colour',value:'red'})
    sDel=await say(sDel,['Delete','Milk'],[
      {type:'tool.draw-find',args:{query:'literal.Milk'}},
      {type:'tool.draw-delete',args:{target:'obj3'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.equal(sDel.lastSet,undefined)
    assert.throws(()=>parameters({...r2.host,conversationRegister:true},sDel.scene,'set',{target:'obj2',property:'colour',value:'too'},requestScope(reading([w('n0','nominal',['head','Cheese']),w('m0','modifier',['text','too'])]))),/not sure what property change to repeat/)

    let sArr=start(initial([['Sauce','grey'],['Cheese','grey'],['Milk','grey']]))
    sArr=await say(sArr,['Make','Sauce','red'],[
      {type:'tool.draw-find',args:{query:'literal.Sauce'}},
      {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    sArr=await say(sArr,['Arrow','Sauce','to','Milk'],[
      {type:'tool.draw-arrow',args:{from:'obj1',to:'obj3'}},
      {type:'tool.halt',args:{answer:'d1'}},
    ])
    assert.equal(sArr.lastSet,undefined)

    let sUndo=start(initial([['Sauce','grey'],['Cheese','grey']]))
    sUndo=await say(sUndo,['Make','Sauce','red'],[
      {type:'tool.draw-find',args:{query:'literal.Sauce'}},
      {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    // Undo via control() clears lastSet; VM op='undo' also clears lastSet (tested via delete/arrow + control()).
    const {control}=await import('../../wireVMTools/common/vm.mjs')
    const afterUndo=control(sUndo,'undo')
    assert.equal(afterUndo.lastSet,undefined)
    assert.equal(afterUndo.lastEdit,undefined)
    assert.equal(afterUndo.scene.objects.find(o=>o.label==='Sauce').colour,'grey')
  }finally{
    await r2.lib.close()
  }
})

test('lastEdit register emits vm.value wires only under syntacticChunker, clears on remark/undo/refusal, and supports repeat-delete',async()=>{
  const {withAcknowledgement}=await import('../../wireVMTools/misc/acknowledgement.mjs')
  const {policy}=await import('../../tools/simulation/arms.mjs')
  const {request}=await import('../../wireVMTools/common/inference.mjs')
  const {perception}=await import('../../wireVMTools/common/wires.mjs')
  const {start}=await import('../../wireVMTools/diagram/scene.mjs')
  const {executions}=await import('../../models/common/editor-execution.mjs')
  const {control}=await import('../../wireVMTools/common/vm.mjs')
  const {runtime:r2}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(r2.host,executions[20].host,{extensions:true})
  const active=await policy(r2,'frozen')
  try{
    const read=(...words)=>{
      const rows=words.map((value,i)=>wire('a'+i,'syntax.nominal',str('head',value)))
      rows.sourceOrder=words.map((value,i)=>({first:i,last:i,value,wires:['a'+i],boundary:false}))
      return [rows]
    }
    const say=async(state,words,calls)=>{
      let next=0
      const r=await request(active,state,read(...words)).predict({begin:()=>()=>calls[next++]??null})
      assert(!r.error,r.error)
      return r.session
    }
    // wireVSS (syntacticChunker=false) never emits register.last.* wires
    const noChunkWires=perception({...r2.host,conversationRegister:true,syntacticChunker:false},read('Yard'),0,{op:'set',property:'colour',value:'red'})
    assert.equal(noChunkWires.some(w=>w.id.startsWith('register.last.')),false)
    // textVSA (syntacticChunker=true) emits register.last.op and register.last.value
    const chunkWires=perception({...r2.host,conversationRegister:true,syntacticChunker:true},read('Yard'),0,{op:'set',property:'colour',value:'red'})
    assert.equal(chunkWires.find(w=>w.id==='register.last.op')?.slots.find(s=>s[0]==='text')?.[2],'repeat set colour')
    assert.equal(chunkWires.find(w=>w.id==='register.last.value')?.slots.find(s=>s[0]==='text')?.[2],'red')

    // Turn 1: "Make Pump red." -> sets lastEdit = {op:'set', property:'colour', value:'red'}
    let s=start(initial([['Pump','grey'],['Tank','grey'],['Valve','grey']]))
    s=await say(s,['Make','Pump','red'],[
      {type:'tool.draw-find',args:{query:'literal.Pump'}},
      {type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.red'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.deepEqual(s.lastEdit,{op:'set',property:'colour',value:'red'})
    // Remark clears lastEdit (while leaving lastSet untouched)
    const sRem=await say(s,['nice'],[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.equal(sRem.lastEdit,undefined)
    assert.deepEqual(sRem.lastSet,{property:'colour',value:'red'})

    // Delete Pump -> lastEdit = {op:'delete'}; then "Tank too." deletes Tank; "Same again" without named node asks!
    s=await say(s,['Delete','Pump'],[
      {type:'tool.draw-find',args:{query:'literal.Pump'}},
      {type:'tool.draw-delete',args:{target:'obj1'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.deepEqual(s.lastEdit,{op:'delete'})
    const delWires=perception({...r2.host,conversationRegister:true,syntacticChunker:true},read('Tank','too'),2,s.lastEdit)
    assert.equal(delWires.find(w=>w.id==='register.last.op')?.slots.find(s=>s[0]==='text')?.[2],'repeat delete')
    assert.equal(delWires.some(w=>w.id==='register.last.value'),false)

    s=await say(s,['Tank','too'],[
      {type:'tool.draw-find',args:{query:'literal.Tank'}},
      {type:'tool.draw-delete',args:{target:'obj2'}},
      {type:'tool.halt',args:{answer:'d2'}},
    ])
    assert.equal(s.scene.objects.some(o=>o.label==='Tank'),false)
    assert.deepEqual(s.lastEdit,{op:'delete'})

    // "Same again" without a node name asks "Which node should I delete?"
    const rAsk=reading([w('m0','modifier',['text','same']),w('m1','modifier',['text','again'])])
    assert.throws(
      ()=>parameters({...r2.host,conversationRegister:true},s.scene,'delete',{target:'obj3'},{...requestScope(rAsk),lastEdit:s.lastEdit}),
      /Which node should I delete\?/
    )

    // Undo clears lastEdit
    const afterUndo=control(s,'undo')
    assert.equal(afterUndo.lastEdit,undefined)
  }finally{
    await r2.lib.close()
  }
})

test('draw-sketch never reuses or renames a user-created "Me" node',async()=>{
  const {withAcknowledgement}=await import('../../wireVMTools/misc/acknowledgement.mjs')
  const {policy}=await import('../../tools/simulation/arms.mjs')
  const {request}=await import('../../wireVMTools/common/inference.mjs')
  const {start}=await import('../../wireVMTools/diagram/scene.mjs')
  const {executions}=await import('../../models/common/editor-execution.mjs')
  const {runtime:r2}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(r2.host,executions[20].host,{extensions:true})
  const active=await policy(r2,'frozen')
  try{
    const say=async(state,rows,calls)=>{
      let next=0
      const r=await request(active,state,rows).predict({begin:()=>()=>calls[next++]??null})
      assert(!r.error,r.error)
      return r.session
    }
    // User explicitly creates a node named "Me" via tool.draw-node.
    let s=start(initial([]))
    const addMe=reading([w('c0','clause',['form','imperative'],['verb','Add'],['complement','→n0']),w('n0','nominal',['head','Me'])])
    s=await say(s,addMe,[{type:'tool.draw-node',args:{name:'literal.Me'}},{type:'tool.halt',args:{answer:'d1'}}])
    const userMeId=s.scene.objects.find(o=>o.label==='Me').id

    // First sketch without name ("I work with Luca.") must NOT reuse user's "Me" node.
    const work=reading([w('n1','nominal',['head','I']),w('c1','clause',['form','declarative'],['verb','work'],['subject','→n1']),w('r1','relation',['marker','with'],['from','→c1'],['to','→n2']),w('n2','nominal',['head','Luca'])])
    s=await say(s,work,[{type:'tool.draw-sketch',args:{subject:'literal.I'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.equal(s.scene.objects.find(o=>o.id===userMeId).label,'Me')
    assert.notEqual(s.story.speaker,userMeId)

    // Naming the speaker ("My name is Ana.") renames the sketch node, keeping user's "Me" node intact.
    const intro=reading([w('n1','nominal',['head','I']),w('c1','clause',['form','declarative'],['verb','am'],['subject','→n1'],['complement','→n2']),w('n2','nominal',['head','Ana'])])
    s=await say(s,intro,[{type:'tool.draw-sketch',args:{subject:'literal.I'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.equal(s.scene.objects.find(o=>o.id===userMeId).label,'Me')
    assert.equal(s.scene.objects.find(o=>o.id===s.story.speaker).label,'Ana')

    // User-created "Ana" node must never be adopted or renamed by "My name is Ana." -> "Actually, my name is Dana."
    let s2=start(initial([]))
    const addAna=reading([w('c0','clause',['form','imperative'],['verb','Add'],['complement','→n0']),w('n0','nominal',['head','Ana'])])
    s2=await say(s2,addAna,[{type:'tool.draw-node',args:{name:'literal.Ana'}},{type:'tool.halt',args:{answer:'d1'}}])
    const userAnaId=s2.scene.objects.find(o=>o.label==='Ana').id
    s2=await say(s2,intro,[{type:'tool.draw-sketch',args:{subject:'literal.I'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.equal(s2.scene.objects.find(o=>o.id===userAnaId).label,'Ana')
    assert.notEqual(s2.story.speaker,userAnaId)
    const dana=reading([w('n1','nominal',['head','I']),w('c1','clause',['form','declarative'],['verb','am'],['subject','→n1'],['complement','→n2']),w('n2','nominal',['head','Dana'])])
    s2=await say(s2,dana,[{type:'tool.draw-sketch',args:{subject:'literal.I'}},{type:'tool.halt',args:{answer:'d1'}}])
    assert.equal(s2.scene.objects.find(o=>o.id===userAnaId).label,'Ana')
    assert.equal(s2.scene.objects.find(o=>o.id===s2.story.speaker).label,'Dana')

    // Undoing both sketch turns removes the sketch node and prunes story.sketchIds/speaker so a later node reusing that ID is not hijacked.
    const {control}=await import('../../wireVMTools/common/vm.mjs')
    const undone1=control(s2,'undo')
    assert.equal(undone1.scene.objects.find(o=>o.id===userAnaId).label,'Ana')
    assert.equal(undone1.story.speaker,s2.story.speaker)
    const undone2=control(undone1,'undo')
    assert.equal(undone2.story.speaker,undefined)
    assert.deepEqual(undone2.story.sketchIds,[])
  }finally{
    await r2.lib.close()
  }
})
